-- =============================================================================
-- 20300256700000_verifikasi_pusat_resolusi_selisih_sj.sql
--
-- Verifikasi Akhir Gudang Pusat pada Surat Jalan dengan Resolusi Selisih Terima
-- (misal kirim 5 Blok, outlet terima 3 Blok -> selisih 2 Blok):
--   1. Tambah kolom audit resolusi pada `surat_jalan_item`:
--        - resolusi_selisih: 'kembali_gudang' | 'loss_perjalanan' | 'salah_input_outlet'
--        - resolusi_catatan, resolusi_at, resolusi_by
--   2. RPC atomik & idempoten `public.verifikasi_pusat_surat_jalan(p_surat_jalan_id, p_resolusi)`:
--        - Mengunci header SJ (`FOR UPDATE`) agar tidak bisa diproses ganda.
--        - Untuk tiap item yang `qty_terima < qty_dikirim`:
--            * 'kembali_gudang'     -> kembalikan stok ke Gudang HQ (+adjustment di ledger_stok
--                                      dengan ref_shipment_id + sinkron stok_vendor_gudang_mutasi
--                                      bila multi-vendor & vendor_id tercatat).
--            * 'salah_input_outlet' -> lengkapi stok Outlet (+adjustment di ledger_stok outlet
--                                      dengan ref_shipment_id).
--            * 'loss_perjalanan'    -> tidak mengubah stok HQ/Outlet (keduanya sudah sesuai fisik),
--                                      hanya simpan audit resolusi loss pengiriman.
--        - Menutup `surat_jalan.status = 'selesai'`.
-- =============================================================================

SET lock_timeout = '5s';

-- 1. Kolom audit resolusi selisih pada surat_jalan_item
ALTER TABLE public.surat_jalan_item
  ADD COLUMN IF NOT EXISTS resolusi_selisih TEXT,
  ADD COLUMN IF NOT EXISTS resolusi_catatan TEXT,
  ADD COLUMN IF NOT EXISTS resolusi_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS resolusi_by UUID REFERENCES public.outlet_staff(id) ON DELETE SET NULL;

ALTER TABLE public.surat_jalan_item
  DROP CONSTRAINT IF EXISTS surat_jalan_item_resolusi_selisih_check;

ALTER TABLE public.surat_jalan_item
  ADD CONSTRAINT surat_jalan_item_resolusi_selisih_check
  CHECK (
    resolusi_selisih IS NULL
    OR resolusi_selisih IN ('kembali_gudang', 'loss_perjalanan', 'salah_input_outlet')
  );

