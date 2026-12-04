-- Connector MCP (Claude/ChatGPT): izinkan scope 'mitra' dan 'app_retail'.
-- Kedua domain sudah ada di Hermes (lib/hermes/domain.ts) dan di spec bot CEO
-- (2026-10-08 §3), tetapi CHECK tabel connector belum memuatnya sehingga alat
-- domain itu tidak pernah terlihat oleh connector.
--
-- Utang replay: tabelnya dibuat oleh 20300256950000_mcp_oauth_connector.sql
-- (timestamp 2030, terurut SESUDAH berkas ini). Replay dari nol melewati blok
-- ini (tabel belum ada) lalu membuat ulang CHECK lama. Produksi aman karena
-- 20300256950000 sudah terstempel.

DO $$
DECLARE
  daftar text[] := ARRAY['penjualan','stok','absensi','finance','sistem','review','hr_rinci','marcom','mitra','app_retail'];
BEGIN
  IF to_regclass('public.mcp_oauth_code') IS NOT NULL THEN
    ALTER TABLE public.mcp_oauth_code DROP CONSTRAINT IF EXISTS mcp_oauth_code_scope_check;
    EXECUTE format(
      'ALTER TABLE public.mcp_oauth_code ADD CONSTRAINT mcp_oauth_code_scope_check CHECK (cardinality(scope) > 0 AND scope <@ %L::text[])',
      daftar);
  END IF;
  IF to_regclass('public.mcp_oauth_session') IS NOT NULL THEN
    ALTER TABLE public.mcp_oauth_session DROP CONSTRAINT IF EXISTS mcp_oauth_session_scope_check;
    EXECUTE format(
      'ALTER TABLE public.mcp_oauth_session ADD CONSTRAINT mcp_oauth_session_scope_check CHECK (cardinality(scope) > 0 AND scope <@ %L::text[])',
      daftar);
  END IF;
END $$;
