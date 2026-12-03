'use client'

import React from 'react'
import { LayoutGrid, AlertOctagon } from 'lucide-react'

export type SPVTabId = 'overview' | 'alerts'

interface SPVTabsProps {
  activeTab: SPVTabId
  onTabChange: (tab: SPVTabId) => void
  alertCount: number
}

export function SPVTabs({ activeTab, onTabChange, alertCount }: SPVTabsProps) {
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
      className="bg-suka-surface border-b border-suka-border-subtle px-4 sm:px-6 flex items-center gap-2 overflow-x-auto scrollbar-none whitespace-nowrap py-2"
    >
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
            className={`min-h-11 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors inline-flex items-center gap-2 cursor-pointer ${
              isActive
                ? 'bg-suka-orange text-white shadow-xs'
                : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
            }`}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{tab.label}</span>
            {tab.count !== null && tab.count > 0 && (
              <span
                className={`text-xs font-extrabold px-2 py-0.5 rounded-full leading-none tabular-nums ${
                  isActive ? 'bg-white text-suka-orange' : 'bg-suka-danger text-white'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
