import { cookies } from 'next/headers'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import { presetRange, previousRange, diffDays } from '@/lib/period'
import { buildLeaderboard } from '@/lib/leaderboard'
import { getOwnerDashboardDataFast } from '@/app/actions/ownerDashboard'
import OwnerDashboardView from './OwnerDashboardView'
import DashboardLoadError from './DashboardLoadError'
import type { SalesSource, PeriodFilterValue } from '@/lib/types'
import { isTestOutlet, TEST_OUTLET_ID } from '@/lib/outletFilters'
import { SS_ONLINE_STATUS_TUTUP } from '@/lib/outletTutup'
import {
  hitungOpexLabaRugi,
  hitungWastePeriode,
  hitungPendapatanLainPeriode,
} from '@/lib/server/opexLabaRugi'
import { ambilInvestasiMitraServer } from '@/lib/server/mitraInvestasiServer'
import { computeSingleMitraManagementFee } from '@/lib/ownerDashboardAlign'
import {
  MANAGEMENT_FEE_OPEX_DEDUCTION_CUTOFF,
  applyHoOpexManagementFeeOffset,
  computeMitraManagementFees,
} from '@/lib/managementFee'
import { createServiceClient } from '@/lib/supabase/server'
import { requireRole, PERAN_KEUANGAN } from '@/lib/authz'
import { resolveCallerScope } from '@/lib/server/callerScope'

