// @ts-nocheck
// Hanya untuk kode server. Sengaja tanpa paket `server-only` (phantom dependency).
//
// Inti pengambil data Ringkasan Bisnis (Owner Dashboard /dashboard/owner): RPC
// get_owner_dashboard_summary per hari + SS Online + settlement platform, dengan
// cache per hari. Dipindah APA ADANYA dari app/actions/ownerDashboard.ts ('use server')
// supaya alat MCP Hermes `ringkasan_bisnis` memakai fungsi yang sama dengan layarnya
// tanpa mengimpor berkas aksi. Aksi `getOwnerDashboardDataFast` kini memanggil
// `muatDataRingkasanBisnis` dengan cakupan pemanggil (resolveCallerScope).
import { unstable_cache } from 'next/cache'
import { createServiceClient } from '@/lib/supabase/server'
import type { PeriodFilterValue, SalesSource, SalesSummaryRow, Outlet } from '@/lib/types'
import type { SalesHourlyRow } from '@/hooks/useSalesHourly'
import { TEST_OUTLET_ID } from '@/lib/outletFilters'
import { daysGeneration } from '@/lib/server/dayGenerations'
import { ambilRiwayatHpp, ambilVersiRiwayatHpp, buatPenerapRiwayat } from '@/lib/hpp/riwayatHpp'
import {
  normalizeRpcHourlyRow,
  normalizeRpcMenuRow,
  reconcilePosKpiRowsWithSettlements,
  type PlatformSettlementLite,
} from '@/lib/ownerDashboardAlign'
import {
  DAY_FETCH_CONCURRENCY,
  codeFingerprint,
  isDateStr,
  jakartaDate,
  jakartaRangeIso,
  mapWithConcurrency,
  ownerDashboardDayTag,
  planPastChunks,
  splitRangeByToday,
} from '@/lib/ownerDashboardCache'

/** Cakupan pemanggil: klien Supabase + kunci cache + outlet yang boleh dibaca.
 * Layar memakai resolveCallerScope() (sesi login); alat MCP memakai service role
 * dengan cakupan penuh ('all'), sama dengan role berakses penuh di layar. */
export type CakupanRingkasanBisnis = {
  supabase: any
  scopeKey: string
  allowedOutletIds: string[] | 'all'
}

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
        .select('outlet_id, platform, tanggal, commission, promo_merchant, omzet_kotor, trx_count')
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
export async function muatDataRingkasanBisnis(
  filter: PeriodFilterValue,
  outlets: Outlet[],
  scope: CakupanRingkasanBisnis
) {
  const { supabase, scopeKey, allowedOutletIds } = scope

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
    const posKpiRows = reconcilePosKpiRowsWithSettlements(rawPosKpiRows, settlementRows, {
      sumber: source,
      namaOutlet: (id) => nameById.get(id) ?? 'Outlet Tidak Dikenal',
    })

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

/** Membuang memo proses. `semua=false` = hanya memo hasil siap-pakai (dipakai
 * saat cache beberapa tanggal dibuang); `semua=true` = seluruh memo (tombol Segarkan). */
export function bersihkanMemoRingkasanBisnis(semua: boolean) {
  ownerPreparedMemo.clear()
  if (!semua) return
  todayMemo.clear()
  pastChunkMemo.clear()
  hppVersionMemo = null
  hppRiwayatMemo = null
}
