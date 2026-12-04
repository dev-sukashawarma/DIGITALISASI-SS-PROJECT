-- ============================================================================
-- Migration: 20261204181000_fix_order_cancel_waste_channel_and_native.sql
-- Nama berkas semula bertimestamp 2030 (ditolak migration-timestamp-lint); diganti 2026-12-04.
-- Versi 2030 lamanya tetap tercatat di schema_migrations (isi identik, sudah diterapkan).
-- Utang replay: bila fungsi yang sama juga didefinisikan migration 2030 lain (terurut sesudah
-- berkas ini), replay dari nol akan memakai versi 2030 itu. Produksi aman.
--
-- Perbaikan berdasarkan verifikasi data produksi:
-- 1. Channel FoodApps dari POS Native tersimpan di `orders.channel`
--    ('gofood', 'grabfood', 'shopeefood', 'tiktokgo'), sedangkan `sales_source`
--    sering bernilai 'pos'. Prioritaskan `orders.channel` lalu fallback ke
--    `orders.sales_source` -> `orders.source`.
-- 2. Sertakan 'tiktokgo' di filter channel 'foodapps' pada `get_waste_incidents`.
-- 3. Keamanan rahasia resep (gramasi): `preview_order_bom_waste` hanya
--    mengembalikan daftar `items` (rincian bahan & gramasi) untuk `service_role`
--    atau `is_owner_or_admin()`. Untuk peran lain (kasir/leader/AM), `items`
--    dikembalikan sebagai array kosong `[]` — hanya `total_nilai` & `unmapped_menus`.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.preview_order_bom_waste(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_order        RECORD;
  v_menu_snap    JSONB := '[]'::jsonb;
  v_unmapped     JSONB := '[]'::jsonb;
  v_items_json   JSONB := '[]'::jsonb;
  v_total_nilai  NUMERIC := 0;
  v_channel      TEXT;
  v_expose_items BOOLEAN := false;
BEGIN
  SELECT id, outlet_id, order_number, channel, sales_source, source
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

  -- Jika dipanggil oleh sesi user biasa (bukan service_role), wajib punya akses outlet.
  -- Rincian bahan/gramasi HANYA diekspos untuk service_role atau Owner/Admin.
  IF auth.uid() IS NULL THEN
    v_expose_items := true;
  ELSE
    IF NOT (v_order.outlet_id IN (SELECT public.accessible_outlet_ids())) THEN
      RAISE EXCEPTION 'Akses ditolak untuk outlet pesanan ini.';
    END IF;
    v_expose_items := COALESCE(public.is_owner_or_admin(), false);
  END IF;

  v_channel := COALESCE(
    NULLIF(lower(trim(v_order.channel)), ''),
    NULLIF(lower(trim(v_order.sales_source)), ''),
    CASE WHEN v_order.source = 'online' THEN 'online' ELSE 'pos' END
  );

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
    SELECT
      ol.menu_item_id AS target_menu_id,
      ol.item_label   AS display_label,
      ol.quantity::numeric AS mult_qty
    FROM order_lines ol
    WHERE NOT ol.is_package

    UNION ALL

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
    'sales_channel', v_channel,
    'items', CASE WHEN v_expose_items THEN v_items_json ELSE '[]'::jsonb END,
    'menu_items_snapshot', v_menu_snap,
    'unmapped_menus', v_unmapped,
    'total_nilai', v_total_nilai
  );
END;
$function$;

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

  SELECT id, outlet_id, order_number, channel, sales_source, source
    INTO v_order
  FROM public.orders
  WHERE id = p_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan % tidak ditemukan.', p_order_id;
  END IF;

  -- Karena fungsi ini juga bisa dipanggil dari dalam process_void_request (sesi authenticated AM),
  -- kita hitung rincian BOM langsung dari tabel agar tidak terpotong oleh filter privasi preview_order_bom_waste.
  v_channel := COALESCE(
    NULLIF(lower(trim(v_order.channel)), ''),
    NULLIF(lower(trim(v_order.sales_source)), ''),
    CASE WHEN v_order.source = 'online' THEN 'online' ELSE 'pos' END
  );
  v_source_clean := CASE WHEN p_source = 'force_cancel' THEN 'force_cancel' ELSE 'order_cancel' END;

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
    SELECT
      ol.menu_item_id AS target_menu_id,
      ol.item_label   AS display_label,
      ol.quantity::numeric AS mult_qty
    FROM order_lines ol
    WHERE NOT ol.is_package

    UNION ALL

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
      COALESCE(bh.harga_beli, 0) AS harga_beli
    FROM agg_bahan a
    JOIN public.bahan_baku b ON b.id = a.bahan_baku_id
    LEFT JOIN public.bahan_baku_harga bh ON bh.bahan_baku_id = a.bahan_baku_id
  ),
  items_agg AS (
    SELECT
      COALESCE(
        jsonb_agg(
          jsonb_build_object(
            'bahan_baku_id', v.bahan_baku_id,
            'qty', (v.qty_kecil / v.faktor_penuh)::numeric,
            'nilai', ((v.qty_kecil / v.faktor_penuh) * v.harga_beli)::numeric
          )
        ),
        '[]'::jsonb
      ) AS items_json,
      COALESCE(SUM((v.qty_kecil / v.faktor_penuh) * v.harga_beli), 0) AS total_nilai
    FROM valued v
  )
  SELECT jsonb_build_object('items', ia.items_json, 'total_nilai', ia.total_nilai), ul.unmapped
  INTO v_preview, v_unmapped
  FROM items_agg ia
  CROSS JOIN unmapped_list ul;

  v_items := COALESCE(v_preview->'items', '[]'::jsonb);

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

REVOKE ALL ON FUNCTION public.create_waste_from_order_bom(UUID, UUID, UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_waste_from_order_bom(UUID, UUID, UUID, TEXT, TEXT, TEXT) TO service_role;

-- Perbarui filter foodapps di get_waste_incidents agar mencakup 'tiktokgo'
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
      OR (v_channel = 'foodapps' AND lower(COALESCE(c.sales_channel, '')) IN ('gofood', 'grabfood', 'shopeefood', 'tiktok', 'tiktokgo'))
      OR (v_channel = 'tiktok' AND lower(COALESCE(c.sales_channel, '')) IN ('tiktok', 'tiktokgo'))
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
