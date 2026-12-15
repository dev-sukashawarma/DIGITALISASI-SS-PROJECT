-- HPP mitra = HPP pusat mulai 1 Desember 2026 (markup 12% dihapus).
--
-- Keputusan owner 2026-12-15 ("sama-sama 10%"): HPP mitra SAMA dengan HPP pusat
-- = HPP murni + OPEX 10% (= hpp_override yang live), untuk SEMUA outlet mitra
-- termasuk Cileungsi. Selisih HPP pusat dengan HPP murni (HPP + OPEX / 1,10)
-- tetap dicatat sebagai margin pasokan bahan mitra milik pusat (pola Oktober
-- 2026). Tidak ada overhead COGS 2%. November 2026 tetap x 1,12 (sudah closing).
-- HPP pusat/internal TIDAK disentuh.
--
-- Riwayat HPP mitra (jangan dibuka ulang tanpa keputusan owner baru):
--   sebelum 1 Okt 2026      : (HPP + OPEX) x 1,10
--   1 Okt - 31 Okt 2026     : (HPP + OPEX) x 1,00  (Cileungsi tetap x 1,10)
--   1 Nov - 30 Nov 2026     : (HPP + OPEX) x 1,12  (semua mitra)
--   mulai 1 Des 2026        : (HPP + OPEX) x 1,00  (semua mitra), margin = pusat - murni
--
-- Kedua fungsi DI-PATCH TERARAH dari definisi hidupnya (pg_get_functiondef),
-- bukan ditulis ulang: get_mitra_item_hpp punya SET search_path dan
-- get_owner_dashboard_summary punya SET plan_cache_mode = force_custom_plan
-- (tanpa itu kena statement timeout 8 dtk). Cabang Desember disisipkan SEBELUM
-- cabang 1 Nov, sehingga cabang November tetap utuh.
--
-- UTANG REPLAY: kedua fungsi juga didefinisikan migration bertimestamp 2030
-- yang terurut SETELAH berkas ini; replay dari nol menimpa balik. Produksi aman
-- setelah berkas ini terstempel.

DO $do$
DECLARE
  v_def  text;
  v_new  text;
  v_n    int;
  -- get_mitra_item_hpp
  c_nov_item  constant text := E'  IF v_tgl >= DATE ''2026-11-01'' THEN\n';
  c_des_item  constant text :=
    E'  -- Mulai 1 Des 2026: HPP mitra = HPP pusat (HPP + OPEX), semua mitra (keputusan owner 15 Des 2026).\n'
    || E'  IF v_tgl >= DATE ''2026-12-01'' THEN\n'
    || E'    v_base := public.get_mitra_item_hpp_base(p_menu_item_id, p_channel, v_tgl);\n'
    || E'    IF v_base > 0 THEN\n'
    || E'      RETURN round(v_base);\n'
    || E'    END IF;\n'
    || E'    RETURN 0;\n'
    || E'  END IF;\n\n';
  -- get_owner_dashboard_summary (dua CASE: hpp & markup)
  c_nov_hpp   constant text := 'WHEN ib.local_date >= DATE ''2026-11-01'' THEN ROUND(ib.base_hpp * 1.12)';
  c_des_hpp   constant text := 'WHEN ib.local_date >= DATE ''2026-12-01'' THEN ROUND(ib.base_hpp) ';
  c_nov_mark  constant text := 'WHEN ib.local_date >= DATE ''2026-11-01'' THEN (ROUND(ib.base_hpp * 1.12) - ib.base_hpp)';
  c_des_mark  constant text := 'WHEN ib.local_date >= DATE ''2026-12-01'' THEN (ROUND(ib.base_hpp) - ROUND(ib.base_hpp / 1.1, 2)) ';
