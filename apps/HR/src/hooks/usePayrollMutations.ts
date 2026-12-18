'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { PayrollStatus } from '@/lib/types'
import { cekPotonganKasbonSlip, potonganKasbonSlip } from '@/lib/kasbon/potonganSlip'
import { LATE_FEE_PER_MINUTE, dendaTelatBerlaku, getPayrollBreakdown } from '@/lib/payrollBreakdown'
import { hitungRewardAbsensiStaf } from '@/lib/rewardAbsensi'
import { isTestOrDevStaff } from '@/lib/staffFilters'

import {
  isOjtStaff,
  calculateOjtBasicSalary,
  OJT_MONTHLY_BASE_SALARY,
  OJT_STANDARD_WORKING_DAYS,
} from '@/lib/ojtPayrollValidation'

/**
 * Fetch total late minutes and attendance days for all staff in a specific month & year from attendance & attendance_logs
 */
async function fetchMonthlyAttendanceRekap(
  supabase: ReturnType<typeof createClient>,
  month: number,
  year: number
): Promise<{ lateMinutesMap: Map<string, number>; attendanceDaysMap: Map<string, number> }> {
  const startDay = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDate = new Date(year, month, 0).getDate()
  const endDay = `${year}-${String(month).padStart(2, '0')}-${String(lastDate).padStart(2, '0')}`

  const lateMinutesMap = new Map<string, number>()
  const attendanceDaysMap = new Map<string, number>()

  // 1. Rekap absensi per staf di database via hr_rekap_absensi_staf
  const { data: rekap, error: rekapErr } = await supabase.rpc('hr_rekap_absensi_staf', {
    p_from: startDay,
    p_to: endDay,
  })
  if (rekapErr) throw new Error(`Gagal membaca rekap absensi: ${rekapErr.message}`)
  for (const r of (rekap ?? []) as { staff_id: string; hari_masuk: number; telat_menit_total: number }[]) {
    if (r.telat_menit_total > 0) lateMinutesMap.set(r.staff_id, r.telat_menit_total)
    if (r.hari_masuk > 0) attendanceDaysMap.set(r.staff_id, r.hari_masuk)
  }

  // 2. attendance_logs (log manual/sinkron lama). Jumlahkan telat per staf lalu ambil yang
  //    lebih besar dari rekap — dulu yang dibandingkan SATU baris log vs total bulanan,
  //    galat diabaikan, dan tanpa paginasi (terpotong diam-diam di 1.000 baris).
  const telatLog = new Map<string, number>()
  const logsDaySet = new Map<string, Set<string>>()
  const HALAMAN = 1000
  for (let dari = 0; ; dari += HALAMAN) {
    const { data: logs, error: logsErr } = await supabase
      .from('attendance_logs')
      .select('id, staff_id, late_minutes, status, date')
      .gte('date', startDay)
      .lte('date', endDay)
      .order('id', { ascending: true })
      .range(dari, dari + HALAMAN - 1)
    if (logsErr) throw new Error(`Gagal membaca log absensi: ${logsErr.message}`)
    for (const l of (logs ?? []) as { staff_id: string; late_minutes: number | null; status: string | null; date: string | null }[]) {
      const mins = Number(l.late_minutes) || 0
      if (mins > 0) telatLog.set(l.staff_id, (telatLog.get(l.staff_id) ?? 0) + mins)
      if (l.status === 'hadir' && l.date) {
        if (!logsDaySet.has(l.staff_id)) logsDaySet.set(l.staff_id, new Set())
        logsDaySet.get(l.staff_id)!.add(l.date)
      }
    }
    if (!logs || logs.length < HALAMAN) break
  }

  telatLog.forEach((total, staffId) => {
    if (total > (lateMinutesMap.get(staffId) || 0)) lateMinutesMap.set(staffId, total)
  })
  logsDaySet.forEach((dates, staffId) => {
    if (dates.size > (attendanceDaysMap.get(staffId) || 0)) attendanceDaysMap.set(staffId, dates.size)
  })

  return { lateMinutesMap, attendanceDaysMap }
}

/**
 * Fetch automatic monthly sales bonuses for Crew, AM, and RM from RPCs
 */
async function fetchMonthlySalesBonuses(
  supabase: ReturnType<typeof createClient>,
  month: number,
  year: number
): Promise<Map<string, { bonus: number; note: string }>> {
  const bonusMap = new Map<string, { bonus: number; note: string }>()

  try {
    const [crewRes, amRes, rmRes] = await Promise.all([
      supabase.rpc('get_monthly_crew_bonus', { p_month: month, p_year: year, p_outlet_id: null }),
      supabase.rpc('get_monthly_am_bonus', { p_month: month, p_year: year }),
      supabase.rpc('get_monthly_rm_bonus', { p_month: month, p_year: year }),
    ])

    // RPC Supabase MENGEMBALIKAN error (tidak melempar). Bila ditelan, generate/sinkron
    // menulis bonus 0 sambil menampilkan "berhasil" — lebih baik gagal & diulang.
    const rpcGagal = [crewRes, amRes, rmRes].find((r) => r.error)
    if (rpcGagal?.error) {
      throw new Error(`Gagal mengambil bonus penjualan: ${rpcGagal.error.message}`)
    }

    // 1. Crew & Leader Bonuses (mendukung akumulasi multi-outlet bagi crew backup)
    if (crewRes.data && Array.isArray(crewRes.data)) {
      const crewAggMap = new Map<string, { total: number; details: string[] }>()
      crewRes.data.forEach((c: any) => {
        const amount = Number(c.total_bonus) || 0
        if (amount > 0) {
          const daysText = c.attendance_days > 0 ? `${c.attendance_days} hari` : `${c.active_crew_count} kru`
          const outNameClean = (c.outlet_name || '').replace('SUKA SHAWARMA ', '').replace('MITRA SUKA ', 'MITRA ')
          const itemText = `${outNameClean} (${daysText}: Rp ${amount.toLocaleString('id-ID')})`
          const prev = crewAggMap.get(c.crew_id)
          if (prev) {
            prev.total += amount
            prev.details.push(itemText)
          } else {
            crewAggMap.set(c.crew_id, {
              total: amount,
              details: [itemText],
            })
          }
        }
      })

      crewAggMap.forEach((val, staffId) => {
        if (val.details.length > 1) {
          bonusMap.set(staffId, {
            bonus: val.total,
            note: `Sales Bonus Multi-Outlet: Rp ${val.total.toLocaleString('id-ID')} (${val.details.join(', ')})`,
          })
        } else {
          bonusMap.set(staffId, {
            bonus: val.total,
            note: `Sales Bonus: Rp ${val.total.toLocaleString('id-ID')} (${val.details[0]})`,
          })
        }
      })
    }

    // 2. Area Manager Bonuses
    if (amRes.data && Array.isArray(amRes.data)) {
      amRes.data.forEach((a: any) => {
        const amount = Number(a.total_bonus) || 0
        if (amount > 0) {
          bonusMap.set(a.staff_id, {
            bonus: amount,
            note: `Sales Bonus AM: Rp ${amount.toLocaleString('id-ID')} (${a.total_pcs} pcs x Rp 50)`,
          })
        }
      })
    }

    // 3. Regional Manager Bonuses
    if (rmRes.data && Array.isArray(rmRes.data)) {
      rmRes.data.forEach((r: any) => {
        const amount = Number(r.total_bonus) || 0
        if (amount > 0) {
          bonusMap.set(r.staff_id, {
            bonus: amount,
            note: `Sales Bonus RM: Rp ${amount.toLocaleString('id-ID')} (${r.total_pcs_global} pcs x Rp 50)`,
          })
        }
      })
    }
  } catch (e) {
    console.error('Error fetching monthly sales bonuses:', e)
    throw e
  }

  return bonusMap
}

