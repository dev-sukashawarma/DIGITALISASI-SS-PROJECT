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
