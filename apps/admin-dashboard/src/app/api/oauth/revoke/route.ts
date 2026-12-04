import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ipKlien } from '@/lib/hermes/ip'
import { headerCors, uraiBasicAuth } from '@/lib/mcpConnector/crypto'
import {
  ambilKlienOAuth,
  cabutTokenOAuth,
  catatLogConnector,
  verifikasiSecretKlien,
} from '@/lib/mcpConnector/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const mulai = Date.now()
  const cors = headerCors(req.headers.get('origin'))
  const noStore = { ...cors, 'Cache-Control': 'no-store' }
  const ip = ipKlien(req.headers)

  let svc: any
  try {
    svc = createServiceClient()
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500, headers: noStore })
  }

  let token = ''
  let bodyClientId = ''
  let bodyClientSecret: string | null = null
  try {
    const ct = (req.headers.get('content-type') || '').toLowerCase()
    if (ct.includes('application/json')) {
      const json = await req.json()
      token = typeof json?.token === 'string' ? json.token : ''
      bodyClientId = typeof json?.client_id === 'string' ? json.client_id : ''
      bodyClientSecret = typeof json?.client_secret === 'string' ? json.client_secret : null
    } else {
      const params = new URLSearchParams(await req.text())
      token = params.get('token') || ''
      bodyClientId = params.get('client_id') || ''
      bodyClientSecret = params.get('client_secret')
    }
  } catch {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400, headers: noStore })
  }

  const basic = uraiBasicAuth(req.headers.get('authorization'))
  const clientId = basic?.clientId || bodyClientId || null
  const clientSecret = basic?.clientSecret || bodyClientSecret || null
  const authMethod =
    basic && bodyClientSecret
      ? 'ambiguous'
      : basic
        ? 'client_secret_basic'
        : bodyClientSecret
          ? 'client_secret_post'
          : 'none'

  try {
    // Bila client_id disertakan, pastikan valid & secret cocok untuk confidential client (RFC 7009 §2.1).
    if (clientId) {
      const klien = await ambilKlienOAuth(svc, clientId)
      if (!klien || !verifikasiSecretKlien(klien, clientSecret, authMethod)) {
        return NextResponse.json({ error: 'invalid_client' }, { status: 401, headers: noStore })
      }
    }

    const hasil = await cabutTokenOAuth(svc, token, { clientId })
    // Hanya catat ke audit log bila benar-benar ada sesi dicabut (mencegah log flooding no-op).
    if (hasil.revoked) {
      await catatLogConnector(svc, {
        sessionId: hasil.sessionId,
        userId: hasil.userId,
        clientName: hasil.clientName,
        method: 'oauth/revoke',
        alat: null,
        status: 'ok',
        alasan: 'token dicabut oleh klien OAuth',
        ip,
        durasiMs: Date.now() - mulai,
      })
    }
  } catch (e) {
    console.error('[mcp-connector] revoke error:', e)
  }

  // RFC 7009: selalu balas 200 OK agar tidak membocorkan validitas token.
  return new NextResponse(null, { status: 200, headers: noStore })
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: headerCors(req.headers.get('origin')) })
}
