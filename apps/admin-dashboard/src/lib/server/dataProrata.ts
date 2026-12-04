/* ── Data pelengkap prorata OPEX (khusus kode server, BUKAN 'use server') ──
 *
 * Dipindah dari app/actions/prorataAuxiliary.ts supaya bisa dipakai pemanggil
 * server tanpa sesi login (alat MCP laba_rugi). Isinya tidak diubah.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { isTestOrDevStaff, KANTOR_PUSAT_ID } from '@/lib/staffFilters'
import { isExcludedOutlet } from '@/lib/outletFilters'
import {
  calculateMonthOverlap,
  type RolloverExpenseBaseline,
  type CrewBonusRecord,
  type ManagerAssignment,
  distributeEqualSplit,
} from '@/lib/opexProrata'
import { getPeriodsInRange } from '@/lib/opexDateRangeProrata'
import { monthRange } from '@/lib/period'
import type { OfficePayrollRecord } from '@/lib/gajiKantorPusat'
import {
  applySukaShawarmaShareToPayrollRow,
  getSukaShawarmaComponentShare,
  getSukaShawarmaPayrollShare,
  scaleAmountByShare,
} from '@/lib/payrollCompanyAllocation'

export interface ProrataAuxiliaryData {
  payrollRecords: {
    staff_id?: string
    outlet_id: string
    total_salary: number
    bonus?: number
    period_month: number
    period_year: number
    role: string
  }[]
  staffFinancials: {
    staff_id?: string
    outlet_id: string
    basic_salary: number
    allowance_position: number
    allowance_presence: number
    role: string
  }[]
  crewBonusRecords: CrewBonusRecord[]
  lastMonthExpenses: RolloverExpenseBaseline[]
  managerAssignments?: ManagerAssignment[]
  operationalOutletIds?: string[]
  /** Slip gaji HR staf kantor pusat — lihat lib/gajiKantorPusat.ts. */
  officePayrollRecords?: OfficePayrollRecord[]
  /** Total gaji bulanan master staf kantor aktif (cadangan bulan berjalan). */
  officeStaffMonthlyTotal?: number
  /**
   * Bagian data yang tetap gagal dimuat (mis. bonus crew timeout). Layar mengabaikannya
   * seperti sebelumnya; alat MCP laba_rugi menampilkannya agar angka tak tampak pasti.
   */
  peringatan?: string[]
}

/**
 * Mengambil data pelengkap kalkulasi prorata OPEX (payroll slip HR, master gaji staf,
 * bonus omzet kru, dan beban rollover bulan lalu). `supabase` WAJIB service client.
 * Pemeriksaan peran ada di pemanggil: Server Action getProrataAuxiliaryDataAction
 * atau route MCP yang sudah lolos autentikasi.
 */
