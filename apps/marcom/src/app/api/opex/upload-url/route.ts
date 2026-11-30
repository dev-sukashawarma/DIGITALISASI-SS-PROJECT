import { NextRequest, NextResponse } from 'next/server'
import { requireOpexUser, requestOpexReceiptUploadUrl } from '@/lib/opex-service'
import type { PermintaanLink } from '@/lib/upload'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function POST(request: NextRequest) {
  const auth = await requireOpexUser()
  if (!auth.ok) {
    return NextResponse.json({ ok: false, pesan: auth.error }, { status: auth.status, headers: NO_STORE_HEADERS })
  }

  let body: PermintaanLink
  try {
    body = (await request.json()) as PermintaanLink
  } catch {
    return NextResponse.json(
      { ok: false, pesan: 'Format permintaan unggahan tidak valid' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const result = await requestOpexReceiptUploadUrl(body)
  return NextResponse.json(result, {
    status: result.ok ? 200 : 400,
    headers: NO_STORE_HEADERS,
  })
}
