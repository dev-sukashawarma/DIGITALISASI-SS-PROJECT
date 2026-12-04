// apps/admin-dashboard/src/hooks/useWaste.ts
'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { PeriodFilterValue } from '@/lib/types'
import { periodCacheOptions, withPeriodCache } from '@/lib/periodCache'
import { ambilWastePeriode, type WasteRow } from '@/lib/waste/ambilWastePeriode'

export type { WasteRow } from '@/lib/waste/ambilWastePeriode'

// Nilai waste APPROVED per outlet untuk rentang periode, dari get_waste_periode
// (scoped ke outlet yang boleh diakses pemanggil, sama pola dgn useHpp).
export function useWaste(filter: PeriodFilterValue) {
  const supabase = createClient()
  const queryKey = ['waste', filter.from, filter.to, filter.outletId] as const
  const query = useQuery<WasteRow[]>({
    queryKey: [...queryKey],
    ...periodCacheOptions(filter),
    queryFn: withPeriodCache(queryKey, filter, () => ambilWastePeriode(supabase, filter)),
  })
  return { rows: query.data ?? [], loading: query.isLoading, error: query.error ? (query.error as Error).message : null }
}
