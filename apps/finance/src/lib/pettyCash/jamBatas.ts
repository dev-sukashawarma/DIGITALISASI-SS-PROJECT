/**
 * Aturan jam pengajuan petty cash (semua dalam zona waktu WIB / Asia/Jakarta):
 * - Top-up petty cash: input outlet 09:00–16:00 WIB.
 * - Pengeluaran outlet di POS: 06:00–20:00 WIB.
 * - Approval Finance (top up & pengeluaran) TIDAK dibatasi waktu (keputusan owner
 *   8 Des 2026; RPC `finance_process_petty_cash_custom` & auto-batal 17:00 dicabut).
 */

export const TOPUP_JAM_BUKA_WIB = 9
export const TOPUP_JAM_TUTUP_WIB = 16

export const PENGELUARAN_JAM_BUKA_WIB = 6
export const PENGELUARAN_JAM_TUTUP_WIB = 20

export function jamWib(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0')
  return h === 24 ? 0 : h
}

export function tanggalWib(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const y = parts.find((p) => p.type === 'year')?.value ?? '0000'
  const m = parts.find((p) => p.type === 'month')?.value ?? '01'
  const d = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${y}-${m}-${d}`
}

/**
 * Approval Finance tidak dibatasi waktu: pengajuan top up boleh dicairkan kapan saja,
 * termasuk dari hari sebelumnya. Fungsi dipertahankan agar pemanggil lama tetap jalan.
 */
export function cekBatasProsesFinanceTopupWib(
  _createdAtIso?: string | null,
  _now: Date = new Date(),
  _isDarurat = false,
): {
  diizinkan: boolean
  pesan: string | null
} {
  return { diizinkan: true, pesan: null }
}

export function bisaProsesDaruratTopup(
  row: { status: string; created_at: string; description?: string | null; reason?: string | null },
  now: Date = new Date(),
): boolean {
  if (row.status !== 'rejected') return false
  const teks = `${row.description ?? ''} ${row.reason ?? ''}`
  if (!teks.includes('Dibatalkan otomatis oleh sistem')) return false
  const created = new Date(row.created_at)
  if (Number.isNaN(created.getTime())) return false
  return tanggalWib(created) === tanggalWib(now)
}

export function cekJamPengajuanTopupWib(now: Date = new Date()): {
  diizinkan: boolean
  pesan: string | null
} {
  const h = jamWib(now)
  const diizinkan = h >= TOPUP_JAM_BUKA_WIB && h < TOPUP_JAM_TUTUP_WIB
  return {
    diizinkan,
    pesan: diizinkan
      ? null
      : 'Pengajuan top up petty cash hanya dibuka pukul 09:00 hingga 16:00 WIB.',
  }
}

export function cekJamPengeluaranPosWib(now: Date = new Date()): {
  diizinkan: boolean
  pesan: string | null
} {
  const h = jamWib(now)
  const diizinkan = h >= PENGELUARAN_JAM_BUKA_WIB && h < PENGELUARAN_JAM_TUTUP_WIB
  return {
    diizinkan,
    pesan: diizinkan
      ? null
      : 'Pengajuan pengeluaran outlet hanya dapat dilakukan pukul 06:00 hingga 20:00 WIB.',
  }
}
