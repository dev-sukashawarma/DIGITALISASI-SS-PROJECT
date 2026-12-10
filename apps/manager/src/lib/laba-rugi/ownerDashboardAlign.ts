import type { SalesSource, SalesSummaryRow } from '@/lib/laba-rugi/types'
import { isTestOutlet } from '@/lib/laba-rugi/outletFilters'
import { isInScope, mitraOutletIds, type OutletOwnershipInput } from '@/lib/laba-rugi/outletOwnership'
import { calculateMitraBepStatus, resolveMitraPolicy } from '@/lib/laba-rugi/mitraPolicy'
import { rentangClosingTepat } from '@/lib/laba-rugi/closing/terapkanClosingOpex'

export interface PlatformSettlementLite {
  outlet_id: string
  platform: string | null
  tanggal: string
  commission?: number | null
  promo_merchant?: number | null
  omzet_kotor?: number | null
  trx_count?: number | null
}

export interface MitraInvestmentPolicyInput {
  outlet_id: string
  nilai_investasi?: number | null
  tanggal_mulai?: string | null
  omzet_historis?: number | null
  transfer_historis?: number | null
  persentase_bagi_hasil?: number | null
  management_fee?: number | null
  isBep?: boolean
  transfers?: { bulan?: string | null; nominal?: number | null }[]
}

export function normalizeSettlementPlatform(src: string | null | undefined): string {
  const s = (src || '').toLowerCase()
  if (s.includes('gofood') || s.includes('gojek')) return 'gofood'
  if (s.includes('grab')) return 'grabfood'
  if (s.includes('shopee')) return 'shopeefood'
  if (s.includes('tiktok')) return 'tiktokgo'
  return s
}

/**
 * Memecah rentang tanggal `YYYY-MM-DD` menjadi potongan berurutan maksimal `maxDays` hari
 * (inklusif, tanpa tumpang tindih dan tanpa tanggal hilang) agar query view agregat
 * `sales_daily_scoped` tidak pernah menyentuh `statement_timeout` PostgreSQL pada rentang 1 bulan.
 */
export function splitDateRangeChunks(
  from: string,
  to: string,
  maxDays = 10,
): { from: string; to: string }[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
    return [{ from, to }]
  }
  const DAY_MS = 86_400_000
  const startMs = Date.parse(`${from}T00:00:00Z`)
  const endMs = Date.parse(`${to}T00:00:00Z`)
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return [{ from, to }]
  }
  const stepDays = Math.max(1, Math.floor(maxDays))
  const chunks: { from: string; to: string }[] = []
  for (let cur = startMs; cur <= endMs; ) {
    const chunkEnd = Math.min(endMs, cur + (stepDays - 1) * DAY_MS)
    chunks.push({
      from: new Date(cur).toISOString().slice(0, 10),
      to: new Date(chunkEnd).toISOString().slice(0, 10),
    })
    cur = chunkEnd + DAY_MS
  }
  return chunks
}

/**
 * Menyelaraskan potongan promo merchant satu baris harian `sales_daily_scoped` dengan
 * `platform_settlements` & aturan Rangkuman Penjualan (`posReportKpi.ts`):
 * - GoFood, ShopeeFood, GrabFood: memakai `promo_merchant` dari settlement bila tersedia;
 *   fallback ke `total_deductions` kasir bila settlement tanggal tersebut belum diunggah.
 * - TikTok Go: voucher pada POS (`promo_subsidy`) adalah 100% subsidi platform TikTok
 *   (bukan beban merchant), sehingga `total_deductions` memakai `promo_merchant` settlement
 *   bila tersedia atau `0` bila belum ada settlement, sambil menjaga Omzet Kotor tetap utuh.
 */
export function reconcileRowPromoWithSettlement(
  plat: string,
  key: string,
  omzet: number,
  totalDed: number,
  settlementPromoMap: Map<string, number>,
): { omzet: number; total_deductions: number } {
  const safeOmzet = Number(omzet) || 0
  const safeDed = Number(totalDed) || 0

  if (plat === 'tiktokgo') {
    const settlementPromo = settlementPromoMap.has(key) ? (settlementPromoMap.get(key) || 0) : 0
    const rawGross = safeOmzet + safeDed
    return {
      omzet: Math.max(0, rawGross - settlementPromo),
      total_deductions: settlementPromo,
    }
  }

  if (
    settlementPromoMap.has(key) &&
    (plat === 'gofood' || plat === 'shopeefood' || plat === 'grabfood')
  ) {
    const settlementPromo = settlementPromoMap.get(key) || 0
    const rawGross = safeOmzet + safeDed
    return {
      omzet: Math.max(0, rawGross - settlementPromo),
      total_deductions: settlementPromo,
    }
  }

  return {
    omzet: safeOmzet,
    total_deductions: safeDed,
  }
}

/** Normalisasi baris per jam dari RPC (tahan terhadap alias lama `hourly_omzet` maupun baru `omzet`). */
export function normalizeRpcHourlyRow(h: any): { sales_hour: number; omzet: number; order_count: number } {
  return {
    sales_hour: Number(h?.sales_hour ?? 0),
    omzet: Number(h?.omzet ?? h?.hourly_omzet ?? 0) || 0,
    order_count: Number(h?.order_count ?? h?.hourly_order_count ?? 0) || 0,
  }
}

