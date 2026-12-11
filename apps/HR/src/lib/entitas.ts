/**
 * Entitas PT pemberi kerja (tabel `entitas`). Satu karyawan = satu PT
 * (`outlet_staff.entitas_id`); `payroll_records.entitas_id` adalah snapshot PT saat slip dibuat.
 * Nama SPB dikunci di DB karena dibaca literal oleh laporan Laba Rugi.
 */
export interface Entitas {
  id: string
  kode: string
  nama: string
  aktif: boolean
  urutan: number
}

export const ENTITAS_SPB_KODE = 'SPB'
export const ENTITAS_SPB_NAMA = 'PT Suka Profit Berkah'

function cariSpb(daftar: Entitas[]): Entitas | undefined {
  return daftar.find((e) => e.kode === ENTITAS_SPB_KODE)
}

export function labelEntitas(id: string | null | undefined, daftar: Entitas[]): string {
  const found = id ? daftar.find((e) => e.id === id) : undefined
  return found?.nama ?? ENTITAS_SPB_NAMA
}

export function kelompokkanPerEntitas<T extends { entitas_id?: string | null }>(
  rows: T[],
  daftar: Entitas[],
): Array<{ entitas: Entitas; rows: T[] }> {
  const spb = cariSpb(daftar)
  const perId = new Map<string, T[]>()
  for (const row of rows) {
    const known = row.entitas_id && daftar.some((e) => e.id === row.entitas_id)
    const key = known ? (row.entitas_id as string) : spb?.id
    if (!key) continue
    const list = perId.get(key) ?? []
    list.push(row)
    perId.set(key, list)
  }
  return [...daftar]
    .sort((a, b) => a.urutan - b.urutan)
    .filter((e) => (perId.get(e.id)?.length ?? 0) > 0)
    .map((entitas) => ({ entitas, rows: perId.get(entitas.id) as T[] }))
}

/** Kode PT yang punya halaman sendiri di /pt/<segmen>/… (SPB memakai halaman utama). */
export const SEGMEN_PT: Record<string, string> = { akbar: 'AKBAR', barmen: 'BARMEN' }

export function ptDariSegmen(segmen: string): string | null {
  return SEGMEN_PT[segmen.toLowerCase()] ?? null
}

/**
 * Baris milik satu PT. SPB juga memuat baris tanpa PT / PT tak dikenal (riwayat lama).
 * Daftar entitas belum termuat → kosong, agar karyawan PT lain tidak sempat tampil.
 */
export function saringPerPt<T extends { entitas_id?: string | null }>(
  rows: T[],
  kode: string,
  daftar: Entitas[],
): T[] {
  if (daftar.length === 0) return []
  if (kode === ENTITAS_SPB_KODE) {
    const lain = new Set(daftar.filter((e) => e.kode !== ENTITAS_SPB_KODE).map((e) => e.id))
    return rows.filter((r) => !r.entitas_id || !lain.has(r.entitas_id))
  }
  const target = daftar.find((e) => e.kode === kode)
  return target ? rows.filter((r) => r.entitas_id === target.id) : []
}

/** Halaman database karyawan untuk kode PT (SPB / tak dikenal → /staff). */
export function hrefKaryawanPt(kode: string | null | undefined): string {
  const segmen = Object.keys(SEGMEN_PT).find((k) => SEGMEN_PT[k] === kode)
  return segmen ? `/pt/${segmen}/karyawan` : '/staff'
}
