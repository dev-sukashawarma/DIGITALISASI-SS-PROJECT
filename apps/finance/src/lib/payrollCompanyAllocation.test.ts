import { describe, it, expect } from 'vitest'
import {
  getSukaShawarmaPayrollShare,
  getSukaShawarmaComponentShare,
  scaleAmountByShare,
  applySukaShawarmaShareToPayrollRow,
} from './payrollCompanyAllocation'

describe('payrollCompanyAllocation', () => {
  it('default 100% PT Suka Profit Berkah saat payroll_allocations kosong atau null', () => {
    expect(getSukaShawarmaPayrollShare(null)).toBe(1)
    expect(getSukaShawarmaPayrollShare(undefined)).toBe(1)
    expect(getSukaShawarmaPayrollShare([])).toBe(1)
    expect(getSukaShawarmaComponentShare(null, 'meal')).toBe(1)
  })

  it('mengembalikan 0 untuk staf 100% PT Akbar Capital tanpa override komponen', () => {
    const alloc = [{ company_name: 'PT Akbar Capital', percentage: 100 }]
    expect(getSukaShawarmaPayrollShare(alloc)).toBe(0)
    expect(getSukaShawarmaComponentShare(alloc, 'meal')).toBe(0)
  })

  it('mengembalikan rasio sesuai persentase untuk staf split PT (case-insensitive)', () => {
    expect(
      getSukaShawarmaPayrollShare([
        { company_name: 'pt suka profit berkah', percentage: 50 },
        { company_name: 'PT Akbar Capital', percentage: 50 },
      ]),
    ).toBe(0.5)
  })

  it('mendukung kasus programmer 100% Akbar Capital tapi Uang Makan 100% SS', () => {
    const row = applySukaShawarmaShareToPayrollRow({
      id: 'p-rendy',
      basic_salary: 3500000,
      allowance_meal: 390000,
      allowance_presence: 390000,
      allowance_transport: 0,
      allowance_communication: 0,
      allowance_position: 0,
      bonus: 0,
      deduction_kasbon: 0,
      deductions: 0,
      total_salary: 3890000,
      payroll_allocations: [
        { company_name: 'PT Akbar Capital', percentage: 100 },
        { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'meal' },
      ],
    })
    expect(row).not.toBeNull()
    expect(row!.basic_salary).toBe(0)
    expect(row!.allowance_meal).toBe(390000)
    expect(row!.deductions).toBe(0)
    expect(row!.total_salary).toBe(390000)
  })

  it('mendukung kasus split 50/50 Gapok + 100% Uang Makan SS + 100% Kasbon SS', () => {
    const split50 = applySukaShawarmaShareToPayrollRow({
      id: 'p-irsyad',
      basic_salary: 4200000,
      allowance_meal: 390000,
      allowance_presence: 390000,
      allowance_transport: 0,
      allowance_communication: 0,
      allowance_position: 0,
      bonus: 0,
      deduction_kasbon: 250000,
      deductions: 250000,
      total_salary: 4340000,
      payroll_allocations: [
        { company_name: 'PT Suka Profit Berkah', percentage: 50 },
        { company_name: 'PT Akbar Capital', percentage: 50 },
        { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'meal' },
        { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'kasbon' },
      ],
    })
    expect(split50).not.toBeNull()
    expect(split50!.basic_salary).toBe(2100000)
    expect(split50!.allowance_meal).toBe(390000)
    expect(split50!.deductions).toBe(250000)
    expect(split50!.total_salary).toBe(2240000)
    expect(split50!._unscaledBasicSalary).toBe(4200000)
    expect(scaleAmountByShare(100000, 0.5)).toBe(50000)
  })

  it('tetap menghapus baris 100% PT Akbar Capital tanpa uang makan', () => {
    const akbarOnly = applySukaShawarmaShareToPayrollRow({
      id: 'p1',
      basic_salary: 961538,
      allowance_meal: 0,
      deductions: 0,
      total_salary: 961538,
      payroll_allocations: [{ company_name: 'PT Akbar Capital', percentage: 100 }],
    })
    expect(akbarOnly).toBeNull()
  })

  it('mendukung kasus Yusuf/Fazri: Gapok & Lembur ke Akbar Capital, Uang Makan & Reward Absensi ke SS', () => {
    const row = applySukaShawarmaShareToPayrollRow({
      id: 'p-yusuf',
      basic_salary: 4000000,
      allowance_meal: 390000,
      allowance_presence: 390000,
      allowance_transport: 0,
      allowance_communication: 0,
      allowance_position: 0,
      bonus: 250000, // 200rb lembur (Akbar) + 50rb reward absensi (SS)
      sales_bonus: 50000,
      deduction_kasbon: 0,
      deductions: 0,
      total_salary: 4640000,
      payroll_allocations: [
        { company_name: 'PT Akbar Capital', percentage: 100 },
        { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'meal' },
        { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'bonus' },
      ],
    })
    expect(row).not.toBeNull()
    expect(row!.basic_salary).toBe(0)
    expect(row!.allowance_meal).toBe(390000)
    expect(row!.bonus).toBe(50000)
    expect(row!.sales_bonus).toBe(50000)
    expect(row!.total_salary).toBe(440000)
  })
})
