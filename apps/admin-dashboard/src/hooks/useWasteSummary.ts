'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { PeriodFilterValue } from '@/lib/types'
import type { WasteSummaryRow } from '@/lib/wasteMetrics'
import { isTestOutlet, TEST_OUTLET_ID } from '@/lib/outletFilters'

// Hasil RPC kena cap 1.000 baris PostgREST (November 2026 sudah >1.000 baris
// sebulan). Diambil per halaman sampai habis dengan urutan unik — grain RPC =
// satu baris per (outlet, bahan, alasan, tanggal). `truncated` hanya true bila
// batas pengaman MAX_PAGES tersentuh.
const PAGE_SIZE = 1000
const MAX_PAGES = 50

/**
 * Agregat waste APPROVED dari get_waste_summary_v2 (owner/admin only).
 * Hasilnya sudah di-roll up di server per outlet×bahan×reason×tanggal, tapi
 * TETAP bisa kena cap 1.000 baris PostgREST untuk rentang yang cukup panjang
 * — lihat `truncated` di return value.
 *
 * `rangeOverride` dipakai untuk menarik periode pembanding (previousRange)
 * tanpa menyentuh filter global.
 */
export function useWasteSummary(
  filter: PeriodFilterValue,
  opts?: { rangeOverride?: { from: string; to: string } }
) {
  const supabase = createClient()
  const from = opts?.rangeOverride?.from ?? filter.from
  const to = opts?.rangeOverride?.to ?? filter.to

  const query = useQuery<{ rows: WasteSummaryRow[]; truncated: boolean }>({
    queryKey: ['waste_summary_v2', from, to, filter.outletId],
    staleTime: 2 * 60_000,
    queryFn: async () => {
      const raw: any[] = []
      let truncated = false
      for (let page = 0; ; page++) {
        if (page >= MAX_PAGES) {
          truncated = true
          break
        }
        const { data, error } = await supabase
          .rpc('get_waste_summary_v2', { p_from: from, p_to: to })
          .order('tanggal', { ascending: true })
          .order('outlet_id', { ascending: true })
          .order('bahan_baku_id', { ascending: true })
          .order('reason', { ascending: true })
          .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1)
        if (error) throw error
        const batch = data ?? []
        raw.push(...batch)
        if (batch.length < PAGE_SIZE) break
      }
      let rows: WasteSummaryRow[] = raw
        .filter((r: any) => r.outlet_id !== TEST_OUTLET_ID && !isTestOutlet(r.outlet_id))
        .map((r: any) => ({
          outlet_id: r.outlet_id as string,
          outlet_name: r.outlet_name as string,
          bahan_baku_id: r.bahan_baku_id as string,
          bahan_nama: r.bahan_nama as string,
          reason: r.reason as string,
          tanggal: r.tanggal as string,
          qty: Number(r.qty),
          qty_kecil: Number(r.qty_kecil),
          satuan_kecil: r.satuan_kecil as string,
          hpp_kecil: Number(r.hpp_kecil),
          nilai: Number(r.nilai),
          jumlah_insiden: Number(r.jumlah_insiden),
        }))
      if (filter.outletId !== 'all') rows = rows.filter((r) => r.outlet_id === filter.outletId)
      return { rows, truncated }
    },
  })

  return {
    rows: query.data?.rows ?? [],
    truncated: query.data?.truncated ?? false,
    loading: query.isLoading,
    error: query.error ? (query.error as Error).message : null,
  }
}
