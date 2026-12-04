import { createHash } from 'node:crypto'
import {
  buatKodeOtorisasi,
  cabutTokenOAuth,
  daftarKlienDcr,
  resetConnectorRuntimeState,
  segarkanToken,
  tukarKodeKeToken,
  verifikasiAksesMcp,
} from './server'

function buatMockSupabase() {
  const db: Record<string, any[]> = {
    outlet_staff: [
      { id: 'u-owner', name: 'Pak Owner', username: 'owner', role: 'owner', status: 'active', is_active: true },
      { id: 'u-admin', name: 'Bu Admin', username: 'admin', role: 'admin', status: 'active', is_active: true },
    ],
    mcp_oauth_client: [],
    mcp_oauth_code: [],
    mcp_oauth_session: [],
    mcp_oauth_log: [],
  }

  let seq = 1

  const from = (table: string) => {
    const filters: Array<(row: any) => boolean> = []
    let mode: 'select' | 'insert' | 'update' = 'select'
    let payload: any = null

    const run = () => {
      const rows = db[table] ?? []
      if (mode === 'insert') {
        const toInsert = Array.isArray(payload) ? payload : [payload]
        const inserted = toInsert.map((r) => ({ id: r.id ?? `id-${seq++}`, ...r }))
        rows.push(...inserted)
        return inserted
      }
      const matched = rows.filter((r) => filters.every((f) => f(r)))
      if (mode === 'update') {
        for (const r of matched) Object.assign(r, payload)
      }
      return matched
    }

    const q: any = {
      select() {
        return q
      },
      insert(v: any) {
        mode = 'insert'
        payload = v
        return q
      },
      update(v: any) {
        mode = 'update'
        payload = v
        return q
      },
      eq(col: string, val: any) {
        filters.push((r) => r[col] === val)
        return q
      },
      is(col: string, val: any) {
        filters.push((r) => (val === null ? r[col] == null : r[col] === val))
        return q
      },
      or(expr: string) {
        const parts = expr.split(',').map((p) => {
          const [col, op, val] = p.split('.')
          return { col, op, val }
        })
        filters.push((r) => parts.some((p) => p.op === 'eq' && r[p.col] === p.val))
        return q
      },
      async maybeSingle() {
        const res = run()
        return { data: res[0] ?? null, error: null }
      },
      async single() {
        const res = run()
        return { data: res[0] ?? null, error: null }
      },
      then(resolve: any) {
        const res = run()
        return Promise.resolve({ data: res, error: null }).then(resolve)
      },
    }
    return q
  }

  return { svc: { from }, db }
}

