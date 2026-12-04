import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ipKlien } from '@/lib/hermes/ip'
import { headerCors } from '@/lib/mcpConnector/crypto'
import { cabutTokenOAuth, catatLogConnector } from '@/lib/mcpConnector/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const mulai = Date.now()
  const cors = headerCors(req.headers.get('origin'))
  const ip = ipKlien(req.headers)

  let svc: any
  try {
    svc = createServiceClient()
  } catch {
    return NextResponse.json({ error: 'server_error' }, { status: 500, headers: cors })
  }

  let token = ''
  try {
    const ct = (req.headers.get('content-type') || '').toLowerCase()
    if (ct.includes('application/json')) {
      const json = await req.json()
      token = typeof json?.token === 'string' ? json.token : ''
    } else {
      const params = new URLSearchParams(await req.text())
      token = params.get('token') || ''
    }
  } catch {
    token = ''
  }

  try {
    const revoked = await cabutTokenOAuth(svc, token)
    await catatLogConnector(svc, {
      sessionId: null,
      userId: null,
      clientName: null,
      method: 'oauth/revoke',
      alat: null,
      status: 'ok',
      alasan: revoked ? 'token dicabut' : 'token tak ditemukan (RFC 7009 no-op)',
      ip,
      durasiMs: Date.now() - mulai,
    })
  } catch (e) {
    console.error('[mcp-connector] revoke error:', e)
  }

  // RFC 7009: selalu balas 200 OK agar tidak membocorkan validitas token.
  return new NextResponse(null, { status: 200, headers: { ...cors, 'Cache-Control': 'no-store' } })
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: headerCors(req.headers.get('origin')) })
}
