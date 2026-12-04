import { NextResponse, type NextRequest } from 'next/server'
import { getVerifiedUserId } from '@suka/auth'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { ipKlien } from '@/lib/hermes/ip'
import { saringScopeUntukRole } from '@/lib/mcpConnector/scope'
import {
  ambilKlienOAuth,
  ambilStafAktifConnector,
  buatKodeOtorisasi,
  catatLogConnector,
} from '@/lib/mcpConnector/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const mulai = Date.now()
  const ip = ipKlien(req.headers)

  let body: any
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, pesan: 'Permintaan tidak valid' }, { status: 400 })
  }

  const decision = body?.decision === 'deny' ? 'deny' : 'approve'
  const clientId = typeof body?.client_id === 'string' ? body.client_id : ''
  const redirectUri = typeof body?.redirect_uri === 'string' ? body.redirect_uri : ''
  const state = typeof body?.state === 'string' ? body.state : ''
  const codeChallenge = typeof body?.code_challenge === 'string' ? body.code_challenge : ''
  const codeChallengeMethod = typeof body?.code_challenge_method === 'string' ? body.code_challenge_method : ''
  const resource = typeof body?.resource === 'string' ? body.resource : null
  const requestedScopes: string[] = Array.isArray(body?.scopes)
    ? body.scopes.filter((x: unknown): x is string => typeof x === 'string')
    : []

  let svc: any
  try {
    svc = createServiceClient()
  } catch {
    return NextResponse.json({ ok: false, pesan: 'Konfigurasi server belum lengkap' }, { status: 500 })
  }

  // 1. Validasi klien & redirect_uri (wajib exact match terhadap klien terdaftar)
  const klien = await ambilKlienOAuth(svc, clientId)
  if (!klien || !klien.redirect_uris.includes(redirectUri)) {
    return NextResponse.json({ ok: false, pesan: 'Klien OAuth atau redirect_uri tidak valid' }, { status: 400 })
  }

  if (codeChallengeMethod !== 'S256' || codeChallenge.length < 43 || codeChallenge.length > 128) {
    return NextResponse.json({ ok: false, pesan: 'Parameter PKCE S256 tidak valid' }, { status: 400 })
  }

  // 2. Bila pengguna menekan Tolak -> redirect error=access_denied
  if (decision === 'deny') {
    const u = new URL(redirectUri)
    u.searchParams.set('error', 'access_denied')
    u.searchParams.set('error_description', 'Pengguna menolak izin koneksi')
    if (state) u.searchParams.set('state', state)
    return NextResponse.json({ ok: true, redirectTo: u.toString() })
  }

  // 3. Verifikasi sesi Supabase Auth + role aktif di server (jangan percaya state UI)
  const supabase = await createClient()
  const userId = await getVerifiedUserId(supabase)
  if (!userId) {
    return NextResponse.json({ ok: false, pesan: 'Sesi login tidak ditemukan, silakan login ulang' }, { status: 401 })
  }

  const staf = await ambilStafAktifConnector(svc, userId)
  if (!staf) {
    await catatLogConnector(svc, {
      sessionId: null,
      userId,
      clientName: klien.client_name,
      method: 'oauth/authorize',
      alat: null,
      status: 'ditolak',
      alasan: 'Role tidak berwenang atau akun tidak aktif',
      ip,
      durasiMs: Date.now() - mulai,
    })
    return NextResponse.json(
      { ok: false, pesan: 'Akses ditolak: MCP Connector khusus role owner, admin, dan developer aktif' },
      { status: 403 },
    )
  }

  // 4. Saring scope sesuai hak maksimal role (admin TIDAK BISA menyuntikkan hr_rinci)
  const scopeSah = saringScopeUntukRole(requestedScopes, staf.role)
  if (scopeSah.length === 0) {
    return NextResponse.json({ ok: false, pesan: 'Pilih minimal satu domain data untuk dibagikan' }, { status: 400 })
  }

  try {
    const { code } = await buatKodeOtorisasi(svc, {
      clientId: klien.client_id,
      userId: staf.id,
      redirectUri,
      scope: scopeSah,
      codeChallenge,
      resource,
    })

    await catatLogConnector(svc, {
      sessionId: null,
      userId: staf.id,
      clientName: klien.client_name,
      method: 'oauth/authorize',
      alat: null,
      status: 'ok',
      alasan: `scope: ${scopeSah.join(',')}`,
      ip,
      durasiMs: Date.now() - mulai,
    })

    const u = new URL(redirectUri)
    u.searchParams.set('code', code)
    if (state) u.searchParams.set('state', state)
    return NextResponse.json({ ok: true, redirectTo: u.toString() })
  } catch (e) {
    console.error('[mcp-connector] authorize error:', e)
    return NextResponse.json({ ok: false, pesan: 'Gagal menerbitkan kode otorisasi' }, { status: 500 })
  }
}
