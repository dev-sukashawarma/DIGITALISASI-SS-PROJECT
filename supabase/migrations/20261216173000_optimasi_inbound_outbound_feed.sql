-- Atasi timeout 500/503 (yang muncul di Chrome sebagai error CORS) pada halaman
-- `/stok/inbound-outbound` ketika memuat seluruh riwayat mutasi (>20.000 baris):
-- 1. Tambah partial index `(created_at DESC, id DESC)` dengan predikat persis view
--    `inbound_outbound_feed` agar filter "Semua Outlet" tidak menyortir 20rb+ baris di disk.
-- 2. Ganti `CROSS JOIN LATERAL (SELECT ledger_baris_skala_kecil(...))` dan
--    `LEFT JOIN LATERAL (... OFFSET 0)` di view `inbound_outbound_feed` menjadi
--    `LEFT JOIN public.stok_balance` & join langsung agar planner bisa memakai
--    Hash Join serta memangkas tabel tak terpakai (20x lebih hemat buffer hit).
-- 3. Tambah RPC `inbound_outbound_ringkasan` untuk mengagregasi total kartu
--    ringkasan (Inbound / Outbound / Selisih) per `(tipe, bahan_baku_id)` di DB
--    dalam 1 request (~150 baris), menggantikan burst 21+ query paralel `.range()`.

CREATE INDEX IF NOT EXISTS idx_ledger_stok_io_feed_exact_created_id
  ON public.ledger_stok (created_at DESC, id DESC)
  WHERE qty <> 0::numeric
    AND (
      tipe = 'pembelian_supplier'::text
      OR tipe = 'transfer_keluar'::text
      OR (
        tipe = 'adjustment'::text
        AND qty > 0::numeric
        AND COALESCE(catatan, ''::text) !~* '(koreksi|kesalahan input|salah input|belum opname|surat jalan|reorder|test)'::text
      )
    );

CREATE OR REPLACE VIEW public.inbound_outbound_feed
WITH (security_invoker = true) AS
SELECT
    l.id,
    l.outlet_id,
    l.bahan_baku_id,
    CASE WHEN l.tipe = 'transfer_keluar'::text THEN 'OUT'::text ELSE 'IN'::text END AS tipe,
    CASE
        WHEN l.tipe = 'pembelian_supplier'::text THEN 'vendor_po'::text
        WHEN l.tipe = 'transfer_keluar'::text    THEN 'kirim_outlet'::text
        ELSE 'vendor_manual'::text
    END AS sumber,
    CASE
        WHEN l.tipe = 'pembelian_supplier'::text THEN 'Pembelian Vendor'::text
        WHEN l.tipe = 'transfer_keluar'::text    THEN 'Kirim ke Outlet'::text
        ELSE 'Barang Masuk (Manual)'::text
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
JOIN      public.bahan_baku       b      ON b.id             = l.bahan_baku_id
LEFT JOIN public.stok_balance     sb     ON sb.outlet_id     = l.outlet_id
                                        AND sb.bahan_baku_id = l.bahan_baku_id
LEFT JOIN public.bahan_baku_harga h      ON h.bahan_baku_id  = l.bahan_baku_id
LEFT JOIN public.outlet_staff     staff  ON staff.id         = l.created_by
LEFT JOIN public.surat_jalan      sj     ON sj.id            = l.ref_shipment_id
LEFT JOIN public.outlets          tujuan ON tujuan.id        = sj.outlet_id
LEFT JOIN public.purchase_order   po     ON po.id            = l.ref_po_id
WHERE l.qty <> 0::numeric
  AND (
        l.tipe = 'pembelian_supplier'::text
     OR l.tipe = 'transfer_keluar'::text
     OR (
            l.tipe = 'adjustment'::text
        AND l.qty > 0::numeric
        AND COALESCE(l.catatan, ''::text) !~* '(koreksi|kesalahan input|salah input|belum opname|surat jalan|reorder|test)'::text
        )
      );

COMMENT ON VIEW public.inbound_outbound_feed IS
    'Arus barang masuk dari vendor & keluar ke outlet, diturunkan langsung dari ledger_stok dengan normalisasi skala berbasis stok_balance.skala_kecil_sejak.';

GRANT SELECT ON public.inbound_outbound_feed TO authenticated;

