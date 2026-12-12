-- 20261212090000_promo_pembulatan_per_kanal.sql
--
-- Pembulatan harga promo per Food App (permintaan user 12 Des 2026). Tiap
-- aplikasi membulatkan harga promo dengan caranya sendiri, mis. promo 12%:
--   GrabFood   → tidak dibulatkan (55.440)
--   GoFood     → ke Rp 100       (45.760 → 45.800)
--   ShopeeFood → ke Rp 500       (45.760 → 46.000)
-- Diskonnya tetap satu (satu baris outlet_promos per outlet/menu); hanya
-- pembulatannya yang boleh berbeda per aplikasi.
--
-- Kolom baru outlet_promos.pembulatan_per_kanal (jsonb, BOLEH NULL):
--   {"gofood":100,"grabfood":0,"shopeefood":500,"tiktok_go":0}
--   - kunci = nama kolom saklar tanpa "apply_to_": gofood, grabfood,
--     shopeefood, tiktok_go;
--   - nilai 0 = tidak dibulatkan, 100/500/1000 = kelipatan pembulatan ke atas;
--   - kunci yang tidak ada / kolom NULL = ikut pembulatan_harga (perilaku lama).
--   Kasir Toko & Order Website tetap memakai pembulatan_harga.
-- Dibaca:
--   - pos-kasir lib/promo-calculator.ts → pembulatanUntukKanal
--   - admin-dashboard lib/hargaPromoPerKanal.ts → pembulatanKanal
--   - POS native Promo.roundingFor (v1.3.40)
--
-- Urutan rilis: WAJIB di-apply sebelum kode admin-dashboard (SELECT menyebut
-- kolom ini). pos-kasir & native aman di urutan apa pun (select '*').
--
-- Tanpa DROP (konektor MCP menolak): trigger diganti dengan CREATE OR REPLACE
-- TRIGGER. Idempoten.

ALTER TABLE public.outlet_promos
  ADD COLUMN IF NOT EXISTS pembulatan_per_kanal jsonb;

COMMENT ON COLUMN public.outlet_promos.pembulatan_per_kanal IS
  'Pembulatan harga promo per Food App: {"gofood":100,"grabfood":0,"shopeefood":500,"tiktok_go":0}. 0 = tidak dibulatkan; kunci tidak ada / NULL = ikut pembulatan_harga.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.outlet_promos'::regclass
       AND conname = 'outlet_promos_pembulatan_per_kanal_check'
  ) THEN
    ALTER TABLE public.outlet_promos
      ADD CONSTRAINT outlet_promos_pembulatan_per_kanal_check
      CHECK (
        pembulatan_per_kanal IS NULL
        OR (
          jsonb_typeof(pembulatan_per_kanal) = 'object'
          AND NOT jsonb_path_exists(
            pembulatan_per_kanal,
            '$.keyvalue() ? (!(@.key == "gofood" || @.key == "grabfood" || @.key == "shopeefood" || @.key == "tiktok_go"))'
          )
          AND NOT jsonb_path_exists(pembulatan_per_kanal, '$.* ? (@.type() != "number")')
          AND NOT jsonb_path_exists(
            pembulatan_per_kanal,
            '$.* ? (!(@ == 0 || @ == 100 || @ == 500 || @ == 1000))'
          )
        )
      );
  END IF;
END $$;

-- Riwayat promo: perubahan pembulatan per kanal ikut tercatat (definisi 20261211140000 + pembulatan_per_kanal).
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
    OR OLD.pembulatan_per_kanal IS DISTINCT FROM NEW.pembulatan_per_kanal
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
    OR OLD.quota_scope IS DISTINCT FROM NEW.quota_scope
  )
  EXECUTE FUNCTION public.catat_riwayat_promo();

-- Pengetahuan bot CS: tandai ulang saat pembulatan per kanal berubah (definisi 20261211140000 + pembulatan_per_kanal).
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
    OR OLD.pembulatan_per_kanal IS DISTINCT FROM NEW.pembulatan_per_kanal
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
  )
  EXECUTE FUNCTION kb_cs.tandai();
