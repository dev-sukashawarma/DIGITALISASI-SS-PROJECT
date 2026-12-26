-- Migration: 20300257110000_force_password_change_admin_system_bot.sql
-- Wajibkan ganti kata sandi untuk akun admin manusia (bookieman, admindev, superadmin)
-- yang tercatat dengan account_category = 'system_bot' agar tetap dikecualikan dari laporan HR,
-- tetapi tetap wajib memperbarui kata sandi melalui portal SSO.

UPDATE public.outlet_staff
SET must_change_password = true
WHERE role = 'admin'
  AND status = 'active'
  AND account_category = 'system_bot'
  AND username IN ('bookieman', 'admindev', 'superadmin');

NOTIFY pgrst, 'reload schema';
