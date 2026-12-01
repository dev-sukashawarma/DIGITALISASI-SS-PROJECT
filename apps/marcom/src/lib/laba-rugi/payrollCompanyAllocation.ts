export const SUKA_SHAWARMA_COMPANY_NAME = 'PT Suka Profit Berkah'

export interface PayrollAllocationEntry {
  company_name: string
  percentage: number
}

/**
 * Menghitung porsi (0..1) beban payroll yang ditanggung oleh
 * PT Suka Profit Berkah (Suka Shawarma) dari kolom `payroll_allocations`.
 *
 * - Jika `payroll_allocations` null/kosong (data historis atau mock tanpa alokasi),
 *   dianggap 100% PT Suka Profit Berkah (1).
 * - Jika berisi alokasi eksplisit (mis. 100% PT Akbar Capital -> 0;
 *   50% PT Suka Profit Berkah + 50% PT Akbar Capital -> 0.5),
 *   hanya porsi PT Suka Profit Berkah yang dikembalikan.
 */
export function getSukaShawarmaPayrollShare(allocations: unknown): number {
  if (!Array.isArray(allocations) || allocations.length === 0) return 1

  const usable = allocations
    .map((item: any) => ({
      company_name: String(item?.company_name ?? '').trim().toLocaleLowerCase('id-ID'),
      percentage: Number(item?.percentage) || 0,
    }))
    .filter((item) => item.company_name.length > 0 && item.percentage > 0)

  if (usable.length === 0) return 1

  const target = SUKA_SHAWARMA_COMPANY_NAME.toLocaleLowerCase('id-ID')
  const matchedPct = usable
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
 * Menerapkan porsi beban PT Suka Profit Berkah ke satu baris `payroll_records`.
 * Mengembalikan `null` jika 0% ditanggung PT Suka Profit Berkah (mis. 100% PT Akbar Capital).
 */
export function applySukaShawarmaShareToPayrollRow<T extends Record<string, any>>(
  row: T,
): (T & { _companyShare: number; _unscaledBasicSalary: number }) | null {
  const share = getSukaShawarmaPayrollShare(row.payroll_allocations)
  if (share <= 0) return null

  const unscaledBasic = Number(row.basic_salary) || 0
  if (share >= 1) {
    return { ...row, _companyShare: 1, _unscaledBasicSalary: unscaledBasic }
  }

  const basic = scaleAmountByShare(unscaledBasic, share)
  const meal = scaleAmountByShare(Number(row.allowance_meal) || 0, share)
  const presence = scaleAmountByShare(Number(row.allowance_presence) || 0, share)
  const transport = scaleAmountByShare(Number(row.allowance_transport) || 0, share)
  const comm = scaleAmountByShare(Number(row.allowance_communication) || 0, share)
  const pos = scaleAmountByShare(Number(row.allowance_position) || 0, share)
  const bonus = scaleAmountByShare(Number(row.bonus) || 0, share)
  const deductions = scaleAmountByShare(Number(row.deductions) || 0, share)
  const effMealOrPres = meal || presence
  const totalSalary = Math.max(0, basic + effMealOrPres + transport + comm + pos + bonus - deductions)

  return {
    ...row,
    basic_salary: basic,
    allowance_meal: meal,
    allowance_presence: presence,
    allowance_transport: transport,
    allowance_communication: comm,
    allowance_position: pos,
    bonus,
    deductions,
    total_salary: totalSalary,
    _companyShare: share,
    _unscaledBasicSalary: unscaledBasic,
  }
}
