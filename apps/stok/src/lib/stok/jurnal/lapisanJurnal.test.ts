import { describe, it, expect } from 'vitest'
import { tanggalWib, kunciHarga, susunLapisanMasuk, hargaCadanganKecil, jumlahkanNilaiPosisi } from './lapisanJurnal'
import { nilaiPosisiFifo } from './nilaiPosisiFifo'

const O = 'outlet-1'
const B = 'bahan-1'

describe('tanggalWib', () => {
  it('23:30 UTC 20 Nov = 21 Nov WIB', () => {
    expect(tanggalWib('2026-11-20T23:30:00.123456+00:00')).toBe('2026-11-21')
  })
})

describe('susunLapisanMasuk', () => {
  const efektif = new Map<string, number | null>([
    [kunciHarga(O, B, '2026-11-20'), 100],
    [kunciHarga(O, B, '2026-11-21'), 110],
  ])

  it('harga surat jalan yang wajar dipakai apa adanya', () => {
    const l = susunLapisanMasuk([{ qty: 5, created_at: '2026-11-20T03:00:00+00:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: 95 }], efektif)
    expect(l).toEqual([{ qty: 5, hargaKecil: 95 }])
  })

  it('baris tanpa surat jalan memakai harga efektif tanggal WIB barisnya', () => {
    const l = susunLapisanMasuk([{ qty: 2, created_at: '2026-11-20T23:30:00+00:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: null }], efektif)
    expect(l).toEqual([{ qty: 2, hargaKecil: 110 }])
  })

  it('harga surat jalan salah satuan (>3x) diganti harga efektif', () => {
    // FOIL 5M: harga per roll tercatat untuk qty per Dus -> 1,4% harga sebenarnya
    const l = susunLapisanMasuk([{ qty: 1, created_at: '2026-11-20T03:00:00+00:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: 1.4 }], efektif)
    expect(l).toEqual([{ qty: 1, hargaKecil: 100 }])
  })

  it('tanpa harga sama sekali -> null (dinilai cadangan & ditandai perkiraan)', () => {
    const l = susunLapisanMasuk([{ qty: 3, created_at: '2026-11-25T03:00:00+00:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: null }], efektif)
    expect(l).toEqual([{ qty: 3, hargaKecil: null }])
  })

  it('outlet berskala besar: harga per kecil dari nilai dokumen menjaga nilai lapisan', () => {
    // 2 Dus x Rp 48.000 = Rp 96.000; qty ledger sudah dinormalisasi 2 x 24 = 48 satuan kecil
    const hargaKecil = 96000 / 48
    const l = susunLapisanMasuk(
      [{ qty: 48, created_at: '2026-11-20T03:00:00+00:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: hargaKecil }],
      new Map([[kunciHarga(O, B, '2026-11-20'), 2100]])
    )
    expect(l[0].qty * (l[0].hargaKecil as number)).toBe(96000)
  })
})

describe('hargaCadanganKecil', () => {
  it('harga efektif wajar dipakai', () => {
    expect(hargaCadanganKecil(95, 100)).toBe(95)
  })
  it('harga efektif tak wajar (satuan berubah) jatuh ke master hari ini', () => {
    expect(hargaCadanganKecil(395000, 45)).toBe(45)
  })
  it('tanpa harga efektif memakai master hari ini, tanpa keduanya null', () => {
    expect(hargaCadanganKecil(null, 45)).toBe(45)
    expect(hargaCadanganKecil(null, 0)).toBeNull()
  })
})

describe('jumlahkanNilaiPosisi', () => {
  it('Semua Outlet: nilai per outlet dijumlahkan, bukan qty total x satu harga', () => {
    const a = nilaiPosisiFifo({ saldoAwal: 0, masuk: 10, pakai: 4, waste: 0, mutasiLain: 0, fisik: 6, lapisanAwalTerbaruDulu: [], lapisanMasuk: [{ qty: 10, hargaKecil: 100 }], tolakQty: 0, hargaCadangan: 100 })
    const b = nilaiPosisiFifo({ saldoAwal: 0, masuk: 10, pakai: 4, waste: 0, mutasiLain: 0, fisik: null, lapisanAwalTerbaruDulu: [], lapisanMasuk: [{ qty: 10, hargaKecil: 120 }], tolakQty: 0, hargaCadangan: 120 })
    const g = jumlahkanNilaiPosisi([
      { nilai: a, stokSistemQty: 6 },
      { nilai: b, stokSistemQty: 6 },
    ])
    expect(g.masukRp).toBe(2200)
    expect(g.pakaiRp).toBe(880)
    expect(g.stokSistemRp).toBe(1320)
    expect(g.stokSistemTerhitungRp).toBe(600)
    expect(g.stokFisikRp).toBe(600)
    expect(g.hargaLapisanKecil).toBe(110)
  })

  it('tanpa outlet yang opname: stok fisik & terhitung null', () => {
    const a = nilaiPosisiFifo({ saldoAwal: 0, masuk: 1, pakai: 0, waste: 0, mutasiLain: 0, fisik: null, lapisanAwalTerbaruDulu: [], lapisanMasuk: [{ qty: 1, hargaKecil: 5 }], tolakQty: 0, hargaCadangan: 5 })
    const g = jumlahkanNilaiPosisi([{ nilai: a, stokSistemQty: 1 }])
    expect(g.stokFisikRp).toBeNull()
    expect(g.stokSistemTerhitungRp).toBeNull()
  })
})
