import type { MitraRealtimeBepItem } from '@/lib/server/mitraBep'
import type { FilterLabaRugi, InputLabaRugi } from '@/lib/labaRugi/hitung'

export interface OutletMitra {
  id: string
  name: string
  is_active: boolean
  status: string | null
}

export interface KonteksMitra {
  hariIni: string
  /** Outlet kemitraan = daftar kartu Kelola Mitra (idOutletKemitraan). */
  outlets(): Promise<OutletMitra[]>
  /** ROI/BEP per outlet = getMitraRealtimeBepBreakdown (kartu Kelola Mitra & Dashboard Mitra). */
  bep(outletIds: string[]): Promise<Record<string, MitraRealtimeBepItem>>
  /** Bahan Laba Rugi cakupan mitra = layar Laba Rugi Mitra. */
  labaRugi(filter: FilterLabaRugi): Promise<InputLabaRugi>
}
