import type { PesananApp } from '@/lib/appRetail/pesananTertahan'
import type { OutletApp } from '@/lib/appRetail/kesiapanOutlet'
import type { Voucher } from '@/lib/appRetail/voucher'
import type { MenuRingkas, RingkasanAppRetail, RingkasanVoucher, TutupAktif } from '@/lib/appRetail/muatData'

export type { PesananApp, OutletApp, Voucher, MenuRingkas, RingkasanAppRetail, RingkasanVoucher, TutupAktif }

/** Rentang waktu [dariIso, sampaiIso) dalam ISO UTC (batas hari WIB). */
export interface RentangIso {
  dariIso: string
  sampaiIso: string
}

/** Baris antrean "Perlu dikembalikan" — sengaja TANPA identitas pelanggan. */
export interface RefundPerluHermes {
  order_id: string
  order_number: number | null
  outlet_id: string
  nominal: number
  dibuat_pada: string
}

export interface OutletNama {
  id: string
  name: string
  type: string | null
}

/** Bahan layar Outlet Aplikasi (lib/appRetail/muatData.ts muatOutletAppDasar + muatPengamanOutletApp). */
export interface DataOutletApp {
  outlets: OutletApp[]
  jumlahMenuTayang: number | null
  tutupAktif: TutupAktif[]
  menuAplikasi: MenuRingkas[]
  daftarHabis: Record<string, string[]>
  menitPesanTerakhir: number
}

/** Bahan layar Voucher Aplikasi (lib/appRetail/muatData.ts muatDataVoucherApp). */
export interface DataVoucherApp {
  vouchers: Voucher[]
  ringkasan: RingkasanVoucher[]
  menu: MenuRingkas[]
}

export interface KonteksAppRetail {
  hariIni: string
  sekarang: Date
  /** Kartu halaman Ringkasan App Retail untuk satu rentang. */
  ringkasan(r: RentangIso): Promise<RingkasanAppRetail>
  /** Pesanan aplikasi (sales_source='app') dalam rentang — semua baris, tanpa batas 500 layar. */
  pesanan(r: RentangIso): Promise<PesananApp[]>
  /** Antrean refund berstatus 'perlu' saat ini (tab "Perlu dikembalikan"). */
  refundPerlu(): Promise<RefundPerluHermes[]>
  /** app_pengaturan.menit_tertahan (bawaan 10, sama dengan halaman Pesanan). */
  menitTertahan(): Promise<number>
  /** Nama outlet untuk label (termasuk outlet yang sudah tidak melayani aplikasi). */
  namaOutlet(): Promise<OutletNama[]>
  outletApp(): Promise<DataOutletApp>
  voucher(): Promise<DataVoucherApp>
}
