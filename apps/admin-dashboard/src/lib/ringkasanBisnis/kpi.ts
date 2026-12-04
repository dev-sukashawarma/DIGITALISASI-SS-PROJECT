// Rumus kartu KPI Ringkasan Bisnis (Owner Dashboard). Dipindah APA ADANYA dari
// components/KpiCards.tsx supaya alat MCP Hermes `ringkasan_bisnis` menghitung angka
// yang sama persis dengan kartu di layar. Murni (tanpa React/Supabase).
import type { SalesSummaryRow } from '@/lib/types'
import { aov, deltaPct } from '@/lib/format'
import { computeOwnerNetProfit } from '@/lib/ownerDashboardAlign'

type BarisKpi = SalesSummaryRow & { platform_fee?: number | null; total_qty?: number | null }

export interface InputKpiRingkasan {
  rows: BarisKpi[]
  prevRows?: BarisKpi[]
  menuRows?: { qty?: number | null }[]
  prevMenuRows?: { qty?: number | null }[]
  curCogs?: number
  prevCogs?: number
  curOpex?: number
  prevOpex?: number
  curCogsOpex?: number
  prevCogsOpex?: number
  curWaste?: number
  prevWaste?: number
  curMarginMitra?: number
  prevMarginMitra?: number
  curPendapatanLain?: number
  prevPendapatanLain?: number
  curMgmtFee?: number
  prevMgmtFee?: number
  pembandingLabaSepadan?: boolean
  cogsBreakdown?: { cogs: number; opex: number }
}

