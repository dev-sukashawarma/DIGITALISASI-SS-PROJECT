import type { PayrollAllocation, PayrollAllocationComponent } from '@/lib/types'

/** @deprecated dihapus di Task 7 (entitas PT) */
export const PAYROLL_COMPANIES = ['PT Suka Profit Berkah', 'PT Akbar Capital'] as const

export const DEFAULT_PAYROLL_ALLOCATION: PayrollAllocation[] = [
  { company_name: 'PT Suka Profit Berkah', percentage: 100 },
]

function normalizeComponent(raw: unknown): PayrollAllocationComponent | undefined {
  if (raw === 'meal' || raw === 'kasbon' || raw === 'bonus') return raw
  return undefined
}

export function normalizePayrollAllocations(value: unknown): PayrollAllocation[] {
  if (!Array.isArray(value) || value.length === 0) return DEFAULT_PAYROLL_ALLOCATION
  const normalized: PayrollAllocation[] = value.map((item: any) => {
    const component = normalizeComponent(item?.component)
    const entry: PayrollAllocation = {
      company_name: String(item?.company_name ?? '').trim(),
      percentage: Number(item?.percentage) || 0,
    }
    if (component) entry.component = component
    return entry
  })
  const usable = normalized.filter((item) => item.company_name || item.percentage > 0)
  return usable.length > 0 ? usable : DEFAULT_PAYROLL_ALLOCATION
}

/** Mengambil hanya baris alokasi utama (tanpa override `meal`/`kasbon`/`bonus`). */
export function getMainPayrollAllocations(allocations: PayrollAllocation[]): PayrollAllocation[] {
  const main = allocations.filter((item) => !item.component || item.component === 'all')
  return main.length > 0 ? main : DEFAULT_PAYROLL_ALLOCATION
}

/** Mengambil nama PT penanggung khusus komponen (`meal`, `kasbon`, atau `bonus`), atau '' jika mengikuti alokasi utama. */
export function getComponentAllocationCompany(
  allocations: PayrollAllocation[],
  component: 'meal' | 'kasbon' | 'bonus',
): string {
  const found = allocations.find(
    (item) => item.component === component && item.company_name.trim() && item.percentage > 0,
  )
  return found ? found.company_name.trim() : ''
}

/** Menggabungkan alokasi utama + override komponen opsional menjadi array `payroll_allocations` bersih. */
/** @deprecated dihapus di Task 7 (entitas PT) */
export function buildPayrollAllocations(
  mainAllocations: PayrollAllocation[],
  overrides?: { mealCompany?: string; kasbonCompany?: string; bonusCompany?: string },
): PayrollAllocation[] {
  const result: PayrollAllocation[] = mainAllocations
    .filter((item) => !item.component || item.component === 'all')
    .map((item) => ({
      company_name: item.company_name.trim(),
      percentage: Number(item.percentage) || 0,
    }))

  const mealCompany = (overrides?.mealCompany || '').trim()
  if (mealCompany) {
    result.push({ company_name: mealCompany, percentage: 100, component: 'meal' })
  }

  const kasbonCompany = (overrides?.kasbonCompany || '').trim()
  if (kasbonCompany) {
    result.push({ company_name: kasbonCompany, percentage: 100, component: 'kasbon' })
  }

  const bonusCompany = (overrides?.bonusCompany || '').trim()
  if (bonusCompany) {
    result.push({ company_name: bonusCompany, percentage: 100, component: 'bonus' })
  }

  return result
}

/** @deprecated dihapus di Task 7 (entitas PT) */
export function payrollAllocationError(allocations: PayrollAllocation[]): string | null {
  const main = allocations.filter((item) => !item.component || item.component === 'all')
  const active = main.filter((item) => item.company_name.trim() || item.percentage > 0)
  if (active.length === 0) return 'Tambahkan minimal satu PT penanggung.'
  if (active.some((item) => !item.company_name.trim())) return 'Nama PT wajib diisi untuk setiap persentase.'
  if (active.some((item) => item.percentage <= 0 || item.percentage > 100)) {
    return 'Persentase setiap PT harus lebih dari 0% dan maksimal 100%.'
  }
  const uniqueNames = new Set(active.map((item) => item.company_name.toLocaleLowerCase('id-ID')))
  if (uniqueNames.size !== active.length) return 'Nama PT tidak boleh duplikat.'
  if (active.some((item) => !PAYROLL_COMPANIES.includes(item.company_name as typeof PAYROLL_COMPANIES[number]))) {
    return `PT harus dipilih dari: ${PAYROLL_COMPANIES.join(' atau ')}.`
  }
  const total = active.reduce((sum, item) => sum + item.percentage, 0)
  if (Math.abs(total - 100) > 0.0001) return `Total alokasi harus tepat 100% (saat ini ${total}%).`

  const componentOverrides = allocations.filter(
    (item) => item.component === 'meal' || item.component === 'kasbon' || item.component === 'bonus',
  )
  for (const ov of componentOverrides) {
    if (!PAYROLL_COMPANIES.includes(ov.company_name.trim() as typeof PAYROLL_COMPANIES[number])) {
      const label = ov.component === 'meal' ? 'uang makan' : ov.component === 'kasbon' ? 'kasbon' : 'bonus/reward'
      return `PT penanggung ${label} harus dipilih dari: ${PAYROLL_COMPANIES.join(' atau ')}.`
    }
  }
  return null
}

