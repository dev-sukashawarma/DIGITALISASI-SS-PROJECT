/**
 * Jurnal Rekonsiliasi tidak boleh menampilkan angka dari data yang gagal dimuat.
 *
 * 30 Nov 2026: saat DB sibuk, satu kueri kena statement timeout, galatnya
 * ditelan, dan saldo awal BNR tampil 0 (seharusnya 1.000) tanpa peringatan.
 * Kueri yang hasilnya memengaruhi angka wajib lewat sini: gagal = galat yang
 * terlihat, bukan angka yang salah. (Label vendor/menu boleh tetap toleran.)
 */
export function wajib<T>(res: { data: T | null; error: { message?: string } | null }, konteks: string): T {
  if (res.error) throw new Error(`Gagal memuat ${konteks}: ${res.error.message ?? String(res.error)}`)
  return res.data as T
}
