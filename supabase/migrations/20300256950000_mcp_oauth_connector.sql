-- MCP Connector OAuth 2.1 (ChatGPT, Claude.ai, Claude Desktop, Claude Code) + Audit Log.
-- Hanya service role (route /api/mcp, /api/oauth/*, /oauth/authorize, & server action admin)
-- yang menyentuh tabel ini. Seluruh token & authorization code disimpan sebagai hash SHA-256.

CREATE TABLE IF NOT EXISTS public.mcp_oauth_client (
  client_id text PRIMARY KEY CHECK (client_id ~ '^mc_[0-9a-f]{24}$'),
  client_secret_hash text CHECK (client_secret_hash IS NULL OR client_secret_hash ~ '^[0-9a-f]{64}$'),
  client_name text NOT NULL CHECK (char_length(btrim(client_name)) BETWEEN 1 AND 120),
  redirect_uris text[] NOT NULL CHECK (cardinality(redirect_uris) > 0),
  grant_types text[] NOT NULL DEFAULT ARRAY['authorization_code', 'refresh_token']::text[],
  response_types text[] NOT NULL DEFAULT ARRAY['code']::text[],
  token_endpoint_auth_method text NOT NULL DEFAULT 'none'
    CHECK (token_endpoint_auth_method IN ('none', 'client_secret_post', 'client_secret_basic')),
  registered_ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.mcp_oauth_client IS
  'Klien OAuth 2.1 terdaftar via Dynamic Client Registration (RFC 7591) untuk MCP Connector.';

CREATE TABLE IF NOT EXISTS public.mcp_oauth_code (
  code_hash text PRIMARY KEY CHECK (code_hash ~ '^[0-9a-f]{64}$'),
  client_id text NOT NULL REFERENCES public.mcp_oauth_client(client_id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.outlet_staff(id) ON DELETE CASCADE,
  redirect_uri text NOT NULL,
  scope text[] NOT NULL CHECK (
    cardinality(scope) > 0
    AND scope <@ ARRAY['penjualan', 'stok', 'absensi', 'finance', 'sistem', 'review', 'hr_rinci', 'marcom']::text[]
  ),
  code_challenge text NOT NULL CHECK (char_length(code_challenge) BETWEEN 43 AND 128),
  code_challenge_method text NOT NULL DEFAULT 'S256' CHECK (code_challenge_method = 'S256'),
  resource text,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.mcp_oauth_code IS
  'Authorization code OAuth 2.1 sekali pakai (PKCE S256, TTL 5 menit). Hanya hash SHA-256 yang disimpan.';

CREATE INDEX IF NOT EXISTS mcp_oauth_code_expires_idx ON public.mcp_oauth_code (expires_at);

CREATE TABLE IF NOT EXISTS public.mcp_oauth_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id text NOT NULL REFERENCES public.mcp_oauth_client(client_id) ON DELETE CASCADE,
  client_name text NOT NULL,
  user_id uuid NOT NULL REFERENCES public.outlet_staff(id) ON DELETE CASCADE,
  scope text[] NOT NULL CHECK (
    cardinality(scope) > 0
    AND scope <@ ARRAY['penjualan', 'stok', 'absensi', 'finance', 'sistem', 'review', 'hr_rinci', 'marcom']::text[]
  ),
  access_token_hash text NOT NULL UNIQUE CHECK (access_token_hash ~ '^[0-9a-f]{64}$'),
  access_expires_at timestamptz NOT NULL,
  refresh_token_hash text NOT NULL UNIQUE CHECK (refresh_token_hash ~ '^[0-9a-f]{64}$'),
  refresh_expires_at timestamptz NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES public.outlet_staff(id) ON DELETE SET NULL,
  last_used_at timestamptz,
  last_ip text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT mcp_oauth_session_revoked_konsisten CHECK (NOT revoked OR revoked_at IS NOT NULL)
);

COMMENT ON TABLE public.mcp_oauth_session IS
  'Sesi koneksi aktif MCP Connector (ChatGPT/Claude). Access token 1 jam + refresh token sliding 90 hari, keduanya disimpan sebagai SHA-256.';

CREATE INDEX IF NOT EXISTS mcp_oauth_session_user_idx ON public.mcp_oauth_session (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS mcp_oauth_session_active_idx ON public.mcp_oauth_session (revoked, last_used_at DESC);

CREATE TABLE IF NOT EXISTS public.mcp_oauth_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id uuid REFERENCES public.mcp_oauth_session(id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.outlet_staff(id) ON DELETE SET NULL,
  client_name text,
  method text,
  alat text,
  status text NOT NULL CHECK (status IN ('ok', 'galat', 'ditolak')),
  alasan text,
  ip text,
  durasi_ms integer,
  at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.mcp_oauth_log IS
  'Audit log pemanggilan MCP Connector & event OAuth. Tanpa isi jawaban/payload sensitif.';

CREATE INDEX IF NOT EXISTS mcp_oauth_log_at_idx ON public.mcp_oauth_log (at DESC);
CREATE INDEX IF NOT EXISTS mcp_oauth_log_session_idx ON public.mcp_oauth_log (session_id, at DESC);
CREATE INDEX IF NOT EXISTS mcp_oauth_log_user_idx ON public.mcp_oauth_log (user_id, at DESC);

ALTER TABLE public.mcp_oauth_client ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mcp_oauth_code ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mcp_oauth_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mcp_oauth_log ENABLE ROW LEVEL SECURITY;

-- Cabut default privileges Supabase dari anon & authenticated (service-role only).
REVOKE ALL ON TABLE public.mcp_oauth_client FROM anon, authenticated;
REVOKE ALL ON TABLE public.mcp_oauth_code FROM anon, authenticated;
REVOKE ALL ON TABLE public.mcp_oauth_session FROM anon, authenticated;
REVOKE ALL ON TABLE public.mcp_oauth_log FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.mcp_oauth_log_id_seq FROM anon, authenticated;