export function splitPayrollAmount(amount: number, allocations: PayrollAllocation[]) {
  const main = getMainPayrollAllocations(allocations)
  const active = main.filter((item) => item.company_name.trim() && item.percentage > 0)
  let assigned = 0
  return active.map((item, index) => {
    const allocatedAmount = index === active.length - 1
      ? amount - assigned
      : Math.round((amount * item.percentage) / 100)
    assigned += allocatedAmount
    return { ...item, amount: allocatedAmount }
  })
}

export interface SplitPayrollBreakdownItem {
  company_name: string
  percentage: number
  amount: number
  basicAmount: number
  routineAmount: number
  salesBonusAmount: number
  label: string
}

/**
 * Membagi THP, Gapok, THP Non-Bonus, dan Sales Bonus / Reward per PT
 * dengan mendukung override PT khusus untuk Uang Makan (`meal`), Potongan Kasbon (`kasbon`),
 * dan Bonus / Reward Absensi (`bonus`).
 */
export function splitPayrollBreakdown(
  breakdown: {
    takeHomePay: number
    mealAllowance: number
    cashAdvanceDeduction: number
    basicSalary?: number
    salesBonus?: number
  },
  allocations: PayrollAllocation[],
): SplitPayrollBreakdownItem[] {
  const normalized = normalizePayrollAllocations(allocations)
  const main = getMainPayrollAllocations(normalized)
  const mealCompany = getComponentAllocationCompany(normalized, 'meal')
  const kasbonCompany = getComponentAllocationCompany(normalized, 'kasbon')
  const bonusCompany = getComponentAllocationCompany(normalized, 'bonus')
  const basicSalary = Math.max(0, Number(breakdown.basicSalary) || 0)
  const salesBonus = Math.max(0, Number(breakdown.salesBonus) || 0)

  const basicByCompany = new Map<string, number>()
  for (const item of splitPayrollAmount(basicSalary, main)) {
    basicByCompany.set(item.company_name.toLocaleLowerCase('id-ID'), item.amount)
  }
  const salesBonusByCompany = new Map<string, number>()
  if (bonusCompany) {
    if (salesBonus > 0) {
      salesBonusByCompany.set(bonusCompany.toLocaleLowerCase('id-ID'), salesBonus)
    }
  } else {
    for (const item of splitPayrollAmount(salesBonus, main)) {
      salesBonusByCompany.set(item.company_name.toLocaleLowerCase('id-ID'), item.amount)
    }
  }

  if (!mealCompany && !kasbonCompany && !bonusCompany) {
    return splitPayrollAmount(breakdown.takeHomePay, main).map((item) => {
      const key = item.company_name.toLocaleLowerCase('id-ID')
      const bAmt = basicByCompany.get(key) ?? 0
      const sbAmt = salesBonusByCompany.get(key) ?? 0
      return {
        company_name: item.company_name,
        percentage: item.percentage,
        amount: item.amount,
        basicAmount: bAmt,
        salesBonusAmount: sbAmt,
        routineAmount: item.amount - sbAmt,
        label: `${item.percentage}%`,
      }
    })
  }

  const mealAmt = mealCompany ? Math.max(0, Number(breakdown.mealAllowance) || 0) : 0
  const kasbonAmt = kasbonCompany ? Math.max(0, Number(breakdown.cashAdvanceDeduction) || 0) : 0
  const bonusAmt = bonusCompany ? salesBonus : 0
  const mainBaseAmount = breakdown.takeHomePay - mealAmt - bonusAmt + kasbonAmt

  const byCompany = new Map<
    string,
    { company_name: string; percentage: number; amount: number; hasMeal: boolean; hasKasbon: boolean; hasBonus: boolean }
  >()

  const getOrCreate = (name: string, pct: number) => {
    const key = name.toLocaleLowerCase('id-ID')
    let cur = byCompany.get(key)
    if (!cur) {
      cur = { company_name: name, percentage: pct, amount: 0, hasMeal: false, hasKasbon: false, hasBonus: false }
      byCompany.set(key, cur)
    }
    return cur
  }

  for (const item of splitPayrollAmount(mainBaseAmount, main)) {
    const cur = getOrCreate(item.company_name, item.percentage)
    cur.amount += item.amount
  }

  if (mealCompany && mealAmt > 0) {
    const cur = getOrCreate(mealCompany, 0)
    cur.amount += mealAmt
    cur.hasMeal = true
  }

  if (bonusCompany && bonusAmt > 0) {
    const cur = getOrCreate(bonusCompany, 0)
    cur.amount += bonusAmt
    cur.hasBonus = true
  }

  if (kasbonCompany && kasbonAmt > 0) {
    const cur = getOrCreate(kasbonCompany, 0)
    cur.amount -= kasbonAmt
    cur.hasKasbon = true
  }

  return Array.from(byCompany.values())
    .filter((item) => item.percentage > 0 || item.amount !== 0)
    .map((item) => {
      const key = item.company_name.toLocaleLowerCase('id-ID')
      const bAmt = basicByCompany.get(key) ?? 0
      const sbAmt = salesBonusByCompany.get(key) ?? 0
      const tags: string[] = []
      if (item.percentage > 0) tags.push(`${item.percentage}%`)
      if (item.hasMeal) tags.push('Uang Makan')
      if (item.hasBonus) tags.push('Bonus/Reward')
      if (item.hasKasbon) tags.push('Kasbon')
      return {
        company_name: item.company_name,
        percentage: item.percentage,
        amount: item.amount,
        basicAmount: bAmt,
        salesBonusAmount: sbAmt,
        routineAmount: item.amount - sbAmt,
        label: tags.join(' + '),
      }
    })
}
