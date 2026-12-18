import { describe, expect, it } from 'vitest'
import { nominalTermin, periodeDefault, tanggalRencanaCair } from './terminPayroll'

describe('nominalTermin', () => {
  it('memisah gaji dan bonus normal', () => {
    // G 3.000.000, D 200.000, B 500.000 → total 3.300.000
    expect(nominalTermin({ total_salary: 3_300_000, bonus: 500_000, gaji_neto: 2_800_000 }))
      .toEqual({ gaji: 2_800_000, bonus: 500_000 })
  })

  it('potongan melebihi gaji → kekurangan memotong bonus', () => {
    // G 1.000.000, D 1.300.000, B 500.000 → neto −300.000, total 200.000
    expect(nominalTermin({ total_salary: 200_000, bonus: 500_000, gaji_neto: -300_000 }))
      .toEqual({ gaji: 0, bonus: 200_000 })
  })

  it('potongan menghabiskan gaji dan bonus → keduanya 0', () => {
    expect(nominalTermin({ total_salary: 0, bonus: 100_000, gaji_neto: -500_000 }))
      .toEqual({ gaji: 0, bonus: 0 })
  })

  it('tanpa bonus → semua di termin gaji', () => {
    expect(nominalTermin({ total_salary: 2_000_000, bonus: 0, gaji_neto: 2_000_000 }))
      .toEqual({ gaji: 2_000_000, bonus: 0 })
  })

  it('slip draft (gaji_neto null) diturunkan dari total − bonus', () => {
    expect(nominalTermin({ total_salary: '3300000', bonus: '500000', gaji_neto: null }))
      .toEqual({ gaji: 2_800_000, bonus: 500_000 })
  })

  it('jumlah kedua termin = total_salary', () => {
    const slip = { total_salary: 4_150_000, bonus: 1_250_000, gaji_neto: 2_900_000 }
    const n = nominalTermin(slip)
    expect(n.gaji + n.bonus).toBe(slip.total_salary)
  })
})

describe('periode & tanggal', () => {
  it('default = bulan lalu, Januari → Desember tahun lalu', () => {
    expect(periodeDefault(new Date(2026, 11, 18))).toEqual({ month: 11, year: 2026 })
    expect(periodeDefault(new Date(2027, 0, 2))).toEqual({ month: 12, year: 2026 })
  })

  it('slip Desember: gaji cair 1 Jan, bonus 3 Jan', () => {
    expect(tanggalRencanaCair(12, 2026, 'gaji')).toEqual(new Date(2027, 0, 1))
    expect(tanggalRencanaCair(12, 2026, 'bonus')).toEqual(new Date(2027, 0, 3))
  })
})
