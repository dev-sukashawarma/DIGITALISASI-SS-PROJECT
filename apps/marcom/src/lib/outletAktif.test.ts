import { describe, expect, it } from 'vitest'
import {
  aktifDiMarcom,
  bisaDipakaiMarcom,
  labelStatusOutlet,
  statusOutletMarcom,
  statusOutletPos,
} from './outletAktif'

describe('statusOutletPos & statusOutletMarcom', () => {
  it('mempertahankan status pending secara eksplisit (tidak disamarkan sebagai active maupun inactive)', () => {
    expect(statusOutletPos({ is_active: false, status: 'pending' })).toBe('pending')
    expect(statusOutletMarcom({ isActive: false, status: 'pending' })).toBe('pending')
    expect(labelStatusOutlet('pending', false)).toBe('Pending')
  })

  it('mengubah baris POS yang sudah dihapus (deleted_at) menjadi inactive', () => {
    expect(
      statusOutletPos({ is_active: false, status: 'pending', deleted_at: '2026-12-01T00:00:00Z' })
    ).toBe('inactive')
  })

  it('outlet berstatus Persiapan tetap bisa dipakai input di Marcom dengan statusnya tetap pending', () => {
    expect(bisaDipakaiMarcom({ isActive: false, status: 'pending' })).toBe(true)
    expect(aktifDiMarcom({ is_active: false, status: 'pending' })).toBe(true)
  })

  it('outlet aktif bisa dipakai, outlet nonaktif tidak bisa dipakai input baru', () => {
    expect(bisaDipakaiMarcom({ isActive: true, status: 'active' })).toBe(true)
    expect(bisaDipakaiMarcom({ isActive: false, status: 'inactive' })).toBe(false)
    expect(labelStatusOutlet('active', true)).toBe('Aktif')
    expect(labelStatusOutlet('inactive', false)).toBe('Nonaktif')
  })

  it('mendukung fallback baris lama tanpa kolom status', () => {
    expect(statusOutletMarcom({ isActive: true })).toBe('active')
    expect(statusOutletMarcom({ isActive: false })).toBe('inactive')
    expect(aktifDiMarcom({})).toBe(true)
  })
})
