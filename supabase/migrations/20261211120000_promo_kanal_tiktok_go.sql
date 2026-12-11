-- 20261211120000_promo_kanal_tiktok_go.sql
--
-- TikTok Go dipisah dari Food Apps di pilihan kanal promo (permintaan user
-- 11 Des 2026): promo bisa berlaku di GoFood/GrabFood/ShopeeFood tanpa TikTok Go,
-- atau sebaliknya.
--
-- Kolom baru outlet_promos.apply_to_tiktok_go, BOLEH NULL tanpa default:
--   NULL  = ikut apply_to_food_apps (perilaku lama; semua promo yang ada dan
--           promo dari editor marcom yang belum kenal kolom ini tetap sama).
--   true/false = ditulis eksplisit oleh editor admin-dashboard.
-- Dibaca:
--   - pos-kasir lib/promo-calculator.ts → promoBerlakuDiKanal() untuk kanal
--     tiktok / tiktokgo / tiktok_go
--   - admin-dashboard pos-admin/promo (saklar "TikTok Go", lib/hargaPromoPerKanal.ts → tiktokGoAktif)
--
-- Urutan rilis: migration ini WAJIB di-apply sebelum kode admin-dashboard
-- (page.tsx menyebut kolom ini di SELECT). Kode pos-kasir aman di urutan apa pun.
--
-- Tanpa DROP (konektor MCP menolak SQL ber-DROP): trigger diganti dengan
-- CREATE OR REPLACE TRIGGER. Idempoten.

ALTER TABLE public.outlet_promos
  ADD COLUMN IF NOT EXISTS apply_to_tiktok_go boolean;

COMMENT ON COLUMN public.outlet_promos.apply_to_tiktok_go IS
  'Promo berlaku di TikTok Go. NULL = ikut apply_to_food_apps (promo lama / editor marcom). Beli X Gratis Y wajib bukan true.';

-- Riwayat promo: perubahan saklar TikTok Go ikut tercatat (definisi 20261211110000 + apply_to_tiktok_go).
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
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
    OR OLD.quota_scope IS DISTINCT FROM NEW.quota_scope
  )
  EXECUTE FUNCTION public.catat_riwayat_promo();

-- Pengetahuan bot CS: tandai ulang saat saklar TikTok Go berubah (definisi 20261211110000 + apply_to_tiktok_go).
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
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
  )
  EXECUTE FUNCTION kb_cs.tandai();
