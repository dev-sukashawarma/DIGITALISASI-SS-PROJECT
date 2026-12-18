-- Pencairan gaji & bonus dua termin (keputusan owner 18 Des 2026).
--   Termin GAJI  : tgl 1 bulan berikutnya — gapok + tunjangan − potongan.
--   Termin BONUS : tgl 3 — bonus penjualan + reward absensi + lembur (= kolom `bonus`).
--   Potongan dipotong dari gaji dulu; kekurangannya memotong bonus.
--   Transfer riil lewat payroll bank di luar sistem; sistem mencatat SATU transaksi kas per
--   batch (= satu debit payroll bank), bukan satu per slip.
--   HR finalisasi dua tahap: gaji (finalisasi_slip_payroll, memotong kasbon) lalu bonus
--   (finalisasi_bonus_payroll) — bonus boleh diubah sampai dikunci.
--
-- Rumus (gaji_neto = komponen gaji − potongan, boleh negatif; dibekukan saat gaji final):
--   total_salary  = greatest(0, gaji_neto + bonus)
--   nominal_gaji  = greatest(0, gaji_neto)
--   nominal_bonus = total_salary − nominal_gaji
-- Cermin TS: apps/finance/src/lib/payroll/terminPayroll.ts & apps/HR/src/lib/payroll/terminPayroll.ts.
--
-- payment_status lama tetap ada sebagai TURUNAN (paid = kedua termin paid; unpaid = keduanya
-- unpaid; selain itu pending) supaya pembaca lama (bot, ekspor) tetap jalan.

