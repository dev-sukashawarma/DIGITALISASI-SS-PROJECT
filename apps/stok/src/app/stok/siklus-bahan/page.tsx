'use client'

import React from 'react'
import { useAuth } from '@suka/auth'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'
import { SiklusBahanDashboard } from '@/components/stok/SiklusBahanDashboard'
import { Loader2, ShieldAlert } from 'lucide-react'

export default function SiklusBahanPage() {
  const { outletStaff } = useAuth()

  if (!outletStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-suka-canvas">
        <div className="text-center space-y-3">
          <Loader2 className="size-8 animate-spin text-suka-brown mx-auto" />
          <p className="text-suka-brown font-bold uppercase tracking-wider text-xs">
            Memuat Data Karyawan...
          </p>
        </div>
      </div>
    )
  }

  const allowed = canViewJurnalMutasi(outletStaff.role)

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Audit & Pergerakan"
          subtitle="Khusus Gudang Pusat (HQ): PO Vendor → Stok Gudang → Kirim SJ → Audit & Saran PO"
          actions={<UserAvatarDropdown />}
        >
          <HubTabs hub="audit" />
        </PageHeader>

        <div className="max-w-[1380px] mx-auto px-4 sm:px-5 py-4">
          {!allowed ? (
            <div className="bg-suka-surface border border-red-200 rounded-2xl p-6 text-center max-w-md mx-auto mt-8 space-y-2 shadow-xs">
              <ShieldAlert className="size-8 text-suka-danger mx-auto" />
              <h2 className="font-extrabold text-sm text-suka-brown uppercase">Akses Terbatas</h2>
              <p className="text-xs text-suka-text-muted">
                Halaman Siklus &amp; Audit Gudang HQ khusus untuk Manajemen Pusat (Owner, Admin, Finance, Purchasing, Kitchen, SPV, RM, HR).
              </p>
            </div>
          ) : (
            <SiklusBahanDashboard />
          )}
        </div>
      </div>
    </AppLayout>
  )
}
