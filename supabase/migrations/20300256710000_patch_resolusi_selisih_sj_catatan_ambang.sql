-- =============================================================================
-- 20300256710000_patch_resolusi_selisih_sj_catatan_ambang.sql
--
-- Perbaikan hasil audit Bug Hunt Swarm pada `verifikasi_pusat_surat_jalan`:
--   1. Selaraskan ambang kekurangan terima dengan UI (`qty_dikirim - qty_terima > 0.0001`)
--      agar selisih pembulatan desimal mikro tidak memblokir penutupan SJ.
--   2. Ubah awalan catatan `kembali_gudang` menjadi
--      `'Koreksi pengembalian selisih surat jalan ...'` agar otomatis dikecualikan
--      oleh regex `inbound_outbound_feed` (`koreksi|surat jalan`) dan `isInboundAdjustment`
--      (tidak tercatat sebagai barang masuk vendor baru).
-- =============================================================================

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

  -- Proses setiap item dengan kekurangan terima signifikan (> 0.0001 satuan besar)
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
      AND (sji.qty_dikirim - sji.qty_terima) > 0.0001
  LOOP
    IF v_item.resolusi_at IS NOT NULL THEN
      CONTINUE;
    END IF;

    v_selisih_qty := v_item.qty_dikirim - v_item.qty_terima;
    IF v_selisih_qty <= 0.0001 THEN
      CONTINUE;
    END IF;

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
      v_ledger_id := gen_random_uuid();

      -- Mutasi vendor dulu dengan v_ledger_id yang disiapkan agar tetap lolos penjaga
      -- cek_penyesuaian_gudang_bervendor walau SET CONSTRAINTS ALL IMMEDIATE aktif.
      IF v_item.vendor_id IS NOT NULL AND public.bahan_multi_vendor(v_item.bahan_baku_id) THEN
        INSERT INTO public.stok_vendor_gudang_mutasi (
          bahan_baku_id, vendor_id, qty, sumber, ref_ledger_id, catatan, dibuat_oleh
        ) VALUES (
          v_item.bahan_baku_id,
          v_item.vendor_id,
          v_qty_scaled,
          'penyesuaian',
          v_ledger_id,
          'Koreksi pengembalian selisih surat jalan ' || v_doc_num,
          auth.uid()
        )
        ON CONFLICT DO NOTHING;
      END IF;

      INSERT INTO public.ledger_stok (
        id, outlet_id, bahan_baku_id, tipe, qty,
        ref_shipment_id, catatan, created_by, created_at
      ) VALUES (
        v_ledger_id,
        v_hq_id,
        v_item.bahan_baku_id,
        'adjustment',
        v_qty_scaled,
        p_surat_jalan_id,
        'Koreksi pengembalian selisih surat jalan ' || v_doc_num || ' (kirim ' || v_item.qty_dikirim || ', terima ' || v_item.qty_terima || ')'
          || CASE WHEN v_catatan IS NOT NULL THEN ' — ' || v_catatan ELSE '' END,
        auth.uid(),
        NOW()
      );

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
        'Koreksi salah input terima surat jalan ' || v_doc_num || ' (+' || v_selisih_qty || ' ' || COALESCE(v_item.bahan_satuan, '') || ')'
          || CASE WHEN v_catatan IS NOT NULL THEN ' — ' || v_catatan ELSE '' END,
        auth.uid(),
        NOW()
      );

      v_jml_outlet := v_jml_outlet + 1;

    ELSE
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
