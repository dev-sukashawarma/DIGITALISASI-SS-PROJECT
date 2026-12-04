// Konteks domain finance tahap 2 (ringkasan_bisnis & kas_saldo).
// Angka = fungsi yang sama dengan layarnya; lihat server/finance2Sumber.ts.
import type { InputKpiRingkasan } from '@/lib/ringkasanBisnis/kpi'
import type { LokasiKasPusat } from '@/lib/kas/saldoKasPusat'
import type { AntreanApproval } from '@/lib/kas/antreanApproval'

export interface OutletRingkasan { id: string; name: string; type: string }

export interface BarisPeringkatOutlet {
  outlet_id: string
  outlet_name: string
  omzet: number
  orders: number
  aov: number
  deltaPct: number | null
  total_qty: number
}

type BarisKpiRingkasan = InputKpiRingkasan['rows'][number]

/** Angka halaman Ringkasan Bisnis (= props OwnerDashboardView dari lib/server/ringkasanBisnis.ts). */
export interface DataRingkasan
  extends Omit<InputKpiRingkasan, 'rows' | 'prevRows' | 'menuRows' | 'prevMenuRows'> {
  curKpiRows: BarisKpiRingkasan[]
  prevKpiRows: BarisKpiRingkasan[]
  menuRows: { name: string; qty: number; revenue: number }[]
  prevMenuRows?: { name: string; qty: number; revenue: number }[]
  leaderboard: BarisPeringkatOutlet[]
  curHoFeeDeduction: number
  opexAcuanLabaRugi: boolean
  buyOneGetOne?: { transactions: number; giftUnits: number }
  lastUpdated?: string
  comparisonUnavailable?: boolean
}

export interface SaldoKasKecilOutlet {
  outletId: string
  nama: string
  /** null = snapshot gagal dibaca (bukan nol). */
  saldo: number | null
  shiftAktif: boolean
  dihitungPada: string | null
}

export interface KonteksFinance2 {
  hariIni: string
  /** Outlet yang bisa dipilih di filter Ringkasan Bisnis (tanpa tes & Persiapan). */
  outlets(): Promise<OutletRingkasan[]>
  /** Ringkasan Bisnis untuk satu rentang; outletId 'all' = semua cabang + SS Online. */
  ringkasanBisnis(filter: { from: string; to: string; outletId: string }): Promise<DataRingkasan>
  /** Lokasi kas pusat aktif ber-grup (= kartu halaman Rekening & Mutasi app finance). */
  kasPusat(): Promise<LokasiKasPusat[]>
  /** Saldo petty cash terkini per outlet operasional (= Laporan Petty Cash app finance). */
  saldoKasKecil(): Promise<SaldoKasKecilOutlet[]>
  /** Pekerjaan menunggu admin finance (= Hub Approval app finance). */
  antreanApproval(): Promise<AntreanApproval>
}