/** Di atas ini, hitungan acuan Laba Rugi terlalu berat untuk halaman pendaratan. */
const BATAS_HARI_ACUAN = 62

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
      .select('id, slug, name, address, lat, lng, type, is_active, status, nonaktif_at, marquee_warning_threshold')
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
  const prevFilter: PeriodFilterValue = {
    ...filter,
    ...previousRange({ from: filter.from, to: filter.to }),
  }

  // 3. Prepare Outlets (Exclude Test Outlets)
  const serviceSupabase = createServiceClient()
  const allOutletsRaw = isReadOnly
    ? (await serviceSupabase
        .from('outlets')
        .select('id, slug, name, address, lat, lng, type, is_active, status, nonaktif_at, marquee_warning_threshold')
        .neq('id', TEST_OUTLET_ID)
        .neq('status', 'pending')
        .order('name')).data ?? rawOutlets
    : rawOutlets
  const outlets = (allOutletsRaw ?? []).filter((o) => !isTestOutlet(o))
  const allOutletsWithSS = [
    { id: 'ss-online', name: 'SS ONLINE', type: 'online', ...SS_ONLINE_STATUS_TUTUP } as any,
    ...outlets,
  ]
  const scopedOutlets = lockedOutletId
    ? outlets.filter((o) => o.id === lockedOutletId)
    : allOutletsWithSS

  // OPEX & waste mengacu ke Laba Rugi / Buku Kas (OPEX): angka RPC ringkasan
  // tidak memuat gaji & bonus HR. Dihitung di luar cache harian RPC karena gaji
  // bulan berjalan diprorata per hari. Dipakai untuk peran keuangan maupun mitra
  // yang terkunci pada 1 outlet miliknya (hanya total angka agregat yang dikirim).
  const pakaiAcuan =
    filter.source === 'all' &&
    filter.outletId !== 'ss-online' &&
    filter.outletId !== 'PUSAT' &&
    diffDays(filter.from, filter.to) <= BATAS_HARI_ACUAN &&
    (hasKeuanganRole || Boolean(isReadOnly && lockedOutletId && filter.outletId === lockedOutletId))

  const acuanLabaRugi = async (f: PeriodFilterValue) => {
    if (!pakaiAcuan) return null
    try {
      const sertakanPendapatanLain = !isReadOnly && hasKeuanganRole && f.outletId === 'all'
      const [opex, waste, pendapatanLain] = await Promise.all([
        hitungOpexLabaRugi(f, outlets, { skipRoleCheck: true }),
        hitungWastePeriode(serviceSupabase, f),
        sertakanPendapatanLain ? hitungPendapatanLainPeriode(serviceSupabase, f) : Promise.resolve(0),
      ])
      return { opex: opex.total, opexPusat: opex.pusat, waste, pendapatanLain }
    } catch (err) {
      console.error('[owner-dashboard] OPEX acuan Laba Rugi gagal, memakai angka RPC:', err)
      return null
    }
  }

  const butuhMitraFeeSingle =
    filter.outletId !== 'all' &&
    filter.outletId !== 'ss-online' &&
    filter.outletId !== 'PUSAT'
  const butuhMitraFeeGlobalHo =
    pakaiAcuan &&
    hasKeuanganRole &&
    !isReadOnly &&
    filter.outletId === 'all' &&
    (filter.to >= MANAGEMENT_FEE_OPEX_DEDUCTION_CUTOFF || prevFilter.to >= MANAGEMENT_FEE_OPEX_DEDUCTION_CUTOFF)
  const butuhMitraFee = butuhMitraFeeSingle || butuhMitraFeeGlobalHo

  // 4. Run Fast Aggregations in parallel (semua agregasi di PostgreSQL via RPC)
  // allSettled: kegagalan satu periode tidak boleh menjatuhkan seluruh halaman
  // jadi error 500 seperti sebelumnya. Acuan Laba Rugi ikut berjalan bersamaan
  // (tidak pernah melempar) supaya tidak menambah waktu tunggu.
  const [curRes, prevRes, curAcuan, prevAcuan, mitraInvestments] = await Promise.all([
    getOwnerDashboardDataFast(filter, scopedOutlets, callerScope).then(
      (value) => ({ status: 'fulfilled' as const, value }),
      (reason) => ({ status: 'rejected' as const, reason }),
    ),
    getOwnerDashboardDataFast(prevFilter, scopedOutlets, callerScope).then(
      (value) => ({ status: 'fulfilled' as const, value }),
      (reason) => ({ status: 'rejected' as const, reason }),
    ),
    acuanLabaRugi(filter),
    acuanLabaRugi(prevFilter),
    butuhMitraFee
      ? ambilInvestasiMitraServer().catch((err) => {
          console.error('[owner-dashboard] gagal memuat investasi mitra untuk fee 3%:', err)
          return {}
        })
      : Promise.resolve({}),
  ])
  if (curRes.status === 'rejected') {
    console.error('[owner-dashboard] gagal memuat periode utama:', curRes.reason)
    return <DashboardLoadError />
  }
  const curData = curRes.value
  // Periode pembanding gagal → dashboard tetap tampil, hanya tanpa ▲▼%.
  const comparisonUnavailable = prevRes.status === 'rejected'
  if (comparisonUnavailable) {
    console.error('[owner-dashboard] gagal memuat periode pembanding:', prevRes.reason)
  }
  const prevData = prevRes.status === 'fulfilled'
    ? prevRes.value
    : { kpiRows: [], menuRows: [], totalCogs: 0, totalOpex: 0, totalCogsOpex: 0 }

  const curHoFeeOffset =
    butuhMitraFeeGlobalHo && curAcuan
      ? applyHoOpexManagementFeeOffset(
          curAcuan.opexPusat,
          computeMitraManagementFees({
            salesRows: curData.kpiRows,
            outlets: allOutletsWithSS,
            investments: mitraInvestments,
            periodFrom: filter.from,
            periodTo: filter.to,
          }).totalFeeForHoOpex,
        )
      : null
  const prevHoFeeOffset =
    butuhMitraFeeGlobalHo && prevAcuan
      ? applyHoOpexManagementFeeOffset(
          prevAcuan.opexPusat,
          computeMitraManagementFees({
            salesRows: prevData.kpiRows,
            outlets: allOutletsWithSS,
            investments: mitraInvestments,
            periodFrom: prevFilter.from,
            periodTo: prevFilter.to,
          }).totalFeeForHoOpex,
        )
      : null

  const curOpex = curAcuan
    ? Math.max(0, curAcuan.opex - (curHoFeeOffset?.appliedDeduction ?? 0))
    : curData.totalOpex
  // Pembanding hanya sah bila kedua periode memakai rumus yang sama; kalau
  // tidak, ▲▼% OPEX dan Laba Bersih disembunyikan (bukan dihitung dari nol).
  const pembandingSepadan = curAcuan ? Boolean(prevAcuan) : true
  const prevOpex = curAcuan
    ? Math.max(0, (prevAcuan?.opex ?? 0) - (prevHoFeeOffset?.appliedDeduction ?? 0))
    : prevData.totalOpex
  const curWaste = curAcuan?.waste ?? 0
  const prevWaste = curAcuan ? (prevAcuan?.waste ?? 0) : 0
  const curPendapatanLain = curAcuan?.pendapatanLain ?? 0
  const prevPendapatanLain = curAcuan ? (prevAcuan?.pendapatanLain ?? 0) : 0
  // Margin pasokan bahan mitra: Laba Rugi Global mengakuinya sebagai pendapatan
  // pusat (HPP mitra di kartu COGS sudah ber-markup 10%). Hanya saat semua
  // outlet digabung — di situ kedua kantongnya sama-sama ada di layar.
  const akuiMargin = hasKeuanganRole && filter.outletId === 'all'
  const curMarginMitra = akuiMargin ? Number((curData as any).totalMitraMarkup || 0) : 0
  const prevMarginMitra = akuiMargin ? Number((prevData as any).totalMitraMarkup || 0) : 0

  // Beban Management Fee 3%:
  // - Saat memfilter 1 outlet kemitraan: mengurangi Laba Bersih Mitra (-3%).
  // - Saat Global (semua outlet): curOpex sudah dipotong Fee 3% untuk OPEX Head Office,
  //   sehingga sisi beban unit kemitraan (-appliedDeduction) dipasangkan di sini agar Laba Bersih Global tetap 1:1 tanpa duplikasi.
  const curMgmtFee = butuhMitraFeeSingle
    ? computeSingleMitraManagementFee({
        outletId: filter.outletId,
        periodFrom: filter.from,
        periodTo: filter.to,
        kpiRows: curData.kpiRows,
        outlets,
        investments: mitraInvestments,
      })
    : (curHoFeeOffset?.appliedDeduction ?? 0)
  const prevMgmtFee = butuhMitraFeeSingle
    ? computeSingleMitraManagementFee({
        outletId: prevFilter.outletId,
        periodFrom: prevFilter.from,
        periodTo: prevFilter.to,
        kpiRows: prevData.kpiRows,
        outlets,
        investments: mitraInvestments,
      })
    : (prevHoFeeOffset?.appliedDeduction ?? 0)

  const buyOneGetOne = curData.buyOneGetOne || { transactions: 0, giftUnits: 0 }
  // menu_rows sudah include dalam respons RPC masing-masing periode
  const menuSales = curData.menuRows
  const prevMenuSales = prevData.menuRows

  const daysCount = diffDays(filter.from, filter.to)
  const leaderboard = buildLeaderboard(curData.kpiRows, prevData.kpiRows, daysCount)

  // 5. Send pre-computed data to Client View
  return (
    <OwnerDashboardView
      filter={filter}
      outlets={scopedOutlets}
      lockedOutletId={lockedOutletId}
      isReadOnly={isReadOnly}
      role={profile?.role}
      curKpiRows={curData.kpiRows}
      prevKpiRows={prevData.kpiRows}
      hourlyRows={curData.hourlyRows}
      menuRows={menuSales}
      prevMenuRows={prevMenuSales}
      leaderboard={leaderboard}
      curCogs={curData.totalCogs}
      prevCogs={prevData.totalCogs}
      curOpex={curOpex}
      prevOpex={prevOpex}
      curCogsOpex={curData.totalCogs + curOpex}
      prevCogsOpex={prevData.totalCogs + prevOpex}
      curWaste={curWaste}
      prevWaste={prevWaste}
      curMarginMitra={curMarginMitra}
      prevMarginMitra={prevMarginMitra}
      curPendapatanLain={curPendapatanLain}
      prevPendapatanLain={prevPendapatanLain}
      curMgmtFee={curMgmtFee}
      prevMgmtFee={prevMgmtFee}
      curHoFeeDeduction={curHoFeeOffset?.appliedDeduction ?? 0}
      opexAcuanLabaRugi={Boolean(curAcuan)}
      pembandingLabaSepadan={pembandingSepadan}
      cogsBreakdown={{ cogs: curData.totalCogs, opex: curOpex }}
      buyOneGetOne={buyOneGetOne}
      lastUpdated={curData.fetchedAt}
      isCached={curData.isCached}
      comparisonUnavailable={comparisonUnavailable}
    />
  )
}
