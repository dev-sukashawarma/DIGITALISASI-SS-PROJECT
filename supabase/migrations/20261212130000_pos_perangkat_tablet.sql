-- Perangkat Tablet per Outlet (POS native) — 12 Des 2026.
--
-- Tablet POS (APK com.sukashawarma.pos, versi yang memuat PerangkatReporter) melapor kondisinya lewat
-- RPC pos_lapor_perangkat: saat app dibuka, login/logout, state update berubah,
-- dan detak tiap 10 menit. Halaman admin-dashboard Sistem → Perangkat Tablet
-- (khusus role developer) membaca & memerintah lewat RPC pos_perangkat_*.
--
-- Skema hemat (keputusan 12 Des 2026):
--   * TIDAK ada langganan postgres_changes. Perintah developer ditulis ke
--     pos_perangkat_perintah, lalu RPC mengirim broadcast "colek" (tanpa isi
--     perintah) ke channel publik pos-perangkat:<device_id>. Tablet yang
--     tercolek memanggil detak; balasan detak membawa perintah tertunda.
--     Tablet offline mengambilnya pada detak berikutnya. Perintah kedaluwarsa
--     24 jam. Colekan palsu hanya memicu satu detak tambahan.
--   * Yang disimpan hanya kondisi terakhir per tablet + riwayat pindah outlet,
--     ganti versi, kelola, dan log perintah — bukan deret detak.
--   * Detak hanya dari sesi login (JWT); anon key ada di repo publik.
--   * Transaksi TIDAK pernah diblokir karena versi.

