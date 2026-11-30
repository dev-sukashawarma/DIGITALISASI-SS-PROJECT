/**
 * Penyusun lapisan harga & penggabung nilai per outlet untuk Jurnal Rekonsiliasi.
 * Lihat nilaiPosisiFifo.ts untuk aturan penilaiannya.
 */
import { hargaKecilWajar } from '@/lib/stok/hargaSuratJalan'
import type { Lapisan, PosisiFifoNilai } from './nilaiPosisiFifo'

const FMT_WIB = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })

/** Tanggal WIB (YYYY-MM-DD) sebuah waktu ISO. */
export function tanggalWib(iso: string): string {
  return FMT_WIB.format(new Date(iso))
}

/** Kunci peta harga efektif: outlet|bahan|tanggal WIB. */
export function kunciHarga(outletId: string, bahanId: string, tanggal: string): string {
  return `${outletId}|${bahanId}|${tanggal}`
}

export interface BarisMasuk {
  /** Qty satuan kecil (sudah dinormalisasi), positif. */
  qty: number
  created_at: string
  outlet_id: string
  bahan_baku_id: string
  /** Harga per satuan kecil dari nilai dokumen surat jalan; null bila bukan SJ / tanpa harga. */
  hargaSjKecil: number | null
}

/** Harga acuan per satuan kecil; `perkiraan` = bukan harga terkunci (mis. master hari ini). */
export interface HargaAcuan {
  harga: number | null
  perkiraan: boolean
}

/**
 * Lapisan barang masuk, urut seperti `baris`. Harga = harga surat jalan bila
 * wajar terhadap harga efektif tanggal baris itu (rasio <= 3x), selain itu harga
 * efektif tanggal itu (membawa status perkiraannya), selain itu null.
 */
export function susunLapisanMasuk(baris: BarisMasuk[], hargaEfektif: Map<string, HargaAcuan>): Lapisan[] {
  return baris.map((b) => {
    const acuan = hargaEfektif.get(kunciHarga(b.outlet_id, b.bahan_baku_id, tanggalWib(b.created_at)))
    const efektif = acuan?.harga ?? null
    const sj = hargaKecilWajar(b.hargaSjKecil, efektif ?? 0)
    if (sj !== null) return { qty: b.qty, hargaKecil: sj }
    if (efektif !== null && efektif > 0) {
      return acuan?.perkiraan ? { qty: b.qty, hargaKecil: efektif, perkiraan: true } : { qty: b.qty, hargaKecil: efektif }
    }
    return { qty: b.qty, hargaKecil: null }
  })
}

/** Sumber harga_bahan_efektif yang TIDAK terkunci (ikut berubah oleh PO berikutnya / tak ada). */
const SUMBER_TIDAK_TERKUNCI = new Set(['master_sekarang', 'tidak_ada'])

/**
 * Penolakan drop-ship hanya mengurangi barang masuk yang SUDAH tercatat di periode
 * (sisi qty menjepit ke 0); sisi Rupiah wajib memakai jumlah yang sama.
 */
export function kurangiTolak(masukSaatIni: number, tolak: number): { masuk: number; diterapkan: number } {
  const diterapkan = Math.min(Math.max(masukSaatIni, 0), Math.max(tolak, 0))
  return { masuk: masukSaatIni - diterapkan, diterapkan }
}

/**
 * Harga cadangan per satuan kecil dari harga_bahan_efektif. Harga efektif dibagi
 * faktor satuan HARI INI oleh DB, jadi salah untuk bahan yang ganti satuan sesudah
 * kirimannya; bila tak wajar terhadap master hari ini (>3x), pakai master. Harga
 * yang berasal dari master hari ini (sumber master_sekarang, atau jatuh ke master)
 * tidak terkunci -> `perkiraan`.
 */
export function hargaCadanganKecil(efektifKecil: number | null, sumber: string | null, masterKecil: number): HargaAcuan {
  const wajar = hargaKecilWajar(efektifKecil, masterKecil)
  if (wajar !== null) return { harga: wajar, perkiraan: sumber === null || SUMBER_TIDAK_TERKUNCI.has(sumber) }
  return { harga: masterKecil > 0 ? masterKecil : null, perkiraan: true }
}

export interface GabunganNilai {
  saldoAwalRp: number
  masukRp: number
  pakaiRp: number
  wasteRp: number
  mutasiLainRp: number
  stokSistemRp: number
  /** Stok sistem hanya outlet yang opname bahan ini; null bila tak ada. */
  stokSistemTerhitungRp: number | null
  stokFisikRp: number | null
  selisihRp: number
  hargaLapisanKecil: number | null
  perkiraanQty: number
}

/** Mode Semua Outlet: nilai tiap outlet dijumlahkan (lapisan tidak dicampur antar outlet). */
export function jumlahkanNilaiPosisi(list: { nilai: PosisiFifoNilai; stokSistemQty: number }[]): GabunganNilai {
  const g: GabunganNilai = {
    saldoAwalRp: 0,
    masukRp: 0,
    pakaiRp: 0,
    wasteRp: 0,
    mutasiLainRp: 0,
    stokSistemRp: 0,
    stokSistemTerhitungRp: null,
    stokFisikRp: null,
    selisihRp: 0,
    hargaLapisanKecil: null,
    perkiraanQty: 0,
  }
  let qty = 0
  let hargaPertama: number | null = null
  for (const { nilai: n, stokSistemQty } of list) {
    g.saldoAwalRp += n.saldoAwalRp
    g.masukRp += n.masukRp
    g.pakaiRp += n.pakaiRp
    g.wasteRp += n.wasteRp
    g.mutasiLainRp += n.mutasiLainRp
    g.stokSistemRp += n.stokSistemRp
    g.selisihRp += n.selisihRp
    g.perkiraanQty += n.perkiraanQty
    if (n.stokFisikRp !== null) {
      g.stokFisikRp = (g.stokFisikRp ?? 0) + n.stokFisikRp
      g.stokSistemTerhitungRp = (g.stokSistemTerhitungRp ?? 0) + n.stokSistemRp
    }
    qty += stokSistemQty
    if (hargaPertama === null && n.hargaLapisanKecil !== null) hargaPertama = n.hargaLapisanKecil
  }
  g.hargaLapisanKecil = qty > 0.0001 ? g.stokSistemRp / qty : hargaPertama
  g.perkiraanQty = Math.round(g.perkiraanQty * 10000) / 10000
  return g
}
