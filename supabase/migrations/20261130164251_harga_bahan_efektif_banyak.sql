-- Harga efektif banyak kunci sekaligus, untuk Jurnal Rekonsiliasi (apps/stok).
--
-- Jurnal menilai Rupiah dengan harga surat jalan (FIFO). Barang masuk tanpa
-- surat jalan, saldo awal yang tak tertutup kiriman, dan selisih opname butuh
-- harga cadangan per (outlet, bahan, tanggal): "kiriman terakhir ke outlet ini
-- pada tanggal itu" = harga_bahan_efektif (kiriman -> drop-ship -> master
-- historis -> master sekarang -> tidak_ada). Fungsi ini hanya membungkusnya
-- agar ribuan kunci cukup satu panggilan (terukur 30 Nov 2026: ±0,54 ms/kunci).
--
-- BACA SAJA. SECURITY INVOKER: hak akses sama dengan memanggil
-- harga_bahan_efektif langsung (yang sudah di-GRANT ke authenticated).

CREATE OR REPLACE FUNCTION public.harga_bahan_efektif_banyak(p_kunci jsonb)
RETURNS TABLE (
  outlet_id uuid,
  bahan_baku_id uuid,
  tanggal date,
  harga_kecil numeric,
  harga_besar numeric,
  sumber_harga text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT k.outlet_id, k.bahan_baku_id, k.tanggal, h.harga_kecil, h.harga_besar, h.sumber_harga
  FROM jsonb_to_recordset(COALESCE(p_kunci, '[]'::jsonb)) AS k(outlet_id uuid, bahan_baku_id uuid, tanggal date)
  CROSS JOIN LATERAL public.harga_bahan_efektif(k.outlet_id, k.bahan_baku_id, k.tanggal) AS h;
$$;

REVOKE ALL ON FUNCTION public.harga_bahan_efektif_banyak(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.harga_bahan_efektif_banyak(jsonb) TO authenticated, service_role;

COMMENT ON FUNCTION public.harga_bahan_efektif_banyak(jsonb) IS
  'Jurnal Rekonsiliasi: harga_bahan_efektif untuk banyak (outlet_id, bahan_baku_id, tanggal) sekaligus. Baca saja.';
