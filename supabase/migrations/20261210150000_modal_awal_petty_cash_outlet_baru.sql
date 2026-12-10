-- Modal awal petty cash untuk outlet baru (keputusan user 10 Des 2026).
--
-- Masalah: top-up petty cash hanya bisa lahir dari pengajuan leader di POS.
-- Outlet yang baru buka belum punya alurnya, jadi Finance mentransfer modal
-- awal di luar sistem lalu mencatatnya sebagai PENGELUARAN pusat
-- ("Petty Cash Condet" dst.). Di masa RAB baris itu otomatis jadi RAB,
-- sementara belanja dari uang yang sama dicatat lagi oleh crew → RAB
-- terhitung dua kali (Karawaci 300 rb, Tole 400 rb, Condet 1,2 jt).
--
-- 1. RPC `finance_kirim_modal_awal_petty_cash`: Finance mengirim modal awal
--    sebagai top-up yang langsung berstatus `approved_by_finance` (dicairkan),
--    memotong Rekening Petty Cash pusat lewat `cash_transaction`
--    (`petty_cash_topup`), lalu leader mengonfirmasi seperti top-up biasa.
--    HANYA untuk outlet yang belum pernah punya top-up selain yang ditolak.
-- 2. Penjaga `expenses`: baris pengeluaran outlet yang dibayar dari rekening
--    pusat dengan keterangan "petty cash ..." ditolak.
-- 3. Push "pengajuan baru" tidak dikirim untuk modal awal (bukan pengajuan).

