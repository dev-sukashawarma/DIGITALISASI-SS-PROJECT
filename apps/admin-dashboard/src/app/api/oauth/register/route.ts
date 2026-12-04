import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ipKlien } from '@/lib/hermes/ip'
import { headerCors } from '@/lib/mcpConnector/crypto'
import { catatLogConnector, daftarKlienDcr } from '@/lib/mcpConnector/server'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const mulai = Date.now()
  const cors = headerCors(req.headers.get('origin'))
  const ip = ipKlien(req.headers)

  let svc: any
  try {
    svc = createServiceClient()
  } catch {
    return NextResponse.json({ error: 'server_error', error_description: 'Server misconfiguration' }, { status: 500, headers: cors })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json(
      { error: 'invalid_client_metadata', error_description: 'Body JSON tidak valid' },
      { status: 400, headers: cors },
    )
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json(
      { error: 'invalid_client_metadata', error_description: 'Body wajib berupa objek JSON' },
      { status: 400, headers: cors },
    )
  }

  try {
    const hasil = await daftarKlienDcr(svc, body as Record<string, unknown>, ip)
    if (!hasil.ok) {
      await catatLogConnector(svc, {
        sessionId: null,
        userId: null,
        clientName: typeof (body as any).client_name === 'string' ? (body as any).client_name.slice(0, 120) : null,
        method: 'oauth/register',
        alat: null,
        status: 'ditolak',
        alasan: hasil.error_description,
        ip,
        durasiMs: Date.now() - mulai,
      })
      return NextResponse.json(
        { error: hasil.error, error_description: hasil.error_description },
        { status: hasil.status, headers: { ...cors, 'Cache-Control': 'no-store' } },
      )
    }

    await catatLogConnector(svc, {
      sessionId: null,
      userId: null,
      clientName: hasil.data.client_name,
      method: 'oauth/register',
      alat: null,
      status: 'ok',
      ip,
      durasiMs: Date.now() - mulai,
    })

    return NextResponse.json(hasil.data, {
      status: 201,
      headers: { ...cors, 'Cache-Control': 'no-store' },
    })
  } catch (e) {
    console.error('[mcp-connector] register error:', e)
    return NextResponse.json(
      { error: 'server_error', error_description: 'Gagal mendaftarkan klien OAuth' },
      { status: 500, headers: cors },
    )
  }
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: headerCors(req.headers.get('origin')) })
}
