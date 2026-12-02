import { describe, it, expect } from 'vitest'
import {
  buildPayrollAllocations,
  getComponentAllocationCompany,
  getMainPayrollAllocations,
  normalizePayrollAllocations,
  payrollAllocationError,
  splitPayrollBreakdown,
} from './payrollAllocation'

describe('payrollAllocation (per-component PT override)', () => {
  it('validasi menerima alokasi utama 100% + override uang makan & kasbon', () => {
    const allocs = buildPayrollAllocations(
      [
        { company_name: 'PT Suka Profit Berkah', percentage: 50 },
        { company_name: 'PT Akbar Capital', percentage: 50 },
      ],
      { mealCompany: 'PT Suka Profit Berkah', kasbonCompany: 'PT Suka Profit Berkah' },
    )
    expect(payrollAllocationError(allocs)).toBeNull()
    expect(getMainPayrollAllocations(allocs)).toHaveLength(2)
    expect(getComponentAllocationCompany(allocs, 'meal')).toBe('PT Suka Profit Berkah')
    expect(getComponentAllocationCompany(allocs, 'kasbon')).toBe('PT Suka Profit Berkah')
  })

  it('kasus Rendy/Yusuf/Fazri: Gapok 100% PT Akbar Capital + Uang Makan 100% PT Suka Profit Berkah', () => {
    const allocs = normalizePayrollAllocations([
      { company_name: 'PT Akbar Capital', percentage: 100 },
      { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'meal' },
    ])
    const split = splitPayrollBreakdown(
      { basicSalary: 3_500_000, salesBonus: 0, takeHomePay: 3_890_000, mealAllowance: 390_000, cashAdvanceDeduction: 0 },
      allocs,
    )
    expect(split).toEqual([
      {
        company_name: 'PT Akbar Capital',
        percentage: 100,
        amount: 3_500_000,
        basicAmount: 3_500_000,
        routineAmount: 3_500_000,
        salesBonusAmount: 0,
        label: '100%',
      },
      {
        company_name: 'PT Suka Profit Berkah',
        percentage: 0,
        amount: 390_000,
        basicAmount: 0,
        routineAmount: 390_000,
        salesBonusAmount: 0,
        label: 'Uang Makan',
      },
    ])
  })

  it('kasus Irsyad: Gapok 50/50 + Uang Makan 100% SS + Kasbon 100% SS', () => {
    const allocs = normalizePayrollAllocations([
      { company_name: 'PT Suka Profit Berkah', percentage: 50 },
      { company_name: 'PT Akbar Capital', percentage: 50 },
      { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'meal' },
      { company_name: 'PT Suka Profit Berkah', percentage: 100, component: 'kasbon' },
    ])
    const split = splitPayrollBreakdown(
      { basicSalary: 4_200_000, salesBonus: 0, takeHomePay: 4_340_000, mealAllowance: 390_000, cashAdvanceDeduction: 250_000 },
      allocs,
    )
    expect(split).toEqual([
      {
        company_name: 'PT Suka Profit Berkah',
        percentage: 50,
        amount: 2_240_000,
        basicAmount: 2_100_000,
        routineAmount: 2_240_000,
        salesBonusAmount: 0,
        label: '50% + Uang Makan + Kasbon',
      },
      {
        company_name: 'PT Akbar Capital',
        percentage: 50,
        amount: 2_100_000,
        basicAmount: 2_100_000,
        routineAmount: 2_100_000,
        salesBonusAmount: 0,
        label: '50%',
      },
    ])
  })

  it('tanpa override komponen, tetap identik dengan pembagian persentase biasa dan pisahkan Sales Bonus', () => {
    const allocs = normalizePayrollAllocations([
      { company_name: 'PT Suka Profit Berkah', percentage: 100 },
    ])
    const split = splitPayrollBreakdown(
      { basicSalary: 2_000_000, salesBonus: 150_000, takeHomePay: 2_540_000, mealAllowance: 390_000, cashAdvanceDeduction: 0 },
      allocs,
    )
    expect(split).toEqual([
      {
        company_name: 'PT Suka Profit Berkah',
        percentage: 100,
        amount: 2_540_000,
        basicAmount: 2_000_000,
        routineAmount: 2_390_000,
        salesBonusAmount: 150_000,
        label: '100%',
      },
    ])
  })

  it('kasus Yusuf/Fazri: Gapok & Lembur ke PT Akbar Capital, Uang Makan & Reward Absensi ke PT Suka Profit Berkah', () => {
    const allocs = buildPayrollAllocations(
      [{ company_name: 'PT Akbar Capital', percentage: 100 }],
      { mealCompany: 'PT Suka Profit Berkah', bonusCompany: 'PT Suka Profit Berkah' },
    )
    expect(payrollAllocationError(allocs)).toBeNull()
    expect(getComponentAllocationCompany(allocs, 'bonus')).toBe('PT Suka Profit Berkah')

    // Gapok 4jt + Lembur 200rb (Akbar) + Makan 390rb (SS) + Reward Absensi 50rb (SS) = THP 4.640.000
    const split = splitPayrollBreakdown(
      { basicSalary: 4_000_000, salesBonus: 50_000, takeHomePay: 4_640_000, mealAllowance: 390_000, cashAdvanceDeduction: 0 },
      allocs,
    )
    expect(split).toEqual([
      {
        company_name: 'PT Akbar Capital',
        percentage: 100,
        amount: 4_200_000,
        basicAmount: 4_000_000,
        routineAmount: 4_200_000,
        salesBonusAmount: 0,
        label: '100%',
      },
      {
        company_name: 'PT Suka Profit Berkah',
        percentage: 0,
        amount: 440_000,
        basicAmount: 0,
        routineAmount: 390_000,
        salesBonusAmount: 50_000,
        label: 'Uang Makan + Bonus/Reward',
      },
    ])
  })
})
