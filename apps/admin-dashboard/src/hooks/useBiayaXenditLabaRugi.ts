'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase'
import { ambilBiayaXenditHarian } from '@/lib/labaRugi/biayaXendit'

/**
 * Biaya Xendit pesanan website per outlet per tanggal untuk Laba Rugi.
 * Pemanggil tanpa hak baca data Xendit tetap mendapat estimasi tarif.
 */
export function useBiayaXenditLabaRugi(filter: { from: string; to: string; outletId?: string }) {
  const supabase = useMemo(() => createClient(), [])
  return useQuery({
    queryKey: ['biaya-xendit-laba-rugi', filter.from, filter.to, filter.outletId ?? 'all'],
    enabled: Boolean(filter.from && filter.to),
    queryFn: () => ambilBiayaXenditHarian(supabase as any, filter),
    staleTime: 60_000,
  })
}
