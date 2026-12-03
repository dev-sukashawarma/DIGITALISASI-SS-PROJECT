'use client'

import React from 'react'
import { SPVDashboard } from './SPVDashboard'
import { CrewDashboard } from './CrewDashboard'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { Skeleton } from '@suka/design-system'
import { ShieldAlert, ExternalLink } from 'lucide-react'

export function MonitoringPage() {
  const { outletStaff, loading } = useAuth()
  const { boundOutlets } = useOutletScope()

  if (loading) {
    return (
      <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-8 w-56 rounded-xl" />
          <Skeleton className="h-10 w-32 rounded-xl" />
        </div>
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    )
  }

  if (!outletStaff) {
    const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://app.sukashawarma.com'
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="bg-suka-surface border border-suka-border/60 rounded-2xl p-6 max-w-md w-full text-center space-y-4 shadow-[var(--shadow-card)]">
          <div className="size-12 rounded-2xl bg-suka-danger-soft text-suka-danger flex items-center justify-center mx-auto">
            <ShieldAlert className="size-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="text-base font-extrabold text-suka-brown">Sesi Tidak Ditemukan</h1>
            <p className="text-sm text-suka-text-muted">
              Profil akun belum terautentikasi. Silakan masuk kembali melalui Portal Aplikasi.
            </p>
          </div>
          <a
            href={portalUrl}
            className="min-h-11 px-5 py-2.5 bg-suka-brown hover:bg-suka-brown-dark text-white rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <span>Buka Portal Login</span>
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    )
  }

  const role = outletStaff.role
  const isMultiOutletScoped = role === 'leader' || role === 'area_manager'

  if (
    role === 'spv' ||
    role === 'kitchen' ||
    role === 'purchasing' ||
    role === 'admin' ||
    role === 'admin_hr' ||
    role === 'regional_manager' ||
    role === 'admin_finance' ||
    role === 'owner' ||
    role === 'developer'
  ) {
    return <SPVDashboard />
  }

  if (isMultiOutletScoped) {
    return <SPVDashboard allowedOutletIds={boundOutlets.map((o) => o.id)} />
  }

  return <CrewDashboard />
}