/** Normalisasi baris menu dari RPC (tahan terhadap alias lama `total_qty` maupun baru `qty`). */
export function normalizeRpcMenuRow(r: any): { menu_name: string; qty: number; revenue: number } {
  return {
    menu_name: String(r?.menu_name ?? ''),
    qty: Number(r?.qty ?? r?.total_qty ?? 0) || 0,
    revenue: Number(r?.revenue ?? 0) || 0,
  }
}

/**
 * Rekonsiliasi baris KPI penjualan POS/Food Apps dengan `platform_settlements`,
 * identik 1:1 dengan `useSalesDaily.ts` pada halaman Laba Rugi (`ProfitView`) dan
 * Rangkuman Penjualan (`posReportKpi.ts`):
 * - `platform_fee` diisi dari `commission` settlement resmi.
 * - GoFood, ShopeeFood, GrabFood, dan TikTok Go diselaraskan ke `promo_merchant` settlement
 *   (dengan TikTok Go default 0 untuk subsidi voucher platform) sambil menjaga Omzet Kotor utuh.
 */
/** Platform settlement (hasil `normalizeSettlementPlatform`) → `sales_source` baris penjualan. */
const SUMBER_DARI_PLATFORM: Record<string, SalesSource> = {
  gofood: 'gofood',
  grabfood: 'grabfood',
  shopeefood: 'shopeefood',
  tiktokgo: 'tiktok',
}

/**
 * Settlement resmi yang TIDAK punya baris penjualan POS pada outlet × platform × tanggal
 * yang sama (pesanan tak diinput kasir, atau diinput di channel lain). Dulu settlement
 * seperti ini dibuang diam-diam — komisi, promo, DAN omzetnya hilang dari laporan
 * (contoh: Sawangan ShopeeFood 30 Sep 2026, 5 trx Rp435.000, tanpa satu pun pesanan POS).
 *
 * Baris yang dihasilkan memakai angka settlement apa adanya: omzet kotor settlement
 * diperlakukan seperti omzet POS (lalu promo dipotong lewat aturan yang sama dengan
 * `reconcileRowPromoWithSettlement`), komisi menjadi `platform_fee`, `trx_count`
 * menjadi jumlah order.
 *
 * @param kunciTerpakai kunci `outlet__platform__tanggal` yang sudah punya baris POS.
 * @param sumber filter `sales_source` laporan ('all' = semua).
 */
export function barisSettlementTanpaPesanan(
  settlements: PlatformSettlementLite[],
  kunciTerpakai: Set<string>,
  sumber: string = 'all',
  namaOutlet: (outletId: string) => string = () => '',
): SalesSummaryRow[] {
  const perKunci = new Map<string, { outlet_id: string; tanggal: string; plat: string; gross: number; komisi: number; promo: number | null; trx: number }>()
  for (const s of settlements) {
    if (!s?.outlet_id || !s?.tanggal || isTestOutlet(s.outlet_id)) continue
    const plat = normalizeSettlementPlatform(s.platform)
    if (!SUMBER_DARI_PLATFORM[plat]) continue
    const key = `${s.outlet_id}__${plat}__${s.tanggal}`
    if (kunciTerpakai.has(key)) continue
    const cur = perKunci.get(key) ?? { outlet_id: s.outlet_id, tanggal: s.tanggal, plat, gross: 0, komisi: 0, promo: null, trx: 0 }
    cur.gross += Number(s.omzet_kotor) || 0
    cur.komisi += Number(s.commission) || 0
    cur.trx += Number(s.trx_count) || 0
    if (s.promo_merchant !== null && s.promo_merchant !== undefined) {
      cur.promo = (cur.promo ?? 0) + Math.max(0, Number(s.promo_merchant) || 0)
    }
    perKunci.set(key, cur)
  }

  const hasil: SalesSummaryRow[] = []
  for (const [key, v] of perKunci) {
    const salesSource = SUMBER_DARI_PLATFORM[v.plat]
    if (sumber !== 'all' && sumber !== salesSource) continue
    const promoMap = new Map<string, number>()
    if (v.promo !== null) promoMap.set(key, v.promo)
    const reconciled = reconcileRowPromoWithSettlement(v.plat, key, v.gross, 0, promoMap)
    hasil.push({
      outlet_id: v.outlet_id,
      outlet_name: namaOutlet(v.outlet_id),
      sales_source: salesSource,
      sales_date: v.tanggal,
      omzet: reconciled.omzet,
      jumlah_order_completed: v.trx,
      jumlah_order_all: v.trx,
      total_deductions: reconciled.total_deductions,
      platform_fee: v.komisi,
    })
  }
  return hasil
}

