-- 20261211130000_promo_kanal_per_food_app.sql
--
-- Food Apps dipecah per aplikasi di pilihan kanal promo (permintaan user
-- 11 Des 2026): promo bisa berlaku di GrabFood saja, GoFood + ShopeeFood, dst.
-- Melanjutkan 20261211120000 (apply_to_tiktok_go) dengan pola yang sama.
--
-- Kolom baru outlet_promos.apply_to_gofood / apply_to_grabfood /
-- apply_to_shopeefood, BOLEH NULL tanpa default:
--   NULL       = ikut apply_to_food_apps (promo lama & editor marcom tidak berubah).
--   true/false = ditulis eksplisit oleh editor admin-dashboard, yang juga
--                menulis apply_to_food_apps = minimal satu Food App menyala.
-- Dibaca:
--   - pos-kasir lib/promo-calculator.ts → promoBerlakuDiKanal()
--   - admin-dashboard pos-admin/promo (lib/hargaPromoPerKanal.ts → foodAppAktif)
--
-- Urutan rilis: WAJIB di-apply sebelum kode admin-dashboard (SELECT menyebut
-- kolom ini). Kode pos-kasir aman di urutan apa pun.
--
-- Tanpa DROP (konektor MCP menolak): trigger diganti dengan CREATE OR REPLACE
-- TRIGGER. Idempoten.

ALTER TABLE public.outlet_promos
  ADD COLUMN IF NOT EXISTS apply_to_gofood boolean,
  ADD COLUMN IF NOT EXISTS apply_to_grabfood boolean,
  ADD COLUMN IF NOT EXISTS apply_to_shopeefood boolean;

COMMENT ON COLUMN public.outlet_promos.apply_to_gofood IS
  'Promo berlaku di GoFood. NULL = ikut apply_to_food_apps (promo lama / editor marcom).';
COMMENT ON COLUMN public.outlet_promos.apply_to_grabfood IS
  'Promo berlaku di GrabFood. NULL = ikut apply_to_food_apps (promo lama / editor marcom).';
COMMENT ON COLUMN public.outlet_promos.apply_to_shopeefood IS
  'Promo berlaku di ShopeeFood. NULL = ikut apply_to_food_apps (promo lama / editor marcom).';

-- Riwayat promo: perubahan saklar per Food App ikut tercatat (definisi 20261211120000 + gofood/grabfood/shopeefood).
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
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
    OR OLD.quota_scope IS DISTINCT FROM NEW.quota_scope
  )
  EXECUTE FUNCTION public.catat_riwayat_promo();

-- Pengetahuan bot CS: tandai ulang saat saklar per Food App berubah (definisi 20261211120000 + gofood/grabfood/shopeefood).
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
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
  )
  EXECUTE FUNCTION kb_cs.tandai();
