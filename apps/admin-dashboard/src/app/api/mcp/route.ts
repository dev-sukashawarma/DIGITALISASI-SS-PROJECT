// Remote MCP Connector (Streamable HTTP) untuk ChatGPT, Claude.ai, Claude Desktop, & Claude Code.
// Gerbang SATU-SATUNYA = OAuth 2.1 Bearer access token (lib/mcpConnector/server).
// Middleware sengaja dilewati agar panggilan dari cloud OpenAI/Anthropic tidak di-redirect ke Portal.
import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ipKlien } from '@/lib/hermes/ip'
import { konteksHermes } from '@/lib/hermes/server/konteks'
import { bangunAlatMcp } from '@/lib/hermes/registry'
import { headerCors, headerWwwAuthenticate, originPublik } from '@/lib/mcpConnector/crypto'
import {
  adaptasiAlatHermes,
  tanganiPesanConnector,
  VERSI_PROTOKOL_CONNECTOR,
} from '@/lib/mcpConnector/protocol'
import { bangunAlatMarcomBridge } from '@/lib/mcpConnector/marcomBridge'
import { catatLogConnector, verifikasiAksesMcp } from '@/lib/mcpConnector/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

function perluBridgeMarcom(pesan: unknown, scope: readonly string[]): boolean {
  if (!scope.includes('marcom')) return false
  if (!pesan || typeof pesan !== 'object' || Array.isArray(pesan)) return false
  const method = (pesan as any).method
  if (method === 'tools/list') return true
  if (method === 'tools/call') {
    const nama = typeof (pesan as any).params?.name === 'string' ? (pesan as any).params.name : ''
    return nama.startsWith('marcom_')
  }
  return false
}

export async function POST(req: NextRequest) {
  const mulai = Date.now()
  const cors = headerCors(req.headers.get('origin'))
  const origin = originPublik(req.headers, req.url)
  const ip = ipKlien(req.headers)

  const headerProto = req.headers.get('mcp-protocol-version')?.trim()
  if (headerProto && !(VERSI_PROTOKOL_CONNECTOR as readonly string[]).includes(headerProto)) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: `Unsupported MCP-Protocol-Version: ${headerProto}` },
      },
      { status: 400, headers: { ...cors, 'Cache-Control': 'no-store' } },
    )
  }

  let svc: any
  try {
    svc = createServiceClient()
  } catch (e) {
    console.error('[mcp-connector] service client error:', e instanceof Error ? e.message : String(e))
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
    // Hindari banjir audit log dari probe tanpa header Authorization; tetap catat token invalid/dicabut.
    if (req.headers.get('authorization')) {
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
    }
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

  try {
    const alatHermes = adaptasiAlatHermes(bangunAlatMcp(() => konteksHermes(svc, sekarang)))
    // Lazy-load bridge Marcom hanya untuk tools/list & tools/call marcom_* agar
    // initialize, ping, notifikasi, dan 7 domain Supabase tidak pernah terhambat Marcom.
    const alatMarcom = perluBridgeMarcom(pesan, auth.scope) ? await bangunAlatMarcomBridge() : []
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

    try {
      const { error: errTouch } = await svc
        .from('mcp_oauth_session')
        .update({ last_used_at: sekarang.toISOString(), ...(ip ? { last_ip: ip } : {}) })
        .eq('id', auth.sessionId)
      if (errTouch) {
        console.error('[mcp-connector] gagal memperbarui last_used_at:', errTouch.message)
      }
    } catch (e) {
      console.error('[mcp-connector] exception memperbarui last_used_at:', e instanceof Error ? e.message : String(e))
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
  } catch (e) {
    console.error('[mcp-connector] unhandled POST /api/mcp error:', e)
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Internal server error' } },
      { status: 500, headers: { ...cors, 'Cache-Control': 'no-store' } },
    )
  }
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: headerCors(req.headers.get('origin')),
  })
}

// RFC 9728 §5.1: permintaan GET tanpa autentikasi wajib membalas 401 + WWW-Authenticate
// agar klien yang melakukan discovery via GET /api/mcp dapat menemukan OAuth metadata.
// Bila sudah terautentikasi, balas 405 karena server stateless tidak membuka aliran SSE.
export async function GET(req: NextRequest) {
  const cors = headerCors(req.headers.get('origin'))
  const origin = originPublik(req.headers, req.url)

  const authHeader = req.headers.get('authorization')
  if (!authHeader) {
    return NextResponse.json(
      { error: 'invalid_token', error_description: 'Autentikasi Bearer diperlukan' },
      {
        status: 401,
        headers: {
          ...cors,
          'WWW-Authenticate': headerWwwAuthenticate(origin, 'invalid_token', 'Autentikasi Bearer diperlukan'),
          'Cache-Control': 'no-store',
        },
      },
    )
  }

  try {
    const svc = createServiceClient()
    const auth = await verifikasiAksesMcp(svc, authHeader)
    if (!auth.ok) {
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
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500, headers: cors })
  }

  return new NextResponse(null, {
    status: 405,
    headers: {
      ...cors,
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
