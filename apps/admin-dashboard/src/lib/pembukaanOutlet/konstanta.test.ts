import { describe, expect, it } from 'vitest'
import { akhirBulanRab } from './konstanta'

describe('akhirBulanRab', () => {
  it('masa RAB berakhir di akhir bulan grand opening', () => {
    expect(akhirBulanRab('2026-12-05')).toBe('2026-12-31')
    expect(akhirBulanRab('2026-11-14')).toBe('2026-11-30')
    expect(akhirBulanRab('2027-02-01')).toBe('2027-02-28')
    expect(akhirBulanRab('2028-02-10')).toBe('2028-02-29')
  })

  it('grand opening di hari terakhir bulan tetap berakhir hari itu', () => {
    expect(akhirBulanRab('2026-12-31')).toBe('2026-12-31')
  })

  it('kosong bila grand opening belum diisi', () => {
    expect(akhirBulanRab('')).toBe('')
    expect(akhirBulanRab(null)).toBe('')
  })
})
