// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { LABA_KOTOR_INTERNAL_CLOSING_NOV_2026 as L, RINGKASAN_LAPORAN_NOV_2026 as R } from './closingNovember2026'
import { CLOSING_OPEX_INTERNAL_NOV_2026 as O } from './opexClosingInternalNovember2026'
import {
  penyesuaianLabaKotorClosing,
  pendapatanMitraClosingUntuk,
  closingLabaRugiMitraUntuk,
  feeManajemenClosingMitra,
  labaKotorInternalPerOutletClosing,
} from './closingBulanan'
import { terapkanClosingOpex, bulanClosingOpexTepat, rentangClosingTepat } from './terapkanClosingOpex'
import { kartuClosingUntuk } from './targetKartuClosing'
import type { ExpenseRow } from '@/lib/expenseRow'
import { MITRA_CLOSING_DATA_NOVEMBER_2026 as M } from '@/app/actions/mitraPnlClosingDataNovember2026'
import { getMitraClosingMonth } from '@/app/actions/mitraPnlClosingData'

// Laporan final November 2026: "SS LAP. LABA RUGI 2026 nov final.xlsx" (owner, 10 Des 2026).
const FROM = '2026-11-01'
const TO = '2026-11-30'
const EMPANG = '550e8400-e29b-41d4-a716-446655440002'
const CIBINONG = '550e8400-e29b-41d4-a716-446655440014'
const SAWANGAN = '5a4df577-5237-476e-b54c-9eb642a5a516'

describe('closing Laba Rugi Internal November 2026', () => {
  it('Net Profit Internal sama dengan laporan (B78 = 22.514.661)', () => {
    const t = L.total
    const labaKotorOutlet = t.omzet - t.potongan - t.komisiTiktokKedua - t.hpp - t.waste
    const p = pendapatanMitraClosingUntuk(FROM, TO)!
    const net = labaKotorOutlet - R.opexOutletInternal + p.feeManajemen + p.marginHpp - R.opexHq
    expect(net).toBeCloseTo(R.netProfitInternal, 0) // promo 88.387,217 dibulatkan 2 desimal per outlet
    expect(Math.round(net)).toBe(22_514_661)
  })

  it('pendapatan pusat dari mitra = fee (B76) + NET PROFIT HPP 12% + overhead COGS 2% (B77)', () => {
    const p = pendapatanMitraClosingUntuk(FROM, TO)!
    expect(p.feeManajemen).toBeCloseTo(20_941_199.16, 2)
    expect(p.marginHpp).toBeCloseTo(78_514_353.96 + 11_429_910.6, 2)
  })

  it('total = jumlah per outlet, komisi TikTok GO kedua = 4.484.234', () => {
    for (const k of ['omzet', 'potongan', 'komisiTiktokKedua', 'hpp', 'waste'] as const) {
      expect(L.total[k]).toBeCloseTo(Object.values(L.outlets).reduce((s, o) => s + o[k], 0), 2)
    }
    expect(L.total.komisiTiktokKedua).toBe(4_484_234)
  })

  it('pendapatan lain-lain dinolkan; hanya rentang tepat 1–30 November', () => {
    const p = penyesuaianLabaKotorClosing(FROM, TO, { omzet: 0, potongan: 0, hpp: 0, waste: 0 })!
    expect(p.label).toBe('November 2026')
    expect(p.pendapatanLain).toBe(0)
    expect(penyesuaianLabaKotorClosing(FROM, '2026-11-29', { omzet: 0, potongan: 0, hpp: 0, waste: 0 })).toBeNull()
    expect(labaKotorInternalPerOutletClosing(FROM, TO)?.outlets[EMPANG].omzet).toBe(141_281_494)
  })
})

