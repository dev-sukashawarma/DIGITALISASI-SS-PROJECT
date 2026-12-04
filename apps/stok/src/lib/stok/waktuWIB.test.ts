import { describe, expect, it } from 'vitest'
import { awalBulanWIB, awalHariWIBIso, geserTanggalKalender, tanggalHariIniWIB } from './waktuWIB'

describe('awalHariWIBIso', () => {
  it('00:00 WIB = 17:00 UTC hari sebelumnya', () => {
    // 2026-11-23 09:00 WIB
    expect(awalHariWIBIso(new Date(Date.UTC(2026, 10, 23, 2, 0)))).toBe('2026-11-22T17:00:00.000Z')
  })

  it('pukul 00:30 WIB sudah masuk hari baru (bukan hari UTC kemarin)', () => {
    // 2026-11-23 00:30 WIB = 2026-11-22 17:30 UTC
    expect(awalHariWIBIso(new Date(Date.UTC(2026, 10, 22, 17, 30)))).toBe('2026-11-22T17:00:00.000Z')
  })

  it('pukul 23:59 WIB masih hari yang sama', () => {
    // 2026-11-22 23:59 WIB = 2026-11-22 16:59 UTC
    expect(awalHariWIBIso(new Date(Date.UTC(2026, 10, 22, 16, 59)))).toBe('2026-11-21T17:00:00.000Z')
  })
})

describe('tanggalHariIniWIB, awalBulanWIB, geserTanggalKalender', () => {
  it('awalBulanWIB selalu tanggal 01 bulan WIB (tidak mundur ke akhir bulan lalu)', () => {
    // 2026-12-01 00:30 WIB = 2026-11-30 17:30 UTC
    const diniHari = new Date(Date.UTC(2026, 10, 30, 17, 30))
    expect(tanggalHariIniWIB(diniHari)).toBe('2026-12-01')
    expect(awalBulanWIB(diniHari)).toBe('2026-12-01')

    // 2026-12-04 13:00 WIB = 2026-12-04 06:00 UTC
    const siang = new Date(Date.UTC(2026, 11, 4, 6, 0))
    expect(tanggalHariIniWIB(siang)).toBe('2026-12-04')
    expect(awalBulanWIB(siang)).toBe('2026-12-01')
  })

  it('geserTanggalKalender melintasi batas bulan dan tahun dengan tepat', () => {
    expect(geserTanggalKalender('2026-12-01', -7)).toBe('2026-11-24')
    expect(geserTanggalKalender('2026-01-03', -5)).toBe('2025-12-29')
  })
})
