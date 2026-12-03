'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@suka/auth'
import { AppLayout } from '@/components/layout/AppLayout'
import { ThresholdPage } from '@/components/settings/ThresholdPage'
import { Skeleton } from '@suka/design-system'

export default function ThresholdSettingsPage() {
  const { outletStaff, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && outletStaff && outletStaff.role !== 'admin' && outletStaff.role !== 'developer') {
      router.replace('/dashboard')
    }
  }, [loading, outletStaff, router])

  if (loading) {
    return (
      <AppLayout>
        <div className="p-6 space-y-4 max-w-5xl mx-auto">
          <Skeleton className="h-10 w-64 rounded-xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </AppLayout>
    )
  }

  if (!outletStaff || (outletStaff.role !== 'admin' && outletStaff.role !== 'developer')) {
    return null
  }

  return (
    <AppLayout>
      <ThresholdPage />
    </AppLayout>
  )
}