/**
 * Satu rumus bonus untuk Generate, Sync Gaji dari DB, dan kedua tombol Sinkron:
 * bonus penjualan POS (hanya staf aktif) → kalau nol, reward absensi staf office →
 * kalau tetap nol, sales_bonus manual di master gaji. Dulu tiap jalur punya versi
 * sendiri: sinkron membuang bonus manual, Sync Gaji tak memberi reward absensi.
 */
function tentukanBonusSlip({
  staff,
  salesBonusMap,
  basicSalary,
  attendanceDays,
  rawLateMinutes,
  manualSalesBonus,
}: {
  staff: { id: string; role?: string | null; status?: string | null }
  salesBonusMap: Map<string, { bonus: number; note: string }>
  basicSalary: number
  attendanceDays: number
  rawLateMinutes: number
  manualSalesBonus: number
}): { amount: number; note: string | null } {
  const aktif = !staff.status || staff.status === 'active'
  const autoBonusInfo = aktif ? salesBonusMap.get(staff.id) : undefined
  const rewardAbsensiInfo = hitungRewardAbsensiStaf({
    role: staff.role,
    status: staff.status,
    basicSalary,
    attendanceDays,
    lateMinutes: rawLateMinutes,
  })
  const resolved = autoBonusInfo?.bonus ? autoBonusInfo : rewardAbsensiInfo
  const otomatis = resolved?.bonus || 0
  if (otomatis > 0) return { amount: otomatis, note: resolved?.note || null }
  if (manualSalesBonus > 0) {
    return { amount: manualSalesBonus, note: `Sales Bonus: Rp ${manualSalesBonus.toLocaleString('id-ID')}` }
  }
  return { amount: 0, note: null }
}

function buildPayrollRecordRow({
  staff,
  month,
  year,
  attendanceDaysMap,
  lateMinutesMap,
  salesBonusMap,
  kasbonMap,
}: {
  staff: any
  month: number
  year: number
  attendanceDaysMap: Map<string, number>
  lateMinutesMap: Map<string, number>
  salesBonusMap: Map<string, { bonus: number; note: string }>
  kasbonMap: Map<string, number>
}) {
  const fin = Array.isArray(staff.staff_financials)
    ? staff.staff_financials[0]
    : staff.staff_financials

  const isOjt = isOjtStaff(staff)
  const attendanceDays = attendanceDaysMap.get(staff.id) || 0

  let basicSalary = Number(fin?.basic_salary) || 0
  if (isOjt) {
    // Prorata OJT: Rp 2.000.000 / 26 * jumlah hadir
    const baseRate = basicSalary > 0 ? basicSalary : OJT_MONTHLY_BASE_SALARY
    basicSalary = calculateOjtBasicSalary(attendanceDays, baseRate, OJT_STANDARD_WORKING_DAYS)
  }
  const allowanceMeal = Number(fin?.allowance_meal) || Number(fin?.allowance_presence) || 0
  const allowanceTransport = Number(fin?.allowance_transport) || 0
  const allowanceCommunication = Number(fin?.allowance_communication) || 0
  const allowancePosition = Number(fin?.allowance_position) || 0
  const staffSalesBonus = Number(fin?.sales_bonus) || 0

  const rawLateMinutes = lateMinutesMap.get(staff.id) || 0
  const lateMinutes = dendaTelatBerlaku(staff) ? rawLateMinutes : 0
  const lateDeduction = lateMinutes * LATE_FEE_PER_MINUTE
  const kasbonActive = kasbonMap.get(staff.id) || 0
  const kasbonDeduction = kasbonActive // hanya kasbon yang sudah dicairkan finance; nilai manual master tak dipakai
  const bpjsDeduction = Number(fin?.deduction_bpjs) || 0

  const totalDeductions = lateDeduction + kasbonDeduction + bpjsDeduction
  const deductionNotes: string[] = []
  if (kasbonDeduction > 0) {
    deductionNotes.push(`Kasbon: Rp ${kasbonDeduction.toLocaleString('id-ID')}`)
  }
  if (bpjsDeduction > 0) {
    deductionNotes.push(`BPJS: Rp ${bpjsDeduction.toLocaleString('id-ID')}`)
  }
  if (lateMinutes > 0) {
    deductionNotes.push(`Telat (${lateMinutes} mnt x Rp 1.000): Rp ${lateDeduction.toLocaleString('id-ID')}`)
  }

  const { amount: finalSalesBonus, note: bonusNote } = tentukanBonusSlip({
    staff,
    salesBonusMap,
    basicSalary,
    attendanceDays,
    rawLateMinutes,
    manualSalesBonus: staffSalesBonus,
  })

  const totalEarnings =
    basicSalary +
    allowanceMeal +
    allowanceTransport +
    allowanceCommunication +
    allowancePosition +
    finalSalesBonus
  const totalSalary = Math.max(0, totalEarnings - totalDeductions)

  return {
    staff_id: staff.id,
    period_month: month,
    period_year: year,
    basic_salary: basicSalary,
    allowance_meal: allowanceMeal,
    allowance_transport: allowanceTransport,
    allowance_communication: allowanceCommunication,
    sales_bonus: finalSalesBonus,
    deduction_kasbon: kasbonDeduction,
    deduction_bpjs: bpjsDeduction,
    allowance_position: allowancePosition,
    allowance_presence: allowanceMeal,
    bonus: finalSalesBonus,
    bonus_note: bonusNote,
    deductions: totalDeductions,
    deduction_note: deductionNotes.join(' | ') || null,
    total_salary: totalSalary,
    status: 'draft' as PayrollStatus,
  }
}


