import {
  ACCESS_TOKEN_TTL_SECONDS,
  AUTH_CODE_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  buatAccessToken,
  buatAuthCode,
  buatClientId,
  buatClientSecret,
  buatRefreshToken,
  cocokKonstan,
  cocokRedirectUri,
  sha256Hex,
  uraiBearerToken,
  validasiRedirectUri,
  verifikasiPkceS256,
} from './crypto'
import {
  formatScopeString,
  peranDiizinkanConnector,
  saringScopeUntukRole,
  type AllowedConnectorRole,
  type McpScope,
} from './scope'

export interface StafConnector {
  id: string
  name: string
  username: string | null
  role: AllowedConnectorRole
}

export interface KlienOAuthRow {
  client_id: string
  client_secret_hash: string | null
  client_name: string
  redirect_uris: string[]
  grant_types: string[]
  response_types: string[]
  token_endpoint_auth_method: 'none' | 'client_secret_post' | 'client_secret_basic'
}

export interface KredensialKlienOAuth {
  clientId: string
  clientSecret: string | null
  method: 'none' | 'client_secret_post' | 'client_secret_basic' | 'ambiguous'
}

export type HasilVerifikasiAkses =
  | {
      ok: true
      sessionId: string
      userId: string
      userName: string
      role: AllowedConnectorRole
      clientId: string
      clientName: string
      scope: McpScope[]
    }
  | {
      ok: false
      status: 401 | 403
      error: 'invalid_token' | 'insufficient_scope'
      alasan: string
      sessionId: string | null
      userId: string | null
      clientName: string | null
    }

type HasilTokenSukses = {
  ok: true
  data: {
    access_token: string
    token_type: 'Bearer'
    expires_in: number
    refresh_token: string
    scope: string
  }
  sessionId: string
  userId: string
  clientName: string
}

type HasilToken = HasilTokenSukses | { ok: false; error: string; error_description: string }

// Grace window 30 detik + singleflight untuk concurrent refresh token rotation (multi-tab/parallel calls).
const REFRESH_GRACE_MS = 30_000
const refreshInFlight = new Map<string, Promise<HasilToken>>()
const refreshGraceCache = new Map<string, { at: number; clientId: string; result: HasilTokenSukses }>()

// Rate limiter DCR per IP: maks 20 pendaftaran per 15 menit (mencegah flooding tabel & audit log).
const DCR_WINDOW_MS = 15 * 60 * 1000
const DCR_MAX_PER_IP = 20
const dcrRateMap = new Map<string, { count: number; resetAt: number }>()

export function resetConnectorRuntimeState(): void {
  refreshInFlight.clear()
  refreshGraceCache.clear()
  dcrRateMap.clear()
}

function cekRateLimitDcr(ip: string | null, nowMs: number = Date.now()): boolean {
  const key = ip || 'unknown'
  const hit = dcrRateMap.get(key)
  if (!hit || nowMs >= hit.resetAt) {
    if (dcrRateMap.size > 500) {
      for (const [k, v] of dcrRateMap) {
        if (nowMs >= v.resetAt) dcrRateMap.delete(k)
      }
    }
    dcrRateMap.set(key, { count: 1, resetAt: nowMs + DCR_WINDOW_MS })
    return true
  }
  if (hit.count >= DCR_MAX_PER_IP) return false
  hit.count += 1
  return true
}

