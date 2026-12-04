-- ============================================================================
-- Migration: 20261204180000_order_cancel_auto_bom_waste.sql
-- Nama berkas semula bertimestamp 2030 (ditolak migration-timestamp-lint); diganti 2026-12-04.
-- Versi 2030 lamanya tetap tercatat di schema_migrations (isi identik, sudah diterapkan).
-- Utang replay: bila fungsi yang sama juga didefinisikan migration 2030 lain (terurut sesudah
-- berkas ini), replay dari nol akan memakai versi 2030 itu. Produksi aman.
--
-- Fitur: Auto-BOM Waste untuk Pesanan yang Sudah Selesai Dimasak lalu Dibatalkan
--   - Skenario 1: Order pending/preparing dicancel kasir dengan is_already_made = true
--                 -> 1x approval di Void oleh AM langsung membuat batch waste APPROVED
--                 -> trigger sync_waste_ledger otomatis memotong ledger_stok (tipe 'waste')
--   - Skenario 2: Order completed di-force-cancel oleh AM dengan is_already_made = true
--                 -> trigger trg_process_bom_stok membalik pemakaian (+qty adjustment)
--                 -> create_waste_from_order_bom menulis waste APPROVED (-qty waste)
--                 -> stok bersih tetap terpotong 1x, omzet Rp 0, biaya pindah ke Waste
--   - Skenario 3: Order dicancel dengan is_already_made = false -> batal normal (tanpa waste)
--   - Skenario 4: AM bisa override is_already_made (mis. ubah ke false) saat approve void
--
-- Kompatibilitas:
--   - process_void_request(p_request_id, p_approve, p_override_already_made DEFAULT NULL)
--     tetap kompatibel dengan pemanggil 2 argumen (mis. Native Android SuperApp).
--   - get_waste_summary_v2 mempertahankan tanda tangan & kolom, dengan jumlah_insiden
--     menghitung 1 batch/order = 1 insiden (tidak menggembungkan count per bahan).
--   - get_waste_incidents mengelompokkan 1 batch/order = 1 baris insiden beserta
--     metadata order, channel, menu snapshot, unmapped menus, dan rincian bahan baku.
-- ============================================================================

