// @ts-nocheck
'use server'

import { cookies } from 'next/headers'
import { updateTag, revalidatePath } from 'next/cache'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import type { PeriodFilterValue, Outlet } from '@/lib/types'
import type { PettyCashTransaction, DailyPettyCashSummary } from '@/components/owner/PettyCashReportView'
import type { AttendanceRecordExt } from '@/components/owner/AttendanceReportView'
import { TEST_OUTLET_ID } from '@/lib/outletFilters'
import { resolveCallerScope } from '@/lib/server/callerScope'
import { bumpDayGenerations } from '@/lib/server/dayGenerations'
import { clearOpexLabaRugiMemo } from '@/lib/server/opexLabaRugi'
import { clearMitraInvestasiServerMemo } from '@/lib/server/mitraInvestasiServer'
import { muatDataRingkasanBisnis, bersihkanMemoRingkasanBisnis } from '@/lib/server/ringkasanBisnisData'
import {
  eachDateInclusive,
  isDateStr,
  jakartaDate,
  ownerDashboardDayTag,
} from '@/lib/ownerDashboardCache'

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
  bersihkanMemoRingkasanBisnis(true)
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
  bersihkanMemoRingkasanBisnis(false)
  clearOpexLabaRugiMemo()
}

/** Data Ringkasan Bisnis untuk cakupan pemanggil. Inti ada di
 * lib/server/ringkasanBisnisData.ts (dipakai juga alat MCP `ringkasan_bisnis`).
 * Cakupan SELALU dari sesi pemanggil: Server Action bisa dipanggil langsung dari
 * browser, jadi jangan pernah menerima cakupan/outlet yang boleh dibaca sebagai
 * argumen. Kode server yang sudah punya cakupan memanggil muatDataRingkasanBisnis. */
export async function getOwnerDashboardDataFast(filter: PeriodFilterValue, outlets: Outlet[]) {
  return muatDataRingkasanBisnis(filter, outlets, await resolveCallerScope())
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