export async function ambilDataProrata(
  supabase: SupabaseClient,
  {
    from,
    to,
  }: {
    from: string
    to: string
  },
): Promise<ProrataAuxiliaryData> {

  const overlap = calculateMonthOverlap(from, to)
  const periods = getPeriodsInRange(from, to)
  const months = [...new Set(periods.map(p => p.month))]
  const years = [...new Set(periods.map(p => p.year))]

  const uniqueYearMonths: { year: number; month: number }[] = []
  const seen = new Set<string>()
  const source = periods.length > 0 ? periods : [{ year: overlap.year, month: overlap.month }]
  for (const p of source) {
    const key = `${p.year}-${p.month}`
    if (!seen.has(key)) {
      seen.add(key)
      uniqueYearMonths.push({ year: p.year, month: p.month })
    }
  }

  // 1. Payroll records
  let qPayroll = supabase
    .from('payroll_records')
    .select(`
      period_month,
      period_year,
      outlet_id,
      total_salary,
      basic_salary,
      bonus,
      sales_bonus,
      allowance_meal,
      allowance_transport,
      allowance_communication,
      allowance_position,
      allowance_presence,
      deductions,
      deduction_kasbon,
      payroll_allocations,
      outlet_staff!payroll_records_staff_id_fkey(
        id,
        name,
        username,
        email,
        outlet_id,
        role,
        sub_role,
        contract_type,
        status,
        account_category
      )
    `)

  if (years.length === 1) qPayroll = qPayroll.eq('period_year', years[0])
  else if (years.length > 1) qPayroll = qPayroll.in('period_year', years)

  if (months.length === 1) qPayroll = qPayroll.eq('period_month', months[0])
  else if (months.length > 1) qPayroll = qPayroll.in('period_month', months)

  // 2. Staff financials fallback
  const qStaff = supabase
    .from('outlet_staff')
    .select(`
      id,
      name,
      username,
      outlet_id,
      role,
      sub_role,
      contract_type,
      status,
      account_category,
      staff_financials(
        basic_salary,
        allowance_meal,
        allowance_transport,
        allowance_communication,
        allowance_position,
        allowance_presence,
        deduction_kasbon,
        deduction_bpjs,
        payroll_allocations
      )
    `)
    .eq('status', 'active')
    .in('role', ['crew', 'leader', 'kasir', 'kitchen', 'driver', 'area_manager', 'regional_manager'])

  // 2b. Master gaji staf kantor pusat (semua role di luar kru outlet & manajer)
  const qOfficeStaff = supabase
    .from('outlet_staff')
    .select(`
      id,
      name,
      username,
      outlet_id,
      role,
      status,
      account_category,
      email,
      staff_financials(
        basic_salary,
        allowance_position,
        allowance_presence,
        payroll_allocations
      )
    `)
    .eq('status', 'active')

  // 3. Last month expenses (rollover)
  const prevMonth = overlap.month === 1 ? 12 : overlap.month - 1
  const prevYear = overlap.month === 1 ? overlap.year - 1 : overlap.year
  const prevMonthRange = monthRange(prevYear, prevMonth)

  const qLastMonth = supabase
    .from('expenses')
    .select('outlet_id, category, amount')
    .in('category', [
      'sewa_outlet', 'sewa',
      'internet', 'wifi',
      'bonus_crew', 'bonus_leader',
      'bonus_area_manager', 'bonus_regional_manager', 'bonus_korlap',
    ])
    .eq('type', 'expense')
    .gte('expense_date', prevMonthRange.from)
    .lte('expense_date', prevMonthRange.to)

  // 4. Staff outlets untuk manajer & backup crew
  const qStaffOutlets = supabase
    .from('staff_outlets')
    .select(`
      staff_id,
      outlet_id,
      outlet_staff!inner(id, role, sub_role, contract_type, is_active)
    `)
    .eq('outlet_staff.is_active', true)

  // 5. Crew bonus RPC
  // RPC ini berat dan sesekali kena statement timeout (57014) saat database sibuk —
  // tanpa bonus crew, laba bulan itu tampil terlalu tinggi. Coba ulang dua kali dulu.
  const peringatan: string[] = []
  const bonusPromises = uniqueYearMonths.map(async ({ year, month }) => {
    let data: any = null
    let error: any = null
    for (let percobaan = 0; percobaan < 3; percobaan++) {
      ;({ data, error } = await supabase.rpc('get_monthly_crew_bonus', {
        p_month: month,
        p_year: year,
        p_outlet_id: null,
      }))
      if (!error || error.code !== '57014') break
    }
    if (error) {
      console.warn(`Gagal memuat crew bonus (${year}-${month}):`, error.message)
      peringatan.push(`Bonus crew ${year}-${String(month).padStart(2, '0')} gagal dimuat (${error.message}); beban bonus crew bulan itu tidak ikut terhitung.`)
      return []
    }
    const rows = (data ?? []) as any[]
    return rows.map(r => ({
      crew_id: r.crew_id as string,
      outlet_id: r.outlet_id as string,
      outlet_name: r.outlet_name as string,
      total_pcs_outlet: Number(r.total_pcs_outlet) || 0,
      total_bonus: Number(r.total_bonus) || 0,
      period_month: month,
      period_year: year,
    }))
  })

  // 6. Outlet operasional (internal & mitra) untuk alokasi manajer
  const qOpOutlets = supabase
    .from('outlets')
    .select('id, name, slug, type, is_active, status')
    .in('type', ['internal', 'mitra'])

  const [payrollRes, staffRes, lastMonthRes, staffOutletsRes, opOutletsRes, officeStaffRes, ...bonusResults] = await Promise.all([
    qPayroll,
    qStaff,
    qLastMonth,
    qStaffOutlets,
    qOpOutlets,
    qOfficeStaff,
    ...(bonusPromises as Promise<any>[]),
  ])

  const ALLOWED_ROLES = ['crew', 'leader', 'kasir', 'kitchen', 'driver', 'area_manager', 'regional_manager']

  // Staf kantor pusat = karyawan sungguhan yang TIDAK lolos saringan kru outlet
  // di bawah (role kantor, atau kru non-manajer yang berpangkalan di Kantor Pusat).
  const isStafKantor = (s: any, effectiveOutletId: string | null | undefined): boolean => {
    if (!s || isTestOrDevStaff(s)) return false
    const isStockController = (s.name || '').toLowerCase().includes('abyansah') || s.role === 'stock_controller'
    if (isStockController) return false
    if (!ALLOWED_ROLES.includes(s.role)) return true
    const isManager = s.role === 'area_manager' || s.role === 'regional_manager'
    return !isManager && (!effectiveOutletId || effectiveOutletId === KANTOR_PUSAT_ID || isExcludedOutlet(effectiveOutletId))
  }

  const officePayrollRecords: OfficePayrollRecord[] = ((payrollRes.data ?? []) as any[])
    .filter(r => isStafKantor(r.outlet_staff, r.outlet_id || r.outlet_staff?.outlet_id))
    .map(r => {
      const scaled = applySukaShawarmaShareToPayrollRow(r)
      return {
        period_month: Number(r.period_month),
        period_year: Number(r.period_year),
        total_salary: scaled ? Number(scaled.total_salary) || 0 : 0,
      }
    })
    .filter(r => r.total_salary > 0)

  const officeStaffMonthlyTotal = ((officeStaffRes.data ?? []) as any[])
    .filter(s => isStafKantor(s, s.outlet_id))
    .reduce((sum, s) => {
      const fin = Array.isArray(s.staff_financials) ? s.staff_financials[0] : s.staff_financials
      const share = getSukaShawarmaPayrollShare(fin?.payroll_allocations)
      const mealShare = getSukaShawarmaComponentShare(fin?.payroll_allocations, 'meal')
      const kasbonShare = getSukaShawarmaComponentShare(fin?.payroll_allocations, 'kasbon')
      if (share <= 0 && mealShare <= 0 && kasbonShare <= 0) return sum
      const bSalary = scaleAmountByShare(Number(fin?.basic_salary) || 0, share)
      const aMealOrPres = scaleAmountByShare(Number(fin?.allowance_meal || fin?.allowance_presence) || 0, mealShare)
      const aTransport = scaleAmountByShare(Number(fin?.allowance_transport) || 0, share)
      const aComm = scaleAmountByShare(Number(fin?.allowance_communication) || 0, share)
      const aPos = scaleAmountByShare(Number(fin?.allowance_position) || 0, share)
      const ded =
        scaleAmountByShare(Number(fin?.deduction_kasbon) || 0, kasbonShare) +
        scaleAmountByShare(Number(fin?.deduction_bpjs) || 0, share)
      return sum + Math.max(0, bSalary + aMealOrPres + aTransport + aComm + aPos - ded)
    }, 0)

  const crewBonusRecords: CrewBonusRecord[] = bonusResults.flat()
  const bonusOutletIds = new Set(crewBonusRecords.map(c => c.outlet_id))
  const payrollOutletIds = new Set(
    ((payrollRes.data ?? []) as any[])
      .map(r => (r.outlet_id || r.outlet_staff?.outlet_id) as string | undefined)
      .filter((id): id is string => Boolean(id && id !== KANTOR_PUSAT_ID)),
  )

  const operationalOutletIds: string[] = ((opOutletsRes.data ?? []) as any[])
    .filter(o => {
      if (isExcludedOutlet(o)) return false
      // Sawangan internal digantikan oleh Mitra Sawangan DTC agar tidak double-counting
      if (o.slug === 'sawangan-depok-internal') return false
      const isActive = o.is_active === true && o.status === 'active'
      const hadActivityInPeriod = bonusOutletIds.has(o.id) || payrollOutletIds.has(o.id)
      return isActive || hadActivityInPeriod
    })
    .map(o => o.id)

  const opOutletIdSet = new Set(operationalOutletIds)

  // Map penugasan outlet untuk manajer & backup crew
  const staffAssignmentsMap = new Map<string, string[]>()
  const managerMap = new Map<string, ManagerAssignment>()

  for (const row of ((staffOutletsRes.data ?? []) as any[])) {
    const sid = row.staff_id
    if (!staffAssignmentsMap.has(sid)) {
      staffAssignmentsMap.set(sid, [])
    }
    staffAssignmentsMap.get(sid)!.push(row.outlet_id)

    const role = (row.outlet_staff as any)?.role || 'area_manager'
    if (role === 'area_manager' || role === 'regional_manager') {
      if (!managerMap.has(sid)) {
        managerMap.set(sid, { staff_id: sid, role, outlet_ids: [] })
      }
      managerMap.get(sid)!.outlet_ids.push(row.outlet_id)
    }
  }
  const managerAssignments: ManagerAssignment[] = Array.from(managerMap.values())

  function getBackupCrewTargets(
    staffId: string,
    homeOutletId: string | undefined | null,
    isBackup: boolean
  ): string[] {
    if (!isBackup) {
      return homeOutletId ? [homeOutletId] : []
    }
    const assigned = staffAssignmentsMap.get(staffId) || []
    const set = new Set<string>()
    if (homeOutletId && opOutletIdSet.has(homeOutletId)) {
      set.add(homeOutletId)
    }
    assigned.forEach(id => {
      if (opOutletIdSet.has(id)) {
        set.add(id)
      }
    })
    if (set.size === 0 && homeOutletId) {
      set.add(homeOutletId)
    }
    return Array.from(set)
  }

  const payrollRecords: {
    staff_id?: string
    outlet_id: string
    total_salary: number
    bonus?: number
    period_month: number
    period_year: number
    role: string
  }[] = []

  ;((payrollRes.data ?? []) as any[])
    .filter(r => {
      const s = r.outlet_staff
      if (!s) return false
      if (isTestOrDevStaff(s)) return false
      if (!ALLOWED_ROLES.includes(s.role)) return false
      const isManager = s.role === 'area_manager' || s.role === 'regional_manager'
      const effectiveOutletId = r.outlet_id || s.outlet_id
      if (!isManager && (!effectiveOutletId || effectiveOutletId === KANTOR_PUSAT_ID || isExcludedOutlet(effectiveOutletId))) return false
      return true
    })
    .forEach(r => {
      const scaled = applySukaShawarmaShareToPayrollRow(r)
      if (!scaled) return
      const s = r.outlet_staff
      const isManager = s?.role === 'area_manager' || s?.role === 'regional_manager'
      const tot = Number(scaled.total_salary) || 0
      const bon = Number(scaled.bonus) || 0
      const routine = Math.max(0, tot - bon)
      const isBackup = !isManager && (s?.sub_role === 'crew_backup' || s?.contract_type === 'daily')
      const homeOutletId = (r.outlet_id || s?.outlet_id) as string

      if (isBackup && s?.id) {
        const targets = getBackupCrewTargets(s.id, homeOutletId, true)
        if (targets.length > 1) {
          const splitRoutine = distributeEqualSplit(routine, targets)
          targets.forEach(tId => {
            const allocRoutine = splitRoutine.get(tId) || 0
            const allocBonus = tId === homeOutletId ? bon : 0
            payrollRecords.push({
              staff_id: (s?.id || r.staff_id) as string,
              outlet_id: tId,
              total_salary: allocRoutine + allocBonus,
              bonus: allocBonus,
              period_month: Number(r.period_month),
              period_year: Number(r.period_year),
              role: s?.role as string,
            })
          })
          return
        }
      }

      if (homeOutletId) {
        payrollRecords.push({
          staff_id: (s?.id || r.staff_id) as string,
          outlet_id: homeOutletId,
          total_salary: tot,
          bonus: bon,
          period_month: Number(r.period_month),
          period_year: Number(r.period_year),
          role: s?.role as string,
        })
      }
    })

  const staffFinancials: {
    staff_id?: string
    outlet_id: string
    basic_salary: number
    allowance_position: number
    allowance_presence: number
    role: string
  }[] = []

  ;((staffRes.data ?? []) as any[])
    .filter(s => {
      if (!s || s.status !== 'active') return false
      if (isTestOrDevStaff(s)) return false
      if (!ALLOWED_ROLES.includes(s.role)) return false
      const isManager = s.role === 'area_manager' || s.role === 'regional_manager'
      if (!isManager && (!s.outlet_id || s.outlet_id === KANTOR_PUSAT_ID || isExcludedOutlet(s.outlet_id))) return false
      return true
    })
    .forEach(s => {
      const fin = Array.isArray(s.staff_financials) ? s.staff_financials[0] : s.staff_financials
      const share = getSukaShawarmaPayrollShare(fin?.payroll_allocations)
      const mealShare = getSukaShawarmaComponentShare(fin?.payroll_allocations, 'meal')
      if (share <= 0 && mealShare <= 0) return
      const bSalary = scaleAmountByShare(Number(fin?.basic_salary) || 0, share)
      const aPos = scaleAmountByShare(Number(fin?.allowance_position) || 0, share)
      const aPres = scaleAmountByShare(Number(fin?.allowance_presence) || 0, mealShare)
      const isManager = s.role === 'area_manager' || s.role === 'regional_manager'
      const isBackup = !isManager && (s.sub_role === 'crew_backup' || s.contract_type === 'daily')

      if (isBackup) {
        const targets = getBackupCrewTargets(s.id, s.outlet_id, true)
        if (targets.length > 1) {
          const splitBasic = distributeEqualSplit(bSalary, targets)
          const splitPos = distributeEqualSplit(aPos, targets)
          const splitPres = distributeEqualSplit(aPres, targets)
          targets.forEach(tId => {
            staffFinancials.push({
              staff_id: s.id as string,
              outlet_id: tId,
              basic_salary: splitBasic.get(tId) || 0,
              allowance_position: splitPos.get(tId) || 0,
              allowance_presence: splitPres.get(tId) || 0,
              role: s.role as string,
            })
          })
          return
        }
      }

      if (s.outlet_id) {
        staffFinancials.push({
          staff_id: s.id as string,
          outlet_id: s.outlet_id as string,
          basic_salary: bSalary,
          allowance_position: aPos,
          allowance_presence: aPres,
          role: s.role as string,
        })
      }
    })

  const lastMonthExpenses: RolloverExpenseBaseline[] = ((lastMonthRes.data ?? []) as any[]).map(e => ({
    outlet_id: e.outlet_id as string | null,
    category: e.category as string,
    amount: Number(e.amount) || 0,
  }))

  return {
    payrollRecords,
    staffFinancials,
    crewBonusRecords,
    peringatan,
    lastMonthExpenses,
    managerAssignments,
    operationalOutletIds,
    officePayrollRecords,
    officeStaffMonthlyTotal,
  }
}
