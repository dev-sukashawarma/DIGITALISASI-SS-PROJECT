-- Izinkan outlet berstatus Persiapan (`status = 'pending'`, `is_active = false`)
-- dipilih HR pada layar Akses Absen sebelum outlet Go-Live.
-- Outlet tutup (`status = 'inactive'`, atau `status IS NULL` dengan `is_active = false`)
-- tetap ditolak.

CREATE OR REPLACE FUNCTION public.atur_akses_absen(
  p_staff_ids    uuid[],
  p_outlet_ids   uuid[] DEFAULT '{}',
  p_semua_outlet boolean DEFAULT NULL,
  p_mode         text DEFAULT 'ganti'
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pemberi uuid := auth.uid();
  v_outlets uuid[] := coalesce(p_outlet_ids, '{}');
  v_target  uuid[];
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role' AND NOT public.boleh_atur_akses_absen() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya HR dan developer yang boleh mengatur akses absen'
      USING errcode = '42501';
  END IF;
  IF p_mode IS NULL OR p_mode NOT IN ('ganti', 'tambah') THEN
    RAISE EXCEPTION 'Mode tidak dikenal: %', p_mode USING errcode = '22023';
  END IF;
  IF coalesce(cardinality(p_staff_ids), 0) = 0 THEN
    RAISE EXCEPTION 'Pilih minimal satu crew' USING errcode = '22023';
  END IF;
  IF cardinality(p_staff_ids) > 500 OR cardinality(v_outlets) > 100 THEN
    RAISE EXCEPTION 'Terlalu banyak data dalam satu permintaan' USING errcode = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_outlets) u(id)
    LEFT JOIN outlets o ON o.id = u.id
    WHERE o.id IS NULL
       OR coalesce(o.status, CASE WHEN o.is_active IS FALSE THEN 'inactive' ELSE 'active' END) = 'inactive'
  ) THEN
    RAISE EXCEPTION 'Ada outlet yang tidak ditemukan atau sudah nonaktif' USING errcode = '22023';
  END IF;

  -- Kunci baris crew agar dua pengatur yang menyimpan crew sama tidak saling menimpa separuh.
  SELECT array_agg(s.id ORDER BY s.id) INTO v_target
    FROM (
      SELECT s.id FROM outlet_staff s
       WHERE s.id = ANY (p_staff_ids)
         AND s.status = 'active'
         AND s.role <> 'kiosk'
         AND NOT public.absen_peran_global(s.role)
       ORDER BY s.id
         FOR NO KEY UPDATE  -- tidak menghalangi FK check insert absen (FOR KEY SHARE)
    ) s;
  IF v_target IS NULL THEN
    RAISE EXCEPTION 'Tidak ada crew yang bisa diatur — peran pengawas sudah bebas absen di semua outlet'
      USING errcode = '22023';
  END IF;

  IF p_semua_outlet IS TRUE THEN
    INSERT INTO attendance_any_outlet_staff (staff_id, granted_by)
    SELECT unnest(v_target), v_pemberi
    ON CONFLICT (staff_id) DO NOTHING;
  ELSIF p_semua_outlet IS FALSE THEN
    DELETE FROM attendance_any_outlet_staff WHERE staff_id = ANY (v_target);
  END IF;

  IF p_mode = 'ganti' THEN
    DELETE FROM attendance_outlet_access a
     WHERE a.staff_id = ANY (v_target)
       AND NOT (a.outlet_id = ANY (v_outlets));
  END IF;

  IF cardinality(v_outlets) > 0 THEN
    INSERT INTO attendance_outlet_access (staff_id, outlet_id, granted_by)
    SELECT s.id, x.outlet_id, v_pemberi
      FROM outlet_staff s
      CROSS JOIN LATERAL (
        SELECT unnest(v_outlets) AS outlet_id
        UNION
        SELECT s.outlet_id WHERE s.outlet_id IS NOT NULL
      ) x
     WHERE s.id = ANY (v_target)
    ON CONFLICT (staff_id, outlet_id) DO NOTHING;
  END IF;

  RETURN cardinality(v_target);
END;
$$;
