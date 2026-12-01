import { describe, it, expect } from 'vitest'
import { bolehDiCache, tanggalJendela, kunciCacheJurnal, kunciGenerasiOpname, jamCache } from './cacheSnapshot'

// "Sekarang" = 30 Nov 2026 10:00 WIB
const SEKARANG = new Date('2026-11-30T03:00:00Z')

describe('bolehDiCache', () => {
  it('jendela yang berakhir kemarin tidak di-cache', () => {
    expect(bolehDiCache(['2026-11-29T22:00:00+07:00'], SEKARANG)).toBe(false)
  })
  it('jendela yang berakhir 4 hari lalu di-cache', () => {
    expect(bolehDiCache(['2026-11-26T22:00:00+07:00'], SEKARANG)).toBe(true)
  })
  it('tepat batas: berakhir 27 Nov (hari ini - 3) boleh', () => {
    expect(bolehDiCache(['2026-11-27T23:59:00+07:00'], SEKARANG)).toBe(true)
  })
  it('satu outlet berakhir hari ini -> tidak di-cache', () => {
    expect(bolehDiCache(['2026-11-20T22:00:00+07:00', '2026-11-30T08:00:00+07:00'], SEKARANG)).toBe(false)
  })
  it('tanpa jendela -> tidak di-cache', () => {
    expect(bolehDiCache([], SEKARANG)).toBe(false)
  })
})

describe('tanggalJendela', () => {
  it('semua tanggal WIB yang disentuh jendela', () => {
    expect(tanggalJendela([{ start: '2026-11-20T22:00:00+07:00', end: '2026-11-22T01:00:00+07:00' }])).toEqual([
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
    ])
  })
  it('gabungan beberapa outlet tanpa duplikat, terurut', () => {
    expect(
      tanggalJendela([
        { start: '2026-11-21T10:00:00+07:00', end: '2026-11-21T22:00:00+07:00' },
        { start: '2026-11-20T10:00:00+07:00', end: '2026-11-21T09:00:00+07:00' },
      ])
    ).toEqual(['2026-11-20', '2026-11-21'])
  })
})

describe('kunciGenerasiOpname', () => {
  it('tanggal opname dan sehari sebelumnya, berawalan jurnal:', () => {
    expect(kunciGenerasiOpname('2026-11-01')).toEqual(['jurnal:2026-10-31', 'jurnal:2026-11-01'])
  })
})

describe('kunciCacheJurnal', () => {
  it('berubah bila generasi berubah', () => {
    const a = kunciCacheJurnal('o1', { mode: 'opname_session', opnameId: 'x' }, '0.0', 'abc', 7)
    const b = kunciCacheJurnal('o1', { mode: 'opname_session', opnameId: 'x' }, '1.0', 'abc', 7)
    expect(a).not.toEqual(b)
  })
  it('berubah tiap jam: entri kedaluwarsa tak pernah dibaca lagi (bukan stale-while-revalidate)', () => {
    const p = { mode: 'date_range' as const, startDate: '2026-11-20', endDate: '2026-11-22' }
    expect(kunciCacheJurnal('ALL', p, '0', 'abc', 7)).not.toEqual(kunciCacheJurnal('ALL', p, '0', 'abc', 8))
    expect(jamCache(new Date('2026-11-30T03:59:00Z'))).toBe(jamCache(new Date('2026-11-30T03:00:00Z')))
    expect(jamCache(new Date('2026-11-30T04:00:00Z'))).toBe(jamCache(new Date('2026-11-30T03:00:00Z')) + 1)
  })
  it('berubah bila sidik jari kode berubah, sama bila semua sama', () => {
    const p = { mode: 'date_range' as const, startDate: '2026-11-20', endDate: '2026-11-22' }
    expect(kunciCacheJurnal('ALL', p, '0', 'abc', 7)).toEqual(kunciCacheJurnal('ALL', p, '0', 'abc', 7))
    expect(kunciCacheJurnal('ALL', p, '0', 'abc', 7)).not.toEqual(kunciCacheJurnal('ALL', p, '0', 'abd', 7))
  })
})
