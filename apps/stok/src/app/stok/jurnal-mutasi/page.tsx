'use client'

import React from 'react'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { JurnalMutasiDashboard } from '@/components/jurnal-mutasi/JurnalMutasiDashboard'
import { Loader2, ShieldAlert } from 'lucide-react'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'

export default function JurnalMutasiPage() {
  const { outletStaff, loading: authLoading } = useAuth()
  const { selectedOutletId } = useOutletScope()

  if (authLoading || !outletStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-suka-canvas">
        <div className="text-center space-y-3">
          <Loader2 className="size-8 animate-spin text-suka-brown mx-auto" />
          <p className="text-suka-brown font-bold uppercase tracking-wider text-xs">
            Memverifikasi Hak Akses...
          </p>
        </div>
      </div>
    )
  }

  const role = outletStaff.role || ''
  const isAuthorized = canViewJurnalMutasi(role)

  if (!isAuthorized) {
    return (
      <AppLayout>
        <div className="min-h-[60vh] flex items-center justify-center p-6 text-center">
          <div className="max-w-md bg-suka-surface p-6 rounded-2xl border border-red-200 shadow-xs space-y-3">
            <div className="size-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <ShieldAlert className="size-5" />
            </div>
            <h2 className="text-base font-extrabold text-suka-brown">Akses Khusus Manajemen</h2>
            <p className="text-xs text-suka-text-muted leading-relaxed">
              Laporan Jurnal &amp; Rekonsiliasi Pergerakan Bahan Baku memuat data valuasi finansial dan harga beli. Halaman ini hanya dapat diakses oleh Owner, Admin, SPV, Regional Manager, Kitchen, Purchasing, Finance, dan HR.
            </p>
          </div>
        </div>
      </AppLayout>
    )
  }

  const effectiveOutletId = selectedOutletId || outletStaff.outlet_id

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Audit & Pergerakan"
          subtitle="Rekonsiliasi opname, mutasi & pemakaian POS"
          actions={<UserAvatarDropdown />}
        >
          <HubTabs hub="audit" />
        </PageHeader>

        <div className="w-full px-4 sm:px-5 py-4">
          <JurnalMutasiDashboard initialOutletId={effectiveOutletId} />
        </div>
      </div>
    </AppLayout>
  )
}
