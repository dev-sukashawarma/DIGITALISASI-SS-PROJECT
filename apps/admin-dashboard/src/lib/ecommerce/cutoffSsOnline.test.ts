import { describe, it, expect } from 'vitest'
import {
  SS_ONLINE_LAST_DATE,
  jakartaYmdFromIso,
  normalizeEcommerceOrderDate,
  pesanErrorCutoffSsOnline,
  validasiCutoffOrderSsOnline,
} from './cutoffSsOnline'

describe('cutoffSsOnline', () => {
  it('mengizinkan order bertanggal s.d. 30 November 2026 WIB (termasuk 23:59 WIB)', () => {
    const hasil = validasiCutoffOrderSsOnline([
      { id: 'ORD-1', date: '2026-11-01T00:00:00+07:00' },
      { id: 'ORD-2', date: '2026-11-30T23:59:59+07:00' },
      // 2026-11-30 16:59:59 UTC == 2026-11-30 23:59:59 WIB
      { id: 'ORD-3', date: '2026-11-30T16:59:59.000Z' },
    ])
    expect(SS_ONLINE_LAST_DATE).toBe('2026-11-30')
    expect(hasil.valid).toBe(true)
    expect(hasil.melewatiBatas).toHaveLength(0)
    expect(hasil.tanggalKosong).toHaveLength(0)
  })

  it('menolak order mulai 1 Desember 2026 WIB (termasuk 2026-11-30T17:00:00Z = 00:00 WIB 1 Des)', () => {
    const hasil = validasiCutoffOrderSsOnline([
      { id: 'ORD-NOV', date: '2026-11-30T22:00:00+07:00' },
      { id: 'ORD-DES-UTC', date: '2026-11-30T17:00:00.000Z' },
      { id: 'ORD-DES-2', date: '2026-12-05T10:00:00+07:00' },
    ])
    expect(hasil.valid).toBe(false)
    expect(hasil.melewatiBatas).toEqual([
      { id: 'ORD-DES-UTC', tanggal: '2026-12-01', alasan: 'melewati_batas' },
      { id: 'ORD-DES-2', tanggal: '2026-12-05', alasan: 'melewati_batas' },
    ])
    expect(pesanErrorCutoffSsOnline(hasil)).toContain('ORD-DES-UTC (2026-12-01)')
  })

  it('menolak order tanpa tanggal valid (tidak diam-diam memakai tanggal hari ini)', () => {
    const hasil = validasiCutoffOrderSsOnline([
      { id: 'ORD-KOSONG', date: null },
      { id: 'ORD-RUSAK', date: 'bukan-tanggal' },
    ])
    expect(hasil.valid).toBe(false)
    expect(hasil.tanggalKosong).toHaveLength(2)
    expect(pesanErrorCutoffSsOnline(hasil)).toContain('ORD-KOSONG')
  })

  it('mendukung tanggal serial Excel dengan benar', () => {
    // 46356 = 2026-11-30 UTC (serial 25569 = 1970-01-01)
    const iso = normalizeEcommerceOrderDate(46356)
    expect(iso).not.toBeNull()
    expect(jakartaYmdFromIso(iso!)).toBe('2026-11-30')
  })
})
