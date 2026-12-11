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
