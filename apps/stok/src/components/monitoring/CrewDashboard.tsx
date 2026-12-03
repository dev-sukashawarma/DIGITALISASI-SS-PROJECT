'use client'

import React, { useState } from 'react'
import { CrewList } from './CrewList'
import { MonitoringDetailModal } from './MonitoringDetailModal'
import { useCrewMonitoringData, useMonitoringRealtime } from '@/hooks/useMonitoringData'
import type { MonitoringItem } from '@/lib/types/monitoring'
import { RefreshCw, Wallet, AlertTriangle } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { useAuth } from '@suka/auth'
import { useOutletBudgetStatus } from '@/hooks/useOutletBudget'
import { RequestTopUpModal } from './budget/OutletTopUpRequests'

function formatRp(n: number) {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`
}

function getPeriodLabel(periodType: string | null, customDays?: number | null): string {
  if (!periodType) return ''
  if (periodType === 'custom' && customDays) return `Per ${customDays} Hari`
  const labels: Record<string, string> = {
    harian: 'Hari Ini',
    mingguan: 'Minggu Ini',
    bulanan: 'Bulan Ini',
  }
  return labels[periodType] ?? periodType
}

export function CrewDashboard() {
  useMonitoringRealtime()
  const [selectedItem, setSelectedItem] = useState<MonitoringItem | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const { data, isLoading, isError, error, refetch } = useCrewMonitoringData()
  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await refetch()
    } finally {
      setIsRefreshing(false)
    }
  }
  const { outletStaff } = useAuth()
  const outletId = outletStaff?.outlet_id ?? undefined
  const { status: budget } = useOutletBudgetStatus(outletId)

  const pct =
    budget?.hasConfig && budget.nominal > 0
      ? Math.min(100, (budget.terpakai / budget.nominal) * 100)
      : 0
  const isOver = Boolean(budget?.hasConfig && budget.terpakai > budget.nominal)

  return (
    <div className="min-h-full bg-suka-canvas flex flex-col">
      <PageHeader
        eyebrow={data?.outlet_name || 'OUTLET'}
        title="Saldo Stok Real-Time"
        actions={
          <>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="min-h-11 inline-flex items-center gap-1.5 px-3.5 py-2 bg-suka-surface-warm hover:bg-suka-surface-muted text-suka-brown border border-suka-border/60 rounded-xl text-xs font-bold transition-colors cursor-pointer active:scale-95 disabled:opacity-60"
              title="Segarkan Data"
            >
              <RefreshCw
                className={`size-4 text-suka-orange ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
            <UserAvatarDropdown />
          </>
        }
      />

      {/* Konten utama tanpa nested <main> & tanpa double pb-24 */}
      <div className="px-4 sm:px-6 flex flex-col gap-5 py-5 max-w-7xl mx-auto w-full">
        {/* Error state ramah pengguna dengan tombol Coba Lagi */}
        {isError && (
          <div className="w-full p-4 bg-red-50 text-suka-danger rounded-2xl border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="size-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-red-950">Koneksi ke server terganggu</p>
                <p className="text-xs text-red-900">
                  Data stok terbaru belum dapat dimuat. Silakan coba muat ulang.
                </p>
                {error && (
                  <details className="text-xs text-red-800 pt-1">
                    <summary className="cursor-pointer font-semibold">Detail teknis</summary>
                    <p className="mt-1 font-mono bg-white/70 p-2 rounded-lg border border-red-200 break-all">
                      {String(error?.message || error)}
                    </p>
                  </details>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-11 px-4 py-2 bg-suka-danger hover:bg-red-800 text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Budget Saldo Card — tampil penuh di mobile (< lg), dan ringkas bar top-up di desktop (karena AppSidebar sudah menampilkan saldo) */}
        {budget?.hasConfig && (
          <>
            <div
              className={`lg:hidden rounded-2xl border p-4 ${
                isOver
                  ? 'bg-red-50 border-red-200'
                  : pct >= 80
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-emerald-50 border-emerald-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Wallet
                    className={`size-4 ${
                      isOver ? 'text-suka-danger' : pct >= 80 ? 'text-amber-700' : 'text-suka-success'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`text-xs font-extrabold uppercase tracking-wider ${
                      isOver ? 'text-suka-danger' : pct >= 80 ? 'text-amber-800' : 'text-suka-success'
                    }`}
                  >
                    Plafon {getPeriodLabel(budget.periodType ?? null, budget.customDays)}
                  </span>
                </div>
                {budget.periodStart && budget.periodEnd && (
                  <span className="text-xs text-suka-text-muted font-medium">
                    {budget.periodStart} s/d {budget.periodEnd}
                  </span>
                )}
              </div>

              <div className="w-full h-2 bg-white/70 rounded-full overflow-hidden mb-2.5">
                <div
                  className={`h-full rounded-full transition-all ${
                    isOver ? 'bg-suka-danger' : pct >= 80 ? 'bg-amber-500' : 'bg-suka-success'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold tabular-nums">
                <span className={isOver ? 'text-suka-danger' : 'text-suka-text-muted'}>
                  Terpakai: {formatRp(budget.terpakai)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 ${
                    isOver ? 'text-suka-danger' : pct >= 80 ? 'text-amber-800' : 'text-suka-success'
                  }`}
                >
                  {isOver && <AlertTriangle className="size-3.5" aria-hidden="true" />}
                  {isOver
                    ? `Lebih ${formatRp(budget.terpakai - budget.nominal)}`
                    : `Sisa ${formatRp(budget.sisa)} dari ${formatRp(budget.nominal)}`}
                </span>
              </div>

              {outletId && (
                <div className="mt-3 flex justify-end border-t border-black/5 pt-3">
                  <RequestTopUpModal
                    outletId={outletId}
                    plafon={budget.nominal}
                    sisa={budget.sisa}
                  />
                </div>
              )}
            </div>

            {outletId && (
              <div className="hidden lg:flex items-center justify-between gap-4 px-4 py-3 rounded-2xl bg-suka-surface border border-suka-border/60 shadow-[var(--shadow-card)]">
                <div className="flex items-center gap-2.5 text-xs">
                  <Wallet className="size-4 text-suka-orange shrink-0" aria-hidden="true" />
                  <span className="font-bold text-suka-brown">
                    Plafon {getPeriodLabel(budget.periodType ?? null, budget.customDays)}:
                  </span>
                  <span className="font-extrabold text-suka-text tabular-nums">
                    {isOver
                      ? `Lebih ${formatRp(budget.terpakai - budget.nominal)}`
                      : `Sisa ${formatRp(budget.sisa)}`}
                  </span>
                  {budget.periodStart && budget.periodEnd && (
                    <span className="text-suka-text-muted">
                      ({budget.periodStart} – {budget.periodEnd})
                    </span>
                  )}
                </div>
                <RequestTopUpModal
                  outletId={outletId}
                  plafon={budget.nominal}
                  sisa={budget.sisa}
                />
              </div>
            )}
          </>
        )}

        {/* Real-time Stock Balance Section */}
        <div className="w-full space-y-4">
          <CrewList
            items={(data?.items || []) as MonitoringItem[]}
            onItemClick={setSelectedItem}
            loading={isLoading && !data}
          />
        </div>
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <MonitoringDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          isOpen={!!selectedItem}
        />
      )}
    </div>
  )
}
