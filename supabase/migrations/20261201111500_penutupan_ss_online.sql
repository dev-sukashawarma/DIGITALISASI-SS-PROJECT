-- 20261201111500_penutupan_ss_online.sql
-- Fase 1 Penutupan Permanen SS Online (efektif 1 Desember 2026, hari terakhir jualan 30 Nov 2026).
-- Plan: docs/superpowers/plans/2026-12-01-penutupan-ss-online.md
-- Uji : supabase/verifikasi/penutupan_outlet/t7_gudang_ss_online.sql
--
-- Ringkasan perubahan:
-- 1. Perluas Wizard Penutupan Outlet (outlets_jaga_penutupan, _penutupan_ambil_outlet,
--    tutup_outlet, status_penutupan_outlet, centang_langkah_penutupan) agar mendukung
--    type = 'gudang' (GUDANG SS ONLINE) tanpa menyentuh GUDANG PUSAT (type = 'office').
-- 2. tutup_outlet() ikut mematikan is_bom_enabled = false agar trg_process_bom_stok()
--    tidak pernah memotong stok outlet/gudang yang sudah ditutup.
-- 3. status_penutupan_outlet() menampilkan langkah manual khusus gudang
--    (merchant_marketplace, import_ecommerce_tutup) dan memeriksa pesanan nyasar di
--    ecommerce_sales + orders marketplace untuk GUDANG SS ONLINE.
-- 4. Menonaktifkan 2 outlet virtual marketplace (tiktok-shop & shopee) dengan
--    nonaktif_at = 2026-11-30 23:59:59+07 dan mencatat audit log 'ditutup'.
-- 5. Memasang guard cutoff transaksi SS Online >= 2026-12-01 WIB pada ecommerce_sales,
--    orders (sales_source tiktok_shop/shopee_shop), dan platform_settlements —
--    tetap mengizinkan backfill & rekonsiliasi transaksi <= 2026-11-30 untuk closing Nov 2026.

-- ============================================================================
-- 1. Perluas penjaga status & pengambil outlet untuk type = 'gudang'
-- ============================================================================

CREATE OR REPLACE FUNCTION public.outlets_jaga_penutupan()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.type IN ('internal', 'mitra', 'gudang')
     AND OLD.status IN ('active', 'inactive')
     AND coalesce(current_setting('app.penutupan_outlet', true), '') <> 'on' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE NOTICE 'Outlet %: status aktif/nonaktif hanya berubah lewat Tutup Outlet atau Buka kembali', OLD.name;
      NEW.status      := OLD.status;
      NEW.is_active   := OLD.is_active;
      NEW.nonaktif_at := OLD.nonaktif_at;
      NEW.deleted_at  := OLD.deleted_at;
    END IF;
    IF OLD.status = 'inactive' AND NEW.app_enabled AND NOT coalesce(OLD.app_enabled, false) THEN
      RAISE NOTICE 'Outlet % sudah tutup: tidak bisa ditayangkan di aplikasi pelanggan', OLD.name;
      NEW.app_enabled := false;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public._penutupan_ambil_outlet(p_outlet_id uuid)
RETURNS public.outlets
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  o public.outlets%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.outlets WHERE id = p_outlet_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Outlet tidak ditemukan' USING ERRCODE = 'no_data_found';
  END IF;
  IF o.type NOT IN ('internal', 'mitra', 'gudang') THEN
    RAISE EXCEPTION 'Penutupan hanya untuk outlet Internal, Mitra, atau Gudang';
  END IF;
  RETURN o;
END;
$$;
REVOKE ALL ON FUNCTION public._penutupan_ambil_outlet(uuid) FROM PUBLIC, anon, authenticated;

