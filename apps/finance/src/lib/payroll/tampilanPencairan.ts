/**
 * Logika tampilan halaman Pencairan Gaji: status per baris untuk termin aktif, ringkasan
 * termin (kartu jadwal), pengelompokan bank (batch susulan beda bank), dan pencarian.
 * Aturan "siap cair" sama dengan `slipSiapCairSs` / RPC `cairkan_payroll`.
 */
import { dibayarRekeningSs, statusTermin, type SlipBerTermin } from './slipPerPt'
import { nominalTermin, type SlipTermin, type TerminPayroll } from './terminPayroll'

export type StatusBaris = 'siap' | 'tertahan' | 'diajukan' | 'dibayar' | 'bukan_ss'

export interface SlipTampil extends SlipBerTermin, Omit<SlipTermin, 'total_salary'> {
  id: string
  outlet_staff?: {
    name?: string | null
    role?: string | null
    staff_financials?: { bank_name?: string | null; bank_account_number?: string | null } | null
  } | null
}

/** Status slip untuk satu termin. `tertahan` = bonus belum difinalisasi HR. */
export function statusBaris(slip: SlipTampil, termin: TerminPayroll): StatusBaris {
  if (!dibayarRekeningSs(slip)) return 'bukan_ss'
  const s = statusTermin(slip, termin)
  if (s === 'paid') return 'dibayar'
  if (s === 'pending') return 'diajukan'
  if (termin === 'bonus' && slip.bonus_status !== 'final') return 'tertahan'
  return 'siap'
}

export interface RingkasanTermin {
  total: number
  jumlah: Record<StatusBaris, number>
  nominal: Record<StatusBaris, number>
}

export function ringkasTermin(slips: SlipTampil[], termin: TerminPayroll): RingkasanTermin {
  const jumlah: Record<StatusBaris, number> = { siap: 0, tertahan: 0, diajukan: 0, dibayar: 0, bukan_ss: 0 }
  const nominal: Record<StatusBaris, number> = { siap: 0, tertahan: 0, diajukan: 0, dibayar: 0, bukan_ss: 0 }
  let total = 0
  for (const s of slips) {
    const st = statusBaris(s, termin)
    const n = nominalTermin(s)[termin]
    jumlah[st] += 1
    nominal[st] += n
    if (st !== 'bukan_ss') total += n
  }
  return { total, jumlah, nominal }
}

/** Nama bank dinormalkan ("bca " → "BCA"); null bila rekening belum diisi. */
export function bankSlip(slip: SlipTampil): string | null {
  const b = slip.outlet_staff?.staff_financials?.bank_name?.trim()
  return b ? b.toUpperCase() : null
}

export function rekeningKosong(slip: SlipTampil): boolean {
  const f = slip.outlet_staff?.staff_financials
  return !f?.bank_name?.trim() || !f?.bank_account_number?.trim()
}

/** Jumlah slip per bank (terbanyak dulu); null = rekening belum diisi. */
export function kelompokBank(slips: SlipTampil[]): { bank: string | null; jumlah: number }[] {
  const peta = new Map<string | null, number>()
  for (const s of slips) {
    const b = rekeningKosong(s) ? null : bankSlip(s)
    peta.set(b, (peta.get(b) ?? 0) + 1)
  }
  return [...peta.entries()]
    .map(([bank, jumlah]) => ({ bank, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || String(a.bank).localeCompare(String(b.bank)))
}

export function cocokCari(slip: SlipTampil, q: string): boolean {
  const kata = q.trim().toLowerCase()
  if (!kata) return true
  const f = slip.outlet_staff?.staff_financials
  return [slip.outlet_staff?.name, slip.outlet_staff?.role, f?.bank_name, f?.bank_account_number]
    .some((v) => (v ?? '').toLowerCase().includes(kata))
}

const URUTAN: Record<StatusBaris, number> = { siap: 0, tertahan: 1, diajukan: 2, dibayar: 3, bukan_ss: 4 }

/** Yang masih perlu dikerjakan di atas, lalu urut nama. */
export function urutkanSlip<T extends SlipTampil>(slips: T[], termin: TerminPayroll): T[] {
  return [...slips].sort(
    (a, b) =>
      URUTAN[statusBaris(a, termin)] - URUTAN[statusBaris(b, termin)] ||
      (a.outlet_staff?.name ?? '').localeCompare(b.outlet_staff?.name ?? '', 'id'),
  )
}
