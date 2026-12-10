import { describe, expect, it } from 'vitest'
import { ringkasBiayaXenditHarian } from './biayaXendit'
import { hitungLabaRugi, type InputLabaRugi } from './hitung'

const ID1 = '22a1629a-373f-4d3c-9c82-17e42740db59'
const ID2 = '33b2730b-484f-4e4d-8d93-28f53851ec60'
const ID3 = '44c3841c-595f-4f5e-9ea4-39064962fd71'
const pesanan = (id: string, outlet: string, createdAt: string, total = 50000, sales_source = 'online') =>
  ({ outlet_id: outlet, sales_source, external_order_id: id, total_amount: total, created_at: createdAt })

describe('ringkasBiayaXenditHarian', () => {
  it('mengelompokkan per outlet per tanggal WIB; pesanan non-website dilewati', () => {
    const hasil = ringkasBiayaXenditHarian(
      [
        pesanan(ID1, 'o1', '2026-12-01T17:30:00Z'), // 00.30 WIB 2 Des
        pesanan(ID2, 'o1', '2026-12-02T03:00:00Z'), // 2 Des WIB
        pesanan(ID3, 'o2', '2026-12-02T03:00:00Z'),
        pesanan('F-123', 'o2', '2026-12-02T03:00:00Z'),
      ],
      [{ externalOrderId: ID1, nominal: 50000, channel: 'QRIS', dibayarAt: '2026-12-01T17:31:00Z', biayaMdr: 0, biayaProses: 4440, bukanPenjualan: false }],
    )
    expect(hasil).toEqual([
      { outlet_id: 'o1', tanggal: '2026-12-02', biaya: 8880 },
      { outlet_id: 'o2', tanggal: '2026-12-02', biaya: 4440 },
    ])
  })
})

describe('hitungLabaRugi + biaya Xendit', () => {
  const dasar = (biayaXendit?: InputLabaRugi['biayaXendit']): InputLabaRugi => ({
    scope: 'all',
    filter: { from: '2026-12-01', to: '2026-12-31', outletId: 'all' },
    rawOutlets: [{ id: 'o1', name: 'Outlet Satu', status: 'active' } as any],
    mitraInvestments: {},
    salesRows: [{ outlet_id: 'o1', sales_date: '2026-12-02', omzet: 1_000_000, total_deductions: 0, platform_fee: 0 } as any],
    expenseRows: [], hppRows: [], wasteRows: [], auxData: undefined, hrPayroll: undefined, pendapatanLain: 0,
    biayaXendit,
  })

  it('biaya Xendit menambah potongan total dan potongan outlet', () => {
    const tanpa = hitungLabaRugi(dasar())
    const dengan = hitungLabaRugi(dasar([{ outlet_id: 'o1', tanggal: '2026-12-02', biaya: 8880 }]))
    expect(dengan.totalBiayaXendit).toBe(8880)
    expect(dengan.totalDeductions - tanpa.totalDeductions).toBe(8880)
    expect(dengan.labaKotor - tanpa.labaKotor).toBe(-8880)
    const o1 = (dengan.outletBreakdown as any[]).find((o) => o.id === 'o1' || o.name === 'Outlet Satu')
    const o1Tanpa = (tanpa.outletBreakdown as any[]).find((o) => o.id === 'o1' || o.name === 'Outlet Satu')
    expect(o1.deductions - o1Tanpa.deductions).toBe(8880)
  })

  it('tanpa input biaya Xendit = perilaku lama', () => {
    expect(hitungLabaRugi(dasar()).totalBiayaXendit).toBe(0)
  })
})
