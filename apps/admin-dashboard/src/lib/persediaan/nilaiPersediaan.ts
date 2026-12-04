// Nilai Persediaan — SALINAN IDENTIK dari app Stok (layar /stok/nilai-persediaan):
//   - muat baris       = apps/stok/src/hooks/useNilaiPersediaan.ts (queryFn: view nilai_persediaan_spv,
//                        select & urutan sama, paginasi per 1.000 baris)
//   - ringkas & total  = apps/stok/src/hooks/useNilaiPersediaan.ts (ringkas(), useMemo total)
//   - kelompok lokasi  = apps/stok/src/lib/stok/kelompokPersediaan.ts
// Dipakai alat Hermes `nilai_persediaan`. Bila salah satu sumber di app Stok berubah, ubah juga di sini.
// Bukan 'use server' — modul server/murni biasa.
import type { SupabaseClient } from '@supabase/supabase-js'

/** Gudang Pusat ber-type 'office', jadi dikenali lewat id (apps/stok lib/stok/penyesuaianVendor.ts). */
export const GUDANG_PUSAT_ID = 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b90'

export type StatusNilai = 'pasti' | 'skala_belum_pasti' | 'data_belum_lengkap'

/** Satu baris nilai persediaan: satu bahan di satu outlet. */
export type NilaiPersediaanRow = {
  outlet_id: string
  outlet: string
  outlet_type: string | null
  bahan_baku_id: string
  bahan: string
  kategori: string | null
  satuan: string | null
  satuan_kecil: string | null
  kemasan_qty: number | null
  harga_beli: number | null
  saldo: number
  status: StatusNilai
  skala_pasti: boolean
  jumlah_satuan_besar: number
  nilai: number
  nilai_min: number
  nilai_max: number
  updated_at: string | null
}

/** Ringkasan satu outlet, hasil agregasi baris-barisnya. */
export type NilaiPersediaanOutlet = {
  outlet_id: string
  outlet: string
  outlet_type: string | null
  nilai_pasti: number
  nilai_belum_pasti: number
  batas_bawah: number
  batas_atas: number
  jml_bahan: number
  jml_belum_pasti: number
  jml_data_kurang: number
  items: NilaiPersediaanRow[]
}

export type TotalNilaiPersediaan = {
  nilai_pasti: number
  nilai_belum_pasti: number
  batas_bawah: number
  batas_atas: number
  jml_belum_pasti: number
  jml_data_kurang: number
}

/** Sama dengan queryFn useNilaiPersediaan (app Stok). */
export async function muatNilaiPersediaan(supabase: SupabaseClient): Promise<NilaiPersediaanRow[]> {
  // PostgREST memotong satu request di 1.000 baris (max-rows). Urutan WAJIB unik: grain view =
  // stok_balance, yang UNIQUE(outlet_id, bahan_baku_id).
  const PAGE_SIZE = 1000
  let all: NilaiPersediaanRow[] = []
  let from = 0
  while (true) {
    const { data, error } = await supabase
      .from('nilai_persediaan_spv')
      .select(
        'outlet_id, outlet, outlet_type, bahan_baku_id, bahan, kategori, satuan, satuan_kecil, kemasan_qty, harga_beli, saldo, status, skala_pasti, jumlah_satuan_besar, nilai, nilai_min, nilai_max, updated_at',
      )
      .order('outlet_id')
      .order('bahan_baku_id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    const page = (data as NilaiPersediaanRow[]) ?? []
    all = all.concat(page)
    if (page.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return all
}

/** Sama dengan ringkas() di useNilaiPersediaan (app Stok). */
export function ringkasNilaiPersediaan(rows: NilaiPersediaanRow[]): NilaiPersediaanOutlet[] {
  const per = new Map<string, NilaiPersediaanOutlet>()

  for (const r of rows) {
    let o = per.get(r.outlet_id)
    if (!o) {
      o = {
        outlet_id: r.outlet_id,
        outlet: r.outlet,
        outlet_type: r.outlet_type,
        nilai_pasti: 0,
        nilai_belum_pasti: 0,
        batas_bawah: 0,
        batas_atas: 0,
        jml_bahan: 0,
        jml_belum_pasti: 0,
        jml_data_kurang: 0,
        items: [],
      }
      per.set(r.outlet_id, o)
    }

    o.items.push(r)
    o.jml_bahan += 1
    o.batas_bawah += r.nilai_min
    o.batas_atas += r.nilai_max

    if (r.status === 'pasti') {
      o.nilai_pasti += r.nilai
    } else if (r.status === 'skala_belum_pasti') {
      o.nilai_belum_pasti += r.nilai
      o.jml_belum_pasti += 1
    } else {
      o.jml_data_kurang += 1
    }
  }

  return [...per.values()]
    .map((o) => ({
      ...o,
      items: [...o.items].sort((a, b) => b.nilai - a.nilai),
    }))
    .sort((a, b) => b.nilai_pasti + b.nilai_belum_pasti - (a.nilai_pasti + a.nilai_belum_pasti))
}

/** Sama dengan useMemo total di useNilaiPersediaan (app Stok). */
export function totalNilaiPersediaan(outlets: NilaiPersediaanOutlet[]): TotalNilaiPersediaan {
  const t = {
    nilai_pasti: 0,
    nilai_belum_pasti: 0,
    batas_bawah: 0,
    batas_atas: 0,
    jml_belum_pasti: 0,
    jml_data_kurang: 0,
  }
  for (const o of outlets) {
    t.nilai_pasti += o.nilai_pasti
    t.nilai_belum_pasti += o.nilai_belum_pasti
    t.batas_bawah += o.batas_bawah
    t.batas_atas += o.batas_atas
    t.jml_belum_pasti += o.jml_belum_pasti
    t.jml_data_kurang += o.jml_data_kurang
  }
  return t
}

export type KelompokPersediaan = 'gudang' | 'outlet' | 'lainnya'

const TYPE_OUTLET_OPERASIONAL = ['internal', 'mitra']

/** Sama dengan kelompokLokasiPersediaan (app Stok lib/stok/kelompokPersediaan.ts). */
export function kelompokLokasiPersediaan(o: { outlet_id: string; outlet_type: string | null }): KelompokPersediaan {
  if (o.outlet_id === GUDANG_PUSAT_ID || o.outlet_type === 'gudang') return 'gudang'
  if (o.outlet_type == null || TYPE_OUTLET_OPERASIONAL.includes(o.outlet_type)) return 'outlet'
  return 'lainnya'
}
