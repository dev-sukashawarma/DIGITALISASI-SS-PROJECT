-- ============================================================================
-- Migration: 20261204182000_force_cancel_order_auto_bom_waste.sql
-- Nama berkas semula bertimestamp 2030 (ditolak migration-timestamp-lint); diganti 2026-12-04.
-- Versi 2030 lamanya tetap tercatat di schema_migrations (isi identik, sudah diterapkan).
-- Utang replay: bila fungsi yang sama juga didefinisikan migration 2030 lain (terurut sesudah
-- berkas ini), replay dari nol akan memakai versi 2030 itu. Produksi aman.
--
-- Memperbarui RPC `force_cancel_order` (dipakai oleh Android SuperApp modul Manager)
-- agar mendukung pilihan "Sudah selesai dimasak -> Auto-BOM Waste" beserta foto
-- bukti opsional, dengan tetap backward-compatible terhadap pemanggil 3 argumen.
-- ============================================================================

DROP FUNCTION IF EXISTS public.force_cancel_order(uuid, uuid, text);
DROP FUNCTION IF EXISTS public.force_cancel_order(uuid, uuid, text, boolean, text);

CREATE OR REPLACE FUNCTION public.force_cancel_order(
  p_order_id uuid,
  p_outlet_id uuid,
  p_reason text,
  p_is_already_made boolean DEFAULT false,
  p_photo_url text DEFAULT NULL
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_staff        uuid := auth.uid();
  v_role         text;
  v_nama         text;
  v_order        public.orders%ROWTYPE;
  v_alasan       text := trim(COALESCE(p_reason, ''));
  v_is_made      boolean := COALESCE(p_is_already_made, false);
  v_made_tag     text := CASE WHEN COALESCE(p_is_already_made, false) THEN ' [Sudah Dimasak · Waste]' ELSE '' END;
  v_waste_result jsonb := NULL;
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
    RAISE EXCEPTION 'Peran % tidak berwenang membatalkan pesanan secara paksa.', v_role;
  END IF;

  IF v_alasan = '' THEN
    RAISE EXCEPTION 'Catatan pembatalan wajib diisi.';
  END IF;

  -- Area manager dan leader hanya berwenang atas outlet binaannya
  IF v_role IN ('area_manager', 'leader') THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.staff_outlets
       WHERE staff_id = v_staff
         AND outlet_id = p_outlet_id
    ) THEN
      RAISE EXCEPTION 'Outlet ini bukan tanggung jawab Anda.';
    END IF;
  END IF;

  SELECT * INTO v_order
    FROM public.orders
   WHERE id = p_order_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  IF v_order.outlet_id IS DISTINCT FROM p_outlet_id THEN
    RAISE EXCEPTION 'Pesanan bukan milik outlet ini.';
  END IF;

  IF v_order.status IS DISTINCT FROM 'completed' THEN
    RAISE EXCEPTION 'Hanya pesanan berstatus selesai yang bisa dibatalkan lewat menu ini.';
  END IF;

  UPDATE public.orders
     SET status = 'cancelled',
         cancellation_status = 'approved',
         cancellation_reason = 'Dibatalkan paksa oleh ' || v_nama || ' (' || v_role || ')' || v_made_tag || ': ' || v_alasan,
         voided_by = v_staff,
         void_reason = v_alasan,
         void_at = now()
   WHERE id = p_order_id;

  -- Trigger trg_process_bom_stok baru saja membalik pemakaian penjualan (+qty adjustment).
  -- Jika makanan sudah selesai dimasak, potong ulang sebagai waste APPROVED (-qty waste)
  -- sehingga saldo bersih tetap terpotong 1x dan kerugian masuk laporan Waste.
  IF v_is_made THEN
    v_waste_result := public.create_waste_from_order_bom(
      p_order_id,
      v_staff,
      v_staff,
      NULLIF(trim(COALESCE(p_photo_url, '')), ''),
      v_alasan,
      'force_cancel'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'order_id', p_order_id,
    'status', 'cancelled',
    'is_already_made', v_is_made,
    'waste_result', v_waste_result
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.force_cancel_order(uuid, uuid, text, boolean, text) TO authenticated;
