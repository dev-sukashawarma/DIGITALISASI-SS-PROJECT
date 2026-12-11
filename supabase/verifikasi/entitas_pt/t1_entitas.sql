-- supabase/verifikasi/entitas_pt/t1_entitas.sql — harapan: berhenti dengan ERROR "T1 LULUS" (bukan "GAGAL …")
-- Menguji migration 20261211150000_entitas_pt.sql. Semua perubahan di-ROLLBACK.
BEGIN;
DO $$
DECLARE
  v_spb uuid; v_akbar uuid; v_barmen uuid;
  v_n int; v_kode text; v_alok jsonb; v_rendy uuid; v_lama uuid; v_staf_lama uuid; v_alok_lama jsonb;
  r record;
BEGIN
  SELECT count(*) INTO v_n FROM entitas;
  IF v_n <> 3 THEN RAISE EXCEPTION 'GAGAL (a): entitas % baris', v_n; END IF;
  SELECT id INTO v_spb    FROM entitas WHERE kode = 'SPB'    AND nama = 'PT Suka Profit Berkah';
  SELECT id INTO v_akbar  FROM entitas WHERE kode = 'AKBAR'  AND nama = 'PT Akbar Capital';
  SELECT id INTO v_barmen FROM entitas WHERE kode = 'BARMEN' AND nama = 'BARMEN';
  IF v_spb IS NULL OR v_akbar IS NULL OR v_barmen IS NULL THEN RAISE EXCEPTION 'GAGAL (a): seed entitas'; END IF;
  IF entitas_spb_id() IS DISTINCT FROM v_spb THEN RAISE EXCEPTION 'GAGAL (a): entitas_spb_id()'; END IF;

  SELECT count(*) INTO v_n FROM outlet_staff WHERE entitas_id IS NULL;
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (b): % staf tanpa entitas', v_n; END IF;

  -- (c) penugasan per nama
  FOR r IN SELECT * FROM (VALUES
      ('Tri Gusfri Nasnur','AKBAR'), ('Rendy Irawan','AKBAR'), ('Maulana Yusuf','AKBAR'),
      ('Muhammad Fazri Ardiansyah','AKBAR'), ('Ahmad Darin','BARMEN'), ('Muhammad Idrus','BARMEN'),
      ('Muhammad Irsyad Tawaqal','SPB'), ('Muhammad Gian Mahadika','SPB'),
      ('Gilang Gumala Putra','SPB'), ('Ismansyah','SPB')) AS t(nama, kode)
  LOOP
    SELECT e.kode INTO v_kode FROM outlet_staff s JOIN entitas e ON e.id = s.entitas_id WHERE s.name = r.nama;
    IF v_kode IS DISTINCT FROM r.kode THEN
      RAISE EXCEPTION 'GAGAL (c): % → % (harap %)', r.nama, v_kode, r.kode;
    END IF;
  END LOOP;

  -- (d) alokasi staff_financials ikut entitas, tanpa entri component
  SELECT sf.payroll_allocations INTO v_alok FROM staff_financials sf JOIN outlet_staff s ON s.id = sf.staff_id
   WHERE s.name = 'Rendy Irawan';
  IF v_alok <> '[{"company_name":"PT Akbar Capital","percentage":100}]'::jsonb THEN
    RAISE EXCEPTION 'GAGAL (d): alokasi Rendy %', v_alok;
  END IF;
  SELECT sf.payroll_allocations INTO v_alok FROM staff_financials sf JOIN outlet_staff s ON s.id = sf.staff_id
   WHERE s.name = 'Muhammad Irsyad Tawaqal';
  IF v_alok <> '[{"company_name":"PT Suka Profit Berkah","percentage":100}]'::jsonb THEN
    RAISE EXCEPTION 'GAGAL (d): alokasi Irsyad %', v_alok;
  END IF;
  SELECT count(*) INTO v_n FROM staff_financials sf JOIN outlet_staff s ON s.id = sf.staff_id
   WHERE sf.payroll_allocations <> alokasi_dari_entitas(s.entitas_id);
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (d): % staff_financials tak sinkron', v_n; END IF;

  -- (e) draft >= Desember 2026 ikut entitas
  SELECT count(*) INTO v_n FROM payroll_records p JOIN outlet_staff s ON s.id = p.staff_id
   WHERE p.status = 'draft' AND p.period_year * 100 + p.period_month >= 202612
     AND (p.entitas_id IS DISTINCT FROM s.entitas_id OR p.payroll_allocations <> alokasi_dari_entitas(s.entitas_id));
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (e): % draft Des tak sinkron', v_n; END IF;

  -- (f) riwayat finalized utuh: November Rendy masih memuat override meal
  SELECT p.payroll_allocations INTO v_alok FROM payroll_records p JOIN outlet_staff s ON s.id = p.staff_id
   WHERE s.name = 'Rendy Irawan' AND p.period_year = 2026 AND p.period_month = 11;
  IF NOT v_alok @> '[{"component":"meal"}]'::jsonb THEN RAISE EXCEPTION 'GAGAL (f): riwayat Nov Rendy berubah %', v_alok; END IF;
  SELECT count(*) INTO v_n FROM payroll_records WHERE entitas_id IS NULL;
  IF v_n <> 0 THEN RAISE EXCEPTION 'GAGAL (f): % payroll tanpa entitas_id', v_n; END IF;
  SELECT e.kode INTO v_kode FROM payroll_records p JOIN outlet_staff s ON s.id = p.staff_id JOIN entitas e ON e.id = p.entitas_id
   WHERE s.name = 'Rendy Irawan' AND p.period_year = 2026 AND p.period_month = 11;
  IF v_kode IS DISTINCT FROM 'AKBAR' THEN RAISE EXCEPTION 'GAGAL (f): entitas riwayat Rendy %', v_kode; END IF;

  -- (g) Gian kembali ke Kantor Pusat
  SELECT count(*) INTO v_n FROM outlet_staff s JOIN outlets o ON o.id = s.outlet_id
   WHERE s.name = 'Muhammad Gian Mahadika' AND o.name = 'KANTOR PUSAT' AND s.sub_role IS NULL;
  IF v_n <> 1 THEN RAISE EXCEPTION 'GAGAL (g): Gian belum di Kantor Pusat'; END IF;

  -- (h) trigger hidup: ganti PT → staff_financials ikut
  SELECT id INTO v_rendy FROM outlet_staff WHERE name = 'Rendy Irawan';
  UPDATE outlet_staff SET entitas_id = v_barmen WHERE id = v_rendy;
  SELECT payroll_allocations INTO v_alok FROM staff_financials WHERE staff_id = v_rendy;
  IF v_alok <> '[{"company_name":"BARMEN","percentage":100}]'::jsonb THEN RAISE EXCEPTION 'GAGAL (h): sinkron %', v_alok; END IF;

  -- (j) draft lama (< Desember 2026) tidak ditulis ulang saat PT karyawan berganti
  SELECT p.id, p.staff_id, p.payroll_allocations INTO v_lama, v_staf_lama, v_alok_lama
    FROM payroll_records p WHERE p.status = 'draft' AND p.period_year * 100 + p.period_month < 202612 LIMIT 1;
  IF v_lama IS NOT NULL THEN
    UPDATE outlet_staff SET entitas_id = v_akbar WHERE id = v_staf_lama;
    UPDATE payroll_records SET status = status WHERE id = v_lama;
    SELECT payroll_allocations INTO v_alok FROM payroll_records WHERE id = v_lama;
    IF v_alok IS DISTINCT FROM v_alok_lama THEN RAISE EXCEPTION 'GAGAL (j): draft lama berubah % → %', v_alok_lama, v_alok; END IF;
  END IF;

  -- (i) nama SPB dikunci
  BEGIN
    UPDATE entitas SET nama = 'X' WHERE kode = 'SPB';
    RAISE EXCEPTION 'GAGAL (i): nama SPB bisa diubah';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE 'Nama PT Suka Profit Berkah dikunci%' THEN RAISE; END IF;
  END;

  RAISE EXCEPTION 'T1 LULUS';  -- sengaja: tanda lulus + jaminan tidak ada yang ter-commit
END $$;
ROLLBACK;
