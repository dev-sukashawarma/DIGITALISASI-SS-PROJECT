-- 20261221120000_retensi_system_health_log.sql
--
-- system_health_log diisi collector tiap 5 menit sejak Juni 2026 dan tak pernah
-- dibersihkan (±260 rb baris, 64 MB). View system_health_latest memakai
-- DISTINCT ON atas SELURUH tabel → 4,2 dtk/panggilan & ±870 MB baca disk total
-- (pg_stat_statements 18–21 Des) — pengusir cache saat RAM compute sempit.
--
-- Pembaca riwayat: system_health_latest (baris terbaru per target),
-- system_health_transitions (24 jam), trigger push (baris sebelumnya). Retensi
-- 14 hari tak mengubah hasil ketiganya.

SET lock_timeout = '15s';

-- Bersihkan sekali (tabel kecil; DELETE berindeks checked_at lewat idx target).
DELETE FROM public.system_health_log
WHERE checked_at < now() - interval '14 days';

-- Retensi harian 03:50 WIB.
SELECT cron.unschedule('system-health-log-retensi-14-hari')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'system-health-log-retensi-14-hari');

SELECT cron.schedule(
  'system-health-log-retensi-14-hari',
  '50 20 * * *',
  $$DELETE FROM public.system_health_log WHERE checked_at < now() - interval '14 days'$$
);