export function hitungKpiRingkasan({
  rows,
  prevRows = [],
  menuRows = [],
  prevMenuRows = [],
  curCogs: propCurCogs,
  prevCogs: propPrevCogs,
  curOpex: propCurOpex,
  prevOpex: propPrevOpex,
  curCogsOpex = 0,
  prevCogsOpex = 0,
  curWaste = 0,
  prevWaste = 0,
  curMarginMitra = 0,
  prevMarginMitra = 0,
  curPendapatanLain = 0,
  prevPendapatanLain = 0,
  curMgmtFee = 0,
  prevMgmtFee = 0,
  pembandingLabaSepadan = true,
  cogsBreakdown,
}: InputKpiRingkasan) {
  // Extract COGS & OPEX with fallback
  const curCogs = propCurCogs ?? cogsBreakdown?.cogs ?? 0
  const curOpex = propCurOpex ?? cogsBreakdown?.opex ?? 0
  const prevCogs = propPrevCogs ?? 0
  const prevOpex = propPrevOpex ?? 0

  // 1:1 dengan Tab Laba Rugi (ProfitView.tsx): Kartu 2 = Beban Pokok (HPP + Waste)
  const curBebanPokok = curCogs + curWaste
  const prevBebanPokok = prevCogs + prevWaste

  const hasExplicitCurSplit =
    propCurCogs !== undefined || propCurOpex !== undefined || cogsBreakdown !== undefined
  const hasExplicitPrevSplit =
    propPrevCogs !== undefined || propPrevOpex !== undefined

  const totalCurCogsOpex = hasExplicitCurSplit
    ? curCogs + curOpex
    : (curCogsOpex || (curCogs + curOpex))
  const totalPrevCogsOpex = hasExplicitPrevSplit
    ? prevCogs + prevOpex
    : (prevCogsOpex || (prevCogs + prevOpex))

  // Current values — 1:1 dengan Tab Laba Rugi (sudah direkonsiliasi platform_settlements):
  // - grossRevenue = r.omzet + r.total_deductions
  // - totalAdminFee = r.total_deductions (promo/diskon) + r.platform_fee (komisi Grab/TikTok Go)
  // - netMasuk = grossRevenue - totalAdminFee
  const rawNetRevenue = rows.reduce((s, r) => s + (Number(r.omzet) || 0), 0)
  const totalDeductions = rows.reduce((s, r) => s + (Number(r.total_deductions) || 0), 0)
  const totalPlatformFee = rows.reduce((s, r) => s + (Number(r.platform_fee) || 0), 0)
  const totalAdminFee = totalDeductions + totalPlatformFee
  const grossRevenue = rawNetRevenue + totalDeductions
  const netMasuk = grossRevenue - totalAdminFee
  const completed = rows.reduce((s, r) => s + (Number(r.jumlah_order_completed) || 0), 0)
  const currentAov = aov(grossRevenue, completed)

  const kpiTotalPcs = rows.reduce((s, r) => s + (Number(r.total_qty) || 0), 0)
  const hasTotalQtyField = rows.some((r) => r.total_qty !== undefined && r.total_qty !== null)
  const menuTotalPcs = (menuRows || []).reduce((s, r) => s + (Number(r.qty) || 0), 0)
  const totalPcs = hasTotalQtyField ? kpiTotalPcs : menuTotalPcs

  // Previous values
  const prevRawNetRevenue = prevRows.reduce((s, r) => s + (Number(r.omzet) || 0), 0)
  const prevTotalDeductions = prevRows.reduce((s, r) => s + (Number(r.total_deductions) || 0), 0)
  const prevTotalPlatformFee = prevRows.reduce((s, r) => s + (Number(r.platform_fee) || 0), 0)
  const prevTotalAdminFee = prevTotalDeductions + prevTotalPlatformFee
  const prevGrossRevenue = prevRawNetRevenue + prevTotalDeductions
  const prevNetMasuk = prevGrossRevenue - prevTotalAdminFee
  const prevCompleted = prevRows.reduce((s, r) => s + (Number(r.jumlah_order_completed) || 0), 0)
  const prevAov = aov(prevGrossRevenue, prevCompleted)

  const prevKpiTotalPcs = prevRows.reduce((s, r) => s + (Number(r.total_qty) || 0), 0)
  const prevHasTotalQtyField = prevRows.some((r) => r.total_qty !== undefined && r.total_qty !== null)
  const prevMenuTotalPcs = (prevMenuRows || []).reduce((s, r) => s + (Number(r.qty) || 0), 0)
  const prevTotalPcs = prevHasTotalQtyField ? prevKpiTotalPcs : prevMenuTotalPcs

  // Laba Bersih (Net) 1:1 dengan Tab Laba Rugi:
  // Net Masuk - (HPP + Waste + OPEX) + Margin Bahan Mitra (global) + Pendapatan Lain-lain (global) - Management Fee Pusat (single Mitra)
  const netProfit = computeOwnerNetProfit({
    netMasuk,
    totalCogsOpex: totalCurCogsOpex,
    waste: curWaste,
    marginMitra: curMarginMitra,
    pendapatanLain: curPendapatanLain,
    mgmtFee: curMgmtFee,
  })
  const prevNetProfit = computeOwnerNetProfit({
    netMasuk: prevNetMasuk,
    totalCogsOpex: totalPrevCogsOpex,
    waste: prevWaste,
    marginMitra: prevMarginMitra,
    pendapatanLain: prevPendapatanLain,
    mgmtFee: prevMgmtFee,
  })

  const dGross = deltaPct(grossRevenue, prevGrossRevenue)
  const dCogs = prevBebanPokok > 0 ? deltaPct(curBebanPokok, prevBebanPokok) : null
  const dOpex = pembandingLabaSepadan && prevOpex > 0 ? deltaPct(curOpex, prevOpex) : null
  const dPcs = prevTotalPcs > 0 ? deltaPct(totalPcs, prevTotalPcs) : (totalPcs > 0 && prevTotalPcs === 0 ? 100 : null)
  const dCompleted = deltaPct(completed, prevCompleted)
  const dAov = deltaPct(currentAov, prevAov)
  const dNet = pembandingLabaSepadan && prevNetProfit !== 0 ? deltaPct(netProfit, prevNetProfit) : null

  return {
    curCogs,
    curOpex,
    curBebanPokok,
    totalAdminFee,
    grossRevenue,
    netMasuk,
    completed,
    currentAov,
    totalPcs,
    netProfit,
    prevNetProfit,
    dGross,
    dCogs,
    dOpex,
    dPcs,
    dCompleted,
    dAov,
    dNet,
  }
}
