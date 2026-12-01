/**
 * Paginasi keyset untuk PostgREST.
 *
 * OFFSET memindai ulang semua baris sebelumnya di tiap halaman: halaman ke-450
 * ledger November terukur 16,9 dtk, sementara keyset 2,4 ms (30 Nov 2026).
 * Halaman berikutnya diambil dengan filter "sesudah baris terakhir" pada
 * kolom urutan yang unik.
 *
 * Dua `.or()` pada satu kueri digabung DAN oleh PostgREST (diverifikasi 30 Nov
 * 2026), jadi filter kursor aman dipakai bersama `.or()` jendela per outlet.
 */

export type Arah = 'asc' | 'desc'

const kutip = (v: string | number) => `"${String(v)}"`

/**
 * Filter `.or()` untuk "baris sesudah (nilai...)" pada urutan `kolom`.
 * Contoh dua kolom naik: `a.gt."x",and(a.eq."x",b.gt."y")`.
 */
export function filterSetelah(kolom: string[], nilai: (string | number)[], arah: Arah): string {
  const op = arah === 'asc' ? 'gt' : 'lt'
  const bagian: string[] = []
  for (let i = 0; i < kolom.length; i++) {
    const sama = kolom.slice(0, i).map((k, j) => `${k}.eq.${kutip(nilai[j])}`)
    const lebih = `${kolom[i]}.${op}.${kutip(nilai[i])}`
    bagian.push(sama.length === 0 ? lebih : `and(${[...sama, lebih].join(',')})`)
  }
  return bagian.join(',')
}

/**
 * Ambil semua halaman. `build` wajib membuat kueri BARU tiap panggilan dan
 * sudah memuat `.order()` pada `kolom` dengan arah yang sama; kolom terakhir unik.
 * Nilai kursor diambil apa adanya dari baris (string mikrodetik tidak lewat Date).
 */
export async function fetchAllPagesKeyset<T>(
  build: () => any,
  kolom: string[],
  arah: Arah,
  pageSize = 1000,
  opsi: {
    /** Batas jumlah halaman (penelusuran mundur yang dibatasi). */
    maksHalaman?: number
    /** Dipanggil tiap halaman; true = cukup, berhenti. */
    setelahHalaman?: (rows: T[]) => boolean
  } = {}
): Promise<T[]> {
  const maksHalaman = opsi.maksHalaman ?? Infinity
  const all: T[] = []
  let kursor: (string | number)[] | null = null
  for (let hal = 0; hal < maksHalaman; hal++) {
    const ambil = () => {
      let q = build()
      if (kursor) {
        q = q.or(filterSetelah(kolom, kursor, arah))
        // Batas sederhana kolom pertama: `.or()` saja tidak bisa dipakai planner
        // sebagai rentang indeks, sehingga tiap halaman memindai ulang dari awal.
        q = arah === 'asc' ? q.gte(kolom[0], kursor[0]) : q.lte(kolom[0], kursor[0])
      }
      return q.limit(pageSize)
    }
    let { data, error } = await ambil()
    // Statement timeout (57014) saat cache DB dingin bersifat sementara: ulangi halaman
    // yang sama paling banyak 2x. Galat lain / timeout berulang tetap dilempar.
    for (let ulang = 0; error?.code === '57014' && ulang < 2; ulang++) {
      ;({ data, error } = await ambil())
    }
    if (error) throw error
    const rows = (data ?? []) as T[]
    all.push(...rows)
    if (opsi.setelahHalaman?.(rows)) return all
    if (rows.length < pageSize) return all
    const akhir = rows[rows.length - 1] as Record<string, unknown>
    kursor = kolom.map((k) => akhir[k] as string | number)
  }
  return all
}
