-- Finalisasi slip payroll + pemotongan kasbon dalam SATU transaksi.
--
-- Sebelumnya apps/HR (usePayrollMutations finalizeAll/finalizeSlip) memotong kasbon slip
-- demi slip dari browser (insert cash_advance_payments + update cash_advances.remaining),
-- lalu baru menandai semua slip 'finalized' di akhir. Gagal di tengah → kasbon sudah
-- terpotong tapi slip masih draft → finalisasi ulang memotong LAGI. Dua admin / dua klik
-- bersamaan juga memotong dua kali.
--
-- Fungsi ini:
--  - mengunci slip (FOR UPDATE) → panggilan kedua menunggu lalu melihat slip sudah final;
--  - mengunci kasbon aktif staf (FOR UPDATE) sebelum menghitung sisa;
--  - menolak seluruh batch bila potongan melebihi sisa kasbon yang sudah dicairkan;
--  - semua-atau-tidak-sama-sekali (satu transaksi).
-- SECURITY INVOKER: RLS can_write_payroll() & trigger penjaga kasbon (jaga_cair, hanya_spb)
-- tetap berlaku untuk pemanggil. Rumus potongan = potonganKasbonSlip() di
-- apps/HR/src/lib/kasbon/potonganSlip.ts (deduction_kasbon, atau "Kasbon: Rp …" di catatan).

CREATE OR REPLACE FUNCTION public.finalisasi_slip_payroll(p_slip_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_slip    record;
  v_adv     record;
  v_minta   numeric;
  v_sisa    numeric;
  v_potong  numeric;
  v_nama    text;
  v_hari    date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_final   int := 0;
  v_lewat   int := 0;
  v_cicilan int := 0;
BEGIN
  IF NOT public.can_write_payroll() THEN
    RAISE EXCEPTION 'Finalisasi payroll butuh izin gaji' USING ERRCODE = 'insufficient_privilege';
  END IF;

  FOR v_slip IN
    SELECT id, staff_id, status, period_month, period_year, deduction_kasbon, deduction_note
      FROM payroll_records
     WHERE id = ANY (p_slip_ids)
     ORDER BY id
       FOR UPDATE
  LOOP
    IF v_slip.status IS DISTINCT FROM 'draft' THEN
      v_lewat := v_lewat + 1;
      CONTINUE;
    END IF;

    v_minta := CASE
      WHEN coalesce(v_slip.deduction_kasbon, 0) > 0 THEN v_slip.deduction_kasbon
      ELSE coalesce(
        nullif(regexp_replace(
          coalesce(substring(coalesce(v_slip.deduction_note, '') FROM '(?i)kasbon[:\s]*rp?\s*([0-9.,]+)'), ''),
          '[^0-9]', '', 'g'), '')::numeric,
        0)
    END;

    IF v_minta > 0 THEN
      SELECT coalesce(sum(k.remaining), 0) INTO v_sisa
        FROM (SELECT remaining FROM cash_advances
               WHERE staff_id = v_slip.staff_id AND status = 'active' AND status_hr = 'approved'
                 FOR UPDATE) k;

      IF v_minta > v_sisa THEN
        SELECT name INTO v_nama FROM outlet_staff WHERE id = v_slip.staff_id;
        RAISE EXCEPTION 'Potongan kasbon % (Rp %) melebihi sisa kasbon yang sudah dicairkan (Rp %). Kasbon di luar sistem harus diajukan dan dicairkan finance dulu.',
          coalesce(v_nama, 'staf'), v_minta, v_sisa
          USING ERRCODE = 'check_violation';
      END IF;

      FOR v_adv IN
        SELECT id, remaining FROM cash_advances
         WHERE staff_id = v_slip.staff_id AND status = 'active' AND status_hr = 'approved'
           AND coalesce(remaining, 0) > 0
         ORDER BY created_at, id
      LOOP
        EXIT WHEN v_minta <= 0;
        v_potong := least(v_minta, v_adv.remaining);

        INSERT INTO cash_advance_payments (cash_advance_id, amount, payment_date, note)
        VALUES (v_adv.id, v_potong, v_hari,
                format('Potong Slip Payroll Periode %s/%s', v_slip.period_month, v_slip.period_year));

        UPDATE cash_advances
           SET remaining = greatest(0, v_adv.remaining - v_potong),
               status    = CASE WHEN v_adv.remaining - v_potong <= 0 THEN 'paid_off' ELSE status END
         WHERE id = v_adv.id;

        v_minta   := v_minta - v_potong;
        v_cicilan := v_cicilan + 1;
      END LOOP;
    END IF;

    UPDATE payroll_records SET status = 'finalized' WHERE id = v_slip.id;
    v_final := v_final + 1;
  END LOOP;

  RETURN jsonb_build_object('finalized', v_final, 'dilewati', v_lewat, 'kasbon_dipotong', v_cicilan);
END;
$$;

REVOKE ALL ON FUNCTION public.finalisasi_slip_payroll(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalisasi_slip_payroll(uuid[]) TO authenticated;