-- 1. Kolom ------------------------------------------------------------------------------
ALTER TABLE public.payroll_records
  ADD COLUMN IF NOT EXISTS gaji_neto numeric,
  ADD COLUMN IF NOT EXISTS bonus_status text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS bonus_final_at timestamptz,
  ADD COLUMN IF NOT EXISTS bonus_final_by uuid,
  ADD COLUMN IF NOT EXISTS gaji_payment_status text NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS gaji_paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS bonus_payment_status text NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS bonus_paid_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_records_bonus_status_check') THEN
    ALTER TABLE public.payroll_records ADD CONSTRAINT payroll_records_bonus_status_check
      CHECK (bonus_status IN ('draft', 'final'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_records_gaji_payment_status_check') THEN
    ALTER TABLE public.payroll_records ADD CONSTRAINT payroll_records_gaji_payment_status_check
      CHECK (gaji_payment_status IN ('unpaid', 'pending', 'paid'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payroll_records_bonus_payment_status_check') THEN
    ALTER TABLE public.payroll_records ADD CONSTRAINT payroll_records_bonus_payment_status_check
      CHECK (bonus_payment_status IN ('unpaid', 'pending', 'paid'));
  END IF;
END $$;

-- 2. Batch pencairan (satu baris = satu upload payroll bank = satu transaksi kas) ---------
CREATE TABLE IF NOT EXISTS public.payroll_pencairan (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_month        int  NOT NULL,
  period_year         int  NOT NULL,
  termin              text NOT NULL CHECK (termin IN ('gaji', 'bonus')),
  cash_location_id    uuid NOT NULL REFERENCES public.cash_location(id),
  cash_transaction_id uuid REFERENCES public.cash_transaction(id),
  total               numeric NOT NULL CHECK (total > 0),
  jumlah_slip         int  NOT NULL CHECK (jumlah_slip > 0),
  status              text NOT NULL DEFAULT 'diajukan' CHECK (status IN ('diajukan', 'dibayar', 'batal')),
  catatan             text,
  created_by          uuid DEFAULT auth.uid(),
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payroll_pencairan_periode
  ON public.payroll_pencairan (period_year, period_month, termin);

ALTER TABLE public.payroll_records
  ADD COLUMN IF NOT EXISTS gaji_pencairan_id uuid REFERENCES public.payroll_pencairan(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS bonus_pencairan_id uuid REFERENCES public.payroll_pencairan(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_payroll_records_gaji_pencairan ON public.payroll_records (gaji_pencairan_id)
  WHERE gaji_pencairan_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payroll_records_bonus_pencairan ON public.payroll_records (bonus_pencairan_id)
  WHERE bonus_pencairan_id IS NOT NULL;

ALTER TABLE public.payroll_pencairan ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payroll_pencairan FROM anon, authenticated;
GRANT SELECT ON public.payroll_pencairan TO authenticated;
DROP POLICY IF EXISTS payroll_pencairan_baca ON public.payroll_pencairan;
CREATE POLICY payroll_pencairan_baca ON public.payroll_pencairan FOR SELECT TO authenticated
  USING ((SELECT public.can_read_payroll()) OR (SELECT public.kas_pencatat_ok()));
-- Tulis hanya lewat RPC SECURITY DEFINER di bawah (tanpa policy INSERT/UPDATE/DELETE).

-- 3. Backfill (sebelum trigger penjaga dipasang) ----------------------------------------
UPDATE public.payroll_records
   SET payment_status = lower(payment_status)
 WHERE payment_status IS DISTINCT FROM lower(payment_status);

UPDATE public.payroll_records
   SET bonus_status = 'final',
       gaji_neto    = coalesce(total_salary, 0) - coalesce(bonus, 0)
 WHERE status = 'finalized';

UPDATE public.payroll_records
   SET gaji_payment_status  = payment_status,
       bonus_payment_status = payment_status,
       gaji_paid_at         = paid_at,
       bonus_paid_at        = paid_at
 WHERE payment_status IN ('pending', 'paid');

-- 4. Trigger penjaga + turunan ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.payroll_records_dua_termin()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  v_gaji numeric;
BEGIN
  IF NEW.status = 'finalized' THEN
    IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'finalized' THEN
      -- Gaji baru dikunci: bekukan gaji_neto agar total tetap sama dengan yang sudah dihitung HR.
      IF NEW.gaji_neto IS NULL THEN
        v_gaji := coalesce(NEW.basic_salary, 0)
                + coalesce(NEW.allowance_meal, NEW.allowance_presence, 0)
                + coalesce(NEW.allowance_transport, 0)
                + coalesce(NEW.allowance_communication, 0)
                + coalesce(NEW.allowance_position, 0)
                - coalesce(NEW.deductions, 0);
        NEW.gaji_neto := CASE
          WHEN coalesce(NEW.total_salary, 0) > 0 THEN NEW.total_salary - coalesce(NEW.bonus, 0)
          ELSE least(v_gaji, -coalesce(NEW.bonus, 0))
        END;
      END IF;
    ELSE
      -- Slip tetap final: komponen gaji & potongan terkunci.
      IF (NEW.basic_salary, NEW.allowance_meal, NEW.allowance_presence, NEW.allowance_transport,
          NEW.allowance_communication, NEW.allowance_position, NEW.deductions, NEW.deduction_kasbon,
          NEW.deduction_bpjs, NEW.deduction_note, NEW.staff_id, NEW.period_month, NEW.period_year,
          NEW.gaji_neto)
         IS DISTINCT FROM
         (OLD.basic_salary, OLD.allowance_meal, OLD.allowance_presence, OLD.allowance_transport,
          OLD.allowance_communication, OLD.allowance_position, OLD.deductions, OLD.deduction_kasbon,
          OLD.deduction_bpjs, OLD.deduction_note, OLD.staff_id, OLD.period_month, OLD.period_year,
          OLD.gaji_neto)
      THEN
        RAISE EXCEPTION 'Gaji slip ini sudah final — komponen gaji & potongan tidak bisa diubah.'
          USING ERRCODE = 'check_violation';
      END IF;
      IF OLD.bonus_status = 'final' AND NEW.bonus_status = 'final'
         AND (NEW.bonus, NEW.sales_bonus, NEW.bonus_note) IS DISTINCT FROM (OLD.bonus, OLD.sales_bonus, OLD.bonus_note)
      THEN
        RAISE EXCEPTION 'Bonus slip ini sudah final — tidak bisa diubah.' USING ERRCODE = 'check_violation';
      END IF;
    END IF;
    NEW.total_salary := greatest(0, NEW.gaji_neto + coalesce(NEW.bonus, 0));
  ELSE
    IF TG_OP = 'UPDATE' AND OLD.status = 'finalized'
       AND (OLD.gaji_payment_status <> 'unpaid' OR OLD.bonus_payment_status <> 'unpaid') THEN
      RAISE EXCEPTION 'Slip sudah diajukan/dicairkan finance — tidak bisa dikembalikan ke draft.'
        USING ERRCODE = 'check_violation';
    END IF;
    NEW.gaji_neto := NULL;
    NEW.bonus_status := 'draft';
  END IF;

  IF NEW.bonus_status = 'final' AND NEW.status IS DISTINCT FROM 'finalized' THEN
    RAISE EXCEPTION 'Bonus hanya bisa difinalisasi setelah gaji final.' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.bonus_status = 'final' AND NEW.bonus_status = 'draft'
     AND OLD.bonus_payment_status <> 'unpaid' THEN
    RAISE EXCEPTION 'Bonus sudah diajukan/dicairkan finance — tidak bisa dibuka lagi.'
      USING ERRCODE = 'check_violation';
  END IF;

  NEW.payment_status := CASE
    WHEN NEW.gaji_payment_status = 'paid'   AND NEW.bonus_payment_status = 'paid'   THEN 'paid'
    WHEN NEW.gaji_payment_status = 'unpaid' AND NEW.bonus_payment_status = 'unpaid' THEN 'unpaid'
    ELSE 'pending'
  END;
  NEW.paid_at := CASE WHEN NEW.payment_status = 'paid'
                      THEN greatest(NEW.gaji_paid_at, NEW.bonus_paid_at) END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_payroll_records_zz_dua_termin ON public.payroll_records;
-- Prefiks zz_: jalan SETELAH trg_payroll_records_entitas (trigger BEFORE berjalan urut nama).
CREATE TRIGGER trg_payroll_records_zz_dua_termin
  BEFORE INSERT OR UPDATE ON public.payroll_records
  FOR EACH ROW EXECUTE FUNCTION public.payroll_records_dua_termin();

-- 5. Finalisasi bonus (HR) --------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finalisasi_bonus_payroll(p_slip_ids uuid[])
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_final int; v_belum_gaji int;
BEGIN
  IF NOT public.can_write_payroll() THEN
    RAISE EXCEPTION 'Finalisasi bonus butuh izin gaji' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT count(*) INTO v_belum_gaji FROM payroll_records
   WHERE id = ANY (p_slip_ids) AND status IS DISTINCT FROM 'finalized';

  UPDATE payroll_records
     SET bonus_status = 'final', bonus_final_at = now(), bonus_final_by = auth.uid()
   WHERE id = ANY (p_slip_ids) AND status = 'finalized' AND bonus_status = 'draft';
  GET DIAGNOSTICS v_final = ROW_COUNT;

  RETURN jsonb_build_object('finalized', v_final, 'belum_final_gaji', v_belum_gaji);
END $$;
REVOKE ALL ON FUNCTION public.finalisasi_bonus_payroll(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalisasi_bonus_payroll(uuid[]) TO authenticated;

-- 6. Pencairan per termin (finance) -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.cairkan_payroll(
  p_month int, p_year int, p_termin text, p_location uuid,
  p_slip_ids uuid[] DEFAULT NULL, p_catatan text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ids    uuid[] := '{}';
  v_nol    uuid[] := '{}';
  v_total  numeric := 0;
  v_batch  uuid;
  v_tx     uuid;
  r        record;
  v_nom    numeric;
BEGIN
  IF NOT public.kas_pencatat_ok() THEN
    RAISE EXCEPTION 'Hanya admin finance / admin / owner yang boleh mencairkan gaji'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_termin NOT IN ('gaji', 'bonus') THEN RAISE EXCEPTION 'Termin tidak dikenal: %', p_termin; END IF;
  IF NOT EXISTS (SELECT 1 FROM cash_location WHERE id = p_location AND is_active) THEN
    RAISE EXCEPTION 'Rekening sumber dana tidak ditemukan / tidak aktif';
  END IF;

  FOR r IN
    SELECT id, gaji_neto, coalesce(bonus, 0) AS bonus
      FROM payroll_records
     WHERE period_month = p_month AND period_year = p_year
       AND status = 'finalized'
       AND COALESCE(entitas_id, public.entitas_spb_id()) = public.entitas_spb_id()
       AND (p_slip_ids IS NULL OR id = ANY (p_slip_ids))
       AND CASE p_termin
             WHEN 'gaji'  THEN gaji_payment_status = 'unpaid'
             ELSE bonus_status = 'final' AND bonus_payment_status = 'unpaid'
           END
     ORDER BY id
       FOR UPDATE
  LOOP
    v_nom := CASE p_termin
      WHEN 'gaji' THEN greatest(0, coalesce(r.gaji_neto, 0))
      ELSE greatest(0, coalesce(r.gaji_neto, 0) + r.bonus) - greatest(0, coalesce(r.gaji_neto, 0))
    END;
    IF v_nom > 0 THEN
      v_ids := v_ids || r.id;
      v_total := v_total + v_nom;
    ELSE
      v_nol := v_nol || r.id;
    END IF;
  END LOOP;

  IF cardinality(v_ids) = 0 AND cardinality(v_nol) = 0 THEN
    RAISE EXCEPTION 'Tidak ada slip % yang siap dicairkan untuk periode %/%', p_termin, p_month, p_year;
  END IF;

  -- Termin bernominal 0 (mis. potongan menghabiskan gaji) langsung tuntas tanpa transaksi.
  IF p_termin = 'gaji' THEN
    UPDATE payroll_records SET gaji_payment_status = 'paid', gaji_paid_at = now() WHERE id = ANY (v_nol);
  ELSE
    UPDATE payroll_records SET bonus_payment_status = 'paid', bonus_paid_at = now() WHERE id = ANY (v_nol);
  END IF;

  IF cardinality(v_ids) > 0 THEN
    INSERT INTO payroll_pencairan (period_month, period_year, termin, cash_location_id, total,
                                   jumlah_slip, catatan, created_by)
    VALUES (p_month, p_year, p_termin, p_location, v_total, cardinality(v_ids), p_catatan, auth.uid())
    RETURNING id INTO v_batch;

    INSERT INTO cash_transaction (cash_location_id, direction, amount, category,
      source_type, source_id, note, status, created_by)
    VALUES (p_location, 'out', v_total,
      format('%s %s/%s', CASE p_termin WHEN 'gaji' THEN 'Gaji' ELSE 'Bonus' END, p_month, p_year),
      'payroll', v_batch,
      format('Payroll bank %s %s/%s · %s karyawan%s',
             CASE p_termin WHEN 'gaji' THEN 'gaji' ELSE 'bonus' END, p_month, p_year,
             cardinality(v_ids), CASE WHEN p_catatan IS NOT NULL THEN ' · ' || p_catatan ELSE '' END),
      'pending_approval', auth.uid())
    RETURNING id INTO v_tx;

    UPDATE payroll_pencairan SET cash_transaction_id = v_tx WHERE id = v_batch;

    IF p_termin = 'gaji' THEN
      UPDATE payroll_records SET gaji_payment_status = 'pending', gaji_pencairan_id = v_batch
       WHERE id = ANY (v_ids);
    ELSE
      UPDATE payroll_records SET bonus_payment_status = 'pending', bonus_pencairan_id = v_batch
       WHERE id = ANY (v_ids);
    END IF;
  END IF;

  RETURN jsonb_build_object('pencairan_id', v_batch, 'total', v_total,
                            'jumlah_slip', cardinality(v_ids), 'nol', cardinality(v_nol));
END $$;
REVOKE ALL ON FUNCTION public.cairkan_payroll(int, int, text, uuid, uuid[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cairkan_payroll(int, int, text, uuid, uuid[], text) TO authenticated;

-- 7. Sinkron status transaksi kas → batch & slip ----------------------------------------
--    source_type 'payroll' + source_id = id batch (alur baru) atau id slip (riwayat lama).
CREATE OR REPLACE FUNCTION public.sync_payroll_payment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_termin text;
  v_lunas  boolean := NEW.status IN ('paid', 'reconciled') AND OLD.status NOT IN ('paid', 'reconciled');
  v_batal  boolean := NEW.status IN ('rejected', 'void') AND OLD.status NOT IN ('rejected', 'void');
BEGIN
  IF NEW.source_type <> 'payroll' OR NEW.source_id IS NULL OR NOT (v_lunas OR v_batal) THEN
    RETURN NEW;
  END IF;

  SELECT termin INTO v_termin FROM payroll_pencairan WHERE id = NEW.source_id;

  IF v_termin IS NOT NULL THEN
    UPDATE payroll_pencairan SET status = CASE WHEN v_lunas THEN 'dibayar' ELSE 'batal' END
     WHERE id = NEW.source_id;
    IF v_termin = 'gaji' THEN
      IF v_lunas THEN
        UPDATE payroll_records SET gaji_payment_status = 'paid', gaji_paid_at = now()
         WHERE gaji_pencairan_id = NEW.source_id;
      ELSE
        UPDATE payroll_records SET gaji_payment_status = 'unpaid', gaji_paid_at = NULL, gaji_pencairan_id = NULL
         WHERE gaji_pencairan_id = NEW.source_id;
      END IF;
    ELSE
      IF v_lunas THEN
        UPDATE payroll_records SET bonus_payment_status = 'paid', bonus_paid_at = now()
         WHERE bonus_pencairan_id = NEW.source_id;
      ELSE
        UPDATE payroll_records SET bonus_payment_status = 'unpaid', bonus_paid_at = NULL, bonus_pencairan_id = NULL
         WHERE bonus_pencairan_id = NEW.source_id;
      END IF;
    END IF;
  ELSE
    -- Riwayat lama: satu transaksi per slip mencakup gaji + bonus.
    IF v_lunas THEN
      UPDATE payroll_records
         SET gaji_payment_status = 'paid', bonus_payment_status = 'paid',
             gaji_paid_at = now(), bonus_paid_at = now()
       WHERE id = NEW.source_id;
    ELSE
      UPDATE payroll_records
         SET gaji_payment_status = 'unpaid', bonus_payment_status = 'unpaid',
             gaji_paid_at = NULL, bonus_paid_at = NULL, cash_transaction_id = NULL
       WHERE id = NEW.source_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- 8. RPC lama dimatikan: satu transaksi per slip tidak cocok dengan dua termin.
CREATE OR REPLACE FUNCTION public.disburse_payroll(p_month integer, p_year integer, p_location uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  RAISE EXCEPTION 'disburse_payroll sudah diganti cairkan_payroll (termin gaji tgl 1 & bonus tgl 3). Muat ulang halaman.';
END $$;
