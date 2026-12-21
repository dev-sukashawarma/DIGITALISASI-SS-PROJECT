// Progress penerimaan PO per kartu di halaman Penerimaan PO.
//
// Dulu kartu memakai `jumlah_item_terima` dari RPC get_purchase_orders, yaitu jumlah
// item yang PERNAH diterima walau sebagian (AYAM 959/1000 tetap "1/1"), sehingga PO
// yang masih kurang terlihat selesai. Kini progress = item yang benar-benar tuntas
// (diterima + ditolak >= dipesan), plus daftar kekurangannya.

/**
 * Toleransi drift floating point, dalam satuan besar. Harus sama dengan
 * `verifikasi_terima_po` (migration 20261221160000): `>= qty_pesan - 0.0005`.
 */
export const TOLERANSI_QTY_PO = 0.0005

export interface ItemPoProgress {
  purchase_order_id: string
  qty_pesan: number | string | null
  qty_terima: number | string | null
  qty_ditolak: number | string | null
  satuan_ad_hoc?: string | null
  item_description?: string | null
  bahan_baku?: {
    nama?: string | null
    satuan?: string | null
    satuan_tengah?: string | null
    faktor_tengah?: number | string | null
  } | null
}

export interface KekuranganPo {
  nama: string
  sisa: number
  satuan: string
  belumTiba: boolean
}

export interface ProgressPo {
  lengkap: number
  total: number
  kurang: KekuranganPo[]
}

const bulat = (n: number) => Math.round(n * 1e6) / 1e6

export function itemPoTuntas(it: Pick<ItemPoProgress, 'qty_pesan' | 'qty_terima' | 'qty_ditolak'>): boolean {
  const pesan = Number(it.qty_pesan ?? 0)
  const terima = Number(it.qty_terima ?? 0)
  const tolak = Number(it.qty_ditolak ?? 0)
  return terima + tolak >= pesan - TOLERANSI_QTY_PO
}

/**
 * Satuan tampilan sama dengan modal Terima Barang: bila `satuan_ad_hoc` = satuan
 * tengah bahan, qty (tersimpan dalam satuan besar) dikali `faktor_tengah`.
 */
function satuanTampil(it: ItemPoProgress): { satuan: string; faktor: number } {
  const b = it.bahan_baku ?? {}
  const tengah = b.satuan_tengah ?? null
  const faktorTengah = Number(b.faktor_tengah ?? 0)
  const pakaiTengah =
    !!it.satuan_ad_hoc &&
    !!tengah &&
    faktorTengah > 0 &&
    String(it.satuan_ad_hoc).toLowerCase().trim() === String(tengah).toLowerCase().trim()
  if (pakaiTengah) return { satuan: String(it.satuan_ad_hoc), faktor: faktorTengah }
  return { satuan: b.satuan || it.satuan_ad_hoc || 'pcs', faktor: 1 }
}

export function hitungProgressPo(items: ItemPoProgress[]): ProgressPo {
  const kurang: KekuranganPo[] = []
  let lengkap = 0
  for (const it of items) {
    if (itemPoTuntas(it)) {
      lengkap++
      continue
    }
    const { satuan, faktor } = satuanTampil(it)
    const pesan = Number(it.qty_pesan ?? 0)
    const sudah = Number(it.qty_terima ?? 0) + Number(it.qty_ditolak ?? 0)
    kurang.push({
      nama: it.bahan_baku?.nama || it.item_description || 'Item',
      sisa: bulat(Math.max(0, pesan - sudah) * faktor),
      satuan,
      belumTiba: Number(it.qty_terima ?? 0) <= 0 && Number(it.qty_ditolak ?? 0) <= 0,
    })
  }
  return { lengkap, total: items.length, kurang }
}

/** Kelompokkan item per PO lalu hitung progress masing-masing. */
export function progressPerPo(items: ItemPoProgress[]): Map<string, ProgressPo> {
  const perPo = new Map<string, ItemPoProgress[]>()
  for (const it of items) {
    const daftar = perPo.get(it.purchase_order_id) ?? []
    daftar.push(it)
    perPo.set(it.purchase_order_id, daftar)
  }
  const hasil = new Map<string, ProgressPo>()
  for (const [id, daftar] of perPo) hasil.set(id, hitungProgressPo(daftar))
  return hasil
}
