import type { ExpenseRow } from '@/lib/expenseRow'
import type { FilterLabaRugi, InputLabaRugi } from '@/lib/labaRugi/hitung'
import type { ProfitScope } from '@/lib/outletOwnership'

export interface OutletNama { id: string; name: string; type: string }
export interface PoBaris {
  nomorPo: string
  supplier: string
  tanggalPo: string
  status: string
  nilaiPesan: number
  nilaiTerima: number
  jatuhTempo: string | null
  statusBayar: string
}
/** Setoran tercatat (cash_transaction source_type='cash_deposit'). Tanpa proof_url/note. */
export interface SetoranBaris { outletId: string | null; nominal: number; tanggalJual: string | null; occurredAt: string; jenis: string | null }
export interface ShiftBaris { outletId: string; mulai: string; status: string; seharusnya: number; fisik: number; selisih: number; kasir: string | null }

export interface InvestasiMitra {
  outletId: string
  nilaiInvestasi: number
  omzetHistoris: number
  transferHistoris: number
  managementFeeLama: number
  bagiHasilLama: number
  /** Riwayat transfer bagi hasil (bulan = YYYY-MM-DD). Dipakai menentukan BEP. */
  transfers: { bulan: string; nominal: number }[]
}

/** Total gaji per outlet (agregat, tanpa data per orang). Sumber = ringkasan payroll HR. */
export interface GajiOutletRingkas {
  outlet: string
  jumlah_karyawan: number
  total_gaji: number
  gaji_crew: number
  alokasi_manajer: number
  status: 'draft' | 'finalized' | 'partial' | 'empty'
  slip_draft: number
  slip_final: number
}

export interface RingkasanGajiOutlet {
  status: 'draft' | 'finalized' | 'partial' | 'empty'
  total_gaji: number
  slip_draft: number
  slip_final: number
  per_outlet: GajiOutletRingkas[]
}

export interface KonteksFinance {
  hariIni: string
  outlets(): Promise<OutletNama[]>
  purchaseOrders(): Promise<PoBaris[]>
  pengeluaran(dari: string, sampai: string): Promise<ExpenseRow[]>
  setoran(dari: string, sampai: string): Promise<SetoranBaris[]>
  shift(dari: string, sampai: string): Promise<ShiftBaris[]>
  investasiMitra(): Promise<InvestasiMitra[]>
  ringkasanGajiOutlet(dari: string, sampai: string): Promise<RingkasanGajiOutlet>
  /** Bahan mentah Laba Rugi = data yang sama dengan layar (lib/labaRugi/muatServer.ts). */
  labaRugi(p: { scope: ProfitScope; filter: FilterLabaRugi }): Promise<InputLabaRugi>
}
