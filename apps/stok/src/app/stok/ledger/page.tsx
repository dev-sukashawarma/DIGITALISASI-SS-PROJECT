'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { useLedgerTransaksiList } from '@/hooks/useLedger'
import { LedgerList } from '@/components/stok/LedgerList'
import { OutletSwitcher } from '@/components/common/OutletSwitcher'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { Plus, AlertCircle, Loader2, ChevronLeft, ChevronRight } from 'lucide-react'

export default function LedgerPage() {
  const { outletStaff } = useAuth()
  const { selectedOutletId } = useOutletScope()
  const [page, setPage] = useState(0)
  const { transaksi, loading, error } = useLedgerTransaksiList(selectedOutletId, page)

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

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Audit & Pergerakan"
          subtitle="Ledger kartu stok & riwayat pergerakan bahan"
          actions={
            <>
              <Link
                href="/stok/ledger/new"
                className="h-9 px-3 bg-suka-orange hover:bg-orange-600 active:scale-95 text-white rounded-lg font-bold text-xs transition-all inline-flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Entri Manual</span>
              </Link>
              <OutletSwitcher />
              <UserAvatarDropdown />
            </>
          }
        >
          <HubTabs hub="audit" />
        </PageHeader>

        <div className="max-w-5xl mx-auto px-4 sm:px-5 py-4 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs font-bold text-red-700 flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>Error: {error}</span>
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Loader2 className="size-8 animate-spin text-suka-orange mx-auto" />
              <p className="text-suka-text-muted font-bold uppercase tracking-wider text-xs mt-3">
                Memuat data log pergerakan...
              </p>
            </div>
          ) : (
            <LedgerList items={transaksi || []} />
          )}

          {!loading && (transaksi || []).length > 0 && (
            <div className="flex justify-between items-center bg-suka-surface border border-suka-border/60 px-3.5 py-2.5 rounded-xl shadow-2xs">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 flex items-center gap-1.5 bg-suka-surface border border-suka-border/70 hover:bg-suka-surface-muted text-suka-brown disabled:opacity-35 rounded-lg font-bold text-xs transition-colors cursor-pointer"
              >
                <ChevronLeft className="size-3.5" /> Sebelumnya
              </button>
              <span className="text-xs font-bold text-suka-text-muted tabular-nums">
                Halaman {page + 1}
              </span>
              <button
                type="button"
                disabled={(transaksi || []).length < 50}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 flex items-center gap-1.5 bg-suka-surface border border-suka-border/70 hover:bg-suka-surface-muted text-suka-brown disabled:opacity-35 rounded-lg font-bold text-xs transition-colors cursor-pointer"
              >
                Berikutnya <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
