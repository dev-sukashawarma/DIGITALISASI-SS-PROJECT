// Selisih opname dalam Rupiah — aturan per item DISALIN IDENTIK dari app Stok, Jurnal
// Rekonsiliasi mode "Pantau Semua Cabang" (apps/stok/src/app/actions/jurnalMutasi.ts,
// fetchMultiOutletOverview → kolom "Selisih Rp" sesi opname terakhir tiap cabang):
//
//   selisih_rp item = round(opname_item.selisih × harga per satuan kecil)
//   harga per satuan kecil = harga_bahan_efektif (kiriman terakhir ke outlet) pada TANGGAL WIB
//     created_at opname, lewat RPC harga_bahan_efektif_banyak; bila tak wajar (>3x) terhadap
//     master hari ini / tak ada → master hari ini (harga_beli ÷ kemasan) — hargaCadanganKecil.
//   kemasan = bahan_baku.faktor_tampilan || faktor_konversi || bahan_baku_harga.kemasan_qty || 1
//   item dihitung hanya bila |selisih| > 0,01.
//
// opname_item.selisih (= qty_fisik − qty_system, kolom GENERATED) sudah satuan kecil — sama
// dengan yang dikalikan layar itu; tidak membandingkan kuantitas ledger antar-skala.
//
// Perbedaan dengan layar: layar hanya menilai SATU opname terakhir tiap cabang; modul ini
// menerapkan aturan yang sama ke SETIAP opname finalized dalam rentang tanggal. Pemisahan
// selisih negatif (kerugian) / positif (surplus) mengikuti laporan opname Gudang Pusat
// (apps/stok/src/app/actions/opnameHqReport.ts: total_loss_rp / total_surplus_rp).
// Bukan 'use server' — modul server/murni biasa.
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllPages } from '@/lib/fetchAllPages'

/** apps/stok lib/stok/hargaSuratJalan.ts */
export const BATAS_RASIO_HARGA_WAJAR = 3

/** apps/stok lib/stok/hargaSuratJalan.ts — hargaKecilWajar */
export function hargaKecilWajar(hargaKecil: number | null, hargaMasterKecil: number): number | null {
  if (hargaKecil === null || !(hargaKecil > 0)) return null
  if (!(hargaMasterKecil > 0)) return hargaKecil
  const r = hargaKecil / hargaMasterKecil
  return r > BATAS_RASIO_HARGA_WAJAR || r < 1 / BATAS_RASIO_HARGA_WAJAR ? null : hargaKecil
}

const SUMBER_TIDAK_TERKUNCI = new Set(['master_sekarang', 'tidak_ada'])

/** apps/stok lib/stok/jurnal/lapisanJurnal.ts — hargaCadanganKecil */
export function hargaCadanganKecil(
  efektifKecil: number | null,
  sumber: string | null,
  masterKecil: number,
): { harga: number | null; perkiraan: boolean } {
  const wajar = hargaKecilWajar(efektifKecil, masterKecil)
  if (wajar !== null) return { harga: wajar, perkiraan: sumber === null || SUMBER_TIDAK_TERKUNCI.has(sumber) }
  return { harga: masterKecil > 0 ? masterKecil : null, perkiraan: true }
}

const FMT_WIB = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })
/** apps/stok lib/stok/jurnal/lapisanJurnal.ts — tanggalWib */
export function tanggalWib(iso: string): string {
  return FMT_WIB.format(new Date(iso))
}
/** apps/stok lib/stok/jurnal/lapisanJurnal.ts — kunciHarga */
export function kunciHarga(outletId: string, bahanId: string, tanggal: string): string {
  return `${outletId}|${bahanId}|${tanggal}`
}

/** Selisih Rupiah satu item (fetchMultiOutletOverview: Math.round(selisih * hargaKecil), harga kosong = 0). */
export function selisihRpItem(selisih: number, hargaKecil: number | null): number {
  return Math.round(selisih * (hargaKecil ?? 0))
}

