// @ts-nocheck
'use server'

import { cookies } from 'next/headers'
import { unstable_cache, updateTag, revalidatePath } from 'next/cache'
import { createServiceClient } from '@/lib/supabase/server'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import type { PeriodFilterValue, SalesSource, SalesSummaryRow, Outlet } from '@/lib/types'
import type { SalesHourlyRow } from '@/hooks/useSalesHourly'
import type { PettyCashTransaction, DailyPettyCashSummary } from '@/components/owner/PettyCashReportView'
import type { AttendanceRecordExt } from '@/components/owner/AttendanceReportView'
import { isTestOutlet, TEST_OUTLET_ID } from '@/lib/outletFilters'
import { resolveCallerScope } from '@/lib/server/callerScope'
import { bumpDayGenerations, daysGeneration } from '@/lib/server/dayGenerations'
import { ambilRiwayatHpp, ambilVersiRiwayatHpp, buatPenerapRiwayat } from '@/lib/hpp/riwayatHpp'
import { clearOpexLabaRugiMemo } from '@/lib/server/opexLabaRugi'
import { clearMitraInvestasiServerMemo } from '@/lib/server/mitraInvestasiServer'
import {
  normalizeRpcHourlyRow,
  normalizeRpcMenuRow,
  reconcilePosKpiRowsWithSettlements,
  type PlatformSettlementLite,
} from '@/lib/ownerDashboardAlign'
import {
  DAY_FETCH_CONCURRENCY,
  codeFingerprint,
  eachDateInclusive,
  isDateStr,
  jakartaDate,
  jakartaRangeIso,
  mapWithConcurrency,
  ownerDashboardDayTag,
  planPastChunks,
  splitRangeByToday,
} from '@/lib/ownerDashboardCache'

/* Memo singkat untuk bagian "hari ini": beberapa tab/pengguna yang me-refresh
 * dalam 10 detik yang sama berbagi satu query ke database. Sengaja bukan
 * unstable_cache — cache Next bersifat stale-while-revalidate, sehingga
 * pembaca pertama setelah kedaluwarsa masih mendapat angka lama. */
const TODAY_MEMO_TTL_MS = 10_000
const PAST_CHUNK_MEMO_TTL_MS = 3600_000
const MAX_PAST_CHUNK_MEMO_ENTRIES = 1500
const PREPARED_PAST_TTL_MS = 300_000
const MAX_PREPARED_MEMO_ENTRIES = 48
const HPP_MEMO_TTL_MS = 60_000

const todayMemo = new Map<string, { at: number; promise: Promise<any> }>()
const pastChunkMemo = new Map<string, { at: number; promise: Promise<any> }>()
const ownerPreparedMemo = new Map<string, { expiresAt: number; promise: Promise<any> }>()
let hppVersionMemo: { at: number; promise: Promise<string> } | null = null
let hppRiwayatMemo: { at: number; promise: Promise<any[]> } | null = null

function getCachedHppVersion(supabase: any): Promise<string> {
  if (hppVersionMemo && Date.now() - hppVersionMemo.at < HPP_MEMO_TTL_MS) {
    return hppVersionMemo.promise
  }
  const promise = ambilVersiRiwayatHpp(supabase).catch(() => 'unknown')
  hppVersionMemo = { at: Date.now(), promise }
  return promise
}

function getCachedRiwayatHpp(supabase: any): Promise<any[]> {
  if (hppRiwayatMemo && Date.now() - hppRiwayatMemo.at < HPP_MEMO_TTL_MS) {
    return hppRiwayatMemo.promise
  }
  const promise = ambilRiwayatHpp(supabase)
  hppRiwayatMemo = { at: Date.now(), promise }
  promise.catch(() => {
    if (hppRiwayatMemo?.promise === promise) hppRiwayatMemo = null
  })
  return promise
}

function cleanItemName(name: string) {
  if (!name) return ''
  return name.trim()
}

/** Ringkasan hadiah B1G1 untuk kartu Ringkasan Bisnis.
 * Reward disimpan sebagai order_item tersendiri agar jumlah porsi yang keluar
 * tetap akurat, sedangkan omzet tetap hanya berasal dari baris berbayar.
 */
export async function getBuyOneGetOneSummary(filter: PeriodFilterValue) {
  if (filter.outletId === 'ss-online' || (filter.source !== 'all' && filter.source.toLowerCase() !== 'pos')) {
    return { transactions: 0, giftUnits: 0 }
  }

  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: () => {}
  })
  const fromStart = new Date(`${filter.from}T00:00:00.000+07:00`).toISOString()
  const toEnd = new Date(`${filter.to}T23:59:59.999+07:00`).toISOString()
  const orders: any[] = []
  let offset = 0
  const pageSize = 1000

  while (true) {
    let query = supabase
      .from('orders')
      .select('id, order_items!inner(quantity, is_promo_reward)')
      .neq('outlet_id', TEST_OUTLET_ID)
      .eq('status', 'completed')
      .eq('order_items.is_promo_reward', true)
      .gte('created_at', fromStart)
      .lte('created_at', toEnd)
      .range(offset, offset + pageSize - 1)

    if (filter.outletId !== 'all') query = query.eq('outlet_id', filter.outletId)
    const { data, error } = await query
    if (error) throw new Error(`getBuyOneGetOneSummary: ${error.message}`)
    const page = data ?? []
    orders.push(...page)
    if (page.length < pageSize) break
    offset += pageSize
  }

  return {
    transactions: new Set(orders.map((order: any) => order.id)).size,
    giftUnits: orders.reduce(
      (sum: number, order: any) => sum + (order.order_items || []).reduce(
        (itemSum: number, item: any) => itemSum + Number(item.quantity || 0),
        0
      ),
      0
    )
  }
}

