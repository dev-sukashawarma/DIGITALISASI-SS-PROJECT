/* ── Rumus Laba Rugi (satu sumber) ───────────────────────────────────────────
 *
 * Fungsi murni: tanpa React, tanpa Supabase. Dipakai oleh layar Laba Rugi
 * (app/dashboard/owner/profit/ProfitView.tsx) DAN alat MCP `laba_rugi`
 * (lib/hermes) — jadi angka bot tak mungkin menyimpang dari layar.
 *
 * Isinya dipindahkan apa adanya dari ProfitView (Desember 2026): urutan dan
 * ekspresinya sengaja tidak diubah. Data mentahnya dimuat oleh pemanggil:
 *   - layar: hook React Query (useSalesDaily, useExpenses, useHpp, useWaste, …)
 *   - server: lib/labaRugi/muatServer.ts (service role)
 * Mengubah rumus Laba Rugi = mengubah berkas ini, bukan layarnya.
 */
import { SS_ONLINE_STATUS_TUTUP, outletTampilDiPeriode } from '@/lib/outletTutup'
import { computeCompanyProfit } from '@/lib/profit'
import { isTestOutlet } from '@/lib/outletFilters'
import { isLemburExpense } from '@/lib/expenseCategories'
import { applyHoOpexManagementFeeOffset, computeMitraManagementFees } from '@/lib/managementFee'
import { isInScope, mitraOutletIds, type ProfitScope } from '@/lib/outletOwnership'
import { calculateProratedExpenses, getJakartaCurrentMonthInfo } from '@/lib/opexProrata'
import { susunBarisGajiKantor, gabungGajiKantor } from '@/lib/gajiKantorPusat'
import { barisPayrollDariHr, gantiPayrollDenganHr } from '@/lib/opexDariHr'
import { terapkanClosingOpex, rentangClosingTepat } from '@/lib/closing/terapkanClosingOpex'
import {
  pendapatanMitraClosingUntuk,
  penyesuaianLabaKotorClosing,
  closingLabaRugiMitraUntuk,
  feeManajemenClosingMitra,
  penyesuaianLabaRugiMitraClosing,
  barisPenyesuaianOpexMitra,
  labaKotorInternalPerOutletClosing,
  penyesuaianLabaKotorOutletClosing,
} from '@/lib/closing/closingBulanan'
import type { ExpenseRow } from '@/lib/expenseRow'
import type { SalesSummaryRow } from '@/lib/types'
import type { HppRow } from '@/lib/hpp/fetchHpp'
import type { ProrataAuxiliaryData } from '@/lib/server/dataProrata'
import type { HRPayrollSummary } from '@/lib/server/ringkasanPayrollHr'

export interface OutletLabaRugi {
  id: string
  name: string
  type?: string | null
  is_active?: boolean | null
  [k: string]: unknown
}

export interface WasteLabaRugiRow {
  outlet_id: string
  nilai_waste: number
}

export interface FilterLabaRugi {
  from: string
  to: string
  outletId: string
}

/* ── Cakupan (Internal / Mitra / Global) ─────────────────────────────────── */

export function siapkanCakupanLabaRugi(p: {
  scope: ProfitScope
  filter: FilterLabaRugi
  rawOutlets: OutletLabaRugi[]
  mitraInvestments: Record<string, any>
}) {
  const { scope, filter, rawOutlets, mitraInvestments } = p
  const allOutlets: any[] = [
    { id: 'ss-online', name: 'SS ONLINE', type: 'online', ...SS_ONLINE_STATUS_TUTUP } as any,
    ...rawOutlets.filter(o => !isTestOutlet(o as any)),
  ]
  // Himpunan outlet kemitraan — dasar pemisahan Internal vs Mitra.
  const mitraIds = mitraOutletIds(allOutlets, mitraInvestments)
  // Closing September 2026: semua transaksi outlet mitra di bulan itu milik kolom
  // mitra (sheet FIXED), termasuk yang sebelum tanggal mulai kemitraan (Pamulang
  // 8 Sep, Sawangan DTC 26 Sep) — jadi batas tanggal mulai tidak dipakai.
  const abaikanTanggalMulai = rentangClosingTepat(filter.from, filter.to)
  const cutoffDates = new Map<string, string>()
  if (!abaikanTanggalMulai) {
    for (const [id, inv] of Object.entries(mitraInvestments)) {
      if ((inv as any)?.tanggal_mulai) cutoffDates.set(id, (inv as any).tanggal_mulai)
    }
  }
  const inScope = (outletId: string | null | undefined, dateStr?: string | null) => {
    const targetDate = dateStr ?? filter.to ?? filter.from
    return isInScope(scope, outletId, mitraIds, targetDate, cutoffDates)
  }
  // Daftar outlet (dropdown filter & seed tabel) ikut menyempit sesuai scope.
  const outlets = allOutlets.filter(o => inScope(o.id))
  return { allOutlets, mitraIds, cutoffDates, inScope, outlets }
}

