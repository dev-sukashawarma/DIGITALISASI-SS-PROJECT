import { describe, expect, it } from 'vitest'
import * as xlsx from 'xlsx'
import { shopeefoodParser } from './shopeefood'

// File sintetis dengan header persis seperti "..._Settlements_<periode>.xlsx" ShopeeFood
// (sheet Shopeefood_Income_Details + Shopeefood_Adjustment_Details). Angka gaya Indonesia.
const HEADER_TRX = [
  'No.', 'Transaction Type', 'Order ID', 'Store ID', 'Store Name', 'Order Create Time',
  'Order Amount', 'Merchant Shipping Fee Voucher Subsidy', 'Platform Flash Sale Subsidy',
  'Food Direct Discount', 'Merchant Food Voucher Subsidy', 'Merchant Voucher Deals Subsidy',
  'Subtotal', 'Total', 'Commission', 'Net Income',
]
const HEADER_ADJ = [
  'No.', 'Transaction Type', 'Order ID', 'Store ID', 'Store Name',
  'Balance Adjustment Amount', 'Balance Adjustment Time', 'Balance Adjustment Reason',
]

function buatFile(trx: unknown[][], adj?: unknown[][]): ArrayBuffer {
  const wb = xlsx.utils.book_new()
  xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet([HEADER_TRX, ...trx]), 'Shopeefood_Income_Details')
  if (adj) xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet([HEADER_ADJ, ...adj]), 'Shopeefood_Adjustment_Details')
  return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' })
}

describe('shopeefoodParser — rincian potongan', () => {
  it('memecah promo per kolom subsidi dan jumlahnya = promoMerchant', () => {
    const rows = shopeefoodParser.parse(buatFile([
      [1, 'Order Payment', 'A1', '111', 'TOKO A', '12/01/2026 10:00:00', '100.000', '10.000', '0', '0', '20.000', '0', '100.000', '70.000', '14.000', '56.000'],
    ]))
    expect(rows).toHaveLength(1)
    expect(rows[0].promoMerchant).toBe(30000)
    expect(rows[0].commission).toBe(14000)
    expect(rows[0].rincian).toEqual({ voucher_makanan: 20000, voucher_ongkir: 10000 })
  })

  it('sisa promo yang tak terpetakan masuk "lainnya"', () => {
    const rows = shopeefoodParser.parse(buatFile([
      [1, 'Order Payment', 'A1', '111', 'TOKO A', '12/01/2026 10:00:00', '100.000', '0', '0', '0', '20.000', '0', '100.000', '75.000', '15.000', '60.000'],
    ]))
    expect(rows[0].rincian).toEqual({ voucher_makanan: 20000, lainnya: 5000 })
  })

  it('menempelkan penyesuaian saldo ke transaksi toko yang sama, tanggal terdekat', () => {
    const rows = shopeefoodParser.parse(buatFile(
      [
        [1, 'Order Payment', 'A1', '111', 'TOKO A', '12/01/2026 10:00:00', '50.000', '0', '0', '0', '0', '0', '50.000', '50.000', '10.000', '40.000'],
        [2, 'Order Payment', 'A2', '111', 'TOKO A', '12/05/2026 10:00:00', '50.000', '0', '0', '0', '0', '0', '50.000', '50.000', '10.000', '40.000'],
        [3, 'Order Payment', 'B1', '222', 'TOKO B', '12/05/2026 10:00:00', '50.000', '0', '0', '0', '0', '0', '50.000', '50.000', '10.000', '40.000'],
      ],
      [
        [1, 'Adjustment Deduction', '', '111', 'TOKO A', '-30.899', '12/04/2026 17:20:04', 'Kesalahan menu'],
        [2, 'Adjustment Addition', '', '111', 'TOKO A', '86.854', '12/05/2026 18:57:52', 'Refund'],
        [3, 'Adjustment Deduction', '', '999', 'TOKO TAK ADA', '-1.000', '12/05/2026 18:00:00', 'x'],
      ],
    ))
    const a1 = rows.find((r) => r.date === '2026-12-01' && r.storeId === '111')!
    const a2 = rows.find((r) => r.date === '2026-12-05' && r.storeId === '111')!
    const b1 = rows.find((r) => r.storeId === '222')!
    expect(a1.rincian).toBeUndefined()
    // −30.899 (dipotong) + 86.854 (refund) → potongan bersih −55.955
    expect(a2.rincian).toEqual({ penyesuaian: -55955 })
    expect(b1.rincian).toBeUndefined()
    // Penyesuaian masuk komisi (sama dengan scraper), promo tidak bergeser.
    expect(a2.promoMerchant).toBe(0)
    expect(a2.commission).toBe(10000 - 55955)
    expect(a1.commission).toBe(10000)
  })
})
