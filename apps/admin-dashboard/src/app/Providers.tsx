'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, createSupabaseBrowserClient } from '@suka/auth'
import type { OutletStaffProfile } from '@suka/auth'
import { Toaster } from 'sonner'

import { RoleProvider } from '@/components/layout/RoleContext'
import { BrandProvider } from '@/components/BrandContext'
import { GlobalDialogs } from '@/components/GlobalDialogs'
import NextTopLoader from 'nextjs-toploader'

export function Providers({
  children,
  initialStaff = null,
}: {
  children: React.ReactNode
  initialStaff?: OutletStaffProfile | null
}) {
  const pathname = usePathname()
  const [supabase] = useState(() => createSupabaseBrowserClient())
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 5 * 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  )

  // Halaman OAuth consent (/oauth/authorize) mengelola login & verifikasi role sendiri
  // agar klien ChatGPT/Claude tidak terlempar ke Portal saat belum ada sesi SSO.
  if (pathname?.startsWith('/oauth/')) {
    return <>{children}</>
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider supabase={supabase} initialStaff={initialStaff}>
        <RoleProvider>
          <BrandProvider>
            <NextTopLoader color="#ea580c" showSpinner={false} />
            {children}
            <Toaster richColors position="top-center" />
            <GlobalDialogs />
          </BrandProvider>
        </RoleProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