-- 1. Tabel header batch waste untuk mengelompokkan 1 pesanan batal = 1 insiden
CREATE TABLE IF NOT EXISTS public.stok_waste_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id UUID NOT NULL REFERENCES public.outlets(id) ON DELETE CASCADE,
  ref_order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  order_number INTEGER,
  sales_channel TEXT,
  source TEXT NOT NULL DEFAULT 'order_cancel' CHECK (source IN ('order_cancel', 'force_cancel')),
  reason TEXT NOT NULL DEFAULT 'Pesanan Dibatalkan',
  notes TEXT,
  photo_url TEXT,
  menu_items_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  unmapped_menus JSONB NOT NULL DEFAULT '[]'::jsonb,
  reported_by UUID REFERENCES public.outlet_staff(id),
  approved_by UUID REFERENCES public.outlet_staff(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Jaminan idempoten: satu order hanya boleh menghasilkan maksimal satu batch waste.
CREATE UNIQUE INDEX IF NOT EXISTS uq_stok_waste_batches_ref_order_id
  ON public.stok_waste_batches (ref_order_id)
  WHERE ref_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_stok_waste_batches_outlet_created
  ON public.stok_waste_batches (outlet_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_stok_waste_batches_channel_created
  ON public.stok_waste_batches (sales_channel, created_at DESC);

ALTER TABLE public.stok_waste_batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS waste_batches_read ON public.stok_waste_batches;
CREATE POLICY waste_batches_read ON public.stok_waste_batches
  FOR SELECT TO authenticated
  USING (outlet_id IN (SELECT public.accessible_outlet_ids()));

DROP POLICY IF EXISTS waste_batches_insert ON public.stok_waste_batches;
CREATE POLICY waste_batches_insert ON public.stok_waste_batches
  FOR INSERT TO authenticated
  WITH CHECK (outlet_id IN (SELECT public.accessible_outlet_ids()));

DROP POLICY IF EXISTS waste_batches_update ON public.stok_waste_batches;
CREATE POLICY waste_batches_update ON public.stok_waste_batches
  FOR UPDATE TO authenticated
  USING (outlet_id IN (SELECT public.accessible_outlet_ids()));

-- 2. Tambah referensi batch & order pada stok_waste_reports
ALTER TABLE public.stok_waste_reports
  ADD COLUMN IF NOT EXISTS batch_id UUID REFERENCES public.stok_waste_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ref_order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_stok_waste_reports_batch_id
  ON public.stok_waste_reports (batch_id)
  WHERE batch_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_stok_waste_reports_ref_order_id
  ON public.stok_waste_reports (ref_order_id)
  WHERE ref_order_id IS NOT NULL;

-- 3. Tambah tanda "sudah selesai dimasak" & foto bukti pada cancellation_requests
ALTER TABLE public.cancellation_requests
  ADD COLUMN IF NOT EXISTS is_already_made BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS waste_photo_url TEXT;

-- 4. Helper read-only: pratinjau rincian BOM & estimasi nilai waste untuk 1 order
--    Dipakai di UI POS Kasir (warning resep kosong) dan Manager (preview bahan + Rp
--    sebelum AM menyetujui void atau melakukan force-cancel).
CREATE OR REPLACE FUNCTION public.preview_order_bom_waste(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_order       RECORD;
  v_menu_snap   JSONB := '[]'::jsonb;
  v_unmapped    JSONB := '[]'::jsonb;
  v_items_json  JSONB := '[]'::jsonb;
  v_total_nilai NUMERIC := 0;
BEGIN
  SELECT id, outlet_id, order_number, sales_source, source
    INTO v_order
  FROM public.orders
  WHERE id = p_order_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'found', false,
      'items', '[]'::jsonb,
      'menu_items_snapshot', '[]'::jsonb,
      'unmapped_menus', '[]'::jsonb,
      'total_nilai', 0
    );
  END IF;

  -- Jika dipanggil oleh sesi user biasa (bukan service_role), wajib punya akses outlet
  IF auth.uid() IS NOT NULL THEN
    IF NOT (v_order.outlet_id IN (SELECT public.accessible_outlet_ids())) THEN
      RAISE EXCEPTION 'Akses ditolak untuk outlet pesanan ini.';
    END IF;
  END IF;

  -- Snapshot daftar menu pesanan
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'menu_item_id', oi.menu_item_id,
        'menu_item_name', COALESCE(NULLIF(trim(split_part(oi.menu_item_name, '|', 1)), ''), 'Menu'),
        'quantity', oi.quantity,
        'subtotal', COALESCE(oi.subtotal, 0)
      )
      ORDER BY oi.created_at, oi.id
    ),
    '[]'::jsonb
  )
  INTO v_menu_snap
  FROM public.order_items oi
  WHERE oi.order_id = p_order_id;

  -- Agregasi bahan baku BOM + daftar menu tanpa resep aktif secara murni (tanpa temp table)
  WITH order_lines AS (
    SELECT
      oi.id,
      oi.menu_item_id,
      COALESCE(NULLIF(trim(split_part(oi.menu_item_name, '|', 1)), ''), 'Menu') AS item_label,
      oi.quantity,
      oi.package_choices,
      COALESCE(mi.is_package, false) AS is_package
    FROM public.order_items oi
    LEFT JOIN public.menu_items mi ON mi.id = oi.menu_item_id
    WHERE oi.order_id = p_order_id
  ),
  expanded_components AS (
    -- Item biasa (non-paket)
    SELECT
      ol.menu_item_id AS target_menu_id,
      ol.item_label   AS display_label,
      ol.quantity::numeric AS mult_qty
    FROM order_lines ol
    WHERE NOT ol.is_package

    UNION ALL

    -- Item paket/combo -> pecah tiap komponen (ikuti package_choices jika ada)
    SELECT
      COALESCE(
        CASE
          WHEN ol.package_choices IS NOT NULL AND (ol.package_choices->>mp.id::text) IS NOT NULL
          THEN (ol.package_choices->>mp.id::text)::uuid
          ELSE NULL
        END,
        mp.menu_item_id
      ) AS target_menu_id,
      ol.item_label || ' > ' || COALESCE(NULLIF(child_mi.name, ''), 'Komponen Paket') AS display_label,
      (ol.quantity * mp.quantity)::numeric AS mult_qty
    FROM order_lines ol
    JOIN public.menu_packages mp ON mp.package_id = ol.menu_item_id
    LEFT JOIN public.menu_items child_mi ON child_mi.id = COALESCE(
      CASE
        WHEN ol.package_choices IS NOT NULL AND (ol.package_choices->>mp.id::text) IS NOT NULL
        THEN (ol.package_choices->>mp.id::text)::uuid
        ELSE NULL
      END,
      mp.menu_item_id
    )
    WHERE ol.is_package
  ),
  resolved AS (
    SELECT
      ec.display_label,
      ec.mult_qty,
      rr.id AS resep_id
    FROM expanded_components ec
    LEFT JOIN LATERAL (
      SELECT r.id
      FROM public.resep r
      WHERE ec.target_menu_id IS NOT NULL
        AND r.menu_item_ref = ec.target_menu_id::text
        AND r.is_active = true
        AND ((r.scope = 'outlet' AND r.outlet_id = v_order.outlet_id) OR r.scope = 'global')
      ORDER BY CASE WHEN r.scope = 'outlet' THEN 1 ELSE 2 END
      LIMIT 1
    ) rr ON true
  ),
  unmapped_list AS (
    SELECT COALESCE(
      jsonb_agg(DISTINCT r.display_label ORDER BY r.display_label),
      '[]'::jsonb
    ) AS unmapped
    FROM resolved r
    WHERE r.resep_id IS NULL
  ),
  agg_bahan AS (
    SELECT
      ri.bahan_baku_id,
      SUM(ri.qty_per_porsi * r.mult_qty)::numeric AS qty_kecil
    FROM resolved r
    JOIN public.resep_item ri ON ri.resep_id = r.resep_id
    WHERE r.resep_id IS NOT NULL
    GROUP BY ri.bahan_baku_id
    HAVING SUM(ri.qty_per_porsi * r.mult_qty) > 0
  ),
  valued AS (
    SELECT
      a.bahan_baku_id,
      b.nama AS bahan_nama,
      b.satuan AS satuan_besar,
      COALESCE(b.satuan_kecil, b.satuan) AS satuan_kecil,
      a.qty_kecil,
      GREATEST(
        COALESCE(
          CASE WHEN b.faktor_tengah IS NOT NULL AND b.faktor_tampilan IS NOT NULL
               THEN b.faktor_tampilan
               ELSE b.faktor_konversi
          END,
          1
        ),
        1
      ) AS faktor_penuh,
      COALESCE(bh.harga_beli, 0) AS harga_beli,
      NULLIF(bh.kemasan_qty, 0) AS kemasan_qty
    FROM agg_bahan a
    JOIN public.bahan_baku b ON b.id = a.bahan_baku_id
    LEFT JOIN public.bahan_baku_harga bh ON bh.bahan_baku_id = a.bahan_baku_id
  ),
  computed AS (
    SELECT
      v.bahan_baku_id,
      v.bahan_nama,
      v.satuan_besar,
      v.satuan_kecil,
      (v.qty_kecil / v.faktor_penuh)::numeric AS qty_besar,
      v.qty_kecil::numeric AS qty_kecil,
      (v.harga_beli / COALESCE(v.kemasan_qty, v.faktor_penuh))::numeric AS hpp_kecil,
      ((v.qty_kecil / v.faktor_penuh) * v.harga_beli)::numeric AS nilai
    FROM valued v
  ),
  items_agg AS (
    SELECT
      COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'bahan_baku_id', c.bahan_baku_id,
            'bahan_nama', c.bahan_nama,
            'satuan_besar', c.satuan_besar,
            'satuan_kecil', c.satuan_kecil,
            'qty', c.qty_besar,
            'qty_kecil', c.qty_kecil,
            'hpp_kecil', c.hpp_kecil,
            'nilai', c.nilai
          )
          ORDER BY c.nilai DESC, c.bahan_nama ASC
        ),
        '[]'::jsonb
      ) AS items_json,
      COALESCE(SUM(c.nilai), 0) AS total_nilai
    FROM computed c
  )
  SELECT ia.items_json, ia.total_nilai, ul.unmapped
  INTO v_items_json, v_total_nilai, v_unmapped
  FROM items_agg ia
  CROSS JOIN unmapped_list ul;

  RETURN jsonb_build_object(
    'found', true,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'sales_channel', COALESCE(NULLIF(v_order.sales_source, ''), CASE WHEN v_order.source = 'online' THEN 'online' ELSE 'pos' END),
    'items', v_items_json,
    'menu_items_snapshot', v_menu_snap,
    'unmapped_menus', v_unmapped,
    'total_nilai', v_total_nilai
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.preview_order_bom_waste(UUID) TO authenticated, service_role;

-- 5. Fungsi atomik internal: buat 1 batch + baris stok_waste_reports (APPROVED)
--    dari BOM pesanan yang dibatalkan. Hanya boleh dipanggil oleh service_role
--    atau dari dalam SECURITY DEFINER RPC (process_void_request).
CREATE OR REPLACE FUNCTION public.create_waste_from_order_bom(
  p_order_id UUID,
  p_reported_by UUID,
  p_approved_by UUID,
  p_photo_url TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_source TEXT DEFAULT 'order_cancel'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_existing_batch UUID;
  v_order          RECORD;
  v_preview        JSONB;
  v_items          JSONB;
  v_menu_snap      JSONB;
  v_unmapped       JSONB;
  v_channel        TEXT;
  v_batch_id       UUID;
  v_item           JSONB;
  v_inserted_count INTEGER := 0;
  v_source_clean   TEXT;
BEGIN
  -- Idempotensi: jika order ini sudah punya batch waste, kembalikan saja.
  SELECT id INTO v_existing_batch
  FROM public.stok_waste_batches
  WHERE ref_order_id = p_order_id
  LIMIT 1;

  IF v_existing_batch IS NOT NULL THEN
    RETURN jsonb_build_object(
      'created', false,
      'already_exists', true,
      'batch_id', v_existing_batch
    );
  END IF;

  SELECT id, outlet_id, order_number, sales_source, source
    INTO v_order
  FROM public.orders
  WHERE id = p_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan % tidak ditemukan.', p_order_id;
  END IF;

  v_preview   := public.preview_order_bom_waste(p_order_id);
  v_items     := COALESCE(v_preview->'items', '[]'::jsonb);
  v_menu_snap := COALESCE(v_preview->'menu_items_snapshot', '[]'::jsonb);
  v_unmapped  := COALESCE(v_preview->'unmapped_menus', '[]'::jsonb);
  v_channel   := COALESCE(
    NULLIF(v_order.sales_source, ''),
    CASE WHEN v_order.source = 'online' THEN 'online' ELSE 'pos' END
  );
  v_source_clean := CASE WHEN p_source = 'force_cancel' THEN 'force_cancel' ELSE 'order_cancel' END;

  -- Jika tidak ada satu pun bahan baku dari resep yang bisa dicatat, jangan buat batch kosong
  -- yang memotong stok 0; kembalikan info unmapped_menus agar caller tahu.
  IF jsonb_array_length(v_items) = 0 THEN
    RETURN jsonb_build_object(
      'created', false,
      'reason', 'no_bom_ingredients',
      'unmapped_menus', v_unmapped,
      'inserted_count', 0,
      'total_nilai', 0
    );
  END IF;

  INSERT INTO public.stok_waste_batches (
    outlet_id,
    ref_order_id,
    order_number,
    sales_channel,
    source,
    reason,
    notes,
    photo_url,
    menu_items_snapshot,
    unmapped_menus,
    reported_by,
    approved_by
  ) VALUES (
    v_order.outlet_id,
    v_order.id,
    v_order.order_number,
    v_channel,
    v_source_clean,
    'Pesanan Dibatalkan',
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    NULLIF(trim(COALESCE(p_photo_url, '')), ''),
    v_menu_snap,
    v_unmapped,
    p_reported_by,
    p_approved_by
  )
  RETURNING id INTO v_batch_id;

  -- Insert tiap bahan baku sebagai APPROVED; trigger trg_sync_waste_ledger
  -- otomatis menulis baris ledger_stok bertipe 'waste' (-to_ledger_scale(qty)).
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_items)
  LOOP
    IF COALESCE((v_item->>'qty')::numeric, 0) > 0 THEN
      INSERT INTO public.stok_waste_reports (
        outlet_id,
        bahan_baku_id,
        qty,
        reason,
        photo_url,
        status,
        reported_by,
        approved_by,
        batch_id,
        ref_order_id
      ) VALUES (
        v_order.outlet_id,
        (v_item->>'bahan_baku_id')::uuid,
        (v_item->>'qty')::numeric,
        'Pesanan Dibatalkan',
        NULLIF(trim(COALESCE(p_photo_url, '')), ''),
        'APPROVED',
        p_reported_by,
        p_approved_by,
        v_batch_id,
        v_order.id
      );
      v_inserted_count := v_inserted_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'created', true,
    'batch_id', v_batch_id,
    'inserted_count', v_inserted_count,
    'total_nilai', COALESCE((v_preview->>'total_nilai')::numeric, 0),
    'unmapped_menus', v_unmapped
  );
