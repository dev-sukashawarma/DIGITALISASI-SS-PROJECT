-- t7 — penutupan SS Online & perluasan Wizard Penutupan untuk type='gudang'
-- (migration 20261201111500_penutupan_ss_online.sql)
--
-- Menguji:
-- 1. Outlet virtual marketplace (tiktok-shop, shopee) sudah nonaktif dengan nonaktif_at 30 Nov 2026.
-- 2. GUDANG SS ONLINE (type='gudang') dapat ditutup lewat tutup_outlet() dengan tanggal 2026-11-30,
--    is_bom_enabled ikut mati, dan langkah manual khusus gudang muncul serta bisa dicentang.
-- 3. Kontrol negatif: GUDANG PUSAT (type='office') tetap DITOLAK oleh tutup_outlet().
-- 4. Guard cutoff: insert ecommerce_sales tanggal 2026-12-01 DITOLAK, sedangkan 2026-11-30 LOLOS.
-- 5. Guard cutoff: insert platform_settlements tiktok_shop tanggal 2026-12-01 DITOLAK.
-- 6. Guard cutoff: insert orders sales_source='tiktok_shop' tanggal 2026-12-01 DITOLAK.
--
-- Seluruhnya BEGIN … ROLLBACK, sebagai Admin Dev. Sukses = baris 't7: LULUS'.
BEGIN;
SELECT set_config('request.jwt.claims',
  '{"sub":"6440a568-d9f3-45d3-b7d7-16e4b3166ab2","role":"authenticated"}', true);

DO $$
DECLARE
  v_gudang_sso   uuid := 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b91';
  v_gudang_pusat uuid := 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b90';
  v_tiktok_id    uuid;
  v_n            int;
  v_status       jsonb;
  v_ditolak      boolean;
  v_entity_id    uuid;
  v_channel_id   uuid;
