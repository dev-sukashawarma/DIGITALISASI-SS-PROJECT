/**
 * Status pembayaran slip gaji oleh finance, untuk badge di tabel Payroll HR.
 *
 * Alur: HR finalize → finance "Cairkan" (payment_status `pending`, transaksi kas menunggu
 * approval) → finance tandai dibayar (`paid`, saldo Rekening Utama turun).
 * Hanya slip PT SPB yang dicairkan lewat rekening SS — sama dengan `disburse_payroll` di DB
 * dan `slipPerPt.ts` di app finance. Slip tanpa entitas (riwayat lama) dianggap SPB.
 */
export interface SlipStatusBayar {
  status: string
  payment_status?: string | null
  paid_at?: string | null
  /** Status cair per termin (gaji tgl 1, bonus tgl 3); null = data lama → pakai payment_status. */
  gaji_payment_status?: string | null
  bonus_payment_status?: string | null
  entitas?: { kode: string; nama: string } | null
}

export type NadaBadge = 'abu' | 'kuning' | 'hijau' | 'netral'

export interface BadgeStatusBayar {
  label: string
  nada: NadaBadge
  keterangan: string
}

const ENTITAS_SPB_KODE = 'SPB'

export function statusBayarSlip(slip: SlipStatusBayar): BadgeStatusBayar | null {
  // Slip draft belum bisa dicairkan finance — badge status final/draft sudah cukup.
  if (slip.status !== 'finalized') return null

  if (slip.entitas && slip.entitas.kode !== ENTITAS_SPB_KODE) {
    return {
      label: `Dibayar ${slip.entitas.kode}`,
      nada: 'netral',
      keterangan: `Dibayar ${slip.entitas.nama}, bukan dari rekening SS — tidak dicatat di app finance.`,
    }
  }

  // Dua termin: gaji tgl 1, bonus tgl 3. Badge gabungan bila keduanya berbeda.
  if (slip.gaji_payment_status && slip.bonus_payment_status) {
    const g = slip.gaji_payment_status.toLowerCase()
    const b = slip.bonus_payment_status.toLowerCase()
    if (g !== b) {
      const kata: Record<string, string> = { paid: 'dibayar', pending: 'proses', unpaid: 'belum' }
      return {
        label: `Gaji ${kata[g] ?? g} · Bonus ${kata[b] ?? b}`,
        nada: 'kuning',
        keterangan: 'Gaji dicairkan tgl 1 dan bonus tgl 3 sebagai dua batch payroll terpisah.',
      }
    }
  }

  // Impor massal lama menulis 'PAID'/'UNPAID' huruf besar.
  const ps = (slip.payment_status ?? 'unpaid').toLowerCase()
  if (ps === 'paid') {
    return {
      label: 'Dibayar',
      nada: 'hijau',
      keterangan: slip.paid_at
        ? `Ditandai dibayar finance pada ${new Date(slip.paid_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })}.`
        : 'Ditandai dibayar finance.',
    }
  }
  if (ps === 'pending') {
    return {
      label: 'Proses cair',
      nada: 'kuning',
      keterangan: 'Finance sudah mengajukan pencairan; menunggu approval & transfer.',
    }
  }
  return {
    label: 'Belum cair',
    nada: 'abu',
    keterangan: 'Slip sudah final, belum dicairkan finance.',
  }
}
