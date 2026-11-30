import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import {
  requireOpexUser,
  fetchOpexSummary,
  createManualExpenseRecord,
  updateOpexItemRecord,
  deleteManualExpenseRecord,
  type OpexFormInput,
} from '@/lib/opex-service'

export const dynamic = 'force-dynamic'

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' }

export async function GET(request: NextRequest) {
  const auth = await requireOpexUser()
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE_HEADERS })
  }

  const { searchParams } = new URL(request.url)
  const now = new Date()
  const month = Number.parseInt(searchParams.get('month') || String(now.getMonth() + 1), 10)
  const year = Number.parseInt(searchParams.get('year') || String(now.getFullYear()), 10)
  const outlet = searchParams.get('outlet') || 'ALL'

  try {
    const summary = await fetchOpexSummary(month, year, outlet)
    return NextResponse.json(summary, { headers: NO_STORE_HEADERS })
  } catch (err: unknown) {
    console.error('[GET /api/opex] Error:', err)
    const msg = err instanceof Error ? err.message : 'Gagal memuat data OPEX'
    return NextResponse.json({ error: msg }, { status: 500, headers: NO_STORE_HEADERS })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireOpexUser()
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE_HEADERS })
  }

  let body: OpexFormInput
  try {
    body = (await request.json()) as OpexFormInput
  } catch {
    return NextResponse.json({ error: 'Format payload tidak valid' }, { status: 400, headers: NO_STORE_HEADERS })
  }

  const result = await createManualExpenseRecord(body)
  revalidatePath('/dashboard/budget')
  revalidatePath('/dashboard/budget/opex')

  if (result.error) {
    return NextResponse.json(result, { status: 400, headers: NO_STORE_HEADERS })
  }
  return NextResponse.json(result, { status: 201, headers: NO_STORE_HEADERS })
}

export async function PATCH(request: NextRequest) {
  const auth = await requireOpexUser()
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE_HEADERS })
  }

  let body: OpexFormInput
  try {
    body = (await request.json()) as OpexFormInput
  } catch {
    return NextResponse.json({ error: 'Format payload tidak valid' }, { status: 400, headers: NO_STORE_HEADERS })
  }

  const result = await updateOpexItemRecord(body)
  revalidatePath('/dashboard/budget')
  revalidatePath('/dashboard/budget/opex')
  revalidatePath('/dashboard/endorsements')
  revalidatePath('/dashboard/ads')

  if (result.error) {
    return NextResponse.json(result, { status: 400, headers: NO_STORE_HEADERS })
  }
  return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS })
}

export async function DELETE(request: NextRequest) {
  const auth = await requireOpexUser()
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE_HEADERS })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id') || ''
  if (!id) {
    return NextResponse.json({ error: 'ID pengeluaran wajib disertakan' }, { status: 400, headers: NO_STORE_HEADERS })
  }

  const result = await deleteManualExpenseRecord(id)
  if (result.error) {
    return NextResponse.json(result, { status: 400, headers: NO_STORE_HEADERS })
  }

  revalidatePath('/dashboard/budget')
  revalidatePath('/dashboard/budget/opex')
  return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS })
}
