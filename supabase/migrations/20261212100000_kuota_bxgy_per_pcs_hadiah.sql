-- Kuota promo Buy X Get Y dihitung per PCS hadiah, bukan per struk.
--
-- Latar (12 Des 2026, promo 12.12 B1G1 kelipatan): kuota di sheet manajemen
-- ditulis dalam pcs Sapi Reguler gratis (Empang 150, BCC 100, ..., target
-- global 2.000 pcs), tetapi apply_buy_x_get_y_redemption menambah pemakaian +1
-- per order. Beli 3 gratis 3 hanya memakan 1 kuota, jadi outlet berkuota 150
-- bisa membagikan ratusan pcs lebih banyak. Keputusan owner: per pcs, KETAT
-- (order yang melewati kuota ditolak). Kasir native & web memangkas jumlah
-- hadiah ke sisa kuota supaya order seperti itu tidak terbentuk.
--
-- Patch terarah atas definisi LIVE (pg_get_functiondef + replace + asersi),
-- bukan salinan ulang: fungsi ini juga didefinisikan berkas 2030
-- (20300110000002) yang jalan paling akhir saat replay; definisi live sudah
-- menyimpang dari berkas-berkas itu.

DO $$
DECLARE
  v_def text;
  v_lama constant text := 'increment_promo_usage(v_item.promo_id, 1)';
  v_baru constant text := 'increment_promo_usage(v_item.promo_id, greatest(v_reward_total, 1))';
BEGIN
  SELECT pg_get_functiondef('public.apply_buy_x_get_y_redemption()'::regprocedure) INTO v_def;

  IF position(v_baru IN v_def) > 0 THEN
    RAISE NOTICE 'apply_buy_x_get_y_redemption sudah per pcs, dilewati';
    RETURN;
  END IF;

  IF (length(v_def) - length(replace(v_def, v_lama, ''))) / length(v_lama) <> 1 THEN
    RAISE EXCEPTION 'pola % tidak ditemukan tepat satu kali', v_lama;
  END IF;
  IF position('v_reward_total' IN v_def) = 0 THEN
    RAISE EXCEPTION 'v_reward_total tidak ada di definisi live';
  END IF;

  EXECUTE replace(v_def, v_lama, v_baru);
END $$;

DO $$
DECLARE v_def text;
BEGIN
  SELECT pg_get_functiondef('public.apply_buy_x_get_y_redemption()'::regprocedure) INTO v_def;
  IF position('greatest(v_reward_total, 1)' IN v_def) = 0 THEN
    RAISE EXCEPTION 'patch kuota per pcs tidak terpasang';
  END IF;
  IF position('search_path' IN v_def) = 0 THEN
    RAISE EXCEPTION 'SET search_path hilang';
  END IF;
END $$;