async function fetchEcommerceOwnerData(
  supabase: any,
  fromStart: Date,
  toEnd: Date,
  sourceFilter: SalesSource = 'all'
) {
  if (
    sourceFilter !== 'all' &&
    sourceFilter !== 'online' &&
    sourceFilter !== 'tiktok_shop' &&
    sourceFilter !== 'shopee_shop'
  ) {
    return {
      kpiRows: [],
      hourlyRows: [],
      menuRows: [],
      totalCogs: 0,
      totalOpex: 0,
    }
  }

  const fromIso = fromStart.toISOString()
  const toIso = toEnd.toISOString()
  const ecommerceSalesList: any[] = []
  let offset = 0
  const PAGE_SIZE = 1000

  // `order_date` disimpan sebagai tengah malam tiap hari, jadi 1.377 baris hanya
  // punya ~30 timestamp unik (sampai 75 baris kembar dalam satu hari). Mengurut
  // hanya dengan kolom itu membuat paginasi tidak deterministik: tiap halaman
  // adalah query terpisah, dan urutan di dalam kelompok kembar bisa berbeda
  // antar-query, sehingga sebagian baris terhitung dua kali dan sebagian
  // terlewat. `id` unik dipakai sebagai pemecah seri.
  //
  // Query juga dibangun ulang tiap halaman — builder Supabase bersifat mutable,
  // memakai ulang satu instance untuk beberapa `.range()` rapuh.
  const buildEcommerceQuery = () => supabase
    .from('ecommerce_sales')
    .select('id, channel_id, order_id, order_date, total_amount, raw_data, ecommerce_sale_items(id, quantity, price, subtotal, menu_id, menu_items:menu_id(id, name, hpp_override, channel_hpp, is_package, package_items:menu_packages!package_id(quantity, component:menu_items!menu_item_id(id, hpp_override, channel_hpp))))')
    .gte('order_date', fromIso)
    .lte('order_date', toIso)
    .order('order_date', { ascending: true })
    .order('id', { ascending: true })

  while (true) {
    const { data: page, error } = await buildEcommerceQuery().range(offset, offset + PAGE_SIZE - 1)
    if (error) {
      // Lempar, jangan `break`: hasil setengah jadi akan ikut tersimpan di
      // cache per hari selama 1 jam dan angka SS Online diam-diam kurang.
      throw new Error(`fetchEcommerceOwnerData: ${error.message}`)
    }
    if (!page || page.length === 0) break
    ecommerceSalesList.push(...page)
    if (page.length < PAGE_SIZE) break
    offset += PAGE_SIZE
  }

  // HPP per tanggal order (dateStr = tanggal WIB di bawah)
  // Dilewati bila tidak ada penjualan — riwayat HPP di-memo 60 detik agar
  // pembacaan 30-60 potongan hari berbagi 1 kueri saja.
  const penerapHpp = buatPenerapRiwayat(
    [],
    ecommerceSalesList.length > 0 ? await getCachedRiwayatHpp(supabase) : [],
    (n: string) => n
  )

  const kpiMap = new Map<string, SalesSummaryRow & { total_deductions?: number }>()
  const hourMap = new Map<number, SalesHourlyRow>()
  for (let i = 0; i < 24; i++) {
    hourMap.set(i, { sales_hour: i, omzet: 0, jumlah_order_completed: 0 })
  }
  const menuMap = new Map<string, { name: string; qty: number; revenue: number }>()
  let totalCogs = 0

  for (const saleRecord of ecommerceSalesList) {
    const raw = saleRecord.raw_data || {}
    const totalPotongan = Math.abs(Number(raw.total_potongan || raw.admin_fee || raw.discount_amount) || 0)
    const omzetKotor = Number(saleRecord.total_amount) || 0
    const omzetNet = Math.max(0, omzetKotor - totalPotongan)

    const orderMs = new Date(saleRecord.order_date).getTime()
    const wibDate = new Date(orderMs + 7 * 3600_000)
    const dateStr = Number.isNaN(orderMs) ? '' : wibDate.toISOString().slice(0, 10)
    const hour = Number.isNaN(orderMs) ? 0 : wibDate.getUTCHours()

    const chNorm = (saleRecord.channel_id || '').toLowerCase()
    let salesSource: SalesSource = 'online'
    if (chNorm.includes('tiktok') || chNorm === 'f3305089-b9e4-4b92-95da-14bf6e7fb6d5') {
      salesSource = 'tiktok_shop' as SalesSource
    } else if (chNorm.includes('shopee') || chNorm === 'd68eb5ec-d6bb-4d0a-8758-a2600c8f1584') {
      salesSource = 'shopee_shop' as SalesSource
    }

    if (sourceFilter !== 'all' && salesSource !== sourceFilter) {
      continue
    }

    const kpiKey = `ss-online|${salesSource}|${dateStr}`
    const existingKpi = kpiMap.get(kpiKey) || {
      outlet_id: 'ss-online',
      outlet_name: 'SS ONLINE',
      sales_source: salesSource,
      sales_date: dateStr,
      omzet: 0,
      jumlah_order_completed: 0,
      jumlah_order_all: 0,
      total_deductions: 0
    }
    existingKpi.omzet += omzetNet
    existingKpi.jumlah_order_completed += 1
    existingKpi.jumlah_order_all += 1
    existingKpi.total_deductions = (existingKpi.total_deductions || 0) + totalPotongan
    kpiMap.set(kpiKey, existingKpi)

    const curHour = hourMap.get(hour) || { sales_hour: hour, omzet: 0, jumlah_order_completed: 0 }
    curHour.omzet += omzetKotor
    curHour.jumlah_order_completed += 1
    hourMap.set(hour, curHour)

    let orderQty = 0
    const pHppHari = penerapHpp.untuk(dateStr)
    for (const item of (saleRecord.ecommerce_sale_items || [])) {
      const menuName = item.menu_items?.name || 'Unknown Menu'
      const cleanName = cleanItemName(menuName) || menuName
      const qty = Number(item.quantity) || 0
      orderQty += qty
      const revenue = Number(item.subtotal) || (Number(item.price) * qty) || 0

      const curMenu = menuMap.get(cleanName) || { name: cleanName, qty: 0, revenue: 0 }
      curMenu.qty += qty
      curMenu.revenue += revenue
      menuMap.set(cleanName, curMenu)

      const mi = item.menu_items ? pHppHari.terapkan(item.menu_items) : item.menu_items
      let itemHpp = 0
      if (mi) {
        let channelHppVal: number | null = null
        if (mi.channel_hpp && typeof mi.channel_hpp === 'object') {
          channelHppVal = mi.channel_hpp.ss_online ?? mi.channel_hpp.tiktok_shop ?? mi.channel_hpp.shopee_shop ?? mi.channel_hpp[chNorm] ?? null
        }
        if (channelHppVal !== null && channelHppVal !== undefined && Number(channelHppVal) > 0) {
          itemHpp = Number(channelHppVal)
        } else if (mi.hpp_override !== null && mi.hpp_override !== undefined && Number(mi.hpp_override) > 0) {
          itemHpp = Number(mi.hpp_override)
        } else if (mi.is_package && Array.isArray(mi.package_items)) {
          itemHpp = mi.package_items.reduce((sum: number, pkg: any) => {
            const comp = pkg.component ? pHppHari.terapkan(pkg.component) : pkg.component
            const compHpp = Number(comp?.hpp_override || 0)
            const pQty = Number(pkg.quantity || 1)
            return sum + compHpp * pQty
          }, 0)
        }
      }
      totalCogs += qty * itemHpp
    }
    existingKpi.total_qty = (existingKpi.total_qty || 0) + orderQty
  }

  return {
    kpiRows: Array.from(kpiMap.values()),
    hourlyRows: Array.from(hourMap.values()).sort((a, b) => a.sales_hour - b.sales_hour),
    menuRows: Array.from(menuMap.values()),
    totalCogs,
    totalOpex: 0,
  }
}

export async function getOwnerDashboardData(filter: PeriodFilterValue, outlets: Outlet[]) {
  return getOwnerDashboardDataFast(filter, outlets)
}

/** Tombol "Segarkan Data": buang SELURUH cache Ringkasan Bisnis (semua tanggal).
 * Sengaja TIDAK dipanggil dari listener realtime — dulu tiap order baru
 * menghapus cache semua hari lampau, sehingga cache praktis tak pernah terpakai
 * dan tiap refresh menghitung ulang seluruh rentang sampai timeout (8 dtk). */
export async function revalidateOwnerDashboardCache(range?: { from: string; to: string }) {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({ getAll: () => cookieStore.getAll(), setAll: () => {} })
  const userId = await getVerifiedUserId(supabase)
  if (!userId) return
  // updateTag = kedaluwarsa seketika (bukan stale-while-revalidate), jadi
  // render berikutnya pasti membaca angka terbaru dari database.
  // Dengan `range`, hanya tanggal yang sedang dilihat yang dibuang — pengguna
  // lain yang melihat rentang berbeda tidak ikut kehilangan cache-nya.
  const dates = range && isDateStr(range.from) && isDateStr(range.to)
    ? eachDateInclusive(range.from, range.to)
    : null
  if (dates && dates.length <= 400) {
    for (const d of dates) updateTag(ownerDashboardDayTag(d))
    bumpDayGenerations(dates)
  } else {
    updateTag('owner-dashboard')
  }
  todayMemo.clear()
  pastChunkMemo.clear()
  ownerPreparedMemo.clear()
  hppVersionMemo = null
  hppRiwayatMemo = null
  clearOpexLabaRugiMemo()
  clearMitraInvestasiServerMemo()
  revalidatePath('/dashboard/owner')
  revalidatePath('/dashboard/mitra')
}