/**
 * Potongan kasbon di slip hanya boleh sebesar sisa kasbon yang sudah dicairkan finance
 * (status 'active'). Kasbon manual di luar sistem ditolak — keputusan owner 13 Nov 2026.
 */
async function pastikanPotonganKasbonSah(
  supabase: ReturnType<typeof createClient>,
  slips: { staff_id: string; deduction_kasbon: number | null; deduction_note: string | null }[],
): Promise<void> {
  const diminta = new Map<string, number>()
  for (const s of slips) {
    const n = potonganKasbonSlip(s)
    if (n > 0) diminta.set(s.staff_id, (diminta.get(s.staff_id) ?? 0) + n)
  }
  if (diminta.size === 0) return
  const ids = [...diminta.keys()]
  const [{ data: aktif, error: errAktif }, { data: staf, error: errStaf }] = await Promise.all([
    supabase.from('cash_advances').select('staff_id, remaining').in('staff_id', ids).eq('status', 'active').eq('status_hr', 'approved'),
    supabase.from('outlet_staff').select('id, name').in('id', ids),
  ])
  if (errAktif) throw errAktif
  if (errStaf) throw errStaf
  const sisa = new Map<string, number>()
  for (const k of aktif ?? []) sisa.set(k.staff_id, (sisa.get(k.staff_id) ?? 0) + (Number(k.remaining) || 0))
  const nama = new Map((staf ?? []).map((x) => [x.id, x.name as string]))
  const galat = ids
    .map((id) => cekPotonganKasbonSlip(diminta.get(id) ?? 0, sisa.get(id) ?? 0, nama.get(id) ?? 'staf'))
    .filter((g): g is string => g !== null)
  if (galat.length > 0) throw new Error(galat.join('\n'))
}

