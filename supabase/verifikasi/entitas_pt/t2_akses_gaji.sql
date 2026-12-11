-- supabase/verifikasi/entitas_pt/t2_akses_gaji.sql — harapan: berhenti dengan ERROR "T2 LULUS" (bukan "GAGAL …")
-- Menguji migration 20261211150100_akses_gaji_per_orang.sql (butuh 20261211150000 sudah jalan).
-- Jalankan sebagai postgres (SQL editor). Semua perubahan di-ROLLBACK.
BEGIN;
DO $$
DECLARE
  v_gian uuid; v_indra uuid; v_hesti uuid; v_am uuid; v_am_staf uuid; v_darin uuid; v_akbar uuid;
  v_n int; v_b boolean;
BEGIN
  SELECT id INTO v_gian  FROM outlet_staff WHERE name = 'Muhammad Gian Mahadika';
  SELECT id INTO v_indra FROM outlet_staff WHERE name = 'Indra Irawan';
  SELECT id INTO v_hesti FROM outlet_staff WHERE name = 'Hesti Qodriani';
  SELECT id INTO v_darin FROM outlet_staff WHERE name = 'Ahmad Darin';
  SELECT id INTO v_akbar FROM entitas WHERE kode = 'AKBAR';
  SELECT s.id INTO v_am FROM outlet_staff s
   WHERE s.role = 'area_manager' AND s.status = 'active' AND s.outlet_id IS NOT NULL ORDER BY s.name LIMIT 1;
  SELECT x.id INTO v_am_staf FROM outlet_staff x, outlet_staff am
   WHERE am.id = v_am AND x.outlet_id = am.outlet_id AND x.id <> am.id AND x.role = 'crew' LIMIT 1;
  IF v_gian IS NULL OR v_indra IS NULL OR v_hesti IS NULL OR v_am IS NULL OR v_am_staf IS NULL OR v_darin IS NULL THEN
    RAISE EXCEPTION 'GAGAL: fixture';
  END IF;

  -- (a) Gian: tidak bisa membaca / menulis data gaji orang lain
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_gian, 'role', 'authenticated')::text, true);
  IF can_read_payroll() OR can_write_payroll() THEN RAISE EXCEPTION 'GAGAL (a): Gian lolos can_*_payroll'; END IF;
  SELECT count(*) INTO v_n FROM payroll_records WHERE staff_id <> v_gian;
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (a): Gian membaca % payroll', v_n; END IF;
  SELECT count(*) INTO v_n FROM staff_financials WHERE staff_id <> v_gian;
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (a): Gian membaca % staff_financials', v_n; END IF;
  SELECT count(*) INTO v_n FROM cash_advances WHERE staff_id <> v_gian;
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (a): Gian membaca % kasbon', v_n; END IF;
  UPDATE staff_financials SET basic_salary = basic_salary WHERE staff_id = v_darin;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (a): Gian mengubah staff_financials'; END IF;
  -- (a2) Gian tidak bisa menaikkan perannya sendiri ke peran pembaca gaji (policy outlet_staff_admin_all)
  BEGIN
    UPDATE outlet_staff SET role = 'admin_finance' WHERE id = v_gian;
    RAISE EXCEPTION 'GAGAL (a2): Gian bisa menaikkan peran';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Hanya pemegang izin gaji%' THEN RAISE; END IF;
  END;
  -- (a3) Gian tidak bisa menulis kasbon / cicilan
  -- Tanpa WHERE / tanpa membaca kolom: hanya policy UPDATE yang menentukan baris terkena.
  UPDATE cash_advances SET updated_at = now();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (a3): Gian mengubah % kasbon', v_n; END IF;
  SELECT count(*) INTO v_n FROM cash_advance_payments p
   WHERE NOT EXISTS (SELECT 1 FROM cash_advances ca WHERE ca.id = p.cash_advance_id AND ca.staff_id = v_gian);
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (a3): Gian membaca % cicilan kasbon orang lain', v_n; END IF;
  BEGIN
    INSERT INTO cash_advances (staff_id, amount, remaining, status) VALUES (v_indra, 1000, 1000, 'pending');
    RAISE EXCEPTION 'GAGAL (a3): Gian bisa membuat kasbon';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  EXECUTE 'RESET ROLE';

  -- (b) Indra: bisa baca & tulis, perubahan PT tercatat di riwayat
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_indra, 'role', 'authenticated')::text, true);
  IF NOT (can_read_payroll() AND can_write_payroll()) THEN RAISE EXCEPTION 'GAGAL (b): Indra tanpa izin'; END IF;
  SELECT count(*) INTO v_n FROM staff_financials;
  IF v_n <= 80 THEN RAISE EXCEPTION 'GAGAL (b): Indra hanya membaca % staff_financials', v_n; END IF;
  EXECUTE 'RESET ROLE';
  -- HR menulis outlet_staff lewat service role (auth.uid() kosong di sana):
  -- uji trigger riwayat dengan klaim Indra tapi sebagai postgres.
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_indra, 'role', 'authenticated')::text, true);
  UPDATE outlet_staff SET entitas_id = v_akbar WHERE id = v_darin;
  SELECT count(*) INTO v_n FROM outlet_staff_riwayat
   WHERE staff_id = v_darin AND kolom = 'entitas_id' AND diubah_oleh = v_indra;
  IF v_n <> 1 THEN RAISE EXCEPTION 'GAGAL (b): riwayat entitas Darin % baris', v_n; END IF;

  -- (c) area manager: tak bisa memberi izin gaji / ganti PT; kolom lain lolos
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_am, 'role', 'authenticated')::text, true);
  BEGIN
    UPDATE outlet_staff SET boleh_lihat_gaji = true WHERE id = v_am_staf;
    RAISE EXCEPTION 'GAGAL (c): AM bisa memberi izin gaji';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Hanya pemegang izin gaji%' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE outlet_staff SET entitas_id = v_akbar WHERE id = v_am_staf;
    RAISE EXCEPTION 'GAGAL (c): AM bisa mengganti PT';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Hanya pemegang izin gaji%' THEN RAISE; END IF;
  END;
  UPDATE outlet_staff SET phone = phone WHERE id = v_am_staf;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 1 THEN RAISE EXCEPTION 'GAGAL (c): AM tak bisa ubah kolom biasa (% baris)', v_n; END IF;
  EXECUTE 'RESET ROLE';

  -- (d) baseline admin_finance tidak berubah: baca ya, tulis tidak
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_hesti, 'role', 'authenticated')::text, true);
  IF NOT can_read_payroll() OR can_write_payroll() THEN RAISE EXCEPTION 'GAGAL (d): baseline admin_finance berubah'; END IF;
  EXECUTE 'RESET ROLE';

  -- (e) hanya Indra yang ber-izin di antara admin_hr
  SELECT count(*) INTO v_n FROM outlet_staff WHERE role = 'admin_hr' AND boleh_lihat_gaji;
  SELECT boleh_lihat_gaji INTO v_b FROM outlet_staff WHERE id = v_indra;
  IF v_n <> 1 OR NOT v_b THEN RAISE EXCEPTION 'GAGAL (e): izin admin_hr % orang', v_n; END IF;

  RAISE EXCEPTION 'T2 LULUS';
END $$;
ROLLBACK;