-- ============================================================================
-- 2. tutup_outlet(): ikut mematikan is_bom_enabled = false (mempertahankan M3 RAB)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.tutup_outlet(p_outlet_id uuid, p_tanggal_terakhir date, p_alasan text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o          public.outlets%ROWTYPE;
  v_promo    int;
  v_rab_asli date;
BEGIN
  PERFORM public.penutupan_outlet_cek_peran('tulis');
  o := public._penutupan_ambil_outlet(p_outlet_id);
  IF o.status = 'pending' THEN
    RAISE EXCEPTION 'Outlet masih Persiapan — pakai Batalkan pembukaan di menu Pembukaan Outlet';
  END IF;
  IF o.status = 'inactive' OR NOT o.is_active THEN
    RAISE EXCEPTION 'Outlet % sudah ditutup', o.name;
  END IF;
  PERFORM public._penutupan_cek_tanggal_alasan(o, p_tanggal_terakhir, p_alasan);

  PERFORM set_config('app.penutupan_outlet', 'on', true);
  UPDATE public.outlets
     SET status = 'inactive', is_active = false,
         nonaktif_at = (p_tanggal_terakhir + time '23:59:59') AT TIME ZONE 'Asia/Jakarta',
         alasan_tutup = btrim(p_alasan), ditutup_by = auth.uid(),
         app_enabled = false,
         is_bom_enabled = false,
         penutupan_selesai_at = NULL, penutupan_selesai_by = NULL,
         updated_at = now()
   WHERE id = p_outlet_id;
  PERFORM set_config('app.penutupan_outlet', '', true);

  UPDATE public.outlet_promos SET is_active = false, updated_at = now()
   WHERE outlet_id = p_outlet_id AND is_active;
  GET DIAGNOSTICS v_promo = ROW_COUNT;

  SELECT max(berlaku_sampai) INTO v_rab_asli
    FROM public.rab_outlet_otomatis
   WHERE outlet_id = p_outlet_id AND berlaku_sampai > p_tanggal_terakhir;
  UPDATE public.rab_outlet_otomatis SET berlaku_sampai = greatest(berlaku_mulai, p_tanggal_terakhir)
   WHERE outlet_id = p_outlet_id AND berlaku_sampai > p_tanggal_terakhir;

  PERFORM public._pembukaan_outlet_log(p_outlet_id, o.name, 'ditutup', btrim(p_alasan),
    jsonb_build_object('tanggal_terakhir', p_tanggal_terakhir, 'promo_dimatikan', v_promo,
                       'rab_sampai_asli', v_rab_asli, 'bom_dimatikan', true));
END;
$$;

-- ============================================================================
-- 3. status_penutupan_outlet() & centang_langkah_penutupan() untuk gudang
--    (mempertahankan I1, I2, dan 20261119092500 info staf aktif + filter bot/test)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.status_penutupan_outlet(p_outlet_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o          public.outlets%ROWTYPE;
  v_tutup    timestamptz;
  v_tgl      date;
  v_langkah  jsonb := '[]'::jsonb;
  v_n        int;
  v_n2       int;
  v_nilai    numeric;
  v_info     text;
  c          record;
BEGIN
  PERFORM public.penutupan_outlet_cek_peran('baca');

  SELECT * INTO o FROM public.outlets WHERE id = p_outlet_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Outlet tidak ditemukan' USING ERRCODE = 'no_data_found';
  END IF;
  v_tutup := coalesce(o.nonaktif_at, now());
  v_tgl   := (v_tutup AT TIME ZONE 'Asia/Jakarta')::date;

  -- crew
  -- Akun mitra sengaja tidak dihitung (investor tetap pegang akses laporan, spec §6).
  -- Akun tester/bot (system_bot, testing, devai*) juga dikecualikan.
  SELECT count(*),
         string_agg(
           coalesce(nullif(btrim(name), ''), id::text) || ' (' || role || ')',
           ', ' ORDER BY name, id
         )
    INTO v_n, v_info
    FROM public.outlet_staff
   WHERE outlet_id = p_outlet_id
     AND status = 'active'
     AND role <> 'mitra'
     AND account_category NOT IN ('system_bot', 'testing')
     AND coalesce(name, '') NOT ILIKE 'devai%'
     AND coalesce(username, '') NOT ILIKE 'devai%';
  v_langkah := v_langkah || jsonb_build_object(
    'kunci','crew','label','Crew dipindah / dinonaktifkan','penanggung_jawab','HR',
    'wajib',true,'manual',false,'selesai',v_n = 0,
    'info', CASE WHEN v_n = 0 THEN NULL
                 ELSE v_n || ' staf masih aktif: ' || v_info END);

  -- penugasan AM & leader
  SELECT count(*) INTO v_n FROM public.am_outlet_assignments
   WHERE outlet_id = p_outlet_id AND (effective_to IS NULL OR effective_to >= (now() AT TIME ZONE 'Asia/Jakarta')::date);
  SELECT count(*) INTO v_n2 FROM public.staff_outlets so
    JOIN public.outlet_staff s ON s.id = so.staff_id
   WHERE so.outlet_id = p_outlet_id AND s.role = 'leader' AND s.status = 'active';
  v_langkah := v_langkah || jsonb_build_object(
    'kunci','penugasan','label','Penugasan AM & leader ditutup','penanggung_jawab','HR',
    'wajib',true,'manual',false,'selesai',v_n = 0 AND v_n2 = 0,
    'info', CASE WHEN v_n = 0 AND v_n2 = 0 THEN NULL
                 ELSE concat_ws(', ',
                   CASE WHEN v_n > 0 THEN v_n || ' penugasan AM masih berlaku' END,
                   CASE WHEN v_n2 > 0 THEN v_n2 || ' leader masih ditautkan' END) END);

  -- order menggantung (jendela 30 hari sebelum tutup sampai tanggal tutup)
  SELECT count(*) INTO v_n FROM public.orders
   WHERE outlet_id = p_outlet_id
     AND status NOT IN ('completed','cancelled')
     AND created_at >= v_tutup - interval '30 days'
     AND created_at <= v_tutup;
  SELECT count(*) INTO v_n2 FROM public.orders
   WHERE outlet_id = p_outlet_id
     AND status NOT IN ('completed','cancelled')
     AND created_at < v_tutup - interval '30 days';
  v_langkah := v_langkah || jsonb_build_object(
    'kunci','order','label','Tidak ada pesanan menggantung','penanggung_jawab','AM',
    'wajib',true,'manual',false,'selesai',v_n = 0,
    'info', NULLIF(concat_ws('; ',
      CASE WHEN v_n > 0 THEN v_n || ' pesanan belum selesai/batal' END,
      CASE WHEN v_n2 > 0 THEN v_n2 || ' pesanan macet lama (>30 hari sebelum tutup, diabaikan)' END), ''));

  -- pesanan sesudah tanggal tutup (peringatan)
  IF o.type = 'gudang' AND o.slug = 'gudang-ss-online' THEN
    SELECT coalesce(sum(x.n), 0), string_agg(x.ket || ': ' || x.n, ', ' ORDER BY x.ket)
      INTO v_n, v_info
      FROM (
        SELECT coalesce(sales_source, '-') || ' (' || to_char(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') || ')' AS ket,
               count(*) AS n
          FROM public.orders
         WHERE (outlet_id = p_outlet_id OR sales_source IN ('tiktok_shop', 'shopee_shop'))
           AND created_at > v_tutup
         GROUP BY 1
        UNION ALL
        SELECT 'ecommerce_sales (' || to_char(order_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') || ')' AS ket,
               count(*) AS n
          FROM public.ecommerce_sales
         WHERE order_date > v_tutup
         GROUP BY 1
      ) x;
  ELSE
    SELECT coalesce(sum(x.n),0), string_agg(x.ket || ': ' || x.n, ', ' ORDER BY x.ket) INTO v_n, v_info
      FROM (SELECT coalesce(sales_source,'-') || ' (' || to_char(created_at AT TIME ZONE 'Asia/Jakarta','YYYY-MM') || ')' ket,
                   count(*) n
              FROM public.orders
             WHERE outlet_id = p_outlet_id AND created_at > v_tutup
             GROUP BY 1) x;
  END IF;
  v_langkah := v_langkah || jsonb_build_object(
    'kunci','pesanan_nyasar','label','Pesanan masuk sesudah tanggal tutup','penanggung_jawab','Admin',
    'wajib',false,'manual',false,'selesai',v_n = 0,
    'info', CASE WHEN v_n = 0 THEN NULL ELSE v_n || ' pesanan: ' || v_info END);

  -- surat jalan & mutasi menggantung
  SELECT count(*) INTO v_n FROM public.surat_jalan
   WHERE outlet_id = p_outlet_id AND status IN ('draft','dikirim');
  SELECT count(*) INTO v_n2 FROM public.mutasi_antar_outlet
   WHERE (outlet_asal_id = p_outlet_id OR outlet_tujuan_id = p_outlet_id)
     AND status IN ('menunggu_persetujuan','menunggu_pengiriman','dikirim');
  v_langkah := v_langkah || jsonb_build_object(
    'kunci','sj','label','Surat jalan & mutasi stok beres','penanggung_jawab','Kitchen',
    'wajib',true,'manual',false,'selesai',v_n = 0 AND v_n2 = 0,
    'info', CASE WHEN v_n = 0 AND v_n2 = 0 THEN NULL
                 ELSE concat_ws(', ',
                   CASE WHEN v_n > 0 THEN v_n || ' surat jalan draft/dikirim' END,
                   CASE WHEN v_n2 > 0 THEN v_n2 || ' mutasi stok belum selesai' END) END);

  -- stok
  SELECT count(*) FILTER (WHERE saldo <> 0) INTO v_n FROM public.stok_balance WHERE outlet_id = p_outlet_id;
  SELECT round(coalesce(sum(nilai),0)) INTO v_nilai FROM public.nilai_persediaan_spv WHERE outlet_id = p_outlet_id;
  v_langkah := v_langkah || jsonb_build_object(
    'kunci','stok','label','Sisa stok dikosongkan','penanggung_jawab','Admin',
    'wajib',true,'manual',false,'selesai',v_n = 0,
    'info', CASE WHEN v_n = 0 THEN NULL
                 ELSE v_n || ' bahan, Rp ' || to_char(v_nilai, 'FM999G999G999G999') END);

  -- kas kecil (filter sama dengan Hub Approval finance)
  SELECT count(*) INTO v_n FROM public.petty_cash_expenses
   WHERE outlet_id = p_outlet_id AND status = 'pending' AND deleted_at IS NULL;
  SELECT count(*) INTO v_n2 FROM public.petty_cash_topups
   WHERE outlet_id = p_outlet_id AND status IN ('forwarded_to_finance','approved_by_finance');
  v_langkah := v_langkah || jsonb_build_object(
    'kunci','kas_kecil','label','Kas kecil bersih','penanggung_jawab','Finance',
    'wajib',true,'manual',false,'selesai',v_n = 0 AND v_n2 = 0,
    'info', CASE WHEN v_n = 0 AND v_n2 = 0 THEN NULL
                 ELSE concat_ws(', ',
                   CASE WHEN v_n > 0 THEN v_n || ' pengeluaran menunggu' END,
                   CASE WHEN v_n2 > 0 THEN v_n2 || ' top-up menunggu' END) END);

  -- langkah manual
  FOR c IN
    SELECT t.kunci, t.label, t.pj, t.wajib,
           pc.outlet_id IS NOT NULL AS dicentang, pc.oleh_nama, pc.dibuat_at, pc.catatan
      FROM (VALUES
        (1, 'kanal_online',           'Aplikasi pelanggan & Order Online mati',                              'Admin',           true,  o.type IN ('internal','mitra')),
        (2, 'merchant_ojol',          'Merchant GoFood/Grab/Shopee/TikTok GO ditutup',                       'Marcom',          true,  o.type IN ('internal','mitra')),
        (3, 'merchant_marketplace',   'Toko TikTok Shop & Shopee Seller ditutup / mode libur permanen',      'Marcom',          true,  o.type = 'gudang'),
        (4, 'import_ecommerce_tutup', 'Import susulan, settlement & closing Nov 2026 selesai',               'Finance / Admin', true,  o.type = 'gudang'),
        (5, 'mitra',                  'Bagi hasil bulan terakhir ditransfer',                                'Owner / Finance', true,  o.type = 'mitra'),
        (6, 'aset',
            CASE WHEN o.type = 'gudang'
                 THEN 'Aset gudang (printer resi, meja packing, freezer, perangkat) dipindah'
                 ELSE 'Aset (freezer, printer, tablet) dipindah' END,                                        'AM',              false, true),
        (7, 'biaya_rutin',
            CASE WHEN o.type = 'gudang'
                 THEN 'Biaya rutin gudang & langganan marketplace dihentikan'
                 ELSE 'Biaya rutin (sewa, PLN, internet) dihentikan' END,                                    'Finance',         false, true)
      ) AS t(urut, kunci, label, pj, wajib, tampil)
      LEFT JOIN public.outlet_penutupan_centang pc
        ON pc.outlet_id = p_outlet_id AND pc.kunci = t.kunci
     WHERE t.tampil
     ORDER BY t.urut
  LOOP
    v_langkah := v_langkah || jsonb_build_object(
      'kunci', c.kunci,
      'label', c.label,
      'penanggung_jawab', c.pj,
      'wajib', c.wajib,
      'manual', true,
      'selesai', c.dicentang AND (c.kunci <> 'kanal_online' OR o.app_enabled IS NOT TRUE),
      'info', CASE WHEN c.kunci = 'kanal_online' AND o.app_enabled THEN 'Outlet masih tampil di aplikasi pelanggan'
                   ELSE c.catatan END,
      'dicentang_oleh', CASE WHEN c.dicentang THEN coalesce(c.oleh_nama, 'sistem') END,
      'dicentang_at', CASE WHEN c.dicentang THEN to_char(c.dibuat_at AT TIME ZONE 'Asia/Jakarta', 'DD Mon YYYY HH24:MI') END);
  END LOOP;

  RETURN jsonb_build_object(
    'outlet_id', o.id,
    'nama', o.name,
    'jenis', o.type,
    'status', o.status,
    'nonaktif_at', to_char(o.nonaktif_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD'),
    'alasan_tutup', o.alasan_tutup,
    'penutupan_selesai_at', o.penutupan_selesai_at,
    'siap_selesai', NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(v_langkah) e
       WHERE (e->>'wajib')::boolean AND NOT (e->>'selesai')::boolean),
    'langkah', v_langkah);
END;
$$;

CREATE OR REPLACE FUNCTION public.centang_langkah_penutupan(
  p_outlet_id uuid, p_kunci text, p_catatan text, p_batal boolean DEFAULT false
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o public.outlets%ROWTYPE;
BEGIN
  PERFORM public.penutupan_outlet_cek_peran('centang');
  IF p_kunci NOT IN (
    'kanal_online','merchant_ojol','merchant_marketplace','import_ecommerce_tutup',
    'mitra','aset','biaya_rutin'
  ) THEN
    RAISE EXCEPTION 'Langkah % tidak bisa dicentang manual', p_kunci;
  END IF;
  SELECT * INTO o FROM public.outlets WHERE id = p_outlet_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Outlet tidak ditemukan' USING ERRCODE = 'no_data_found';
  END IF;
  IF o.status <> 'inactive' OR o.alasan_tutup IS NULL THEN
    RAISE EXCEPTION 'Outlet % tidak sedang dalam penutupan', o.name;
  END IF;

  IF p_batal THEN
    DELETE FROM public.outlet_penutupan_centang WHERE outlet_id = p_outlet_id AND kunci = p_kunci;
    PERFORM public._pembukaan_outlet_log(p_outlet_id, o.name, 'centang_dibatalkan', NULLIF(btrim(coalesce(p_catatan,'')),''),
      jsonb_build_object('kunci', p_kunci));
  ELSE
    INSERT INTO public.outlet_penutupan_centang (outlet_id, kunci, oleh, oleh_nama, catatan)
    VALUES (p_outlet_id, p_kunci, auth.uid(),
            (SELECT name FROM public.outlet_staff WHERE id = auth.uid()),
            NULLIF(btrim(coalesce(p_catatan,'')),''))
    ON CONFLICT (outlet_id, kunci) DO UPDATE
      SET oleh = EXCLUDED.oleh, oleh_nama = EXCLUDED.oleh_nama,
          catatan = EXCLUDED.catatan, dibuat_at = now();
    PERFORM public._pembukaan_outlet_log(p_outlet_id, o.name, 'centang', NULLIF(btrim(coalesce(p_catatan,'')),''),
      jsonb_build_object('kunci', p_kunci));
  END IF;
END;
$$;

-- ============================================================================
-- 4. Nonaktifkan outlet virtual marketplace (TikTok Shop & Shopee) per 30 Nov 2026
--    (pakai GUC app.penutupan_outlet agar trg_outlets_catat_nonaktif menghormati nonaktif_at)
-- ============================================================================

DO $$
DECLARE
  v_nonaktif_at constant timestamptz := (DATE '2026-11-30' + time '23:59:59') AT TIME ZONE 'Asia/Jakarta';
  v_alasan      constant text        := 'Unit bisnis SS Online ditutup permanen per 1 Desember 2026';
BEGIN
  PERFORM set_config('app.penutupan_outlet', 'on', true);

  UPDATE public.outlets
     SET status = 'inactive',
         is_active = false,
         is_bom_enabled = false,
         app_enabled = false,
         nonaktif_at = v_nonaktif_at,
         alasan_tutup = coalesce(alasan_tutup, v_alasan),
         penutupan_selesai_at = coalesce(penutupan_selesai_at, now()),
         updated_at = now()
   WHERE slug IN ('tiktok-shop', 'shopee')
     AND type = 'marketplace';

  PERFORM set_config('app.penutupan_outlet', '', true);

  INSERT INTO public.outlet_pembukaan_log (outlet_id, nama_outlet, aksi, alasan, detail, pelaku, pelaku_nama)
  SELECT o.id, o.name, 'ditutup', v_alasan,
         jsonb_build_object('tanggal_terakhir', '2026-11-30', 'migrasi', '20261201111500_penutupan_ss_online'),
         NULL, 'sistem (penutupan ss online)'
    FROM public.outlets o
   WHERE o.slug IN ('tiktok-shop', 'shopee')
     AND o.type = 'marketplace'
     AND NOT EXISTS (
       SELECT 1 FROM public.outlet_pembukaan_log l
        WHERE l.outlet_id = o.id AND l.aksi = 'ditutup'
     );
END $$;

-- ============================================================================
-- 5. Guard cutoff transaksi SS Online >= 2026-12-01 WIB
--    (Backfill & settlement <= 2026-11-30 tetap diperbolehkan untuk closing Nov 2026)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.ecommerce_sales_jaga_cutoff_tutup()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.order_date IS NOT NULL
     AND (NEW.order_date AT TIME ZONE 'Asia/Jakarta')::date >= DATE '2026-12-01' THEN
    RAISE EXCEPTION 'SS Online sudah ditutup permanen per 1 Des 2026. Hanya transaksi s.d. 30 Nov 2026 yang diperbolehkan untuk closing (order_date: %).',
      to_char(NEW.order_date AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')
      USING ERRCODE = '22007';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ecommerce_sales_jaga_cutoff_tutup ON public.ecommerce_sales;
CREATE TRIGGER trg_ecommerce_sales_jaga_cutoff_tutup
  BEFORE INSERT OR UPDATE OF order_date ON public.ecommerce_sales
  FOR EACH ROW EXECUTE FUNCTION public.ecommerce_sales_jaga_cutoff_tutup();

CREATE OR REPLACE FUNCTION public.orders_jaga_cutoff_ss_online()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce(NEW.sales_source, '') IN ('tiktok_shop', 'shopee_shop')
     AND (coalesce(NEW.created_at, now()) AT TIME ZONE 'Asia/Jakarta')::date >= DATE '2026-12-01' THEN
    RAISE EXCEPTION 'Kanal marketplace SS Online (%) sudah ditutup permanen per 1 Des 2026.', NEW.sales_source
      USING ERRCODE = '22007';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_jaga_cutoff_ss_online ON public.orders;
CREATE TRIGGER trg_orders_jaga_cutoff_ss_online
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.orders_jaga_cutoff_ss_online();

CREATE OR REPLACE FUNCTION public.platform_settlements_jaga_cutoff_ss_online()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce(NEW.platform, '') IN ('tiktok_shop', 'shopee_shop')
     AND NEW.tanggal >= DATE '2026-12-01' THEN
    RAISE EXCEPTION 'Settlement SS Online (%) sudah ditutup per 1 Des 2026. Hanya settlement s.d. 30 Nov 2026 yang diperbolehkan untuk closing (tanggal: %).',
      NEW.platform, NEW.tanggal
      USING ERRCODE = '22007';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_platform_settlements_jaga_cutoff_ss_online ON public.platform_settlements;
CREATE TRIGGER trg_platform_settlements_jaga_cutoff_ss_online
  BEFORE INSERT OR UPDATE OF tanggal, platform ON public.platform_settlements
  FOR EACH ROW EXECUTE FUNCTION public.platform_settlements_jaga_cutoff_ss_online();