BEGIN
  -- 1. Outlet virtual marketplace sudah nonaktif dengan nonaktif_at 2026-11-30
  SELECT count(*) INTO v_n
    FROM public.outlets
   WHERE slug IN ('tiktok-shop', 'shopee')
     AND type = 'marketplace'
     AND status = 'inactive'
     AND is_active = false
     AND to_char(nonaktif_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') = '2026-11-30';
  IF v_n <> 2 THEN
    RAISE EXCEPTION 'ASERSI GAGAL 1: outlet marketplace aktif/tanggal tutup salah (ketemu % dari 2)', v_n;
  END IF;

  -- 2. Tutup GUDANG SS ONLINE via tutup_outlet()
  IF (SELECT status FROM public.outlets WHERE id = v_gudang_sso) = 'active' THEN
    PERFORM public.tutup_outlet(v_gudang_sso, DATE '2026-11-30', 'Uji T7 penutupan permanen SS Online');
  END IF;

  IF (SELECT is_bom_enabled FROM public.outlets WHERE id = v_gudang_sso) IS TRUE THEN
    RAISE EXCEPTION 'ASERSI GAGAL 2a: is_bom_enabled GUDANG SS ONLINE tidak dimatikan';
  END IF;

  -- Penjaga status menahan reaktivasi diam-diam di luar RPC
  UPDATE public.outlets SET status = 'active', is_active = true WHERE id = v_gudang_sso;
  IF (SELECT status FROM public.outlets WHERE id = v_gudang_sso) <> 'inactive' THEN
    RAISE EXCEPTION 'ASERSI GAGAL 2b: GUDANG SS ONLINE bisa diaktifkan kembali di luar RPC';
  END IF;

  -- Checklist memuat langkah manual khusus gudang (bukan kanal_online/merchant_ojol)
  v_status := public.status_penutupan_outlet(v_gudang_sso);
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_status->'langkah') e
     WHERE e->>'kunci' = 'merchant_marketplace'
  ) THEN
    RAISE EXCEPTION 'ASERSI GAGAL 2c: langkah merchant_marketplace tidak muncul untuk gudang';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_status->'langkah') e
     WHERE e->>'kunci' IN ('kanal_online', 'merchant_ojol')
  ) THEN
    RAISE EXCEPTION 'ASERSI GAGAL 2d: langkah outlet retail ikut muncul untuk gudang';
  END IF;

  -- Centang langkah manual gudang berhasil
  PERFORM public.centang_langkah_penutupan(v_gudang_sso, 'merchant_marketplace', 'Uji T7 toko tutup', false);
  PERFORM public.centang_langkah_penutupan(v_gudang_sso, 'import_ecommerce_tutup', 'Uji T7 closing selesai', false);

  -- 3. Kontrol negatif: GUDANG PUSAT (type='office') WAJIB ditolak
  v_ditolak := false;
  BEGIN
    PERFORM public.tutup_outlet(v_gudang_pusat, DATE '2026-11-30', 'Uji T7 tidak boleh menutup gudang pusat');
  EXCEPTION WHEN OTHERS THEN
    v_ditolak := true;
  END;
  IF NOT v_ditolak THEN
    RAISE EXCEPTION 'ASERSI GAGAL 3: GUDANG PUSAT (type=office) seharusnya ditolak oleh tutup_outlet';
  END IF;

  -- 4. Guard cutoff ecommerce_sales
  SELECT id INTO v_entity_id FROM public.ecommerce_entities LIMIT 1;
  SELECT id INTO v_channel_id FROM public.ecommerce_channels LIMIT 1;
  IF v_entity_id IS NOT NULL AND v_channel_id IS NOT NULL THEN
    -- 4a. 2026-12-01 wajib ditolak
    v_ditolak := false;
    BEGIN
      INSERT INTO public.ecommerce_sales (entity_id, channel_id, order_id, order_date, total_amount)
      VALUES (v_entity_id, v_channel_id, 'UJI-T7-DES-001', TIMESTAMPTZ '2026-12-01 00:01:00+07', 50000);
    EXCEPTION WHEN OTHERS THEN
      v_ditolak := true;
    END;
    IF NOT v_ditolak THEN
      RAISE EXCEPTION 'ASERSI GAGAL 4a: ecommerce_sales tanggal 2026-12-01 seharusnya ditolak';
    END IF;

    -- 4b. 2026-11-30 (backfill closing) wajib lolos
    INSERT INTO public.ecommerce_sales (entity_id, channel_id, order_id, order_date, total_amount)
    VALUES (v_entity_id, v_channel_id, 'UJI-T7-NOV-001', TIMESTAMPTZ '2026-11-30 23:30:00+07', 50000);
  END IF;

  -- 5. Guard cutoff platform_settlements
  SELECT id INTO v_tiktok_id FROM public.outlets WHERE slug = 'tiktok-shop' LIMIT 1;
  IF v_tiktok_id IS NOT NULL THEN
    v_ditolak := false;
    BEGIN
      INSERT INTO public.platform_settlements (outlet_id, platform, tanggal, gross_sales, net_payout)
      VALUES (v_tiktok_id, 'tiktok_shop', DATE '2026-12-01', 100000, 85000);
    EXCEPTION WHEN OTHERS THEN
      v_ditolak := true;
    END;
    IF NOT v_ditolak THEN
      RAISE EXCEPTION 'ASERSI GAGAL 5: platform_settlements tiktok_shop 2026-12-01 seharusnya ditolak';
    END IF;
  END IF;

  -- 6. Guard cutoff orders marketplace
  IF v_tiktok_id IS NOT NULL THEN
    v_ditolak := false;
    BEGIN
      INSERT INTO public.orders (outlet_id, sales_source, status, total_amount, created_at)
      VALUES (v_tiktok_id, 'tiktok_shop', 'completed', 50000, TIMESTAMPTZ '2026-12-01 09:00:00+07');
    EXCEPTION WHEN OTHERS THEN
      v_ditolak := true;
    END;
    IF NOT v_ditolak THEN
      RAISE EXCEPTION 'ASERSI GAGAL 6: orders tiktok_shop 2026-12-01 seharusnya ditolak';
    END IF;
  END IF;
END $$;
SELECT 't7: LULUS' AS hasil;
ROLLBACK;
