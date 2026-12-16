-- Cicilan kasbon manual (apps/HR, tombol Bayar Cicilan) dalam satu transaksi.
--
-- Sebelumnya browser meng-insert cash_advance_payments lalu meng-update remaining =
-- (sisa yang TAMPIL di layar) − nominal. Sisa di layar bisa basi (user lain / finalisasi
-- payroll baru memotong): bila lebih kecil, sisa terpotong melebihi uang yang dibayar;
-- bila lebih besar, trigger menolak update dan baris pembayaran yatim tertinggal.
--
-- Fungsi ini mengunci kasbon, membaca sisa terkini, menolak nominal > sisa, lalu
-- mencatat pembayaran + sisa + status lunas sekaligus. SECURITY INVOKER: RLS
-- can_write_payroll() & trigger penjaga (jaga_cair) tetap berlaku.

CREATE OR REPLACE FUNCTION public.bayar_cicilan_kasbon(
  p_cash_advance_id uuid,
  p_amount numeric,
  p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_sisa   numeric;
  v_status text;
  v_hr     text;
  v_baru   numeric;
BEGIN
  IF NOT public.can_write_payroll() THEN
    RAISE EXCEPTION 'Mencatat cicilan kasbon butuh izin gaji' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Nominal cicilan harus lebih dari 0' USING ERRCODE = 'check_violation';
  END IF;

  SELECT coalesce(remaining, 0), status, status_hr INTO v_sisa, v_status, v_hr
    FROM cash_advances WHERE id = p_cash_advance_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kasbon tidak ditemukan' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_status IS DISTINCT FROM 'active' OR v_hr IS DISTINCT FROM 'approved' THEN
    RAISE EXCEPTION 'Cicilan hanya untuk kasbon yang sudah dicairkan' USING ERRCODE = 'check_violation';
  END IF;
  IF p_amount > v_sisa THEN
    RAISE EXCEPTION 'Nominal cicilan (Rp %) melebihi sisa kasbon saat ini (Rp %)', p_amount, v_sisa
      USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO cash_advance_payments (cash_advance_id, amount, payment_date, note)
  VALUES (p_cash_advance_id, p_amount, (now() AT TIME ZONE 'Asia/Jakarta')::date, p_note);

  v_baru := v_sisa - p_amount;
  UPDATE cash_advances
     SET remaining = v_baru,
         status    = CASE WHEN v_baru <= 0 THEN 'paid_off' ELSE status END
   WHERE id = p_cash_advance_id;

  RETURN jsonb_build_object('sisa', v_baru, 'lunas', v_baru <= 0);
END;
$$;

REVOKE ALL ON FUNCTION public.bayar_cicilan_kasbon(uuid, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bayar_cicilan_kasbon(uuid, numeric, text) TO authenticated;
