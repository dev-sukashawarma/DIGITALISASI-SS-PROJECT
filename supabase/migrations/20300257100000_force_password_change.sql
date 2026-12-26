-- Migration: 20300257100000_force_password_change.sql
-- Kebijakan keamanan preventif: wajib ganti kata sandi untuk semua akun manusia.
-- Akun non-manusia (kiosk, system_bot) dikecualikan agar operasional outlet/bot tetap berjalan.

-- 1. Tambah kolom wajib ganti password & timestamp perubahan password terakhir
ALTER TABLE public.outlet_staff
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ NULL;

-- 2. Kecualikan akun non-manusia (kiosk self-order & system_bot)
UPDATE public.outlet_staff
SET must_change_password = false
WHERE role = 'kiosk'
   OR account_category IN ('kiosk', 'system_bot');

-- 3. Partial index untuk memudahkan audit akun yang belum memperbarui password
CREATE INDEX IF NOT EXISTS idx_outlet_staff_must_change_password
  ON public.outlet_staff(must_change_password)
  WHERE must_change_password = true;

-- 4. Cegah pengguna biasa mem-bypass kewajiban ganti password lewat update langsung ke outlet_staff.
-- Hanya service_role (dipakai endpoint /api/auth/change-password) atau admin/developer/owner/admin_hr
-- yang boleh mengubah kolom must_change_password dan password_changed_at.
CREATE OR REPLACE FUNCTION public.guard_outlet_staff_password_flags()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    NEW.must_change_password IS DISTINCT FROM OLD.must_change_password
    OR NEW.password_changed_at IS DISTINCT FROM OLD.password_changed_at
  ) THEN
    -- Izinkan service_role (backend server) atau migration/SQL Editor (tanpa JWT)
    IF COALESCE(
         NULLIF(current_setting('request.jwt.claim.role', true), ''),
         NULLIF(current_setting('request.jwt.claims', true), '')::jsonb->>'role'
       ) = 'service_role'
       OR (
         auth.uid() IS NULL
         AND COALESCE(
           NULLIF(current_setting('request.jwt.claim.role', true), ''),
           NULLIF(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
           ''
         ) = ''
       ) THEN
      RETURN NEW;
    END IF;

    -- Izinkan role manajemen akun tertinggi (mis. reset password oleh admin/HRD)
    IF EXISTS (
      SELECT 1 FROM public.outlet_staff s
      WHERE s.id = auth.uid()
        AND s.status = 'active'
        AND s.role IN ('admin', 'owner', 'admin_hr', 'developer')
    ) THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Tidak diizinkan mengubah status kata sandi secara langsung';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_outlet_staff_password_flags ON public.outlet_staff;
CREATE TRIGGER trg_guard_outlet_staff_password_flags
  BEFORE UPDATE ON public.outlet_staff
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_outlet_staff_password_flags();

NOTIFY pgrst, 'reload schema';
