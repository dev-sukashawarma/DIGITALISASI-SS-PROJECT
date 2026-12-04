import { NextResponse, type NextRequest } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { ipKlien } from '@/lib/hermes/ip'
import { headerCors, originPublik, uraiBasicAuth } from '@/lib/mcpConnector/crypto'
import {
  catatLogConnector,
  segarkanToken,
  tukarKodeKeToken,
  validasiResourceTarget,
} from '@/lib/mcpConnector/server'

export const dynamic = 'force-dynamic'

async function bacaParameterToken(req: NextRequest): Promise<Record<string, string> | null> {
  const ct = (req.headers.get('content-type') || '').toLowerCase()
  try {
    if (ct.includes('application/json')) {
      const json = await req.json()
      if (!json || typeof json !== 'object' || Array.isArray(json)) return null
      const out: Record<string, string> = {}
      for (const [k, v] of Object.entries(json)) {
        if (typeof v === 'string') out[k] = v
      }
      return out
    }
    const teks = await req.text()
    const params = new URLSearchParams(teks)
    const out: Record<string, string> = {}
    params.forEach((v, k) => {
      out[k] = v
    })
    return out
  } catch {
    return null
  }
}

function ekstrakKredensialKlien(
  authHeader: string | null,
  p: Record<string, string>,
): {
  clientId: string
  clientSecret: string | null
  authMethod: 'none' | 'client_secret_post' | 'client_secret_basic' | 'ambiguous'
} {
  const basic = uraiBasicAuth(authHeader)
  const hasBodySecret = Boolean(p.client_secret)
  if (basic && hasBodySecret) {
    return { clientId: basic.clientId, clientSecret: basic.clientSecret, authMethod: 'ambiguous' }
  }
  if (basic) {
    return { clientId: basic.clientId, clientSecret: basic.clientSecret, authMethod: 'client_secret_basic' }
  }
  if (hasBodySecret) {
    return { clientId: p.client_id || '', clientSecret: p.client_secret, authMethod: 'client_secret_post' }
  }
  return { clientId: p.client_id || '', clientSecret: null, authMethod: 'none' }
}

export async function POST(req: NextRequest) {
  const mulai = Date.now()
  const cors = headerCors(req.headers.get('origin'))
  const noStore = { ...cors, 'Cache-Control': 'no-store', Pragma: 'no-cache' }
  const ip = ipKlien(req.headers)
  const ua = req.headers.get('user-agent')
  const origin = originPublik(req.headers, req.url)

  let svc: any
  try {
    svc = createServiceClient()
  } catch {
    return NextResponse.json({ error: 'server_error', error_description: 'Server misconfiguration' }, { status: 500, headers: noStore })
  }

  const p = await bacaParameterToken(req)
  if (!p) {
    return NextResponse.json({ error: 'invalid_request', error_description: 'Body permintaan token tidak valid' }, { status: 400, headers: noStore })
  }

  const { clientId, clientSecret, authMethod } = ekstrakKredensialKlien(req.headers.get('authorization'), p)
  const grantType = p.grant_type || ''

  if (!clientId) {
    return NextResponse.json({ error: 'invalid_client', error_description: 'client_id wajib diisi' }, { status: 401, headers: noStore })
  }

  if (p.resource) {
    const resCheck = validasiResourceTarget(p.resource, origin)
    if (!resCheck.ok) {
      return NextResponse.json({ error: 'invalid_target', error_description: resCheck.alasan }, { status: 400, headers: noStore })
    }
  }

  try {
    if (grantType === 'authorization_code') {
      const code = p.code || ''
      const redirectUri = p.redirect_uri || ''
      const codeVerifier = p.code_verifier || ''
      if (!code || !redirectUri || !codeVerifier) {
        return NextResponse.json(
          { error: 'invalid_request', error_description: 'code, redirect_uri, dan code_verifier wajib diisi' },
          { status: 400, headers: noStore },
        )
      }

      const hasil = await tukarKodeKeToken(svc, {
        code,
        clientId,
        clientSecret,
        authMethod,
        redirectUri,
        codeVerifier,
        resource: p.resource || null,
        ip,
        userAgent: ua,
      })

      if (!hasil.ok) {
        await catatLogConnector(svc, {
          sessionId: null,
          userId: null,
          clientName: clientId,
          method: 'oauth/token:authorization_code',
          alat: null,
          status: 'ditolak',
          alasan: hasil.error_description,
          ip,
          durasiMs: Date.now() - mulai,
        })
        const status = hasil.error === 'invalid_client' ? 401 : 400
        return NextResponse.json({ error: hasil.error, error_description: hasil.error_description }, { status, headers: noStore })
      }

      await catatLogConnector(svc, {
        sessionId: hasil.sessionId,
        userId: hasil.userId,
        clientName: hasil.clientName,
        method: 'oauth/token:authorization_code',
        alat: null,
        status: 'ok',
        ip,
        durasiMs: Date.now() - mulai,
      })
      return NextResponse.json(hasil.data, { status: 200, headers: noStore })
    }

    if (grantType === 'refresh_token') {
      const refreshToken = p.refresh_token || ''
      if (!refreshToken) {
        return NextResponse.json(
          { error: 'invalid_request', error_description: 'refresh_token wajib diisi' },
          { status: 400, headers: noStore },
        )
      }

      const hasil = await segarkanToken(svc, {
        refreshToken,
        clientId,
        clientSecret,
        authMethod,
        ip,
        userAgent: ua,
      })

      if (!hasil.ok) {
        await catatLogConnector(svc, {
          sessionId: null,
          userId: null,
          clientName: clientId,
          method: 'oauth/token:refresh_token',
          alat: null,
          status: 'ditolak',
          alasan: hasil.error_description,
          ip,
          durasiMs: Date.now() - mulai,
        })
        const status = hasil.error === 'invalid_client' ? 401 : 400
        return NextResponse.json({ error: hasil.error, error_description: hasil.error_description }, { status, headers: noStore })
      }

      await catatLogConnector(svc, {
        sessionId: hasil.sessionId,
        userId: hasil.userId,
        clientName: hasil.clientName,
        method: 'oauth/token:refresh_token',
        alat: null,
        status: 'ok',
        ip,
        durasiMs: Date.now() - mulai,
      })
      return NextResponse.json(hasil.data, { status: 200, headers: noStore })
    }

    return NextResponse.json(
      { error: 'unsupported_grant_type', error_description: `grant_type '${grantType}' tidak didukung` },
      { status: 400, headers: noStore },
    )
  } catch (e) {
    console.error('[mcp-connector] token error:', e)
    return NextResponse.json({ error: 'server_error', error_description: 'Terjadi kesalahan server' }, { status: 500, headers: noStore })
  }
}

export function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: headerCors(req.headers.get('origin')) })
}
