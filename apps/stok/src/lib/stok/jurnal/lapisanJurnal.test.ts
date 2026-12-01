import { describe, it, expect } from 'vitest'
import { tanggalWib, kunciHarga, susunLapisanMasuk, hargaCadanganKecil, jumlahkanNilaiPosisi, kurangiTolak } from './lapisanJurnal'
import { nilaiPosisiFifo } from './nilaiPosisiFifo'

const O = 'outlet-1'
const B = 'bahan-1'

describe('tanggalWib', () => {
  it('23:30 UTC 20 Nov = 21 Nov WIB', () => {
    expect(tanggalWib('2026-11-20T23:30:00.123456+00:00')).toBe('2026-11-21')
  })
})

describe('susunLapisanMasuk', () => {
  const efektif = new Map([
    [kunciHarga(O, B, '2026-11-20'), { harga: 100, perkiraan: false }],
    [kunciHarga(O, B, '2026-11-21'), { harga: 110, perkiraan: false }],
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
      new Map([[kunciHarga(O, B, '2026-11-20'), { harga: 2100, perkiraan: false }]])
    )
    expect(l[0].qty * (l[0].hargaKecil as number)).toBe(96000)
  })
})

describe('hargaCadanganKecil', () => {
  it('harga kiriman wajar dipakai dan tidak berstatus perkiraan', () => {
    expect(hargaCadanganKecil(95, 'kiriman', 100)).toEqual({ harga: 95, perkiraan: false })
  })
  it('terkunci: hasil harga kiriman tidak bergantung harga master hari ini', () => {
    expect(hargaCadanganKecil(95, 'kiriman', 100)).toEqual(hargaCadanganKecil(95, 'kiriman', 120))
    expect(hargaCadanganKecil(95, 'master_historis', 100)).toEqual(hargaCadanganKecil(95, 'master_historis', 80))
  })
  it('sumber master_sekarang = harga master hari ini -> perkiraan', () => {
    expect(hargaCadanganKecil(100, 'master_sekarang', 100)).toEqual({ harga: 100, perkiraan: true })
  })
  it('harga efektif tak wajar (satuan berubah) jatuh ke master hari ini dan perkiraan', () => {
    expect(hargaCadanganKecil(395000, 'kiriman', 45)).toEqual({ harga: 45, perkiraan: true })
  })
  it('tanpa harga efektif memakai master hari ini (perkiraan), tanpa keduanya null', () => {
    expect(hargaCadanganKecil(null, 'tidak_ada', 45)).toEqual({ harga: 45, perkiraan: true })
    expect(hargaCadanganKecil(null, 'tidak_ada', 0)).toEqual({ harga: null, perkiraan: true })
  })
})

describe('kurangiTolak', () => {
  it('penolakan tidak boleh melebihi barang masuk yang sudah tercatat', () => {
    expect(kurangiTolak(0, 5)).toEqual({ masuk: 0, diterapkan: 0 })
    expect(kurangiTolak(10, 4)).toEqual({ masuk: 6, diterapkan: 4 })
    expect(kurangiTolak(3, 5)).toEqual({ masuk: 0, diterapkan: 3 })
  })
})

describe('lapisan dari harga perkiraan', () => {
  it('baris tanpa SJ yang harganya master hari ini ditandai perkiraan', () => {
    const peta = new Map([[kunciHarga(O, B, '2026-11-20'), { harga: 100, perkiraan: true }]])
    const l = susunLapisanMasuk([{ qty: 2, created_at: '2026-11-20T03:00:00+00:00', outlet_id: O, bahan_baku_id: B, hargaSjKecil: null }], peta)
    expect(l).toEqual([{ qty: 2, hargaKecil: 100, perkiraan: true }])
    const r = nilaiPosisiFifo({ saldoAwal: 0, masuk: 2, pakai: 0, waste: 0, mutasiLain: 0, fisik: null, lapisanAwalTerbaruDulu: [], lapisanMasuk: l, tolakQty: 0, hargaCadangan: 100 })
    expect(r.masukRp).toBe(200)
    expect(r.perkiraanQty).toBe(2)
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
