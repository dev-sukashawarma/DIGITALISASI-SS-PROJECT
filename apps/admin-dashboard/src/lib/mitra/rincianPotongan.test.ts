// @vitest-environment node
import { describe, it, expect } from 'vitest'
import {
  buatAkumulatorPotongan,
  catatFoodAppsTanpaPlatform,
  catatPotonganKasir,
  catatPotonganPlatform,
  gabungRincianPotongan,
  selesaikanRincianPotongan,
  type RincianPotongan,
} from './rincianPotongan'

const jumlahRincian = (r: RincianPotongan) =>
  r.platforms.reduce((s, p) => s + p.total, 0) + r.foodAppsTanpaPlatform + r.kasir + r.selisih

describe('rincianPotongan', () => {
  it('menjumlah komisi & promo per platform', () => {
    const acc = buatAkumulatorPotongan()
    catatPotonganPlatform(acc, 'gofood', { omzet: 1_000_000, orderCount: 20, komisi: 200_000, promoMerchant: 50_000 })
    catatPotonganPlatform(acc, 'gofood', { omzet: 1_000_000, orderCount: 20, komisi: 200_000, promoMerchant: 50_000 })
    const r = selesaikanRincianPotongan(acc, 500_000)
    expect(r.platforms[0]).toEqual({
      platform: 'gofood', omzet: 2_000_000, orderCount: 40, komisi: 400_000, promoMerchant: 100_000, tanpaRincian: 0, total: 500_000,
    })
    expect(r.selisih).toBe(0)
  })

  it('urutan tetap & platform kosong disembunyikan', () => {
    const acc = buatAkumulatorPotongan()
    catatPotonganPlatform(acc, 'tiktokgo', { omzet: 100, komisi: 10 })
    catatPotonganPlatform(acc, 'gofood', { omzet: 100, komisi: 10 })
    catatPotonganPlatform(acc, 'shopeefood', { omzet: 0, komisi: 0, promoMerchant: 0 })
    const r = selesaikanRincianPotongan(acc, 20)
    expect(r.platforms.map(p => p.platform)).toEqual(['gofood', 'tiktokgo'])
  })

  it('selisih menutup total dan invarian terjaga', () => {
    const acc = buatAkumulatorPotongan()
    catatPotonganPlatform(acc, 'gofood', { komisi: 400_000, promoMerchant: 100_000 })
    catatPotonganKasir(acc, 30_000)
    const r = selesaikanRincianPotongan(acc, 600_000)
    expect(r.selisih).toBe(70_000)
    expect(r.total).toBe(600_000)
    expect(jumlahRincian(r)).toBe(r.total)
  })

  it('gabung dua potongan periode', () => {
    const a = buatAkumulatorPotongan()
    catatPotonganPlatform(a, 'gofood', { komisi: 400_000, promoMerchant: 100_000 })
    catatPotonganKasir(a, 30_000)
    const ra = selesaikanRincianPotongan(a, 530_000)
    const b = buatAkumulatorPotongan()
    catatFoodAppsTanpaPlatform(b, 900_000)
    const rb = selesaikanRincianPotongan(b, 900_000)
    const g = gabungRincianPotongan([ra, rb], 1_430_000)
    expect(g.platforms[0].total).toBe(500_000)
    expect(g.platforms[0].komisi).toBe(400_000)
    expect(g.foodAppsTanpaPlatform).toBe(900_000)
    expect(g.kasir).toBe(30_000)
    expect(g.selisih).toBe(0)
    expect(g.total).toBe(1_430_000)
  })

  it('gabung dengan potongan lama tanpa rincian', () => {
    const a = buatAkumulatorPotongan()
    catatPotonganKasir(a, 1_000)
    const r = selesaikanRincianPotongan(a, 1_000)
    const g = gabungRincianPotongan([undefined, r], 2_000)
    expect(g.selisih).toBe(1_000)
    expect(jumlahRincian(g)).toBe(2_000)
  })
})
