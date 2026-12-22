import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { diagnoseInstagramGraph } from '@/lib/instagram-graph'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const role = String(user.role || '').toUpperCase()
  if (role !== 'ADMIN' && role !== 'DEVELOPER') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const testUrl = request.nextUrl.searchParams.get('url')
  const diag = await diagnoseInstagramGraph(testUrl)
  return NextResponse.json(diag)
}