CREATE OR REPLACE FUNCTION public.inbound_outbound_ringkasan(
    p_outlet_id     uuid        DEFAULT NULL,
    p_tipe          text        DEFAULT NULL,
    p_bahan_baku_id uuid        DEFAULT NULL,
    p_start_at      timestamptz DEFAULT NULL,
    p_end_at        timestamptz DEFAULT NULL,
    p_search        text        DEFAULT NULL
)
RETURNS TABLE (
    tipe              text,
    bahan_baku_id     uuid,
    trx_count         bigint,
    total_qty         numeric,
    harga_satuan      numeric,
    bahan_nama        text,
    bahan_satuan      text,
    satuan_tengah     text,
    faktor_tengah     numeric,
    satuan_kecil      text,
    faktor_tampilan   numeric,
    satuan_distribusi text
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
    v_pat text := NULLIF(
        replace(replace(replace(btrim(COALESCE(p_search, '')), '\', '\\'), '%', '\%'), '_', '\_'),
        ''
    );
BEGIN
    IF v_pat IS NULL THEN
        -- Cabang tanpa pencarian teks tidak menyentuh surat_jalan/outlets/purchase_order,
        -- sehingga planner memangkas seluruh LEFT JOIN tersebut.
        RETURN QUERY
        SELECT
            f.tipe,
            f.bahan_baku_id,
            count(*)::bigint       AS trx_count,
            sum(f.qty)             AS total_qty,
            max(f.harga_satuan)    AS harga_satuan,
            max(f.bahan_nama)      AS bahan_nama,
            max(f.bahan_satuan)    AS bahan_satuan,
            max(f.satuan_tengah)   AS satuan_tengah,
            max(f.faktor_tengah)   AS faktor_tengah,
            max(f.satuan_kecil)    AS satuan_kecil,
            max(f.faktor_tampilan) AS faktor_tampilan,
            max(f.satuan_distribusi) AS satuan_distribusi
        FROM public.inbound_outbound_feed f
        WHERE (p_outlet_id IS NULL OR f.outlet_id = p_outlet_id)
          AND (p_tipe IS NULL OR p_tipe = 'ALL' OR f.tipe = p_tipe)
          AND (p_bahan_baku_id IS NULL OR f.bahan_baku_id = p_bahan_baku_id)
          AND (p_start_at IS NULL OR f.created_at >= p_start_at)
          AND (p_end_at IS NULL OR f.created_at <= p_end_at)
        GROUP BY f.tipe, f.bahan_baku_id;
    ELSE
        RETURN QUERY
        SELECT
            f.tipe,
            f.bahan_baku_id,
            count(*)::bigint       AS trx_count,
            sum(f.qty)             AS total_qty,
            max(f.harga_satuan)    AS harga_satuan,
            max(f.bahan_nama)      AS bahan_nama,
            max(f.bahan_satuan)    AS bahan_satuan,
            max(f.satuan_tengah)   AS satuan_tengah,
            max(f.faktor_tengah)   AS faktor_tengah,
            max(f.satuan_kecil)    AS satuan_kecil,
            max(f.faktor_tampilan) AS faktor_tampilan,
            max(f.satuan_distribusi) AS satuan_distribusi
        FROM public.inbound_outbound_feed f
        WHERE (p_outlet_id IS NULL OR f.outlet_id = p_outlet_id)
          AND (p_tipe IS NULL OR p_tipe = 'ALL' OR f.tipe = p_tipe)
          AND (p_bahan_baku_id IS NULL OR f.bahan_baku_id = p_bahan_baku_id)
          AND (p_start_at IS NULL OR f.created_at >= p_start_at)
          AND (p_end_at IS NULL OR f.created_at <= p_end_at)
          AND (
              f.bahan_nama ILIKE '%' || v_pat || '%' ESCAPE '\'
              OR f.kategori ILIKE '%' || v_pat || '%' ESCAPE '\'
              OR COALESCE(f.catatan, '') ILIKE '%' || v_pat || '%' ESCAPE '\'
              OR COALESCE(f.tujuan_outlet_nama, '') ILIKE '%' || v_pat || '%' ESCAPE '\'
              OR COALESCE(f.nomor_sj, '') ILIKE '%' || v_pat || '%' ESCAPE '\'
              OR COALESCE(f.nomor_po, '') ILIKE '%' || v_pat || '%' ESCAPE '\'
              OR COALESCE(f.supplier_nama, '') ILIKE '%' || v_pat || '%' ESCAPE '\'
          )
        GROUP BY f.tipe, f.bahan_baku_id;
    END IF;
END;
$$;

COMMENT ON FUNCTION public.inbound_outbound_ringkasan(uuid, text, uuid, timestamptz, timestamptz, text) IS
    'Agregasi ringkasan Inbound/Outbound per (tipe, bahan_baku_id) mengikuti RLS pemanggil, menggantikan tarik paralel ribuan baris ke browser.';

GRANT EXECUTE ON FUNCTION public.inbound_outbound_ringkasan(uuid, text, uuid, timestamptz, timestamptz, text) TO authenticated;
