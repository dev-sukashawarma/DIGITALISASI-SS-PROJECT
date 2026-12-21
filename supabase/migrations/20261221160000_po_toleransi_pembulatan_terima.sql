-- PO tak pernah "diterima lengkap" karena drift floating point.
--
-- Modal Terima Barang (apps/stok KitchenVerifikasiModal) mengirim qty_terima hasil
-- pembagian satuan tampilan -> satuan besar (mis. Roll -> Dus: 250/12). Hasilnya
-- 20.833333333333332, sedangkan qty_pesan tersimpan 20.8333333333333333. Perbandingan
-- `terima + ditolak >= pesan` tanpa toleransi -> FALSE selamanya, PO tertahan di
-- 'sebagian_diterima' walau fisik sudah lengkap (PO/KITCHEN/20260915/0003, FOIL 5M).
--
-- Perbaikan: toleransi 0,0005 satuan besar (jauh di bawah satu pcs/gram untuk semua
-- bahan) pada langkah 4 verifikasi_terima_po. Patch terarah lewat pg_get_functiondef
-- agar badan fungsi lain (guard harga, katalog, qty_ditolak) tidak tersalin ulang.
-- Rumus yang sama dipakai app stok (lib/stok/progressPo.ts, TOLERANSI_QTY_PO).
--
-- Lalu PO 'sebagian_diterima' yang SEMUA itemnya sudah tuntas menurut toleransi ini
-- dinaikkan ke 'diterima_lengkap' (auth.uid() NULL -> guard transisi dilewati).

SET lock_timeout = '5s';

DO $patch$
DECLARE
  v_def text;
  v_lama text := 'BOOL_AND(COALESCE(qty_terima, 0) + COALESCE(qty_ditolak, 0) >= qty_pesan)';
  v_baru text := 'BOOL_AND(COALESCE(qty_terima, 0) + COALESCE(qty_ditolak, 0) >= qty_pesan - 0.0005)';
BEGIN
  v_def := pg_get_functiondef('public.verifikasi_terima_po(uuid, jsonb)'::regprocedure);
  IF position(v_baru IN v_def) > 0 THEN
    RAISE NOTICE 'verifikasi_terima_po sudah bertoleransi, lewati';
    RETURN;
  END IF;
  IF (length(v_def) - length(replace(v_def, v_lama, ''))) / length(v_lama) <> 1 THEN
    RAISE EXCEPTION 'Pola perbandingan kelengkapan tidak ditemukan tepat satu kali di verifikasi_terima_po';
  END IF;
  EXECUTE replace(v_def, v_lama, v_baru);
END
$patch$;

UPDATE public.purchase_order po
SET status = 'diterima_lengkap'
WHERE po.status = 'sebagian_diterima'
  AND EXISTS (SELECT 1 FROM public.purchase_order_item i WHERE i.purchase_order_id = po.id)
  AND NOT EXISTS (
    SELECT 1 FROM public.purchase_order_item i
    WHERE i.purchase_order_id = po.id
      AND COALESCE(i.qty_terima, 0) + COALESCE(i.qty_ditolak, 0) < i.qty_pesan - 0.0005
  );
