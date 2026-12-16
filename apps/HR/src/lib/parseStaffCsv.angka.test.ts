import { describe, expect, it } from 'vitest'
import { parseCurrency, parseRawStaffRows } from './parseStaffCsv'

describe('parseCurrency', () => {
  it.each([
    [1500000, 1500000],
    ['1.500.000', 1500000],
    ['Rp 1.500.000', 1500000],
    ['1,500,000', 1500000],
    ['1.500.000,50', 1500001],
    ['1,500,000.50', 1500001],
    ['2500000.5', 2500001],
    ['2500000,25', 2500000],
    ['1.500', 1500],
    ['-250.000', -250000],
    ['(250.000)', -250000],
    ['', 0],
    ['-', 0],
    [null, 0],
  ])('%s → %s', (masuk, hasil) => {
    expect(parseCurrency(masuk)).toBe(hasil)
  })
})

describe('status bayar', () => {
  const status = (nilai?: string) =>
    parseRawStaffRows([{ NAMA: 'Budi', 'PAYMENT STATUS': nilai }], [])[0].paymentStatus
  it('kolom kosong → UNPAID (bukan dianggap sudah dibayar)', () => expect(status(undefined)).toBe('UNPAID'))
  it('PAID / LUNAS → PAID', () => {
    expect(status('PAID')).toBe('PAID')
    expect(status('Lunas')).toBe('PAID')
  })
  it('UNPAID / BELUM → UNPAID', () => {
    expect(status('UNPAID')).toBe('UNPAID')
    expect(status('Belum dibayar')).toBe('UNPAID')
  })
})
