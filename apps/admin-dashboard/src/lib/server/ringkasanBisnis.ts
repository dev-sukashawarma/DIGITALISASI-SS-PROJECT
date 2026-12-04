// @ts-nocheck
// Hanya untuk kode server. Sengaja tanpa paket `server-only` (phantom dependency).
//
// Pemuat angka halaman Ringkasan Bisnis (/dashboard/owner). Dipindah APA ADANYA dari
// app/dashboard/owner/page.tsx supaya alat MCP Hermes `ringkasan_bisnis` memakai
// fungsi yang sama dengan layarnya. Halaman memanggil fungsi ini dengan sesi login;
// alat MCP dengan service role (cakupan penuh, sama dengan peran keuangan di layar).
import { previousRange, diffDays } from '@/lib/period'
import { buildLeaderboard } from '@/lib/leaderboard'
import { isTestOutlet } from '@/lib/outletFilters'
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
import type { PeriodFilterValue, Outlet } from '@/lib/types'

/** Di atas ini, hitungan acuan Laba Rugi terlalu berat untuk halaman pendaratan. */
export const BATAS_HARI_ACUAN = 62

/** Kolom outlet yang dibaca halaman Ringkasan Bisnis. */
export const KOLOM_OUTLET_RINGKASAN =
  'id, slug, name, address, lat, lng, type, is_active, status, nonaktif_at, marquee_warning_threshold'

/** Outlet tanpa outlet tes + "SS ONLINE" semu di depan; dikunci ke satu outlet untuk mitra. */
export function susunOutletRingkasan(allOutletsRaw: Outlet[] | null | undefined, lockedOutletId: string | null) {
  const outlets = (allOutletsRaw ?? []).filter((o) => !isTestOutlet(o))
  const allOutletsWithSS = [
    { id: 'ss-online', name: 'SS ONLINE', type: 'online', ...SS_ONLINE_STATUS_TUTUP } as any,
    ...outlets,
  ]
  const scopedOutlets = lockedOutletId
    ? outlets.filter((o) => o.id === lockedOutletId)
    : allOutletsWithSS
  return { outlets, allOutletsWithSS, scopedOutlets }
}

export interface OpsiRingkasanBisnis {
  filter: PeriodFilterValue
  /** Outlet tanpa outlet tes (hasil susunOutletRingkasan). */
  outlets: Outlet[]
  allOutletsWithSS: Outlet[]
  scopedOutlets: Outlet[]
  /**
   * Pemuat data RPC per periode. Halaman: muatDataRingkasanBisnis(f, o, callerScope)
   * (sesi login); alat MCP: muatDataRingkasanBisnis(f, o, cakupan service role).
   */
  muatData: (filter: PeriodFilterValue, outlets: Outlet[]) => Promise<any>
  /** Klien service role (waste & pendapatan lain-lain). */
  serviceSupabase: any
  hasKeuanganRole: boolean
  isReadOnly: boolean
  lockedOutletId: string | null
  /**
   * Alat MCP (tanpa sesi login, sudah diautentikasi kunci Hermes): data prorata OPEX dibaca
   * langsung, tanpa cek peran Server Action. Halaman tidak mengisi ini.
   */
  opexTanpaSesi?: boolean
}

/**
 * Angka-angka yang dikirim halaman ke OwnerDashboardView (tanpa filter/outlet/role).
 * `ok: false` = periode utama gagal dimuat (halaman menampilkan DashboardLoadError).
 */
export async function muatRingkasanBisnis(o: OpsiRingkasanBisnis) {
  const { filter, outlets, allOutletsWithSS, scopedOutlets, muatData, serviceSupabase, hasKeuanganRole, isReadOnly, lockedOutletId, opexTanpaSesi } = o
  const prevFilter: PeriodFilterValue = {
    ...filter,
    ...previousRange({ from: filter.from, to: filter.to }),
  }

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
        hitungOpexLabaRugi(f, outlets, opexTanpaSesi ? { skipRoleCheck: true, tanpaSesi: true } : { skipRoleCheck: true }),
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
    muatData(filter, scopedOutlets).then(
      (value) => ({ status: 'fulfilled' as const, value }),
      (reason) => ({ status: 'rejected' as const, reason }),
    ),
    muatData(prevFilter, scopedOutlets).then(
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
    return { ok: false as const, reason: curRes.reason }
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

  return {
    ok: true as const,
    data: {
      curKpiRows: curData.kpiRows,
      prevKpiRows: prevData.kpiRows,
      hourlyRows: curData.hourlyRows,
      menuRows: menuSales,
      prevMenuRows: prevMenuSales,
      leaderboard,
      curCogs: curData.totalCogs,
      prevCogs: prevData.totalCogs,
      curOpex,
      prevOpex,
      curCogsOpex: curData.totalCogs + curOpex,
      prevCogsOpex: prevData.totalCogs + prevOpex,
      curWaste,
      prevWaste,
      curMarginMitra,
      prevMarginMitra,
      curPendapatanLain,
      prevPendapatanLain,
      curMgmtFee,
      prevMgmtFee,
      curHoFeeDeduction: curHoFeeOffset?.appliedDeduction ?? 0,
      opexAcuanLabaRugi: Boolean(curAcuan),
      pembandingLabaSepadan: pembandingSepadan,
      cogsBreakdown: { cogs: curData.totalCogs, opex: curOpex },
      buyOneGetOne,
      lastUpdated: curData.fetchedAt,
      isCached: curData.isCached,
      comparisonUnavailable,
    },
  }
}

export type DataRingkasanBisnis = Extract<Awaited<ReturnType<typeof muatRingkasanBisnis>>, { ok: true }>['data']
