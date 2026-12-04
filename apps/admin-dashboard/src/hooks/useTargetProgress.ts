'use client'
import { useEffect } from 'react'
import { createSupabaseBrowserClient } from '@suka/auth'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { createThrottledRefresher } from '@/lib/realtimeThrottle'
import { ambilProgressTarget, type TargetProgressRow } from '@/lib/target/papanTarget'

export type { TargetProgressRow }

/**
 * Progress target harian semua outlet (untuk dashboard owner).
 * Realtime: refetch tiap ada perubahan tabel `orders` / `daily_sales_targets`.
 */
export function useTargetProgress(from?: string, to?: string) {
  const supabase = createSupabaseBrowserClient()
  const queryClient = useQueryClient()

  const { data: rows = [], isLoading: loading, refetch } = useQuery<TargetProgressRow[]>({
    queryKey: ['target_progress_global', from, to],
    // Pemuatan dipindah ke lib/target/papanTarget.ts (dipakai juga alat Hermes target_harian).
    queryFn: () => ambilProgressTarget(supabase, from, to),
    staleTime: 15000,
    // Cadangan bila realtime putus; pemicu utama tetap event `orders`.
    refetchInterval: 120_000,
  })

  useEffect(() => {
    // Debounce 500 ms lama menyala di hampir setiap order (19 outlet). Kini
    // maks. sekali per 15 detik, dan ditunda saat tab tersembunyi.
    const refresher = createThrottledRefresher(() => {
      queryClient.invalidateQueries({ queryKey: ['target_progress_global'] })
    }, 15_000)
    const scheduleRefetch = () => refresher.trigger()

    const channelName = 'owner-target-progress'
    const existing = supabase.getChannels().find((c) => c.topic === `realtime:${channelName}`)
    if (existing) supabase.removeChannel(existing)

    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, scheduleRefetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_sales_targets' }, scheduleRefetch)
      .subscribe()

    return () => {
      refresher.dispose()
      supabase.removeChannel(channel)
    }
  }, [supabase, queryClient])

  return { rows, loading, refetch }
}