/** Dipanggil listener realtime saat order hari LAMPAU berubah (void/batal
 * belakangan): cukup buang cache tanggal itu saja. Order hari ini tidak perlu
 * ini — bagian hari ini memang tidak pernah di-cache lama. */
export async function invalidateOwnerDashboardDays(dates: string[]) {
  if (!Array.isArray(dates) || dates.length === 0) return
  // Server Action = endpoint publik; jangan biarkan pengunjung tanpa login
  // memaksa cache dihitung ulang.
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({ getAll: () => cookieStore.getAll(), setAll: () => {} })
  const userId = await getVerifiedUserId(supabase)
  if (!userId) return
  const today = jakartaDate(new Date())
  const valid = Array.from(new Set(dates.filter((d) => isDateStr(d) && d < today))).slice(0, 31)
  for (const d of valid) updateTag(ownerDashboardDayTag(d))
  bumpDayGenerations(valid)
  ownerPreparedMemo.clear()
  clearOpexLabaRugiMemo()
}

/* ── Penggabungan dua potongan periode yang saling lepas (disjoint) ──────
 * Dipakai split-range cache: bagian "hari lampau" (beku, boleh di-cache lama)
 * dijumlahkan dengan bagian "hari ini" (harus selalu segar). Seluruh agregat
 * di sini aditif terhadap rentang tanggal yang tidak beririsan:
 *  - kpi_rows  : kunci (outlet, source, tanggal) — tanggal beda → cukup concat
 *  - hourly    : dijumlahkan per jam
 *  - menu      : dijumlahkan per nama menu
 *  - cogs/opex : jumlah biasa
 *  - bogo_transactions: COUNT(DISTINCT order_id); satu order hanya milik satu
 *    tanggal, jadi jumlah dari dua rentang lepas = distinct count gabungannya.
 */
function sumByKey<T>(rows: T[], key: (r: T) => string | number, fields: string[]) {
  const map = new Map<string | number, any>()
  for (const r of rows) {
    const k = key(r)
    const cur = map.get(k)
    if (!cur) {
      map.set(k, { ...r })
      continue
    }
    for (const f of fields) cur[f] = Number(cur[f] || 0) + Number((r as any)[f] || 0)
  }
  return Array.from(map.values())
}

function mergeSummaryResult(a: any, b: any) {
  if (!a) return b
  if (!b) return a
  const hourlyCombined = [
    ...(a.hourly_rows ?? []).map(normalizeRpcHourlyRow),
    ...(b.hourly_rows ?? []).map(normalizeRpcHourlyRow),
  ]
  const menuCombined = [
    ...(a.menu_rows ?? []).map(normalizeRpcMenuRow),
    ...(b.menu_rows ?? []).map(normalizeRpcMenuRow),
  ]
  return {
    kpi_rows: [...(a.kpi_rows ?? []), ...(b.kpi_rows ?? [])],
    hourly_rows: sumByKey(
      hourlyCombined,
      (r: any) => r.sales_hour,
      ['omzet', 'order_count']
    ).sort((x: any, y: any) => x.sales_hour - y.sales_hour),
    menu_rows: sumByKey(
      menuCombined,
      (r: any) => r.menu_name,
      ['qty', 'revenue']
    ),
    total_cogs:        Number(a.total_cogs ?? 0)        + Number(b.total_cogs ?? 0),
    total_mitra_markup: Number(a.total_mitra_markup ?? 0) + Number(b.total_mitra_markup ?? 0),
    total_opex:        Number(a.total_opex ?? 0)        + Number(b.total_opex ?? 0),
    bogo_transactions: Number(a.bogo_transactions ?? 0) + Number(b.bogo_transactions ?? 0),
    bogo_gift_units:   Number(a.bogo_gift_units ?? 0)   + Number(b.bogo_gift_units ?? 0),
  }
}

function mergeEcommerceData(a: any, b: any) {
  if (!a) return b
  if (!b) return a
  return {
    kpiRows: [...(a.kpiRows ?? []), ...(b.kpiRows ?? [])],
    hourlyRows: sumByKey(
      [...(a.hourlyRows ?? []), ...(b.hourlyRows ?? [])],
      (r: any) => r.sales_hour,
      ['omzet', 'jumlah_order_completed']
    ).sort((x: any, y: any) => x.sales_hour - y.sales_hour),
    menuRows: sumByKey(
      [...(a.menuRows ?? []), ...(b.menuRows ?? [])],
      (r: any) => r.name,
      ['qty', 'revenue']
    ),
    totalCogs: Number(a.totalCogs ?? 0) + Number(b.totalCogs ?? 0),
    totalOpex: Number(a.totalOpex ?? 0) + Number(b.totalOpex ?? 0),
  }
}

/** Menjumlahkan payload beberapa potongan periode yang saling lepas.
 * `fetchedAt` dari `liveFetchedAt` bila ada (potongan hari ini), selain itu
 * potongan cache yang paling baru dihitung. */
function mergeSummaryPayloads(payloads: any[], liveFetchedAt?: string) {
  let result: any = null
  let ecommerceData: any = null
  let newest = ''
  for (const p of payloads) {
    if (!p) continue
    result = mergeSummaryResult(result, p.result)
    ecommerceData = mergeEcommerceData(ecommerceData, p.ecommerceData)
    if (p.fetchedAt && p.fetchedAt > newest) newest = p.fetchedAt
  }
  return { result, ecommerceData, fetchedAt: liveFetchedAt || newest || new Date().toISOString() }
}

async function fetchOwnerDashboardSummaryRaw(
  supabase: any,
  fromStartIso: string,
  toEndIso: string,
  outletId: string | null,
  source: SalesSource
) {
  const fromStart = new Date(fromStartIso)
  const toEnd = new Date(toEndIso)

  const isSSOnlineOnly = outletId === 'ss-online'
  const isAll = outletId === 'all' || !outletId

  if (isSSOnlineOnly) {
    const ecommerceDataOnly = await fetchEcommerceOwnerData(supabase, fromStart, toEnd, source)
    return {
      result: null,
      ecommerceData: ecommerceDataOnly,
      fetchedAt: new Date().toISOString(),
    }
  }

  const rpcPromise = supabase.rpc('get_owner_dashboard_summary', {
    p_from:           fromStartIso,
    p_to:             toEndIso,
    p_outlet_id:      outletId && outletId !== 'all' ? outletId : null,
    p_source:         source,
    p_test_outlet_id: TEST_OUTLET_ID,
  })

  const ecommercePromise = isAll ? fetchEcommerceOwnerData(supabase, fromStart, toEnd, source) : Promise.resolve(null)

  const [rpcResponse, ecommerceDataResponse] = await Promise.all([rpcPromise, ecommercePromise])

  if (rpcResponse.error) throw new Error(`get_owner_dashboard_summary: ${rpcResponse.error.message}`)

  return {
    result: rpcResponse.data,
    ecommerceData: ecommerceDataResponse,
    fetchedAt: new Date().toISOString(),
  }
}

/**
 * Tarik data settlement platform resmi untuk rentang tanggal yang dipilih
 * (di luar cache harian POS yang beku 1 jam, karena settlement CSV sering
 * diunggah H+1 s/d H+5 setelah transaksi kasir berlangsung).
 * Menegakkan batas `outletId` / `allowedOutletIds` dari callerScope.
 */
