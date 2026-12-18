-- Pencairan payroll langsung DIBAYAR (keputusan owner 18 Des 2026): batch dicatat setelah
-- payroll bank terkirim, jadi tanpa approval kedua. cash_transaction lahir 'paid' → saldo rekening
-- langsung berkurang (cash_apply_balance saat INSERT). Salah catat → batalkan_pencairan_payroll
-- (void → sync_payroll_payment mengembalikan slip ke unpaid & cash_apply_balance membalik saldo).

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

CREATE OR REPLACE FUNCTION public.batalkan_pencairan_payroll(p_pencairan_id uuid, p_alasan text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_tx uuid; v_status text;
BEGIN
  IF NOT public.kas_pencatat_ok() THEN
    RAISE EXCEPTION 'Hanya admin finance / admin / owner yang boleh membatalkan pencairan gaji'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF coalesce(btrim(p_alasan), '') = '' THEN RAISE EXCEPTION 'Alasan pembatalan wajib diisi'; END IF;

  SELECT cash_transaction_id, status INTO v_tx, v_status
    FROM payroll_pencairan WHERE id = p_pencairan_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Batch pencairan tidak ditemukan'; END IF;
  IF v_status = 'batal' THEN RAISE EXCEPTION 'Batch ini sudah dibatalkan'; END IF;

  UPDATE payroll_pencairan
     SET catatan = concat_ws(' · ', nullif(catatan, ''), 'DIBATALKAN: ' || btrim(p_alasan))
   WHERE id = p_pencairan_id;
  -- Trigger sync_payroll_payment: batch → batal, slip → unpaid. cash_apply_balance: saldo dibalik.
  UPDATE cash_transaction
     SET status = 'void', note = concat_ws(' · ', note, 'Dibatalkan: ' || btrim(p_alasan))
   WHERE id = v_tx AND status <> 'void';
END $$;
REVOKE ALL ON FUNCTION public.batalkan_pencairan_payroll(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.batalkan_pencairan_payroll(uuid, text) TO authenticated;