END;
$function$;

-- Kunci izin: tidak boleh dipanggil langsung oleh klien anon/authenticated.
REVOKE ALL ON FUNCTION public.create_waste_from_order_bom(UUID, UUID, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_waste_from_order_bom(UUID, UUID, UUID, TEXT, TEXT, TEXT) TO service_role;

-- 6. Perbarui process_void_request (drop signature lama agar tidak terjadi overload PostgREST)
--    Tetap kompatibel dengan pemanggil 2 argumen (Android SuperApp).
DROP FUNCTION IF EXISTS public.process_void_request(uuid, boolean);
DROP FUNCTION IF EXISTS public.process_void_request(uuid, boolean, boolean);

CREATE OR REPLACE FUNCTION public.process_void_request(
  p_request_id uuid,
  p_approve boolean,
  p_override_already_made boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_staff              uuid := auth.uid();
  v_role               text;
  v_nama               text;
  v_req                public.cancellation_requests%ROWTYPE;
  v_outlet             uuid;
  v_status_baru        text;
  v_alasan_lama        text;
  v_final_already_made boolean := false;
  v_waste_result       jsonb := NULL;
BEGIN
  IF v_staff IS NULL THEN
    RAISE EXCEPTION 'Tidak ada sesi aktif.';
  END IF;

  SELECT role, name INTO v_role, v_nama
    FROM public.outlet_staff
   WHERE id = v_staff AND COALESCE(is_active, true);

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Akun tidak ditemukan atau sudah non-aktif.';
  END IF;

  IF v_role NOT IN ('area_manager', 'regional_manager', 'developer', 'admin', 'leader') THEN
    RAISE EXCEPTION 'Peran % tidak berwenang memproses pembatalan pesanan.', v_role;
  END IF;

  SELECT * INTO v_req
    FROM public.cancellation_requests
   WHERE id = p_request_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengajuan tidak ditemukan.';
  END IF;

  IF v_req.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Pengajuan sudah diproses sebelumnya.';
  END IF;

  -- Penjaga swa-persetujuan, hanya untuk peran yang merangkap kasir.
  IF v_req.requested_by = v_staff AND v_role NOT IN ('area_manager', 'regional_manager', 'developer') THEN
    RAISE EXCEPTION 'Anda tidak bisa menyetujui pengajuan Anda sendiri.';
  END IF;

  IF v_role IN ('area_manager', 'leader') THEN
    SELECT o.outlet_id INTO v_outlet FROM public.orders o WHERE o.id = v_req.order_id;
    IF NOT EXISTS (
      SELECT 1 FROM public.staff_outlets
       WHERE staff_id = v_staff
         AND outlet_id = COALESCE(v_req.outlet_id, v_outlet)
    ) THEN
      RAISE EXCEPTION 'Outlet pesanan ini bukan binaan Anda.';
    END IF;
  END IF;

  v_status_baru := CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
  v_final_already_made := CASE
    WHEN p_approve THEN COALESCE(p_override_already_made, v_req.is_already_made, false)
    ELSE COALESCE(v_req.is_already_made, false)
  END;

  UPDATE public.cancellation_requests
     SET status = v_status_baru,
         is_already_made = v_final_already_made,
         updated_at = now()
   WHERE id = v_req.id;

  SELECT cancellation_reason INTO v_alasan_lama
    FROM public.orders WHERE id = v_req.order_id;

  UPDATE public.orders
     SET cancellation_status = v_status_baru,
         status = CASE
                    WHEN p_approve THEN 'cancelled'
                    ELSE COALESCE(v_req.previous_order_status, 'pending')
                  END,
         cancellation_reason = CASE
           WHEN p_approve THEN
             CASE
               WHEN COALESCE(v_alasan_lama, '') <> ''
                 THEN v_alasan_lama || ' (Disetujui ' || v_nama || ')'
               ELSE 'Disetujui ' || v_nama
             END
           ELSE cancellation_reason
         END,
         void_at = CASE WHEN p_approve THEN coalesce(void_at, now()) ELSE void_at END,
         voided_by = CASE WHEN p_approve THEN coalesce(voided_by, v_staff) ELSE voided_by END
   WHERE id = v_req.order_id;

  -- Jika disetujui & makanan sudah selesai dimasak -> otomatis potong stok sebagai waste BOM
  IF p_approve AND v_final_already_made THEN
    v_waste_result := public.create_waste_from_order_bom(
      v_req.order_id,
      COALESCE(v_req.requested_by, v_staff),
      v_staff,
      v_req.waste_photo_url,
      v_req.reason,
      'order_cancel'
    );
  END IF;

  RETURN jsonb_build_object(
    'status', v_status_baru,
    'is_already_made', v_final_already_made,
    'waste_result', v_waste_result
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.process_void_request(uuid, boolean, boolean) TO authenticated;

-- 7. Perbarui get_waste_summary_v2:
--    Signature & kolom keluaran TIDAK berubah, tetap memakai outlet_ids_terhitung().
--    Perbaikan: jumlah_insiden menghitung 1 batch/order = 1 insiden (bukan N baris bahan).
CREATE OR REPLACE FUNCTION public.get_waste_summary_v2(p_from date, p_to date)
 RETURNS TABLE(
   outlet_id uuid,
   outlet_name text,
   bahan_baku_id uuid,
   bahan_nama text,
   reason text,
   tanggal date,
   qty numeric,
   qty_kecil numeric,
   satuan_kecil text,
   hpp_kecil numeric,
   nilai numeric,
   jumlah_insiden bigint
 )
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_owner_or_admin() THEN
    RAISE EXCEPTION 'Hanya owner/admin yang boleh melihat rincian waste';
  END IF;

  RETURN QUERY
  WITH scoped AS (
    SELECT
      w.id                                          AS s_id,
      w.batch_id                                    AS s_batch_id,
      w.outlet_id                                   AS s_outlet_id,
      o.name                                        AS s_outlet_name,
      w.bahan_baku_id                               AS s_bahan_baku_id,
      b.nama                                        AS s_bahan_nama,
      w.reason                                      AS s_reason,
      (w.created_at AT TIME ZONE 'Asia/Jakarta')::date AS s_tanggal,
      w.qty                                         AS s_qty,
      b.satuan_kecil                                AS s_satuan_kecil,
      COALESCE(bh.harga_beli, 0)                    AS s_harga_beli,
      NULLIF(bh.kemasan_qty, 0)                     AS s_kemasan_qty,
      GREATEST(
        COALESCE(
          CASE WHEN b.faktor_tengah IS NOT NULL AND b.faktor_tampilan IS NOT NULL
               THEN b.faktor_tampilan
               ELSE b.faktor_konversi
          END,
          1
        ),
        1
      ) AS s_faktor_penuh,
      -- Setiap laporan mandiri (batch_id NULL) berbobot 1 insiden;
      -- setiap batch pesanan dibatalkan hanya diberi bobot 1 pada baris pertamanya
      -- sehingga SUM(incident_weight) selalu tepat = jumlah insiden nyata.
      CASE
        WHEN w.batch_id IS NULL THEN 1
        WHEN ROW_NUMBER() OVER (PARTITION BY w.batch_id ORDER BY w.id) = 1 THEN 1
        ELSE 0
      END AS s_incident_weight
    FROM stok_waste_reports w
    JOIN outlets o     ON o.id = w.outlet_id
    JOIN bahan_baku b  ON b.id = w.bahan_baku_id
    LEFT JOIN bahan_baku_harga bh ON bh.bahan_baku_id = w.bahan_baku_id
    WHERE w.status = 'APPROVED'
      AND (w.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN p_from AND p_to
      AND w.outlet_id IN (SELECT public.outlet_ids_terhitung())
  )
  SELECT
    s.s_outlet_id,
    s.s_outlet_name,
    s.s_bahan_baku_id,
    s.s_bahan_nama,
    s.s_reason,
    s.s_tanggal,
    SUM(s.s_qty)::numeric,
    SUM(s.s_qty * s.s_faktor_penuh)::numeric,
    s.s_satuan_kecil,
    (s.s_harga_beli / COALESCE(s.s_kemasan_qty, s.s_faktor_penuh))::numeric,
    SUM(s.s_qty * s.s_harga_beli)::numeric,
    SUM(s.s_incident_weight)::bigint
  FROM scoped s
  GROUP BY
    s.s_outlet_id, s.s_outlet_name, s.s_bahan_baku_id, s.s_bahan_nama,
    s.s_reason, s.s_tanggal, s.s_satuan_kecil, s.s_harga_beli,
    s.s_kemasan_qty, s.s_faktor_penuh;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_waste_summary_v2(date, date) TO authenticated;

-- 8. Perbarui get_waste_incidents:
--    Mengelompokkan 1 batch/order = 1 baris insiden (dengan metadata order, channel,
--    menu snapshot, unmapped_menus, & rincian bahan baku), sementara laporan manual
--    tetap 1 baris seperti sebelumnya. Mendukung filter p_channel (opsional).
DROP FUNCTION IF EXISTS public.get_waste_incidents(date, date, uuid, integer, integer);
DROP FUNCTION IF EXISTS public.get_waste_incidents(date, date, uuid, integer, integer, text);

CREATE OR REPLACE FUNCTION public.get_waste_incidents(
  p_from date,
  p_to date,
  p_outlet_id uuid DEFAULT NULL::uuid,
  p_limit integer DEFAULT 25,
  p_offset integer DEFAULT 0,
  p_channel text DEFAULT NULL::text
)
 RETURNS TABLE(
   id uuid,
   outlet_id uuid,
   outlet_name text,
   bahan_baku_id uuid,
   bahan_nama text,
   reason text,
   qty numeric,
   qty_kecil numeric,
   satuan_besar text,
   satuan_kecil text,
   hpp_kecil numeric,
   nilai numeric,
   photo_url text,
   reporter_name text,
   approver_name text,
   created_at timestamp with time zone,
   updated_at timestamp with time zone,
   ledger_row_count bigint,
   total_count bigint,
   is_batch boolean,
   batch_id uuid,
   ref_order_id uuid,
   order_number integer,
   sales_channel text,
   batch_source text,
   batch_notes text,
   menu_items_snapshot jsonb,
   unmapped_menus jsonb,
   batch_items jsonb
 )
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_limit   int  := LEAST(GREATEST(COALESCE(p_limit, 25), 1), 100);
  v_offset  int  := GREATEST(COALESCE(p_offset, 0), 0);
  v_channel text := NULLIF(lower(trim(COALESCE(p_channel, ''))), '');
BEGIN
  IF NOT public.is_owner_or_admin() THEN
    RAISE EXCEPTION 'Hanya owner/admin yang boleh melihat rincian waste';
  END IF;

  RETURN QUERY
  WITH base_rows AS (
    SELECT
      w.id                       AS s_id,
      w.batch_id                 AS s_batch_id,
      w.ref_order_id             AS s_ref_order_id,
      w.outlet_id                AS s_outlet_id,
      o.name                     AS s_outlet_name,
      w.bahan_baku_id            AS s_bahan_baku_id,
      b.nama                     AS s_bahan_nama,
      w.reason                   AS s_reason,
      w.qty                      AS s_qty,
      b.satuan                   AS s_satuan_besar,
      COALESCE(b.satuan_kecil, b.satuan) AS s_satuan_kecil,
      w.photo_url                AS s_photo_url,
      rep.name                   AS s_reporter_name,
      apr.name                   AS s_approver_name,
      w.created_at               AS s_created_at,
      w.updated_at               AS s_updated_at,
      COALESCE(bh.harga_beli, 0) AS s_harga_beli,
      NULLIF(bh.kemasan_qty, 0)  AS s_kemasan_qty,
      GREATEST(
        COALESCE(
          CASE WHEN b.faktor_tengah IS NOT NULL AND b.faktor_tampilan IS NOT NULL
               THEN b.faktor_tampilan
               ELSE b.faktor_konversi
          END,
          1
        ),
        1
      ) AS s_faktor_penuh,
      (SELECT COUNT(*) FROM public.ledger_stok l WHERE l.ref_waste_id = w.id)::bigint AS s_ledger_cnt
    FROM public.stok_waste_reports w
    JOIN public.outlets o    ON o.id = w.outlet_id
    JOIN public.bahan_baku b ON b.id = w.bahan_baku_id
    LEFT JOIN public.bahan_baku_harga bh ON bh.bahan_baku_id = w.bahan_baku_id
    LEFT JOIN public.outlet_staff rep    ON rep.id = w.reported_by
    LEFT JOIN public.outlet_staff apr    ON apr.id = w.approved_by
    WHERE w.status = 'APPROVED'
      AND (w.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN p_from AND p_to
      AND w.outlet_id IN (SELECT public.outlet_ids_terhitung())
      AND (p_outlet_id IS NULL OR w.outlet_id = p_outlet_id)
  ),
  standalone AS (
    SELECT
      r.s_id AS id,
      r.s_outlet_id AS outlet_id,
      r.s_outlet_name AS outlet_name,
      r.s_bahan_baku_id AS bahan_baku_id,
      r.s_bahan_nama AS bahan_nama,
      r.s_reason AS reason,
      r.s_qty AS qty,
      (r.s_qty * r.s_faktor_penuh)::numeric AS qty_kecil,
      r.s_satuan_besar AS satuan_besar,
      r.s_satuan_kecil AS satuan_kecil,
      (r.s_harga_beli / COALESCE(r.s_kemasan_qty, r.s_faktor_penuh))::numeric AS hpp_kecil,
      (r.s_qty * r.s_harga_beli)::numeric AS nilai,
      r.s_photo_url AS photo_url,
      r.s_reporter_name AS reporter_name,
      r.s_approver_name AS approver_name,
      r.s_created_at AS created_at,
      r.s_updated_at AS updated_at,
      r.s_ledger_cnt AS ledger_row_count,
      false AS is_batch,
      NULL::uuid AS batch_id,
      r.s_ref_order_id AS ref_order_id,
      NULL::integer AS order_number,
      NULL::text AS sales_channel,
      NULL::text AS batch_source,
      NULL::text AS batch_notes,
      NULL::jsonb AS menu_items_snapshot,
      NULL::jsonb AS unmapped_menus,
      NULL::jsonb AS batch_items
    FROM base_rows r
    WHERE r.s_batch_id IS NULL
  ),
  batched AS (
    SELECT
      wb.id AS id,
      wb.outlet_id AS outlet_id,
      MAX(r.s_outlet_name) AS outlet_name,
      NULL::uuid AS bahan_baku_id,
      (
        'Pesanan #' || COALESCE(wb.order_number::text, '-')
        || ' (' || COUNT(*)::text || ' bahan)'
      )::text AS bahan_nama,
      wb.reason AS reason,
      COUNT(*)::numeric AS qty,
      COUNT(*)::numeric AS qty_kecil,
      'bahan'::text AS satuan_besar,
      'bahan'::text AS satuan_kecil,
      0::numeric AS hpp_kecil,
      SUM(r.s_qty * r.s_harga_beli)::numeric AS nilai,
      COALESCE(wb.photo_url, MAX(r.s_photo_url)) AS photo_url,
      COALESCE(rep.name, MAX(r.s_reporter_name)) AS reporter_name,
      COALESCE(apr.name, MAX(r.s_approver_name)) AS approver_name,
      wb.created_at AS created_at,
      wb.updated_at AS updated_at,
      SUM(r.s_ledger_cnt)::bigint AS ledger_row_count,
      true AS is_batch,
      wb.id AS batch_id,
      wb.ref_order_id AS ref_order_id,
      wb.order_number AS order_number,
      wb.sales_channel AS sales_channel,
      wb.source AS batch_source,
      wb.notes AS batch_notes,
      wb.menu_items_snapshot AS menu_items_snapshot,
      wb.unmapped_menus AS unmapped_menus,
      jsonb_agg(
        jsonb_build_object(
          'id', r.s_id,
          'bahan_baku_id', r.s_bahan_baku_id,
          'bahan_nama', r.s_bahan_nama,
          'qty', r.s_qty,
          'qty_kecil', (r.s_qty * r.s_faktor_penuh)::numeric,
          'satuan_besar', r.s_satuan_besar,
          'satuan_kecil', r.s_satuan_kecil,
          'hpp_kecil', (r.s_harga_beli / COALESCE(r.s_kemasan_qty, r.s_faktor_penuh))::numeric,
          'nilai', (r.s_qty * r.s_harga_beli)::numeric,
          'ledger_row_count', r.s_ledger_cnt
        )
        ORDER BY (r.s_qty * r.s_harga_beli) DESC, r.s_bahan_nama ASC
      ) AS batch_items
    FROM base_rows r
    JOIN public.stok_waste_batches wb ON wb.id = r.s_batch_id
    LEFT JOIN public.outlet_staff rep ON rep.id = wb.reported_by
    LEFT JOIN public.outlet_staff apr ON apr.id = wb.approved_by
    GROUP BY
      wb.id, wb.outlet_id, wb.order_number, wb.reason, wb.photo_url,
      wb.created_at, wb.updated_at, wb.ref_order_id, wb.sales_channel,
      wb.source, wb.notes, wb.menu_items_snapshot, wb.unmapped_menus,
      rep.name, apr.name
  ),
  combined AS (
    SELECT * FROM standalone
    UNION ALL
    SELECT * FROM batched
  ),
  filtered AS (
    SELECT *
    FROM combined c
    WHERE
      v_channel IS NULL
      OR v_channel = 'all'
      OR (v_channel = 'order_cancel' AND c.is_batch = true)
      OR (v_channel = 'manual' AND c.is_batch = false)
      OR (v_channel = 'foodapps' AND lower(COALESCE(c.sales_channel, '')) IN ('gofood', 'grabfood', 'shopeefood', 'tiktok'))
      OR (lower(COALESCE(c.sales_channel, '')) = v_channel)
  )
  SELECT
    f.id,
    f.outlet_id,
    f.outlet_name,
    f.bahan_baku_id,
    f.bahan_nama,
    f.reason,
    f.qty,
    f.qty_kecil,
    f.satuan_besar,
    f.satuan_kecil,
    f.hpp_kecil,
    f.nilai,
    f.photo_url,
    f.reporter_name,
    f.approver_name,
    f.created_at,
    f.updated_at,
    f.ledger_row_count,
    (COUNT(*) OVER ())::bigint AS total_count,
    f.is_batch,
    f.batch_id,
    f.ref_order_id,
    f.order_number,
    f.sales_channel,
    f.batch_source,
    f.batch_notes,
    f.menu_items_snapshot,
    f.unmapped_menus,
    f.batch_items
  FROM filtered f
  ORDER BY f.created_at DESC
  LIMIT v_limit OFFSET v_offset;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_waste_incidents(date, date, uuid, integer, integer, text) TO authenticated;
