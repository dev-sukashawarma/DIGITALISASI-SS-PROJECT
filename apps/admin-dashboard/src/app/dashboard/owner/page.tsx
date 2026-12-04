import { cookies } from 'next/headers'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import { presetRange } from '@/lib/period'
import OwnerDashboardView from './OwnerDashboardView'
import DashboardLoadError from './DashboardLoadError'
import type { SalesSource, PeriodFilterValue } from '@/lib/types'
import { TEST_OUTLET_ID } from '@/lib/outletFilters'
import { createServiceClient } from '@/lib/supabase/server'
import { requireRole, PERAN_KEUANGAN } from '@/lib/authz'
import { resolveCallerScope } from '@/lib/server/callerScope'
import { muatDataRingkasanBisnis } from '@/lib/server/ringkasanBisnisData'
import {
  KOLOM_OUTLET_RINGKASAN,
  muatRingkasanBisnis,
  susunOutletRingkasan,
} from '@/lib/server/ringkasanBisnis'

export const dynamic = 'force-dynamic'

export default async function OwnerDashboardPage({ searchParams }: { searchParams: Promise<any> }) {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: () => {},
  })

  const [sp, userId] = await Promise.all([
    searchParams,
    getVerifiedUserId(supabase),
  ])

  // 1. Fetch User Profile, Outlets, Caller Scope & Financial Role Check in parallel
  const [
    { data: profile },
    { data: rawOutlets = [] },
    callerScope,
    hasKeuanganRole,
  ] = await Promise.all([
    supabase.from('users').select('role, outlet_id').eq('id', userId || '').maybeSingle(),
    supabase
      .from('outlets')
      .select(KOLOM_OUTLET_RINGKASAN)
      .neq('id', TEST_OUTLET_ID)
      .neq('status', 'pending')
      .order('name'),
    resolveCallerScope().catch(() => undefined),
    requireRole(PERAN_KEUANGAN).then(() => true, () => false),
  ])

  const isReadOnly = profile?.role === 'MITRA'
  const lockedOutletId = isReadOnly ? profile?.outlet_id : null

  // 2. Build Filter from searchParams or Default (Default: Kemarin)
  const defaultRange = presetRange('yesterday')
  const filter: PeriodFilterValue = {
    from: sp.from || defaultRange.from,
    to: sp.to || defaultRange.to,
    outletId: lockedOutletId || sp.outletId || 'all',
    source: (sp.source as SalesSource) || 'all',
  }

  // 3. Prepare Outlets (Exclude Test Outlets)
  const serviceSupabase = createServiceClient()
  const allOutletsRaw = isReadOnly
    ? (await serviceSupabase
        .from('outlets')
        .select(KOLOM_OUTLET_RINGKASAN)
        .neq('id', TEST_OUTLET_ID)
        .neq('status', 'pending')
        .order('name')).data ?? rawOutlets
    : rawOutlets
  const { outlets, allOutletsWithSS, scopedOutlets } = susunOutletRingkasan(allOutletsRaw, lockedOutletId)

  // 4. Angka Ringkasan Bisnis (lib/server/ringkasanBisnis.ts — dipakai juga alat MCP `ringkasan_bisnis`).
  const hasil = await muatRingkasanBisnis({
    filter,
    outlets,
    allOutletsWithSS,
    scopedOutlets,
    muatData: async (f, o) => muatDataRingkasanBisnis(f, o, callerScope ?? (await resolveCallerScope())),
    serviceSupabase,
    hasKeuanganRole,
    isReadOnly,
    lockedOutletId,
  })
  if (!hasil.ok) return <DashboardLoadError />
  const d = hasil.data

  // 5. Send pre-computed data to Client View
  return (
    <OwnerDashboardView
      filter={filter}
      outlets={scopedOutlets}
      lockedOutletId={lockedOutletId}
      isReadOnly={isReadOnly}
      role={profile?.role}
      {...d}
    />
  )
}
