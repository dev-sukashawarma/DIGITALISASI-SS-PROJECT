import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 // 1 jam
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 90 // 90 hari (sliding rotation)
export const AUTH_CODE_TTL_SECONDS = 60 * 5 // 5 menit

const OFFICIAL_HTTPS_HOSTS = new Set([
  'chatgpt.com',
  'chat.openai.com',
  'platform.openai.com',
  'claude.ai',
  'claude.com',
])

const PKCE_VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/

export function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex')
}

export function cocokKonstan(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8')
  const bb = Buffer.from(b, 'utf8')
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

export function buatClientId(): string {
  return `mc_${randomBytes(12).toString('hex')}`
}

export function buatClientSecret(): string {
  return `mcs_${randomBytes(24).toString('hex')}`
}

export function buatAuthCode(): string {
  return `mc_code_${randomBytes(24).toString('hex')}`
}

export function buatAccessToken(): string {
  return `ss_mcp_at_${randomBytes(32).toString('hex')}`
}

export function buatRefreshToken(): string {
  return `ss_mcp_rt_${randomBytes(32).toString('hex')}`
}

/** Verifikasi PKCE S256 (RFC 7636) secara timing-safe. */
export function verifikasiPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (!PKCE_VERIFIER_RE.test(codeVerifier) || !codeChallenge) return false
  const digest = createHash('sha256').update(codeVerifier, 'ascii').digest('base64url')
  return cocokKonstan(digest, codeChallenge)
}

/** Parsing Bearer token mentah dari header Authorization. */
export function uraiBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null
  const m = /^Bearer\s+(\S+)$/i.exec(authHeader.trim())
  return m ? m[1] : null
}

/** Parsing HTTP Basic Auth (client_secret_basic) dari header Authorization. */
export function uraiBasicAuth(authHeader: string | null): { clientId: string; clientSecret: string } | null {
  if (!authHeader) return null
  const m = /^Basic\s+(\S+)$/i.exec(authHeader.trim())
  if (!m) return null
  try {
    const decoded = Buffer.from(m[1], 'base64').toString('utf8')
    const idx = decoded.indexOf(':')
    if (idx <= 0) return null
    return {
      clientId: decodeURIComponent(decoded.slice(0, idx)),
      clientSecret: decodeURIComponent(decoded.slice(idx + 1)),
    }
  } catch {
    return null
  }
}

export function extraAllowedHostsDariEnv(envVal: string | undefined = process.env.MCP_ALLOWED_REDIRECT_HOSTS): string[] {
  if (!envVal) return []
  return envVal
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean)
}

/**
 * Validasi ketat redirect_uri untuk Dynamic Client Registration (RFC 7591).
 * Hanya mengizinkan callback resmi ChatGPT, Claude, loopback lokal (Claude Code/Desktop),
 * serta hostname tambahan dari env `MCP_ALLOWED_REDIRECT_HOSTS`.
 */
export function validasiRedirectUri(
  rawUri: string,
  extraAllowedHosts: readonly string[] = extraAllowedHostsDariEnv(),
): { ok: true; uri: string; host: string } | { ok: false; alasan: string } {
  let u: URL
  try {
    u = new URL(rawUri)
  } catch {
    return { ok: false, alasan: `Format redirect_uri tidak valid: ${rawUri}` }
  }
  if (u.hash) return { ok: false, alasan: 'redirect_uri tidak boleh mengandung fragment (#)' }
  if (u.username || u.password) return { ok: false, alasan: 'redirect_uri tidak boleh mengandung kredensial' }

  const host = u.hostname.toLowerCase()
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]'

  if (u.protocol === 'http:') {
    if (!isLoopback) {
      return { ok: false, alasan: `redirect_uri non-lokal wajib HTTPS: ${host}` }
    }
    return { ok: true, uri: u.toString(), host }
  }

  if (u.protocol !== 'https:') {
    return { ok: false, alasan: `Skema redirect_uri tidak didukung: ${u.protocol}` }
  }

  if (isLoopback) {
    return { ok: true, uri: u.toString(), host }
  }

  const allowedExtras = new Set(extraAllowedHosts.map((h) => h.toLowerCase()))
  const isOfficial =
    OFFICIAL_HTTPS_HOSTS.has(host) ||
    host.endsWith('.claude.ai') ||
    host.endsWith('.claude.com') ||
    host.endsWith('.chatgpt.com') ||
    host.endsWith('.openai.com') ||
    allowedExtras.has(host)

  if (!isOfficial) {
    return {
      ok: false,
      alasan: `Host redirect_uri '${host}' tidak ada di allowlist resmi ChatGPT/Claude`,
    }
  }

  return { ok: true, uri: u.toString(), host }
}

/** Menentukan public origin kanonik server (untuk metadata OAuth & WWW-Authenticate). */
export function originPublik(
  headers: { get(name: string): string | null },
  fallbackUrl: string,
  envOrigin: string | undefined = process.env.MCP_PUBLIC_ORIGIN,
): string {
  const envClean = envOrigin?.trim().replace(/\/+$/, '')
  if (envClean) return envClean

  const fwdHost = headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const host = fwdHost || headers.get('host')?.trim()
  if (host) {
    const fwdProto = headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1')
    const proto = fwdProto || (isLocal ? 'http' : 'https')
    return `${proto}://${host}`
  }

  return new URL(fallbackUrl).origin
}

export function headerWwwAuthenticate(origin: string, error?: string, description?: string): string {
  const parts = [
    'Bearer realm="suka-shawarma-mcp"',
    `resource_metadata="${origin}/.well-known/oauth-protected-resource/api/mcp"`,
  ]
  if (error) parts.push(`error="${error.replace(/"/g, '')}"`)
  if (description) parts.push(`error_description="${description.replace(/"/g, '')}"`)
  return parts.join(', ')
}

export function headerCors(reqOrigin?: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': reqOrigin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
    Vary: 'Origin',
  }
}
