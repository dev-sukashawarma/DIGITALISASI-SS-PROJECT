/**
 * Aturan cache Jurnal Rekonsiliasi untuk periode yang sudah lewat (fungsi murni).
 *
 * Sejak Rupiah memakai harga surat jalan (terkunci), periode lampau tidak lagi
 * berubah oleh harga master. Yang masih bisa mengubahnya: void/pembatalan order
 * yang datang belakangan (diatribusikan ke periode potongan pertamanya), koreksi
 * opname, atau perubahan data manual. Karena itu cache hanya untuk jendela yang
 * berakhir >= 3 hari lalu, berumur 1 jam, dan bisa dibuang lewat tombol "Muat ulang"
 * (nomor generasi per tanggal, pola Laporan Penjualan).
 */
import { tanggalWib } from './lapisanJurnal'

export const JEDA_HARI_CACHE = 3

export const geserTanggal = (ymd: string, n: number): string => {
  const d = new Date(`${ymd}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** true hanya bila SEMUA akhir jendela outlet jatuh pada (hari ini WIB − 3) atau sebelumnya. */
export function bolehDiCache(akhirJendelaIso: string[], sekarang: Date = new Date()): boolean {
  if (akhirJendelaIso.length === 0) return false
  const batas = geserTanggal(tanggalWib(sekarang.toISOString()), -JEDA_HARI_CACHE)
  return akhirJendelaIso.every((iso) => tanggalWib(iso) <= batas)
}

/** Semua tanggal WIB yang disentuh jendela-jendela outlet, terurut, tanpa duplikat. */
export function tanggalJendela(jendela: { start: string; end: string }[]): string[] {
  const set = new Set<string>()
  for (const j of jendela) {
    const akhir = tanggalWib(j.end)
    for (let t = tanggalWib(j.start); t <= akhir; t = geserTanggal(t, 1)) set.add(t)
  }
  return [...set].sort()
}

/** Awalan kunci generasi Jurnal di berkas generasi bersama (dayGenerations). */
export const kunciGenerasi = (tanggal: string) => `jurnal:${tanggal}`

/** Generasi yang dibuang saat opname tanggal itu disetujui: tanggal itu & sehari sebelumnya. */
export function kunciGenerasiOpname(tanggal: string): string[] {
  return [geserTanggal(tanggal, -1), tanggal].map(kunciGenerasi)
}

/**
 * Nomor jam (epoch / 1 jam). Ikut kunci cache: unstable_cache bersifat
 * stale-while-revalidate -- entri kedaluwarsa masih disajikan sekali, berapa pun
 * umurnya. Dengan nomor jam di kunci, entri jam lalu tak pernah dibaca lagi, jadi
 * hasil paling basi = umur di dalam jam berjalan.
 */
export function jamCache(sekarang: Date = new Date()): number {
  return Math.floor(sekarang.getTime() / 3_600_000)
}

/** Kunci cache: berubah bila outlet, parameter, generasi tanggal, kode, atau jam berubah. */
export function kunciCacheJurnal(outletId: string, params: object, generasi: string, sidikJari: string, jam: number): string[] {
  return ['jurnal-snapshot-v2', sidikJari, outletId, JSON.stringify(params), generasi, String(jam)]
}

/** Sidik jari pendek dari kode yang menentukan isi cache (FNV-1a 32-bit). */
export function sidikJariKode(...parts: Array<string | ((...args: any[]) => any)>): string {
  let h = 0x811c9dc5
  const text = parts.map((p) => (typeof p === 'function' ? p.toString() : String(p))).join('\u0001')
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}
