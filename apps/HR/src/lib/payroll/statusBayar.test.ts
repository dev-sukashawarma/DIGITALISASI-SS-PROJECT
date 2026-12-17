import { describe, expect, it } from 'vitest'
import { statusBayarSlip } from './statusBayar'

describe('statusBayarSlip', () => {
  it('draft tidak diberi badge bayar', () => {
    expect(statusBayarSlip({ status: 'draft', payment_status: 'unpaid' })).toBeNull()
  })

  it('final belum dicairkan → Belum cair', () => {
    expect(statusBayarSlip({ status: 'finalized', payment_status: 'unpaid' })?.label).toBe('Belum cair')
    expect(statusBayarSlip({ status: 'finalized', payment_status: null })?.label).toBe('Belum cair')
  })

  it('pending → Proses cair', () => {
    expect(statusBayarSlip({ status: 'finalized', payment_status: 'pending' })?.label).toBe('Proses cair')
  })

  it('paid → Dibayar, termasuk nilai huruf besar dari impor lama', () => {
    expect(statusBayarSlip({ status: 'finalized', payment_status: 'paid' })?.nada).toBe('hijau')
    expect(statusBayarSlip({ status: 'finalized', payment_status: 'PAID' })?.label).toBe('Dibayar')
  })

  it('slip tanpa entitas dianggap SPB', () => {
    expect(statusBayarSlip({ status: 'finalized', payment_status: 'paid', entitas: null })?.label).toBe('Dibayar')
  })

  it('slip PT lain tidak lewat rekening SS', () => {
    const b = statusBayarSlip({
      status: 'finalized',
      payment_status: 'unpaid',
      entitas: { kode: 'AKBAR', nama: 'PT Akbar' },
    })
    expect(b?.label).toBe('Dibayar AKBAR')
    expect(b?.nada).toBe('netral')
  })
})
