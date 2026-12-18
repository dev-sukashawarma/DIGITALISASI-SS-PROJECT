/**
 * Dua termin pencairan slip gaji (keputusan owner 18 Des 2026):
 *   - GAJI  tgl 1 : komponen gaji − potongan
 *   - BONUS tgl 3 : bonus penjualan + reward absensi + lembur (kolom `bonus`)
 * Potongan dipotong dari gaji dulu; kekurangannya memotong bonus.
 *
 * Cermin persis rumus DB (`cairkan_payroll`, migration 20261218120000). Salinan identik:
 * apps/finance/src/lib/payroll/terminPayroll.ts — ubah keduanya.
 */
export type TerminPayroll = 'gaji' | 'bonus'
export type StatusTermin = 'unpaid' | 'pending' | 'paid'

export const TANGGAL_CAIR: Record<TerminPayroll, number> = { gaji: 1, bonus: 3 }

export interface SlipTermin {
  total_salary: number | string | null
  bonus?: number | string | null
  /** Dibekukan DB saat gaji final; null = slip masih draft. */
  gaji_neto?: number | string | null
}

function angka(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** gaji_neto slip; untuk slip draft diturunkan dari total − bonus (perkiraan). */
export function gajiNeto(slip: SlipTermin): number {
  if (slip.gaji_neto !== null && slip.gaji_neto !== undefined) return angka(slip.gaji_neto)
  return angka(slip.total_salary) - angka(slip.bonus)
}

export function nominalTermin(slip: SlipTermin): { gaji: number; bonus: number } {
  const neto = gajiNeto(slip)
  const gaji = Math.max(0, neto)
  const bonus = Math.max(0, neto + angka(slip.bonus)) - gaji
  return { gaji, bonus }
}

export const LABEL_TERMIN: Record<TerminPayroll, string> = {
  gaji: `Gaji (tgl ${TANGGAL_CAIR.gaji})`,
  bonus: `Bonus (tgl ${TANGGAL_CAIR.bonus})`,
}

/** Periode slip bulan M dicairkan bulan M+1. Tanggal rencana pencairan suatu termin. */
export function tanggalRencanaCair(month: number, year: number, termin: TerminPayroll): Date {
  return new Date(year, month, TANGGAL_CAIR[termin]) // month 1-based → Date month index = bulan berikutnya
}

/** Periode default halaman pencairan: bulan lalu (gaji bulan M cair awal bulan M+1). */
export function periodeDefault(now: Date = new Date()): { month: number; year: number } {
  const m = now.getMonth() // 0-based bulan ini = 1-based bulan lalu
  return m === 0 ? { month: 12, year: now.getFullYear() - 1 } : { month: m, year: now.getFullYear() }
}

/** Kolom slip yang dibaca halaman Pencairan Gaji (server page & hook klien). */
export const KOLOM_SLIP_TERMIN = `id, staff_id, period_month, period_year, total_salary, status,
  payment_status, paid_at, cash_transaction_id, bonus, gaji_neto, bonus_status,
  gaji_payment_status, bonus_payment_status, gaji_paid_at, bonus_paid_at, bonus_final_at`