export function reconcilePosKpiRowsWithSettlements(
  posRows: SalesSummaryRow[],
  settlements: PlatformSettlementLite[],
  opsi: { sumber?: string; namaOutlet?: (outletId: string) => string } = {},
): SalesSummaryRow[] {
  const settlementCommissionMap = new Map<string, number>()
  const settlementPromoMap = new Map<string, number>()

  for (const s of settlements) {
    if (!s?.outlet_id || !s?.tanggal) continue
    const plat = normalizeSettlementPlatform(s.platform)
    const key = `${s.outlet_id}__${plat}__${s.tanggal}`
    settlementCommissionMap.set(key, (settlementCommissionMap.get(key) || 0) + (Number(s.commission) || 0))
    if (s.promo_merchant !== null && s.promo_merchant !== undefined) {
      settlementPromoMap.set(
        key,
        (settlementPromoMap.get(key) || 0) + Math.max(0, Number(s.promo_merchant) || 0),
      )
    }
  }

  const posBersih = posRows.filter((r) => !isTestOutlet(r.outlet_id) && !isTestOutlet(r.outlet_name))
  const kunciTerpakai = new Set(
    posBersih.map((r) => `${r.outlet_id}__${normalizeSettlementPlatform(r.sales_source)}__${r.sales_date}`),
  )
  const yatim = barisSettlementTanpaPesanan(settlements, kunciTerpakai, opsi.sumber ?? 'all', opsi.namaOutlet)

  const hasil = posBersih
    .map((r) => {
      const plat = normalizeSettlementPlatform(r.sales_source)
      const key = `${r.outlet_id}__${plat}__${r.sales_date}`
      const platformFee = settlementCommissionMap.get(key) || 0
      const reconciled = reconcileRowPromoWithSettlement(
        plat,
        key,
        Number(r.omzet) || 0,
        Number(r.total_deductions) || 0,
        settlementPromoMap,
      )

      return {
        ...r,
        sales_source: r.sales_source as SalesSource,
        omzet: reconciled.omzet,
        total_deductions: reconciled.total_deductions,
        platform_fee: platformFee,
      }
    })
  return [...hasil, ...yatim]
}

/**
 * Menghitung beban Management Fee Mitra (3% dari Gross Sales untuk outlet belum BEP
 * mulai September 2026) saat halaman Ringkasan Bisnis difilter ke 1 outlet Mitra,
 * identik 1:1 dengan `ProfitView.tsx` (`managementFeeData` & `outletBreakdown.mgmtFee`).
 * Saat `outletId === 'all'`, bernilai 0 karena penerimaan pusat (+3%) dan beban mitra (-3%)
 * saling meniadakan dalam cakupan gabungan.
 */
export function computeSingleMitraManagementFee(params: {
  outletId: string
  periodFrom: string
  periodTo: string
  kpiRows: SalesSummaryRow[]
  outlets: OutletOwnershipInput[]
  investments: Record<string, MitraInvestmentPolicyInput>
}): number {
  const { outletId, periodFrom, periodTo, kpiRows, outlets, investments } = params
  if (!outletId || outletId === 'all' || outletId === 'ss-online' || outletId === 'PUSAT') {
    return 0
  }

  const mitraIds = mitraOutletIds(outlets, investments)
  if (!mitraIds.has(outletId)) {
    return 0
  }

  const abaikanTanggalMulai = rentangClosingTepat(periodFrom, periodTo)
  const cutoffDates = new Map<string, string>()
  if (!abaikanTanggalMulai) {
    for (const [id, inv] of Object.entries(investments)) {
      if (inv?.tanggal_mulai) cutoffDates.set(id, inv.tanggal_mulai)
    }
  }

  const outletSales = kpiRows.filter(
    (r) =>
      r.outlet_id === outletId &&
      !isTestOutlet(r.outlet_id) &&
      isInScope('mitra', outletId, mitraIds, r.sales_date, cutoffDates),
  )

  const gross = outletSales.reduce(
    (sum, r) => sum + (Number(r.omzet) || 0) + (Number(r.total_deductions) || 0),
    0,
  )

  const inv = investments[outletId]
  const bepInfo = calculateMitraBepStatus(inv as any, outletId, periodFrom, inv?.isBep)
  const policy = resolveMitraPolicy({
    outletId: outletId,
    periodFrom,
    isBep: bepInfo.isBep,
    legacyProfitSharingPct: inv?.persentase_bagi_hasil ?? undefined,
    legacyManagementFee: inv?.management_fee ?? undefined,
  })

  return policy.managementFeePct > 0 ? Math.round((gross * policy.managementFeePct) / 100) : 0
}

/**
 * Menghitung Laba Bersih (Net) di halaman Ringkasan Bisnis (`KpiCards.tsx`)
 * sehingga identik 1:1 dengan `computeCompanyProfit` di halaman Laba Rugi Global
 * maupun Laba Bersih 1 outlet (Internal / Mitra).
 */
export function computeOwnerNetProfit(params: {
  netMasuk: number
  totalCogsOpex: number
  waste?: number
  marginMitra?: number
  pendapatanLain?: number
  mgmtFee?: number
}): number {
  const {
    netMasuk,
    totalCogsOpex,
    waste = 0,
    marginMitra = 0,
    pendapatanLain = 0,
    mgmtFee = 0,
  } = params
  return netMasuk - totalCogsOpex - waste + marginMitra + pendapatanLain - mgmtFee
}
