-- Pencairan gaji & bonus hanya dari Rekening Utama (bank); saldo tercatat boleh minus (owner 18 Des 2026).
-- Salinan cairkan_payroll dari 20261218150000 dengan penjaga sumber dana yang diperketat.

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
  -- Sumber dana gaji & bonus hanya Rekening Utama (bank). Saldo boleh minus (keputusan owner 18 Des 2026).
  IF NOT EXISTS (SELECT 1 FROM cash_location
                  WHERE id = p_location AND is_active AND grup = 'utama' AND kind = 'bank') THEN
    RAISE EXCEPTION 'Sumber dana gaji harus Rekening Utama (bank) yang aktif';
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
                                   jumlah_slip, catatan, created_by, status)
    VALUES (p_month, p_year, p_termin, p_location, v_total, cardinality(v_ids), p_catatan, auth.uid(), 'dibayar')
    RETURNING id INTO v_batch;

    INSERT INTO cash_transaction (cash_location_id, direction, amount, category,
      source_type, source_id, note, status, occurred_at, created_by)
    VALUES (p_location, 'out', v_total,
      format('%s %s/%s', CASE p_termin WHEN 'gaji' THEN 'Gaji' ELSE 'Bonus' END, p_month, p_year),
      'payroll', v_batch,
      format('Payroll bank %s %s/%s · %s karyawan%s',
             CASE p_termin WHEN 'gaji' THEN 'gaji' ELSE 'bonus' END, p_month, p_year,
             cardinality(v_ids), CASE WHEN p_catatan IS NOT NULL THEN ' · ' || p_catatan ELSE '' END),
      'paid', now(), auth.uid())
    RETURNING id INTO v_tx;

    UPDATE payroll_pencairan SET cash_transaction_id = v_tx WHERE id = v_batch;

    IF p_termin = 'gaji' THEN
      UPDATE payroll_records SET gaji_payment_status = 'paid', gaji_paid_at = now(), gaji_pencairan_id = v_batch
       WHERE id = ANY (v_ids);
    ELSE
      UPDATE payroll_records SET bonus_payment_status = 'paid', bonus_paid_at = now(), bonus_pencairan_id = v_batch
       WHERE id = ANY (v_ids);
    END IF;
  END IF;

  RETURN jsonb_build_object('pencairan_id', v_batch, 'total', v_total,
                            'jumlah_slip', cardinality(v_ids), 'nol', cardinality(v_nol));
END $$;