/** Nama outlet pada baris penjualan — sama dengan useSalesDaily(filter, outlets). */
export function beriNamaOutletPenjualan(rows: SalesSummaryRow[], outlets: { id: string; name: string }[]): SalesSummaryRow[] {
  if (!outlets || outlets.length === 0) return rows
  const nameById = new Map(outlets.map((o) => [o.id, o.name]))
  return rows.map((r) => ({ ...r, outlet_name: nameById.get(r.outlet_id) ?? 'Outlet Tidak Dikenal' }))
}

/** Pendapatan lain-lain (Income Lainnya) hanya ikut di Laba Perusahaan semua outlet. */
export const perluPendapatanLain = (scope: ProfitScope, outletId: string) => outletId === 'all' && scope !== 'mitra'

/* ── Hitung ──────────────────────────────────────────────────────────────── */

export type BiayaXenditHarian = { outlet_id: string; tanggal: string; biaya: number }

export interface InputLabaRugi {
  scope: ProfitScope
  filter: FilterLabaRugi
  rawOutlets: OutletLabaRugi[]
  mitraInvestments: Record<string, any>
  /** Baris penjualan TANPA nama outlet (useSalesDaily tanpa daftar outlet). */
  salesRows: SalesSummaryRow[]
  /** susunBarisPengeluaran(ambilPengeluaranMentah(...)) untuk filter yang sama. */
  expenseRows: ExpenseRow[]
  hppRows: HppRow[]
  wasteRows: WasteLabaRugiRow[]
  auxData: ProrataAuxiliaryData | undefined
  hrPayroll: HRPayrollSummary | undefined
  /** Σ income_lainnya aktif; hanya dipakai bila perluPendapatanLain(scope, outletId). */
  pendapatanLain: number
  /**
   * Biaya Xendit pesanan website per outlet per tanggal order (WIB), dari
   * lib/labaRugi/biayaXendit.ts. Omzet website di penjualan masih bruto, jadi
   * biaya ini masuk potongan seperti fee food apps. Kosong/tak diisi = 0.
   */
  biayaXendit?: BiayaXenditHarian[]
  sortBy?: 'net' | 'margin' | 'omzet'
}

