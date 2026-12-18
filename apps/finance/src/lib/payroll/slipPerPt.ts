/**
 * Slip gaji per PT pemberi kerja (entitas). Hanya slip PT Suka Profit Berkah (SPB)
 * yang dicairkan dari rekening SS — `disburse_payroll` di DB menyaring hal yang sama.
 * Slip tanpa entitas (riwayat lama) dianggap SPB.
 */
export interface SlipBerEntitas {
  payment_status: string
  total_salary: number
  entitas?: { kode: string; nama: string } | null
}

export const ENTITAS_SPB_KODE = 'SPB'

export function dibayarRekeningSs(slip: SlipBerEntitas): boolean {
  return !slip.entitas || slip.entitas.kode === ENTITAS_SPB_KODE
}

export function catatanBukanSs(slip: SlipBerEntitas): string | null {
  return dibayarRekeningSs(slip) ? null : `Dibayar ${slip.entitas!.nama}, bukan dari rekening SS`
}

export function slipBelumCairSs<T extends SlipBerEntitas>(slips: T[]): T[] {
  return slips.filter((s) => s.payment_status === 'unpaid' && dibayarRekeningSs(s))
}

/** Status bayar per termin; slip lama tanpa kolom termin memakai payment_status. */
export interface SlipBerTermin extends SlipBerEntitas {
  status?: string
  bonus_status?: string | null
  gaji_payment_status?: string | null
  bonus_payment_status?: string | null
}

export function statusTermin(slip: SlipBerTermin, termin: 'gaji' | 'bonus'): string {
  const s = termin === 'gaji' ? slip.gaji_payment_status : slip.bonus_payment_status
  return (s ?? slip.payment_status ?? 'unpaid').toLowerCase()
}

/** Slip SPB yang siap dicairkan untuk termin ini (cermin filter `cairkan_payroll`). */
export function slipSiapCairSs<T extends SlipBerTermin>(slips: T[], termin: 'gaji' | 'bonus'): T[] {
  return slips.filter(
    (s) =>
      dibayarRekeningSs(s) &&
      statusTermin(s, termin) === 'unpaid' &&
      (termin === 'gaji' || s.bonus_status === 'final'),
  )
}
