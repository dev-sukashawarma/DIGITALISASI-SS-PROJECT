-- Inbound/Outbound = HANYA perpindahan barang antar lokasi:
--   * order bahan baku / surat jalan  (Gudang Pusat <-> outlet)
--   * mutasi antar outlet             (outlet <-> outlet)
-- Bukan pergerakan internal stok outlet (void, pemakaian BOM, waste, opname, adjustment)
-- dan bukan pembelian vendor (itu urusan modul PO / Saldo Vendor Gudang).
--
-- Bug yang memicu: cabang adjustment view lama menarik "Pengembalian Void #N"
-- (adjustment positif, ref_order_id terisi) sebagai IN "Vendor · manual".
--
-- Isi view sekarang, per baris ledger_stok:
--   transfer_keluar (ref_shipment_id)  -> OUT  sumber 'kirim_outlet'   "Kirim ke Outlet"   (di Gudang Pusat)
--   transfer_keluar (ref_transfer_id)  -> OUT  sumber 'mutasi_keluar'  "Mutasi Keluar"      (di outlet asal)
--   terima_kiriman                     -> IN   sumber 'terima_gudang'  "Terima dari Gudang" (di outlet tujuan)
--   transfer_masuk                     -> IN   sumber 'mutasi_masuk'   "Mutasi Masuk"       (di outlet tujuan)
-- Filter per outlet otomatis benar: Empang -> IN = kiriman gudang + mutasi masuk,
-- OUT = mutasi keluar. Tanpa filter outlet, satu perpindahan tampil dua kali
-- (keluar di asal, masuk di tujuan), sehingga Net Mutasi ~ 0 dan selisihnya = barang
-- masih di jalan / ditolak.
--
-- Kolom view TIDAK berubah (nama, urutan, tipe) agar RPC `inbound_outbound_ringkasan`
-- tetap jalan. Yang berubah: predikat WHERE, nilai `sumber`/`kategori`, dan join
-- `tujuan` yang kini juga memahami mutasi.
--
-- CATATAN replay: migration 20300121000000 & 20300124000000 (timestamp 2030) juga
-- CREATE OR REPLACE view ini dan akan menimpa berkas ini saat replay dari nol --
-- pola yang sama dengan 20261216173000. Produksi sudah melewatinya; periksa definisi
-- lewat pg_get_viewdef, jangan percaya daftar migration.

SET lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS idx_ledger_stok_io_feed_v2_created_id
  ON public.ledger_stok (created_at DESC, id DESC)
  WHERE qty <> 0::numeric
    AND tipe IN ('transfer_keluar', 'transfer_masuk', 'terima_kiriman');

DROP INDEX IF EXISTS public.idx_ledger_stok_io_feed_exact_created_id;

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
        ELSE 'mutasi_masuk'::text
    END AS sumber,
    CASE
        WHEN l.tipe = 'transfer_keluar'::text AND l.ref_shipment_id IS NOT NULL THEN 'Kirim ke Outlet'::text
        WHEN l.tipe = 'transfer_keluar'::text                                   THEN 'Mutasi Keluar'::text
        WHEN l.tipe = 'terima_kiriman'::text                                    THEN 'Terima dari Gudang'::text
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
  AND l.tipe IN ('transfer_keluar', 'transfer_masuk', 'terima_kiriman');

COMMENT ON VIEW public.inbound_outbound_feed IS
    'Arus barang antar lokasi: surat jalan Gudang->outlet dan mutasi outlet<->outlet, dari ledger_stok. Void/pemakaian/adjustment/pembelian vendor TIDAK ikut. Skala dinormalisasi lewat stok_balance.skala_kecil_sejak.';

GRANT SELECT ON public.inbound_outbound_feed TO authenticated;