export interface OpnameSelisih {
  id: string
  outlet_id: string
  tanggal: string
  created_at: string
}

export interface ItemSelisihOpname {
  opname_id: string
  outlet_id: string
  bahan_baku_id: string
  /** Satuan kecil (opname_item.selisih). */
  selisih: number
  harga_kecil: number | null
  /** Harga bukan harga kiriman terkunci (master hari ini / tak ada). */
  harga_perkiraan: boolean
  selisih_rp: number
}

export interface DataSelisihOpname {
  opname: OpnameSelisih[]
  items: ItemSelisihOpname[]
}

interface BarisEfektif {
  outlet_id: string
  bahan_baku_id: string
  tanggal: string
  harga_kecil: number | string | null
  sumber_harga: string | null
}

function wajib<T>(res: { data: T | null; error: { message?: string } | null }, konteks: string): T {
  if (res.error) throw new Error(`Gagal memuat ${konteks}: ${res.error.message ?? String(res.error)}`)
  return res.data as T
}

/**
 * apps/stok jurnalMutasi.ts — ambilHargaEfektif. Hasil per kunci identik dengan aslinya; yang beda
 * hanya cara memanggil: alat MCP bisa meminta satu bulan penuh (±10 rb kunci, layar hanya opname
 * terakhir tiap cabang), jadi potongannya lebih kecil (150) dan potongan yang kena statement
 * timeout (57014, saat database sibuk) dicoba ulang maks 2x. Galat lain tetap langsung galat.
 */
async function ambilHargaEfektif(
  supabase: SupabaseClient,
  kunci: { outlet_id: string; bahan_baku_id: string; tanggal: string }[],
): Promise<BarisEfektif[]> {
  const UKURAN = 150
  const potongan: (typeof kunci)[] = []
  for (let i = 0; i < kunci.length; i += UKURAN) potongan.push(kunci.slice(i, i + UKURAN))
  const satuPotongan = async (p: typeof kunci): Promise<BarisEfektif[]> => {
    for (let coba = 0; ; coba++) {
      const res = await supabase.rpc('harga_bahan_efektif_banyak', { p_kunci: p })
      if (res.error && (res.error as { code?: string }).code === '57014' && coba < 2) continue
      return (wajib(res, 'harga efektif') as BarisEfektif[]) || []
    }
  }
  const hasil: BarisEfektif[] = []
  for (let i = 0; i < potongan.length; i += 4) {
    const gelombang = await Promise.all(potongan.slice(i, i + 4).map(satuPotongan))
    for (const g of gelombang) hasil.push(...g)
  }
  return hasil
}

/**
 * Nilai Rupiah selisih setiap item dari opname yang diberikan (aturan layar "Pantau Semua Cabang").
 * Item dengan |selisih| ≤ 0,01 tidak dikembalikan (layar juga melewatinya).
 */
