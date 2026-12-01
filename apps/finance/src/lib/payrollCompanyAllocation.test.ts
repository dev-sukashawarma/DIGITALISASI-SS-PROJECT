import { describe, it, expect } from 'vitest'
import {
  getSukaShawarmaPayrollShare,
  scaleAmountByShare,
  applySukaShawarmaShareToPayrollRow,
} from './payrollCompanyAllocation'

describe('payrollCompanyAllocation', () => {
  it('default 100% PT Suka Profit Berkah saat payroll_allocations kosong atau null', () => {
    expect(getSukaShawarmaPayrollShare(null)).toBe(1)
    expect(getSukaShawarmaPayrollShare(undefined)).toBe(1)
    expect(getSukaShawarmaPayrollShare([])).toBe(1)
  })

  it('mengembalikan 0 untuk staf 100% PT Akbar Capital', () => {
    expect(
      getSukaShawarmaPayrollShare([{ company_name: 'PT Akbar Capital', percentage: 100 }]),
    ).toBe(0)
  })

  it('mengembalikan rasio sesuai persentase untuk staf split PT (case-insensitive)', () => {
    expect(
      getSukaShawarmaPayrollShare([
        { company_name: 'pt suka profit berkah', percentage: 50 },
        { company_name: 'PT Akbar Capital', percentage: 50 },
      ]),
    ).toBe(0.5)
  })

  it('menghapus baris 100% PT Akbar Capital dan menskalakan baris 50/50 secara akurat', () => {
    const akbarOnly = applySukaShawarmaShareToPayrollRow({
      id: 'p1',
      basic_salary: 3500000,
      allowance_meal: 390000,
      deductions: 0,
      total_salary: 3890000,
      payroll_allocations: [{ company_name: 'PT Akbar Capital', percentage: 100 }],
    })
    expect(akbarOnly).toBeNull()

    const split50 = applySukaShawarmaShareToPayrollRow({
      id: 'p2',
      basic_salary: 4200000,
      allowance_meal: 390000,
      allowance_presence: 390000,
      allowance_transport: 0,
      allowance_communication: 0,
      allowance_position: 0,
      bonus: 0,
      deductions: 250000,
      total_salary: 4340000,
      payroll_allocations: [
        { company_name: 'PT Suka Profit Berkah', percentage: 50 },
        { company_name: 'PT Akbar Capital', percentage: 50 },
      ],
    })
    expect(split50).not.toBeNull()
    expect(split50!.basic_salary).toBe(2100000)
    expect(split50!.allowance_meal).toBe(195000)
    expect(split50!.deductions).toBe(125000)
    expect(split50!.total_salary).toBe(2170000)
    expect(split50!._unscaledBasicSalary).toBe(4200000)
    expect(scaleAmountByShare(100000, 0.5)).toBe(50000)
  })
})
