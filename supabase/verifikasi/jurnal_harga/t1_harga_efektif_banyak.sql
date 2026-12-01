-- Uji harga_bahan_efektif_banyak (migration 20261130164251). Baca saja, dalam transaksi.
-- Gagal = RAISE EXCEPTION. Jalankan sebelum migration -> harus gagal (fungsi belum ada).
BEGIN;
DO $$
DECLARE
  v_sapi   uuid := 'ea22c9f6-dd51-4965-b6b5-b67507cfd2ef';
  v_empang uuid := '550e8400-e29b-41d4-a716-446655440002';
  v_kunci  jsonb;
  v_beda   int;
  v_n      int;
  r        record;
  t0       timestamptz;
  v_ms     numeric;
BEGIN
  -- 1. Sama dengan panggilan tunggal, untuk SAPI sebelum & sesudah 20 Nov + bahan drop-ship.
  v_kunci := jsonb_build_array(
    jsonb_build_object('outlet_id', v_empang, 'bahan_baku_id', v_sapi, 'tanggal', '2026-11-15'),
    jsonb_build_object('outlet_id', v_empang, 'bahan_baku_id', v_sapi, 'tanggal', '2026-11-25'),
    (SELECT jsonb_build_object('outlet_id', tvo.outlet_id, 'bahan_baku_id', tvo.bahan_baku_id, 'tanggal', tvo.tanggal_terima)
       FROM terima_vendor_outlet tvo WHERE tvo.status <> 'ditolak' AND COALESCE(tvo.harga_snapshot,0) > 0
       ORDER BY tvo.tanggal_terima DESC LIMIT 1)
  );
  SELECT count(*) INTO v_beda
  FROM public.harga_bahan_efektif_banyak(v_kunci) b
  CROSS JOIN LATERAL public.harga_bahan_efektif(b.outlet_id, b.bahan_baku_id, b.tanggal) s
  WHERE b.harga_kecil IS DISTINCT FROM s.harga_kecil OR b.sumber_harga IS DISTINCT FROM s.sumber_harga;
  SELECT count(*) INTO v_n FROM public.harga_bahan_efektif_banyak(v_kunci);
  IF v_n <> 3 OR v_beda <> 0 THEN
    RAISE EXCEPTION 'T1 gagal: % baris, % beda dari panggilan tunggal', v_n, v_beda;
  END IF;

  -- 2. Bahan tanpa harga apa pun -> tidak_ada, 0 (bukan hilang).
  SELECT * INTO r FROM public.harga_bahan_efektif_banyak(jsonb_build_array(
    jsonb_build_object('outlet_id', v_empang, 'bahan_baku_id', gen_random_uuid(), 'tanggal', '2026-11-25')));
  IF r.sumber_harga <> 'tidak_ada' OR r.harga_kecil <> 0 THEN
    RAISE EXCEPTION 'T2 gagal: %/%', r.sumber_harga, r.harga_kecil;
  END IF;

  -- 3. anon tidak boleh memanggil.
  IF has_function_privilege('anon', 'public.harga_bahan_efektif_banyak(jsonb)', 'EXECUTE') THEN
    RAISE EXCEPTION 'T3 gagal: anon punya EXECUTE';
  END IF;

  -- 4. Kecepatan: semua pasangan outlet x bahan yang punya saldo.
  SELECT jsonb_agg(jsonb_build_object('outlet_id', sb.outlet_id, 'bahan_baku_id', sb.bahan_baku_id, 'tanggal', '2026-11-30'))
    INTO v_kunci
  FROM stok_balance sb JOIN outlets o ON o.id = sb.outlet_id WHERE o.type IN ('internal','mitra');
  t0 := clock_timestamp();
  SELECT count(*) INTO v_n FROM public.harga_bahan_efektif_banyak(v_kunci);
  v_ms := extract(epoch FROM clock_timestamp() - t0) * 1000;
  RAISE NOTICE 'T4: % kunci dalam % ms', v_n, round(v_ms);
  IF v_ms > 3000 THEN
    RAISE EXCEPTION 'T4 gagal: % kunci butuh % ms (> 3000)', v_n, round(v_ms);
  END IF;
END $$;
ROLLBACK;
