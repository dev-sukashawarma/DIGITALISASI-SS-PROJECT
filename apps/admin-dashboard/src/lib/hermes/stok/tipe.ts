import type { BahanInfo, BarisStok } from '@/lib/sukaBot/alat/stok'
import type { OutletInfo } from '@/lib/sukaBot/alat/penjualan'

export interface SuratJalanItemRingkas {
  bahan: string
  satuan: string
  qty_dikirim: number
  qty_terima: number | null
  kondisi: string | null
  selisih: number | null
}

export interface SuratJalanRingkas {
  id: string
  outlet: string
  status: string
  tanggal: string | null
  item: SuratJalanItemRingkas[]
}

export interface AktivitasStokRingkas {
  outlet: string
  tanggal: string
  status: string
  tipe?: string
}

export interface WasteItemRingkas {
  bahan: string
  satuan: string
  total_qty: number
  frekuensi: number
  estimasi_kerugian: number
  faktor_dominan: string
}

export interface WasteOutletRingkas {
  outlet: string
  frekuensi: number
  total_qty: number
  estimasi_kerugian: number
}

export interface HasilWasteHermes {
  rentang_hari: number
  periode: { dari: string; sampai: string }
  /** Laporan APPROVED saja — sama dengan halaman Waste & Laba Rugi. */
  total_laporan: number
  total_estimasi_kerugian: number
  /** Laporan yang belum diputuskan: TIDAK masuk total di atas. */
  menunggu_persetujuan: { laporan: number; estimasi_kerugian: number }
  top_bahan: WasteItemRingkas[]
  top_outlet: WasteOutletRingkas[]
}

export interface WastePeriodeOutlet {
  outlet: string
  tipe: string
  laporan: number
  nilai_waste: number
}

export interface HasilWastePeriode {
  dari: string
  sampai: string
  total_laporan: number
  total_nilai_waste: number
  per_outlet: WastePeriodeOutlet[]
}

export interface KonteksStokHermes {
  hariIni: string
  outlets: OutletInfo[]
  daftarBahan: () => Promise<BahanInfo[]>
  barisStok: (bahanId: string) => Promise<BarisStok[]>
  suratJalan: (opts: { status?: string; limit?: number }) => Promise<SuratJalanRingkas[]>
  opname: (opts: { outlet?: string; hari: number; limit: number }) => Promise<AktivitasStokRingkas[]>
  permintaanBahan: (opts: { outlet?: string; hari: number; limit: number }) => Promise<AktivitasStokRingkas[]>
  waste: (opts: { outlet?: string; bahan?: string; dari: string; sampai: string; limit: number }) => Promise<Omit<HasilWasteHermes, 'rentang_hari'>>
  /** Waste APPROVED per outlet untuk rentang tanggal WIB. Rumus = RPC get_waste_periode (P&L). */
  wastePeriode: (opts: { dari: string; sampai: string }) => Promise<HasilWastePeriode>
}