export function hitungLabaRugi(input: InputLabaRugi) {
  const { scope, filter, rawOutlets, mitraInvestments, auxData, hrPayroll } = input
  const effectiveFilter = { ...filter, source: 'all' as const }
  const sortBy = input.sortBy ?? 'net'

  const { allOutlets, mitraIds, inScope, outlets } = siapkanCakupanLabaRugi({ scope, filter, rawOutlets, mitraInvestments })
  const salesAll = beriNamaOutletPenjualan(input.salesRows, outlets)

  // Penyaringan scope dipasang SEKALI di sumber datanya, bukan di tiap
  // perhitungan — hero metrics, laporan P&L, leaderboard, dan ekspor CSV/PDF
  // semuanya membaca baris yang sudah disaring ini.
  const salesRows = salesAll.filter(r => inScope(r.outlet_id, (r as any).sales_date || (r as any).date || (r as any).order_date))
  const hppRows = input.hppRows.filter(r => inScope(r.outlet_id, (r as any).date || (r as any).order_date))
  const wasteRows = input.wasteRows.filter(r => inScope(r.outlet_id, (r as any).date || (r as any).created_at))
  const biayaXenditRows = (input.biayaXendit ?? []).filter(r => inScope(r.outlet_id, r.tanggal) && !isTestOutlet(r.outlet_id))
  // Biaya pusat (`scope === 'pusat'`) tak punya outlet_id: ia beban kantor
  // pusat, jadi ikut di tampilan gabungan & Internal, tapi tidak di Mitra.
  const rawExpenseRows = input.expenseRows.filter(r => (r.scope === 'pusat' ? scope !== 'mitra' : inScope(r.outlet_id, (r as any).expense_date || (r as any).date)))

  // ── Prorata beban tetap (dulu di hook useProratedOpex) ──
  const hasilProrata = calculateProratedExpenses({
    filter: effectiveFilter,
    rawExpenses: rawExpenseRows,
    payrollRecords: auxData?.payrollRecords || [],
    staffFinancials: auxData?.staffFinancials || [],
    lastMonthExpenses: auxData?.lastMonthExpenses || [],
    crewBonusRecords: auxData?.crewBonusRecords || [],
    outlets,
    managerAssignments: auxData?.managerAssignments || [],
    operationalOutletIds: auxData?.operationalOutletIds || [],
  })
  // Gaji staf kantor pusat (HR) = biaya pusat: ikut di Global & Internal, tidak di Mitra.
  // Biaya pusat hanya tampil saat semua outlet digabung, jadi gaji kantor ikut syarat yang sama.
  const includeOfficePayroll = scope !== 'mitra'
  const prorataRows = !includeOfficePayroll || (effectiveFilter.outletId && effectiveFilter.outletId !== 'all')
    ? hasilProrata.rows
    : gabungGajiKantor(hasilProrata.rows, susunBarisGajiKantor({
        from: effectiveFilter.from,
        to: effectiveFilter.to,
        officePayrollRecords: auxData?.officePayrollRecords || [],
        officeStaffMonthlyTotal: auxData?.officeStaffMonthlyTotal || 0,
        currentMonthFirstDay: getJakartaCurrentMonthInfo().firstDay,
      }))
  const isProrated = hasilProrata.isProrated
  const prorataMonthInfo = hasilProrata.monthInfo

  // Mesin prorata membuat baris gaji/bonus/internet untuk SEMUA outlet yang
  // punya slip HR — bukan hanya outlet yang lolos saringan scope di atas.
  // Tanpa saringan kedua di bawah, Laba Rugi Mitra ikut memikul gaji outlet
  // internal (dan sebaliknya).
  //
  // Gaji & bonus outlet: sumber kebenaran OPEX adalah Buku Kas, yang menghitungnya
  // dari ringkasan payroll HR. Baris gaji/bonus buatan mesin prorata diganti
  // dengan baris HR itu (lihat lib/opexDariHr.ts); kalau HR belum punya slip
  // untuk rentang ini, angka mesin tetap dipakai — sama seperti kartu Buku Kas.
  // Closing OPEX September & November 2026 (lib/closing): untuk rentang tepat sebulan,
  // baris "Penyesuaian closing" menyamakan OPEX internal & HQ dengan sheet FIXED.
  let barisHr = barisPayrollDariHr({ hr: hrPayroll as any, from: effectiveFilter.from, to: effectiveFilter.to })
  if (barisHr && effectiveFilter.outletId !== 'all') {
    barisHr = barisHr.filter(r => r.outlet_id === effectiveFilter.outletId)
  }
  const hasilClosingOpex = terapkanClosingOpex(gantiPayrollDenganHr(prorataRows, barisHr), {
    from: effectiveFilter.from,
    to: effectiveFilter.to,
    outletId: effectiveFilter.outletId,
  })
  // Closing Laba Rugi Mitra (Oktober & November 2026, semua outlet): angka per outlet mitra
  // mengikuti laporan closing. OPEX disamakan lewat baris penyesuaian per outlet.
  const closingMitra = scope === 'mitra'
    ? closingLabaRugiMitraUntuk(effectiveFilter.from, effectiveFilter.to, filter.outletId)
    : null
  // Closing per outlet internal (Oktober & November 2026): tabel per outlet & filter satu outlet.
  const closingInternalPerOutlet = scope === 'internal'
    ? labaKotorInternalPerOutletClosing(effectiveFilter.from, effectiveFilter.to)
    : null
  const expenseRowsTersaring = hasilClosingOpex.rows
    .filter(r => (r.scope === 'pusat' ? scope !== 'mitra' : inScope(r.outlet_id, (r as any).expense_date || (r as any).date)))
  const expenseRows: ExpenseRow[] = closingMitra
    ? [...expenseRowsTersaring, ...barisPenyesuaianOpexMitra(closingMitra, expenseRowsTersaring, mitraIds)]
    : expenseRowsTersaring

  // Baris gaji/bonus berasal dari ringkasan HR (id 'hr-…')? Bonus dari HR adalah
  // angka nyata rentang itu (bukan prorata), dan bonus AM & RM digabung satu baris.
  const payrollDariHr = expenseRows.some(r => String(r.id).startsWith('hr-bonus') || String(r.id).startsWith('hr-gaji-') && r.scope === 'outlet')

  const isAllOutlets = filter.outletId === 'all'
  const includeCentral = isAllOutlets && scope !== 'mitra'
  const pengeluaranPusatRaw = expenseRows.filter(r => r.scope === 'pusat').reduce((sum, r) => sum + r.amount, 0)

  // Perhitungan Management Fee Kemitraan terpusat (< Nov 2026 di pendapatan pusat, >= Nov 2026 memotong OPEX Head Office)
  const managementFeeData = computeMitraManagementFees({
    salesRows: salesAll,
    outlets: allOutlets,
    investments: mitraInvestments,
    periodFrom: effectiveFilter.from,
    periodTo: effectiveFilter.to,
  })

  // Omzet penjualan outlet (sebelum ditambahkan management fee)
  const actualGrossSalesLive = salesRows.filter(r => !isTestOutlet(r.outlet_id)).reduce((sum, r) => sum + (Number(r.omzet) || 0) + (Number(r.total_deductions) || 0), 0)

  // Closing bulanan (Laba Rugi Internal, semua outlet): pendapatan pusat dari mitra =
  // baris NET PROFIT SS + NET PROFIT HPP laporan resmi, bukan hitungan live.
  const pendapatanMitraClosing = scope === 'internal' && isAllOutlets
    ? pendapatanMitraClosingUntuk(effectiveFilter.from, effectiveFilter.to)
    : null

  const hoFeeOffset = applyHoOpexManagementFeeOffset(
    includeCentral ? pengeluaranPusatRaw : 0,
    includeCentral && !pendapatanMitraClosing ? managementFeeData.totalFeeForHoOpex : 0,
  )
  const pengeluaranPusat = includeCentral ? hoFeeOffset.netHoOpex : pengeluaranPusatRaw

  // Penerimaan Management Fee oleh Head Office (scope all & internal):
  // Sebelum Nov 2026 dicatat di pendapatan pusat; mulai Nov 2026 dialokasikan memotong OPEX Head Office (hanya surplus di atas OPEX HO yang tetap di sini).
  const managementFeeReceived = pendapatanMitraClosing
    ? pendapatanMitraClosing.feeManajemen
    : (scope === 'all' || scope === 'internal')
    ? (isAllOutlets
        ? managementFeeData.totalFeeLegacyRevenue + hoFeeOffset.surplusToRevenue
        : (mitraIds.has(filter.outletId) ? (managementFeeData.perOutletFee.get(filter.outletId)?.fee ?? 0) : 0))
    : 0

  // Pembayaran Management Fee ke Pusat oleh Kemitraan. Sisi BEBAN fee — wajib
  // ikut di scope 'all': di sana kedua kantongnya (pusat penerima, mitra
  // pembayar) sama-sama ada di dalam layar, jadi kalau hanya pendapatannya yang
  // dibukukan, laba gabungan kelebihan sebesar fee.
  const managementFeeExpense = closingMitra
    ? feeManajemenClosingMitra(closingMitra)
    : (scope === 'mitra' || scope === 'all')
    ? (isAllOutlets ? managementFeeData.totalMitraFee : (managementFeeData.perOutletFee.get(filter.outletId)?.fee ?? 0))
    : 0

  // Total HPP outlet kemitraan dalam cakupan filter, dipisah tiga angka:
  // `hpp` = yang ditagihkan ke mitra (base + markup), `base` = modal bahan pusat,
  // `markup` = selisih keduanya. Ketiganya dijumlah dari nilai per item supaya eksak.
  const mitraHppTotals = input.hppRows
    .filter(r => (isAllOutlets ? mitraIds.has(r.outlet_id) : (r.outlet_id === filter.outletId && mitraIds.has(r.outlet_id))) && !isTestOutlet(r.outlet_id))
    .reduce(
      (acc, r) => ({
        hpp: acc.hpp + (Number(r.hpp) || 0),
        base: acc.base + (Number((r as any).baseHpp) || 0),
        markup: acc.markup + (Number((r as any).markup) || 0),
      }),
      { hpp: 0, base: 0, markup: 0 },
    )
  const totalMitraHpp = mitraHppTotals.hpp
  const totalMitraBaseHpp = mitraHppTotals.base

  // Pendapatan Margin Pasokan Bahan Baku Mitra = selisih yang ditagihkan ke mitra
  // dan modal bahan pusat. `internal`: pendapatan baru (HPP & omzet mitra tak ikut).
  // `all`: HPP mitra ikut sebagai biaya ber-markup, margin ini mengembalikannya ke modal.
  const mitraHppMarginReceived = pendapatanMitraClosing
    ? pendapatanMitraClosing.marginHpp
    : (scope === 'all' || scope === 'internal')
    ? mitraHppTotals.markup
    : 0

  // Omzet Kotor = uang dari PELANGGAN saja. Fee manajemen dan margin pasokan
  // bahan ada di blok antar-kantong di bawah "Penjualan Bersih".
  const totalPotongan = salesRows.filter(r => !isTestOutlet(r.outlet_id)).reduce((sum, r) => sum + (Number(r.total_deductions) || 0), 0)
  const totalPlatformFee = salesRows.filter(r => !isTestOutlet(r.outlet_id)).reduce((sum, r) => sum + (Number((r as any).platform_fee) || 0), 0)
  // Biaya Xendit pesanan website (QRIS/VA): omzet website di penjualan masih bruto.
  const totalBiayaXendit = biayaXenditRows.reduce((sum, r) => sum + (Number(r.biaya) || 0), 0)
  const totalDeductionsLive = totalPotongan + totalPlatformFee + totalBiayaXendit

  const pengeluaranLembur = expenseRows
    .filter(r =>
      r.scope === 'outlet' &&
      !isTestOutlet(r.outlet_id) &&
      !isTestOutlet(r.outlet_name) &&
      isLemburExpense(r.category, r.description)
    )
    .reduce((sum, r) => sum + r.amount, 0)

  const pengeluaranOutletPettyCashMurni = expenseRows
    .filter(r =>
      r.scope === 'outlet' &&
      r.source === 'petty_cash' &&
      !isTestOutlet(r.outlet_id) &&
      !isTestOutlet(r.outlet_name) &&
      !isLemburExpense(r.category, r.description)
    )
    .reduce((sum, r) => sum + r.amount, 0)

  const pengeluaranOutletBulanan = expenseRows
    .filter(r =>
      r.scope === 'outlet' &&
      r.source === 'monthly' &&
      !isTestOutlet(r.outlet_id) &&
      !isTestOutlet(r.outlet_name) &&
      !isLemburExpense(r.category, r.description)
    )
    .reduce((sum, r) => sum + r.amount, 0)
  const totalJointExpense = expenseRows
    .filter(r =>
      r.scope === 'outlet' &&
      !isTestOutlet(r.outlet_id) &&
      !isTestOutlet(r.outlet_name) &&
      !isLemburExpense((r as any).category, (r as any).description) &&
      ((r as any).category === 'joint_expense' || (r as any).category === 'joint_expanse')
    )
    .reduce((sum, r) => sum + r.amount, 0)
  const pengeluaranOutletBulananMurni = Math.max(0, pengeluaranOutletBulanan - totalJointExpense)
  const pengeluaranOutlet = pengeluaranOutletBulanan + pengeluaranLembur + pengeluaranOutletPettyCashMurni
  // Income Lainnya (Kas Office) = pendapatan pusat: hanya di Laba Perusahaan semua outlet, bukan laba outlet/mitra.
  const tampilPendapatanLain = perluPendapatanLain(scope, filter.outletId)

  const totalHppLive = hppRows.filter(r => !isTestOutlet(r.outlet_id)).reduce((sum, r) => sum + r.hpp, 0)
  const totalWasteLive = wasteRows.filter(r => !isTestOutlet(r.outlet_id)).reduce((sum, r) => sum + r.nilai_waste, 0)

  // Closing bulanan (September, Oktober & November 2026, Laba Rugi Internal, semua outlet): omzet,
  // potongan, HPP, dan waste mengikuti laporan resmi, termasuk komisi TikTok GO yang di
  // laporan terpotong dua kali. Penyesuaiannya tampil sebagai baris sendiri di rincian.
  const liveLabaKotor = { omzet: actualGrossSalesLive, potongan: totalDeductionsLive, hpp: totalHppLive, waste: totalWasteLive }
  const penyesuaianLabaKotor = scope === 'internal' && isAllOutlets
    ? penyesuaianLabaKotorClosing(effectiveFilter.from, effectiveFilter.to, liveLabaKotor)
    : scope === 'internal' && !mitraIds.has(filter.outletId)
    ? penyesuaianLabaKotorOutletClosing(effectiveFilter.from, effectiveFilter.to, filter.outletId, liveLabaKotor)
    : closingMitra
    ? penyesuaianLabaRugiMitraClosing(closingMitra, liveLabaKotor)
    : null
  // Laporan closing Oktober & November 2026 tidak memuat pendapatan lain-lain.
  const pendapatanLain = !tampilPendapatanLain
    ? 0
    : (penyesuaianLabaKotor?.pendapatanLain ?? input.pendapatanLain)
  const actualGrossSales = actualGrossSalesLive + (penyesuaianLabaKotor?.omzet ?? 0)
  const actualGrossRevenue = actualGrossSales
  const totalDeductions = totalDeductionsLive + (penyesuaianLabaKotor ? penyesuaianLabaKotor.potongan + penyesuaianLabaKotor.komisiTiktokKedua : 0)
  const totalHpp = totalHppLive + (penyesuaianLabaKotor?.hpp ?? 0)
  const totalWaste = totalWasteLive + (penyesuaianLabaKotor?.waste ?? 0)

  // Pendapatan bersih: Gross - Potongan (sudah termasuk Management Fee Mitra pada scope internal)
  const netRevenue = actualGrossRevenue - totalDeductions + managementFeeReceived + mitraHppMarginReceived - managementFeeExpense
  const labaKotor = netRevenue - totalHpp
  const marginKotor = actualGrossRevenue > 0 ? (labaKotor / actualGrossRevenue) * 100 : 0

  // Apakah ada transaksi antar-kantong (pusat <-> mitra) di scope ini, dan
  // apakah KEDUA sisinya berada di layar yang sama.
  const adaAntarKantong = managementFeeReceived > 0 || mitraHppMarginReceived > 0 || managementFeeExpense > 0
  const duaSisiDiLayarSama = managementFeeReceived > 0 && managementFeeExpense > 0

  // Outlets breakdown (dihitung lebih dulu agar potongan bagi hasil 50% outlet BEP
  // di tabel dan di kartu Laba Bersih atas selalu sinkron 100%).
  const outletBreakdown = (() => {
    const map = new Map<string, { name: string; omzet: number; deductions: number; expense: number; hpp: number; waste: number }>()

    // Baris nol hanya untuk outlet yang masih tampil di periode ini; outlet tutup
    // yang masih punya angka tetap muncul lewat data di bawah (lib/outletTutup.ts).
    outlets.filter(o => !isTestOutlet(o) && outletTampilDiPeriode(o, filter.from)).forEach(o => {
      map.set(o.id, { name: o.name, omzet: 0, deductions: 0, expense: 0, hpp: 0, waste: 0 })
    })

    salesRows.filter(s => !isTestOutlet(s.outlet_id)).forEach(s => {
      const cur = map.get(s.outlet_id) ?? { name: s.outlet_name || (s.outlet_id === 'ss-online' ? 'SS ONLINE' : 'Outlet Tidak Dikenal'), omzet: 0, deductions: 0, expense: 0, hpp: 0, waste: 0 }
      const deductions = (Number(s.total_deductions) || 0) + (Number((s as any).platform_fee) || 0)
      const gross = (Number(s.omzet) || 0) + (Number(s.total_deductions) || 0)
      cur.omzet += gross
      cur.deductions += deductions
      map.set(s.outlet_id, cur)
    })

    biayaXenditRows.forEach(b => {
      const cur = map.get(b.outlet_id) ?? { name: 'Outlet Tidak Dikenal', omzet: 0, deductions: 0, expense: 0, hpp: 0, waste: 0 }
      cur.deductions += Number(b.biaya) || 0
      map.set(b.outlet_id, cur)
    })

    expenseRows.filter(e => !isTestOutlet(e.outlet_id) && !isTestOutlet(e.outlet_name)).forEach(e => {
      if (e.scope !== 'outlet' || !e.outlet_id) return
      const cur = map.get(e.outlet_id) ?? { name: e.outlet_name ?? 'Outlet Tidak Dikenal', omzet: 0, deductions: 0, expense: 0, hpp: 0, waste: 0 }
      cur.expense += e.amount
      map.set(e.outlet_id, cur)
    })

    hppRows.filter(h => !isTestOutlet(h.outlet_id)).forEach(h => {
      const cur = map.get(h.outlet_id) ?? { name: 'Outlet Tidak Dikenal', omzet: 0, deductions: 0, expense: 0, hpp: 0, waste: 0 }
      cur.hpp += h.hpp
      if ((h as any).channels) {
        const ch = (h as any).channels
        const curChannels = (cur as any).cogsChannels ?? { outlet: 0, food_apps: 0, tiktok_go: 0, website: 0 }
        curChannels.outlet += ch.outlet || 0
        curChannels.food_apps += ch.food_apps || 0
        curChannels.tiktok_go += ch.tiktok_go || 0
        curChannels.website += ch.website || 0
        ;(cur as any).cogsChannels = curChannels
      }
      map.set(h.outlet_id, cur)
    })

    wasteRows.filter(w => !isTestOutlet(w.outlet_id)).forEach(w => {
      const cur = map.get(w.outlet_id) ?? { name: 'Outlet Tidak Dikenal', omzet: 0, deductions: 0, expense: 0, hpp: 0, waste: 0 }
      cur.waste += w.nilai_waste
      map.set(w.outlet_id, cur)
    })

    // Closing Laba Rugi Mitra: omzet, potongan, HPP, waste, fee, dan persen bagi hasil
    // per outlet mengikuti laporan closing (OPEX sudah disamakan lewat baris penyesuaian).
    if (closingMitra) {
      for (const [id, val] of map) {
        const c = closingMitra.data[id]
        val.omzet = c?.totals.grossRevenue ?? 0
        val.deductions = c?.totals.totalDeductions ?? 0
        val.hpp = c?.totals.totalCogs ?? 0
        val.waste = c?.totals.totalWaste ?? 0
        ;(val as any).cogsChannels = c
          ? { outlet: c.pos.cogs, food_apps: c.foodApps.cogs, tiktok_go: c.tiktok.cogs, website: 0 }
          : undefined
      }
      for (const [id, c] of Object.entries(closingMitra.data)) {
        if (!map.has(id)) {
          map.set(id, {
            name: c.name, omzet: c.totals.grossRevenue, deductions: c.totals.totalDeductions,
            expense: 0, hpp: c.totals.totalCogs, waste: c.totals.totalWaste,
          })
        }
      }
    } else if (closingInternalPerOutlet) {
      // Closing per outlet internal: omzet, potongan (termasuk komisi TikTok GO kedua),
      // HPP, dan waste mengikuti laporan; OPEX internal sudah sama dengan data asli.
      for (const [id, val] of map) {
        if (mitraIds.has(id)) continue
        const c = closingInternalPerOutlet.outlets[id]
        val.omzet = c?.omzet ?? 0
        val.deductions = c ? c.potongan + c.komisiTiktokKedua : 0
        val.hpp = c?.hpp ?? 0
        val.waste = c?.waste ?? 0
        if (!c) (val as any).cogsChannels = undefined
      }
    }

    return [...map.entries()]
      .map(([id, val]) => {
        const grossRev = val.omzet
        const netRev = val.omzet - val.deductions
        const labaKotorOutlet = grossRev - val.hpp - val.deductions
        const feeInfo = managementFeeData.perOutletFee.get(id)
        const closingOutlet = closingMitra?.data[id]
        const isOutletMitraScope = scope === 'internal'
          ? false
          : (scope === 'mitra' ? true : mitraIds.has(id))
        const mgmtFee = closingMitra
          ? (closingOutlet?.totals.managementFeeAmount ?? 0)
          : isOutletMitraScope ? (feeInfo?.fee ?? 0) : 0
        const mgmtFeePct = closingMitra
          ? (closingOutlet?.totals.managementFeePct ?? 0)
          : isOutletMitraScope ? (feeInfo?.pct ?? 0) : 0
        const closingPct = closingOutlet?.totals.profitSharingPct
        const isBep = closingMitra ? (closingPct ?? 100) < 100 : Boolean(feeInfo?.isBep)
        const profitSharingPct = closingMitra ? (closingPct ?? 100) : (feeInfo?.profitSharingPct ?? (isBep ? 50 : 100))
        const netBeforeShare = labaKotorOutlet - val.expense - val.waste - mgmtFee
        // Jika outlet kemitraan sudah BEP (50:50), laba bersih untuk mitra dibagi 2 (50%).
        const applyBepShare = isOutletMitraScope && isBep && profitSharingPct < 100 && netBeforeShare > 0
        const mitraNetShare = applyBepShare ? Math.round((netBeforeShare * profitSharingPct) / 100) : netBeforeShare
        const bepShareDeduction = applyBepShare ? (netBeforeShare - mitraNetShare) : 0
        const net = mitraNetShare
        const margin = grossRev > 0 ? (net / grossRev) * 100 : 0
        const totalCost = val.deductions + val.hpp + val.waste + val.expense + mgmtFee + bepShareDeduction
        return {
          id,
          name: val.name,
          omzet: grossRev,
          deductions: val.deductions,
          netRev,
          expense: val.expense,
          hpp: val.hpp,
          cogsChannels: (val as any).cogsChannels as { outlet: number; food_apps: number; tiktok_go: number; website: number } | undefined,
          waste: val.waste,
          mgmtFee,
          mgmtFeePct,
          isBep,
          profitSharingPct,
          netBeforeShare,
          bepShareDeduction,
          isMitra: isOutletMitraScope,
          labaKotor: labaKotorOutlet,
          net,
          margin,
          totalCost,
        }
      })
      .filter(item => item.omzet > 0 || item.expense > 0 || item.hpp > 0 || item.waste > 0)
      .sort((a, b) => {
        if (sortBy === 'margin') return b.margin - a.margin
        if (sortBy === 'omzet') return b.netRev - a.netRev
        return b.net - a.net
      })
  })()

  // Informasi pembagian hasil (50:50) ketika memfilter satu outlet kemitraan yang sudah BEP
  const selectedMitraFeeInfo = !isAllOutlets && (scope === 'mitra' || mitraIds.has(filter.outletId))
    ? managementFeeData.perOutletFee.get(filter.outletId)
    : undefined
  // Closing Laba Rugi Mitra satu outlet: persen bagi hasil mengikuti laporan closing.
  const closingPctTerpilih = closingMitra && !isAllOutlets
    ? (closingMitra.data[filter.outletId]?.totals.profitSharingPct ?? 100)
    : null
  const isSelectedOutletBep = closingPctTerpilih !== null ? closingPctTerpilih < 100 : Boolean(selectedMitraFeeInfo?.isBep)
  const selectedMitraSharePct = closingPctTerpilih ?? selectedMitraFeeInfo?.profitSharingPct ?? (isSelectedOutletBep ? 50 : 100)
  const selectedPusatSharePct = Math.max(0, 100 - selectedMitraSharePct)

  // managementFeeExpense sudah dipotong di netRevenue (blok antar-kantong).
  const labaBersihSebelumBagiHasil = labaKotor - pengeluaranOutlet - totalWaste
  const totalBepShareDeduction = outletBreakdown.reduce((sum, r) => sum + (r.bepShareDeduction || 0), 0)
  const bepProfitShareExpense = scope === 'mitra'
    ? (isAllOutlets
        ? totalBepShareDeduction
        : (isSelectedOutletBep && labaBersihSebelumBagiHasil > 0
            ? labaBersihSebelumBagiHasil - Math.round((labaBersihSebelumBagiHasil * selectedMitraSharePct) / 100)
            : 0))
    : (!isAllOutlets && isSelectedOutletBep && labaBersihSebelumBagiHasil > 0
        ? labaBersihSebelumBagiHasil - Math.round((labaBersihSebelumBagiHasil * selectedMitraSharePct) / 100)
        : 0)

  const labaBersih = labaBersihSebelumBagiHasil - bepProfitShareExpense

  const labaPerusahaan = computeCompanyProfit(labaBersih, pengeluaranPusat, pendapatanLain).labaPerusahaan
  const displayLaba = isAllOutlets ? labaPerusahaan : labaBersih
  const costBase = actualGrossRevenue > 0 ? actualGrossRevenue : (netRevenue > 0 ? netRevenue : 0)
  const displayMargin = costBase > 0 ? (displayLaba / costBase) * 100 : 0

  const jatahBagiHasilMitra = labaBersihSebelumBagiHasil > 0 ? Math.round((labaBersihSebelumBagiHasil * selectedMitraSharePct) / 100) : 0
  const jatahBagiHasilPusat = labaBersihSebelumBagiHasil > 0 ? Math.round(labaBersihSebelumBagiHasil) - jatahBagiHasilMitra : 0

  return {
    // cakupan & baris yang sudah disaring
    allOutlets, mitraIds, inScope, outlets,
    salesAll, salesRows, hppRows, wasteRows, rawExpenseRows, biayaXenditRows,
    prorataRows, isProrated, prorataMonthInfo,
    hasilClosingOpex, closingMitra, closingInternalPerOutlet, expenseRows, payrollDariHr,
    // ringkasan
    isAllOutlets, includeCentral, pengeluaranPusatRaw, managementFeeData, actualGrossSalesLive,
    pendapatanMitraClosing, hoFeeOffset, pengeluaranPusat, managementFeeReceived, managementFeeExpense,
    mitraHppTotals, totalMitraHpp, totalMitraBaseHpp, mitraHppMarginReceived,
    totalPotongan, totalPlatformFee, totalBiayaXendit, totalDeductionsLive,
    pengeluaranLembur, pengeluaranOutletPettyCashMurni, pengeluaranOutletBulanan, totalJointExpense,
    pengeluaranOutletBulananMurni, pengeluaranOutlet, tampilPendapatanLain,
    totalHppLive, totalWasteLive, liveLabaKotor, penyesuaianLabaKotor, pendapatanLain,
    actualGrossSales, actualGrossRevenue, totalDeductions, totalHpp, totalWaste,
    netRevenue, labaKotor, marginKotor, adaAntarKantong, duaSisiDiLayarSama,
    outletBreakdown,
    selectedMitraFeeInfo, closingPctTerpilih, isSelectedOutletBep, selectedMitraSharePct, selectedPusatSharePct,
    labaBersihSebelumBagiHasil, totalBepShareDeduction, bepProfitShareExpense, labaBersih,
    labaPerusahaan, displayLaba, costBase, displayMargin, jatahBagiHasilMitra, jatahBagiHasilPusat,
  }
}

export type HasilLabaRugi = ReturnType<typeof hitungLabaRugi>
