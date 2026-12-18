-- Migration: 20300254005300_fix_process_void_request_timestamp.sql
-- DINETRALKAN 2026-12-18 (ranjau timestamp 2030).
--
-- Isi aslinya membuat public.process_void_request(uuid, boolean) — versi 2-argumen
-- lama yang mengisi void_at/voided_by tetapi TANPA logika waste BOM. Di DB produksi
-- versi ini sudah tidak ada: 20261204180000 men-DROP overload 2-argumen dan membuat
-- versi 3-argumen (p_override_already_made DEFAULT NULL) yang juga mengisi
-- void_at/voided_by. Saat replay dari nol, berkas 2030 jalan PALING AKHIR dan akan
-- menambah overload 2-argumen di samping versi 3-argumen, sehingga panggilan
-- process_void_request(p_request_id, p_approve) menjadi ambigu dan waste hilang.
--
-- Definisi yang berlaku: 20261218100000_process_void_request_catatan_diubah_am.sql.
-- Versi ini sudah tercatat applied di schema_migrations; mengosongkannya tidak
-- mengubah DB produksi, hanya membuat replay benar.

SELECT 1;
