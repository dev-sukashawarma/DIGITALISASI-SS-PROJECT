-- =============================================================================
-- 20261215100000_gramasi_hpp_ss_3_0.sql
-- =============================================================================
-- Sumber: "Gramasi_HPP_SS_3_0 (1).xlsx" tab GRAMASI (revisi, diterima 2026-12-14).
-- Keputusan owner 2026-12-14: "ikut excel semua", termasuk:
--   0. AYAM = baris "AYAM" Excel (berat matang); baris "MARINASI AYAM"
--      TIDAK dipakai (owner 2026-12-14: "marinasi ayam gausah dimasukin
--      dulu"). Sebelum ini angka AYAM DB = baris marinasi (mentah), jadi
--      ayam per porsi turun di hampir semua menu ayam.
--   1. Mix Jumbo (+ Best Seller (Mix Jumbo)): AYAM 90 / SAPI 80 —
--      membatalkan keputusan 21 Okt (80/105).
--   2. Lettuce Original Ayam Besar 40 (dulu 65).
--   3. Minyak menu Suka (Beef/Chicken/Fried Chicken/Samyang/Sosis) 50 -> 25.
--   4. Fried chicken = AYAM 70 + TEPUNG 30. Suka Fried Chicken & Suka
--      Samyang: AYAM 90 -> 70, TEPUNG 50 -> 30.
--   5. Chick N Chips (Original + Grand Opening): AYAM 80 -> 70,
--      TEPUNG 40 -> 30, kentang 50, mayo 30,
--      saos cabe 30, minyak 35, THINWALL dibuang (Excel 0), saus tomat
--      dipindah dari bahan nonaktif "SAOS TOMAT" ke "SAOS TOMAT POUCH" (25 g).
--
-- Pemetaan: LETUCE -> Sayur (lettuce), SAUS CABE -> SAOS CABE,
-- SAUS TOMAT -> SAOS TOMAT POUCH, TORTILA -> KULIT, PLASTIK -> PLASTIK 24.
-- Best Seller 2 ikut Original Sapi Jumbo, Best Seller (Mix Jumbo) ikut
-- Original Mix Jumbo (keputusan 21 Okt).
--
-- Tidak di migration ini: menu baru Sapi Small, Ayam Small, CnC Small 650
-- (belum ada di DB; butuh harga & kategori). Resep produksi saus/marinasi
-- dapur hanya informasi. hpp_override tidak disentuh.
--
-- Setiap baris memeriksa nilai lama; kalau resep berubah sejak dicek
-- (2026-12-14), migration gagal dan tidak ada yang tertulis.
-- Berlaku ke depan saja; ledger historis tidak disentuh.
-- =============================================================================
BEGIN;

CREATE TEMP TABLE _gramasi (resep_id uuid, menu text, bahan text, qty_lama numeric, qty_baru numeric) ON COMMIT DROP;
INSERT INTO _gramasi VALUES
  -- UKURAN 25
  ('5cb47d83-8f41-4299-b42d-eb2d1cc105f4', 'Original Sapi Sedang', 'SAPI',             90,  80),
  ('5cb47d83-8f41-4299-b42d-eb2d1cc105f4', 'Original Sapi Sedang', 'Sayur (lettuce)',  50,  40),
  ('5cb47d83-8f41-4299-b42d-eb2d1cc105f4', 'Original Sapi Sedang', 'MAYONAISE',        25,  20),
  ('8091c1ef-222e-4ea5-ad43-5d3b0a7d5155', 'Original Ayam Sedang', 'KENTANG',          50,  40),
  ('8091c1ef-222e-4ea5-ad43-5d3b0a7d5155', 'Original Ayam Sedang', 'Sayur (lettuce)',  50,  40),
  ('8091c1ef-222e-4ea5-ad43-5d3b0a7d5155', 'Original Ayam Sedang', 'MAYONAISE',        25,  20),
  ('d12d5e03-98da-4f29-b24f-3a9933a3b974', 'Suka Beef',            'SAPI',            100,  90),
  ('d12d5e03-98da-4f29-b24f-3a9933a3b974', 'Suka Beef',            'Sayur (lettuce)',  60,  50),
  ('d12d5e03-98da-4f29-b24f-3a9933a3b974', 'Suka Beef',            'MINYAK',           50,  25),
  ('beb440e5-95fd-49ce-8ad9-454ac7dc4bc9', 'Suka Chicken',         'AYAM',            105,  90),
  ('beb440e5-95fd-49ce-8ad9-454ac7dc4bc9', 'Suka Chicken',         'Sayur (lettuce)',  60,  50),
  ('beb440e5-95fd-49ce-8ad9-454ac7dc4bc9', 'Suka Chicken',         'MINYAK',           50,  25),
  ('dc79f116-b807-44cd-81f1-9b898124b4c4', 'Suka Fried Chicken',   'AYAM',             90,  70),
  ('dc79f116-b807-44cd-81f1-9b898124b4c4', 'Suka Fried Chicken',   'KENTANG',          50,  35),
  ('dc79f116-b807-44cd-81f1-9b898124b4c4', 'Suka Fried Chicken',   'Sayur (lettuce)',  40,  35),
  ('dc79f116-b807-44cd-81f1-9b898124b4c4', 'Suka Fried Chicken',   'MINYAK',           50,  25),
  ('6b2207e3-a5ba-4b41-bef9-d62a07712227', 'Suka Samyang',         'AYAM',             90,  70),
  ('6b2207e3-a5ba-4b41-bef9-d62a07712227', 'Suka Samyang',         'KENTANG',          50,  35),
  ('6b2207e3-a5ba-4b41-bef9-d62a07712227', 'Suka Samyang',         'Sayur (lettuce)',  40,  35),
  ('6b2207e3-a5ba-4b41-bef9-d62a07712227', 'Suka Samyang',         'MINYAK',           50,  25),
  ('dc79f116-b807-44cd-81f1-9b898124b4c4', 'Suka Fried Chicken',   'TEPUNG',           50,  30),
  ('6b2207e3-a5ba-4b41-bef9-d62a07712227', 'Suka Samyang',         'TEPUNG',           50,  30),
  ('b40406b5-65be-4b34-b071-844a82f7fd57', 'Suka Sosis',           'MAYONAISE',        25,  20),
  ('b40406b5-65be-4b34-b071-844a82f7fd57', 'Suka Sosis',           'MINYAK',           50,  25),
  -- UKURAN 28
  ('deb85b05-b644-4abe-be52-b3fe44ee399f', 'Original Sapi Besar',  'SAPI',            115,  90),
  ('deb85b05-b644-4abe-be52-b3fe44ee399f', 'Original Sapi Besar',  'KENTANG',          80,  70),
  ('deb85b05-b644-4abe-be52-b3fe44ee399f', 'Original Sapi Besar',  'Sayur (lettuce)',  65,  50),
  ('deb85b05-b644-4abe-be52-b3fe44ee399f', 'Original Sapi Besar',  'MAYONAISE',        30,  25),
  ('20d87fca-d81b-41d2-a283-baa3e666ddd6', 'Original Ayam Besar',  'AYAM',            120, 100),
  ('20d87fca-d81b-41d2-a283-baa3e666ddd6', 'Original Ayam Besar',  'KENTANG',          50,  60),
  ('20d87fca-d81b-41d2-a283-baa3e666ddd6', 'Original Ayam Besar',  'Sayur (lettuce)',  65,  40),
  ('20d87fca-d81b-41d2-a283-baa3e666ddd6', 'Original Ayam Besar',  'MAYONAISE',        30,  25),
  ('7dbc269a-e16a-4419-89e5-7fd1324c0e64', 'Original Mix Besar',   'AYAM',             70,  50),
  ('7dbc269a-e16a-4419-89e5-7fd1324c0e64', 'Original Mix Besar',   'SAPI',             70,  65),
  ('7dbc269a-e16a-4419-89e5-7fd1324c0e64', 'Original Mix Besar',   'KENTANG',          70,  60),
  ('7dbc269a-e16a-4419-89e5-7fd1324c0e64', 'Original Mix Besar',   'Sayur (lettuce)',  60,  50),
  ('7dbc269a-e16a-4419-89e5-7fd1324c0e64', 'Original Mix Besar',   'MAYONAISE',        30,  25),
  -- UKURAN 32
  ('e3dca54f-36df-47b1-a321-28f465f12534', 'Original Sapi Jumbo',  'SAPI',            120, 110),
  ('e3dca54f-36df-47b1-a321-28f465f12534', 'Original Sapi Jumbo',  'KENTANG',         120,  90),
  ('e3dca54f-36df-47b1-a321-28f465f12534', 'Original Sapi Jumbo',  'Sayur (lettuce)',  90,  70),
  ('e3dca54f-36df-47b1-a321-28f465f12534', 'Original Sapi Jumbo',  'MAYONAISE',        35,  30),
  ('f1cd9839-713a-4838-9e85-7684888e45dd', 'Best Seller 2',        'SAPI',            120, 110),
  ('f1cd9839-713a-4838-9e85-7684888e45dd', 'Best Seller 2',        'KENTANG',         120,  90),
  ('f1cd9839-713a-4838-9e85-7684888e45dd', 'Best Seller 2',        'Sayur (lettuce)',  90,  70),
  ('f1cd9839-713a-4838-9e85-7684888e45dd', 'Best Seller 2',        'MAYONAISE',        35,  30),
  ('82ea21fb-7659-44ba-8893-780e0efdbe9e', 'Original Ayam Jumbo',  'AYAM',            140, 120),
  ('82ea21fb-7659-44ba-8893-780e0efdbe9e', 'Original Ayam Jumbo',  'KENTANG',         100,  80),
  ('82ea21fb-7659-44ba-8893-780e0efdbe9e', 'Original Ayam Jumbo',  'Sayur (lettuce)',  90,  70),
  ('82ea21fb-7659-44ba-8893-780e0efdbe9e', 'Original Ayam Jumbo',  'MAYONAISE',        35,  30),
  ('60d1dc68-d010-4435-8417-07c36ea5a248', 'Original Mix Jumbo',   'AYAM',             80,  90),
  ('60d1dc68-d010-4435-8417-07c36ea5a248', 'Original Mix Jumbo',   'SAPI',            105,  80),
  ('60d1dc68-d010-4435-8417-07c36ea5a248', 'Original Mix Jumbo',   'Sayur (lettuce)',  90,  80),
  ('60d1dc68-d010-4435-8417-07c36ea5a248', 'Original Mix Jumbo',   'MAYONAISE',        35,  30),
  ('0c4b66dd-9d2d-4608-be85-7a1c1c3a7121', 'Best Seller (Mix Jumbo)', 'AYAM',          80,  90),
  ('0c4b66dd-9d2d-4608-be85-7a1c1c3a7121', 'Best Seller (Mix Jumbo)', 'SAPI',         105,  80),
  ('0c4b66dd-9d2d-4608-be85-7a1c1c3a7121', 'Best Seller (Mix Jumbo)', 'Sayur (lettuce)', 90, 80),
  ('0c4b66dd-9d2d-4608-be85-7a1c1c3a7121', 'Best Seller (Mix Jumbo)', 'MAYONAISE',     35,  30),
  -- CHICK N CHIPS
  ('3ec6b361-412b-4a70-8eec-c15082387cd1', 'ORIGINAL CHICK N CHIPS', 'AYAM',           80,  70),
  ('3ec6b361-412b-4a70-8eec-c15082387cd1', 'ORIGINAL CHICK N CHIPS', 'KENTANG',       100,  50),
  ('3ec6b361-412b-4a70-8eec-c15082387cd1', 'ORIGINAL CHICK N CHIPS', 'MAYONAISE',      25,  30),
  ('3ec6b361-412b-4a70-8eec-c15082387cd1', 'ORIGINAL CHICK N CHIPS', 'SAOS CABE',      25,  30),
  ('3ec6b361-412b-4a70-8eec-c15082387cd1', 'ORIGINAL CHICK N CHIPS', 'MINYAK',         50,  35),
  ('3ec6b361-412b-4a70-8eec-c15082387cd1', 'ORIGINAL CHICK N CHIPS', 'TEPUNG',         40,  30),
  ('a702e09c-1d47-4434-acda-15cf57e79213', 'ORIGINAL CHICK N CHIPS GRAND OPENING', 'AYAM',       80,  70),
  ('a702e09c-1d47-4434-acda-15cf57e79213', 'ORIGINAL CHICK N CHIPS GRAND OPENING', 'KENTANG',   100,  50),
  ('a702e09c-1d47-4434-acda-15cf57e79213', 'ORIGINAL CHICK N CHIPS GRAND OPENING', 'MAYONAISE',  25,  30),
  ('a702e09c-1d47-4434-acda-15cf57e79213', 'ORIGINAL CHICK N CHIPS GRAND OPENING', 'SAOS CABE',  25,  30),
  ('a702e09c-1d47-4434-acda-15cf57e79213', 'ORIGINAL CHICK N CHIPS GRAND OPENING', 'MINYAK',     50,  35),
  ('a702e09c-1d47-4434-acda-15cf57e79213', 'ORIGINAL CHICK N CHIPS GRAND OPENING', 'TEPUNG',     40,  30);

CREATE TEMP TABLE _buang (resep_id uuid, bahan text, qty_lama numeric) ON COMMIT DROP;
INSERT INTO _buang VALUES
  ('3ec6b361-412b-4a70-8eec-c15082387cd1', 'THINWALL',  1),
  ('a702e09c-1d47-4434-acda-15cf57e79213', 'THINWALL',  1);

DO $$
DECLARE v_n int;
BEGIN
  SELECT count(DISTINCT g.resep_id) INTO v_n
    FROM _gramasi g
    JOIN public.resep r ON r.id = g.resep_id AND r.is_active AND r.scope = 'global'
    JOIN public.menu_items m ON m.id::text = r.menu_item_ref AND m.name = g.menu;
  IF v_n <> 17 THEN
    RAISE EXCEPTION 'ASERSI GAGAL: resep global yang cocok = % (harap 17)', v_n;
  END IF;

  UPDATE public.resep_item ri
     SET qty_per_porsi = g.qty_baru
    FROM _gramasi g
    JOIN public.bahan_baku b ON b.nama = g.bahan AND b.is_active
   WHERE ri.resep_id = g.resep_id
     AND ri.bahan_baku_id = b.id
     AND ri.qty_per_porsi = g.qty_lama;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 69 THEN
    RAISE EXCEPTION 'ASERSI GAGAL: baris resep yang diubah = % (harap 69)', v_n;
  END IF;

  -- Chick N Chips: saus tomat dari bahan nonaktif "SAOS TOMAT" -> "SAOS TOMAT POUCH".
  IF EXISTS (SELECT 1 FROM public.resep_item ri JOIN public.bahan_baku b ON b.id = ri.bahan_baku_id
              WHERE ri.resep_id IN ('3ec6b361-412b-4a70-8eec-c15082387cd1','a702e09c-1d47-4434-acda-15cf57e79213')
                AND b.nama = 'SAOS TOMAT POUCH') THEN
    RAISE EXCEPTION 'ASERSI GAGAL: Chick N Chips sudah punya baris SAOS TOMAT POUCH';
  END IF;
  UPDATE public.resep_item ri
     SET bahan_baku_id = (SELECT id FROM public.bahan_baku WHERE nama = 'SAOS TOMAT POUCH' AND is_active)
    FROM public.bahan_baku b
   WHERE ri.bahan_baku_id = b.id
     AND b.nama = 'SAOS TOMAT' AND NOT b.is_active
     AND ri.qty_per_porsi = 25
     AND ri.resep_id IN ('3ec6b361-412b-4a70-8eec-c15082387cd1','a702e09c-1d47-4434-acda-15cf57e79213');
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 2 THEN
    RAISE EXCEPTION 'ASERSI GAGAL: baris saus tomat Chick N Chips yang dipindah = % (harap 2)', v_n;
  END IF;

  -- THINWALL Chick N Chips (Excel 0).
  DELETE FROM public.resep_item ri
   USING _buang x, public.bahan_baku b
   WHERE ri.resep_id = x.resep_id
     AND ri.bahan_baku_id = b.id
     AND b.nama = x.bahan
     AND ri.qty_per_porsi = x.qty_lama;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 2 THEN
    RAISE EXCEPTION 'ASERSI GAGAL: baris THINWALL yang dibuang = % (harap 2)', v_n;
  END IF;

  -- Pasca-kondisi: semua nilai baru terpasang.
  SELECT count(*) INTO v_n
    FROM _gramasi g
    JOIN public.bahan_baku b ON b.nama = g.bahan AND b.is_active
    JOIN public.resep_item ri ON ri.resep_id = g.resep_id AND ri.bahan_baku_id = b.id
   WHERE ri.qty_per_porsi = g.qty_baru;
  IF v_n <> 69 THEN
    RAISE EXCEPTION 'ASERSI GAGAL: pasca-cek nilai baru = % (harap 69)', v_n;
  END IF;
END $$;

COMMIT;