describe('mcpConnector server OAuth 2.1 lifecycle', () => {
  beforeEach(() => {
    resetConnectorRuntimeState()
  })

  it('DCR -> code -> token -> concurrent refresh grace window -> revoke dengan atribusi audit', async () => {
    const { svc } = buatMockSupabase()
    const t0 = new Date('2026-12-04T10:00:00Z')

    const reg = await daftarKlienDcr(
      svc,
      {
        client_name: 'Claude Web',
        redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
        token_endpoint_auth_method: 'client_secret_post',
      },
      '1.2.3.4',
    )
    expect(reg.ok).toBe(true)
    if (!reg.ok) return
    expect(reg.data.client_secret).toBeTruthy()
    expect(reg.data.client_secret_expires_at).toBe(0)

    // Unsupported auth method ditolak 400
    const badAuth = await daftarKlienDcr(
      svc,
      {
        client_name: 'Bad',
        redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
        token_endpoint_auth_method: 'private_key_jwt',
      },
      '1.2.3.4',
    )
    expect(badAuth.ok).toBe(false)

    const verifier = 'verifier-super-aman-panjang-minimal-43-karakter-012345'
    const challenge = createHash('sha256').update(verifier, 'ascii').digest('base64url')
    const { code } = await buatKodeOtorisasi(svc, {
      clientId: reg.data.client_id,
      userId: 'u-owner',
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      scope: ['penjualan', 'hr_rinci', 'marcom'],
      codeChallenge: challenge,
      resource: 'https://admin.sukashawarma.com/api/mcp',
      sekarang: t0,
    })

    // Mismatch RFC 8707 resource ditolak invalid_target
    const badRes = await tukarKodeKeToken(svc, {
      code,
      clientId: reg.data.client_id,
      clientSecret: reg.data.client_secret!,
      authMethod: 'client_secret_post',
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      codeVerifier: verifier,
      resource: 'https://other.example/api/mcp',
      ip: '1.2.3.4',
      userAgent: 'Claude/1.0',
      sekarang: new Date(t0.getTime() + 5_000),
    })
    expect(badRes.ok).toBe(false)
    if (!badRes.ok) expect(badRes.error).toBe('invalid_target')

    const tok = await tukarKodeKeToken(svc, {
      code,
      clientId: reg.data.client_id,
      clientSecret: reg.data.client_secret!,
      authMethod: 'client_secret_post',
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      codeVerifier: verifier,
      resource: 'https://admin.sukashawarma.com/api/mcp',
      ip: '1.2.3.4',
      userAgent: 'Claude/1.0',
      sekarang: new Date(t0.getTime() + 10_000),
    })
    expect(tok.ok).toBe(true)
    if (!tok.ok) return

    // Concurrent refresh dalam 30 detik grace window: KEDUANYA sukses dengan token baru yang sama!
    const [r1, r2] = await Promise.all([
      segarkanToken(svc, {
        refreshToken: tok.data.refresh_token,
        clientId: reg.data.client_id,
        clientSecret: reg.data.client_secret!,
        authMethod: 'client_secret_post',
        ip: '1.2.3.5',
        userAgent: 'Claude/1.0',
        sekarang: new Date(t0.getTime() + 3600_000),
      }),
      segarkanToken(svc, {
        refreshToken: tok.data.refresh_token,
        clientId: reg.data.client_id,
        clientSecret: reg.data.client_secret!,
        authMethod: 'client_secret_post',
        ip: '1.2.3.5',
        userAgent: 'Claude/1.0',
        sekarang: new Date(t0.getTime() + 3601_000),
      }),
    ])
    expect(r1.ok).toBe(true)
    expect(r2.ok).toBe(true)
    if (r1.ok && r2.ok) {
      expect(r1.data.access_token).toBe(r2.data.access_token)
      expect(r1.data.refresh_token).toBe(r2.data.refresh_token)
    }

    // Revoke mengembalikan atribusi audit lengkap
    if (!r1.ok) return
    const rev = await cabutTokenOAuth(svc, r1.data.refresh_token, { clientId: reg.data.client_id })
    expect(rev).toMatchObject({ revoked: true, userId: 'u-owner', clientName: 'Claude Web' })
  })

  it('auto-revoke sesi khusus hr_rinci jika role owner turun ke admin (anti zombie session)', async () => {
    const { svc, db } = buatMockSupabase()
    const t0 = new Date('2026-12-04T10:00:00Z')
    const reg = await daftarKlienDcr(
      svc,
      { client_name: 'ChatGPT', redirect_uris: ['https://chatgpt.com/connector_platform_oauth_redirect'] },
      null,
    )
    if (!reg.ok) throw new Error('register failed')

    const verifier = 'x'.repeat(50)
    const challenge = createHash('sha256').update(verifier, 'ascii').digest('base64url')
    const { code } = await buatKodeOtorisasi(svc, {
      clientId: reg.data.client_id,
      userId: 'u-owner',
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      scope: ['hr_rinci'],
      codeChallenge: challenge,
      sekarang: t0,
    })
    const tok = await tukarKodeKeToken(svc, {
      code,
      clientId: reg.data.client_id,
      clientSecret: null,
      authMethod: 'none',
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      codeVerifier: verifier,
      ip: null,
      userAgent: null,
      sekarang: t0,
    })
    if (!tok.ok) throw new Error('token failed')

    db.outlet_staff[0].role = 'admin'
    const akses = await verifikasiAksesMcp(svc, `Bearer ${tok.data.access_token}`, new Date(t0.getTime() + 5000))
    expect(akses.ok).toBe(false)
    expect(db.mcp_oauth_session[0].revoked).toBe(true)
  })
})
