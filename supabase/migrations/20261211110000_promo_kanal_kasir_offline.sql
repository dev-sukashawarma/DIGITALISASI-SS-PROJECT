-- 20261211110000_promo_kanal_kasir_offline.sql
--
-- Promo POS kini bisa dipilih per kanal secara mandiri. Dulu promo SELALU berlaku
-- di kasir offline; Food Apps & Order Website hanya bisa DITAMBAHKAN, sehingga
-- promo "Food Apps saja" mustahil dibuat (permintaan user 11 Des 2026).
--
-- Kolom baru outlet_promos.apply_to_offline (default TRUE = perilaku lama, jadi
-- semua promo yang ada tidak berubah). Dibaca:
--   - pos-kasir lib/promo-calculator.ts → promoBerlakuDiKanal()
--   - route walk-in / checkout (kiosk) / orders/manual → saring promo sebelum
--     menghitung harga & mencatat promo terpakai (kuota)
--   - admin-dashboard pos-admin/promo (toggle "Kasir Toko (Walk-in & Kiosk)")
--
-- Urutan rilis: migration ini WAJIB di-apply sebelum kode admin-dashboard
-- (page.tsx menyebut kolom ini di SELECT). Kode pos-kasir aman di urutan apa pun
-- (select('*'); kolom tak ada = undefined = berlaku di kasir).
--
-- Tanpa DROP: konektor MCP menolak SQL ber-DROP; trigger diganti dengan
-- CREATE OR REPLACE TRIGGER (PG14+). Idempoten.

ALTER TABLE public.outlet_promos
  ADD COLUMN IF NOT EXISTS apply_to_offline boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.outlet_promos.apply_to_offline IS
  'Promo berlaku di kasir offline (walk-in, kiosk, order manual non-food-app). Pasangan apply_to_food_apps. Beli X Gratis Y wajib true.';

-- Beli X Gratis Y hanya untuk kasir POS (apply_buy_x_get_y_redemption menolak
-- order non-POS) — jangan sampai tersimpan sebagai "bukan kasir".
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.outlet_promos'::regclass
       AND conname = 'outlet_promos_bxgy_wajib_kasir'
  ) THEN
    ALTER TABLE public.outlet_promos
      ADD CONSTRAINT outlet_promos_bxgy_wajib_kasir
      CHECK (discount_type <> 'buy_one_get_one' OR apply_to_offline);
  END IF;
END $$;

-- Riwayat promo: perubahan kanal kasir ikut tercatat (definisi lama + apply_to_offline).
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
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
    OR OLD.quota_scope IS DISTINCT FROM NEW.quota_scope
  )
  EXECUTE FUNCTION public.catat_riwayat_promo();

-- Pengetahuan bot CS: tandai ulang saat kanal kasir berubah (definisi lama + apply_to_offline).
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
    OR OLD.outlet_id IS DISTINCT FROM NEW.outlet_id
    OR OLD.excluded_menu_item_ids IS DISTINCT FROM NEW.excluded_menu_item_ids
    OR OLD.usage_limit IS DISTINCT FROM NEW.usage_limit
  )
  EXECUTE FUNCTION kb_cs.tandai();
