-- Izin gaji per orang (keputusan owner 2026-12-11): role admin_hr hanya boleh
-- membaca/menulis data gaji bila outlet_staff.boleh_lihat_gaji = true (Indra: ya, Gian: tidak).
-- Pintu tunggal: can_read_payroll() / can_write_payroll() — dipakai RLS payroll_records,
-- cash_advances, cash_advance_payments, dan (mulai sekarang) staff_financials.
-- + jejak perubahan kolom penting outlet_staff (Gian sempat terpindah lokasi tanpa jejak).

-- 1. Kolom izin --------------------------------------------------------------
ALTER TABLE public.outlet_staff ADD COLUMN IF NOT EXISTS boleh_lihat_gaji boolean NOT NULL DEFAULT false;

DO $$
DECLARE v_n int;
BEGIN
  UPDATE public.outlet_staff SET boleh_lihat_gaji = true WHERE name = 'Indra Irawan' AND role = 'admin_hr';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n <> 1 THEN RAISE EXCEPTION 'Indra Irawan (admin_hr) ditemukan % baris', v_n; END IF;
END $$;

-- 2. Pintu tunggal izin gaji (patch dari definisi live 2026-12-11) -------------
CREATE OR REPLACE FUNCTION public.can_read_payroll()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.outlet_staff
    WHERE id = auth.uid()
      AND (
        role IN ('admin', 'owner', 'developer', 'admin_finance', 'finance')
        OR (role = 'admin_hr' AND boleh_lihat_gaji)
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.can_write_payroll()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.outlet_staff
    WHERE id = auth.uid()
      AND status = 'active'
      AND COALESCE(is_active, true)
      AND (
        role IN ('admin', 'owner', 'developer')
        OR (role = 'admin_hr' AND boleh_lihat_gaji)
      )
  );
$function$;

-- 3. staff_financials ikut pintu yang sama ----------------------------------
ALTER POLICY "Allow privileged roles full access to financials" ON public.staff_financials
  USING ((SELECT public.can_write_payroll()))
  WITH CHECK ((SELECT public.can_write_payroll()));

DROP POLICY IF EXISTS staff_financials_read_gaji ON public.staff_financials;
CREATE POLICY staff_financials_read_gaji ON public.staff_financials FOR SELECT TO authenticated
  USING ((SELECT public.can_read_payroll()));

REVOKE ALL ON public.staff_financials FROM anon;

-- 4. Penjaga kolom PT & izin gaji di outlet_staff ----------------------------
-- Policy UPDATE outlet_staff (supervisor/AM, is_admin) tidak tahu kolom; trigger ini yang
-- memastikan hanya pemegang izin gaji yang bisa mengganti PT atau memberi izin.
-- Service role (auth.uid() NULL) lolos: aksi server HR menjaga sendiri (requireIzinGaji).
CREATE OR REPLACE FUNCTION public.outlet_staff_jaga_kolom_gaji()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND (NEW.entitas_id IS DISTINCT FROM OLD.entitas_id
          OR NEW.boleh_lihat_gaji IS DISTINCT FROM OLD.boleh_lihat_gaji)
     AND NOT public.can_write_payroll() THEN
    RAISE EXCEPTION 'Hanya pemegang izin gaji yang boleh mengubah PT atau izin gaji karyawan.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_outlet_staff_00_jaga_kolom_gaji ON public.outlet_staff;
CREATE TRIGGER trg_outlet_staff_00_jaga_kolom_gaji BEFORE UPDATE ON public.outlet_staff
  FOR EACH ROW EXECUTE FUNCTION public.outlet_staff_jaga_kolom_gaji();

-- 5. Jejak perubahan --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.outlet_staff_riwayat (
  id          bigserial PRIMARY KEY,
  staff_id    uuid NOT NULL REFERENCES public.outlet_staff(id) ON DELETE CASCADE,
  kolom       text NOT NULL,
  nilai_lama  text,
  nilai_baru  text,
  diubah_oleh uuid,
  diubah_pada timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_outlet_staff_riwayat_staff ON public.outlet_staff_riwayat (staff_id, diubah_pada DESC);

ALTER TABLE public.outlet_staff_riwayat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.outlet_staff_riwayat FROM anon, authenticated;
GRANT SELECT ON public.outlet_staff_riwayat TO authenticated;
DROP POLICY IF EXISTS outlet_staff_riwayat_read ON public.outlet_staff_riwayat;
CREATE POLICY outlet_staff_riwayat_read ON public.outlet_staff_riwayat FOR SELECT TO authenticated
  USING ((SELECT public.is_hr_pusat()) OR (SELECT public.can_read_payroll()));

CREATE OR REPLACE FUNCTION public.outlet_staff_catat_riwayat()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.outlet_staff_riwayat (staff_id, kolom, nilai_lama, nilai_baru, diubah_oleh)
  SELECT NEW.id, c.kolom, c.lama, c.baru, auth.uid()
  FROM (VALUES
    ('entitas_id',       OLD.entitas_id::text,       NEW.entitas_id::text),
    ('outlet_id',        OLD.outlet_id::text,        NEW.outlet_id::text),
    ('role',             OLD.role::text,             NEW.role::text),
    ('boleh_lihat_gaji', OLD.boleh_lihat_gaji::text, NEW.boleh_lihat_gaji::text)
  ) AS c(kolom, lama, baru)
  WHERE c.lama IS DISTINCT FROM c.baru;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_outlet_staff_catat_riwayat ON public.outlet_staff;
CREATE TRIGGER trg_outlet_staff_catat_riwayat AFTER UPDATE ON public.outlet_staff
  FOR EACH ROW EXECUTE FUNCTION public.outlet_staff_catat_riwayat();
