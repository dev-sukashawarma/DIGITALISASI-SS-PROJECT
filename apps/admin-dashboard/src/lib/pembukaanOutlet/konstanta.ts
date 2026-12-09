/** Kategori yang tetap dihitung OPEX selama masa RAB (bawaan = aturan Karawaci). */
export const KATEGORI_KECUALI_RAB_BAWAAN = [
  'gas',
  'pln',
  'pdam',
  'internet',
  'wifi',
  'utilitas',
  'utilities',
  'sewa',
  'sewa_outlet',
] as const

/** Masa RAB berakhir di akhir bulan grand opening (keputusan owner 9 Des 2026). */
export function akhirBulanRab(grandOpening: string | null): string {
  if (!grandOpening) return ''
  const [tahun, bulan] = grandOpening.split('-').map(Number)
  return new Date(Date.UTC(tahun, bulan, 0)).toISOString().slice(0, 10)
}

/** Bawaan mitra baru (13 dari 14 mitra per 2026-11-13). */
export const BAWAAN_MITRA = { persentaseBagiHasil: 100, managementFee: 3 } as const

/** Go-Live boleh ditekan dengan tanggal maksimal sekian hari dari hari ini. */
export const TOLERANSI_TANGGAL_GO_LIVE_HARI = 7

/** Go-Live paksa (langkah wajib belum selesai) butuh alasan minimal sekian karakter — sama dengan RPC. */
export const MIN_ALASAN_GO_LIVE_PAKSA = 10

export function hariIniWib(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}
