'use client'

import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { ManualEntryForm } from '@/components/stok/ManualEntryForm'
import { OutletSwitcher } from '@/components/common/OutletSwitcher'
import { Skeleton } from '@suka/design-system'

export default function NewLedgerPage() {
  const { outletStaff } = useAuth()
  const { selectedOutletId } = useOutletScope()

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Entri Manual Ledger"
          backHref="/stok/ledger"
          backLabel="Kembali ke Ledger"
          actions={<OutletSwitcher />}
        />

        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6">
          {!outletStaff ? (
            <div className="space-y-4">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-48 w-full rounded-2xl" />
            </div>
          ) : !selectedOutletId ? (
            <div className="bg-suka-surface border border-suka-border/60 rounded-2xl p-8 text-center">
              <p className="text-sm font-bold text-suka-brown">Akun tidak terhubung ke outlet mana pun.</p>
              <p className="text-xs text-suka-text-muted mt-1">Pilih outlet atau hubungi admin pusat.</p>
            </div>
          ) : (
            <ManualEntryForm outletId={selectedOutletId} createdBy={outletStaff.id} />
          )}
        </div>
      </div>
    </AppLayout>
  )
}
