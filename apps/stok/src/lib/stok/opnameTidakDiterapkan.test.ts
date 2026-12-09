import { describe, expect, it } from 'vitest'
import { opnameTidakDiterapkan } from './opnameTidakDiterapkan'

describe('opnameTidakDiterapkan', () => {
  it('true untuk rejected dengan catatan [Dirapikan …]', () => {
    expect(
      opnameTidakDiterapkan({ status: 'rejected', notes: '[Dirapikan 9 Des 2026] Draf telat difinalisasi' })
    ).toBe(true)
  })

  it('true bila catatan penanda ada setelah catatan lama', () => {
    expect(
      opnameTidakDiterapkan({ status: 'rejected', notes: 'catatan crew\n[Dirapikan 9 Des 2026] x' })
    ).toBe(true)
  })

  it('false untuk rejected biasa (ditolak approver)', () => {
    expect(opnameTidakDiterapkan({ status: 'rejected', notes: 'selisih terlalu besar' })).toBe(false)
    expect(opnameTidakDiterapkan({ status: 'rejected', notes: null })).toBe(false)
  })

  it('false bila status bukan rejected walau catatan memuat penanda', () => {
    expect(opnameTidakDiterapkan({ status: 'finalized', notes: '[Dirapikan 9 Des 2026]' })).toBe(false)
  })
})
