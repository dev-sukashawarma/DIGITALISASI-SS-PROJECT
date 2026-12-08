-- Potongan stok BOM paket mengikuti pilihan minuman dari catatan "Paket: ..."
--
-- Masalah (ditemukan 2026-12-08): trg_process_bom_stok, preview_order_bom_waste, dan
-- create_waste_from_order_bom hanya membaca pilihan slot paket dari
-- order_items.package_choices. POS (web & native) TIDAK PERNAH mengisinya; pilihan
-- pelanggan hanya tersimpan sebagai catatan di nama item, mis.
-- "Combo #1|NOTE|Sedang (Paket: Orange Juice)". Akibatnya slot pilihan selalu jatuh
-- ke opsi bawaan (Ice Tea): sejak Oktober ±792 porsi Orange Juice memotong POWDER TEH,
-- bukan POWDER JERUK.
--
-- Perbaikan: satu fungsi bantu pilihan_slot_paket() dengan aturan yang sama dengan
-- Laporan Penjualan & Jurnal Rekonsiliasi (lib/laporanPenjualan/aggregate.ts
-- minumanPaket):
--   1. slot tanpa or_menu_item_id      -> menu_item_id, qty slot
--   2. package_choices berisi slot itu -> pilihan tersebut (tetap didahulukan)
--   3. catatan "Paket: A, B"           -> nama dicocokkan ke opsi slot (orange -> Orange
--      Juice, tea/teh -> Ice Tea, aqua -> Aqua); maks qty nama; satu nama = semua unit,
--      selain itu 1 per nama dan sisa unit ke nama terakhir
--   4. tak tercatat                    -> opsi bawaan (menu_item_id), seperti sebelumnya
-- Ketiga fungsi di atas memakai helper ini, jadi potong stok dan waste saat batal
-- selalu sepakat bahan mana yang terpakai.
--
-- Berlaku ke depan saja; potongan lama tidak dikoreksi (sudah terserap opname).
--
-- Ketiga fungsi di-patch terarah dari definisi live (pg_get_functiondef + replace dengan
-- penjaga "ketemu tepat 1x"), bukan disalin ulang, supaya SET search_path /
-- SECURITY DEFINER dan bagian lain yang tak terkait tidak berubah.
-- ⚠️ Utang replay: trg_process_bom_stok juga didefinisikan migration 2030
-- (20300110000010_create_gudang_ss_online.sql) yang terurut sesudah berkas ini.
--
-- Uji: supabase/verifikasi/pilihan_paket/t1_bom_pilihan_minuman.sql

CREATE OR REPLACE FUNCTION public.pilihan_slot_paket(
  p_package_id uuid,
  p_package_choices jsonb,
  p_menu_item_name text
)
RETURNS TABLE (slot_id uuid, menu_item_id uuid, qty numeric)
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  s          record;
  v_catatan  text;
  v_tokens   text[] := '{}';
  v_dipakai  boolean[];
  v_pilih    uuid[];
  v_tok      text;
  v_opt      uuid;
  v_qty      int;
  i          int;
  n          int;
BEGIN
  v_catatan := substring(lower(coalesce(p_menu_item_name, '')) from 'paket:\s*([^)|]+)');
  IF v_catatan IS NOT NULL THEN
    FOREACH v_tok IN ARRAY string_to_array(v_catatan, ',') LOOP
      v_tok := btrim(v_tok);
      IF v_tok LIKE '%orange%' THEN v_tok := 'orange juice';
      ELSIF v_tok LIKE '%tea%' OR v_tok LIKE '%teh%' THEN v_tok := 'ice tea';
      ELSIF v_tok LIKE '%aqua%' THEN v_tok := 'aqua';
      END IF;
      IF v_tok <> '' THEN v_tokens := v_tokens || v_tok; END IF;
    END LOOP;
  END IF;
  v_dipakai := array_fill(false, ARRAY[greatest(cardinality(v_tokens), 1)]);

  FOR s IN
    SELECT mp.id, mp.menu_item_id AS a, mp.or_menu_item_id AS b, mp.quantity
    FROM public.menu_packages mp
    WHERE mp.package_id = p_package_id
    ORDER BY mp.id
  LOOP
    v_qty := greatest(coalesce(s.quantity, 1), 1);

    IF s.b IS NULL THEN
      slot_id := s.id; menu_item_id := s.a; qty := v_qty; RETURN NEXT;
      CONTINUE;
    END IF;

    IF p_package_choices IS NOT NULL AND (p_package_choices ->> s.id::text) IS NOT NULL THEN
      slot_id := s.id; menu_item_id := (p_package_choices ->> s.id::text)::uuid; qty := v_qty; RETURN NEXT;
      CONTINUE;
    END IF;

    -- Ambil hingga v_qty nama dari catatan yang cocok dengan opsi slot ini.
    v_pilih := '{}';
    FOR i IN 1 .. cardinality(v_tokens) LOOP
      EXIT WHEN cardinality(v_pilih) >= v_qty;
      CONTINUE WHEN v_dipakai[i];
      SELECT m.id INTO v_opt
      FROM public.menu_items m
      WHERE m.id IN (s.a, s.b)
        AND (lower(btrim(m.name)) = v_tokens[i] OR lower(btrim(m.name)) LIKE '%' || v_tokens[i] || '%')
      ORDER BY (m.id = s.a) DESC
      LIMIT 1;
      IF v_opt IS NOT NULL THEN
        v_pilih := v_pilih || v_opt;
        v_dipakai[i] := true;
      END IF;
    END LOOP;

    n := cardinality(v_pilih);
    IF n = 0 THEN
      slot_id := s.id; menu_item_id := s.a; qty := v_qty; RETURN NEXT;   -- tak tercatat: opsi bawaan
    ELSE
      FOR i IN 1 .. n LOOP
        slot_id := s.id;
        menu_item_id := v_pilih[i];
        qty := CASE WHEN i = n THEN v_qty - (n - 1) ELSE 1 END;
        RETURN NEXT;
      END LOOP;
    END IF;
  END LOOP;
