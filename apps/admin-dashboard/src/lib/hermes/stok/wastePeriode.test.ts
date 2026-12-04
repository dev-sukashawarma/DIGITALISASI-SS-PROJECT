import { describe, it, expect } from 'vitest'
import { hitungWastePeriode } from './wastePeriode'

describe('hitungWastePeriode', () => {
  const lokasi = [
    { id: 'o1', nama: 'EMPANG', tipe: 'internal' },
    { id: 'g', nama: 'GUDANG PUSAT (HQ)', tipe: 'office' },
  ]
  it('nilai = qty x harga beli; bahan tanpa harga bernilai 0 (sama dengan RPC get_waste_periode)', () => {
    const h = hitungWastePeriode({
      dari: '2026-11-01', sampai: '2026-11-30', lokasi,
      harga: [{ bahanId: 'sapi', harga: 100_000 }],
      laporan: [
        { outletId: 'o1', bahanId: 'sapi', qty: 1.5 },
        { outletId: 'o1', bahanId: 'tanpa-harga', qty: 3 },
        { outletId: 'g', bahanId: 'sapi', qty: 0.25 },
      ],
    })
    expect(h.total_nilai_waste).toBe(175_000)
    expect(h.total_laporan).toBe(3)
    expect(h.per_outlet).toEqual([
      { outlet: 'EMPANG', tipe: 'internal', laporan: 2, nilai_waste: 150_000 },
      { outlet: 'GUDANG PUSAT (HQ)', tipe: 'office', laporan: 1, nilai_waste: 25_000 },
    ])
  })
  it('laporan dari lokasi di luar daftar (tes/marketplace) diabaikan', () => {
    const h = hitungWastePeriode({
      dari: '2026-11-01', sampai: '2026-11-30', lokasi,
      harga: [{ bahanId: 'sapi', harga: 100 }],
      laporan: [{ outletId: 'tes', bahanId: 'sapi', qty: 10 }],
    })
    expect(h.total_nilai_waste).toBe(0)
    expect(h.per_outlet).toEqual([])
  })
})
