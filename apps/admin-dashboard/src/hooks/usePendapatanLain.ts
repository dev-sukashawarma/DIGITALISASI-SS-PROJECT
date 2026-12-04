'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import type { PeriodFilterValue } from '@/lib/types'
import { ambilPendapatanLain } from '@/lib/pendapatanLain'

/**
 * Pendapatan Lain-lain pusat = Σ income_lainnya aktif dalam periode (tanggal WIB, inklusif).
 * Hanya untuk Laba Perusahaan; tidak pernah masuk laba outlet / bagi hasil mitra.
 * RLS: hanya owner/admin/admin_finance/developer yang bisa membaca (selain itu = 0).
 */
export function usePendapatanLain(filter: PeriodFilterValue, enabled: boolean) {
  const supabase = useMemo(() => createClient(), [])
  return useQuery({
    queryKey: ['pendapatan_lain', filter.from, filter.to],
    enabled,
    queryFn: () => ambilPendapatanLain(supabase, filter.from, filter.to),
  })
}
