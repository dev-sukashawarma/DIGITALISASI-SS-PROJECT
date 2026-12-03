'use client'

import { useMemo, useState } from 'react'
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
import { Plus, Loader2, Clock, CheckCircle2, ListFilter, Search, X } from 'lucide-react'

export default function MutasiPage() {
  const { outletStaff } = useAuth()
  const { selectedOutletId, boundOutlets } = useOutletScope()
  const [activeTab, setActiveTab] = useState<'actionable' | 'all' | 'selesai'>('all')
  const [searchTerm, setSearchTerm] = useState('')

  const isGudangSelected = boundOutlets
    .find((o) => o.id === selectedOutletId)
    ?.name?.toUpperCase()
    .includes('GUDANG')
  const queryOutletId = isGudangSelected ? undefined : selectedOutletId || undefined

  const { mutasi, loading, error } = useMutasiList(queryOutletId)
  const { badgeCount: pendingCount } = useMutasiBadge(queryOutletId)

  const actionableItems = useMemo(
    () =>
      outletStaff
        ? (mutasi || []).filter((item) => isMutasiActionable(item, outletStaff.role, queryOutletId))
        : [],
    [mutasi, outletStaff, queryOutletId]
  )

  const selesaiItems = useMemo(
    () => (mutasi || []).filter((item) => item.status === 'selesai' || item.status === 'ditolak'),
    [mutasi]
  )

  const displayItems = useMemo(() => {
    const base =
      activeTab === 'actionable'
        ? actionableItems
        : activeTab === 'selesai'
          ? selesaiItems
          : mutasi || []

    const q = searchTerm.trim().toLowerCase()
    if (!q) return base

    return base.filter((m) => {
      const asal = (m.outlet_asal?.nama || '').toLowerCase()
      const tujuan = (m.outlet_tujuan?.nama || '').toLowerCase()
      const creator = (m.creator?.name || '').toLowerCase()
      const bahanMatch = (m.items || []).some((it) =>
        (it.bahan_baku?.nama || '').toLowerCase().includes(q)
      )
      return asal.includes(q) || tujuan.includes(q) || creator.includes(q) || bahanMatch
    })
  }, [activeTab, actionableItems, selesaiItems, mutasi, searchTerm])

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

        <div className="w-full px-4 sm:px-5 py-4 space-y-3.5">
          {/* Full-Width Single-Row Toolbar: Filter Tabs + Search */}
          <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-2 shadow-2xs flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex bg-suka-surface-warm p-0.5 rounded-lg border border-suka-border/50 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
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
                className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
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
                className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-md transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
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

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-suka-text-muted/60" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari outlet, bahan, atau pembuat..."
                  className="w-full h-8 pl-8 pr-7 bg-suka-surface-warm border border-suka-border/60 rounded-lg text-xs font-medium text-suka-text focus:outline-none focus:border-suka-orange"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-suka-text-muted hover:text-suka-brown cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
              <span className="hidden md:inline text-[11px] font-bold text-suka-text-muted shrink-0 tabular-nums">
                {displayItems.length} mutasi
              </span>
            </div>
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
                searchTerm
                  ? 'Tidak ada mutasi yang cocok dengan pencarian Anda.'
                  : activeTab === 'actionable'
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
