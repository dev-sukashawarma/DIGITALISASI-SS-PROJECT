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
const SAFE_PUBLIC_HOST_RE = /^[a-z0-9.-]+(?::\d{1,5})?$/i
const DEFAULT_PUBLIC_ORIGIN = 'https://admin.sukashawarma.com'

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

export function adalahLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase()
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]'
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
  const isLoopback = adalahLoopbackHost(host)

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

/**
 * Mencocokkan `requestedUri` dengan `registeredUris` secara konsisten:
 * 1. Exact match setelah normalisasi URL (menangani `http://127.0.0.1:54321` vs `http://127.0.0.1:54321/`).
 * 2. RFC 8252 §7.3 loopback dynamic port matching untuk native CLI (Claude Code / mcp-remote):
 *    protocol + loopback hostname + pathname + search harus persis sama, port boleh berubah.
 */
export function cocokRedirectUri(
  registeredUris: readonly string[],
  requestedUri: string,
): { ok: true; canonicalUri: string } | { ok: false } {
  let reqUrl: URL
  try {
    reqUrl = new URL(requestedUri)
  } catch {
    return { ok: false }
  }
  if (reqUrl.hash || reqUrl.username || reqUrl.password) return { ok: false }
  const reqNorm = reqUrl.toString()

  for (const reg of registeredUris) {
    let regUrl: URL
    try {
      regUrl = new URL(reg)
    } catch {
      continue
    }
    if (regUrl.toString() === reqNorm) {
      return { ok: true, canonicalUri: reqNorm }
    }
    // RFC 8252 §7.3: izinkan perubahan port ephemeral khusus loopback (localhost / 127.0.0.1 / [::1])
    if (
      regUrl.protocol === reqUrl.protocol &&
      regUrl.hostname.toLowerCase() === reqUrl.hostname.toLowerCase() &&
      adalahLoopbackHost(regUrl.hostname) &&
      regUrl.pathname === reqUrl.pathname &&
      regUrl.search === reqUrl.search
    ) {
      return { ok: true, canonicalUri: reqNorm }
    }
  }

  return { ok: false }
}

function adalahHostPublikDipercaya(hostWithPort: string): boolean {
  if (!SAFE_PUBLIC_HOST_RE.test(hostWithPort)) return false
  const hostname = hostWithPort.split(':')[0].toLowerCase()
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === 'sukashawarma.com' ||
    hostname.endsWith('.sukashawarma.com') ||
    hostname === 'sukashawarma.tech' ||
    hostname.endsWith('.sukashawarma.tech')
  )
}

/**
 * Menentukan public origin kanonik server secara aman (anti Host-header / X-Forwarded-Host poisoning).
 * - Prioritas 1: env `MCP_PUBLIC_ORIGIN`.
 * - Prioritas 2: hop TERAKHIR `x-forwarded-host` atau `host`, HANYA bila masuk allowlist domain Suka Shawarma / localhost.
 * - Fallback: `fallbackUrl` bila dipercaya, atau `https://admin.sukashawarma.com`.
 */
export function originPublik(
  headers: { get(name: string): string | null },
  fallbackUrl: string,
  envOrigin: string | undefined = process.env.MCP_PUBLIC_ORIGIN,
): string {
  const envClean = envOrigin?.trim().replace(/\/+$/, '')
  if (envClean) {
    try {
      return new URL(envClean).origin
    } catch {
      // Abaikan env rusak, lanjut ke validasi host
    }
  }

  const xfhRaw = headers.get('x-forwarded-host')
  const xfhLast = xfhRaw
    ? xfhRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .at(-1)
    : null
  const hostHeader = headers.get('host')?.trim() || null
  const kandidatHost = xfhLast && adalahHostPublikDipercaya(xfhLast) ? xfhLast : hostHeader && adalahHostPublikDipercaya(hostHeader) ? hostHeader : null

  if (kandidatHost) {
    const isLocal = kandidatHost.startsWith('localhost') || kandidatHost.startsWith('127.0.0.1')
    const xfpRaw = headers.get('x-forwarded-proto')
    const xfpLast = xfpRaw
      ? xfpRaw
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
          .at(-1)
      : null
    const proto = isLocal ? (xfpLast === 'https' ? 'https' : 'http') : 'https'
    return `${proto}://${kandidatHost}`
  }

  try {
    const u = new URL(fallbackUrl)
    if (adalahHostPublikDipercaya(u.host)) return u.origin
  } catch {
    // ignore
  }
  return DEFAULT_PUBLIC_ORIGIN
}

/** Validasi same-origin CSRF untuk POST interaktif (`/api/oauth/authorize`). */
export function verifikasiSameOrigin(
  headers: { get(name: string): string | null },
  expectedOrigin: string,
): boolean {
  const secFetchSite = headers.get('sec-fetch-site')?.trim().toLowerCase()
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return false
  }
  const reqOrigin = headers.get('origin')?.trim()
  if (reqOrigin) {
    return reqOrigin.replace(/\/+$/, '') === expectedOrigin.replace(/\/+$/, '')
  }
  const referer = headers.get('referer')?.trim()
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin.replace(/\/+$/, '')
    } catch {
      return false
    }
  }
  return false
}

function sanitasiParamHeader(v: string): string {
  return v.replace(/["\\\r\n]/g, '')
}

export function headerWwwAuthenticate(origin: string, error?: string, description?: string): string {
  const safeOrigin = sanitasiParamHeader(origin.replace(/\/+$/, ''))
  const parts = [
    'Bearer realm="suka-shawarma-mcp"',
    `resource_metadata="${safeOrigin}/.well-known/oauth-protected-resource/api/mcp"`,
  ]
  if (error) parts.push(`error="${sanitasiParamHeader(error)}"`)
  if (description) parts.push(`error_description="${sanitasiParamHeader(description)}"`)
  return parts.join(', ')
}

export function headerCors(
  reqOrigin?: string | null,
  options?: { staticWildcard?: boolean },
): Record<string, string> {
  if (options?.staticWildcard) {
    return {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
      'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
    }
  }
  return {
    'Access-Control-Allow-Origin': reqOrigin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
    Vary: 'Origin',
  }
}