async function fetchPlatformSettlementsRange(
  fallbackSupabase: any,
  fromDate: string,
  toDate: string,
  outletId: string | null,
  allowedOutletIds: string[] | 'all',
): Promise<PlatformSettlementLite[]> {
  if (outletId === 'ss-online') return []
  if (allowedOutletIds !== 'all' && allowedOutletIds.length === 0) return []

  const PAGE_SIZE = 1000
  const rows: PlatformSettlementLite[] = []
  let offset = 0

  try {
    let client: any
    try {
      client = createServiceClient()
    } catch {
      client = fallbackSupabase
    }
    while (true) {
      let q = client
        .from('platform_settlements')
        .select('outlet_id, platform, tanggal, commission, promo_merchant')
        .gte('tanggal', fromDate)
        .lte('tanggal', toDate)
        .order('tanggal', { ascending: true })
        .order('id', { ascending: true })

      if (outletId && outletId !== 'all') {
        q = q.eq('outlet_id', outletId)
      } else if (allowedOutletIds !== 'all') {
        q = q.in('outlet_id', allowedOutletIds)
      }

      const { data, error } = await q.range(offset, offset + PAGE_SIZE - 1)
      if (error) throw error
      const page = (data ?? []) as PlatformSettlementLite[]
      rows.push(...page)
      if (page.length < PAGE_SIZE) break
      offset += PAGE_SIZE
    }
  } catch (err) {
    console.error('[owner-dashboard] gagal membaca platform_settlements:', err)
  }

  return rows
}

// Cache disimpan permanen (tahan redeploy): kunci ikut sidik jari kode
// pengambil data, supaya perubahan kode otomatis membuat cache lama tak terpakai.
const OWNER_CACHE_FINGERPRINT = `${codeFingerprint(fetchOwnerDashboardSummaryRaw, fetchEcommerceOwnerData)}-v2`

// ── Fast version: semua agregasi dikerjakan PostgreSQL via RPC + Smart Cache ────────────
export async function getOwnerDashboardDataFast(
  filter: PeriodFilterValue,
  outlets: Outlet[],
  callerScopeOverride?: Awaited<ReturnType<typeof resolveCallerScope>>
) {
  const { supabase, scopeKey, allowedOutletIds } = callerScopeOverride ?? (await resolveCallerScope())

  if (!isDateStr(filter.from) || !isDateStr(filter.to)) {
    throw new Error('Rentang tanggal tidak valid')
  }

  const todayJakarta = jakartaDate(new Date())
  const isPast = filter.to < todayJakarta

  const outletId = filter.outletId !== 'all' ? filter.outletId : null
  const source = filter.source

  if (outletId && outletId !== 'ss-online' && allowedOutletIds !== 'all' && !allowedOutletIds.includes(outletId)) {
    throw new Error('Forbidden: outlet not in caller scope')
  }

  // ── Cache per hari ───────────────────────────────────────────────────
  // Rentang dipecah: hari-hari lampau (masing-masing di-cache 1 jam, dengan
  // tag per tanggal) + hari ini (selalu segar, memo 10 dtk) — lalu dijumlahkan.
  // Semua agregat aditif terhadap potongan tanggal yang tidak beririsan
  // (lihat catatan di atas sumByKey), jadi hasilnya identik dengan satu query
  // besar. Bonusnya: tiap panggilan RPC hanya 1 hari (±0,3 dtk), jauh dari
  // batas statement_timeout 8 dtk yang dulu membuat halaman ini error 500.
  const { past, includesToday } = splitRangeByToday(filter.from, filter.to, todayJakarta)
  const chunks = past ? planPastChunks(past.from, past.to) : []

  // COGS dihitung dengan HPP yang berlaku per tanggal (menu_hpp_riwayat). Versi
  // riwayat ikut kunci cache: begitu HPP diubah, potongan lama otomatis tidak
  // dipakai lagi. Satu kueri `limit 1` (di-memo 60 detik), hanya bila ada potongan lampau.
  // Gagal membaca versi (mis. role tanpa akses tabel riwayat) tidak boleh
  // menjatuhkan dashboard; TTL 1 jam tetap membatasi umur cache.
  const hppVersion = chunks.length > 0
    ? await getCachedHppVersion(supabase)
    : 'none'

  const pastGenKey = chunks.length > 0 ? daysGeneration(chunks.flatMap((c) => c.dates)) : '0'
  const preparedKey = [
    OWNER_CACHE_FINGERPRINT,
    scopeKey,
    hppVersion,
    filter.from,
    filter.to,
    outletId ?? 'all',
    source,
    outlets.length,
    pastGenKey,
  ].join('|')

  const now = Date.now()
  const preparedHit = ownerPreparedMemo.get(preparedKey)
  if (preparedHit && preparedHit.expiresAt > now) {
    ownerPreparedMemo.delete(preparedKey)
    ownerPreparedMemo.set(preparedKey, preparedHit)
    return preparedHit.promise
  }

  const computePrepared = async () => {
    const fetchChunk = (chunk: { from: string; to: string; dates: string[] }) => {
      const chunkGen = daysGeneration(chunk.dates)
      const chunkKey = [
        OWNER_CACHE_FINGERPRINT,
        scopeKey,
        hppVersion,
        chunk.from,
        chunk.to,
        outletId ?? 'all',
        source,
        chunkGen,
      ].join('|')

      const chunkHit = pastChunkMemo.get(chunkKey)
      if (chunkHit && Date.now() - chunkHit.at < PAST_CHUNK_MEMO_TTL_MS) {
        pastChunkMemo.delete(chunkKey)
        pastChunkMemo.set(chunkKey, chunkHit)
        return chunkHit.promise
      }

      const { fromIso, toIso } = jakartaRangeIso(chunk.from, chunk.to)
      const runRaw = () => fetchOwnerDashboardSummaryRaw(supabase, fromIso, toIso, outletId, source)
      const promise = unstable_cache(
        runRaw,
        ['owner-dashboard-chunk-v10', OWNER_CACHE_FINGERPRINT, scopeKey, hppVersion, chunk.from, chunk.to, outletId ?? 'all', source, chunkGen],
        {
          revalidate: 3600,
          tags: ['owner-dashboard', ...chunk.dates.map(ownerDashboardDayTag)],
        }
      )().catch((err: any) => {
        if (err && String(err.message || err).includes('incrementalCache')) {
          return runRaw()
        }
        throw err
      })

      pastChunkMemo.set(chunkKey, { at: Date.now(), promise })
      promise.catch(() => {
        if (pastChunkMemo.get(chunkKey)?.promise === promise) pastChunkMemo.delete(chunkKey)
      })
      if (pastChunkMemo.size > MAX_PAST_CHUNK_MEMO_ENTRIES) {
        const oldest = pastChunkMemo.keys().next().value
        if (oldest !== undefined) pastChunkMemo.delete(oldest)
      }
      return promise
    }

    const fetchToday = () => {
      const key = [scopeKey, todayJakarta, outletId ?? 'all', source].join('|')
      const hit = todayMemo.get(key)
      if (hit && Date.now() - hit.at < TODAY_MEMO_TTL_MS) return hit.promise
      const { fromIso, toIso } = jakartaRangeIso(todayJakarta, todayJakarta)
      const promise = fetchOwnerDashboardSummaryRaw(supabase, fromIso, toIso, outletId, source)
      todayMemo.set(key, { at: Date.now(), promise })
      // Jangan simpan kegagalan — request berikutnya harus mencoba lagi.
      promise.catch(() => { if (todayMemo.get(key)?.promise === promise) todayMemo.delete(key) })
      // Buang entri basi supaya Map tidak tumbuh tanpa batas.
      if (todayMemo.size > 200) {
        for (const [k, v] of todayMemo) if (Date.now() - v.at >= TODAY_MEMO_TTL_MS) todayMemo.delete(k)
      }
      return promise
    }

    const [pastPayloads, livePayload, settlementRows] = await Promise.all([
      mapWithConcurrency(chunks, Math.max(DAY_FETCH_CONCURRENCY, 10), fetchChunk),
      includesToday ? fetchToday() : Promise.resolve(null),
      fetchPlatformSettlementsRange(supabase, filter.from, filter.to, outletId, allowedOutletIds),
    ])
    const payload = mergeSummaryPayloads([...pastPayloads, livePayload], livePayload?.fetchedAt)

    const result = payload.result
    const ecommerceData = payload.ecommerceData
    const fetchedAt = payload.fetchedAt || new Date().toISOString()

    if (!result && ecommerceData) {
      return {
        ...ecommerceData,
        totalCogsOpex: ecommerceData.totalCogs + ecommerceData.totalOpex,
        fetchedAt,
        isCached: isPast,
      }
    }

    const nameById = new Map(outlets.map((o) => [o.id, o.name]))

    const rawPosKpiRows: SalesSummaryRow[] = (result?.kpi_rows ?? []).map((r: any) => ({
      outlet_id:              r.outlet_id,
      outlet_name:            nameById.get(r.outlet_id) ?? 'Outlet Tidak Dikenal',
      sales_source:           r.sales_source as SalesSource,
      sales_date:             r.sales_date,
      omzet:                  Number(r.omzet) || 0,
      jumlah_order_completed: Number(r.order_count) || 0,
      jumlah_order_all:       Number(r.order_count) || 0,
      total_deductions:       Number(r.total_deductions) || 0,
      total_qty:              Number(r.total_qty || 0),
    }))
    const posKpiRows = reconcilePosKpiRowsWithSettlements(rawPosKpiRows, settlementRows)

    const hourMap = new Map<number, SalesHourlyRow>()
    for (let i = 0; i < 24; i++) {
      hourMap.set(i, { sales_hour: i, omzet: 0, jumlah_order_completed: 0 })
    }
    for (const rawH of result?.hourly_rows ?? []) {
      const h = normalizeRpcHourlyRow(rawH)
      hourMap.set(h.sales_hour, {
        sales_hour:             h.sales_hour,
        omzet:                  h.omzet,
        jumlah_order_completed: h.order_count,
      })
    }

    const menuMap = new Map<string, { name: string; qty: number; revenue: number }>()
    for (const rawR of result?.menu_rows ?? []) {
      const r = normalizeRpcMenuRow(rawR)
      const clean = cleanItemName(r.menu_name) || 'Unknown Menu'
      const cur = menuMap.get(clean) || { name: clean, qty: 0, revenue: 0 }
      cur.qty += r.qty
      cur.revenue += r.revenue
      menuMap.set(clean, cur)
    }

    let totalCogs = Number(result?.total_cogs ?? 0)
    let totalOpex = Number(result?.total_opex ?? 0)

    let kpiRows = posKpiRows
    if (ecommerceData) {
      kpiRows = [...posKpiRows, ...ecommerceData.kpiRows]
      for (const h of ecommerceData.hourlyRows) {
        const cur = hourMap.get(h.sales_hour) || { sales_hour: h.sales_hour, omzet: 0, jumlah_order_completed: 0 }
        cur.omzet += h.omzet
        cur.jumlah_order_completed += h.jumlah_order_completed
        hourMap.set(h.sales_hour, cur)
      }
      for (const m of ecommerceData.menuRows) {
        const clean = cleanItemName(m.name) || 'Unknown Menu'
        const cur = menuMap.get(clean) || { name: clean, qty: 0, revenue: 0 }
        cur.qty += m.qty
        cur.revenue += m.revenue
        menuMap.set(clean, cur)
      }
      totalCogs += ecommerceData.totalCogs
      totalOpex += ecommerceData.totalOpex
    }

    const hourlyRows = Array.from(hourMap.values()).sort((a, b) => a.sales_hour - b.sales_hour)
    const menuRows = Array.from(menuMap.values())

    return {
      kpiRows,
      hourlyRows,
      menuRows,
      totalCogs,
      totalOpex,
      totalCogsOpex: totalCogs + totalOpex,
      // Margin pasokan bahan mitra (HPP ditagihkan - HPP dasar); nol untuk SS Online.
      totalMitraMarkup: Number(result?.total_mitra_markup ?? 0),
      buyOneGetOne: {
        transactions: Number(result?.bogo_transactions ?? 0),
        giftUnits: Number(result?.bogo_gift_units ?? 0)
      },
      fetchedAt,
      isCached: isPast,
    }
  }

  const preparedTtl = includesToday ? TODAY_MEMO_TTL_MS : PREPARED_PAST_TTL_MS
  const preparedPromise = computePrepared()
  ownerPreparedMemo.set(preparedKey, { expiresAt: now + preparedTtl, promise: preparedPromise })
  preparedPromise.catch(() => {
    if (ownerPreparedMemo.get(preparedKey)?.promise === preparedPromise) ownerPreparedMemo.delete(preparedKey)
  })
  if (ownerPreparedMemo.size > MAX_PREPARED_MEMO_ENTRIES) {
    const oldest = ownerPreparedMemo.keys().next().value
    if (oldest !== undefined) ownerPreparedMemo.delete(oldest)
  }
  return preparedPromise
}

