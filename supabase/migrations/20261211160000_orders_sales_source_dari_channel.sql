-- sales_source order Food Apps & TikTok GO diisi dari channel.
--
-- Masalah: POS native mengirim order lewat RPC create_order_with_items yang tidak
-- pernah mengisi sales_source, sehingga kolom jatuh ke nilai bawaan 'pos' walau
-- channel = shopeefood/gofood/grabfood/tiktokgo (63.565 order sejak 13 Agu 2026).
-- Omzet/HPP/Laba Rugi aman (membaca channel lebih dulu), tetapi pembaca sales_source
-- mentah salah: kolom PCS Rekap Bulanan (menu_sales_spv), tab Pendapatan Outlet
-- finance, sales_hourly_spv.
--
-- 1. Trigger BEFORE INSERT/UPDATE: sales_source diturunkan dari channel untuk kanal
--    Food Apps & TikTok GO. Nama 'trg_a_…' supaya jalan sebelum trigger lain
--    (force_online_sales_source & tandai_preorder_wa tetap menang sesudahnya).
-- 2. Backfill bertahap lewat pg_cron dini hari (03.00 WIB): tabel orders ada di
--    publikasi realtime, dan tiap event UPDATE membuat tablet POS menarik ulang
--    data — 63 ribu UPDATE sekaligus di jam buka akan membanjiri tablet kasir.
--    Order batal/void dilewati (trigger handle_void_order bisa menulis ulang nominal).

CREATE OR REPLACE FUNCTION public.orders_sales_source_dari_channel()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_ch     text := lower(btrim(coalesce(NEW.channel, '')));
  v_target text;
BEGIN
  v_target := CASE
    WHEN v_ch IN ('gofood', 'grabfood', 'shopeefood') THEN v_ch
    WHEN v_ch IN ('tiktok', 'tiktokgo', 'tiktok_go') THEN 'tiktok'
    ELSE NULL
  END;

  -- Hanya menimpa nilai bawaan/turunan kanal; 'online', 'app', 'tiktok_shop',
  -- 'shopee_shop' yang ditulis sengaja tidak disentuh.
  IF v_target IS NOT NULL
     AND lower(coalesce(NEW.sales_source, 'pos')) IN
         ('pos', 'gofood', 'grabfood', 'shopeefood', 'tiktok', 'tiktokgo', 'tiktok_go') THEN
    NEW.sales_source := v_target;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_a_orders_sales_source_dari_channel
  BEFORE INSERT OR UPDATE OF channel, sales_source ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_sales_source_dari_channel();

-- Backfill satu batch; mengembalikan jumlah baris yang diubah. Saat tidak ada
-- lagi yang perlu diubah, job cron menghapus jadwalnya sendiri.
CREATE OR REPLACE FUNCTION public.backfill_sales_source_dari_channel(p_batas int DEFAULT 4000)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_n int;
BEGIN
  WITH target AS (
    SELECT o.id
    FROM public.orders o
    WHERE lower(btrim(coalesce(o.channel, ''))) IN
          ('gofood', 'grabfood', 'shopeefood', 'tiktok', 'tiktokgo', 'tiktok_go')
      AND coalesce(o.sales_source, 'pos') = 'pos'
      AND o.status NOT IN ('cancelled', 'void', 'canceled', 'dibatalkan')
      AND o.voided_by IS NULL
    ORDER BY o.created_at DESC
    LIMIT p_batas
  )
  UPDATE public.orders o
     SET sales_source = CASE
           WHEN lower(btrim(o.channel)) IN ('tiktok', 'tiktokgo', 'tiktok_go') THEN 'tiktok'
           ELSE lower(btrim(o.channel))
         END
    FROM target t
   WHERE o.id = t.id;

  GET DIAGNOSTICS v_n = ROW_COUNT;

  IF v_n = 0 THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'backfill-sales-source-dari-channel';
  END IF;

  RETURN v_n;
END;
$$;

REVOKE ALL ON FUNCTION public.backfill_sales_source_dari_channel(int) FROM PUBLIC, anon, authenticated;

-- 03.00–03.58 WIB (20.00–20.58 UTC), tiap 2 menit, 4.000 baris per batch.
SELECT cron.schedule(
  'backfill-sales-source-dari-channel',
  '*/2 20 * * *',
  $cron$SELECT public.backfill_sales_source_dari_channel(4000)$cron$
);