BEGIN
  ---------------------------------------------------------------------------
  -- 1. get_mitra_item_hpp
  ---------------------------------------------------------------------------
  SELECT pg_get_functiondef('public.get_mitra_item_hpp'::regproc) INTO v_def;
  IF v_def LIKE '%DATE ''2026-12-01''%' THEN
    RAISE NOTICE 'get_mitra_item_hpp sudah punya cabang 1 Des - dilewati';
  ELSE
    SELECT count(*) INTO v_n FROM regexp_matches(v_def, 'IF v_tgl >= DATE ''2026-11-01'' THEN', 'g');
    IF v_n <> 1 THEN RAISE EXCEPTION 'get_mitra_item_hpp: harap 1 cabang 1 Nov, dapat %', v_n; END IF;
    IF position(c_nov_item IN v_def) = 0 THEN RAISE EXCEPTION 'get_mitra_item_hpp: pola cabang 1 Nov berubah'; END IF;
    IF v_def NOT LIKE '%search_path%' THEN RAISE EXCEPTION 'get_mitra_item_hpp tanpa SET search_path - batal'; END IF;

    v_new := replace(v_def, c_nov_item, c_des_item || c_nov_item);

    SELECT count(*) INTO v_n FROM regexp_matches(v_new, 'RETURN round\(v_base\);', 'g');
    IF v_n <> 1 THEN RAISE EXCEPTION 'get_mitra_item_hpp: harap 1 cabang Desember, dapat %', v_n; END IF;
    SELECT count(*) INTO v_n FROM regexp_matches(v_new, 'v_base \* 1\.12\)', 'g');
    IF v_n <> 1 THEN RAISE EXCEPTION 'get_mitra_item_hpp: cabang November 1.12 hilang'; END IF;
    IF v_new NOT LIKE '%search_path%' THEN RAISE EXCEPTION 'get_mitra_item_hpp: search_path hilang'; END IF;

    EXECUTE v_new;
    RAISE NOTICE 'get_mitra_item_hpp: + cabang 1 Des 2026 = HPP pusat';
  END IF;

  ---------------------------------------------------------------------------
  -- 2. get_owner_dashboard_summary
  ---------------------------------------------------------------------------
  SELECT pg_get_functiondef('public.get_owner_dashboard_summary'::regproc) INTO v_def;
  IF v_def LIKE '%DATE ''2026-12-01'' THEN ROUND(ib.base_hpp)%' THEN
    RAISE NOTICE 'get_owner_dashboard_summary sudah punya cabang 1 Des - dilewati';
  ELSE
    IF v_def NOT LIKE '%search_path%' OR v_def NOT LIKE '%plan_cache_mode%' THEN
      RAISE EXCEPTION 'get_owner_dashboard_summary tanpa SET search_path/plan_cache_mode - batal';
    END IF;
    -- c_nov_mark diawali "(ROUND", jadi c_nov_hpp tidak ikut mencocokkannya: harus tepat 1.
    IF (length(v_def) - length(replace(v_def, c_nov_hpp, ''))) / length(c_nov_hpp) <> 1 THEN
      RAISE EXCEPTION 'get_owner_dashboard_summary: harap 1 CASE hpp 1 Nov';
    END IF;
    IF (length(v_def) - length(replace(v_def, c_nov_mark, ''))) / length(c_nov_mark) <> 1 THEN
      RAISE EXCEPTION 'get_owner_dashboard_summary: harap 1 CASE markup 1 Nov';
    END IF;

    v_new := replace(v_def, c_nov_hpp, c_des_hpp || c_nov_hpp);
    v_new := replace(v_new, c_nov_mark, c_des_mark || c_nov_mark);

    SELECT count(*) INTO v_n FROM regexp_matches(v_new, '2026-12-01', 'g');
    IF v_n <> 2 THEN RAISE EXCEPTION 'get_owner_dashboard_summary: harap 2 cabang 1 Des, dapat %', v_n; END IF;
    SELECT count(*) INTO v_n FROM regexp_matches(v_new, 'base_hpp \* 1\.12\)', 'g');
    IF v_n <> 2 THEN RAISE EXCEPTION 'get_owner_dashboard_summary: cabang November 1.12 harus tetap 2, dapat %', v_n; END IF;
    IF v_new NOT LIKE '%search_path%' OR v_new NOT LIKE '%plan_cache_mode%' THEN
      RAISE EXCEPTION 'get_owner_dashboard_summary: penjaga SET hilang setelah patch - batal';
    END IF;

    EXECUTE v_new;
    RAISE NOTICE 'get_owner_dashboard_summary: + cabang 1 Des 2026 = HPP pusat, margin = pusat - murni';
  END IF;
END
$do$;
