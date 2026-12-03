import { describe, it, expect } from 'vitest'
import {
  hitungRentangPresetOpname,
  normalisasiRentangTanggal,
  formatLabelPeriodeOpname,
} from './periodeOpname'

describe('periodeOpname', () => {
  it('menghitung rentang bulan_ini dengan benar dalam WIB (termasuk jam 00:30 WIB)', () => {
    // 2026-12-01 00:30 WIB = 2026-11-30 17:30 UTC
    const d = new Date('2026-11-30T17:30:00.000Z')
    expect(hitungRentangPresetOpname('bulan_ini', d)).toEqual({
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    })
  })

  it('menghitung rentang bulan_lalu lintas tahun (Januari -> Desember tahun lalu)', () => {
    const d = new Date('2026-01-15T05:00:00.000Z')
    expect(hitungRentangPresetOpname('bulan_lalu', d)).toEqual({
      startDate: '2025-12-01',
      endDate: '2025-12-31',
    })
  })

  it('menghitung rentang bulan_lalu Februari tahun kabisat & non-kabisat', () => {
    expect(hitungRentangPresetOpname('bulan_lalu', new Date('2026-03-10T05:00:00.000Z'))).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    })
    expect(hitungRentangPresetOpname('bulan_lalu', new Date('2028-03-10T05:00:00.000Z'))).toEqual({
      startDate: '2028-02-01',
      endDate: '2028-02-29',
    })
  })

  it('menukar tanggal saat startDate > endDate', () => {
    expect(normalisasiRentangTanggal('2026-12-20', '2026-12-05')).toEqual({
      startDate: '2026-12-05',
      endDate: '2026-12-20',
    })
  })

  it('memformat label periode untuk preset dan custom', () => {
    expect(
      formatLabelPeriodeOpname('bulan_ini', { startDate: '2026-12-01', endDate: '2026-12-31' }),
    ).toContain('Bulan Ini')
    expect(
      formatLabelPeriodeOpname('custom', { startDate: '2026-11-05', endDate: '2026-11-18' }),
    ).toContain('s/d')
  })
})
