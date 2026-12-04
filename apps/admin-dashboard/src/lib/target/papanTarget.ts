/**
 * Papan "Target Penjualan Harian" (DailyTargetBoard di Ringkasan Bisnis).
 *
 * Isi berkas ini dipindah apa adanya dari `hooks/useTargetProgress.ts` (pemuatan)
 * dan `components/DailyTargetBoard.tsx` (penyaringan & penggabungan omzet), supaya
 * layar dan alat Hermes `target_harian` memakai satu sumber aturan. Jangan
 * menambah rumus di sini tanpa mengubah layarnya juga — keduanya memanggil fungsi ini.
 */
import { isTargetProgressOutletVisible } from '@/lib/targetProgressFilter'
import { outletTampilDiPeriode, type StatusTutupOutlet } from '@/lib/outletTutup'
import { fetchAllPages } from '@/lib/fetchAllPages'
import type { SalesSummaryRow } from '@/lib/types'

export interface TargetProgressRow {
  outlet_id: string
  outlet_name: string
  target_amount: number
  omzet_today: number
  date_value?: string
}

export interface OpsiAmbilProgress {
  /** Lempar galat alih-alih mengembalikan daftar kosong (layar diam; Hermes wajib tahu). */
  lemparGalat?: boolean
  /** Tarik semua halaman (rentang panjang bisa > 1.000 baris outlet x tanggal). */
  semuaHalaman?: boolean
}

function petakan(data: any[]): TargetProgressRow[] {
  return (data ?? [])
    .filter((r: any) => isTargetProgressOutletVisible(r))
    .map((r: any) => ({
      outlet_id: r.outlet_id,
      outlet_name: r.outlet_name,
      target_amount: Number(r.target_amount) || 0,
      omzet_today: Number(r.omzet_today) || 0,
      date_value: r.date_value || new Date().toISOString().split('T')[0],
    }))
}

/**
 * Progress target per outlet. Dengan rentang → RPC `get_daily_target_progress_range`
 * (satu baris per outlet x tanggal), tanpa rentang → view `daily_target_progress_scoped`.
 */
export async function ambilProgressTarget(
  supabase: any,
  from?: string,
  to?: string,
  opsi: OpsiAmbilProgress = {},
): Promise<TargetProgressRow[]> {
  const bangun = () =>
    from && to
      ? supabase.rpc('get_daily_target_progress_range', { p_start_date: from, p_end_date: to })
      : supabase.from('daily_target_progress_scoped').select('*')

  if (opsi.semuaHalaman) {
    // Urutan deterministik untuk paginasi: (tanggal, outlet_id) unik per baris RPC.
    const data = await fetchAllPages<any>(() =>
      from && to
        ? bangun().order('date_value', { ascending: false }).order('outlet_name').order('outlet_id')
        : bangun().order('outlet_name').order('outlet_id'),
    )
    return petakan(data)
  }

  const { data, error } = await bangun().order('outlet_name')
  if (error && opsi.lemparGalat) throw new Error(error.message)
  return petakan(data ?? [])
}

export interface StatusOutletPapan extends StatusTutupOutlet {
  id: string
}

export interface ParamPapanTarget {
  rows: TargetProgressRow[]
  /** Daftar outlet (useOutlets) untuk menyembunyikan outlet yang tutup sebelum bulan periode. */
  daftarOutlet: StatusOutletPapan[]
  /** Awal periode filter (atau hari ini bila tanpa filter). */
  periodeMulai: string
  /** filter.outletId dari layar; 'all' / undefined = semua. */
  outletIdFilter?: string
  /** Layar sedang menerima filter periode (Ringkasan Bisnis selalu ya). */
  adaFilter: boolean
  isMoreThanOneDay: boolean
  localOutletFilter?: string
  kpiRows?: SalesSummaryRow[]
}

export type BarisPapanTarget = TargetProgressRow & { pct: number }

export function susunPapanTarget(p: ParamPapanTarget): {
  rowsTampil: TargetProgressRow[]
  withTarget: BarisPapanTarget[]
  achieved: number
} {
  // Target harian sempat terus dibuat untuk outlet yang sudah tutup (Rp 5 jt,
  // capaian 0%). Outlet yang tutup sebelum bulan periode ini disaring keluar.
  const statusById = new Map(p.daftarOutlet.map((o) => [o.id, o]))
  const rowsTampil = p.rows.filter((r) => {
    const o = statusById.get(r.outlet_id)
    return !o || outletTampilDiPeriode(o, p.periodeMulai)
  })

  let baseRows = rowsTampil
  if (p.adaFilter && p.outletIdFilter !== 'all') {
    baseRows = baseRows.filter((r) => r.outlet_id === p.outletIdFilter)
  } else if (p.isMoreThanOneDay && p.localOutletFilter && p.localOutletFilter !== 'all') {
    baseRows = baseRows.filter((r) => r.outlet_id === p.localOutletFilter)
  }

  const mergedRows = baseRows.map((r) => {
    let currentOmzet = r.omzet_today
    if (!p.isMoreThanOneDay && p.kpiRows) {
      const outletKpiRows = p.kpiRows.filter((k) => k.outlet_id === r.outlet_id)
      if (outletKpiRows.length > 0) {
        // Basis Omzet Kotor — konsisten dengan historical_daily_targets, multi-day RPC, dan Kartu 1
        currentOmzet = outletKpiRows.reduce(
          (sum, k) => sum + (Number(k.omzet) || 0) + (Number(k.total_deductions) || 0),
          0,
        )
      } else if (p.adaFilter) {
        currentOmzet = 0
      }
    }
    return { ...r, omzet_today: currentOmzet }
  })

  const withTarget = mergedRows
    .filter((r) => r.target_amount > 0)
    .map((r) => ({ ...r, pct: r.target_amount > 0 ? (r.omzet_today / r.target_amount) * 100 : 0 }))
    .sort((a, b) => {
      if (p.isMoreThanOneDay && a.date_value && b.date_value) {
        const dateDiff = new Date(b.date_value).getTime() - new Date(a.date_value).getTime()
        if (dateDiff !== 0) return dateDiff
      }
      return b.pct - a.pct
    })

  return { rowsTampil, withTarget, achieved: withTarget.filter((r) => r.pct >= 100).length }
}
