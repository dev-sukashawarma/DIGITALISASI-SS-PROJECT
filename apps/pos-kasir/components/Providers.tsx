'use client'

import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
// SEMENTARA s/d 21 Des 2026: log Realtime level info (lacak badai join). Cabut setelah pelaku ketemu.
import '@/lib/realtimeLogInfoSementara'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Data freshness on order-sensitive views is handled by realtime channels,
            // so we can safely avoid redundant refetches for snappier navigation.
            staleTime: 60_000,
            gcTime: 5 * 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
            networkMode: 'always',
          },
          mutations: {
            networkMode: 'always',
          }
        },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      {
        // @types/react is duplicated across the monorepo root (v18) and this app (v19),
        // which makes @tanstack/react-query's root-resolved `children` prop type
        // (typed against the root's React 18 types) structurally incompatible with
        // this app's React 19 ReactNode. Cast narrowly here rather than touching
        // root/app dependency declarations, which is out of scope for this change.
        children as any
      }
    </QueryClientProvider>
  )
}
