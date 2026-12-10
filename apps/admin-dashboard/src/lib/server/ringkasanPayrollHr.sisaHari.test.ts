import { describe, it, expect } from 'vitest'
import { grandOpeningSesudah, pilihTargetSisaHari, SISA_HARI_IKUT_KEHADIRAN_SEJAK } from './ringkasanPayrollHr'

describe('grandOpeningSesudah', () => {
  it('outlet yang grand opening sesudah akhir periode dianggap belum beroperasi', () => {
    expect(grandOpeningSesudah({ tanggal_grand_opening: '2026-12-05' }, '2026-11-30')).toBe(true)
  })
  it('grand opening di dalam/sebelum periode tetap beroperasi', () => {
    expect(grandOpeningSesudah({ tanggal_grand_opening: '2026-11-14' }, '2026-11-30')).toBe(false)
    expect(grandOpeningSesudah({ tanggal_grand_opening: '2026-11-30T00:00:00+07:00' }, '2026-11-30')).toBe(false)
  })
  it('tanpa tanggal grand opening tidak menyaring', () => {
    expect(grandOpeningSesudah({ tanggal_grand_opening: null }, '2026-11-30')).toBe(false)
    expect(grandOpeningSesudah(undefined, '2026-11-30')).toBe(false)
  })
})

describe('pilihTargetSisaHari', () => {
  const hadir = [
    { outletId: 'A', attendanceDays: 20 },
    { outletId: 'B', attendanceDays: 5 },
    { outletId: 'C', attendanceDays: 0 },
  ]

  it('crew tetap: sisa hari ke outlet rumah bila ia hadir di sana', () => {
    expect(pilihTargetSisaHari({ targets: ['B'], hadir, homeOutletId: 'B', isBackup: false })).toEqual(['B'])
  })

  it('crew tetap: outlet rumah tak dihadiri (mis. belum buka) → outlet terbanyak hadir', () => {
    expect(pilihTargetSisaHari({ targets: ['C'], hadir, homeOutletId: 'C', isBackup: false })).toEqual(['A'])
  })

  it('backup: hanya target yang benar-benar dihadiri', () => {
    expect(pilihTargetSisaHari({ targets: ['A', 'C'], hadir, homeOutletId: null, isBackup: true })).toEqual(['A'])
  })

  it('backup: tak ada irisan → semua outlet yang dihadiri', () => {
    expect(pilihTargetSisaHari({ targets: ['C'], hadir, homeOutletId: null, isBackup: true })).toEqual(['A', 'B'])
  })

  it('tanpa kehadiran sama sekali → perilaku lama (targets)', () => {
    const nol = [{ outletId: 'A', attendanceDays: 0 }]
    expect(pilihTargetSisaHari({ targets: ['X'], hadir: nol, homeOutletId: 'X', isBackup: false })).toEqual(['X'])
    expect(pilihTargetSisaHari({ targets: [], hadir: nol, homeOutletId: null, isBackup: false })).toEqual(['A'])
  })

  it('aturan baru hanya berlaku mulai November 2026 (Oktober sudah closing)', () => {
    expect(SISA_HARI_IKUT_KEHADIRAN_SEJAK).toBe('2026-11-01')
  })
})