END;
$$;

COMMENT ON FUNCTION public.pilihan_slot_paket(uuid, jsonb, text) IS
  'Isi slot paket per 1 unit paket: pilihan dari package_choices, lalu catatan "Paket: ...", lalu opsi bawaan. Aturan = minumanPaket (Laporan Penjualan).';

DO $mig$
DECLARE
  v_src text;
  v_new text;

  -- trg_process_bom_stok
  c_trg_lama text := $t$        FOR p_item IN
          SELECT id, menu_item_id, or_menu_item_id, quantity
          FROM public.menu_packages WHERE package_id = rec.menu_item_id
        LOOP
          v_selected_item_id := p_item.menu_item_id;

          IF rec.package_choices IS NOT NULL
             AND (rec.package_choices->>p_item.id::text) IS NOT NULL THEN
            v_selected_item_id := (rec.package_choices->>p_item.id::text)::uuid;
          END IF;
$t$;
  c_trg_baru text := $t$        FOR p_item IN
          SELECT ps.slot_id AS id, ps.menu_item_id, ps.qty AS quantity
          FROM public.pilihan_slot_paket(rec.menu_item_id, rec.package_choices, rec.menu_item_name) ps
        LOOP
          v_selected_item_id := p_item.menu_item_id;
$t$;

  -- preview_order_bom_waste & create_waste_from_order_bom (blok identik)
  c_ol_lama text := $t$      oi.package_choices,
      COALESCE(mi.is_package, false) AS is_package$t$;
  c_ol_baru text := $t$      oi.package_choices,
      oi.menu_item_name AS raw_name,
      COALESCE(mi.is_package, false) AS is_package$t$;
  c_pk_lama text := $t$    SELECT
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
    WHERE ol.is_package$t$;
  c_pk_baru text := $t$    SELECT
      ps.menu_item_id AS target_menu_id,
      ol.item_label || ' > ' || COALESCE(NULLIF(child_mi.name, ''), 'Komponen Paket') AS display_label,
      (ol.quantity * ps.qty)::numeric AS mult_qty
    FROM order_lines ol
    CROSS JOIN LATERAL public.pilihan_slot_paket(ol.menu_item_id, ol.package_choices, ol.raw_name) ps
    LEFT JOIN public.menu_items child_mi ON child_mi.id = ps.menu_item_id
    WHERE ol.is_package$t$;

  f text;
BEGIN
  -- 1) trigger potong stok
  v_src := pg_get_functiondef('public.trg_process_bom_stok()'::regprocedure);
  IF strpos(v_src, 'pilihan_slot_paket') = 0 THEN
    IF (length(v_src) - length(replace(v_src, c_trg_lama, ''))) / length(c_trg_lama) <> 1 THEN
      RAISE EXCEPTION 'trg_process_bom_stok: blok paket tidak ketemu tepat 1x';
    END IF;
    v_new := replace(v_src, c_trg_lama, c_trg_baru);
    EXECUTE v_new;
  END IF;

  -- 2) dua fungsi waste
  FOREACH f IN ARRAY ARRAY[
    'public.preview_order_bom_waste(uuid)',
    'public.create_waste_from_order_bom(uuid,uuid,uuid,text,text,text)'
  ] LOOP
    v_src := pg_get_functiondef(f::regprocedure);
    CONTINUE WHEN strpos(v_src, 'pilihan_slot_paket') > 0;
    IF (length(v_src) - length(replace(v_src, c_ol_lama, ''))) / length(c_ol_lama) <> 1 THEN
      RAISE EXCEPTION '%: blok order_lines tidak ketemu tepat 1x', f;
    END IF;
    IF (length(v_src) - length(replace(v_src, c_pk_lama, ''))) / length(c_pk_lama) <> 1 THEN
      RAISE EXCEPTION '%: blok komponen paket tidak ketemu tepat 1x', f;
    END IF;
    v_new := replace(replace(v_src, c_ol_lama, c_ol_baru), c_pk_lama, c_pk_baru);
    EXECUTE v_new;
  END LOOP;

  -- Penjaga: ketiganya kini memakai helper & tetap SECURITY DEFINER + search_path.
  IF (SELECT count(*) FROM pg_proc p
      WHERE p.oid IN ('public.trg_process_bom_stok()'::regprocedure,
                      'public.preview_order_bom_waste(uuid)'::regprocedure,
                      'public.create_waste_from_order_bom(uuid,uuid,uuid,text,text,text)'::regprocedure)
        AND p.prosecdef
        AND p.proconfig @> ARRAY['search_path=public']
        AND pg_get_functiondef(p.oid) LIKE '%pilihan_slot_paket%') <> 3 THEN
    RAISE EXCEPTION 'Penjaga gagal: tidak semua fungsi ter-patch dengan benar';
  END IF;
END
$mig$;
