/**
 * Waktu WIB (UTC+7, tanpa daylight saving) untuk kueri berbasis hari.
 * Batas hari opname/waste/laporan adalah 00:00 WIB, bukan tengah malam zona
 * waktu browser atau UTC.
 */

const OFFSET_WIB_MS = 7 * 60 * 60 * 1000

/** Tanggal kalender WIB (YYYY-MM-DD) untuk instan `sekarang`. */
export function tanggalHariIniWIB(sekarang: Date = new Date()): string {
  return new Date(sekarang.getTime() + OFFSET_WIB_MS).toISOString().slice(0, 10)
}

/** Geser tanggal kalender YYYY-MM-DD sebanyak `hari` (positif/negatif) tanpa drift zona waktu. */
export function geserTanggalKalender(tanggal: string, hari: number): string {
  const [y, m, d] = tanggal.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + hari)).toISOString().slice(0, 10)
}

/** Tanggal 1 bulan berjalan di WIB (YYYY-MM-01). */
export function awalBulanWIB(sekarang: Date = new Date()): string {
  return `${tanggalHariIniWIB(sekarang).slice(0, 7)}-01`
}

/** Instan 00:00 WIB hari ini (menurut `sekarang`), sebagai ISO string UTC. */
export function awalHariWIBIso(sekarang: Date = new Date()): string {
  const tanggalWIB = tanggalHariIniWIB(sekarang)
  return new Date(Date.parse(`${tanggalWIB}T00:00:00.000Z`) - OFFSET_WIB_MS).toISOString()
}
