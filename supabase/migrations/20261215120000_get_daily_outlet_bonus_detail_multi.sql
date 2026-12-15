-- Bonus pool harian untuk BANYAK outlet dalam satu panggilan.
--
-- Latar: ringkasanPayrollHr.ts (admin-dashboard, finance, manager, marcom) memanggil
-- get_daily_outlet_bonus_detail sekali per outlet (±21 RPC per hitungan, 6 paralel).
-- 14 Des 2026: 17.656 panggilan/24 jam, ikut memicu statement timeout di jam ramai.
--
-- Fungsi ini set-based: orders/attendance bulan itu dibaca SEKALI untuk semua outlet.
-- Hasil per outlet identik dengan get_daily_outlet_bonus_detail(p_month, p_year, <outlet>)
-- (diverifikasi baris-per-baris untuk Nov & Des 2026, semua outlet). Fungsi lama TIDAK diubah:
-- tetap dipakai halaman per-outlet (useDailyOutletBonusDetail) & sebagai cadangan di app.
--
-- Urutan hasil: mengikuti urutan p_outlet_ids (duplikat diabaikan), lalu tanggal.
-- Hak akses disamakan dengan fungsi lama: authenticated + service_role, tanpa anon.
-- Bila rumus pool berubah, ubah KEDUA fungsi bersamaan.

