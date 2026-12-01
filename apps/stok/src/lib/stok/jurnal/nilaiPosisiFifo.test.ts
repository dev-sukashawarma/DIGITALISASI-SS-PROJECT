import { describe, it, expect } from 'vitest'
import { nilaiPosisiFifo, type PosisiFifoInput } from './nilaiPosisiFifo'

const dasar = (over: Partial<PosisiFifoInput> = {}): PosisiFifoInput => ({
  saldoAwal: 0,
  masuk: 0,
  pakai: 0,
  waste: 0,
  mutasiLain: 0,
  fisik: null,
  lapisanAwalTerbaruDulu: [],
  lapisanMasuk: [],
  tolakQty: 0,
  hargaCadangan: null,
  ...over,
})

describe('nilaiPosisiFifo', () => {
  it('dua vendor: stok lama dipakai duluan, sisa = vendor terakhir', () => {
    const r = nilaiPosisiFifo(
      dasar({
        saldoAwal: 10,
        masuk: 40,
        pakai: 35,
        fisik: 14,
        lapisanAwalTerbaruDulu: [{ qty: 10, hargaKecil: 105000 }],
        lapisanMasuk: [
          { qty: 20, hargaKecil: 105000 },
          { qty: 20, hargaKecil: 95000 },
        ],
        hargaCadangan: 95000,
      })
    )
    expect(r).toEqual({
      saldoAwalRp: 1050000,
      masukRp: 4000000,
      pakaiRp: 3625000,
      wasteRp: 0,
      mutasiLainRp: 0,
      stokSistemRp: 1425000,
      selisihRp: -95000,
      stokFisikRp: 1330000,
      hargaLapisanKecil: 95000,
      perkiraanQty: 0,
    })
  })

  it('pakai dan waste berbagi nilai keluar tanpa kehilangan rupiah', () => {
    const r = nilaiPosisiFifo(
      dasar({
        saldoAwal: 10,
        masuk: 40,
        pakai: 30,
        waste: 5,
        lapisanAwalTerbaruDulu: [{ qty: 10, hargaKecil: 105000 }],
        lapisanMasuk: [
          { qty: 20, hargaKecil: 105000 },
          { qty: 20, hargaKecil: 95000 },
        ],
      })
    )
    expect(r.pakaiRp).toBe(3107143)
    expect(r.pakaiRp + r.wasteRp).toBe(3625000)
  })

  it('saldo awal yang tak tertutup lapisan dinilai harga cadangan', () => {
    const r = nilaiPosisiFifo(dasar({ saldoAwal: 10, lapisanAwalTerbaruDulu: [{ qty: 4, hargaKecil: 100 }], hargaCadangan: 90 }))
    expect(r.saldoAwalRp).toBe(940)
    expect(r.perkiraanQty).toBe(6)
  })

  it('lapisan awal diambil dari yang terbaru sampai menutup saldo', () => {
    const r = nilaiPosisiFifo(
      dasar({
        saldoAwal: 5,
        pakai: 5,
        lapisanAwalTerbaruDulu: [
          { qty: 3, hargaKecil: 200 },
          { qty: 10, hargaKecil: 100 },
        ],
      })
    )
    // 3 @200 (terbaru) + 2 @100 = 800
    expect(r.saldoAwalRp).toBe(800)
    expect(r.pakaiRp).toBe(800)
    expect(r.stokSistemRp).toBe(0)
  })

  it('keluar melebihi lapisan (stok minus) dinilai harga cadangan', () => {
    const r = nilaiPosisiFifo(dasar({ masuk: 5, pakai: 8, lapisanMasuk: [{ qty: 5, hargaKecil: 100 }], hargaCadangan: 110 }))
    expect(r.pakaiRp).toBe(830)
    expect(r.stokSistemRp).toBe(-330)
    expect(r.perkiraanQty).toBe(3)
  })

  it('mutasi lain positif menjadi lapisan harga cadangan di akhir', () => {
    const r = nilaiPosisiFifo(
      dasar({ masuk: 5, mutasiLain: 2, pakai: 6, lapisanMasuk: [{ qty: 5, hargaKecil: 100 }], hargaCadangan: 50 })
    )
    expect(r.mutasiLainRp).toBe(100)
    expect(r.pakaiRp).toBe(550)
    expect(r.stokSistemRp).toBe(50)
    expect(r.perkiraanQty).toBe(2)
  })

  it('mutasi lain negatif ikut keluar FIFO', () => {
    const r = nilaiPosisiFifo(
      dasar({
        saldoAwal: 4,
        mutasiLain: -3,
        pakai: 1,
        lapisanAwalTerbaruDulu: [{ qty: 4, hargaKecil: 100 }],
      })
    )
    expect(r.mutasiLainRp).toBe(-300)
    expect(r.pakaiRp).toBe(100)
    expect(r.stokSistemRp).toBe(0)
  })

  it('penolakan drop-ship dikurangkan dari lapisan masuk terbaru', () => {
    const r = nilaiPosisiFifo(
      dasar({
        masuk: 10,
        tolakQty: 5,
        lapisanMasuk: [
          { qty: 10, hargaKecil: 100 },
          { qty: 5, hargaKecil: 120 },
        ],
      })
    )
    expect(r.masukRp).toBe(1000)
    expect(r.stokSistemRp).toBe(1000)
  })

  it('tanpa harga sama sekali: Rp 0 tetapi tercatat sebagai perkiraan', () => {
    const r = nilaiPosisiFifo(dasar({ masuk: 7, pakai: 2, lapisanMasuk: [{ qty: 7, hargaKecil: null }], hargaCadangan: null }))
    expect(r.masukRp).toBe(0)
    expect(r.stokSistemRp).toBe(0)
    expect(r.perkiraanQty).toBe(7)
  })

  it('fisik null: selisih 0 dan stok fisik null', () => {
    const r = nilaiPosisiFifo(dasar({ masuk: 3, lapisanMasuk: [{ qty: 3, hargaKecil: 10 }] }))
    expect(r.selisihRp).toBe(0)
    expect(r.stokFisikRp).toBeNull()
  })

  it('kartu selalu seimbang (20 kombinasi deterministik)', () => {
    let seed = 7
    const acak = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    for (let n = 0; n < 20; n++) {
      const lapisanMasuk = Array.from({ length: 1 + Math.floor(acak() * 4) }, () => ({
        qty: Math.round(acak() * 1000) / 10,
        hargaKecil: acak() < 0.15 ? null : Math.round(acak() * 100000) / 100,
      }))
      const masukBruto = lapisanMasuk.reduce((s, l) => s + l.qty, 0)
      const tolakQty = acak() < 0.2 ? Math.round(masukBruto * 0.3 * 10) / 10 : 0
      const r = nilaiPosisiFifo(
        dasar({
          saldoAwal: Math.round(acak() * 500) / 10,
          masuk: masukBruto - tolakQty,
          pakai: Math.round(acak() * 900) / 10,
          waste: Math.round(acak() * 50) / 10,
          mutasiLain: Math.round((acak() - 0.5) * 100) / 10,
          fisik: acak() < 0.5 ? null : Math.round(acak() * 300) / 10,
          lapisanAwalTerbaruDulu: [{ qty: Math.round(acak() * 300) / 10, hargaKecil: Math.round(acak() * 100000) / 100 }],
          lapisanMasuk,
          tolakQty,
          hargaCadangan: Math.round(acak() * 100000) / 100,
        })
      )
      expect(r.saldoAwalRp + r.masukRp - r.pakaiRp - r.wasteRp + r.mutasiLainRp).toBe(r.stokSistemRp)
      for (const v of [r.saldoAwalRp, r.masukRp, r.pakaiRp, r.wasteRp, r.mutasiLainRp, r.stokSistemRp, r.selisihRp]) {
        expect(Number.isInteger(v)).toBe(true)
      }
    }
  })
})
