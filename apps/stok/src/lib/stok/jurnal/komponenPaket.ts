/**
 * Pemisahan komponen paket untuk tab "Pemakaian Bahan Tiap Menu" Jurnal Rekonsiliasi.
 *
 * Aturan sama dengan Laporan Penjualan (keputusan owner 23 Nov 2026): paket =
 * porsi makanan + porsi minuman komponennya. Slot yang SEMUA opsinya minuman
 * (tetap: "+ AQUA"; pilihan: Ice Tea / Orange Juice) dikeluarkan dari baris paket
 * dan dihitung sebagai porsi menu minuman itu sendiri. Jenis minuman pilihan
 * ditentukan `minumanPaket` (lib/laporanPenjualan/aggregate.ts) — satu sumber aturan.
 */
export { KATEGORI_MINUMAN } from '@/lib/laporanPenjualan/aggregate'

export interface SlotPaket {
  menu_item_id: string
  or_menu_item_id?: string | null
  quantity: number
}

/** Pisahkan slot paket: slot minuman (semua opsinya minuman) vs sisanya (makanan). */
export function bagiKomponenPaket(
  slots: SlotPaket[],
  isMinuman: (menuId: string) => boolean
): { makanan: SlotPaket[]; minuman: SlotPaket[] } {
  const makanan: SlotPaket[] = []
  const minuman: SlotPaket[] = []
  for (const s of slots) {
    const opsi = [s.menu_item_id, s.or_menu_item_id].filter((x): x is string => !!x)
    if (opsi.length > 0 && opsi.every(isMinuman)) minuman.push(s)
    else makanan.push(s)
  }
  return { makanan, minuman }
}
