import { describe, it, expect } from 'vitest'
import { dibayarRekeningSs, catatanBukanSs, slipBelumCairSs } from './slipPerPt'

const slip = (kode: string | null, nama: string | null, payment_status = 'unpaid', total_salary = 100) =>
  ({ payment_status, total_salary, entitas: kode ? { kode, nama } : null }) as any

describe('slipPerPt', () => {
  it('slip SPB atau tanpa entitas dibayar dari rekening SS', () => {
    expect(dibayarRekeningSs(slip('SPB', 'PT Suka Profit Berkah'))).toBe(true)
    expect(dibayarRekeningSs(slip(null, null))).toBe(true)
    expect(dibayarRekeningSs(slip('AKBAR', 'PT Akbar Capital'))).toBe(false)
  })

  it('catatan slip non-SPB menyebut nama PT', () => {
    expect(catatanBukanSs(slip('AKBAR', 'PT Akbar Capital'))).toBe('Dibayar PT Akbar Capital, bukan dari rekening SS')
    expect(catatanBukanSs(slip('SPB', 'PT Suka Profit Berkah'))).toBeNull()
  })

  it('slip belum cair hanya slip SS yang unpaid', () => {
    const rows = [slip('SPB', 'x', 'unpaid', 10), slip('BARMEN', 'BARMEN', 'unpaid', 20), slip(null, null, 'paid', 30)]
    expect(slipBelumCairSs(rows).map((r) => r.total_salary)).toEqual([10])
  })
})

import { slipSiapCairSs, statusTermin } from './slipPerPt'

describe('slipSiapCairSs per termin', () => {
  const s = (o: Record<string, unknown>) => ({ payment_status: 'unpaid', total_salary: 100, entitas: null, ...o }) as any

  it('termin gaji: unpaid SPB, bonus belum final tetap ikut', () => {
    const rows = [s({ gaji_payment_status: 'unpaid', bonus_status: 'draft' }), s({ gaji_payment_status: 'pending' })]
    expect(slipSiapCairSs(rows, 'gaji')).toHaveLength(1)
  })

  it('termin bonus: hanya bonus final & unpaid', () => {
    const rows = [
      s({ bonus_status: 'draft', bonus_payment_status: 'unpaid' }),
      s({ bonus_status: 'final', bonus_payment_status: 'unpaid' }),
      s({ bonus_status: 'final', bonus_payment_status: 'paid' }),
      s({ bonus_status: 'final', bonus_payment_status: 'unpaid', entitas: { kode: 'AKBAR', nama: 'PT Akbar' } }),
    ]
    expect(slipSiapCairSs(rows, 'bonus')).toHaveLength(1)
  })

  it('slip lama tanpa kolom termin memakai payment_status', () => {
    expect(statusTermin(s({ payment_status: 'PAID' }), 'bonus')).toBe('paid')
  })
})