-- ─── Tabel ──────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.pos_perangkat (
  device_id              text PRIMARY KEY CHECK (device_id ~ '^[0-9A-Za-z]{4,64}$'),
  outlet_id              uuid REFERENCES public.outlets(id) ON DELETE SET NULL,
  staff_id               uuid REFERENCES public.outlet_staff(id) ON DELETE SET NULL,
  mode                   text CHECK (mode IN ('kasir', 'kiosk')),
  sedang_login           boolean NOT NULL DEFAULT true,
  logout_pada            timestamptz,
  pabrikan               text,
  model                  text,
  android_versi          text,
  android_sdk            int,
  versi_name             text,
  versi_code             int,
  update_state           text,
  update_state_sejak     timestamptz,
  update_progress        int,
  update_error           text,
  update_target_code     int,
  izin_instal            boolean,
  order_offline_tertunda int,
  baterai_persen         int,
  sedang_dicas           boolean,
  penyimpanan_sisa_mb    int,
  penyimpanan_total_mb   int,
  printer_nama           text,
  printer_terhubung      boolean,
  jaringan               text,
  wifi_nama              text,
  selisih_jam_detik      int,
  -- Dikelola developer di halaman admin:
  nama_tablet            text,
  status                 text NOT NULL DEFAULT 'aktif' CHECK (status IN ('aktif', 'pensiun', 'hilang')),
  catatan                text,
  pertama_lapor          timestamptz NOT NULL DEFAULT now(),
  terakhir_lapor         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pos_perangkat_outlet_idx ON public.pos_perangkat (outlet_id);

CREATE TABLE IF NOT EXISTS public.pos_perangkat_riwayat (
  id          bigserial PRIMARY KEY,
  device_id   text NOT NULL REFERENCES public.pos_perangkat(device_id) ON DELETE CASCADE,
  jenis       text NOT NULL CHECK (jenis IN ('terdaftar', 'outlet', 'versi', 'kelola')),
  dari        text,
  ke          text,
  outlet_id   uuid,
  pelaku      uuid,
  pelaku_nama text,
  pada        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pos_perangkat_riwayat_device_idx ON public.pos_perangkat_riwayat (device_id, pada DESC);

CREATE TABLE IF NOT EXISTS public.pos_perangkat_perintah (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id        text NOT NULL REFERENCES public.pos_perangkat(device_id) ON DELETE CASCADE,
  jenis            text NOT NULL CHECK (jenis IN ('cek_update', 'ulangi_unduh', 'pasang_sekarang', 'minta_lapor')),
  status           text NOT NULL DEFAULT 'menunggu'
                     CHECK (status IN ('menunggu', 'diterima', 'selesai', 'gagal', 'kedaluwarsa', 'dibatalkan')),
  keterangan       text,
  dibuat_oleh      uuid,
  dibuat_oleh_nama text,
  dibuat_pada      timestamptz NOT NULL DEFAULT now(),
  kedaluwarsa_pada timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  diterima_pada    timestamptz,
  selesai_pada     timestamptz
);
CREATE INDEX IF NOT EXISTS pos_perangkat_perintah_device_idx
  ON public.pos_perangkat_perintah (device_id, dibuat_pada DESC);
CREATE INDEX IF NOT EXISTS pos_perangkat_perintah_tertunda_idx
  ON public.pos_perangkat_perintah (device_id) WHERE status IN ('menunggu', 'diterima');

-- Hanya lewat RPC. Default privileges Supabase memberi ALL ke tabel baru.
ALTER TABLE public.pos_perangkat          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_perangkat_riwayat  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_perangkat_perintah ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pos_perangkat, public.pos_perangkat_riwayat, public.pos_perangkat_perintah
  FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.pos_perangkat_riwayat_id_seq FROM anon, authenticated;

-- ─── Versi terbaru & tingkat (satu sumber untuk halaman + badge) ────────────

CREATE OR REPLACE FUNCTION public.pos_perangkat_versi_terbaru()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
           'version_code', NULLIF(value->>'version_code', '')::int,
           'version_name', value->>'version_name',
           'updated_at',   updated_at)
  FROM public.global_settings
  WHERE key = 'app_update'
$$;

-- 'abu' = pensiun/hilang, 'merah', 'kuning', 'hijau'.
CREATE OR REPLACE FUNCTION public.pos_perangkat_tingkat(p public.pos_perangkat, p_versi_terbaru int)
RETURNS text
LANGUAGE sql STABLE SET search_path = public
AS $$
  SELECT CASE
    WHEN p.status <> 'aktif' THEN 'abu'
    WHEN p_versi_terbaru IS NOT NULL AND p.versi_code IS NOT NULL
         AND p_versi_terbaru - p.versi_code >= 2 THEN 'merah'
    WHEN p.update_state IN ('FAILED', 'AWAITING_USER_ACTION')
         AND p.update_state_sejak < now() - interval '1 hour' THEN 'merah'
    WHEN p.terakhir_lapor < now() - interval '24 hours' THEN 'merah'
    WHEN p_versi_terbaru IS NOT NULL AND p.versi_code IS NOT NULL
         AND p.versi_code < p_versi_terbaru THEN 'kuning'
    WHEN p.sedang_login AND p.terakhir_lapor < now() - interval '15 minutes' THEN 'kuning'
    ELSE 'hijau'
  END
$$;

-- ─── RPC tablet: lapor / detak ──────────────────────────────────────────────
-- p_data: { device_id, event ('buka'|'login'|'logout'|'detak'|'update'|'colek'),
--           outlet_id?, mode?, pabrikan?, model?, android_versi?, android_sdk?,
--           versi_name, versi_code, update_state?, update_progress?, update_error?,
--           update_target_code?, izin_instal?, order_offline_tertunda?,
--           baterai_persen?, sedang_dicas?, penyimpanan_sisa_mb?, penyimpanan_total_mb?,
--           printer_nama?, printer_terhubung?, jaringan?, wifi_nama?, jam_perangkat? (ISO),
--           hasil_perintah?: [{ id, status ('selesai'|'gagal'), keterangan? }] }
-- Balasan: { perintah: [{ id, jenis }], server_time }
CREATE OR REPLACE FUNCTION public.pos_lapor_perangkat(p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_staff     public.outlet_staff%ROWTYPE;
  v_device    text := NULLIF(trim(p_data->>'device_id'), '');
  v_event     text := COALESCE(NULLIF(p_data->>'event', ''), 'detak');
  v_outlet    uuid;
  v_outlet_in uuid;
  v_lama      public.pos_perangkat%ROWTYPE;
  v_ada       boolean;
  v_state     text := NULLIF(p_data->>'update_state', '');
  v_vcode     int  := NULLIF(p_data->>'versi_code', '')::int;
  v_jam       timestamptz;
  v_hasil     jsonb;
  v_perintah  jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Harus login' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_staff FROM public.outlet_staff
   WHERE id = v_uid AND status = 'active' AND COALESCE(is_active, true);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akun tidak aktif' USING ERRCODE = '42501';
  END IF;
  IF v_device IS NULL OR v_device !~ '^[0-9A-Za-z]{4,64}$' THEN
    RAISE EXCEPTION 'device_id tidak valid' USING ERRCODE = '22023';
  END IF;

  -- Outlet dari sesi tablet diterima hanya bila memang boleh diakses akun ini.
  BEGIN
    v_outlet_in := NULLIF(p_data->>'outlet_id', '')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    v_outlet_in := NULL;
  END;
  IF v_outlet_in IS NOT NULL
     AND v_outlet_in IN (SELECT public.accessible_outlet_ids()) THEN
    v_outlet := v_outlet_in;
  ELSE
    v_outlet := v_staff.outlet_id;
  END IF;

  BEGIN
    v_jam := NULLIF(p_data->>'jam_perangkat', '')::timestamptz;
  EXCEPTION WHEN others THEN
    v_jam := NULL;
  END;

  SELECT * INTO v_lama FROM public.pos_perangkat WHERE device_id = v_device FOR UPDATE;
  v_ada := FOUND;

  INSERT INTO public.pos_perangkat AS p (
    device_id, outlet_id, staff_id, mode, sedang_login, logout_pada,
    pabrikan, model, android_versi, android_sdk, versi_name, versi_code,
    update_state, update_state_sejak, update_progress, update_error, update_target_code,
    izin_instal, order_offline_tertunda, baterai_persen, sedang_dicas,
    penyimpanan_sisa_mb, penyimpanan_total_mb, printer_nama, printer_terhubung,
    jaringan, wifi_nama, selisih_jam_detik, terakhir_lapor
  ) VALUES (
    v_device,
    COALESCE(v_outlet, v_lama.outlet_id),
    v_uid,
    COALESCE(CASE WHEN p_data->>'mode' IN ('kasir', 'kiosk') THEN p_data->>'mode' END, v_lama.mode),
    v_event <> 'logout',
    CASE WHEN v_event = 'logout' THEN now() END,
    left(p_data->>'pabrikan', 60),
    left(p_data->>'model', 80),
    left(p_data->>'android_versi', 20),
    NULLIF(p_data->>'android_sdk', '')::int,
    left(p_data->>'versi_name', 30),
    v_vcode,
    v_state,
    now(),
    NULLIF(p_data->>'update_progress', '')::int,
    left(p_data->>'update_error', 500),
    NULLIF(p_data->>'update_target_code', '')::int,
    (p_data->>'izin_instal')::boolean,
    NULLIF(p_data->>'order_offline_tertunda', '')::int,
    NULLIF(p_data->>'baterai_persen', '')::int,
    (p_data->>'sedang_dicas')::boolean,
    NULLIF(p_data->>'penyimpanan_sisa_mb', '')::int,
    NULLIF(p_data->>'penyimpanan_total_mb', '')::int,
    left(p_data->>'printer_nama', 80),
    (p_data->>'printer_terhubung')::boolean,
    left(p_data->>'jaringan', 20),
    left(p_data->>'wifi_nama', 64),
    CASE WHEN v_jam IS NOT NULL THEN extract(epoch FROM (v_jam - now()))::int END,
    now()
  )
  ON CONFLICT (device_id) DO UPDATE SET
    outlet_id              = EXCLUDED.outlet_id,
    staff_id               = EXCLUDED.staff_id,
    mode                   = EXCLUDED.mode,
    sedang_login           = EXCLUDED.sedang_login,
    logout_pada            = CASE WHEN v_event = 'logout' THEN now()
                                  WHEN EXCLUDED.sedang_login THEN NULL
                                  ELSE p.logout_pada END,
    pabrikan               = COALESCE(EXCLUDED.pabrikan, p.pabrikan),
    model                  = COALESCE(EXCLUDED.model, p.model),
    android_versi          = COALESCE(EXCLUDED.android_versi, p.android_versi),
    android_sdk            = COALESCE(EXCLUDED.android_sdk, p.android_sdk),
    versi_name             = COALESCE(EXCLUDED.versi_name, p.versi_name),
    versi_code             = COALESCE(EXCLUDED.versi_code, p.versi_code),
    update_state           = EXCLUDED.update_state,
    update_state_sejak     = CASE WHEN EXCLUDED.update_state IS NOT DISTINCT FROM p.update_state
                                  THEN p.update_state_sejak ELSE now() END,
    update_progress        = EXCLUDED.update_progress,
    update_error           = EXCLUDED.update_error,
    update_target_code     = EXCLUDED.update_target_code,
    izin_instal            = COALESCE(EXCLUDED.izin_instal, p.izin_instal),
    order_offline_tertunda = COALESCE(EXCLUDED.order_offline_tertunda, p.order_offline_tertunda),
    baterai_persen         = COALESCE(EXCLUDED.baterai_persen, p.baterai_persen),
    sedang_dicas           = COALESCE(EXCLUDED.sedang_dicas, p.sedang_dicas),
    penyimpanan_sisa_mb    = COALESCE(EXCLUDED.penyimpanan_sisa_mb, p.penyimpanan_sisa_mb),
    penyimpanan_total_mb   = COALESCE(EXCLUDED.penyimpanan_total_mb, p.penyimpanan_total_mb),
    printer_nama           = EXCLUDED.printer_nama,
    printer_terhubung      = EXCLUDED.printer_terhubung,
    jaringan               = EXCLUDED.jaringan,
    wifi_nama              = EXCLUDED.wifi_nama,
    selisih_jam_detik      = COALESCE(EXCLUDED.selisih_jam_detik, p.selisih_jam_detik),
    -- Tablet pensiun/hilang yang dibuka/di-login lagi berarti dipakai lagi.
    -- Detak biasa tidak membalikkan status (developer boleh menandai tablet
    -- yang masih menyala).
    status                 = CASE WHEN v_event IN ('login', 'buka') THEN 'aktif' ELSE p.status END,
    terakhir_lapor         = now();

  -- Riwayat
  IF NOT v_ada THEN
    INSERT INTO public.pos_perangkat_riwayat (device_id, jenis, ke, outlet_id, pelaku, pelaku_nama)
    VALUES (v_device, 'terdaftar', p_data->>'versi_name', v_outlet, v_uid, v_staff.name);
  ELSE
    IF v_outlet IS NOT NULL AND v_outlet IS DISTINCT FROM v_lama.outlet_id THEN
      INSERT INTO public.pos_perangkat_riwayat (device_id, jenis, dari, ke, outlet_id, pelaku, pelaku_nama)
      VALUES (v_device, 'outlet',
              (SELECT name FROM public.outlets WHERE id = v_lama.outlet_id),
              (SELECT name FROM public.outlets WHERE id = v_outlet),
              v_outlet, v_uid, v_staff.name);
    END IF;
    IF v_vcode IS NOT NULL AND v_vcode IS DISTINCT FROM v_lama.versi_code THEN
      INSERT INTO public.pos_perangkat_riwayat (device_id, jenis, dari, ke, outlet_id, pelaku, pelaku_nama)
      VALUES (v_device, 'versi', v_lama.versi_name, p_data->>'versi_name', v_outlet, v_uid, v_staff.name);
    END IF;
    IF v_lama.status <> 'aktif' AND v_event IN ('login', 'buka') THEN
      INSERT INTO public.pos_perangkat_riwayat (device_id, jenis, dari, ke, outlet_id, pelaku, pelaku_nama)
      VALUES (v_device, 'kelola', v_lama.status, 'aktif (melapor lagi)', v_outlet, v_uid, v_staff.name);
    END IF;
  END IF;

  -- Hasil perintah dari tablet
  FOR v_hasil IN SELECT * FROM jsonb_array_elements(COALESCE(p_data->'hasil_perintah', '[]'::jsonb))
  LOOP
    BEGIN
      UPDATE public.pos_perangkat_perintah
         SET status       = CASE WHEN v_hasil->>'status' = 'gagal' THEN 'gagal' ELSE 'selesai' END,
             keterangan   = left(v_hasil->>'keterangan', 500),
             selesai_pada = now()
       WHERE id = (v_hasil->>'id')::uuid
         AND device_id = v_device
         AND status IN ('menunggu', 'diterima');
    EXCEPTION WHEN invalid_text_representation THEN
      NULL;
    END;
  END LOOP;

  -- Kedaluwarsa
  UPDATE public.pos_perangkat_perintah
     SET status = 'kedaluwarsa', selesai_pada = now()
   WHERE device_id = v_device
     AND status IN ('menunggu', 'diterima')
     AND kedaluwarsa_pada < now();

  -- Perintah tertunda: dikirim ke tablet, ditandai diterima. Perintah yang
  -- sudah 'diterima' tapi belum dibalas dikirim ulang (tablet mungkin restart).
  WITH ambil AS (
    UPDATE public.pos_perangkat_perintah
       SET status = 'diterima', diterima_pada = COALESCE(diterima_pada, now())
     WHERE device_id = v_device
       AND status IN ('menunggu', 'diterima')
    RETURNING id, jenis, dibuat_pada
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'jenis', jenis) ORDER BY dibuat_pada), '[]'::jsonb)
    INTO v_perintah FROM ambil;

  RETURN jsonb_build_object('perintah', v_perintah, 'server_time', now());
