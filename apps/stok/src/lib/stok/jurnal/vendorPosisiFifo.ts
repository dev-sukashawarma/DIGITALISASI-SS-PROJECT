import { TIDAK_TERCATAT } from '@/lib/stok/vendorFifo'
import { hargaKecilWajar } from '@/lib/stok/hargaSuratJalan'
import { kunciHarga, tanggalWib, type BarisMasuk, type HargaAcuan } from './lapisanJurnal'

const EPS = 0.0001

export interface BarisMasukVendor extends BarisMasuk {
  vendor?: string | null
  ref_terima_vendor_id?: string | null
}

/**
 * Kurangi lapisan masuk secara kronologis saat `tolak_vendor` terjadi:
 * utamakan baris dengan `ref_terima_vendor_id` yang sama, lalu mundur dari
 * lapisan masuk terbaru yang SUDAH tercatat sebelum penolakan (bukan kiriman
 * yang datang belakangan di akhir periode).
 */
export function potongBarisMasukTolak(
  list: BarisMasukVendor[],
  tolakQty: number,
  refTerimaVendorId?: string | null
): void {
  let sisa = Math.max(tolakQty, 0)
  if (sisa <= EPS || list.length === 0) return

  if (refTerimaVendorId) {
    for (let i = list.length - 1; i >= 0 && sisa > EPS; i--) {
      if (list[i].ref_terima_vendor_id !== refTerimaVendorId) continue
      const ambil = Math.min(list[i].qty, sisa)
      list[i].qty -= ambil
      sisa -= ambil
    }
  }
  for (let i = list.length - 1; i >= 0 && sisa > EPS; i--) {
    if (list[i].qty <= EPS) continue
    const ambil = Math.min(list[i].qty, sisa)
    list[i].qty -= ambil
    sisa -= ambil
  }
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].qty <= EPS) list.splice(i, 1)
  }
}

export interface LapisanVendor {
  qty: number
  /** Harga per satuan kecil; null = jatuh ke hargaCadangan. */
  hargaKecil: number | null
  vendor: string | null
  /** true bila harga berasal dari surat jalan (untuk penanda "(SJ)"). */
  dariSj: boolean
}

export interface PosisiVendorFifoInput {
  saldoAwal: number
  pakai: number
  waste: number
  mutasiLain: number
  /** Barang masuk SEBELUM periode, terbaru dulu. */
  lapisanAwalTerbaruDulu: LapisanVendor[]
  /** Barang masuk DALAM periode, urut waktu (bruto, sebelum penolakan). */
  lapisanMasuk: LapisanVendor[]
  /** Penolakan drop-ship dalam periode; dikurangkan dari lapisan masuk terbaru. */
  tolakQty: number
  /** Harga efektif per satuan kecil pada akhir jendela. */
  hargaCadangan: number | null
}

export interface RincianVendorAkumulasi {
  qty: number
  /** Porsi qty yang benar-benar memiliki harga (> 0), agar lapisan tanpa harga tidak mendilusi rata-rata harga. */
  qtyBerharga: number
  nilai: number
  adaHarga: boolean
  dariSj: boolean
}

export interface HasilRincianVendorPosisi {
  masuk: Map<string, RincianVendorAkumulasi>
  pakai: Map<string, RincianVendorAkumulasi>
}

interface LapisanHidupVendor {
  qty: number
  harga: number
  adaHarga: boolean
  vendor: string
  dariSj: boolean
}

/**
 * Menyusun lapisan masuk dengan info vendor & sumber harga (SJ vs efektif/cadangan),
 * menggunakan aturan harga yang identik dengan `susunLapisanMasuk`.
 */
export function susunLapisanVendor(
  baris: BarisMasukVendor[],
  hargaEfektif: Map<string, HargaAcuan>
): LapisanVendor[] {
  return baris.map((b) => {
    const acuan = hargaEfektif.get(kunciHarga(b.outlet_id, b.bahan_baku_id, tanggalWib(b.created_at)))
    const efektif = acuan?.harga ?? null
    const sj = hargaKecilWajar(b.hargaSjKecil, efektif ?? 0)
    if (sj !== null) {
      return { qty: b.qty, hargaKecil: sj, vendor: b.vendor ?? null, dariSj: true }
    }
    if (efektif !== null && efektif > 0) {
      return { qty: b.qty, hargaKecil: efektif, vendor: b.vendor ?? null, dariSj: false }
    }
    return { qty: b.qty, hargaKecil: null, vendor: b.vendor ?? null, dariSj: false }
  })
}

function tambahAkumulasi(
  peta: Map<string, RincianVendorAkumulasi>,
  vendor: string,
  qty: number,
  nilai: number,
  adaHarga: boolean,
  dariSj: boolean,
  qtyBerharga: number = adaHarga ? qty : 0
) {
  if (qty <= EPS) return
  const cur = peta.get(vendor) || { qty: 0, qtyBerharga: 0, nilai: 0, adaHarga: false, dariSj: false }
  cur.qty += qty
  cur.qtyBerharga += qtyBerharga
  cur.nilai += nilai
  cur.adaHarga = cur.adaHarga || adaHarga
  cur.dariSj = cur.dariSj || dariSj
  peta.set(vendor, cur)
}

