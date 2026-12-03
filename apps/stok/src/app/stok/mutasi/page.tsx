'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { useMutasiList, useMutasiBadge } from '@/hooks/useMutasi'
import { MutasiList } from '@/components/stok/MutasiList'
import { OutletSwitcher } from '@/components/common/OutletSwitcher'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { isMutasiActionable } from '@/lib/stok/mutasiBadge'
import { Plus, Loader2, Clock, CheckCircle2, ListFilter } from 'lucide-react'

export default function MutasiPage() {
  const { outletStaff } = useAuth()
  const { selectedOutletId, boundOutlets } = useOutletScope()
  const [activeTab, setActiveTab] = useState<'actionable' | 'all' | 'selesai'>('all')

  const isGudangSelected = boundOutlets
    .find((o) => o.id === selectedOutletId)
    ?.name?.toUpperCase()
    .includes('GUDANG')
  const queryOutletId = isGudangSelected ? undefined : selectedOutletId || undefined

  const { mutasi, loading, error } = useMutasiList(queryOutletId)
  const { badgeCount: pendingCount } = useMutasiBadge(queryOutletId)

  if (!outletStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-suka-canvas">
        <div className="text-center space-y-3">
          <Loader2 className="size-8 animate-spin text-suka-orange mx-auto" />
          <p className="text-suka-brown font-bold uppercase tracking-wider text-xs">Memuat Data...</p>
        </div>
      </div>
    )
  }

  const actionableItems = (mutasi || []).filter((item) =>
    isMutasiActionable(item, outletStaff.role, queryOutletId)
  )
  const selesaiItems = (mutasi || []).filter(
    (item) => item.status === 'selesai' || item.status === 'ditolak'
  )

  const displayItems =
    activeTab === 'actionable'
      ? actionableItems
      : activeTab === 'selesai'
      ? selesaiItems
      : mutasi || []

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Permintaan & Mutasi"
          subtitle="Transfer & perpindahan stok antar outlet"
          actions={
            <>
              <Link
                href="/stok/mutasi/new"
                className="h-9 px-3 bg-suka-orange hover:bg-orange-600 active:scale-95 text-white rounded-lg font-bold text-xs transition-all inline-flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Mutasi Baru</span>
              </Link>
              <OutletSwitcher />
              <UserAvatarDropdown />
            </>
          }
        >
          <HubTabs hub="permintaan-mutasi" />
        </PageHeader>

        <div className="max-w-5xl mx-auto px-4 sm:px-5 py-4 space-y-4">
          <div className="inline-flex bg-suka-surface p-1 rounded-xl shadow-2xs border border-suka-border/60 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-suka-orange text-white shadow-2xs'
                  : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <ListFilter className="size-3.5" />
              <span>Semua</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                  activeTab === 'all' ? 'bg-white/25 text-white' : 'bg-suka-brown/10 text-suka-brown'
                }`}
              >
                {mutasi?.length || 0}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('actionable')}
              className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'actionable'
                  ? 'bg-suka-orange text-white shadow-2xs'
                  : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <Clock className="size-3.5" />
              <span className="truncate">Perlu Tindakan</span>
              {pendingCount > 0 && (
                <span
                  className={`text-[10px] font-extrabold min-w-4 h-4 px-1 inline-flex items-center justify-center rounded-full tabular-nums ${
                    activeTab === 'actionable'
                      ? 'bg-white text-suka-orange'
                      : 'bg-suka-danger text-white'
                  }`}
                >
                  {pendingCount > 99 ? '99+' : pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('selesai')}
              className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                activeTab === 'selesai'
                  ? 'bg-suka-orange text-white shadow-2xs'
                  : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <CheckCircle2 className="size-3.5" />
              <span>Selesai</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                  activeTab === 'selesai' ? 'bg-white/25 text-white' : 'bg-suka-brown/10 text-suka-brown'
                }`}
              >
                {selesaiItems.length}
              </span>
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs font-bold text-red-700">
              Error: {error}
            </div>
          )}

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Loader2 className="size-8 animate-spin text-suka-orange mx-auto" />
              <p className="text-suka-text-muted font-bold uppercase tracking-wider text-xs mt-3">
                Memuat data mutasi...
              </p>
            </div>
          ) : (
            <MutasiList
              items={displayItems}
              emptyMessage={
                activeTab === 'actionable'
                  ? 'Tidak ada mutasi yang memerlukan tindakan Anda saat ini.'
                  : activeTab === 'selesai'
                  ? 'Belum ada riwayat mutasi yang selesai.'
                  : 'Belum ada riwayat mutasi antar outlet.'
              }
            />
          )}
        </div>
      </div>
    </AppLayout>
  )
}