END;
$$;

-- ─── RPC developer ──────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.pos_perangkat_daftar()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_terbaru jsonb;
  v_code    int;
BEGIN
  IF NOT public.is_developer() THEN
    RAISE EXCEPTION 'Khusus developer' USING ERRCODE = '42501';
  END IF;
  v_terbaru := public.pos_perangkat_versi_terbaru();
  v_code := (v_terbaru->>'version_code')::int;

  RETURN jsonb_build_object(
    'versi_terbaru', v_terbaru,
    'server_time', now(),
    'perangkat', COALESCE((
      SELECT jsonb_agg(to_jsonb(p) || jsonb_build_object(
               'outlet_nama', o.name,
               'staff_nama', s.name,
               'staff_username', s.username,
               'tingkat', public.pos_perangkat_tingkat(p, v_code),
               'perintah_tertunda', (SELECT count(*) FROM public.pos_perangkat_perintah q
                                      WHERE q.device_id = p.device_id
                                        AND q.status IN ('menunggu', 'diterima')
                                        AND q.kedaluwarsa_pada >= now()))
             ORDER BY o.name NULLS LAST, p.nama_tablet NULLS LAST, p.device_id)
      FROM public.pos_perangkat p
      LEFT JOIN public.outlets o ON o.id = p.outlet_id
      LEFT JOIN public.outlet_staff s ON s.id = p.staff_id
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.pos_perangkat_detail(p_device_id text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_developer() THEN
    RAISE EXCEPTION 'Khusus developer' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'riwayat', COALESCE((
      SELECT jsonb_agg(to_jsonb(r) ORDER BY r.pada DESC)
      FROM (SELECT * FROM public.pos_perangkat_riwayat
             WHERE device_id = p_device_id ORDER BY pada DESC LIMIT 100) r
    ), '[]'::jsonb),
    'perintah', COALESCE((
      SELECT jsonb_agg(to_jsonb(c) ORDER BY c.dibuat_pada DESC)
      FROM (SELECT * FROM public.pos_perangkat_perintah
             WHERE device_id = p_device_id ORDER BY dibuat_pada DESC LIMIT 100) c
    ), '[]'::jsonb)
  );
END;
$$;

-- Kirim perintah ke satu/banyak tablet. Perintah sejenis yang masih tertunda
-- di tablet yang sama dibatalkan dulu supaya tidak menumpuk.
CREATE OR REPLACE FUNCTION public.pos_perangkat_kirim_perintah(p_device_ids text[], p_jenis text)
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid  uuid := auth.uid();
  v_nama text;
  v_dev  text;
  v_n    int := 0;
BEGIN
  IF NOT public.is_developer() THEN
    RAISE EXCEPTION 'Khusus developer' USING ERRCODE = '42501';
  END IF;
  IF p_jenis NOT IN ('cek_update', 'ulangi_unduh', 'pasang_sekarang', 'minta_lapor') THEN
    RAISE EXCEPTION 'Jenis perintah tidak dikenal: %', p_jenis USING ERRCODE = '22023';
  END IF;
  IF COALESCE(array_length(p_device_ids, 1), 0) = 0 THEN
    RETURN 0;
  END IF;
  IF array_length(p_device_ids, 1) > 500 THEN
    RAISE EXCEPTION 'Terlalu banyak tablet sekaligus' USING ERRCODE = '22023';
  END IF;
  SELECT name INTO v_nama FROM public.outlet_staff WHERE id = v_uid;

  FOR v_dev IN
    SELECT p.device_id FROM public.pos_perangkat p
     WHERE p.device_id = ANY (p_device_ids) AND p.status = 'aktif'
  LOOP
    UPDATE public.pos_perangkat_perintah
       SET status = 'dibatalkan', selesai_pada = now(), keterangan = 'Diganti perintah baru'
     WHERE device_id = v_dev AND jenis = p_jenis AND status IN ('menunggu', 'diterima');

    INSERT INTO public.pos_perangkat_perintah (device_id, jenis, dibuat_oleh, dibuat_oleh_nama)
    VALUES (v_dev, p_jenis, v_uid, v_nama);

    -- Colekan tanpa isi perintah; tablet memanggil detak untuk mengambilnya.
    BEGIN
      PERFORM realtime.send(jsonb_build_object('device_id', v_dev), 'colek',
                            'pos-perangkat:' || v_dev, false);
    EXCEPTION WHEN others THEN
      NULL; -- Gagal colek bukan masalah: perintah tetap terambil di detak berikutnya.
    END;
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END;
$$;

CREATE OR REPLACE FUNCTION public.pos_perangkat_kelola(
  p_device_id text, p_nama_tablet text, p_status text, p_catatan text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid  uuid := auth.uid();
  v_lama public.pos_perangkat%ROWTYPE;
  v_nama text;
BEGIN
  IF NOT public.is_developer() THEN
    RAISE EXCEPTION 'Khusus developer' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('aktif', 'pensiun', 'hilang') THEN
    RAISE EXCEPTION 'Status tidak dikenal: %', p_status USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_lama FROM public.pos_perangkat WHERE device_id = p_device_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tablet tidak ditemukan' USING ERRCODE = 'P0002';
  END IF;
  SELECT name INTO v_nama FROM public.outlet_staff WHERE id = v_uid;

  UPDATE public.pos_perangkat
     SET nama_tablet = NULLIF(trim(left(p_nama_tablet, 60)), ''),
         status      = p_status,
         catatan     = NULLIF(trim(left(p_catatan, 500)), '')
   WHERE device_id = p_device_id;

  IF v_lama.nama_tablet IS DISTINCT FROM NULLIF(trim(left(p_nama_tablet, 60)), '') THEN
    INSERT INTO public.pos_perangkat_riwayat (device_id, jenis, dari, ke, outlet_id, pelaku, pelaku_nama)
    VALUES (p_device_id, 'kelola', 'nama: ' || COALESCE(v_lama.nama_tablet, '-'),
            'nama: ' || COALESCE(NULLIF(trim(left(p_nama_tablet, 60)), ''), '-'),
            v_lama.outlet_id, v_uid, v_nama);
  END IF;
  IF v_lama.status IS DISTINCT FROM p_status THEN
    INSERT INTO public.pos_perangkat_riwayat (device_id, jenis, dari, ke, outlet_id, pelaku, pelaku_nama)
    VALUES (p_device_id, 'kelola', v_lama.status, p_status, v_lama.outlet_id, v_uid, v_nama);
    IF p_status <> 'aktif' THEN
      UPDATE public.pos_perangkat_perintah
         SET status = 'dibatalkan', selesai_pada = now(), keterangan = 'Tablet ditandai ' || p_status
       WHERE device_id = p_device_id AND status IN ('menunggu', 'diterima');
    END IF;
  END IF;
END;
$$;

-- Badge menu: jumlah tablet merah. 0 untuk non-developer (tanpa error) supaya
-- sidebar tidak perlu tahu peran.
CREATE OR REPLACE FUNCTION public.pos_perangkat_jumlah_merah()
RETURNS int
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_code int;
BEGIN
  IF NOT public.is_developer() THEN
    RETURN 0;
  END IF;
  v_code := (public.pos_perangkat_versi_terbaru()->>'version_code')::int;
  RETURN (SELECT count(*) FROM public.pos_perangkat p
           WHERE public.pos_perangkat_tingkat(p, v_code) = 'merah');
END;
$$;

-- ─── Hak eksekusi ───────────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION public.pos_perangkat_versi_terbaru()                       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pos_perangkat_tingkat(public.pos_perangkat, int)    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pos_lapor_perangkat(jsonb)                          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pos_perangkat_daftar()                              FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pos_perangkat_detail(text)                          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pos_perangkat_kirim_perintah(text[], text)          FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pos_perangkat_kelola(text, text, text, text)        FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.pos_perangkat_jumlah_merah()                        FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pos_lapor_perangkat(jsonb)                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_perangkat_daftar()                           TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_perangkat_detail(text)                       TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_perangkat_kirim_perintah(text[], text)       TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_perangkat_kelola(text, text, text, text)     TO authenticated;
GRANT EXECUTE ON FUNCTION public.pos_perangkat_jumlah_merah()                     TO authenticated;