export async function nilaiSelisihOpname(supabase: SupabaseClient, opname: OpnameSelisih[]): Promise<ItemSelisihOpname[]> {
  if (opname.length === 0) return []
  const opnameById = new Map(opname.map((o) => [o.id, o]))

  // Potongan kecil (20 opname ≈ < 1.000 item) tanpa filter selisih di server: filter `or` pada
  // selisih membuat planner memindai indeks id seluruh tabel (6 dtk/halaman, kena statement timeout).
  // |selisih| > 0,01 disaring di bawah, sama seperti layar.
  const items: { id: string; opname_id: string; bahan_baku_id: string; selisih: number | string | null }[] = []
  const ids = [...opnameById.keys()]
  const potongan: string[][] = []
  for (let i = 0; i < ids.length; i += 20) potongan.push(ids.slice(i, i + 20))
  for (let i = 0; i < potongan.length; i += 4) {
    const gelombang = await Promise.all(
      potongan.slice(i, i + 4).map((chunk) =>
        fetchAllPages<any>(() =>
          supabase.from('opname_item').select('id, opname_id, bahan_baku_id, selisih').in('opname_id', chunk).order('id'),
        ),
      ),
    )
    for (const g of gelombang) items.push(...g)
  }

  const [bahanRows, hargaRows] = await Promise.all([
    fetchAllPages<any>(() =>
      supabase.from('bahan_baku').select('id, satuan, faktor_tampilan, faktor_konversi').eq('is_active', true).order('id'),
    ),
    fetchAllPages<any>(() => supabase.from('bahan_baku_harga').select('bahan_baku_id, harga_beli, kemasan_qty').order('bahan_baku_id')),
  ])
  const bahanMap = new Map(bahanRows.map((b: any) => [b.id, b]))
  const hargaRowMap = new Map(hargaRows.map((h: any) => [h.bahan_baku_id, h]))
  const kemasanOf = (bahanId: string) => {
    const b: any = bahanMap.get(bahanId)
    const hRow: any = hargaRowMap.get(bahanId)
    const f = Number(b?.faktor_tampilan) || Number(b?.faktor_konversi) || Number(hRow?.kemasan_qty) || 1
    return f > 0 ? f : 1
  }

  const relevan = items.filter((it) => Math.abs(Number(it.selisih || 0)) > 0.01 && opnameById.has(it.opname_id))
  const kunci = new Map<string, { outlet_id: string; bahan_baku_id: string; tanggal: string }>()
  for (const it of relevan) {
    const op = opnameById.get(it.opname_id)!
    const tanggal = tanggalWib(op.created_at)
    kunci.set(kunciHarga(op.outlet_id, it.bahan_baku_id, tanggal), { outlet_id: op.outlet_id, bahan_baku_id: it.bahan_baku_id, tanggal })
  }
  const harga = new Map<string, { harga: number | null; perkiraan: boolean }>()
  for (const h of await ambilHargaEfektif(supabase, [...kunci.values()])) {
    const kemasan = kemasanOf(h.bahan_baku_id)
    const master = Number((hargaRowMap.get(h.bahan_baku_id) as any)?.harga_beli) || 0
    const efektif = Number(h.harga_kecil) > 0 ? Number(h.harga_kecil) : null
    harga.set(
      kunciHarga(h.outlet_id, h.bahan_baku_id, String(h.tanggal).slice(0, 10)),
      hargaCadanganKecil(efektif, h.sumber_harga, kemasan > 0 ? master / kemasan : master),
    )
  }

  return relevan.map((it) => {
    const op = opnameById.get(it.opname_id)!
    const h = harga.get(kunciHarga(op.outlet_id, it.bahan_baku_id, tanggalWib(op.created_at)))
    const selisih = Number(it.selisih || 0)
    const hargaKecil = h?.harga ?? null
    return {
      opname_id: it.opname_id,
      outlet_id: op.outlet_id,
      bahan_baku_id: it.bahan_baku_id,
      selisih,
      harga_kecil: hargaKecil,
      harga_perkiraan: h ? h.perkiraan : true,
      selisih_rp: selisihRpItem(selisih, hargaKecil),
    }
  })
}

/** Opname finalized dengan `tanggal` di [dari, sampai] pada outlet yang diberikan. */
export async function muatOpnameFinalized(
  supabase: SupabaseClient,
  rentang: { dari: string; sampai: string },
  outletIds: string[],
): Promise<OpnameSelisih[]> {
  if (outletIds.length === 0) return []
  return fetchAllPages<OpnameSelisih>(() =>
    supabase
      .from('opname')
      .select('id, outlet_id, tanggal, created_at')
      .eq('status', 'finalized')
      .gte('tanggal', rentang.dari)
      .lte('tanggal', rentang.sampai)
      .in('outlet_id', outletIds)
      .order('id'),
  )
}
