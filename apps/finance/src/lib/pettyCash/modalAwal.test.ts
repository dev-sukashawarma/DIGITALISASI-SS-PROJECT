import { describe, expect, it } from 'vitest'
import { outletBisaModalAwal } from './modalAwal'

const outlets = [
  { id: 'baru', name: 'MITRA BARU', type: 'mitra', status: 'pending' },
  { id: 'lama', name: 'MITRA LAMA', type: 'mitra', status: 'active' },
  { id: 'ditolak', name: 'SUKA SHAWARMA DITOLAK', type: 'internal', status: 'active' },
  { id: 'tutup', name: 'MITRA TUTUP', type: 'mitra', status: 'inactive' },
  { id: 'kantor', name: 'KANTOR PUSAT', type: 'office', status: 'active' },
]

describe('outletBisaModalAwal', () => {
  it('hanya outlet internal/mitra aktif/persiapan yang belum punya top-up selain ditolak', () => {
    const hasil = outletBisaModalAwal(outlets, [
      { outlet_id: 'lama', status: 'forwarded_by_leader' },
      { outlet_id: 'ditolak', status: 'rejected' },
    ])
    expect(hasil.map((o) => o.id)).toEqual(['baru', 'ditolak'])
  })

  it('top-up yang masih menunggu atau dicairkan menutup jalur modal awal', () => {
    for (const status of ['forwarded_to_finance', 'approved_by_finance', 'completed']) {
      expect(outletBisaModalAwal(outlets, [{ outlet_id: 'baru', status }]).map((o) => o.id)).not.toContain('baru')
    }
  })
})
