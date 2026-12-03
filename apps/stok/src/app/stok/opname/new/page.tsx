'use client'

import React from 'react'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { OpnameForm } from '@/components/stok/OpnameForm'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { OutletSwitcher } from '@/components/common/OutletSwitcher'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { Loader2 } from 'lucide-react'

export default function NewOpnamePage() {
  const { outletStaff } = useAuth()
  const { selectedOutletId } = useOutletScope()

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

  const effectiveOutletId = selectedOutletId || outletStaff.outlet_id

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Form Opname Baru"
          subtitle="Input stok fisik aktual"
          backHref="/stok/opname"
          backLabel="Kembali ke Riwayat Opname"
          actions={
            <>
              <OutletSwitcher />
              <UserAvatarDropdown />
            </>
          }
        />

        {!effectiveOutletId ? (
          <div className="max-w-md mx-auto px-4 py-12 text-center">
            <div className="p-5 bg-suka-surface rounded-2xl border border-suka-border/60 shadow-xs">
              <p className="text-suka-brown font-bold text-xs">
                Silakan pilih outlet terlebih dahulu melalui menu di atas untuk memulai opname.
              </p>
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto px-4 sm:px-5 py-4">
            <OpnameForm outletId={effectiveOutletId} createdBy={outletStaff.id} role={outletStaff.role} />
          </div>
        )}
      </div>
    </AppLayout>
  )
}
