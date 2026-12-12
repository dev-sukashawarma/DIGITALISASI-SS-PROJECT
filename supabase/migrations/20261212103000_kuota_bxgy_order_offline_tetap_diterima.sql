-- Order antrean offline yang melewati kuota Buy X Get Y tetap diterima.
--
-- Lanjutan 20261212100000 (kuota per pcs, ketat). Kasir native memangkas
-- hadiah ke sisa kuota, tetapi tablet yang sempat offline belum melihat
-- pemakaian dari order-order offline-nya sendiri. Saat sinkron, order seperti
-- itu ditolak create_order_with_items (satu transaksi) sehingga SELURUH
-- penjualannya hilang dan tablet mengirim ulang tiap 2 menit tanpa henti —
-- padahal makanan dan uang sudah berpindah.
--
-- Keputusan owner 12 Des 2026: order dari antrean offline (is_offline_sync,
-- atau dibuat >2 menit sebelum tiba di server) tetap dicatat walau melewati
-- kuota, dan pemakaiannya tetap dihitung (kuota boleh tampil > batas). Order
-- yang masuk langsung tetap ditolak bila melewati kuota.
--
-- Patch terarah atas definisi LIVE; fungsi ini juga ada di berkas 2030.

DO $$
DECLARE
  v_def text;
  v_lama constant text :=
'    IF NOT public.increment_promo_usage(v_item.promo_id, greatest(v_reward_total, 1)) THEN
      RAISE EXCEPTION ''PROMO_QUOTA_EXCEEDED: kuota promo sudah habis'';
    END IF;';
  v_baru constant text :=
'    IF NOT public.increment_promo_usage(v_item.promo_id, greatest(v_reward_total, 1)) THEN
      IF coalesce(v_order.is_offline_sync, false)
         OR v_order.created_at < now() - interval ''2 minutes'' THEN
        -- Order antrean offline: catat penjualannya, hitung pemakaiannya walau lewat batas.
        IF v_promo.quota_scope = ''global'' AND v_promo.quota_pool_id IS NOT NULL THEN
          UPDATE public.promo_quota_pools
          SET current_usage = coalesce(current_usage, 0) + greatest(v_reward_total, 1)
          WHERE id = v_promo.quota_pool_id
          RETURNING current_usage INTO v_trigger_qty;
          UPDATE public.outlet_promos SET current_usage = v_trigger_qty
          WHERE quota_pool_id = v_promo.quota_pool_id;
        ELSE
          UPDATE public.outlet_promos
          SET current_usage = coalesce(current_usage, 0) + greatest(v_reward_total, 1)
          WHERE id = v_item.promo_id;
        END IF;
      ELSE
        RAISE EXCEPTION ''PROMO_QUOTA_EXCEEDED: kuota promo sudah habis'';
      END IF;
    END IF;';
BEGIN
  SELECT replace(pg_get_functiondef('public.apply_buy_x_get_y_redemption()'::regprocedure), E'\r', '') INTO v_def;

  IF position('Order antrean offline: catat penjualannya' IN v_def) > 0 THEN
    RAISE NOTICE 'sudah terpasang, dilewati';
    RETURN;
  END IF;
  IF (length(v_def) - length(replace(v_def, v_lama, ''))) / length(v_lama) <> 1 THEN
    RAISE EXCEPTION 'blok kuota tidak ditemukan tepat satu kali (jalankan 20261212100000 dulu)';
  END IF;

  EXECUTE replace(v_def, v_lama, v_baru);

  SELECT pg_get_functiondef('public.apply_buy_x_get_y_redemption()'::regprocedure) INTO v_def;
  IF position('Order antrean offline: catat penjualannya' IN v_def) = 0
     OR position('search_path' IN v_def) = 0
     OR position('greatest(v_reward_total, 1)' IN v_def) = 0 THEN
    RAISE EXCEPTION 'patch order offline tidak terpasang utuh';
  END IF;
END $$;
