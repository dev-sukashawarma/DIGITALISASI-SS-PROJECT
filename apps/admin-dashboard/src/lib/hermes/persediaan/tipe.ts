import type { NilaiPersediaanRow } from '@/lib/persediaan/nilaiPersediaan'
import type { ItemSelisihOpname, OpnameSelisih } from '@/lib/persediaan/selisihOpname'

export interface LokasiSelisihOpname {
  id: string
  name: string
  type: string | null
}

export interface DataSelisihOpnamePeriode {
  /** Outlet yang dihitung (tanpa outlet tes & outlet Persiapan). */
  outlets: LokasiSelisihOpname[]
  opname: OpnameSelisih[]
  items: ItemSelisihOpname[]
  /** Nama bahan per id (label saja). */
  namaBahan: Record<string, string>
}

export interface KonteksPersediaan {
  hariIni: string
  /** Baris view nilai_persediaan_spv = layar Nilai Persediaan (app Stok). */
  nilai(): Promise<NilaiPersediaanRow[]>
  /** Opname finalized dalam rentang + nilai Rupiah selisih per item (aturan Jurnal "Pantau Semua Cabang"). */
  selisihOpname(rentang: { dari: string; sampai: string }): Promise<DataSelisihOpnamePeriode>
}
