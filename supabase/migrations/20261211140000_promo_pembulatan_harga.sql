-- 20261211140000_promo_pembulatan_harga.sql
--
-- Opsi pembulatan harga sesudah diskon (permintaan user 11 Des 2026): harga
-- promo dibulatkan KE ATAS ke kelipatan Rp 100 / Rp 500 / Rp 1.000, tidak
-- pernah melebihi harga acuan kanal. Contoh 12% dari 63.000 = 55.440 → 55.500
-- (kelipatan 500) atau 56.000 (kelipatan 1.000).
--
-- Kolom baru outlet_promos.pembulatan_harga, BOLEH NULL tanpa default:
--   NULL = tidak dibulatkan (promo lama & editor marcom tidak berubah).
-- Dibaca:
--   - pos-kasir lib/promo-calculator.ts → calculateItemPrice / bulatkanHargaPromo
--   - admin-dashboard pos-admin/promo (lib/hargaPromoPerKanal.ts → hitungHargaPromo)
--   - Order Online: promo per menu dikirim sebagai potongan nominal setara harga
--     bulat; promo semua menu tidak dibulatkan di website.
--
-- Urutan rilis: WAJIB di-apply sebelum kode admin-dashboard (SELECT menyebut
-- kolom ini). Kode pos-kasir aman di urutan apa pun.
--
-- Tanpa DROP (konektor MCP menolak): trigger diganti dengan CREATE OR REPLACE
-- TRIGGER. Idempoten.

ALTER TABLE public.outlet_promos
  ADD COLUMN IF NOT EXISTS pembulatan_harga integer;

COMMENT ON COLUMN public.outlet_promos.pembulatan_harga IS
  'Harga promo dibulatkan ke atas ke kelipatan ini (100/500/1000), maksimal harga acuan. NULL = tidak dibulatkan.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.outlet_promos'::regclass
       AND conname = 'outlet_promos_pembulatan_harga_check'
  ) THEN
    ALTER TABLE public.outlet_promos
      ADD CONSTRAINT outlet_promos_pembulatan_harga_check
      CHECK (pembulatan_harga IS NULL OR pembulatan_harga IN (100, 500, 1000));
  END IF;
END $$;

-- Riwayat promo: perubahan perubahan pembulatan ikut tercatat (definisi 20261211130000 + pembulatan_harga).
CREATE OR REPLACE TRIGGER trg_riwayat_promo_ubah
  AFTER UPDATE ON public.outlet_promos
  FOR EACH ROW
  WHEN (
    OLD.is_active IS DISTINCT FROM NEW.is_active
    OR OLD.is_assigned IS DISTINCT FROM NEW.is_assigned
    OR OLD.promo_name IS DISTINCT FROM NEW.promo_name
    OR OLD.scope IS DISTINCT FROM NEW.scope
    OR OLD.menu_item_id IS DISTINCT FROM NEW.menu_item_id
    OR OLD.discount_type IS DISTINCT FROM NEW.discount_type
    OR OLD.discount_value IS DISTINCT FROM NEW.discount_value
    OR OLD.min_purchase IS DISTINCT FROM NEW.min_purchase
    OR OLD.start_date IS DISTINCT FROM NEW.start_date
    OR OLD.end_date IS DISTINCT FROM NEW.end_date
    OR OLD.daily_start_time IS DISTINCT FROM NEW.daily_start_time
    OR OLD.daily_end_time IS DISTINCT FROM NEW.daily_end_time
    OR OLD.daily_schedule IS DISTINCT FROM NEW.daily_schedule
    OR OLD.buy_quantity IS DISTINCT FROM NEW.buy_quantity
    OR OLD.get_quantity IS DISTINCT FROM NEW.get_quantity
    OR OLD.reward_menu_item_id IS DISTINCT FROM NEW.reward_menu_item_id
    OR OLD.apply_to_food_apps IS DISTINCT FROM NEW.apply_to_food_apps
    OR OLD.apply_to_offline IS DISTINCT FROM NEW.apply_to_offline
    OR OLD.apply_to_tiktok_go IS DISTINCT FROM NEW.apply_to_tiktok_go
    OR OLD.apply_to_gofood IS DISTINCT FROM NEW.apply_to_gofood
    OR OLD.apply_to_grabfood IS DISTINCT FROM NEW.apply_to_grabfood
    OR OLD.apply_to_shopeefood IS DISTINCT FROM NEW.apply_to_shopeefood
    OR OLD.pembulatan_harga IS DISTINCT FROM NEW.pembulatan_harga
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
    OR OLD.quota_scope IS DISTINCT FROM NEW.quota_scope
  )
  EXECUTE FUNCTION public.catat_riwayat_promo();

-- Pengetahuan bot CS: tandai ulang saat pembulatan berubah (definisi 20261211130000 + pembulatan_harga).
CREATE OR REPLACE TRIGGER kb_cs_promo_ubah
  AFTER UPDATE ON public.outlet_promos
  FOR EACH ROW
  WHEN (
    OLD.is_active IS DISTINCT FROM NEW.is_active
    OR OLD.promo_name IS DISTINCT FROM NEW.promo_name
    OR OLD.scope IS DISTINCT FROM NEW.scope
    OR OLD.menu_item_id IS DISTINCT FROM NEW.menu_item_id
    OR OLD.discount_type IS DISTINCT FROM NEW.discount_type
    OR OLD.discount_value IS DISTINCT FROM NEW.discount_value
    OR OLD.min_purchase IS DISTINCT FROM NEW.min_purchase
    OR OLD.start_date IS DISTINCT FROM NEW.start_date
    OR OLD.end_date IS DISTINCT FROM NEW.end_date
    OR OLD.daily_start_time IS DISTINCT FROM NEW.daily_start_time
    OR OLD.daily_end_time IS DISTINCT FROM NEW.daily_end_time
    OR OLD.daily_schedule IS DISTINCT FROM NEW.daily_schedule
    OR OLD.buy_quantity IS DISTINCT FROM NEW.buy_quantity
    OR OLD.get_quantity IS DISTINCT FROM NEW.get_quantity
    OR OLD.reward_menu_item_id IS DISTINCT FROM NEW.reward_menu_item_id
    OR OLD.apply_to_food_apps IS DISTINCT FROM NEW.apply_to_food_apps
    OR OLD.apply_to_offline IS DISTINCT FROM NEW.apply_to_offline
    OR OLD.apply_to_tiktok_go IS DISTINCT FROM NEW.apply_to_tiktok_go
    OR OLD.apply_to_gofood IS DISTINCT FROM NEW.apply_to_gofood
    OR OLD.apply_to_grabfood IS DISTINCT FROM NEW.apply_to_grabfood
    OR OLD.apply_to_shopeefood IS DISTINCT FROM NEW.apply_to_shopeefood
    OR OLD.pembulatan_harga IS DISTINCT FROM NEW.pembulatan_harga
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
  )
  EXECUTE FUNCTION kb_cs.tandai();
