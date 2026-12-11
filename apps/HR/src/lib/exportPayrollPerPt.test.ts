import { describe, expect, it } from 'vitest'
import { barisEksporPerPt } from './exportPayrollPerPt'
import type { Entitas } from './entitas'
import type { PayrollRecord } from './types'

const daftar: Entitas[] = [
  { id: 'id-spb', kode: 'SPB', nama: 'PT Suka Profit Berkah', aktif: true, urutan: 1 },
  { id: 'id-akbar', kode: 'AKBAR', nama: 'PT Akbar Capital', aktif: true, urutan: 2 },
  { id: 'id-barmen', kode: 'BARMEN', nama: 'BARMEN', aktif: true, urutan: 3 },
]

function slip(nama: string, entitas_id: string, total: number): PayrollRecord {
  return {
    id: nama, staff_id: nama, period_month: 12, period_year: 2026, basic_salary: total,
    allowance_position: 0, allowance_presence: 0, bonus: 0, bonus_note: null, deductions: 0,
    deduction_note: null, total_salary: total, status: 'finalized', entitas_id,
    outlet_staff: {
      name: nama, role: 'CREW',
      financials: { bank_name: 'BCA', bank_account_number: '123', bank_account_name: nama },
    } as any,
  }
}

describe('barisEksporPerPt', () => {
  const hasil = barisEksporPerPt(
    [slip('A', 'id-spb', 1_000_000), slip('B', 'id-spb', 2_000_000), slip('C', 'id-akbar', 500_000)],
    daftar,
  )

  it('satu sheet per PT yang punya slip + RINGKASAN', () => {
    expect(hasil.map((s) => s.sheet)).toEqual(['SPB', 'AKBAR', 'RINGKASAN'])
  })

  it('kolom transfer dan baris TOTAL per PT', () => {
    const spb = hasil[0].rows
    expect(Object.keys(spb[0])).toEqual(['Nama', 'Bank', 'No Rekening', 'Atas Nama', 'THP'])
    expect(spb[spb.length - 1]).toMatchObject({ Nama: 'TOTAL', THP: 3_000_000 })
  })

  it('ringkasan per PT', () => {
    expect(hasil[2].rows).toEqual([
      { PT: 'PT Suka Profit Berkah', 'Jumlah Karyawan': 2, 'Total THP': 3_000_000 },
      { PT: 'PT Akbar Capital', 'Jumlah Karyawan': 1, 'Total THP': 500_000 },
    ])
  })
})