function normalisasiResourceUrl(raw: string | null | undefined): string | null {
  const t = raw?.trim()
  if (!t) return null
  try {
    const u = new URL(t)
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}`
  } catch {
    return null
  }
}

export function validasiResourceTarget(
  rawResource: string | null | undefined,
  expectedOrigin: string,
): { ok: true; resource: string | null } | { ok: false; alasan: string } {
  if (!rawResource || !rawResource.trim()) return { ok: true, resource: null }
  const norm = normalisasiResourceUrl(rawResource)
  const expected = normalisasiResourceUrl(`${expectedOrigin}/api/mcp`)
  if (!norm || !expected || norm !== expected) {
    return { ok: false, alasan: `Parameter resource harus mengarah ke ${expected}` }
  }
  return { ok: true, resource: norm }
}

/** Memastikan staf ada, aktif (`status = 'active'` & `is_active !== false`), dan ber-role owner/admin/developer. */
export async function ambilStafAktifConnector(svc: any, userId: string): Promise<StafConnector | null> {
  const { data, error } = await svc
    .from('outlet_staff')
    .select('id, name, username, role, status, is_active')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw new Error(`outlet_staff: ${error.message}`)
  if (!data) return null
  if (data.status !== 'active' || data.is_active === false) return null
  if (!peranDiizinkanConnector(data.role)) return null

  return {
    id: String(data.id),
    name: String(data.name || data.username || 'Staff'),
    username: data.username ? String(data.username) : null,
    role: data.role,
  }
}

export async function ambilKlienOAuth(svc: any, clientId: string): Promise<KlienOAuthRow | null> {
  if (!/^mc_[0-9a-f]{24}$/.test(clientId)) return null
  const { data, error } = await svc
    .from('mcp_oauth_client')
    .select('client_id, client_secret_hash, client_name, redirect_uris, grant_types, response_types, token_endpoint_auth_method')
    .eq('client_id', clientId)
    .maybeSingle()

  if (error) throw new Error(`mcp_oauth_client: ${error.message}`)
  return data ?? null
}

/** Dynamic Client Registration (RFC 7591) dengan validasi ketat redirect_uris & rate limit IP. */
export async function daftarKlienDcr(
  svc: any,
  body: Record<string, unknown>,
  ip: string | null,
  options?: { bypassRateLimit?: boolean },
): Promise<
  | {
      ok: true
      data: {
        client_id: string
        client_secret?: string
        client_secret_expires_at?: number
        client_name: string
        redirect_uris: string[]
        grant_types: string[]
        response_types: string[]
        token_endpoint_auth_method: 'none' | 'client_secret_post' | 'client_secret_basic'
        client_id_issued_at: number
      }
    }
  | { ok: false; status: number; error: string; error_description: string }
> {
  if (!options?.bypassRateLimit && !cekRateLimitDcr(ip)) {
    return {
      ok: false,
      status: 429,
      error: 'too_many_requests',
      error_description: 'Terlalu banyak pendaftaran klien dari IP ini, coba lagi beberapa menit lagi',
    }
  }

  const rawUris = body.redirect_uris
  if (!Array.isArray(rawUris) || rawUris.length === 0 || rawUris.length > 10) {
    return {
      ok: false,
      status: 400,
      error: 'invalid_redirect_uri',
      error_description: 'redirect_uris wajib array berisi 1-10 URL valid',
    }
  }

  const redirectUris: string[] = []
  for (const raw of rawUris) {
    if (typeof raw !== 'string') {
      return {
        ok: false,
        status: 400,
        error: 'invalid_redirect_uri',
        error_description: 'Setiap redirect_uri wajib berupa string URL',
      }
    }
    const v = validasiRedirectUri(raw)
    if (!v.ok) {
      return {
        ok: false,
        status: 400,
        error: 'invalid_redirect_uri',
        error_description: v.alasan,
      }
    }
    if (!redirectUris.includes(v.uri)) redirectUris.push(v.uri)
  }

  const rawName = typeof body.client_name === 'string' ? body.client_name.trim() : ''
  const clientName = (rawName || 'MCP Client').slice(0, 120)

  const rawAuthMethod = body.token_endpoint_auth_method
  let tokenEndpointAuthMethod: 'none' | 'client_secret_post' | 'client_secret_basic' = 'none'
  if (rawAuthMethod !== undefined) {
    if (
      rawAuthMethod !== 'none' &&
      rawAuthMethod !== 'client_secret_post' &&
      rawAuthMethod !== 'client_secret_basic'
    ) {
      return {
        ok: false,
        status: 400,
        error: 'invalid_client_metadata',
        error_description: `token_endpoint_auth_method '${String(rawAuthMethod)}' tidak didukung`,
      }
    }
    tokenEndpointAuthMethod = rawAuthMethod
  }

  const clientId = buatClientId()
  const clientSecret = tokenEndpointAuthMethod === 'none' ? undefined : buatClientSecret()
  const clientSecretHash = clientSecret ? sha256Hex(clientSecret) : null

  const grantTypes = ['authorization_code', 'refresh_token']
  const responseTypes = ['code']

  const { error } = await svc.from('mcp_oauth_client').insert({
    client_id: clientId,
    client_secret_hash: clientSecretHash,
    client_name: clientName,
    redirect_uris: redirectUris,
    grant_types: grantTypes,
    response_types: responseTypes,
    token_endpoint_auth_method: tokenEndpointAuthMethod,
    registered_ip: ip,
  })
  if (error) {
    throw new Error(`mcp_oauth_client insert: ${error.message}`)
  }

  return {
    ok: true,
    data: {
      client_id: clientId,
      ...(clientSecret ? { client_secret: clientSecret, client_secret_expires_at: 0 } : {}),
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: grantTypes,
      response_types: responseTypes,
      token_endpoint_auth_method: tokenEndpointAuthMethod,
      client_id_issued_at: Math.floor(Date.now() / 1000),
    },
  }
}

/** Membuat authorization code sekali pakai (PKCE S256, TTL 5 menit). */
export async function buatKodeOtorisasi(
  svc: any,
  params: {
    clientId: string
    userId: string
    redirectUri: string
    scope: McpScope[]
    codeChallenge: string
    resource?: string | null
    sekarang?: Date
  },
): Promise<{ code: string; expiresAt: Date }> {
  const now = params.sekarang ?? new Date()
  const expiresAt = new Date(now.getTime() + AUTH_CODE_TTL_SECONDS * 1000)
  const code = buatAuthCode()
  const codeHash = sha256Hex(code)

  const { error } = await svc.from('mcp_oauth_code').insert({
    code_hash: codeHash,
    client_id: params.clientId,
    user_id: params.userId,
    redirect_uri: params.redirectUri,
    scope: params.scope,
    code_challenge: params.codeChallenge,
    code_challenge_method: 'S256',
    resource: normalisasiResourceUrl(params.resource),
    expires_at: expiresAt.toISOString(),
  })
  if (error) throw new Error(`mcp_oauth_code insert: ${error.message}`)

  return { code, expiresAt }
}

export function verifikasiSecretKlien(
  klien: KlienOAuthRow,
  providedSecret: string | null,
  providedMethod?: 'none' | 'client_secret_post' | 'client_secret_basic' | 'ambiguous',
): boolean {
  if (providedMethod === 'ambiguous') return false
  if (klien.token_endpoint_auth_method === 'none') {
    return !providedSecret
  }
  if (providedMethod && providedMethod !== klien.token_endpoint_auth_method) {
    return false
  }
  if (!klien.client_secret_hash || !providedSecret) return false
  return cocokKonstan(sha256Hex(providedSecret), klien.client_secret_hash)
}

/** Menukar authorization_code + PKCE code_verifier menjadi access_token + refresh_token. */
export async function tukarKodeKeToken(
  svc: any,
  params: {
    code: string
    clientId: string
    clientSecret: string | null
    authMethod?: 'none' | 'client_secret_post' | 'client_secret_basic' | 'ambiguous'
    redirectUri: string
    codeVerifier: string
    resource?: string | null
    ip: string | null
    userAgent: string | null
    sekarang?: Date
  },
): Promise<HasilToken> {
  const now = params.sekarang ?? new Date()
  const klien = await ambilKlienOAuth(svc, params.clientId)
  if (!klien || !verifikasiSecretKlien(klien, params.clientSecret, params.authMethod)) {
    return { ok: false, error: 'invalid_client', error_description: 'Klien OAuth atau metode autentikasi tidak valid' }
  }

  const codeHash = sha256Hex(params.code)
  const { data: row, error } = await svc
    .from('mcp_oauth_code')
    .select('code_hash, client_id, user_id, redirect_uri, scope, code_challenge, resource, expires_at, used_at')
    .eq('code_hash', codeHash)
    .maybeSingle()

  if (error) throw new Error(`mcp_oauth_code select: ${error.message}`)
  if (!row) {
    return { ok: false, error: 'invalid_grant', error_description: 'Authorization code tidak valid' }
  }
  if (row.used_at) {
    return { ok: false, error: 'invalid_grant', error_description: 'Authorization code sudah pernah dipakai' }
  }
  if (new Date(row.expires_at).getTime() <= now.getTime()) {
    return { ok: false, error: 'invalid_grant', error_description: 'Authorization code kedaluwarsa' }
  }
  if (row.client_id !== params.clientId) {
    return { ok: false, error: 'invalid_grant', error_description: 'client_id tidak cocok dengan authorization code' }
  }
  const uriMatch = cocokRedirectUri([String(row.redirect_uri)], params.redirectUri)
  if (!uriMatch.ok) {
    return { ok: false, error: 'invalid_grant', error_description: 'redirect_uri tidak cocok dengan authorization code' }
  }
  if (row.resource && params.resource) {
    const reqRes = normalisasiResourceUrl(params.resource)
    if (reqRes !== row.resource) {
      return { ok: false, error: 'invalid_target', error_description: 'Parameter resource tidak cocok dengan otorisasi awal' }
    }
  }
  if (!verifikasiPkceS256(params.codeVerifier, String(row.code_challenge))) {
    return { ok: false, error: 'invalid_grant', error_description: 'Verifikasi PKCE (code_verifier) gagal' }
  }

  // Tandai terpakai secara atomik (mencegah replay race condition).
  const { data: claimed, error: errClaim } = await svc
    .from('mcp_oauth_code')
    .update({ used_at: now.toISOString() })
    .eq('code_hash', codeHash)
    .is('used_at', null)
    .select('code_hash')
    .maybeSingle()

  if (errClaim) throw new Error(`mcp_oauth_code claim: ${errClaim.message}`)
  if (!claimed) {
    return { ok: false, error: 'invalid_grant', error_description: 'Authorization code sudah terpakai' }
  }

  const staf = await ambilStafAktifConnector(svc, String(row.user_id))
  if (!staf) {
    return { ok: false, error: 'invalid_grant', error_description: 'Akun staf tidak aktif atau tidak berwenang' }
  }

  const scope = saringScopeUntukRole(row.scope ?? [], staf.role)
  if (scope.length === 0) {
    return { ok: false, error: 'invalid_scope', error_description: 'Tidak ada scope yang sah untuk akun ini' }
  }

  const accessToken = buatAccessToken()
  const refreshToken = buatRefreshToken()
  const accessExpiresAt = new Date(now.getTime() + ACCESS_TOKEN_TTL_SECONDS * 1000)
  const refreshExpiresAt = new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000)

  const { data: sesi, error: errSesi } = await svc
    .from('mcp_oauth_session')
    .insert({
      client_id: klien.client_id,
      client_name: klien.client_name,
      user_id: staf.id,
      scope,
      access_token_hash: sha256Hex(accessToken),
      access_expires_at: accessExpiresAt.toISOString(),
      refresh_token_hash: sha256Hex(refreshToken),
      refresh_expires_at: refreshExpiresAt.toISOString(),
      revoked: false,
      last_used_at: now.toISOString(),
      last_ip: params.ip,
      user_agent: params.userAgent ? params.userAgent.slice(0, 250) : null,
    })
    .select('id')
    .single()

  if (errSesi) throw new Error(`mcp_oauth_session insert: ${errSesi.message}`)

  return {
    ok: true,
    sessionId: String(sesi.id),
    userId: staf.id,
    clientName: klien.client_name,
    data: {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: refreshToken,
      scope: formatScopeString(scope),
    },
  }
}

/**
 * Memperpanjang sesi secara otomatis (Refresh Token Rotation + sliding 90 hari).
 * Mendukung singleflight + grace window 30 detik agar request refresh paralel
 * (multi-tab / Claude Web + Mobile) tidak mengalami race condition `invalid_grant`.
 */
export async function segarkanToken(
  svc: any,
  params: {
    refreshToken: string
    clientId: string
    clientSecret: string | null
    authMethod?: 'none' | 'client_secret_post' | 'client_secret_basic' | 'ambiguous'
    ip: string | null
    userAgent: string | null
    sekarang?: Date
  },
): Promise<HasilToken> {
  const now = params.sekarang ?? new Date()
  const nowMs = now.getTime()

  const klien = await ambilKlienOAuth(svc, params.clientId)
  if (!klien || !verifikasiSecretKlien(klien, params.clientSecret, params.authMethod)) {
    return { ok: false, error: 'invalid_client', error_description: 'Klien OAuth atau metode autentikasi tidak valid' }
  }

  const refreshHash = sha256Hex(params.refreshToken)

  // 1. Cek grace cache 30 detik untuk request paralel yang baru saja merotasi token ini
  const graceHit = refreshGraceCache.get(refreshHash)
  if (graceHit && graceHit.clientId === params.clientId && nowMs - graceHit.at < REFRESH_GRACE_MS) {
    return graceHit.result
  }

  // 2. Singleflight deduplication untuk request serentak pada millisecond yang sama
  const inFlight = refreshInFlight.get(refreshHash)
  if (inFlight) return inFlight

  const janji = (async (): Promise<HasilToken> => {
    const { data: sesi, error } = await svc
      .from('mcp_oauth_session')
      .select('id, client_id, client_name, user_id, scope, refresh_expires_at, revoked')
      .eq('refresh_token_hash', refreshHash)
      .maybeSingle()

    if (error) throw new Error(`mcp_oauth_session select: ${error.message}`)
    if (!sesi || sesi.client_id !== params.clientId) {
      return { ok: false, error: 'invalid_grant', error_description: 'Refresh token tidak valid' }
    }
    if (sesi.revoked) {
      return { ok: false, error: 'invalid_grant', error_description: 'Koneksi telah dicabut' }
    }
    if (new Date(sesi.refresh_expires_at).getTime() <= nowMs) {
      return { ok: false, error: 'invalid_grant', error_description: 'Refresh token kedaluwarsa, silakan login ulang' }
    }

    const staf = await ambilStafAktifConnector(svc, String(sesi.user_id))
    if (!staf) {
      await svc
        .from('mcp_oauth_session')
        .update({ revoked: true, revoked_at: now.toISOString() })
        .eq('id', sesi.id)
      return { ok: false, error: 'invalid_grant', error_description: 'Akun staf tidak aktif atau tidak berwenang' }
    }

    const scope = saringScopeUntukRole(sesi.scope ?? [], staf.role)
    if (scope.length === 0) {
      await svc
        .from('mcp_oauth_session')
        .update({ revoked: true, revoked_at: now.toISOString() })
        .eq('id', sesi.id)
      return { ok: false, error: 'invalid_scope', error_description: 'Tidak ada scope tersisa untuk role ini' }
    }

    const newAccess = buatAccessToken()
    const newRefresh = buatRefreshToken()
    const newAccessExp = new Date(nowMs + ACCESS_TOKEN_TTL_SECONDS * 1000)
    const newRefreshExp = new Date(nowMs + REFRESH_TOKEN_TTL_SECONDS * 1000)

    const { data: updated, error: errUpd } = await svc
      .from('mcp_oauth_session')
      .update({
        scope,
        access_token_hash: sha256Hex(newAccess),
        access_expires_at: newAccessExp.toISOString(),
        refresh_token_hash: sha256Hex(newRefresh),
        refresh_expires_at: newRefreshExp.toISOString(),
        last_used_at: now.toISOString(),
        last_ip: params.ip,
        ...(params.userAgent ? { user_agent: params.userAgent.slice(0, 250) } : {}),
      })
      .eq('id', sesi.id)
      .eq('refresh_token_hash', refreshHash)
      .eq('revoked', false)
      .select('id')
      .maybeSingle()

    if (errUpd) throw new Error(`mcp_oauth_session rotate: ${errUpd.message}`)
    if (!updated) {
      return { ok: false, error: 'invalid_grant', error_description: 'Refresh token sudah dirotasi' }
    }

    const hasil: HasilTokenSukses = {
      ok: true,
      sessionId: String(sesi.id),
      userId: staf.id,
      clientName: String(sesi.client_name),
      data: {
        access_token: newAccess,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: newRefresh,
        scope: formatScopeString(scope),
      },
    }

    if (refreshGraceCache.size > 200) {
      for (const [k, v] of refreshGraceCache) {
        if (nowMs - v.at >= REFRESH_GRACE_MS) refreshGraceCache.delete(k)
      }
    }
    refreshGraceCache.set(refreshHash, { at: nowMs, clientId: params.clientId, result: hasil })
    return hasil
  })()

  refreshInFlight.set(refreshHash, janji)
  try {
    return await janji
  } finally {
    if (refreshInFlight.get(refreshHash) === janji) {
      refreshInFlight.delete(refreshHash)
    }
  }
}

/** RFC 7009 token revocation (menerima access_token maupun refresh_token + atribusi audit). */
export async function cabutTokenOAuth(
  svc: any,
  rawToken: string,
  options?: { clientId?: string | null; now?: Date },
): Promise<{
  revoked: boolean
  sessionId: string | null
  userId: string | null
  clientName: string | null
}> {
  if (!rawToken) return { revoked: false, sessionId: null, userId: null, clientName: null }
  const now = options?.now ?? new Date()
  const hash = sha256Hex(rawToken)

  let q = svc
    .from('mcp_oauth_session')
    .update({ revoked: true, revoked_at: now.toISOString() })
    .or(`access_token_hash.eq.${hash},refresh_token_hash.eq.${hash}`)
    .eq('revoked', false)

  if (options?.clientId) {
    q = q.eq('client_id', options.clientId)
  }

  const { data, error } = await q.select('id, user_id, client_name')
  if (error) throw new Error(`mcp_oauth_session revoke: ${error.message}`)
  const row = Array.isArray(data) && data.length > 0 ? data[0] : null
  if (!row) return { revoked: false, sessionId: null, userId: null, clientName: null }

  // Bersihkan grace cache agar token yang baru dirotasi tidak bisa di-replay
  refreshGraceCache.delete(hash)
  return {
    revoked: true,
    sessionId: String(row.id),
    userId: row.user_id ? String(row.user_id) : null,
    clientName: row.client_name ? String(row.client_name) : null,
  }
}

/**
 * Verifikasi Bearer access token pada setiap request `/api/mcp`.
 * Memeriksa hash token, status revoked, kedaluwarsa, serta status aktif & role staf secara real-time.
 */
export async function verifikasiAksesMcp(
  svc: any,
  authHeader: string | null,
  sekarang: Date = new Date(),
): Promise<HasilVerifikasiAkses> {
  const token = uraiBearerToken(authHeader)
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: 'invalid_token',
      alasan: 'Header Authorization Bearer tidak ditemukan',
      sessionId: null,
      userId: null,
      clientName: null,
    }
  }

  const hash = sha256Hex(token)
  const { data: sesi, error } = await svc
    .from('mcp_oauth_session')
    .select('id, client_id, client_name, user_id, scope, access_expires_at, revoked')
    .eq('access_token_hash', hash)
    .maybeSingle()

  if (error) throw new Error(`mcp_oauth_session verify: ${error.message}`)
  if (!sesi) {
    return {
      ok: false,
      status: 401,
      error: 'invalid_token',
      alasan: 'Access token tidak dikenal',
      sessionId: null,
      userId: null,
      clientName: null,
    }
  }

  if (sesi.revoked) {
    return {
      ok: false,
      status: 401,
      error: 'invalid_token',
      alasan: 'Sesi koneksi telah dicabut',
      sessionId: String(sesi.id),
      userId: String(sesi.user_id),
      clientName: String(sesi.client_name),
    }
  }

  if (new Date(sesi.access_expires_at).getTime() <= sekarang.getTime()) {
    return {
      ok: false,
      status: 401,
      error: 'invalid_token',
      alasan: 'Access token kedaluwarsa',
      sessionId: String(sesi.id),
      userId: String(sesi.user_id),
      clientName: String(sesi.client_name),
    }
  }

  const staf = await ambilStafAktifConnector(svc, String(sesi.user_id))
  if (!staf) {
    await svc
      .from('mcp_oauth_session')
      .update({ revoked: true, revoked_at: sekarang.toISOString() })
      .eq('id', sesi.id)
    return {
      ok: false,
      status: 401,
      error: 'invalid_token',
      alasan: 'Akun staf tidak aktif atau role dicabut',
      sessionId: String(sesi.id),
      userId: String(sesi.user_id),
      clientName: String(sesi.client_name),
    }
  }

  const scope = saringScopeUntukRole(sesi.scope ?? [], staf.role)
  if (scope.length === 0) {
    await svc
      .from('mcp_oauth_session')
      .update({ revoked: true, revoked_at: sekarang.toISOString() })
      .eq('id', sesi.id)
    return {
      ok: false,
      status: 403,
      error: 'insufficient_scope',
      alasan: 'Tidak ada scope aktif untuk role staf ini',
      sessionId: String(sesi.id),
      userId: staf.id,
      clientName: String(sesi.client_name),
    }
  }

  return {
    ok: true,
    sessionId: String(sesi.id),
    userId: staf.id,
    userName: staf.name,
    role: staf.role,
    clientId: String(sesi.client_id),
    clientName: String(sesi.client_name),
    scope,
  }
}

/** Audit log tak boleh menggagalkan jawaban MCP/OAuth — exception jaringan pun ditahan. */
export async function catatLogConnector(
  svc: any,
  entry: {
    sessionId: string | null
    userId: string | null
    clientName: string | null
    method: string | null
    alat: string | null
    status: 'ok' | 'galat' | 'ditolak'
    alasan?: string | null
    ip: string | null
    durasiMs: number
  },
): Promise<void> {
  try {
    const { error } = await svc.from('mcp_oauth_log').insert({
      session_id: entry.sessionId,
      user_id: entry.userId,
      client_name: entry.clientName,
      method: entry.method,
      alat: entry.alat,
      status: entry.status,
      alasan: entry.alasan ? String(entry.alasan).slice(0, 500) : null,
      ip: entry.ip,
      durasi_ms: Math.round(entry.durasiMs),
    })
    if (error) console.error('[mcp-connector] gagal mencatat log:', error.message)
  } catch (e) {
    console.error('[mcp-connector] exception mencatat log:', e instanceof Error ? e.message : String(e))
  }
}
