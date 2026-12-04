import type { ItemHppLayar } from '@/lib/hpp/layarHpp'
import type { BarisPapanTarget } from '@/lib/target/papanTarget'

export interface HariPapanTarget {
  tanggal: string
  /** Baris papan Target Penjualan untuk hari itu (hanya outlet bertarget), urut persen tertinggi. */
  baris: BarisPapanTarget[]
}

export interface KonteksHppTarget {
  hariIni: string
  /**
   * Item tabel layar HPP (Resep › HPP) dengan hpp_override & channel_hpp yang BERLAKU
   * pada `tanggal` (riwayat per kunci menu_hpp_riwayat, aturan = menu_hpp_pada).
   */
  itemHpp(tanggal: string): Promise<ItemHppLayar[]>
  /** Papan Target Penjualan Harian (Ringkasan Bisnis), satu entri per tanggal dalam rentang. */
  papanTarget(dari: string, sampai: string): Promise<HariPapanTarget[]>
}