-- 2. RPC Verifikasi Akhir Pusat + Resolusi Selisih
CREATE OR REPLACE FUNCTION public.verifikasi_pusat_surat_jalan(
  p_surat_jalan_id UUID,
  p_resolusi JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_sj RECORD;
  v_item RECORD;
  v_hq_id UUID := public.gudang_pusat_id();
  v_doc_num TEXT;
  v_res_entry JSONB;
  v_tipe TEXT;
  v_catatan TEXT;
  v_selisih_qty NUMERIC;
  v_qty_scaled NUMERIC;
  v_ledger_id UUID;
  v_jml_kembali INT := 0;
  v_jml_outlet INT := 0;
  v_jml_loss INT := 0;
BEGIN
  -- Cek otorisasi peran Pusat Pengirim (setara PERAN_PUSAT_SENDER di app distribusi)
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND COALESCE(auth.jwt() ->> 'role', '') <> 'service_role'
     AND NOT EXISTS (
       SELECT 1
       FROM public.outlet_staff
       WHERE id = auth.uid()
         AND status = 'active'
         AND COALESCE(is_active, true)
         AND role IN (
           'kitchen', 'admin', 'admin_hr', 'spv',
           'regional_manager', 'owner', 'developer', 'purchasing'
         )
     ) THEN
    RAISE EXCEPTION 'Tidak berwenang melakukan verifikasi akhir Surat Jalan'
      USING ERRCODE = '42501';
  END IF;

  IF p_resolusi IS NOT NULL AND jsonb_typeof(p_resolusi) <> 'array' THEN
    RAISE EXCEPTION 'Format p_resolusi harus berupa array JSON'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Kunci header SJ agar eksekusi serentak berjalan berurutan & idempoten
  SELECT id, outlet_id, status, document_number
  INTO v_sj
  FROM public.surat_jalan
  WHERE id = p_surat_jalan_id
  FOR UPDATE;

  IF v_sj.id IS NULL THEN
    RAISE EXCEPTION 'Surat Jalan tidak ditemukan';
  END IF;

  IF v_sj.status = 'selesai' THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_done', true,
      'status', 'selesai',
      'message', 'Surat Jalan sudah diselesaikan sebelumnya'
    );
  END IF;

  IF v_sj.status NOT IN ('diterima_lengkap', 'diterima_sebagian') THEN
    RAISE EXCEPTION 'Surat Jalan hanya dapat diverifikasi akhir setelah diterima outlet (status saat ini: %)', v_sj.status
      USING ERRCODE = 'check_violation';
  END IF;

  v_doc_num := COALESCE(
    NULLIF(TRIM(v_sj.document_number), ''),
    'SJ-' || UPPER(LEFT(v_sj.id::text, 8))
  );

  -- Proses setiap item yang memiliki kekurangan terima (qty_terima < qty_dikirim)
  FOR v_item IN
    SELECT
      sji.id,
      sji.bahan_baku_id,
      sji.vendor_id,
      sji.qty_dikirim,
      sji.qty_terima,
      sji.resolusi_at,
      b.nama AS bahan_nama,
      b.satuan AS bahan_satuan
    FROM public.surat_jalan_item sji
    JOIN public.bahan_baku b ON b.id = sji.bahan_baku_id
    WHERE sji.surat_jalan_id = p_surat_jalan_id
      AND sji.qty_terima IS NOT NULL
      AND sji.qty_terima < sji.qty_dikirim
  LOOP
    -- Lewati bila item sudah pernah diresolusi sebelumnya (idempotent)
    IF v_item.resolusi_at IS NOT NULL THEN
      CONTINUE;
    END IF;

    v_selisih_qty := v_item.qty_dikirim - v_item.qty_terima;
    IF v_selisih_qty <= 0 THEN
      CONTINUE;
    END IF;

    -- Cari keputusan resolusi untuk item ini di p_resolusi
    SELECT elem
    INTO v_res_entry
    FROM jsonb_array_elements(COALESCE(p_resolusi, '[]'::jsonb)) elem
    WHERE elem ->> 'surat_jalan_item_id' = v_item.id::text
    LIMIT 1;

    v_tipe := NULLIF(TRIM(COALESCE(v_res_entry ->> 'tipe', '')), '');
    v_catatan := NULLIF(TRIM(COALESCE(v_res_entry ->> 'catatan', '')), '');

    IF v_tipe IS NULL OR v_tipe NOT IN ('kembali_gudang', 'loss_perjalanan', 'salah_input_outlet') THEN
      RAISE EXCEPTION 'Pilih resolusi selisih untuk item % (kurang % %) sebelum menyelesaikan Surat Jalan',
        v_item.bahan_nama, v_selisih_qty, COALESCE(v_item.bahan_satuan, '')
        USING ERRCODE = 'check_violation';
    END IF;

    IF v_tipe = 'kembali_gudang' THEN
      v_qty_scaled := public.to_ledger_scale(v_hq_id, v_item.bahan_baku_id, v_selisih_qty);

      INSERT INTO public.ledger_stok (
        outlet_id, bahan_baku_id, tipe, qty,
        ref_shipment_id, catatan, created_by, created_at
      ) VALUES (
        v_hq_id,
        v_item.bahan_baku_id,
        'adjustment',
        v_qty_scaled,
        p_surat_jalan_id,
        'Pengembalian selisih ' || v_doc_num || ' (kirim ' || v_item.qty_dikirim || ', terima ' || v_item.qty_terima || ')'
          || CASE WHEN v_catatan IS NOT NULL THEN ' — ' || v_catatan ELSE '' END,
        auth.uid(),
        NOW()
      )
      RETURNING id INTO v_ledger_id;

      -- Sinkronkan buku saldo vendor HQ bila bahan multi-vendor & vendor_id tercatat
      IF v_item.vendor_id IS NOT NULL AND public.bahan_multi_vendor(v_item.bahan_baku_id) THEN
        INSERT INTO public.stok_vendor_gudang_mutasi (
          bahan_baku_id, vendor_id, qty, sumber, ref_ledger_id, catatan, dibuat_oleh
        ) VALUES (
          v_item.bahan_baku_id,
          v_item.vendor_id,
          v_qty_scaled,
          'penyesuaian',
          v_ledger_id,
          'Pengembalian selisih ' || v_doc_num,
          auth.uid()
        )
        ON CONFLICT DO NOTHING;
      END IF;

      v_jml_kembali := v_jml_kembali + 1;

    ELSIF v_tipe = 'salah_input_outlet' THEN
      v_qty_scaled := public.to_ledger_scale(v_sj.outlet_id, v_item.bahan_baku_id, v_selisih_qty);

      INSERT INTO public.ledger_stok (
        outlet_id, bahan_baku_id, tipe, qty,
        ref_shipment_id, catatan, created_by, created_at
      ) VALUES (
        v_sj.outlet_id,
        v_item.bahan_baku_id,
        'adjustment',
        v_qty_scaled,
        p_surat_jalan_id,
        'Koreksi salah input terima ' || v_doc_num || ' (+' || v_selisih_qty || ' ' || COALESCE(v_item.bahan_satuan, '') || ')'
          || CASE WHEN v_catatan IS NOT NULL THEN ' — ' || v_catatan ELSE '' END,
        auth.uid(),
        NOW()
      );

      v_jml_outlet := v_jml_outlet + 1;

    ELSE
      -- loss_perjalanan: stok HQ (-kirim) dan outlet (+terima) sudah sesuai fisik
      v_jml_loss := v_jml_loss + 1;
    END IF;

    UPDATE public.surat_jalan_item
    SET
      resolusi_selisih = v_tipe,
      resolusi_catatan = v_catatan,
      resolusi_at = NOW(),
      resolusi_by = auth.uid()
    WHERE id = v_item.id;
  END LOOP;

  UPDATE public.surat_jalan
  SET
    status = 'selesai',
    updated_at = NOW()
  WHERE id = p_surat_jalan_id;

  RETURN jsonb_build_object(
    'success', true,
    'status', 'selesai',
    'jumlah_kembali_gudang', v_jml_kembali,
    'jumlah_koreksi_outlet', v_jml_outlet,
    'jumlah_loss', v_jml_loss
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verifikasi_pusat_surat_jalan(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verifikasi_pusat_surat_jalan(UUID, JSONB) TO authenticated, service_role;

-- DOWN:
-- DROP FUNCTION IF EXISTS public.verifikasi_pusat_surat_jalan(UUID, JSONB);
-- ALTER TABLE public.surat_jalan_item
--   DROP CONSTRAINT IF EXISTS surat_jalan_item_resolusi_selisih_check,
--   DROP COLUMN IF EXISTS resolusi_selisih,
--   DROP COLUMN IF EXISTS resolusi_catatan,
--   DROP COLUMN IF EXISTS resolusi_at,
--   DROP COLUMN IF EXISTS resolusi_by;
