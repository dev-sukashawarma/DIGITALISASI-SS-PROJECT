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

/**
 * Lapisan barang masuk, urut seperti `baris`. Harga = harga surat jalan bila
 * wajar terhadap harga efektif tanggal baris itu (rasio <= 3x), selain itu harga
 * efektif tanggal itu, selain itu null (dinilai cadangan & ditandai perkiraan).
 */
export function susunLapisanMasuk(baris: BarisMasuk[], hargaEfektif: Map<string, number | null>): Lapisan[] {
  return baris.map((b) => {
    const efektif = hargaEfektif.get(kunciHarga(b.outlet_id, b.bahan_baku_id, tanggalWib(b.created_at))) ?? null
    const sj = hargaKecilWajar(b.hargaSjKecil, efektif ?? 0)
    return { qty: b.qty, hargaKecil: sj ?? (efektif !== null && efektif > 0 ? efektif : null) }
  })
}

/**
 * Harga cadangan per satuan kecil. Harga efektif (kiriman terakhir) dibagi
 * faktor satuan HARI INI oleh DB, jadi salah untuk bahan yang ganti satuan
 * sesudah kirimannya; bila tak wajar terhadap master hari ini (>3x), pakai master.
 */
export function hargaCadanganKecil(efektifKecil: number | null, masterKecil: number): number | null {
  const wajar = hargaKecilWajar(efektifKecil, masterKecil)
  if (wajar !== null) return wajar
  return masterKecil > 0 ? masterKecil : null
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