CREATE OR REPLACE FUNCTION public.get_daily_outlet_bonus_detail_multi(
  p_month integer,
  p_year integer,
  p_outlet_ids uuid[]
)
RETURNS TABLE(
  bonus_date date,
  day_name text,
  outlet_id uuid,
  outlet_name text,
  total_pcs bigint,
  pool_amount numeric,
  crew_count bigint,
  bonus_per_crew numeric,
  crew_list jsonb,
  status text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_start_ts TIMESTAMPTZ;
  v_end_ts   TIMESTAMPTZ;
  v_ids      UUID[];
BEGIN
  IF p_outlet_ids IS NULL OR cardinality(p_outlet_ids) = 0 THEN
    RETURN;
  END IF;

  v_start_ts := make_timestamptz(p_year, p_month, 1, 0, 0, 0, 'Asia/Jakarta');
  v_end_ts := v_start_ts + INTERVAL '1 month';
  v_ids := ARRAY(SELECT DISTINCT x FROM unnest(p_outlet_ids) x WHERE x IS NOT NULL);

  RETURN QUERY
  WITH
  Outs AS (
    SELECT u.oid AS out_id, MIN(u.ord) AS ord
    FROM unnest(p_outlet_ids) WITH ORDINALITY AS u(oid, ord)
    WHERE u.oid IS NOT NULL
    GROUP BY u.oid
  ),
  MonthDays AS (
    SELECT generate_series(
      (v_start_ts AT TIME ZONE 'Asia/Jakarta')::date,
      ((v_end_ts - INTERVAL '1 day') AT TIME ZONE 'Asia/Jakarta')::date,
      '1 day'::interval
    )::date AS b_date
  ),
  DailySales AS (
    SELECT
      ord.outlet_id AS out_id,
      (ord.created_at AT TIME ZONE 'Asia/Jakarta')::DATE AS sale_date,
      COALESCE(SUM(oi.quantity), 0)::BIGINT AS daily_pcs
    FROM public.orders ord
    JOIN public.order_items oi ON oi.order_id = ord.id
    WHERE ord.status = 'completed'
      AND ord.created_at >= v_start_ts
      AND ord.created_at < v_end_ts
      AND ord.outlet_id = ANY (v_ids)
    GROUP BY ord.outlet_id, (ord.created_at AT TIME ZONE 'Asia/Jakarta')::DATE
  ),
  RawAttendance AS (
    SELECT
      a.outlet_id AS out_id,
      a.outlet_staff_id AS staff_id,
      (a.ts_server AT TIME ZONE 'Asia/Jakarta')::DATE AS att_date
    FROM public.attendance a
    WHERE a.type IN ('in', 'masuk')
      AND a.ts_server >= v_start_ts
      AND a.ts_server < v_end_ts
      AND (a.status IS NULL OR a.status IN ('tepat', 'telat', 'hadir', 'masuk', 'telat_toleransi'))
      AND a.outlet_id = ANY (v_ids)

    UNION

    SELECT
      al.outlet_id AS out_id,
      al.staff_id,
      al.date AS att_date
    FROM public.attendance_logs al
    WHERE al.status = 'hadir'
      AND al.date >= (v_start_ts AT TIME ZONE 'Asia/Jakarta')::DATE
      AND al.date < (v_end_ts AT TIME ZONE 'Asia/Jakarta')::DATE
      AND al.outlet_id = ANY (v_ids)
  ),
  EligibleCrewAttendance AS (
    SELECT
      ra.out_id,
      ra.att_date,
      COALESCE(pg.id, os.id) AS staff_id,
      COALESCE(pg.name, os.name)::TEXT AS staff_name,
      COALESCE(pg.role, os.role)::TEXT AS staff_role,
      COALESCE(pg.sub_role, os.sub_role, 'crew_regular')::TEXT AS staff_sub_role
    FROM RawAttendance ra
    JOIN public.outlet_staff os ON os.id = ra.staff_id
    LEFT JOIN public.outlet_staff pg ON pg.id = os.akun_pengganti_id
    WHERE os.role IN ('crew', 'leader')
      AND os.is_bonus_eligible = true
      AND (os.onboarding_stage IS NULL OR os.onboarding_stage NOT IN ('training_7_days', 'failed'))
      AND NOT (os.sub_role = 'crew_trainee' AND COALESCE(os.onboarding_stage, 'training_7_days') = 'training_7_days')
      AND (os.account_category IS NULL OR os.account_category = 'employee')
      AND LOWER(os.name) NOT LIKE '%tes%'
      AND LOWER(os.name) NOT LIKE '%test%'
      AND LOWER(os.name) NOT LIKE '%developer%'
      AND LOWER(os.name) NOT LIKE '%devai%'
    GROUP BY ra.out_id, ra.att_date, 3, 4, 5, 6
  ),
  DailyCrewAgg AS (
    SELECT
      eca.out_id,
      eca.att_date,
      COUNT(DISTINCT eca.staff_id)::BIGINT AS crew_cnt,
      jsonb_agg(
        jsonb_build_object(
          'crew_id', eca.staff_id,
          'crew_name', eca.staff_name,
          'role', eca.staff_role,
          'sub_role', eca.staff_sub_role
        ) ORDER BY eca.staff_role DESC, eca.staff_name ASC
      ) AS crew_list
    FROM EligibleCrewAttendance eca
    GROUP BY eca.out_id, eca.att_date
  )
  SELECT
    md.b_date AS bonus_date,
    CASE EXTRACT(ISODOW FROM md.b_date)
      WHEN 1 THEN 'Senin'
      WHEN 2 THEN 'Selasa'
      WHEN 3 THEN 'Rabu'
      WHEN 4 THEN 'Kamis'
      WHEN 5 THEN 'Jumat'
      WHEN 6 THEN 'Sabtu'
      WHEN 7 THEN 'Minggu'
    END::TEXT AS day_name,
    o.out_id AS outlet_id,
    COALESCE(ot.name, 'Outlet')::TEXT AS outlet_name,
    COALESCE(ds.daily_pcs, 0)::BIGINT AS total_pcs,
    (COALESCE(ds.daily_pcs, 0) * 100.0)::NUMERIC AS pool_amount,
    COALESCE(dca.crew_cnt, 0)::BIGINT AS crew_count,
    CASE
      WHEN COALESCE(dca.crew_cnt, 0) > 0 THEN
        ROUND((COALESCE(ds.daily_pcs, 0) * 100.0) / dca.crew_cnt, 0)::NUMERIC
      ELSE 0::NUMERIC
    END AS bonus_per_crew,
    COALESCE(dca.crew_list, '[]'::jsonb) AS crew_list,
    CASE
      WHEN COALESCE(ds.daily_pcs, 0) > 0 AND COALESCE(dca.crew_cnt, 0) = 0 THEN 'unassigned_pool'
      WHEN COALESCE(ds.daily_pcs, 0) = 0 AND COALESCE(dca.crew_cnt, 0) = 0 THEN 'no_sales'
      ELSE 'normal'
    END::TEXT AS status
  FROM Outs o
  CROSS JOIN MonthDays md
  LEFT JOIN public.outlets ot ON ot.id = o.out_id
  LEFT JOIN DailySales ds ON ds.out_id = o.out_id AND ds.sale_date = md.b_date
  LEFT JOIN DailyCrewAgg dca ON dca.out_id = o.out_id AND dca.att_date = md.b_date
  ORDER BY o.ord ASC, md.b_date ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_daily_outlet_bonus_detail_multi(integer, integer, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_daily_outlet_bonus_detail_multi(integer, integer, uuid[]) TO authenticated, service_role;

COMMENT ON FUNCTION public.get_daily_outlet_bonus_detail_multi(integer, integer, uuid[]) IS
  'Versi banyak-outlet dari get_daily_outlet_bonus_detail (hasil per outlet identik). Dipakai ringkasanPayrollHr.ts. Ubah rumus di KEDUA fungsi.';
