-- Uji: potongan stok BOM & waste-batal mengikuti pilihan minuman paket dari catatan
-- "Paket: ..." bila package_choices kosong (POS tidak pernah mengisinya).
-- Dijalankan dalam transaksi + ROLLBACK -> nol perubahan nyata.
-- Fixture: MITRA CILEUDUG (BOM aktif), Combo #1 (slot pilihan Ice Tea/Orange Juice qty 1),
-- Paket Berlima (slot pilihan qty 5).
BEGIN;
DO $$
DECLARE
  c_outlet  uuid := '3d8cc715-3f2d-43c6-a7b0-1841d60de8f7';
  c_combo1  uuid := '08ad3e03-518e-40c2-aca5-15b3ca63955c';
  c_berlima uuid := 'f583876f-1448-4b20-bad6-b271cffeabe8';
  v_teh   uuid := (SELECT id FROM bahan_baku WHERE nama = 'POWDER TEH');
  v_jeruk uuid := (SELECT id FROM bahan_baku WHERE nama = 'POWDER JERUK');
  v_ice   uuid := (SELECT m.id FROM menu_packages mp JOIN menu_items m ON m.id IN (mp.menu_item_id, mp.or_menu_item_id)
                   WHERE mp.package_id = '08ad3e03-518e-40c2-aca5-15b3ca63955c' AND mp.or_menu_item_id IS NOT NULL AND m.name = 'Ice Tea');
  v_slot  uuid := (SELECT id FROM menu_packages WHERE package_id = '08ad3e03-518e-40c2-aca5-15b3ca63955c' AND or_menu_item_id IS NOT NULL);
  v_order uuid;
  v_teh_q numeric; v_jeruk_q numeric; v_prev jsonb;
  r record;
BEGIN
  -- Kasus: (nama item, menu, package_choices, harap teh, harap jeruk)
  FOR r IN
    SELECT * FROM (VALUES
      ('Combo #1|NOTE|Sedang (Paket: Orange Juice)', c_combo1, NULL::jsonb, 0::numeric, 40::numeric),
      ('Combo #1|NOTE|Paket: Ice Tea',               c_combo1, NULL::jsonb, 40, 0),
      ('Combo #1|NOTE|tidak pedas',                  c_combo1, NULL::jsonb, 40, 0), -- tak tercatat -> opsi bawaan
      ('Combo #1|NOTE|Paket: Orange Juice',          c_combo1, jsonb_build_object(v_slot::text, v_ice::text), 40, 0), -- package_choices menang
      ('Paket Berlima|NOTE|Paket: Ice Tea, Orange Juice', c_berlima, NULL::jsonb, 40, 160),
      ('Paket Berlima|NOTE|Paket: Orange Juice',     c_berlima, NULL::jsonb, 0, 200)
    ) AS t(nama, menu, pc, harap_teh, harap_jeruk)
  LOOP
    INSERT INTO orders (outlet_id, order_number, total_amount, status, sales_source)
    VALUES (c_outlet, 999000 + floor(random()*999)::int, 0, 'pending', 'pos')
    RETURNING id INTO v_order;
    INSERT INTO order_items (order_id, menu_item_id, menu_item_name, quantity, unit_price, subtotal, package_choices)
    VALUES (v_order, r.menu, r.nama, 1, 0, 0, r.pc);
    UPDATE orders SET status = 'completed' WHERE id = v_order;

    SELECT COALESCE(-SUM(qty) FILTER (WHERE bahan_baku_id = v_teh), 0),
           COALESCE(-SUM(qty) FILTER (WHERE bahan_baku_id = v_jeruk), 0)
      INTO v_teh_q, v_jeruk_q
    FROM ledger_stok WHERE ref_order_id = v_order AND tipe = 'pemakaian';
    IF v_teh_q <> r.harap_teh OR v_jeruk_q <> r.harap_jeruk THEN
      RAISE EXCEPTION 'GAGAL potong [%]: teh % (harap %), jeruk % (harap %)', r.nama, v_teh_q, r.harap_teh, v_jeruk_q, r.harap_jeruk;
    END IF;

    -- Waste saat batal harus memakai pilihan yang sama (gram = satuan kecil).
    v_prev := preview_order_bom_waste(v_order);
    SELECT COALESCE(SUM((i->>'qty_kecil')::numeric) FILTER (WHERE (i->>'bahan_baku_id')::uuid = v_teh), 0),
           COALESCE(SUM((i->>'qty_kecil')::numeric) FILTER (WHERE (i->>'bahan_baku_id')::uuid = v_jeruk), 0)
      INTO v_teh_q, v_jeruk_q
    FROM jsonb_array_elements(v_prev->'items') i;
    IF v_teh_q <> r.harap_teh OR v_jeruk_q <> r.harap_jeruk THEN
      RAISE EXCEPTION 'GAGAL waste [%]: teh % (harap %), jeruk % (harap %)', r.nama, v_teh_q, r.harap_teh, v_jeruk_q, r.harap_jeruk;
    END IF;
  END LOOP;
  RAISE NOTICE 'LULUS: 6 kasus potong stok & waste mengikuti pilihan minuman';
END $$;
ROLLBACK;
