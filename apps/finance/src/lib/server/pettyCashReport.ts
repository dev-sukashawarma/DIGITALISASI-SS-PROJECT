import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@suka/auth'
import type { PeriodFilterValue, Outlet } from '@/lib/types'
import type { PettyCashTransaction, DailyPettyCashSummary } from '@/components/owner/PettyCashReportView'
import { tanggalWib, topupTampilDiLaporan, waktuEfektifTopup } from '@/lib/pettyCash/laporan'

/*
 * Disalin dari apps/admin-dashboard/src/app/actions/ownerDashboard.ts (getPettyCashData)
 * untuk halaman Laporan Petty Cash finance. Ubah keduanya bersamaan.
 * Sengaja BUKAN 'use server': hanya dipanggil dari page server (tidak jadi endpoint POST).
 */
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
      const dateStr = tanggalWib(s.end_time)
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
      const dateKey = tanggalWib(t.transaction_date)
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
    const dateKey = tanggalWib(t.transaction_date)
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
