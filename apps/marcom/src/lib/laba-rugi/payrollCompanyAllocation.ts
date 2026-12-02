export const SUKA_SHAWARMA_COMPANY_NAME = 'PT Suka Profit Berkah'

export type PayrollAllocationComponent = 'all' | 'meal' | 'kasbon' | 'bonus'

export interface PayrollAllocationEntry {
  company_name: string
  percentage: number
  component?: PayrollAllocationComponent
}

function parseAllocationEntries(allocations: unknown): Array<{
  company_name: string
  percentage: number
  component: PayrollAllocationComponent
}> {
  if (!Array.isArray(allocations) || allocations.length === 0) return []
  return allocations
    .map((item: any) => ({
      company_name: String(item?.company_name ?? '').trim().toLocaleLowerCase('id-ID'),
      percentage: Number(item?.percentage) || 0,
      component: (item?.component === 'meal' || item?.component === 'kasbon' || item?.component === 'bonus'
        ? item.component
        : 'all') as PayrollAllocationComponent,
    }))
    .filter((item) => item.company_name.length > 0 && item.percentage > 0)
}

/**
 * Menghitung porsi utama (0..1) beban payroll yang ditanggung oleh
 * PT Suka Profit Berkah (Suka Shawarma) dari kolom `payroll_allocations`.
 *
 * - Jika `payroll_allocations` null/kosong (data historis atau mock tanpa alokasi),
 *   dianggap 100% PT Suka Profit Berkah (1).
 * - Hanya membaca entri utama (`component` kosong atau `'all'`).
 */
export function getSukaShawarmaPayrollShare(allocations: unknown): number {
  const entries = parseAllocationEntries(allocations).filter((item) => item.component === 'all')
  if (entries.length === 0) return 1

  const target = SUKA_SHAWARMA_COMPANY_NAME.toLocaleLowerCase('id-ID')
  const matchedPct = entries
    .filter((item) => item.company_name === target)
    .reduce((sum, item) => sum + item.percentage, 0)

  return Math.max(0, Math.min(1, matchedPct / 100))
}

/**
 * Menghitung porsi (0..1) untuk komponen tertentu (`meal`, `kasbon`, atau `bonus`).
 * Jika ada override eksplisit untuk komponen tersebut, gunakan override itu;
 * jika tidak ada, fallback ke `getSukaShawarmaPayrollShare`.
 */
export function getSukaShawarmaComponentShare(
  allocations: unknown,
  component: 'meal' | 'kasbon' | 'bonus',
): number {
  const overrides = parseAllocationEntries(allocations).filter((item) => item.component === component)
  if (overrides.length === 0) return getSukaShawarmaPayrollShare(allocations)

  const target = SUKA_SHAWARMA_COMPANY_NAME.toLocaleLowerCase('id-ID')
  const matchedPct = overrides
    .filter((item) => item.company_name === target)
    .reduce((sum, item) => sum + item.percentage, 0)

  return Math.max(0, Math.min(1, matchedPct / 100))
}

export function scaleAmountByShare(amount: number, share: number): number {
  if (!amount || share <= 0) return 0
  if (share >= 1) return amount
  return Math.round(amount * share)
}

/**
 * Menerapkan porsi beban PT Suka Profit Berkah ke satu baris `payroll_records`,
 * termasuk dukungan override komponen `meal` (Uang Makan), `kasbon`, dan `bonus`
 * (Sales Bonus / Reward Absensi; lembur tetap mengikuti porsi utama bersama Gapok).
 * Mengembalikan `null` jika tidak ada porsi sama sekali yang ditanggung PT Suka Profit Berkah.
 */
export function applySukaShawarmaShareToPayrollRow<T extends Record<string, any>>(
  row: T,
): (T & { _companyShare: number; _unscaledBasicSalary: number }) | null {
  const mainShare = getSukaShawarmaPayrollShare(row.payroll_allocations)
  const mealShare = getSukaShawarmaComponentShare(row.payroll_allocations, 'meal')
  const kasbonShare = getSukaShawarmaComponentShare(row.payroll_allocations, 'kasbon')
  const bonusShare = getSukaShawarmaComponentShare(row.payroll_allocations, 'bonus')

  if (mainShare <= 0 && mealShare <= 0 && kasbonShare <= 0 && bonusShare <= 0) return null

  const unscaledBasic = Number(row.basic_salary) || 0
  if (mainShare >= 1 && mealShare >= 1 && kasbonShare >= 1 && bonusShare >= 1) {
    return { ...row, _companyShare: 1, _unscaledBasicSalary: unscaledBasic }
  }

  const basic = scaleAmountByShare(unscaledBasic, mainShare)
  const meal = scaleAmountByShare(Number(row.allowance_meal) || 0, mealShare)
  const presence = scaleAmountByShare(Number(row.allowance_presence) || 0, mealShare)
  const transport = scaleAmountByShare(Number(row.allowance_transport) || 0, mainShare)
  const comm = scaleAmountByShare(Number(row.allowance_communication) || 0, mainShare)
  const pos = scaleAmountByShare(Number(row.allowance_position) || 0, mainShare)

  const rawBonusTotal = Number(row.bonus) || 0
  const rawSalesBonus = Math.min(rawBonusTotal, Math.max(0, Number(row.sales_bonus) || 0))
  const rawOvertime = Math.max(0, rawBonusTotal - rawSalesBonus)
  const scaledSalesBonus = scaleAmountByShare(rawSalesBonus, bonusShare)
  const scaledOvertime = scaleAmountByShare(rawOvertime, mainShare)
  const bonus = scaledOvertime + scaledSalesBonus

  const rawTotalDed = Number(row.deductions) || 0
  const rawKasbon = Math.min(rawTotalDed, Math.max(0, Number(row.deduction_kasbon) || 0))
  const rawOtherDed = Math.max(0, rawTotalDed - rawKasbon)
  const scaledKasbon = scaleAmountByShare(rawKasbon, kasbonShare)
  const deductions = scaledKasbon + scaleAmountByShare(rawOtherDed, mainShare)

  const effMealOrPres = meal || presence
  const totalSalary = Math.max(0, basic + effMealOrPres + transport + comm + pos + bonus - deductions)

  if (
    mainShare <= 0 &&
    basic === 0 &&
    effMealOrPres === 0 &&
    transport === 0 &&
    comm === 0 &&
    pos === 0 &&
    bonus === 0 &&
    deductions === 0
  ) {
    return null
  }

  return {
    ...row,
    basic_salary: basic,
    allowance_meal: meal,
    allowance_presence: presence,
    allowance_transport: transport,
    allowance_communication: comm,
    allowance_position: pos,
    bonus,
    sales_bonus: scaledSalesBonus,
    deduction_kasbon: scaledKasbon,
    deductions,
    total_salary: totalSalary,
    _companyShare: mainShare,
    _unscaledBasicSalary: unscaledBasic,
  }
}