/**
 * Rincian vendor & harga rata-rata untuk kolom Masuk dan Pemakaian POS dari
 * lapisan FIFO yang SAMA persis dengan `nilaiPosisiFifo`, sehingga:
 * - Total qty vendor_masuk === masuk_qty, total nilainya === masuk_rp.
 * - Total qty vendor_pakai === pakai_qty (neto sesudah void), total nilainya === pakai_rp.
 * - Baris tanpa surat jalan (mis. transfer masuk) membawa harga efektif yang
 *   benar-benar dipakai di masuk_rp/pakai_rp (dengan `dariSj = false`), bukan
 *   jatuh ke harga master hari ini.
 */
export function rincianVendorPosisiFifo(p: PosisiVendorFifoInput): HasilRincianVendorPosisi {
  const cadangan = p.hargaCadangan !== null && p.hargaCadangan > 0 ? p.hargaCadangan : 0
  const cadanganAda = cadangan > 0

  const buatHidup = (l: LapisanVendor, qty: number): LapisanHidupVendor => {
    const vendor = l.vendor || TIDAK_TERCATAT
    if (l.hargaKecil !== null && l.hargaKecil > 0) {
      return { qty, harga: l.hargaKecil, adaHarga: true, vendor, dariSj: l.dariSj }
    }
    return { qty, harga: cadangan, adaHarga: cadanganAda, vendor, dariSj: false }
  }

  const layers: LapisanHidupVendor[] = []

  // 1. Saldo awal: lapisan sebelum periode terbaru dulu sampai menutup saldoAwal.
  if (p.saldoAwal > EPS) {
    let sisa = p.saldoAwal
    const awal: LapisanHidupVendor[] = []
    for (const l of p.lapisanAwalTerbaruDulu) {
      if (sisa <= EPS) break
      const ambil = Math.min(l.qty, sisa)
      if (ambil <= EPS) continue
      awal.unshift(buatHidup(l, ambil))
      sisa -= ambil
    }
    if (sisa > EPS) {
      awal.unshift({ qty: sisa, harga: cadangan, adaHarga: cadanganAda, vendor: TIDAK_TERCATAT, dariSj: false })
    }
    layers.push(...awal)
  }

  // 2. Barang masuk periode, lalu kurangi penolakan drop-ship dari lapisan masuk terbaru.
  const masukLayers: LapisanHidupVendor[] = p.lapisanMasuk
    .filter((l) => l.qty > EPS)
    .map((l) => buatHidup(l, l.qty))
  let tolak = Math.max(p.tolakQty, 0)
  for (let i = masukLayers.length - 1; i >= 0 && tolak > EPS; i--) {
    const ambil = Math.min(masukLayers[i].qty, tolak)
    masukLayers[i].qty -= ambil
    tolak -= ambil
  }
  const masukHidup = masukLayers.filter((l) => l.qty > EPS)
  const masukMap = new Map<string, RincianVendorAkumulasi>()
  for (const l of masukHidup) {
    tambahAkumulasi(masukMap, l.vendor, l.qty, l.qty * l.harga, l.adaHarga, l.dariSj)
  }
  layers.push(...masukHidup)

  // 3. Mutasi lain positif = lapisan harga cadangan di akhir.
  if (p.mutasiLain > EPS) {
    layers.push({ qty: p.mutasiLain, harga: cadangan, adaHarga: cadanganAda, vendor: TIDAK_TERCATAT, dariSj: false })
  }

  // 4. Konsumsi lapisan tertua dulu untuk total keluar, lalu alokasi proporsional ke pakai.
  const pakaiMap = new Map<string, RincianVendorAkumulasi>()
  const pakaiQty = Math.max(p.pakai, 0)
  const lainKeluar = p.mutasiLain < -EPS ? -p.mutasiLain : 0
  const keluarQty = pakaiQty + Math.max(p.waste, 0) + lainKeluar

  if (pakaiQty > EPS && keluarQty > EPS) {
    const keluarMap = new Map<string, RincianVendorAkumulasi>()
    let butuh = keluarQty
    while (butuh > EPS && layers.length > 0) {
      const head = layers[0]
      const ambil = Math.min(head.qty, butuh)
      tambahAkumulasi(keluarMap, head.vendor, ambil, ambil * head.harga, head.adaHarga, head.dariSj)
      head.qty -= ambil
      butuh -= ambil
      if (head.qty <= EPS) layers.shift()
    }
    if (butuh > EPS) {
      tambahAkumulasi(keluarMap, TIDAK_TERCATAT, butuh, butuh * cadangan, cadanganAda, false)
    }

    const rasio = pakaiQty / keluarQty
    for (const [vendor, v] of keluarMap) {
      tambahAkumulasi(pakaiMap, vendor, v.qty * rasio, v.nilai * rasio, v.adaHarga, v.dariSj, v.qtyBerharga * rasio)
    }
  }

  return { masuk: masukMap, pakai: pakaiMap }
}

/** Menggabungkan rincian vendor beberapa outlet (mode Semua Outlet) ke satu peta per vendor. */
export function gabungRincianVendor(
  daftar: Map<string, RincianVendorAkumulasi>[]
): Map<string, RincianVendorAkumulasi> {
  const out = new Map<string, RincianVendorAkumulasi>()
  for (const m of daftar) {
    for (const [vendor, v] of m) {
      tambahAkumulasi(out, vendor, v.qty, v.nilai, v.adaHarga, v.dariSj, v.qtyBerharga)
    }
  }
  return out
}