export function usePayrollMutations() {
  const supabase = createClient()
  const queryClient = useQueryClient()

  const generate = useMutation({
    mutationFn: async ({ month, year }: { month: number; year: number }) => {
      /* 1. Fetch all eligible staff with their financials */
      const { data: staff, error: staffErr } = await supabase
        .from('outlet_staff')
        .select(`
          id,
          name,
          role,
          sub_role,
          onboarding_stage,
          contract_type,
          username,
          status,
          is_active,
          account_category,
          outlet_id,
          resign_date,
          staff_financials(
            basic_salary,
            allowance_meal,
            allowance_transport,
            allowance_communication,
            sales_bonus,
            deduction_kasbon,
            deduction_bpjs,
            allowance_position,
            allowance_presence,
            payroll_allocations
          )
        `)
        .neq('role', 'kiosk')

      if (staffErr) throw staffErr

      // Filter: Hanya staf operasional (employee) yang aktif atau yang resign di bulan ini
      const eligibleStaff = (staff || []).filter((s: any) => {
        if (isTestOrDevStaff(s)) return false

        // Trainee tahap 1 (orientasi 7 hari) dibayar uang makan harian via petty cash, bukan via payroll bulanan
        if (s.onboarding_stage === 'training_7_days') return false

        const isActive = s.status === 'active' || s.is_active === true
        if (isActive) return true

        // Karyawan non-aktif tapi keluar di bulan berjalan (tetap dibayarkan jika memiliki gaji/settlement)
        if (s.resign_date) {
          const rDate = new Date(s.resign_date)
          const rMonth = rDate.getMonth() + 1
          const rYear = rDate.getFullYear()
          if (rMonth === month && rYear === year) {
            const fin = Array.isArray(s.staff_financials) ? s.staff_financials[0] : s.staff_financials
            if ((Number(fin?.basic_salary) || 0) > 0) {
              return true
            }
          }
        }

        return false
      })

      if (eligibleStaff.length === 0) throw new Error('Tidak ada staf yang memenuhi syarat ditemukan.')

      /* 2. Fetch Automatic Attendance Late Minutes & Attendance Days */
      const { lateMinutesMap, attendanceDaysMap } = await fetchMonthlyAttendanceRekap(supabase, month, year)

      /* 3. Fetch Automatic Sales Bonuses (Crew, AM, RM) */
      const salesBonusMap = await fetchMonthlySalesBonuses(supabase, month, year)

      /* 4. Fetch active Kasbon (Cash Advances) that are APPROVED by HR */
      const { data: kasbons } = await supabase
        .from('cash_advances')
        .select('staff_id, remaining, amount, installment_months')
        .eq('status', 'active')
        .eq('status_hr', 'approved')

      const kasbonMap = new Map<string, number>()
      kasbons?.forEach((k: any) => {
        const prev = kasbonMap.get(k.staff_id) || 0
        const rem = Number(k.remaining) || 0
        const amt = Number(k.amount) || rem
        const months = Number(k.installment_months) || 1
        const monthlyInstallment = months > 1 ? Math.min(rem, Math.ceil(amt / months)) : rem
        kasbonMap.set(k.staff_id, prev + monthlyInstallment)
      })

      /* 5. Build payroll rows with auto late deduction, kasbon, and sales bonus */
      const rows = eligibleStaff.map((s: any) => {
        const fin = Array.isArray(s.staff_financials)
          ? s.staff_financials[0]
          : s.staff_financials

        const isOjt = isOjtStaff(s)
        const attendanceDays = attendanceDaysMap.get(s.id) || 0

        let basicSalary = Number(fin?.basic_salary) || 0
        if (isOjt) {
          // Prorata OJT: Rp 2.000.000 / 26 * jumlah hadir
          const baseRate = basicSalary > 0 ? basicSalary : OJT_MONTHLY_BASE_SALARY
          basicSalary = calculateOjtBasicSalary(attendanceDays, baseRate, OJT_STANDARD_WORKING_DAYS)
        }
        const allowanceMeal = Number(fin?.allowance_meal) || Number(fin?.allowance_presence) || 0
        const allowanceTransport = Number(fin?.allowance_transport) || 0
        const allowanceCommunication = Number(fin?.allowance_communication) || 0
        const allowancePosition = Number(fin?.allowance_position) || 0
        const staffSalesBonus = Number(fin?.sales_bonus) || 0

        const rawLateMinutes = lateMinutesMap.get(s.id) || 0
        const lateMinutes = dendaTelatBerlaku(s) ? rawLateMinutes : 0
        const lateDeduction = lateMinutes * LATE_FEE_PER_MINUTE
        const kasbonActive = kasbonMap.get(s.id) || 0
        const kasbonDeduction = kasbonActive // hanya kasbon yang sudah dicairkan finance; nilai manual master tak dipakai
        const bpjsDeduction = Number(fin?.deduction_bpjs) || 0

        const totalDeductions = lateDeduction + kasbonDeduction + bpjsDeduction
        const deductionNotes: string[] = []
        if (kasbonDeduction > 0) {
          deductionNotes.push(`Kasbon: Rp ${kasbonDeduction.toLocaleString('id-ID')}`)
        }
        if (bpjsDeduction > 0) {
          deductionNotes.push(`BPJS: Rp ${bpjsDeduction.toLocaleString('id-ID')}`)
        }
        if (lateMinutes > 0) {
          deductionNotes.push(`Telat (${lateMinutes} mnt x Rp 1.000): Rp ${lateDeduction.toLocaleString('id-ID')}`)
        }

        // Status kosong dianggap aktif di helper; di Generate hanya status 'active' yang dapat bonus POS.
        const { amount: finalSalesBonus, note: bonusNote } = tentukanBonusSlip({
          staff: { id: s.id, role: s.role, status: s.status ?? 'inactive' },
          salesBonusMap,
          basicSalary,
          attendanceDays,
          rawLateMinutes,
          manualSalesBonus: staffSalesBonus,
        })

        const totalEarnings =
          basicSalary +
          allowanceMeal +
          allowanceTransport +
          allowanceCommunication +
          allowancePosition +
          finalSalesBonus
        const totalSalary = Math.max(0, totalEarnings - totalDeductions)

        return {
          staff_id: s.id,
          period_month: month,
          period_year: year,
          basic_salary: basicSalary,
          allowance_meal: allowanceMeal,
          allowance_transport: allowanceTransport,
          allowance_communication: allowanceCommunication,
          sales_bonus: finalSalesBonus,
          deduction_kasbon: kasbonDeduction,
          deduction_bpjs: bpjsDeduction,
          allowance_position: allowancePosition,
          allowance_presence: allowanceMeal,
          bonus: finalSalesBonus,
          bonus_note: bonusNote,
          deductions: totalDeductions,
          deduction_note: deductionNotes.join(' | ') || null,
          total_salary: totalSalary,
          status: 'draft' as PayrollStatus,
        }
      })

      /* 6. Hanya buat slip yang BELUM ada. Upsert lama menimpa slip final/dibayar
       *    kembali ke draft (lembur manual hilang, kasbon terpotong ulang saat finalisasi). */
      const { data: sudahAda, error: sudahAdaErr } = await supabase
        .from('payroll_records')
        .select('staff_id')
        .eq('period_month', month)
        .eq('period_year', year)
      // (Bila daftar ini terpotong batas 1.000 baris, insert gagal karena bentrok unik —
      //  gagal aman, tidak ada slip yang tertimpa.)
      if (sudahAdaErr) throw sudahAdaErr
      const adaSet = new Set((sudahAda ?? []).map((r: any) => r.staff_id))
      const baru = rows.filter((r: any) => !adaSet.has(r.staff_id))
      if (baru.length === 0) return 0

      const { error: insertErr } = await supabase.from('payroll_records').insert(baru)

      if (insertErr) throw insertErr

      return baru.length
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })

  const syncAttendanceDeductions = useMutation({
    mutationFn: async ({ month, year }: { month: number; year: number }) => {
      // 1. Fetch current draft slips
      const { data: slips, error: slipsErr } = await supabase
        .from('payroll_records')
        .select(`
          *,
          outlet_staff:staff_id(
            id,
            role,
            status,
            outlet_id,
            onboarding_stage,
            sub_role,
            contract_type,
            staff_financials(basic_salary, sales_bonus)
          )
        `)
        .eq('period_month', month)
        .eq('period_year', year)
        .eq('status', 'draft')

      if (slipsErr) throw slipsErr
      if (!slips || slips.length === 0) throw new Error('Tidak ada slip draft untuk disinkronkan.')

      // 2. Fetch monthly late minutes, attendance days & sales bonuses
      const { lateMinutesMap, attendanceDaysMap } = await fetchMonthlyAttendanceRekap(supabase, month, year)
      const salesBonusMap = await fetchMonthlySalesBonuses(supabase, month, year)

      let updatedCount = 0

      for (const slip of slips) {
        const stafSlip = Array.isArray(slip.outlet_staff) ? slip.outlet_staff[0] : slip.outlet_staff
        const prevBd = getPayrollBreakdown(slip as any)
        const rawLateMinutes = lateMinutesMap.get(slip.staff_id) || 0
        const attendanceDays = attendanceDaysMap.get(slip.staff_id) || 0
        const lateMinutes = dendaTelatBerlaku(stafSlip as any) ? rawLateMinutes : 0
        const lateDeduction = lateMinutes * LATE_FEE_PER_MINUTE

        // Pertahankan kasbon, BPJS, dan Potongan Lain (ganti rugi) yang sudah tercatat
        const kasbonDeduction = prevBd.cashAdvanceDeduction
        const bpjsDeduction = prevBd.bpjsDeduction
        const otherDeduction = prevBd.otherDeduction
        const totalDeductions = kasbonDeduction + lateDeduction + bpjsDeduction + otherDeduction
        const dedNotes: string[] = []
        if (kasbonDeduction > 0) dedNotes.push(`Kasbon: Rp ${kasbonDeduction.toLocaleString('id-ID')}`)
        if (bpjsDeduction > 0) dedNotes.push(`BPJS: Rp ${bpjsDeduction.toLocaleString('id-ID')}`)
        if (lateMinutes > 0) {
          dedNotes.push(`Telat (${lateMinutes} mnt x Rp 1.000): Rp ${lateDeduction.toLocaleString('id-ID')}`)
        }
        if (otherDeduction > 0) {
          dedNotes.push(`Potongan Lain: Rp ${otherDeduction.toLocaleString('id-ID')}`)
        }

        // For OJT staff, recalculate basic salary based on attendance
        const isOjt = isOjtStaff(stafSlip as any)
        let basicSalary = Number(slip.basic_salary) || 0
        if (isOjt) {
          const finRaw = stafSlip?.staff_financials
          const fin = Array.isArray(finRaw) ? finRaw[0] : finRaw
          const finBase = Number(fin?.basic_salary) || 0
          const baseRate = finBase > 0 ? finBase : OJT_MONTHLY_BASE_SALARY
          basicSalary = calculateOjtBasicSalary(attendanceDays, baseRate, OJT_STANDARD_WORKING_DAYS)
        }

        // Sync sales bonus & reward absensi while preserving overtime, transport, and communication notes
        const currentOvertime = prevBd.overtime
        const finSlipRaw = stafSlip?.staff_financials
        const finSlip = Array.isArray(finSlipRaw) ? finSlipRaw[0] : finSlipRaw
        const { amount: autoBonusAmount, note: autoBonusNote } = tentukanBonusSlip({
          staff: { id: slip.staff_id, role: stafSlip?.role, status: stafSlip?.status },
          salesBonusMap,
          basicSalary,
          attendanceDays,
          rawLateMinutes,
          manualSalesBonus: Number((finSlip as any)?.sales_bonus) || 0,
        })
        const totalBonus = currentOvertime + autoBonusAmount

        const bonusNotes: string[] = []
        if (currentOvertime > 0) bonusNotes.push(`Lembur: Rp ${currentOvertime.toLocaleString('id-ID')}`)
        if ((Number(slip.allowance_transport) || 0) > 0) {
          bonusNotes.push(`Transport: Rp ${(Number(slip.allowance_transport) || 0).toLocaleString('id-ID')}`)
        }
        if ((Number(slip.allowance_communication) || 0) > 0) {
          bonusNotes.push(`Komunikasi: Rp ${(Number(slip.allowance_communication) || 0).toLocaleString('id-ID')}`)
        }
        if (autoBonusNote) bonusNotes.push(autoBonusNote)

        const tunjanganMakan = Number(slip.allowance_meal) || Number(slip.allowance_presence) || 0
        const totalEarnings =
          basicSalary +
          tunjanganMakan +
          (Number(slip.allowance_transport) || 0) +
          (Number(slip.allowance_communication) || 0) +
          (Number(slip.allowance_position) || 0) +
          Number(totalBonus)

        const totalSalary = Math.max(0, totalEarnings - totalDeductions)

        const { error: updErr } = await supabase
          .from('payroll_records')
          .update({
            basic_salary: basicSalary,
            sales_bonus: autoBonusAmount,
            bonus: totalBonus,
            bonus_note: bonusNotes.join(' | ') || null,
            deductions: totalDeductions,
            deduction_note: dedNotes.join(' | ') || null,
            total_salary: totalSalary,
            updated_at: new Date().toISOString(),
          })
          .eq('id', slip.id)

        if (updErr) throw new Error(`Gagal update slip ${slip.id}: ${updErr.message}`)
        updatedCount++
      }

      return updatedCount
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })

  /**
   * Sinkronisasi AMAN: hanya memperbarui Sales Bonus POS (kru/AM/RM) dan
   * Reward Absensi Staff Office (0 telat) pada slip draft TANPA menimpa
   * denda telat manual, potongan lain, kasbon, maupun lembur.
   */
  const syncBonusAndRewardOnly = useMutation({
    mutationFn: async ({ month, year }: { month: number; year: number }) => {
      const { data: slips, error: slipsErr } = await supabase
        .from('payroll_records')
        .select('*, outlet_staff:staff_id(id, name, role, status, outlet_id, staff_financials(sales_bonus))')
        .eq('period_month', month)
        .eq('period_year', year)
        // Slip draft + slip yang gajinya sudah final tapi bonusnya belum (termin bonus tgl 3).
        .or('status.eq.draft,bonus_status.eq.draft')

      if (slipsErr) throw slipsErr
      if (!slips || slips.length === 0) throw new Error('Tidak ada slip yang bonusnya masih bisa disinkronkan.')

      const [{ lateMinutesMap, attendanceDaysMap }, salesBonusMap] = await Promise.all([
        fetchMonthlyAttendanceRekap(supabase, month, year),
        fetchMonthlySalesBonuses(supabase, month, year),
      ])

      let updatedCount = 0
      let rewardCount = 0

      for (const slip of slips) {
        const stafSlip = Array.isArray(slip.outlet_staff) ? slip.outlet_staff[0] : slip.outlet_staff
        if (stafSlip?.status && stafSlip.status !== 'active') continue

        const prevBd = getPayrollBreakdown(slip as any)
        const rawLateMinutes = lateMinutesMap.get(slip.staff_id) || 0
        const attendanceDays = attendanceDaysMap.get(slip.staff_id) || 0
        const basicSalary = Number(slip.basic_salary) || 0

        const finSlipRaw = (stafSlip as any)?.staff_financials
        const finSlip = Array.isArray(finSlipRaw) ? finSlipRaw[0] : finSlipRaw
        const autoBonusInfo = salesBonusMap.get(slip.staff_id)
        const resolved = tentukanBonusSlip({
          staff: { id: slip.staff_id, role: stafSlip?.role, status: stafSlip?.status },
          salesBonusMap,
          basicSalary,
          attendanceDays,
          rawLateMinutes,
          manualSalesBonus: Number(finSlip?.sales_bonus) || 0,
        })
        if (resolved.amount > 0 && !autoBonusInfo?.bonus && /^reward absensi/i.test(resolved.note ?? '')) rewardCount++

        const newSalesBonus = resolved.amount
        const currentOvertime = prevBd.overtime
        const newBonus = currentOvertime + newSalesBonus

        // Pertahankan catatan non-bonus (Lembur, Transport, Komunikasi) dan ganti bagian bonus/reward saja
        const preservedParts = (slip.bonus_note || '')
          .split('|')
          .map((p: string) => p.trim())
          .filter(Boolean)
          .filter((p: string) => !/^(sales bonus|reward absensi)/i.test(p))
        if (resolved.note) preservedParts.push(resolved.note)
        const newBonusNote = preservedParts.join(' | ') || null

        const totalEarnings =
          prevBd.basicSalary +
          prevBd.mealAllowance +
          prevBd.transportAllowance +
          prevBd.communicationAllowance +
          prevBd.positionAllowance +
          currentOvertime +
          newSalesBonus
        const newTotalSalary = Math.max(0, totalEarnings - prevBd.totalDeductions)

        if (
          Math.round(Number(slip.sales_bonus) || 0) === newSalesBonus &&
          Math.round(Number(slip.bonus) || 0) === newBonus &&
          (slip.bonus_note || null) === newBonusNote &&
          Math.round(Number(slip.total_salary) || 0) === newTotalSalary
        ) {
          continue
        }

        const { error: updErr } = await supabase
          .from('payroll_records')
          .update({
            sales_bonus: newSalesBonus,
            bonus: newBonus,
            bonus_note: newBonusNote,
            total_salary: newTotalSalary,
            updated_at: new Date().toISOString(),
          })
          .eq('id', slip.id)

        if (updErr) throw new Error(`Gagal sinkron bonus ${stafSlip?.name || slip.id}: ${updErr.message}`)
        updatedCount++
      }

      return { updatedCount, rewardCount }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })

  const updateSlip = useMutation({
    mutationFn: async ({
      id,
      basic_salary,
      allowance_meal,
      allowance_transport,
      allowance_communication,
      sales_bonus,
      deduction_kasbon,
      deduction_bpjs,
      allowance_position,
      allowance_presence,
      bonus,
      bonus_note,
      deductions,
      deduction_note,
    }: {
      id: string
      basic_salary: number
      allowance_meal?: number
      allowance_transport?: number
      allowance_communication?: number
      sales_bonus?: number
      deduction_kasbon?: number
      deduction_bpjs?: number
      allowance_position: number
      allowance_presence: number
      bonus: number
      bonus_note: string | null
      deductions: number
      deduction_note: string | null
    }) => {
      const meal = allowance_meal !== undefined ? allowance_meal : allowance_presence
      const totalEarnings =
        basic_salary +
        meal +
        (allowance_transport || 0) +
        (allowance_communication || 0) +
        allowance_position +
        bonus
      const totalSalary = Math.max(0, totalEarnings - deductions)

      const patch: Record<string, unknown> = {
        basic_salary,
        allowance_position,
        allowance_presence: meal,
        bonus,
        bonus_note,
        deductions,
        deduction_note,
        total_salary: totalSalary,
      }
      if (allowance_meal !== undefined) patch.allowance_meal = allowance_meal
      if (allowance_transport !== undefined) patch.allowance_transport = allowance_transport
      if (allowance_communication !== undefined) patch.allowance_communication = allowance_communication
      if (sales_bonus !== undefined) patch.sales_bonus = sales_bonus
      if (deduction_kasbon !== undefined) patch.deduction_kasbon = deduction_kasbon
      if (deduction_bpjs !== undefined) patch.deduction_bpjs = deduction_bpjs

      // UI hanya mengizinkan edit slip non-final; jaga juga di query supaya slip yang
      // difinalisasi user lain saat modal masih terbuka tidak tertimpa.
      const { data: diubah, error } = await supabase
        .from('payroll_records')
        .update(patch)
        .eq('id', id)
        .neq('status', 'finalized')
        .select('id')

      if (error) throw error
      if (!diubah || diubah.length === 0) {
        throw new Error('Slip sudah difinalisasi — muat ulang halaman, perubahan tidak disimpan')
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })

  const finalizeAll = useMutation({
    mutationFn: async ({ month, year }: { month: number; year: number }) => {
      // 1. Fetch all draft slips in this period
      const { data: draftSlips, error: slipsErr } = await supabase
        .from('payroll_records')
        .select('*')
        .eq('period_month', month)
        .eq('period_year', year)
        .eq('status', 'draft')

      if (slipsErr) throw slipsErr
      if (!draftSlips || draftSlips.length === 0) {
        throw new Error('Tidak ada slip draft untuk difinalisasi.')
      }

      // 2a. Cek awal agar pesan galat menyebut SEMUA staf bermasalah sekaligus.
      await pastikanPotonganKasbonSah(supabase, draftSlips)

      // 2b. Potong kasbon + tandai final dalam SATU transaksi DB (migration 20261216140000).
      //     Dulu dikerjakan slip demi slip dari browser: gagal di tengah / klik ganda →
      //     kasbon terpotong dua kali. RPC mengunci slip & kasbon, semua-atau-tidak-sama-sekali.
      const { data: hasil, error: errFinal } = await supabase.rpc('finalisasi_slip_payroll', {
        p_slip_ids: draftSlips.map((s: any) => s.id),
      })
      if (errFinal) throw errFinal
      const h = (hasil ?? {}) as { finalized?: number; kasbon_dipotong?: number }

      return {
        finalizedCount: h.finalized ?? 0,
        settledKasbonCount: h.kasbon_dipotong ?? 0,
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
      queryClient.invalidateQueries({ queryKey: ['cash-advances'] })
      queryClient.invalidateQueries({ queryKey: ['perizinan-summary'] })
      queryClient.invalidateQueries({ queryKey: ['hr-activity'] })
    },
  })

  const finalizeSlip = useMutation({
    mutationFn: async ({ id }: { id: string }) => {
      const { data: slip, error: slipErr } = await supabase
        .from('payroll_records')
        .select('*')
        .eq('id', id)
        .single()

      if (slipErr) throw slipErr
      if (!slip) throw new Error('Slip tidak ditemukan.')
      if (slip.status === 'finalized') throw new Error('Slip sudah berstatus final.')

      await pastikanPotonganKasbonSah(supabase, [slip])

      // Potong kasbon + final dalam satu transaksi (lihat finalizeAll).
      const { data: hasil, error: errFinal } = await supabase.rpc('finalisasi_slip_payroll', {
        p_slip_ids: [id],
      })
      if (errFinal) throw errFinal
      if (((hasil ?? {}) as { finalized?: number }).finalized !== 1) {
        throw new Error('Slip sudah difinalisasi oleh pengguna lain — muat ulang halaman.')
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
      queryClient.invalidateQueries({ queryKey: ['cash-advances'] })
      queryClient.invalidateQueries({ queryKey: ['perizinan-summary'] })
      queryClient.invalidateQueries({ queryKey: ['hr-activity'] })
    },
  })

  /**
   * Sync basic_salary (dan tunjangan) dari staff_financials ke payroll_records draft,
   * membersihkan slip staf nonaktif yang 0 rupiah, dan OTOMATIS mendeteksi serta menambahkan
   * staf aktif baru yang belum memiliki slip sama sekali pada periode ini.
   */
  const syncSalaryFromDatabase = useMutation({
    mutationFn: async ({
      month,
      year,
      forceAll = true,
    }: {
      month: number
      year: number
      forceAll?: boolean
    }) => {
      // 1. Fetch slip draft yang perlu di-sync
      let query = supabase
        .from('payroll_records')
        .select(`
          id,
          staff_id,
          basic_salary,
          allowance_meal,
          allowance_transport,
          allowance_communication,
          allowance_position,
          allowance_presence,
          bonus,
          deductions,
          deduction_note,
          bonus_note,
          outlet_staff:staff_id(
            id,
            name,
            status,
            is_active,
            onboarding_stage,
            sub_role,
            contract_type
          )
        `)
        .eq('period_month', month)
        .eq('period_year', year)
        .eq('status', 'draft')

      if (!forceAll) {
        query = query.eq('basic_salary', 0)
      }

      const { data: slips, error: slipsErr } = await query
      if (slipsErr) throw slipsErr

      // 2. Fetch rekap absensi untuk staf OJT & denda keterlambatan
      const { lateMinutesMap, attendanceDaysMap } = await fetchMonthlyAttendanceRekap(supabase, month, year)
      const salesBonusMap = await fetchMonthlySalesBonuses(supabase, month, year)

      const { data: kasbons } = await supabase
        .from('cash_advances')
        .select('staff_id, remaining, amount, installment_months')
        .eq('status', 'active')
        .eq('status_hr', 'approved')

      const kasbonMap = new Map<string, number>()
      kasbons?.forEach((k: any) => {
        const prev = kasbonMap.get(k.staff_id) || 0
        const rem = Number(k.remaining) || 0
        const amt = Number(k.amount) || rem
        const months = Number(k.installment_months) || 1
        const monthlyInstallment = months > 1 ? Math.min(rem, Math.ceil(amt / months)) : rem
        kasbonMap.set(k.staff_id, prev + monthlyInstallment)
      })

      let updatedCount = 0
      let skippedCount = 0
      const inactiveSlipIdsToDelete: string[] = []

      // 3. Update slip draft yang sudah ada
      if (slips && slips.length > 0) {
        const staffIds = slips.map((s: any) => s.staff_id)
        const { data: financials, error: finErr } = await supabase
          .from('staff_financials')
          .select('staff_id, basic_salary, allowance_meal, allowance_transport, allowance_communication, allowance_position, allowance_presence, deduction_bpjs, payroll_allocations')
          .in('staff_id', staffIds)

        if (finErr) throw finErr

        const finMap = new Map<string, any>()
        financials?.forEach((f: any) => finMap.set(f.staff_id, f))

        for (const slip of slips) {
          const staffObj = Array.isArray(slip.outlet_staff) ? slip.outlet_staff[0] : slip.outlet_staff
          const isInactive = staffObj?.status === 'inactive' || staffObj?.is_active === false
          const isOjt = isOjtStaff(staffObj as any)

          const fin = finMap.get(slip.staff_id)
          let basicSalary = Number(fin?.basic_salary) || 0

          // Jika staf di DB berstatus nonaktif dan tidak memiliki gaji aktif / settlement (basic_salary === 0),
          // bersihkan slip draft-nya agar tidak menjadi slip hantu di payroll aktif
          if (isInactive && basicSalary === 0) {
            inactiveSlipIdsToDelete.push(slip.id)
            continue
          }

          if (!fin && !isOjt) {
            skippedCount++
            continue
          }
          if (isOjt) {
            const attendanceDays = attendanceDaysMap.get(slip.staff_id) || 0
            const baseRate = basicSalary > 0 ? basicSalary : OJT_MONTHLY_BASE_SALARY
            basicSalary = calculateOjtBasicSalary(attendanceDays, baseRate, OJT_STANDARD_WORKING_DAYS)
          } else if (!forceAll && basicSalary === 0) {
            // Data di staff_financials juga 0, tidak bisa sync
            skippedCount++
            continue
          }

          const allowanceMeal =
            fin?.allowance_meal !== undefined && fin?.allowance_meal !== null
              ? Number(fin.allowance_meal)
              : Number(fin?.allowance_presence) || 0
          const allowanceTransport = Number(fin?.allowance_transport) || 0
          const allowanceCommunication = Number(fin?.allowance_communication) || 0
          const allowancePosition = Number(fin?.allowance_position) || 0

          // Pertahankan bonus & potongan yang sudah ada, hanya update komponen gaji pokok
          const currentBonus = Number(slip.bonus) || 0
          const currentDeductions = Number(slip.deductions) || 0

          const totalEarnings =
            basicSalary +
            allowanceMeal +
            allowanceTransport +
            allowanceCommunication +
            allowancePosition +
            currentBonus
          const totalSalary = Math.max(0, totalEarnings - currentDeductions)

          const { error: updateErr } = await supabase
            .from('payroll_records')
            .update({
              basic_salary: basicSalary,
              allowance_meal: allowanceMeal,
              allowance_transport: allowanceTransport,
              allowance_communication: allowanceCommunication,
              allowance_position: allowancePosition,
              allowance_presence: allowanceMeal,
              total_salary: totalSalary,
            })
            .eq('id', slip.id)

          if (!updateErr) updatedCount++
          else skippedCount++
        }

        if (inactiveSlipIdsToDelete.length > 0) {
          const { error: delErr } = await supabase
            .from('payroll_records')
            .delete()
            .in('id', inactiveSlipIdsToDelete)
          if (delErr) {
            console.error('Gagal membersihkan slip draft staf nonaktif:', delErr)
          }
        }
      }

      // 4. Deteksi dan tambahkan staf aktif yang belum memiliki slip di periode ini
      let createdCount = 0
      const { data: allStaff, error: allStaffErr } = await supabase
        .from('outlet_staff')
        .select(`
          id,
          name,
          role,
          sub_role,
          onboarding_stage,
          contract_type,
          username,
          status,
          is_active,
          account_category,
          outlet_id,
          resign_date,
          staff_financials(
            basic_salary,
            allowance_meal,
            allowance_transport,
            allowance_communication,
            sales_bonus,
            deduction_kasbon,
            deduction_bpjs,
            allowance_position,
            allowance_presence,
            payroll_allocations
          )
        `)
        .neq('role', 'kiosk')

      if (!allStaffErr && allStaff) {
        // Ambil semua staff_id yang sudah memiliki slip di bulan/tahun ini (baik draft maupun finalized)
        const { data: allExistingSlips } = await supabase
          .from('payroll_records')
          .select('staff_id')
          .eq('period_month', month)
          .eq('period_year', year)

        const existingSlipStaffIds = new Set((allExistingSlips || []).map((s: any) => s.staff_id))

        const missingStaff = allStaff.filter((s: any) => {
          if (isTestOrDevStaff(s)) return false
          if (s.onboarding_stage === 'training_7_days') return false

          const isActive = s.status === 'active' || s.is_active === true
          if (isActive) return !existingSlipStaffIds.has(s.id)

          if (s.resign_date) {
            const rDate = new Date(s.resign_date)
            const rMonth = rDate.getMonth() + 1
            const rYear = rDate.getFullYear()
            if (rMonth === month && rYear === year) {
              const fin = Array.isArray(s.staff_financials) ? s.staff_financials[0] : s.staff_financials
              if ((Number(fin?.basic_salary) || 0) > 0) {
                return !existingSlipStaffIds.has(s.id)
              }
            }
          }

          return false
        })

        if (missingStaff.length > 0) {
          const newRows = missingStaff.map((s: any) =>
            buildPayrollRecordRow({
              staff: s,
              month,
              year,
              attendanceDaysMap,
              lateMinutesMap,
              salesBonusMap,
              kasbonMap,
            })
          )

          const { error: insertErr } = await supabase
            .from('payroll_records')
            .insert(newRows)

          if (insertErr) {
            console.error('Gagal menambahkan slip staf baru saat sync:', insertErr)
          } else {
            createdCount = newRows.length
          }
        }
      }

      return {
        updatedCount,
        createdCount,
        skippedCount,
        cleanedCount: inactiveSlipIdsToDelete.length,
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })

  /**
   * Ubah bonus (lembur + sales bonus/reward) pada slip yang GAJINYA sudah final tapi bonusnya
   * belum. Komponen gaji & potongan tidak dikirim; DB menghitung ulang total_salary
   * (gaji_neto + bonus) dan menolak bila bonus sudah final.
   */
  const updateBonus = useMutation({
    mutationFn: async ({ id, overtime, salesBonus }: { id: string; overtime: number; salesBonus: number }) => {
      const { data: slip, error: slipErr } = await supabase
        .from('payroll_records')
        .select('*')
        .eq('id', id)
        .single()
      if (slipErr) throw slipErr
      if (slip.bonus_status === 'final') throw new Error('Bonus slip ini sudah final.')

      const bd = getPayrollBreakdown(slip as any)
      // Pertahankan catatan non-bonus (Transport, Komunikasi, dll); ganti bagian lembur & bonus.
      const lama = (slip.bonus_note || '')
        .split('|')
        .map((p: string) => p.trim())
        .filter(Boolean)
      const bagianBonusLama = lama.filter((p: string) => /^(sales bonus|reward absensi)/i.test(p))
      const parts = lama.filter((p: string) => !/^(lembur|overtime|sales bonus|reward absensi)/i.test(p))
      if (overtime > 0) parts.unshift(`Lembur: Rp ${overtime.toLocaleString('id-ID')}`)
      if (salesBonus > 0) {
        if (salesBonus === bd.salesBonus && bagianBonusLama.length > 0) parts.push(...bagianBonusLama)
        else parts.push(`Sales Bonus: Rp ${salesBonus.toLocaleString('id-ID')}`)
      }

      const { data: diubah, error } = await supabase
        .from('payroll_records')
        .update({
          sales_bonus: salesBonus,
          bonus: overtime + salesBonus,
          bonus_note: parts.join(' | ') || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('bonus_status', 'draft')
        .select('id')
      if (error) throw error
      if (!diubah || diubah.length === 0) throw new Error('Bonus sudah difinalisasi — muat ulang halaman.')
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })

  /** Kunci bonus (termin tgl 3). Slip yang gajinya belum final dilewati. */
  const finalizeBonus = useMutation({
    mutationFn: async ({ ids }: { ids: string[] }) => {
      if (ids.length === 0) throw new Error('Tidak ada slip yang bonusnya siap difinalisasi.')
      const { data, error } = await supabase.rpc('finalisasi_bonus_payroll', { p_slip_ids: ids })
      if (error) throw error
      const h = (data ?? {}) as { finalized?: number; belum_final_gaji?: number }
      return { finalizedCount: h.finalized ?? 0, belumFinalGaji: h.belum_final_gaji ?? 0 }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })

  const deleteSlip = useMutation({
    mutationFn: async (slipId: string) => {
      const { error } = await supabase
        .from('payroll_records')
        .delete()
        .eq('id', slipId)
        .eq('status', 'draft')
      if (error) throw error
      return slipId
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll'] })
    },
  })

  return { generate, syncAttendanceDeductions, syncBonusAndRewardOnly, syncSalaryFromDatabase, updateSlip, updateBonus, finalizeAll, finalizeSlip, finalizeBonus, deleteSlip }
}
