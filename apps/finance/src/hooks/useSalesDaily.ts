'use client'
import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { SalesSummaryRow, PeriodFilterValue } from '@/lib/types'
import { periodCacheOptions, withPeriodCache } from '@/lib/periodCache'
import { ambilPenjualanHarian } from '@/lib/sales/ambilPenjualanHarian'

// Ringkasan harian per outlet × sumber langsung dari view DB `sales_daily_scoped`.
// Sangat cepat karena dihitung langsung di database menggunakan covering & functional indexes.
export function useSalesDaily(filter: PeriodFilterValue, outlets?: { id: string; name: string }[], options?: { enabled?: boolean }) {
  const supabase = createClient()
  const queryKey = ['sales-daily', filter.from, filter.to, filter.outletId, filter.source] as const
  const query = useQuery<SalesSummaryRow[]>({
    queryKey: [...queryKey],
    ...periodCacheOptions(filter),
    enabled: (options?.enabled ?? true) && Boolean(filter.from && filter.to),
    queryFn: withPeriodCache(queryKey, filter, () => ambilPenjualanHarian(supabase, filter)),
  })

  // Resolusi nama outlet dari daftar yang sudah dimuat caller (useOutlets()).
  const rows = useMemo<SalesSummaryRow[]>(() => {
    const base = query.data ?? []
    if (!outlets || outlets.length === 0) return base
    const nameById = new Map(outlets.map((o) => [o.id, o.name]))
    return base.map((r) => ({
      ...r,
      outlet_name: nameById.get(r.outlet_id) ?? 'Outlet Tidak Dikenal',
    }))
  }, [query.data, outlets])

  return { rows, loading: query.isLoading, error: query.error ? (query.error as Error).message : null }
}

