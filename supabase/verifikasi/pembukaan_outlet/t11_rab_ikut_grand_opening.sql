-- t11 — masa RAB ikut grand opening & berlaku surut saat diperpanjang
-- (migration 20261209100000). Seluruhnya BEGIN … ROLLBACK, sebagai Admin Dev.
-- Sukses = baris 't11 lulus'.
BEGIN;
SELECT set_config('request.jwt.claims',
  '{"sub":"6440a568-d9f3-45d3-b7d7-16e4b3166ab2","role":"authenticated"}', true);

DO $$
DECLARE
  v_admin  constant uuid := '6440a568-d9f3-45d3-b7d7-16e4b3166ab2';
  v_hari   date := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_go     date := (date_trunc('month', (now() AT TIME ZONE 'Asia/Jakarta')) + interval '2 months 4 days')::date;
  v_o1     uuid;
  v_o2     uuid;
  v_o3     uuid;
  v_pc     uuid;
  v_gas    uuid;
  v_exp    uuid;
  v_sampai date;
  r        record;
BEGIN
  -- (a) grand opening digeser selama Persiapan → masa RAB = akhir bulan tanggal baru
  v_o1 := public.buat_outlet_persiapan(jsonb_build_object(
    'jenis','mitra','nama','UJI RAB T11A','tanggal_grand_opening',v_hari + 1,
    'mitra',jsonb_build_object('nilai_investasi',1),
    'rab',jsonb_build_object('berlaku_sampai',v_hari,'kategori_kecuali',jsonb_build_array('gas','pln'))));
  PERFORM public.simpan_tanggal_grand_opening(v_o1, v_go);
  SELECT berlaku_sampai INTO v_sampai FROM public.rab_outlet_otomatis WHERE outlet_id = v_o1;
  IF v_sampai IS DISTINCT FROM (date_trunc('month', v_go) + interval '1 month - 1 day')::date THEN
    RAISE EXCEPTION 'ASERSI GAGAL a: RAB sampai % setelah GO digeser ke %', v_sampai, v_go;
  END IF;

  -- (b) Go-Live (tanggal sama dengan GO tersimpan) tetap menyamakan masa RAB
  v_o2 := public.buat_outlet_persiapan(jsonb_build_object(
    'jenis','mitra','nama','UJI RAB T11B','tanggal_grand_opening',v_hari,
    'mitra',jsonb_build_object('nilai_investasi',1),
    'rab',jsonb_build_object('berlaku_sampai',v_hari,'kategori_kecuali',jsonb_build_array('gas'))));
  PERFORM public.go_live_outlet(v_o2, 'UJI RAB T11B', v_hari, 'uji t11 go live paksa');
  SELECT berlaku_sampai INTO v_sampai FROM public.rab_outlet_otomatis WHERE outlet_id = v_o2;
  IF v_sampai IS DISTINCT FROM (date_trunc('month', v_hari) + interval '1 month - 1 day')::date THEN
    RAISE EXCEPTION 'ASERSI GAGAL b: RAB sampai % setelah Go-Live %', v_sampai, v_hari;
  END IF;

  -- (c) masa RAB diperpanjang → pengeluaran yang sudah tersimpan ikut jadi RAB
  v_o3 := public.buat_outlet_persiapan(jsonb_build_object(
    'jenis','mitra','nama','UJI RAB T11C',
    'mitra',jsonb_build_object('nilai_investasi',1),
    'rab',jsonb_build_object('berlaku_sampai',v_hari,'kategori_kecuali',jsonb_build_array('gas'))));
  INSERT INTO public.petty_cash_expenses (outlet_id, amount, category, type, expense_date, status, description, created_by, payment_source)
  VALUES (v_o3, 10000, 'lembur', 'expense', v_hari + 1, 'approved', 'uji t11', v_admin, 'petty_cash') RETURNING id INTO v_pc;
  INSERT INTO public.petty_cash_expenses (outlet_id, amount, category, type, expense_date, status, description, created_by, payment_source)
  VALUES (v_o3, 10000, 'gas', 'expense', v_hari + 1, 'approved', 'uji t11', v_admin, 'petty_cash') RETURNING id INTO v_gas;
  INSERT INTO public.expenses (outlet_id, amount, category, type, expense_date, period_month, description, created_by, payment_source)
  VALUES (v_o3, 10000, 'endorsement', 'expense', v_hari + 1, date_trunc('month', v_hari + 1)::date, 'uji t11', v_admin, 'transfer_pusat') RETURNING id INTO v_exp;
  IF (SELECT type FROM public.petty_cash_expenses WHERE id = v_pc) <> 'expense' THEN
    RAISE EXCEPTION 'ASERSI GAGAL c0: baris di luar masa RAB sudah RAB sebelum diperpanjang';
  END IF;

  PERFORM public.simpan_masa_rab_outlet(v_o3, v_hari + 2, ARRAY['gas']);

  SELECT type, category, kategori_asal INTO r FROM public.petty_cash_expenses WHERE id = v_pc;
  IF r.type <> 'rab' OR r.category <> 'rab' OR r.kategori_asal IS DISTINCT FROM 'lembur' THEN
    RAISE EXCEPTION 'ASERSI GAGAL c1: kas kecil %/% asal %', r.type, r.category, r.kategori_asal;
  END IF;
  IF (SELECT type FROM public.expenses WHERE id = v_exp) <> 'rab' THEN
    RAISE EXCEPTION 'ASERSI GAGAL c2: expenses tidak jadi RAB';
  END IF;
  IF (SELECT type FROM public.petty_cash_expenses WHERE id = v_gas) <> 'expense' THEN
    RAISE EXCEPTION 'ASERSI GAGAL c3: kategori dikecualikan ikut jadi RAB';
  END IF;

  -- (d) outlet tanpa masa RAB tidak mendadak punya masa RAB
  DELETE FROM public.rab_outlet_otomatis WHERE outlet_id = v_o1;
  PERFORM public.simpan_tanggal_grand_opening(v_o1, v_go + 1);
  IF EXISTS (SELECT 1 FROM public.rab_outlet_otomatis WHERE outlet_id = v_o1) THEN
    RAISE EXCEPTION 'ASERSI GAGAL d: masa RAB dibuat sendiri';
  END IF;
END $$;
SELECT 't11 lulus' AS hasil;
ROLLBACK;
