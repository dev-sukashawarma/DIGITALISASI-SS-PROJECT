'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@suka/auth'
import { useAllOutletsBudgetStatus } from '@/hooks/useOutletBudget'
import { OutletBudgetSummaryCards } from './OutletBudgetSummaryCards'
import { OutletBudgetGrid } from './OutletBudgetGrid'
import { OutletSpendingHistory } from './OutletSpendingHistory'
import { OutletTopUpRequests } from './OutletTopUpRequests'
import { OutletBudgetConfigModal } from './OutletBudgetConfigModal'
import { SpendingDetailModal } from './SpendingDetailModal'
import { PageHeader } from '@/components/common/PageHeader'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import type { OutletBudgetSummaryItem, OutletSpendingTransaction } from '@/types/budgetMonitoring'
import { RefreshCw, LayoutGrid, History } from 'lucide-react'

export function BudgetOutletTabContent() {
  const { outletStaff } = useAuth()
  const { outlets, loading, error, refresh } = useAllOutletsBudgetStatus()

  const [activeTab, setActiveTab] = useState<'outlets' | 'riwayat'>('outlets')
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null)
  const [configModalOutlet, setConfigModalOutlet] = useState<OutletBudgetSummaryItem | null>(null)
  const [detailModalTx, setDetailModalTx] = useState<OutletSpendingTransaction | null>(null)

  const canManageBudget =
    outletStaff?.role === 'owner' ||
    outletStaff?.role === 'admin' ||
    outletStaff?.role === 'developer' ||
    outletStaff?.role === 'admin_finance'

  useEffect(() => {
    if (!selectedOutletId && outlets.length > 0) {
      setSelectedOutletId(outlets[0].outletId)
    }
  }, [outlets, selectedOutletId])

  const selectedOutlet = outlets.find((o) => o.outletId === selectedOutletId) || null

  const handleSelectOutlet = (id: string) => {
    setSelectedOutletId(id)
    setActiveTab('riwayat')
  }

  return (
    <div className="min-h-full bg-suka-canvas text-suka-text">
      <PageHeader
        title="Plafon & Belanja Outlet"
        subtitle="Limit anggaran, realisasi belanja & permintaan top-up"
        actions={
          <>
            <button
              type="button"
              onClick={() => refresh()}
              disabled={loading}
              className="h-9 px-3 rounded-lg bg-suka-surface-warm border border-suka-border/60 hover:bg-suka-surface-muted text-suka-brown text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 text-suka-orange ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
            <UserAvatarDropdown />
          </>
        }
      >
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none -mb-px">
          <button
            type="button"
            onClick={() => setActiveTab('outlets')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'outlets'
                ? 'bg-suka-brown text-white shadow-2xs'
                : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
            }`}
          >
            <LayoutGrid className="size-3.5" aria-hidden="true" />
            <span>Ringkasan &amp; Outlet ({outlets.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('riwayat')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'riwayat'
                ? 'bg-suka-brown text-white shadow-2xs'
                : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
            }`}
          >
            <History className="size-3.5" aria-hidden="true" />
            <span>
              Top-Up &amp; Riwayat
              {selectedOutlet ? ` · ${selectedOutlet.outletName.replace('SUKA SHAWARMA ', '')}` : ''}
            </span>
          </button>
        </div>
      </PageHeader>

      <div className="px-4 sm:px-5 py-4 space-y-4 max-w-7xl mx-auto">
        {loading && outlets.length === 0 ? (
          <div className="py-16 text-center space-y-2.5">
            <div className="size-8 border-3 border-suka-orange border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-suka-text-muted">Memuat data plafon seluruh outlet...</p>
          </div>
        ) : error ? (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-bold">
            Terjadi kesalahan saat memuat data: {error}
          </div>
        ) : (
          <>
            <OutletBudgetSummaryCards outlets={outlets} />

            {activeTab === 'outlets' ? (
              <OutletBudgetGrid
                outlets={outlets}
                selectedOutletId={selectedOutletId}
                onSelectOutlet={handleSelectOutlet}
                onOpenConfigModal={(outlet) => setConfigModalOutlet(outlet)}
                canManageBudget={canManageBudget}
              />
            ) : (
              <div className="space-y-4">
                {outlets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {outlets.map((o) => {
                      const active = o.outletId === selectedOutletId
                      return (
                        <button
                          key={o.outletId}
                          type="button"
                          onClick={() => setSelectedOutletId(o.outletId)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                            active
                              ? 'bg-suka-orange text-white border-suka-orange'
                              : 'bg-suka-surface text-suka-text-muted border-suka-border/60 hover:text-suka-brown'
                          }`}
                        >
                          {o.outletName.replace('SUKA SHAWARMA ', '')}
                        </button>
                      )
                    })}
                  </div>
                )}

                {selectedOutletId && <OutletTopUpRequests outletId={selectedOutletId} />}

                <OutletSpendingHistory
                  selectedOutlet={selectedOutlet}
                  onViewDetail={(tx) => setDetailModalTx(tx)}
                />
              </div>
            )}
          </>
        )}
      </div>

      <OutletBudgetConfigModal
        outlet={configModalOutlet}
        onClose={() => setConfigModalOutlet(null)}
        onSuccess={() => refresh()}
      />

      <SpendingDetailModal
        transaction={detailModalTx}
        onClose={() => setDetailModalTx(null)}
      />
    </div>
  )
}
