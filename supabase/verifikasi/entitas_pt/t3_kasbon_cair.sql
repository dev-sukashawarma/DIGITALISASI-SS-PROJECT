-- supabase/verifikasi/entitas_pt/t3_kasbon_cair.sql — harapan: berhenti dengan ERROR "T3 LULUS" (bukan "GAGAL …")
-- Menguji migration 20261211150200_kasbon_cair_hanya_spb.sql (butuh 150000 & 150100). Semua di-ROLLBACK.
BEGIN;
DO $$
DECLARE
  v_darin uuid; v_spb_staf uuid; v_rendy uuid; v_admin uuid; v_loc uuid; v_n int;
BEGIN
  SELECT id INTO v_darin FROM outlet_staff WHERE name = 'Ahmad Darin';
  SELECT id INTO v_rendy FROM outlet_staff WHERE name = 'Rendy Irawan';
  SELECT s.id INTO v_spb_staf FROM outlet_staff s JOIN entitas e ON e.id = s.entitas_id
   WHERE e.kode = 'SPB' AND s.role = 'crew' AND s.status = 'active' ORDER BY s.name LIMIT 1;
  SELECT id INTO v_admin FROM outlet_staff WHERE role = 'admin' AND status = 'active' LIMIT 1;
  SELECT id INTO v_loc FROM cash_locations ORDER BY id LIMIT 1;
  IF v_darin IS NULL OR v_rendy IS NULL OR v_spb_staf IS NULL OR v_admin IS NULL OR v_loc IS NULL THEN
    RAISE EXCEPTION 'GAGAL: fixture';
  END IF;

  -- (a) kasbon baru karyawan BARMEN ditolak
  BEGIN
    INSERT INTO cash_advances (staff_id, amount, remaining) VALUES (v_darin, 100000, 100000);
    RAISE EXCEPTION 'GAGAL (a): kasbon BARMEN diterima';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Kasbon belum tersedia untuk karyawan BARMEN.' THEN RAISE; END IF;
  END;

  -- (b) kasbon karyawan SPB tetap bisa
  INSERT INTO cash_advances (staff_id, amount, remaining) VALUES (v_spb_staf, 100000, 100000);

  -- (c) kasbon lama Rendy (AKBAR) tetap bisa diperbarui
  UPDATE cash_advances SET updated_at = now() WHERE staff_id = v_rendy AND status = 'active';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n < 1 THEN RAISE EXCEPTION 'GAGAL (c): kasbon aktif Rendy tak bisa diperbarui (% baris)', v_n; END IF;

  -- (d) pencairan November hanya menyentuh slip SPB
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  PERFORM disburse_payroll(11, 2026, v_loc);
  SELECT count(*) INTO v_n FROM payroll_records p JOIN entitas e ON e.id = p.entitas_id
   WHERE p.period_year = 2026 AND p.period_month = 11 AND e.kode <> 'SPB' AND p.payment_status <> 'unpaid';
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (d): % slip non-SPB ikut dicairkan', v_n; END IF;
  SELECT count(*) INTO v_n FROM payroll_records p JOIN entitas e ON e.id = p.entitas_id
   WHERE p.period_year = 2026 AND p.period_month = 11 AND e.kode = 'SPB' AND p.payment_status = 'pending';
  IF v_n = 0 THEN RAISE EXCEPTION 'GAGAL (d): tidak ada slip SPB yang dicairkan'; END IF;

  RAISE EXCEPTION 'T3 LULUS';
END $$;
ROLLBACK;
