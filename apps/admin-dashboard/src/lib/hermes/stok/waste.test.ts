import { describe, it, expect } from 'vitest'
import { outletWasteTerhitung, rentangWaste, ringkasWaste, type BarisWaste } from './waste'

const baris = (b: Partial<BarisWaste>): BarisWaste => ({
  status: 'APPROVED', outlet: 'EMPANG', bahan: 'SAPI', satuan: 'Pack', qty: 1, hargaBeli: 100_000, alasan: 'gosong', ...b,
})

describe('outletWasteTerhitung (= outlet_ids_terhitung)', () => {
  it('Gudang Pusat & outlet tutup ikut; outlet tes & Persiapan tidak', () => {
    const hasil = outletWasteTerhitung([
      { id: 'a', name: 'EMPANG', type: 'internal', status: 'active' },
      { id: 'g', name: 'GUDANG PUSAT (HQ)', type: 'office', status: 'active' },
      { id: 'c', name: 'JATIASIH', type: 'internal', status: 'inactive' },
      { id: 't', name: 'outlet tes', type: 'test', status: 'active' },
      { id: 'p', name: 'CONDET', type: 'mitra', status: 'pending' },
    ])
    expect(hasil.map((o) => o.id)).toEqual(['a', 'g', 'c'])
  })
})

describe('rentangWaste', () => {
  it('N hari kalender WIB termasuk hari ini', () => {
    expect(rentangWaste('2026-12-04', { hari: 1 })).toEqual({ ok: true, dari: '2026-12-04', sampai: '2026-12-04' })
    expect(rentangWaste('2026-12-04', { hari: 30 })).toEqual({ ok: true, dari: '2026-11-05', sampai: '2026-12-04' })
  })
  it('dari/sampai menang atas hari; harus berpasangan & urut', () => {
    expect(rentangWaste('2026-12-04', { hari: 7, dari: '2026-11-01', sampai: '2026-11-30' })).toEqual({ ok: true, dari: '2026-11-01', sampai: '2026-11-30' })
    expect(rentangWaste('2026-12-04', { sampai: '2026-11-30' }).ok).toBe(false)
    expect(rentangWaste('2026-12-04', { dari: '2026-11-30', sampai: '2026-11-01' }).ok).toBe(false)
    expect(rentangWaste('2026-12-04', { dari: '2026-01-01', sampai: '2026-11-30' }).ok).toBe(false)
  })
})

describe('ringkasWaste', () => {
  const opts = { limit: 10, dari: '2026-11-01', sampai: '2026-11-30' }

  it('hanya APPROVED masuk total; belum diputuskan dipisah; REJECTED dibuang', () => {
    const r = ringkasWaste(
      [
        baris({ qty: 2 }),
        baris({ status: 'PENDING', qty: 3 }),
        baris({ status: 'REJECTED', qty: 9 }),
      ],
      opts,
    )
    expect(r.total_laporan).toBe(1)
    expect(r.total_estimasi_kerugian).toBe(200_000)
    expect(r.menunggu_persetujuan).toEqual({ laporan: 1, estimasi_kerugian: 300_000 })
    expect(r.periode).toEqual({ dari: '2026-11-01', sampai: '2026-11-30' })
  })

  it('nilai = qty × harga_beli; outlet ikut membawa nilai kerugian dan urut terbesar', () => {
    const r = ringkasWaste(
      [
        baris({ outlet: 'EMPANG', qty: 1 }),
        baris({ outlet: 'GUDANG PUSAT (HQ)', bahan: 'KENTANG', qty: 0.5, hargaBeli: 1_344_000 }),
      ],
      opts,
    )
    expect(r.total_estimasi_kerugian).toBe(772_000)
    expect(r.top_outlet[0]).toEqual({ outlet: 'GUDANG PUSAT (HQ)', frekuensi: 1, total_qty: 0.5, estimasi_kerugian: 672_000 })
    expect(r.top_bahan.map((b) => b.bahan)).toEqual(['KENTANG', 'SAPI'])
  })

  it('filter bahan & alasan dominan mengabaikan "Lainnya"', () => {
    const r = ringkasWaste(
      [
        baris({ alasan: 'Lainnya' }),
        baris({ alasan: 'Lainnya' }),
        baris({ alasan: 'basi' }),
        baris({ bahan: 'KULIT', alasan: 'sobek' }),
      ],
      { ...opts, bahan: 'sap' },
    )
    expect(r.total_laporan).toBe(3)
    expect(r.top_bahan).toHaveLength(1)
    expect(r.top_bahan[0].faktor_dominan).toBe('basi')
  })
})
