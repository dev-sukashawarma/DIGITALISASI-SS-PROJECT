import { createHash } from 'node:crypto'
import {
  buatKodeOtorisasi,
  cabutTokenOAuth,
  daftarKlienDcr,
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
  it('melakukan DCR -> authorize code -> tukar token PKCE -> verifikasi akses -> refresh sliding -> revoke', async () => {
    const { svc, db } = buatMockSupabase()
    const t0 = new Date('2026-12-04T10:00:00Z')

    // 1. Dynamic Client Registration
    const reg = await daftarKlienDcr(
      svc,
      {
        client_name: 'Claude Web',
        redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
        token_endpoint_auth_method: 'none',
      },
      '1.2.3.4',
    )
    expect(reg.ok).toBe(true)
    if (!reg.ok) return

    // 2. Authorization Code (PKCE S256)
    const verifier = 'verifier-super-aman-panjang-minimal-43-karakter-012345'
    const challenge = createHash('sha256').update(verifier, 'ascii').digest('base64url')
    const { code } = await buatKodeOtorisasi(svc, {
      clientId: reg.data.client_id,
      userId: 'u-owner',
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      scope: ['penjualan', 'hr_rinci', 'marcom'],
      codeChallenge: challenge,
      sekarang: t0,
    })

    // 3. Exchange Code -> Token
    const tok = await tukarKodeKeToken(svc, {
      code,
      clientId: reg.data.client_id,
      clientSecret: null,
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      codeVerifier: verifier,
      ip: '1.2.3.4',
      userAgent: 'Claude/1.0',
      sekarang: new Date(t0.getTime() + 10_000),
    })
    expect(tok.ok).toBe(true)
    if (!tok.ok) return
    expect(tok.data.scope).toBe('penjualan hr_rinci marcom')

    // Replay authorization code yang sama WAJIB ditolak
    const replay = await tukarKodeKeToken(svc, {
      code,
      clientId: reg.data.client_id,
      clientSecret: null,
      redirectUri: 'https://claude.ai/api/mcp/auth_callback',
      codeVerifier: verifier,
      ip: '1.2.3.4',
      userAgent: 'Claude/1.0',
      sekarang: new Date(t0.getTime() + 20_000),
    })
    expect(replay.ok).toBe(false)

    // 4. Verifikasi Bearer access token di /api/mcp
    const akses = await verifikasiAksesMcp(svc, `Bearer ${tok.data.access_token}`, new Date(t0.getTime() + 30_000))
    expect(akses.ok).toBe(true)
    if (akses.ok) {
      expect(akses.scope).toEqual(['penjualan', 'hr_rinci', 'marcom'])
      expect(akses.role).toBe('owner')
    }

    // Jika role diturunkan ke admin secara real-time, hr_rinci langsung dicabut otomatis!
    db.outlet_staff[0].role = 'admin'
    const aksesDowngraded = await verifikasiAksesMcp(
      svc,
      `Bearer ${tok.data.access_token}`,
      new Date(t0.getTime() + 40_000),
    )
    expect(aksesDowngraded.ok).toBe(true)
    if (aksesDowngraded.ok) {
      expect(aksesDowngraded.scope).toEqual(['penjualan', 'marcom'])
    }

    // 5. Refresh token sliding rotation (mengganti access & refresh token lama)
    db.outlet_staff[0].role = 'owner'
    const refreshed = await segarkanToken(svc, {
      refreshToken: tok.data.refresh_token,
      clientId: reg.data.client_id,
      clientSecret: null,
      ip: '1.2.3.5',
      userAgent: 'Claude/1.0',
      sekarang: new Date(t0.getTime() + 3600_000),
    })
    expect(refreshed.ok).toBe(true)
    if (!refreshed.ok) return
    expect(refreshed.data.access_token).not.toBe(tok.data.access_token)
    expect(refreshed.data.refresh_token).not.toBe(tok.data.refresh_token)

    // Access token lama tidak lagi berlaku
    const oldCheck = await verifikasiAksesMcp(svc, `Bearer ${tok.data.access_token}`, new Date(t0.getTime() + 3610_000))
    expect(oldCheck.ok).toBe(false)

    // 6. Revoke token -> akses langsung putus
    const revoked = await cabutTokenOAuth(svc, refreshed.data.refresh_token)
    expect(revoked).toBe(true)
    const afterRevoke = await verifikasiAksesMcp(
      svc,
      `Bearer ${refreshed.data.access_token}`,
      new Date(t0.getTime() + 3620_000),
    )
    expect(afterRevoke.ok).toBe(false)
  })

  it('langsung mencabut sesi ketika staf dinonaktifkan saat refresh atau verifikasi akses', async () => {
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
      userId: 'u-admin',
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      scope: ['penjualan'],
      codeChallenge: challenge,
      sekarang: t0,
    })
    const tok = await tukarKodeKeToken(svc, {
      code,
      clientId: reg.data.client_id,
      clientSecret: null,
      redirectUri: 'https://chatgpt.com/connector_platform_oauth_redirect',
      codeVerifier: verifier,
      ip: null,
      userAgent: null,
      sekarang: t0,
    })
    if (!tok.ok) throw new Error('token failed')

    // Nonaktifkan Bu Admin
    db.outlet_staff[1].status = 'inactive'
    const akses = await verifikasiAksesMcp(svc, `Bearer ${tok.data.access_token}`, new Date(t0.getTime() + 5000))
    expect(akses.ok).toBe(false)
    expect(db.mcp_oauth_session[0].revoked).toBe(true)
  })
})