/* ── Fetch REAL Petty Cash (Expenses + Shifts Starting Cash) ─────────── */

function waktuEfektifTopup(r: any): string {
  if (r.status === 'completed' || r.status === 'forwarded_by_leader') {
    return r.leader_forwarded_at || r.completed_at || r.approved_at || r.created_at
  }
  return r.approved_at || r.created_at
}

function topupTampilDiLaporan(
  topup: { outlet_id: string; transaction_date: string },
  shifts: any[],
  nowMs = Date.now(),
): boolean {
  const tTime = new Date(topup.transaction_date).getTime()
  if (Number.isNaN(tTime)) return false

  let adaShiftSetelahnya = false
  for (const s of shifts) {
    if (s.outlet_id !== topup.outlet_id) continue
    const sStart = new Date(s.start_time).getTime()
    if (Number.isNaN(sStart)) continue
    const sEnd = s.end_time ? new Date(s.end_time).getTime() : nowMs + 86_400_000 * 365
    if (tTime >= sStart && tTime <= sEnd) return true
    if (sStart > tTime) adaShiftSetelahnya = true
  }

  return !adaShiftSetelahnya
}

function tanggalWibIso(iso: string): string {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T12:00:00+07:00` : iso)
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : jakartaDate(d)
}

export async function getPettyCashData(
  filter: PeriodFilterValue,
  outlets: Outlet[]
): Promise<{
  transactions: PettyCashTransaction[]
  dailySummaries: DailyPettyCashSummary[]
}> {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: () => {}
  })

  // 1. Fetch Staff & User Mapping for Real Crew Names
  const [{ data: staffList }, { data: userList }] = await Promise.all([
    supabase.from('outlet_staff').select('id, name, role, outlet_id').limit(1000),
    supabase.from('users').select('id, name, username').limit(1000)
  ])

  const staffMap = new Map((staffList || []).map((s) => [s.id, s.name]))
  const userMap = new Map((userList || []).map((u) => [u.id, u.name || u.username]))

  const staffByOutlet = new Map<string, string[]>()
  for (const s of staffList || []) {
    if (s.outlet_id && s.name) {
      const existing = staffByOutlet.get(s.outlet_id) || []
      existing.push(s.name)
      staffByOutlet.set(s.outlet_id, existing)
    }
  }

  // 2. Query REAL table `shifts` for Starting Petty Cash (Modal Diserahkan)
  let shiftQuery = supabase
    .from('shifts')
    .select('*, outlets(name)')
    .neq('outlet_id', 'eb174b2b-ff69-47eb-97af-b6c824d3ce4a')
    .order('end_time', { ascending: false })
    .limit(1000)

  if (filter.from) {
    const fromIso = new Date(`${filter.from}T00:00:00.000+07:00`).toISOString()
    shiftQuery = shiftQuery.or(`end_time.is.null,end_time.gte.${fromIso}`)
  }
  if (filter.to) {
    // Lebihkan 2 hari supaya shift pembuka berikutnya ikut terbaca untuk cek interim top up.
    const toPlus2Iso = new Date(new Date(`${filter.to}T23:59:59.999+07:00`).getTime() + 2 * 86_400_000).toISOString()
    shiftQuery = shiftQuery.lte('start_time', toPlus2Iso)
  }
  if (filter.outletId && filter.outletId !== 'all') {
    shiftQuery = shiftQuery.eq('outlet_id', filter.outletId)
  }

  // 3. Query REAL table `petty_cash_expenses` for Kas Keluar
  let expenseQuery = supabase
    .from('petty_cash_expenses')
    .select('*, outlets(name)')
    .neq('outlet_id', 'eb174b2b-ff69-47eb-97af-b6c824d3ce4a')
    // Hanya pengeluaran yang disetujui Finance dan belum di-void (samakan dgn get_petty_cash_balance).
    .eq('status', 'approved')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(1000)

  if (filter.from) {
    expenseQuery = expenseQuery.gte('expense_date', filter.from)
  }
  if (filter.to) {
    expenseQuery = expenseQuery.lte('expense_date', filter.to)
  }
  if (filter.outletId && filter.outletId !== 'all') {
    expenseQuery = expenseQuery.eq('outlet_id', filter.outletId)
  }

  let topupQuery = supabase
    .from('petty_cash_topups')
    .select('*, outlets(name)')
    .neq('outlet_id', 'eb174b2b-ff69-47eb-97af-b6c824d3ce4a')
    .in('status', ['forwarded_by_leader', 'approved', 'completed'])
    .order('created_at', { ascending: false })
    .limit(500)

  if (filter.from) {
    const fromIso = new Date(`${filter.from}T00:00:00.000+07:00`).toISOString()
    topupQuery = topupQuery.or(
      `leader_forwarded_at.gte.${fromIso},completed_at.gte.${fromIso},approved_at.gte.${fromIso},created_at.gte.${fromIso}`
    )
  }
  if (filter.to) {
    topupQuery = topupQuery.lte('created_at', `${filter.to}T23:59:59.999+07:00`)
  }
  if (filter.outletId && filter.outletId !== 'all') {
    topupQuery = topupQuery.eq('outlet_id', filter.outletId)
  }

  const [{ data: shiftRows }, { data: expenseRows }, { data: topupRows }] = await Promise.all([
    shiftQuery,
    expenseQuery,
    topupQuery,
  ])

  // Map starting cash from shifts as Kas Masuk
  const shiftEntries: PettyCashTransaction[] = (shiftRows || [])
    .filter((s: any) => {
      if (Number(s.starting_petty_cash) <= 0) return false
      const dateStr = s.end_time ? s.end_time.split('T')[0] : s.start_time ? s.start_time.split('T')[0] : ''
      if (filter.from && dateStr < filter.from) return false
      if (filter.to && dateStr > filter.to) return false
      return true
    })
    .map((s: any) => {
      let resolvedStaffName = staffMap.get(s.staff_id) || staffMap.get(s.closed_by) || userMap.get(s.staff_id)
      if (!resolvedStaffName && s.outlet_id) {
        const candidates = staffByOutlet.get(s.outlet_id)
        if (candidates && candidates.length > 0) resolvedStaffName = candidates[0]
      }
      return {
        id: `shift-start-${s.id}`,
        outlet_id: s.outlet_id || '',
        outlet_name: s.outlets?.name || 'Outlet Utama',
        transaction_date: s.start_time || s.created_at,
        type: 'in' as const,
        category: 'Modal Awal Kasir',
        description: 'Modal awal kas kecil diserahkan per shift',
        amount: Number(s.starting_petty_cash) || 0,
        staff_name: resolvedStaffName || 'Kasir Staff',
        receipt_url: null,
      }
    })

  // Map closing balance from closed shifts as Tutup Kasir checkpoint (not in/out)
  const closingEntries: PettyCashTransaction[] = (shiftRows || [])
    .filter((s: any) => {
      if (s.status !== 'closed' || !s.end_time) return false
      const hasEnding =
        s.actual_ending_petty_cash != null ||
        s.expected_ending_petty_cash != null ||
        s.admin_petty_cash_balance != null ||
        s.starting_petty_cash != null
      if (!hasEnding) return false
      const dateStr = tanggalWibIso(s.end_time)
      if (filter.from && dateStr < filter.from) return false
      if (filter.to && dateStr > filter.to) return false
      return true
    })
    .map((s: any) => {
      let resolvedStaffName =
        staffMap.get(s.closed_by) ||
        staffMap.get(s.staff_id) ||
        userMap.get(s.closed_by) ||
        userMap.get(s.staff_id)
      if (!resolvedStaffName && s.outlet_id) {
        const candidates = staffByOutlet.get(s.outlet_id)
        if (candidates && candidates.length > 0) resolvedStaffName = candidates[0]
      }
      const amount = Number(
        s.actual_ending_petty_cash ??
          s.expected_ending_petty_cash ??
          s.admin_petty_cash_balance ??
          s.starting_petty_cash ??
          0,
      )
      const expected = s.expected_ending_petty_cash != null ? Number(s.expected_ending_petty_cash) : null
      const variance =
        s.petty_cash_variance != null
          ? Number(s.petty_cash_variance)
          : expected != null
            ? amount - expected
            : null

      return {
        id: `shift-close-${s.id}`,
        outlet_id: s.outlet_id || '',
        outlet_name: s.outlets?.name || 'Outlet Utama',
        transaction_date: s.end_time,
        type: 'closing' as const,
        category: 'Tutup Kasir',
        description:
          variance != null && variance !== 0 && expected != null
            ? `Posisi saldo akhir saat tutup shift (seharusnya Rp ${expected.toLocaleString('id-ID')})`
            : 'Posisi saldo akhir kas kecil saat tutup shift',
        amount,
        staff_name: resolvedStaffName || 'Kasir Staff',
        receipt_url: null,
        expected_amount: expected,
        variance,
      }
    })

  // Map expenses from petty_cash_expenses as Kas Keluar
  const expenseEntries: PettyCashTransaction[] = (expenseRows || []).map((r: any) => {
    let resolvedStaffName = staffMap.get(r.created_by) || userMap.get(r.created_by)
    if (!resolvedStaffName && r.outlet_id) {
      const candidates = staffByOutlet.get(r.outlet_id)
      if (candidates && candidates.length > 0) resolvedStaffName = candidates[0]
    }
    if (!resolvedStaffName) resolvedStaffName = 'Staff Kasir'

    let tDate = r.expense_date || r.created_at
    if (r.expense_date && r.created_at && r.expense_date.length === 10) {
      const timePart = r.created_at.includes('T') ? r.created_at.split('T')[1] : '00:00:00Z'
      tDate = `${r.expense_date}T${timePart}`
    }

    return {
      id: r.id,
      outlet_id: r.outlet_id || outlets[0]?.id || '',
      outlet_name: r.outlets?.name || 'Global Outlet',
      transaction_date: tDate,
      type: 'out',
      category: r.category || 'Operasional',
      description: r.description || 'Pengeluaran petty cash kasir',
      amount: Number(r.amount) || 0,
      staff_name: resolvedStaffName,
      receipt_url: r.receipt_url || null,
    }
  })

  // Map topups from petty_cash_topups as Kas Masuk
  // Waktu efektif mengikuti get_petty_cash_snapshot (leader_forwarded_at/completed_at/approved_at/created_at)
  // lalu disaring menurut tanggal WIB agar top up lintas hari jatuh di hari dana masuk laci.
  const topupEntries: PettyCashTransaction[] = (topupRows || [])
    .map((r: any) => {
      let resolvedStaffName = staffMap.get(r.created_by) || userMap.get(r.created_by)
      if (!resolvedStaffName && r.outlet_id) {
        const candidates = staffByOutlet.get(r.outlet_id)
        if (candidates && candidates.length > 0) resolvedStaffName = candidates[0]
      }
      if (!resolvedStaffName) resolvedStaffName = 'Finance Staff'

      const tDate = waktuEfektifTopup(r)

      return {
        id: r.id,
        outlet_id: r.outlet_id || outlets[0]?.id || '',
        outlet_name: r.outlets?.name || 'Global Outlet',
        transaction_date: tDate,
        type: 'in' as const,
        category: 'Top Up Petty Cash',
        description: r.description || 'Pengisian saldo petty cash',
        amount: Number(r.amount) || 0,
        staff_name: resolvedStaffName,
        receipt_url: r.proof_of_transfer_url || null,
      }
    })
    .filter((t) => {
      const dateKey = tanggalWibIso(t.transaction_date)
      if (filter.from && dateKey < filter.from) return false
      if (filter.to && dateKey > filter.to) return false
      return true
    })

  // Filter topupEntries: tampilkan top up yang jatuh di dalam shift, atau yang terjadi
  // setelah shift terakhir tutup dan belum tergulung ke Modal Awal shift berikutnya.
  const activeTopupEntries = topupEntries.filter((t) => topupTampilDiLaporan(t, shiftRows || []))

  const activeExpenseEntries = expenseEntries.filter(e => {
    return (shiftRows || []).some((s: any) => {
      if (s.outlet_id !== e.outlet_id) return false
      const sStart = new Date(s.start_time).getTime()
      const sEnd = s.end_time ? new Date(s.end_time).getTime() : Date.now() + 86400000 * 365
      const eTime = new Date(e.transaction_date).getTime()
      return eTime >= sStart && eTime <= sEnd
    })
  })

  // Combine and sort all transactions by transaction_date DESC
  const allTransactions = [...shiftEntries, ...closingEntries, ...activeExpenseEntries, ...activeTopupEntries].sort(
    (a, b) =>
      new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime() ||
      b.transaction_date.localeCompare(a.transaction_date),
  )

  // Compute Daily Summaries
  const dailyMap = new Map<string, DailyPettyCashSummary>()

  for (const t of allTransactions) {
    const dateKey = tanggalWibIso(t.transaction_date)
    const existing = dailyMap.get(dateKey) || {
      date: dateKey,
      total_in: 0,
      total_out: 0,
      ending_balance: 0,
      shift_count: 0,
    }

    if (t.type === 'in') {
      existing.total_in += t.amount
      existing.shift_count++
    } else if (t.type === 'out') {
      existing.total_out += t.amount
    }
    existing.ending_balance = existing.total_in - existing.total_out
    dailyMap.set(dateKey, existing)
  }

  const dailySummaries = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date))

  return {
    transactions: allTransactions,
    dailySummaries,
  }
}

/* ── Fetch REAL Attendance Rekap & Stealth Photos from `attendance` ──── */

const ATTENDANCE_REPORT_COLS =
  'id, outlet_staff_id, outlet_id, type, ts_server, selfie_url, source, gps_lat, gps_lng, status, telat_menit, shift_jam_masuk, shift_jam_keluar, is_manual_button, catatan'

/** Batas atas baris `attendance` per permintaan (50 halaman × 1.000). Rentang wajar
 *  (≤ 1 bulan, ±300 baris/hari) jauh di bawahnya. */
const ATTENDANCE_PAGE_SIZE = 1000
const ATTENDANCE_MAX_PAGES = 50

/**
 * Ambil semua halaman — PostgREST memotong di 1.000 baris tanpa error; dulu
 * "Bulan ini" (±9.000 baris) diam-diam hanya menampilkan ±3 hari terakhir.
 * Urutan (ts_server, id) unik → halaman tidak tumpang-tindih/terlewat.
 */
async function fetchAllAttendance(build: () => any): Promise<any[]> {
  const rows: any[] = []
  for (let page = 0; page < ATTENDANCE_MAX_PAGES; page++) {
    const from = page * ATTENDANCE_PAGE_SIZE
    const { data, error } = await build()
      .order('ts_server', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + ATTENDANCE_PAGE_SIZE - 1)
    if (error) throw error
    rows.push(...(data || []))
    if (!data || data.length < ATTENDANCE_PAGE_SIZE) break
  }
  return rows
}

export async function getAttendanceReportData(
  filter: PeriodFilterValue,
  outlets: Outlet[]
): Promise<AttendanceRecordExt[]> {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: (cookiesToSet) => {
      try {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        )
      } catch {
        // Ignored, might be called from a Server Component.
      }
    }
  })

  const fromIso = filter.from ? `${filter.from}T00:00:00.000+07:00` : null
  const toIso = filter.to ? `${filter.to}T23:59:59.999+07:00` : null
  const withRange = (q: any) => {
    if (fromIso) q = q.gte('ts_server', fromIso)
    if (toIso) q = q.lte('ts_server', toIso)
    return q
  }
  const perOutlet = !!filter.outletId && filter.outletId !== 'all'

  // 1. Absensi (idx_attendance_outlet_ts / idx_attendance_staff_ts) paralel dengan
  //    nama outlet — keduanya tidak saling bergantung.
  let outletRows: any[]
  let outletsList: { id: string; name: string }[] | null
  try {
    const [rows, outletsRes] = await Promise.all([
      fetchAllAttendance(() => {
        let q = withRange(
          supabase.from('attendance').select(ATTENDANCE_REPORT_COLS).neq('outlet_id', TEST_OUTLET_ID)
        )
        if (perOutlet) q = q.eq('outlet_id', filter.outletId)
        return q
      }),
      supabase.from('outlets').select('id, name'),
    ])
    outletRows = rows
    outletsList = outletsRes.data
  } catch (error: any) {
    console.error('Error querying table attendance from DB:', error?.message)
    return []
  }

  const outletMap = new Map((outletsList || []).map((o) => [o.id, o.name]))

  const wibDate = (ts: string | null) =>
    ts ? new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }) : ''

  // Manajer lintas outlet bisa absen masuk di outlet A lalu pulang di outlet B.
  // Saat difilter per outlet, ambil juga pasangan absennya di outlet lain untuk
  // staf & tanggal yang sama supaya jam & foto pulang/masuknya tetap tampil.
  let attRows = outletRows
  if (perOutlet && outletRows.length > 0) {
    const dayKeys = new Set(outletRows.map((r) => `${r.outlet_staff_id}|${wibDate(r.ts_server)}`))
    const staffIds = Array.from(new Set(outletRows.map((r) => r.outlet_staff_id).filter(Boolean)))
    try {
      const pairRows = await fetchAllAttendance(() =>
        withRange(
          supabase
            .from('attendance')
            .select(ATTENDANCE_REPORT_COLS)
            .in('outlet_staff_id', staffIds)
            .neq('outlet_id', filter.outletId)
            .neq('outlet_id', TEST_OUTLET_ID)
        )
      )
      const pasangan = pairRows.filter((r) => dayKeys.has(`${r.outlet_staff_id}|${wibDate(r.ts_server)}`))
      attRows = [...outletRows, ...pasangan]
    } catch (pairError: any) {
      console.error('Error querying cross-outlet attendance:', pairError?.message)
    }
  }

  // 2. Nama & peran HANYA untuk staf yang muncul (dulu: 1.000 staf pertama tanpa urutan,
  //    sehingga staf di luar itu tampil sebagai "Kasir Staff"). Dipecah per 300 id
  //    agar URL `in.(...)` tidak kepanjangan.
  const staffIdsAll = Array.from(new Set(attRows.map((r) => r.outlet_staff_id).filter(Boolean)))
  const staffChunks: string[][] = []
  for (let i = 0; i < staffIdsAll.length; i += 300) staffChunks.push(staffIdsAll.slice(i, i + 300))
  const staffResults = await Promise.all(
    staffChunks.map((ids) => supabase.from('outlet_staff').select('id, name, role').in('id', ids))
  )
  const staffMap = new Map<string, { id: string; name: string; role: string }>()
  for (const res of staffResults) for (const s of res.data || []) staffMap.set(s.id, s)

  // Satu baris per staf per tanggal (WIB), walau masuk & pulang di outlet berbeda.
  // Outlet baris = outlet absen masuk; outlet pulang dicatat terpisah bila berbeda.
  // Masuk = baris 'in' PALING AWAL, pulang = baris 'out' PALING AKHIR — pasangan yang
  // sama dengan yang diubah RPC koreksi_absensi.
  const grouped = new Map<string, any>()

  for (const r of attRows) {
    const dateStr = wibDate(r.ts_server)
    const key = `${r.outlet_staff_id}|${dateStr}`
    const st = staffMap.get(r.outlet_staff_id)
    const outletName = outletMap.get(r.outlet_id)

    if (!grouped.has(key)) {
      grouped.set(key, {
        id: key,
        staff_id: r.outlet_staff_id || '',
        staff_name: st?.name || 'Kasir Staff',
        staff_role: (st?.role || 'CREW').toUpperCase(),
        outlet_id: r.outlet_id || '',
        outlet_name: outletName || 'Outlet Utama',
        out_outlet_id: null,
        out_outlet_name: null,
        date: dateStr,
        in_ts: null,
        out_ts: null,
        clock_in: null,
        clock_out: null,
        raw_photo_in: null,
        raw_photo_out: null,
        gps_lat_in: null,
        gps_lng_in: null,
        gps_lat_out: null,
        gps_lng_out: null,
        clock_in_source: 'web',
        clock_out_source: 'web',
        status: 'hadir',
        in_status_raw: null,
        late_minutes: 0,
        out_status: null,
        out_minutes: null,
        shift_jam_masuk: null,
        shift_jam_keluar: null,
        in_manual: false,
        out_manual: false,
        notes: null,
      })
    }

    const item = grouped.get(key)!
    if (!item.shift_jam_masuk && r.shift_jam_masuk) item.shift_jam_masuk = String(r.shift_jam_masuk).slice(0, 5)
    if (!item.shift_jam_keluar && r.shift_jam_keluar) item.shift_jam_keluar = String(r.shift_jam_keluar).slice(0, 5)
    if (r.catatan && (r.type === 'in' || !item.notes)) item.notes = String(r.catatan).trim() || null

    const tsMs = new Date(r.ts_server).getTime()
    if (r.type === 'in') {
      if (item.in_ts !== null && item.in_ts <= tsMs) continue
      item.in_ts = tsMs
      item.outlet_id = r.outlet_id || ''
      item.outlet_name = outletName || 'Outlet Utama'
      item.clock_in = new Date(r.ts_server).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
      item.raw_photo_in = r.selfie_url || null
      item.clock_in_source = r.source === 'native' ? 'native' : 'web'
      item.gps_lat_in = r.gps_lat ? Number(r.gps_lat) : null
      item.gps_lng_in = r.gps_lng ? Number(r.gps_lng) : null
      item.in_status_raw = r.status || 'tepat'
      item.in_manual = !!r.is_manual_button
      item.status = 'hadir'
      item.late_minutes = 0
      if (r.status === 'telat_toleransi') {
        item.status = 'telat_toleransi'
        item.late_minutes = r.telat_menit || 0
      } else if (r.status === 'telat' || r.status === 'terlambat') {
        item.status = 'terlambat'
        item.late_minutes = r.telat_menit || 0
      } else if (r.status === 'alpha') {
        item.status = 'alfa'
      }
    } else if (r.type === 'out') {
      if (item.out_ts !== null && item.out_ts >= tsMs) continue
      item.out_ts = tsMs
      item.clock_out = new Date(r.ts_server).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })
      item.out_outlet_id = r.outlet_id || null
      item.out_outlet_name = outletName || null
      item.raw_photo_out = r.selfie_url || null
      item.clock_out_source = r.source === 'native' ? 'native' : 'web'
      item.gps_lat_out = r.gps_lat ? Number(r.gps_lat) : null
      item.gps_lng_out = r.gps_lng ? Number(r.gps_lng) : null
      item.out_status = r.status || 'tepat'
      item.out_minutes = r.telat_menit || 0
      item.out_manual = !!r.is_manual_button
    }
  }

  // Foto disajikan lewat /api/absensi/selfie (thumbnail hasil transform, ditandatangani
  // per <img> yang terlihat) — BUKAN ditandatangani di sini. Dulu semua foto
  // ditandatangani apa adanya lalu browser mengunduh ratusan JPEG kamera 0,4–5 MB
  // untuk ditampilkan 40×40 px: itulah penyebab halaman ini berat & nge-lag.
  const selfieSrc = (raw: string | null, size: 'thumb' | 'full') => {
    if (!raw) return null
    if (raw.startsWith('http')) return raw
    return `/api/absensi/selfie?size=${size}&path=${encodeURIComponent(raw)}`
  }

  const result: AttendanceRecordExt[] = Array.from(grouped.values()).map((item) => ({
    id: item.id,
    staff_id: item.staff_id,
    staff_name: item.staff_name,
    staff_role: item.staff_role,
    outlet_id: item.outlet_id,
    outlet_name: item.outlet_name,
    out_outlet_id: item.out_outlet_id && item.out_outlet_id !== item.outlet_id ? item.out_outlet_id : null,
    out_outlet_name: item.out_outlet_id && item.out_outlet_id !== item.outlet_id ? item.out_outlet_name : null,
    date: item.date,
    clock_in: item.clock_in,
    clock_out: item.clock_out,
    status: item.status,
    in_status_raw: item.in_status_raw,
    late_minutes: item.late_minutes,
    out_status: item.out_status,
    out_minutes: item.out_minutes,
    shift_jam_masuk: item.shift_jam_masuk,
    shift_jam_keluar: item.shift_jam_keluar,
    in_manual: item.in_manual,
    out_manual: item.out_manual,
    notes: item.notes,
    stealth_photo_in_url: selfieSrc(item.raw_photo_in, 'full'),
    stealth_photo_out_url: selfieSrc(item.raw_photo_out, 'full'),
    stealth_photo_in_thumb_url: selfieSrc(item.raw_photo_in, 'thumb'),
    stealth_photo_out_thumb_url: selfieSrc(item.raw_photo_out, 'thumb'),
    gps_lat_in: item.gps_lat_in,
    gps_lng_in: item.gps_lng_in,
    clock_in_source: item.clock_in_source,
    gps_lat_out: item.gps_lat_out,
    gps_lng_out: item.gps_lng_out,
    clock_out_source: item.clock_out_source,
  }))

  // Terbaru dulu: tanggal, lalu jam masuk.
  return result.sort(
    (a, b) => b.date.localeCompare(a.date) || (b.clock_in ?? '').localeCompare(a.clock_in ?? '')
  )
}