-- ---------------------------------------------------------------------------
-- 1. RPC modal awal
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finance_kirim_modal_awal_petty_cash(
  p_outlet_id uuid,
  p_amount numeric,
  p_method text,
  p_cash_location_id uuid,
  p_proof_of_transfer_url text,
  p_description text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_outlet record;
  v_saldo numeric;
  v_id uuid;
BEGIN
  IF NOT public.kas_pencatat_ok() AND NOT EXISTS (
    SELECT 1 FROM public.outlet_staff
    WHERE id = auth.uid() AND status = 'active' AND role = 'developer'
  ) THEN
    RAISE EXCEPTION 'Hanya Finance yang boleh mengirim modal awal petty cash';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Nominal modal awal harus lebih dari 0';
  END IF;
  IF length(btrim(COALESCE(p_proof_of_transfer_url, ''))) = 0 THEN
    RAISE EXCEPTION 'Bukti transfer/serah uang wajib dilampirkan';
  END IF;
  p_method := COALESCE(p_method, 'transfer');
  IF p_method NOT IN ('transfer', 'tunai') THEN
    RAISE EXCEPTION 'Metode pencairan tidak valid';
  END IF;

  SELECT id, name, type, status INTO v_outlet FROM public.outlets WHERE id = p_outlet_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Outlet tidak ditemukan';
  END IF;
  IF v_outlet.type NOT IN ('internal', 'mitra') OR v_outlet.status NOT IN ('active', 'pending') THEN
    RAISE EXCEPTION 'Modal awal petty cash hanya untuk outlet internal/mitra yang aktif atau sedang persiapan';
  END IF;

  -- Kunci yang sama dengan leader_forward_funds: cegah dua modal awal bersamaan.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_outlet_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.petty_cash_topups
    WHERE outlet_id = p_outlet_id AND status <> 'rejected'
  ) THEN
    RAISE EXCEPTION 'Outlet % sudah pernah menerima top-up petty cash. Modal awal hanya untuk outlet baru; top-up berikutnya lewat pengajuan leader.', v_outlet.name;
  END IF;

  PERFORM 1 FROM public.cash_location
  WHERE id = p_cash_location_id AND is_active AND grup = 'petty_cash' AND scope = 'pusat'
    AND kind = CASE p_method WHEN 'transfer' THEN 'bank' ELSE 'cash' END
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pilih sumber Rekening Petty Cash aktif sesuai metode pencairan';
  END IF;

  SELECT saldo INTO v_saldo FROM public.cash_balance
  WHERE cash_location_id = p_cash_location_id FOR UPDATE;
  IF p_amount > COALESCE(v_saldo, 0) THEN
    RAISE EXCEPTION 'Saldo Rekening Petty Cash tidak mencukupi';
  END IF;

  -- Top-up wajib lahir `forwarded_to_finance` (petty_cash_enforce_flow), lalu
  -- langsung dicairkan. Penanda transaksi ini membuat push "pengajuan baru"
  -- dilewati (lihat bagian 3).
  PERFORM set_config('app.petty_cash_modal_awal', 'on', true);
  INSERT INTO public.petty_cash_topups (outlet_id, amount, description, status, disbursement_method)
  VALUES (
    p_outlet_id, p_amount,
    COALESCE(NULLIF(btrim(p_description), ''), 'Modal awal petty cash ' || v_outlet.name),
    'forwarded_to_finance', p_method
  )
  RETURNING id INTO v_id;
  PERFORM set_config('app.petty_cash_modal_awal', 'off', true);

  UPDATE public.petty_cash_topups
  SET status = 'approved_by_finance', finance_approved_by = auth.uid(), approved_at = now(),
      disbursed_from_cash_location_id = p_cash_location_id,
      proof_of_transfer_url = btrim(p_proof_of_transfer_url)
  WHERE id = v_id;

  INSERT INTO public.cash_transaction (
    cash_location_id, amount, direction, source_type, source_id, note, occurred_at, created_by, status, outlet_id
  ) VALUES (
    p_cash_location_id, p_amount, 'out', 'petty_cash_topup', v_id,
    'Modal Awal Petty Cash Outlet (' || p_method || ')', now(), auth.uid(), 'paid', p_outlet_id
  );

  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.finance_kirim_modal_awal_petty_cash(uuid, numeric, text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finance_kirim_modal_awal_petty_cash(uuid, numeric, text, uuid, text, text) TO authenticated;

COMMENT ON FUNCTION public.finance_kirim_modal_awal_petty_cash(uuid, numeric, text, uuid, text, text) IS
  'Finance mengirim modal awal petty cash ke outlet baru (belum pernah punya top-up selain ditolak). Tercatat sebagai top-up dicairkan; leader tetap konfirmasi terima.';

-- ---------------------------------------------------------------------------
-- 2. Penjaga: kiriman petty cash bukan pengeluaran
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.expenses_tolak_kiriman_petty_cash()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  IF NEW.outlet_id IS NOT NULL
     AND NEW.cash_location_id IS NOT NULL
     AND COALESCE(NEW.description, '') ~* '^\s*(transfer\s+|kirim(an)?\s+|modal\s+(awal\s+)?|saldo\s+(awal\s+)?|top\s*-?\s*up\s+|isi\s+(ulang\s+)?)?petty\s*-?\s*cash'
     AND EXISTS (SELECT 1 FROM public.outlets o WHERE o.id = NEW.outlet_id AND o.type IN ('internal', 'mitra'))
  THEN
    RAISE EXCEPTION 'Kiriman uang petty cash ke outlet bukan pengeluaran. Untuk outlet baru pakai "Kirim Modal Awal" di menu Petty Cash Finance; selebihnya lewat pengajuan top-up leader.';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_expenses_00_tolak_kiriman_petty_cash ON public.expenses;
CREATE TRIGGER trg_expenses_00_tolak_kiriman_petty_cash
  BEFORE INSERT ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.expenses_tolak_kiriman_petty_cash();

-- ---------------------------------------------------------------------------
-- 3. Push "pengajuan baru" dilewati untuk modal awal (patch terarah, bukan salin ulang)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_fn text;
  v_def text;
  v_baru text;
BEGIN
  FOREACH v_fn IN ARRAY ARRAY['petty_cash_topup_push_baru', 'handle_new_petty_cash_notification'] LOOP
    v_def := pg_get_functiondef(('public.' || v_fn)::regproc);
    IF position('app.petty_cash_modal_awal' IN v_def) > 0 THEN
      CONTINUE; -- sudah terpasang
    END IF;
    -- Blok BEGIN utama = baris "BEGIN" tanpa indentasi (sebagian fungsi ditulis CRLF).
    IF (SELECT count(*) FROM regexp_matches(v_def, '\nBEGIN\r?\n', 'g')) <> 1 THEN
      RAISE EXCEPTION 'Patch %: blok BEGIN utama tidak tunggal, batalkan', v_fn;
    END IF;
    v_baru := regexp_replace(
      v_def, '\nBEGIN(\r?\n)',
      E'\nBEGIN\\1  IF TG_OP = ''INSERT'' AND current_setting(''app.petty_cash_modal_awal'', true) = ''on'' THEN RETURN NEW; END IF;\\1'
    );
    EXECUTE v_baru;
    IF position('app.petty_cash_modal_awal' IN pg_get_functiondef(('public.' || v_fn)::regproc)) = 0 THEN
      RAISE EXCEPTION 'Patch % gagal terpasang', v_fn;
    END IF;
  END LOOP;
END $$;
