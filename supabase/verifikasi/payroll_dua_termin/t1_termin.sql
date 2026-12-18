-- Uji pencairan dua termin (migration 20261218120000). Selalu di-rollback lewat RAISE di akhir.
-- Hasil yang diharapkan: 'LULUS: ...'. Memakai periode 1/2099 supaya tidak bersinggungan data nyata.
DO $$
DECLARE
  v_staf uuid[]; v_fin uuid; v_lok uuid; v_gagal text := '';
  v_a uuid; v_b uuid; v_c uuid;
  r record; h jsonb; v_tx uuid; v_saldo0 numeric;
BEGIN
  -- Tiga karyawan SPB berbeda (unik per staf+periode).
  SELECT array_agg(id) INTO v_staf FROM (
    SELECT s.id FROM outlet_staff s
     WHERE s.status = 'active' AND coalesce(s.entitas_id, entitas_spb_id()) = entitas_spb_id()
     ORDER BY s.id LIMIT 3) x;
  SELECT id INTO v_fin FROM outlet_staff WHERE role = 'admin_finance' AND status = 'active' LIMIT 1;
  SELECT id INTO v_lok FROM cash_location WHERE is_active AND grup = 'utama' AND kind = 'bank' LIMIT 1;

  -- Tiga slip draft: (a) normal, (b) potongan > gaji, (c) tanpa bonus.
  --   a: G 3.000.000, D 200.000, B 500.000  → gaji 2.800.000, bonus 500.000
  --   b: G 1.000.000, D 1.300.000, B 500.000 → gaji 0, bonus 200.000
  --   c: G 2.000.000, D 0, B 0              → gaji 2.000.000, bonus 0
  INSERT INTO payroll_records (staff_id, period_month, period_year, basic_salary, allowance_position,
    allowance_presence, bonus, deductions, total_salary, status)
  VALUES (v_staf[1], 1, 2099, 3000000, 0, 0, 500000, 200000, 3300000, 'draft') RETURNING id INTO v_a;
  INSERT INTO payroll_records (staff_id, period_month, period_year, basic_salary, allowance_position,
    allowance_presence, bonus, deductions, total_salary, status)
  VALUES (v_staf[2], 1, 2099, 1000000, 0, 0, 500000, 1300000, 200000, 'draft') RETURNING id INTO v_b;
  INSERT INTO payroll_records (staff_id, period_month, period_year, basic_salary, allowance_position,
    allowance_presence, bonus, deductions, total_salary, status)
  VALUES (v_staf[3], 1, 2099, 2000000, 0, 0, 0, 0, 2000000, 'draft') RETURNING id INTO v_c;

  -- Finalisasi gaji (seperti finalisasi_slip_payroll) → gaji_neto dibekukan.
  UPDATE payroll_records SET status = 'finalized' WHERE id IN (v_a, v_b, v_c);
  SELECT gaji_neto INTO r FROM payroll_records WHERE id = v_a;
  IF r.gaji_neto <> 2800000 THEN v_gagal := v_gagal || ' neto-a'; END IF;
  SELECT gaji_neto INTO r FROM payroll_records WHERE id = v_b;
  IF r.gaji_neto <> -300000 THEN v_gagal := v_gagal || ' neto-b'; END IF;

  -- (1) komponen gaji terkunci
  BEGIN
    UPDATE payroll_records SET basic_salary = 9999999 WHERE id = v_a;
    v_gagal := v_gagal || ' 1';
  EXCEPTION WHEN check_violation THEN NULL; END;

  -- (2) bonus masih bisa diubah; total dihitung ulang DB (500.000 → 700.000)
  UPDATE payroll_records SET bonus = 700000, total_salary = 1 WHERE id = v_a;
  SELECT total_salary INTO r FROM payroll_records WHERE id = v_a;
  IF r.total_salary <> 3500000 THEN v_gagal := v_gagal || ' 2'; END IF;
  UPDATE payroll_records SET bonus = 500000 WHERE id = v_a;

  -- (2b) sumber dana selain Rekening Utama (bank) ditolak
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_fin, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM cairkan_payroll(1, 2099, 'gaji', (SELECT id FROM cash_location WHERE is_active AND grup = 'bahan_baku' LIMIT 1), ARRAY[v_a]);
    v_gagal := v_gagal || ' 2b';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  PERFORM set_config('request.jwt.claims', '', true);

  -- (3) cairkan termin gaji sebagai admin_finance → satu batch 4.800.000 (a + c), b nol langsung paid.
  --     Sejak 20261218150000 batch langsung DIBAYAR (tanpa approval) dan saldo rekening turun.
  SELECT coalesce((SELECT saldo FROM cash_balance WHERE cash_location_id = v_lok), 0) INTO v_saldo0;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_fin, 'role', 'authenticated')::text, true);
  h := cairkan_payroll(1, 2099, 'gaji', v_lok, ARRAY[v_a, v_b, v_c]);
  IF (h->>'total')::numeric <> 4800000 OR (h->>'jumlah_slip')::int <> 2 OR (h->>'nol')::int <> 1 THEN
    v_gagal := v_gagal || ' 3:' || h::text;
  END IF;
  SELECT cash_transaction_id INTO v_tx FROM payroll_pencairan WHERE id = (h->>'pencairan_id')::uuid;
  IF (SELECT amount FROM cash_transaction WHERE id = v_tx) <> 4800000 THEN v_gagal := v_gagal || ' 3-tx'; END IF;
  IF (SELECT gaji_payment_status FROM payroll_records WHERE id = v_b) <> 'paid' THEN v_gagal := v_gagal || ' 3-nol'; END IF;
  IF (SELECT status FROM cash_transaction WHERE id = v_tx) <> 'paid' THEN v_gagal := v_gagal || ' 3-status'; END IF;
  IF (SELECT status FROM payroll_pencairan WHERE id = (h->>'pencairan_id')::uuid) <> 'dibayar' THEN v_gagal := v_gagal || ' 3-batch'; END IF;
  IF (SELECT saldo FROM cash_balance WHERE cash_location_id = v_lok) <> v_saldo0 - 4800000 THEN v_gagal := v_gagal || ' 3-saldo'; END IF;

  -- (4) termin bonus ditolak selama bonus belum final
  BEGIN
    PERFORM cairkan_payroll(1, 2099, 'bonus', v_lok, ARRAY[v_a, v_b, v_c]);
    v_gagal := v_gagal || ' 4';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  PERFORM set_config('request.jwt.claims', '', true);

  -- (5) slip a & c gaji paid langsung, payment_status turunan 'pending' (bonus belum)
  SELECT gaji_payment_status, payment_status INTO r FROM payroll_records WHERE id = v_a;
  IF r.gaji_payment_status <> 'paid' OR r.payment_status <> 'pending' THEN v_gagal := v_gagal || ' 5'; END IF;

  -- (6) finalisasi bonus lalu cairkan → batch 700.000 (a 500.000 + b 200.000), c nol
  UPDATE payroll_records SET bonus_status = 'final' WHERE id IN (v_a, v_b, v_c);
  BEGIN
    UPDATE payroll_records SET bonus = 1 WHERE id = v_a;
    v_gagal := v_gagal || ' 6-kunci';
  EXCEPTION WHEN check_violation THEN NULL; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_fin, 'role', 'authenticated')::text, true);
  h := cairkan_payroll(1, 2099, 'bonus', v_lok, ARRAY[v_a, v_b, v_c]);
  PERFORM set_config('request.jwt.claims', '', true);
  IF (h->>'total')::numeric <> 700000 OR (h->>'jumlah_slip')::int <> 2 THEN v_gagal := v_gagal || ' 6:' || h::text; END IF;

  SELECT cash_transaction_id INTO v_tx FROM payroll_pencairan WHERE id = (h->>'pencairan_id')::uuid;
  -- (7) batalkan batch bonus (salah catat): alasan wajib; slip kembali unpaid, saldo dibalik
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_fin, 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM batalkan_pencairan_payroll((h->>'pencairan_id')::uuid, '  ');
    v_gagal := v_gagal || ' 7-alasan';
  EXCEPTION WHEN raise_exception THEN NULL; END;
  PERFORM batalkan_pencairan_payroll((h->>'pencairan_id')::uuid, 'uji salah catat');
  PERFORM set_config('request.jwt.claims', '', true);
  IF (SELECT status FROM cash_transaction WHERE id = v_tx) <> 'void' THEN v_gagal := v_gagal || ' 7-void'; END IF;
  IF (SELECT saldo FROM cash_balance WHERE cash_location_id = v_lok) <> v_saldo0 - 4800000 THEN v_gagal := v_gagal || ' 7-saldo'; END IF;
  SELECT bonus_payment_status, bonus_pencairan_id INTO r FROM payroll_records WHERE id = v_a;
  IF r.bonus_payment_status <> 'unpaid' OR r.bonus_pencairan_id IS NOT NULL THEN v_gagal := v_gagal || ' 7'; END IF;
  IF (SELECT status FROM payroll_pencairan WHERE id = (h->>'pencairan_id')::uuid) <> 'batal' THEN v_gagal := v_gagal || ' 7-batch'; END IF;

  -- (8) slip yang sudah diajukan tidak bisa dikembalikan ke draft
  BEGIN
    UPDATE payroll_records SET status = 'draft' WHERE id = v_a;
    v_gagal := v_gagal || ' 8';
  EXCEPTION WHEN check_violation THEN NULL; END;

  -- (9) kontrol: crew tidak boleh mencairkan
  PERFORM set_config('request.jwt.claims', json_build_object('sub',
    (SELECT id FROM outlet_staff WHERE role = 'crew' AND status = 'active' LIMIT 1), 'role', 'authenticated')::text, true);
  BEGIN
    PERFORM cairkan_payroll(1, 2099, 'bonus', v_lok, NULL);
    v_gagal := v_gagal || ' 9';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('request.jwt.claims', '', true);

  IF v_gagal = '' THEN
    RAISE EXCEPTION 'LULUS: payroll dua termin (rollback)';
  ELSE
    RAISE EXCEPTION 'GAGAL:%', v_gagal;
  END IF;
END $$;
