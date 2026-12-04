// Remote MCP Connector (Streamable HTTP) untuk ChatGPT, Claude.ai, Claude Desktop, & Claude Code.
// Gerbang SATU-SATUNYA = OAuth 2.1 Bearer access token (lib/mcpConnector/server).
// Middleware sengaja dilewati agar panggilan dari cloud OpenAI/Anthropic tidak di-redirect ke Portal.
import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ipKlien } from '@/lib/hermes/ip'
import { konteksHermes } from '@/lib/hermes/server/konteks'
import { bangunAlatMcp } from '@/lib/hermes/registry'
import { headerCors, headerWwwAuthenticate, originPublik } from '@/lib/mcpConnector/crypto'
import { adaptasiAlatHermes, tanganiPesanConnector } from '@/lib/mcpConnector/protocol'
import { bangunAlatMarcomBridge } from '@/lib/mcpConnector/marcomBridge'
import { catatLogConnector, verifikasiAksesMcp } from '@/lib/mcpConnector/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(req: NextRequest) {
  const mulai = Date.now()
  const cors = headerCors(req.headers.get('origin'))
  const origin = originPublik(req.headers, req.url)
  const ip = ipKlien(req.headers)

  let svc: any
  try {
    svc = createServiceClient()
  } catch {
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500, headers: cors })
  }

  const sekarang = new Date()
  let auth
  try {
    auth = await verifikasiAksesMcp(svc, req.headers.get('authorization'), sekarang)
  } catch (e) {
    console.error('[mcp-connector] verifikasi akses galat:', e)
    return NextResponse.json({ error: 'Server error' }, { status: 500, headers: cors })
  }

  if (!auth.ok) {
    await catatLogConnector(svc, {
      sessionId: auth.sessionId,
      userId: auth.userId,
      clientName: auth.clientName,
      method: 'mcp/auth',
      alat: null,
      status: 'ditolak',
      alasan: auth.alasan,
      ip,
      durasiMs: Date.now() - mulai,
    })
    return NextResponse.json(
      { error: auth.error, error_description: auth.alasan },
      {
        status: auth.status,
        headers: {
          ...cors,
          'WWW-Authenticate': headerWwwAuthenticate(origin, auth.error, auth.alasan),
          'Cache-Control': 'no-store',
        },
      },
    )
  }

  let pesan: unknown
  try {
    pesan = await req.json()
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
      { status: 400, headers: cors },
    )
  }

  const alatHermes = adaptasiAlatHermes(bangunAlatMcp(() => konteksHermes(svc, sekarang)))
  const alatMarcom = auth.scope.includes('marcom') ? await bangunAlatMarcomBridge() : []
  const alat = [...alatHermes, ...alatMarcom]

  const { jawaban, log } = await tanganiPesanConnector(pesan, {
    scope: auth.scope,
    alat,
  })

  if (log) {
    await catatLogConnector(svc, {
      sessionId: auth.sessionId,
      userId: auth.userId,
      clientName: auth.clientName,
      method: log.method,
      alat: log.alat,
      status: log.status,
      alasan: log.alasan,
      ip,
      durasiMs: Date.now() - mulai,
    })
  }

  const { error: errTouch } = await svc
    .from('mcp_oauth_session')
    .update({ last_used_at: sekarang.toISOString(), ...(ip ? { last_ip: ip } : {}) })
    .eq('id', auth.sessionId)
  if (errTouch) {
    console.error('[mcp-connector] gagal memperbarui last_used_at:', errTouch.message)
  }

  if (!jawaban) {
    return new NextResponse(null, { status: 202, headers: cors })
  }

  return NextResponse.json(jawaban, {
    status: 200,
    headers: {
      ...cors,
      'Cache-Control': 'no-store',
    },
  })
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: headerCors(req.headers.get('origin')),
  })
}

// Streamable HTTP stateless: GET (aliran SSE) tidak dipakai (spesifikasi MCP mengizinkan 405).
export function GET(req: NextRequest) {
  return new NextResponse(null, {
    status: 405,
    headers: {
      ...headerCors(req.headers.get('origin')),
      Allow: 'POST, DELETE, OPTIONS',
    },
  })
}

export function DELETE(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: headerCors(req.headers.get('origin')),
  })
}
