-- RLS mutasi antar-outlet: hak akses dihitung SEKALI per query, bukan per baris.
--
-- Masalah (diukur 15 Des 2026, optimasi DB pasca-insiden 12 Des — item W4):
-- policy lama memanggil can_access_mutasi_outlet() 2× PER BARIS. Fungsi itu
-- SECURITY DEFINER + SET search_path (tak bisa di-inline) dan di dalamnya
-- menjalankan auth_outlet_id(), auth_is_supervisor() & EXISTS area manager.
-- Badge Mutasi (tabel 204 baris, 192 kB): 174 ms / 1.879 buffer saat DB sepi,
-- rata-rata 564 ms di log jam ramai, ±650 panggilan per 2 jam.
--
-- Arti hak akses TIDAK berubah (outlet_asal_id & outlet_tujuan_id NOT NULL,
-- jadi syarat "p_outlet_id IS NOT NULL" fungsi lama selalu benar):
--   boleh baca bila auth_is_supervisor()
--     ATAU outlet asal/tujuan = outlet_staff.outlet_id saya
--     ATAU outlet asal/tujuan ada di staff_outlets saya sebagai area_manager aktif.
-- Bentuk `(select …)` membuat Postgres menghitungnya sekali (InitPlan); cast
-- `::uuid[]` wajib, tanpa itu `= ANY ((select arr))` dibaca sebagai subquery.
--
-- can_access_mutasi_outlet() TIDAK diubah: masih dipakai RPC ajukan_mutasi,
-- kirim_mutasi, terima_mutasi.

CREATE OR REPLACE FUNCTION public.mutasi_outlet_ids_saya()
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(DISTINCT t.outlet_id) FILTER (WHERE t.outlet_id IS NOT NULL), '{}'::uuid[])
  FROM (
    -- sama dengan auth_outlet_id() (tanpa cek status, seperti aslinya)
    SELECT os.outlet_id FROM public.outlet_staff os WHERE os.id = auth.uid()
    UNION ALL
    -- cabang area manager di can_access_mutasi_outlet()
    SELECT so.outlet_id
    FROM public.outlet_staff os
    JOIN public.staff_outlets so ON so.staff_id = os.id
    WHERE os.id = auth.uid()
      AND os.role = 'area_manager'
      AND os.status = 'active'
  ) t;
$$;

COMMENT ON FUNCTION public.mutasi_outlet_ids_saya() IS
  'Outlet yang boleh dilihat pemanggil untuk mutasi antar-outlet (outlet sendiri + binaan area manager). Dipakai policy mutasi_read & mutasi_item_read lewat (select …) agar dihitung sekali per query.';

ALTER POLICY mutasi_read ON public.mutasi_antar_outlet
  USING (
    (SELECT public.auth_is_supervisor())
    OR outlet_asal_id = ANY ((SELECT public.mutasi_outlet_ids_saya())::uuid[])
    OR outlet_tujuan_id = ANY ((SELECT public.mutasi_outlet_ids_saya())::uuid[])
  );

ALTER POLICY mutasi_item_read ON public.mutasi_antar_outlet_item
  USING (
    EXISTS (
      SELECT 1
      FROM public.mutasi_antar_outlet m
      WHERE m.id = mutasi_antar_outlet_item.mutasi_id
        AND (
          (SELECT public.auth_is_supervisor())
          OR m.outlet_asal_id = ANY ((SELECT public.mutasi_outlet_ids_saya())::uuid[])
          OR m.outlet_tujuan_id = ANY ((SELECT public.mutasi_outlet_ids_saya())::uuid[])
        )
    )
  );
