-- Inbound outlet ikut menampilkan barang LANGSUNG dari vendor (sayur drop-ship).
--
-- 20261221100000 membatasi `pembelian_supplier` ke Gudang Pusat. Di outlet, baris
-- `pembelian_supplier` hampir semuanya sayur (lettuce) yang dikirim vendor langsung
-- ke outlet ("Terima langsung vendor", tanpa ref_po_id) -- Kalisari, Karawaci,
-- Ciledug, Pondok Aren, dst. Keputusan 21 Des 2026: tampilkan juga.
--   pembelian_supplier + ref_po_id   -> IN 'vendor_po'       "Terima dari Vendor"
--   pembelian_supplier tanpa PO      -> IN 'vendor_langsung' "Langsung dari Vendor"
-- Kolom view tidak berubah; index v3 (20261221100000) sudah memuat pembelian_supplier.
--
-- CATATAN replay: migration 2030 (20300121000000, 20300124000000) masih menimpa view
-- ini saat replay dari nol. Periksa pg_get_viewdef, jangan percaya daftar migration.

SET lock_timeout = '5s';

CREATE OR REPLACE VIEW public.inbound_outbound_feed
WITH (security_invoker = true) AS
SELECT
    l.id,
    l.outlet_id,
    l.bahan_baku_id,
    CASE WHEN l.tipe = 'transfer_keluar'::text THEN 'OUT'::text ELSE 'IN'::text END AS tipe,
    CASE
        WHEN l.tipe = 'transfer_keluar'::text AND l.ref_shipment_id IS NOT NULL THEN 'kirim_outlet'::text
        WHEN l.tipe = 'transfer_keluar'::text                                   THEN 'mutasi_keluar'::text
        WHEN l.tipe = 'terima_kiriman'::text                                    THEN 'terima_gudang'::text
        WHEN l.tipe = 'pembelian_supplier'::text AND l.ref_po_id IS NOT NULL    THEN 'vendor_po'::text
        WHEN l.tipe = 'pembelian_supplier'::text                                THEN 'vendor_langsung'::text
        ELSE 'mutasi_masuk'::text
    END AS sumber,
    CASE
        WHEN l.tipe = 'transfer_keluar'::text AND l.ref_shipment_id IS NOT NULL THEN 'Kirim ke Outlet'::text
        WHEN l.tipe = 'transfer_keluar'::text                                   THEN 'Mutasi Keluar'::text
        WHEN l.tipe = 'terima_kiriman'::text                                    THEN 'Terima dari Gudang'::text
        WHEN l.tipe = 'pembelian_supplier'::text AND l.ref_po_id IS NOT NULL    THEN 'Terima dari Vendor'::text
        WHEN l.tipe = 'pembelian_supplier'::text                                THEN 'Langsung dari Vendor'::text
        ELSE 'Mutasi Masuk'::text
    END AS kategori,
    CASE
        WHEN COALESCE(b.faktor_tampilan, 1::numeric) > 1::numeric
         AND NOT COALESCE(sb.skala_kecil_sejak IS NOT NULL AND l.created_at >= sb.skala_kecil_sejak, false)
        THEN abs(l.qty) * b.faktor_tampilan
        ELSE abs(l.qty)
    END AS qty,
    COALESCE(h.harga_beli_display, h.harga_beli) AS harga_satuan,
    l.catatan,
    l.created_by,
    l.created_at,
    staff.name         AS pencatat_nama,
    b.nama             AS bahan_nama,
    b.satuan           AS bahan_satuan,
    b.satuan_tengah,
    b.faktor_tengah,
    b.satuan_kecil,
    b.faktor_tampilan,
    b.satuan_distribusi,
    l.ref_shipment_id,
    -- Lawan transaksi: SJ -> outlet tujuan SJ; mutasi keluar -> outlet tujuan;
    -- mutasi masuk -> outlet asal.
    tujuan.name        AS tujuan_outlet_nama,
    sj.document_number AS nomor_sj,
    po.nomor_po,
    po.supplier_nama,
    CASE
        WHEN l.saldo_sesudah IS NULL THEN NULL::numeric
        WHEN COALESCE(b.faktor_tampilan, 1::numeric) > 1::numeric
         AND NOT COALESCE(sb.skala_kecil_sejak IS NOT NULL AND l.created_at >= sb.skala_kecil_sejak, false)
        THEN l.saldo_sesudah * b.faktor_tampilan
        ELSE l.saldo_sesudah
    END AS saldo_sesudah
FROM public.ledger_stok l
JOIN      public.bahan_baku          b      ON b.id             = l.bahan_baku_id
LEFT JOIN public.stok_balance        sb     ON sb.outlet_id     = l.outlet_id
                                           AND sb.bahan_baku_id = l.bahan_baku_id
LEFT JOIN public.bahan_baku_harga    h      ON h.bahan_baku_id  = l.bahan_baku_id
LEFT JOIN public.outlet_staff        staff  ON staff.id         = l.created_by
LEFT JOIN public.surat_jalan         sj     ON sj.id            = l.ref_shipment_id
LEFT JOIN public.mutasi_antar_outlet mut    ON mut.id           = l.ref_transfer_id
LEFT JOIN public.outlets             tujuan ON tujuan.id        = COALESCE(
                                                sj.outlet_id,
                                                CASE WHEN l.tipe = 'transfer_masuk'::text
                                                     THEN mut.outlet_asal_id
                                                     ELSE mut.outlet_tujuan_id END)
LEFT JOIN public.purchase_order      po     ON po.id            = l.ref_po_id
WHERE l.qty <> 0::numeric
  AND l.tipe IN ('transfer_keluar', 'transfer_masuk', 'terima_kiriman', 'pembelian_supplier');

COMMENT ON VIEW public.inbound_outbound_feed IS
    'Arus barang antar lokasi: surat jalan Gudang->outlet, mutasi outlet<->outlet, penerimaan PO vendor (Gudang Pusat) dan barang langsung dari vendor ke outlet (sayur drop-ship), dari ledger_stok. Void/pemakaian/adjustment TIDAK ikut. Skala dinormalisasi lewat stok_balance.skala_kecil_sejak.';

GRANT SELECT ON public.inbound_outbound_feed TO authenticated;
