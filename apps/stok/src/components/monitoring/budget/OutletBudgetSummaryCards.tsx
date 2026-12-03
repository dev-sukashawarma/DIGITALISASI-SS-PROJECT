'use client'

import React from 'react'
import { Wallet, TrendingUp, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react'
import type { OutletBudgetSummaryItem } from '@/types/budgetMonitoring'

interface Props {
  outlets: OutletBudgetSummaryItem[]
}

function formatRupiah(val: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val)
}

export function OutletBudgetSummaryCards({ outlets }: Props) {
  const totalNominal = outlets.reduce((sum, o) => sum + (o.hasConfig ? o.nominal : 0), 0)
  const totalTerpakai = outlets.reduce((sum, o) => sum + o.terpakai, 0)
  const totalSisa = outlets.reduce((sum, o) => sum + (o.hasConfig ? o.sisa : 0), 0)

  const configuredOutlets = outlets.filter((o) => o.hasConfig)
  const overBudgetCount = configuredOutlets.filter((o) => o.percentage > 100).length
  const warningCount = configuredOutlets.filter((o) => o.percentage >= 80 && o.percentage <= 100).length
  const safeCount = configuredOutlets.filter((o) => o.percentage < 80).length
  const unconfiguredCount = outlets.length - configuredOutlets.length

  const avgPercentage = totalNominal > 0 ? (totalTerpakai / totalNominal) * 100 : 0

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-3 shadow-2xs flex items-center gap-2.5">
        <div className="size-9 rounded-lg bg-suka-orange/10 flex items-center justify-center text-suka-orange shrink-0">
          <Wallet className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-suka-text-muted uppercase tracking-wider truncate">
            Alokasi Plafon
          </p>
          <p className="text-sm sm:text-base font-extrabold text-suka-brown tracking-tight truncate tabular-nums">
            {formatRupiah(totalNominal)}
          </p>
          <p className="text-[11px] text-suka-text-muted truncate">
            {configuredOutlets.length}/{outlets.length} outlet aktif
          </p>
        </div>
      </div>

      <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-3 shadow-2xs flex items-center gap-2.5">
        <div className="size-9 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600 shrink-0">
          <TrendingUp className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-suka-text-muted uppercase tracking-wider truncate">
            Belanja Terpakai
          </p>
          <p className="text-sm sm:text-base font-extrabold text-amber-700 tracking-tight truncate tabular-nums">
            {formatRupiah(totalTerpakai)}
          </p>
          <p className="text-[11px] text-amber-700/80 font-semibold truncate tabular-nums">
            Rata-rata {avgPercentage.toFixed(1)}%
          </p>
        </div>
      </div>

      <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-3 shadow-2xs flex items-center gap-2.5">
        <div className="size-9 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600 shrink-0">
          <CheckCircle2 className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-suka-text-muted uppercase tracking-wider truncate">
            Sisa Saldo
          </p>
          <p className="text-sm sm:text-base font-extrabold text-emerald-700 tracking-tight truncate tabular-nums">
            {formatRupiah(totalSisa)}
          </p>
          <p className="text-[11px] text-emerald-700/80 font-semibold truncate">
            {safeCount} outlet aman
          </p>
        </div>
      </div>

      <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-3 shadow-2xs flex items-center gap-2.5">
        <div
          className={`size-9 rounded-lg flex items-center justify-center shrink-0 ${
            overBudgetCount > 0 ? 'bg-red-500/10 text-red-600' : 'bg-suka-cream text-suka-brown/70'
          }`}
        >
          {overBudgetCount > 0 ? <ShieldAlert className="size-4" /> : <AlertTriangle className="size-4" />}
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-suka-text-muted uppercase tracking-wider truncate">
            Status Outlet
          </p>
          <div className="flex flex-wrap items-center gap-1 mt-0.5">
            {overBudgetCount > 0 && (
              <span className="text-[11px] font-extrabold text-red-600 bg-red-50 px-1.5 py-0.5 rounded">
                {overBudgetCount} Over
              </span>
            )}
            {warningCount > 0 && (
              <span className="text-[11px] font-extrabold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                {warningCount} Waspada
              </span>
            )}
            {overBudgetCount === 0 && warningCount === 0 && (
              <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                Semua Normal
              </span>
            )}
          </div>
          {unconfiguredCount > 0 && (
            <p className="text-[11px] text-suka-text-muted truncate mt-0.5">
              {unconfiguredCount} belum diatur
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