describe('closing OPEX internal November 2026', () => {
  const baris = (outletId: string | null, category: string, amount: number, scope: 'outlet' | 'pusat' = 'outlet'): ExpenseRow => ({
    id: `x-${outletId}-${category}`, outlet_id: outletId, outlet_name: null, category: category as ExpenseRow['category'], scope,
    amount, description: '', expense_date: '2026-11-15', period_month: FROM, source: 'monthly',
  })

  it('total OPEX outlet internal & HQ = laporan', () => {
    const outlet = Object.values(O.outlets).reduce((s, o) => s + o.totalExcel, 0)
    expect(outlet).toBeCloseTo(R.opexOutletInternal, 2)
    expect(O.pusat.totalExcel).toBe(132_687_196)
    // Lemburan HQ (850.000) ikut Pengeluaran Global.
    expect(O.pusat.target.pengeluaran_global).toBe(46_682_862 + 850_000)
  })

  it('baris penyesuaian menyamakan gaji Empang dengan laporan', () => {
    const live = [baris(EMPANG, 'gaji_crew_outlet', 10_816_469), baris(null, 'pdam', 1_290_300, 'pusat')]
    const h = terapkanClosingOpex(live, { from: FROM, to: TO, outletId: 'all' })
    expect(h.diterapkan).toBe(true)
    expect(h.catatan).toContain('November 2026')
    const gajiEmpang = h.rows.filter(r => r.outlet_id === EMPANG && r.category === 'gaji_crew_outlet').reduce((s, r) => s + r.amount, 0)
    expect(gajiEmpang).toBe(10_798_744)
    expect(h.rows.find(r => r.id === `closing-nov26-${EMPANG}-gaji_crew_outlet`)?.amount).toBe(10_798_744 - 10_816_469)
    const total = h.rows.reduce((s, r) => s + r.amount, 0)
    expect(total).toBeCloseTo(R.opexOutletInternal + R.opexHq, 0)
  })

  it('rentang sebagian November tidak ditimpa; September tetap berlaku; abaikanTanggalMulai hanya September', () => {
    expect(terapkanClosingOpex([], { from: FROM, to: '2026-11-15', outletId: 'all' }).diterapkan).toBe(false)
    expect(bulanClosingOpexTepat('2026-09-01', '2026-09-30')?.label).toBe('September 2026')
    expect(bulanClosingOpexTepat('2026-10-01', '2026-10-31')).toBeUndefined()
    expect(rentangClosingTepat(FROM, TO)).toBe(false)
    expect(rentangClosingTepat('2026-09-01', '2026-09-30')).toBe(true)
  })

  it('kartu Buku Kas November = target laporan', () => {
    const k = kartuClosingUntuk(EMPANG, FROM, TO).kartu!
    expect(k.total).toBeCloseTo(O.outlets[EMPANG].totalExcel, 2)
    expect(k.gajiRutin).toBe(10_798_744)
    expect(kartuClosingUntuk('PUSAT', FROM, TO).kartu!.total).toBe(132_687_196)
    expect(kartuClosingUntuk(EMPANG, FROM, '2026-11-10').catatan).toContain('1–30 November')
  })
})

describe('closing Laba Rugi Mitra November 2026', () => {
  it('14 outlet, total bagi hasil mitra = laporan (Z52)', () => {
    expect(Object.keys(M)).toHaveLength(14)
    expect(Object.values(M).reduce((s, o) => s + o.totals.mitraShare, 0)).toBeCloseTo(R.netProfitMitra, 2)
  })

  it('setiap outlet konsisten dan rincian OPEX = total', () => {
    for (const o of Object.values(M)) {
      const t = o.totals
      expect(t.grossRevenue - t.totalDeductions).toBeCloseTo(t.netRevenue, 2)
      expect(t.netRevenue - t.totalCogs - t.totalWaste - t.totalOpex - t.managementFeeAmount).toBeCloseTo(t.netProfit, 2)
      expect((o.opexLines ?? []).reduce((s, l) => s + l.amount, 0)).toBeCloseTo(t.totalOpex, 2)
    }
  })

  it('fee 0 untuk Tole, Sentul, Sawangan, Pekayon, Kalisari; Cibinong bagi hasil 50%; rugi Sawangan & Sentul ikut Excel (O52/P52 minus)', () => {
    for (const id of ['efc769ff-2d0e-4dfa-badc-5a6265f0a642', '43b7bbd1-1fd4-44b5-87ca-b07a271151af', SAWANGAN,
      '550e8400-e29b-41d4-a716-446655440018', '550e8400-e29b-41d4-a716-446655440019']) {
      expect(M[id].totals.managementFeeAmount).toBe(0)
    }
    expect(M[CIBINONG].totals.profitSharingPct).toBe(50)
    expect(M[SAWANGAN].totals.netProfit).toBeLessThan(0)
    // Excel revisi: O52/P52 = net profit apa adanya (keputusan user 10 Des 2026), bukan 0.
    expect(M[SAWANGAN].totals.mitraShare).toBeCloseTo(M[SAWANGAN].totals.netProfit, 2)
    expect(M['43b7bbd1-1fd4-44b5-87ca-b07a271151af'].totals.mitraShare).toBeLessThan(0)
  })

  it('terdaftar sebagai bulan closing penuh; fee tab Mitra = B76', () => {
    expect(getMitraClosingMonth(FROM, TO)?.terapkanPenuh).toBe(true)
    expect(feeManajemenClosingMitra(closingLabaRugiMitraUntuk(FROM, TO)!)).toBeCloseTo(20_941_199.16, 2)
  })
})
