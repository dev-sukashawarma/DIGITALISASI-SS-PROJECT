'use client'

import React from 'react'
import Link from 'next/link'
import { LayoutGrid, AlertOctagon, SlidersHorizontal, Monitor } from 'lucide-react'
import { useAuth } from '@suka/auth'
import { canManageThreshold } from '@/lib/stok/navAccess'

export type SPVTabId = 'overview' | 'alerts'

interface SPVTabsProps {
  activeTab: SPVTabId
  onTabChange: (tab: SPVTabId) => void
  alertCount: number
}

export function SPVTabs({ activeTab, onTabChange, alertCount }: SPVTabsProps) {
  const { outletStaff } = useAuth()
  const showThreshold = canManageThreshold(outletStaff?.role)

  const tabs: {
    id: SPVTabId
    label: string
    icon: React.ComponentType<{ className?: string }>
    count: number | null
  }[] = [
    { id: 'overview', label: 'Semua Stok Outlet', icon: LayoutGrid, count: null },
    { id: 'alerts', label: 'Perlu Perhatian (Kritis)', icon: AlertOctagon, count: alertCount },
  ]

  return (
    <div
      role="tablist"
      aria-label="Tampilan Monitoring Stok"
      className="bg-suka-surface border-b border-suka-border-subtle px-4 sm:px-5 flex items-center justify-between gap-2 overflow-x-auto scrollbar-none whitespace-nowrap py-1.5"
    >
      <div className="flex items-center gap-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                isActive
                  ? 'bg-suka-brown text-white shadow-2xs'
                  : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              {tab.count !== null && tab.count > 0 && (
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none tabular-nums ${
                    isActive ? 'bg-white text-suka-brown' : 'bg-suka-danger text-white'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          )
        })}

        {showThreshold && (
          <Link
            href="/stok/settings/threshold"
            className="px-3 py-1.5 rounded-lg text-xs font-bold text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted transition-colors inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Atur Threshold</span>
          </Link>
        )}
      </div>

      <Link
        href="/stok/monitoring-live"
        target="_blank"
        rel="noopener noreferrer"
        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-suka-text-muted hover:text-suka-orange hover:bg-suka-surface-muted transition-colors inline-flex items-center gap-1 shrink-0"
        title="Buka tampilan Papan TV Live Monitoring"
      >
        <Monitor className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Mode TV</span>
      </Link>
    </div>
  )
}
