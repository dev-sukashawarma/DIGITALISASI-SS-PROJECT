// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { kalimatAlurUang } from './alurUang'

const dasar = {
  grossRevenue: 100_000_000, totalDeductions: 20_000_000, netRevenue: 80_000_000, totalCogs: 45_000_000,
  grossProfit: 35_000_000, totalOpex: 25_000_000, totalWaste: 1_000_000, managementFeeAmount: 0,
  netProfit: 9_000_000, mitraShare: 9_000_000, profitMarginPct: 9,
}

describe('kalimatAlurUang', () => {
  it('kalimat untung', () => {
    expect(kalimatAlurUang(dasar, 100, false)).toEqual([
      'Uang masuk dari penjualan: Rp 100.000.000',
      'Dipakai untuk bahan baku (HPP): Rp 45.000.000',
      'Dipotong aplikasi & diskon: Rp 20.000.000',
      'Biaya operasional & bahan terbuang: Rp 26.000.000',
      'Sisa laba bersih Rp 9.000.000 — bagian Anda 100% = Rp 9.000.000',
    ])
  })

  it('fee manajemen ditambahkan sebelum kalimat laba', () => {
    const k = kalimatAlurUang({ ...dasar, managementFeeAmount: 3_000_000, netProfit: 6_000_000, mitraShare: 6_000_000 }, 100, false)
    expect(k).toHaveLength(6)
    expect(k[4]).toBe('Fee manajemen pusat: Rp 3.000.000')
    expect(k[5]).toBe('Sisa laba bersih Rp 6.000.000 — bagian Anda 100% = Rp 6.000.000')
  })

  it('rugi: belum ada bagi hasil', () => {
    const k = kalimatAlurUang({ ...dasar, netProfit: -2_000_000, mitraShare: 0 }, 100, false)
    expect(k[k.length - 1]).toBe('Periode ini belum untung (minus Rp 2.000.000), jadi belum ada bagi hasil')
  })

  it('konsolidasi tanpa persen tunggal', () => {
    const k = kalimatAlurUang({ ...dasar, mitraShare: 7_000_000 }, 78, true)
    expect(k[k.length - 1]).toBe('Sisa laba bersih Rp 9.000.000 — total bagian mitra = Rp 7.000.000')
  })
})
