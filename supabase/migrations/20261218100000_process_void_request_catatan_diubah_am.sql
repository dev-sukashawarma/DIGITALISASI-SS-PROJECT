-- process_void_request: catat "[Diubah AM: Belum dimasak|Sudah dimasak]" di
-- orders.cancellation_reason bila penyetuju (superapp) mengubah pilihan kasir.
-- Sebelumnya RPC ini diam: pesanan berlabel "Sudah Dimasak" disetujui sebagai
-- "Belum dimasak" tanpa jejak, sehingga tampak waste yang hilang.
-- Badan fungsi = pg_get_functiondef live 2026-12-18 + patch terarah di atas.
-- Pasangan: 20300254005300 dinetralkan (versi 2-argumen lama, tanpa waste).

CREATE OR REPLACE FUNCTION public.process_void_request(p_request_id uuid, p_approve boolean, p_override_already_made boolean DEFAULT NULL::boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_staff              uuid := auth.uid();
  v_role               text;
  v_nama               text;
  v_req                public.cancellation_requests%ROWTYPE;
  v_outlet             uuid;
  v_status_baru        text;
  v_alasan_lama        text;
  v_final_already_made boolean := false;
  v_waste_result       jsonb := NULL;
  v_catatan_ubah       text := '';
BEGIN
  IF v_staff IS NULL THEN
    RAISE EXCEPTION 'Tidak ada sesi aktif.';
  END IF;

  SELECT role, name INTO v_role, v_nama
    FROM public.outlet_staff
   WHERE id = v_staff AND COALESCE(is_active, true);

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Akun tidak ditemukan atau sudah non-aktif.';
  END IF;

  IF v_role NOT IN ('area_manager', 'regional_manager', 'developer', 'admin', 'leader') THEN
    RAISE EXCEPTION 'Peran % tidak berwenang memproses pembatalan pesanan.', v_role;
  END IF;

  SELECT * INTO v_req
    FROM public.cancellation_requests
   WHERE id = p_request_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengajuan tidak ditemukan.';
  END IF;

  IF v_req.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Pengajuan sudah diproses sebelumnya.';
  END IF;

  -- Penjaga swa-persetujuan, hanya untuk peran yang merangkap kasir.
  IF v_req.requested_by = v_staff AND v_role NOT IN ('area_manager', 'regional_manager', 'developer') THEN
    RAISE EXCEPTION 'Anda tidak bisa menyetujui pengajuan Anda sendiri.';
  END IF;

  IF v_role IN ('area_manager', 'leader') THEN
    SELECT o.outlet_id INTO v_outlet FROM public.orders o WHERE o.id = v_req.order_id;
    IF NOT EXISTS (
      SELECT 1 FROM public.staff_outlets
       WHERE staff_id = v_staff
         AND outlet_id = COALESCE(v_req.outlet_id, v_outlet)
    ) THEN
      RAISE EXCEPTION 'Outlet pesanan ini bukan binaan Anda.';
    END IF;
  END IF;

  v_status_baru := CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END;
  v_final_already_made := CASE
    WHEN p_approve THEN COALESCE(p_override_already_made, v_req.is_already_made, false)
    ELSE COALESCE(v_req.is_already_made, false)
  END;

  -- Penyetuju mengubah pilihan kasir (sudah/belum dimasak): tinggalkan jejak di alasan,
  -- sama dengan format apps/manager (processVoidOrder).
  IF p_approve AND v_final_already_made IS DISTINCT FROM COALESCE(v_req.is_already_made, false) THEN
    v_catatan_ubah := CASE WHEN v_final_already_made
                        THEN ' [Diubah AM: Sudah dimasak]'
                        ELSE ' [Diubah AM: Belum dimasak]'
                      END;
  END IF;

  UPDATE public.cancellation_requests
     SET status = v_status_baru,
         is_already_made = v_final_already_made,
         updated_at = now()
   WHERE id = v_req.id;

  SELECT cancellation_reason INTO v_alasan_lama
    FROM public.orders WHERE id = v_req.order_id;

  UPDATE public.orders
     SET cancellation_status = v_status_baru,
         status = CASE
                    WHEN p_approve THEN 'cancelled'
                    ELSE COALESCE(v_req.previous_order_status, 'pending')
                  END,
         cancellation_reason = CASE
           WHEN p_approve THEN
             CASE
               WHEN COALESCE(v_alasan_lama, '') <> ''
                 THEN v_alasan_lama || v_catatan_ubah || ' (Disetujui ' || v_nama || ')'
               ELSE 'Disetujui ' || v_nama || v_catatan_ubah
             END
           ELSE cancellation_reason
         END,
         void_at = CASE WHEN p_approve THEN coalesce(void_at, now()) ELSE void_at END,
         voided_by = CASE WHEN p_approve THEN coalesce(voided_by, v_staff) ELSE voided_by END
   WHERE id = v_req.order_id;

  -- Jika disetujui & makanan sudah selesai dimasak -> otomatis potong stok sebagai waste BOM
  IF p_approve AND v_final_already_made THEN
    v_waste_result := public.create_waste_from_order_bom(
      v_req.order_id,
      COALESCE(v_req.requested_by, v_staff),
      v_staff,
      v_req.waste_photo_url,
      v_req.reason,
      'order_cancel'
    );
  END IF;

  RETURN jsonb_build_object(
    'status', v_status_baru,
    'is_already_made', v_final_already_made,
    'waste_result', v_waste_result
  );
END;
$function$;
