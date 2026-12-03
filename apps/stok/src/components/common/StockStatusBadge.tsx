'use client'

import React from 'react'
import { AlertOctagon, AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react'
import { cn } from '@suka/design-system'
import type { StockStatus } from '@/lib/types/monitoring'
import type { StokLevel } from '@/types/stok'

export type CanonicalStockStatus = StockStatus | StokLevel

interface StockStatusBadgeProps {
  status: CanonicalStockStatus
  isFlagged?: boolean
  size?: 'sm' | 'md'
  className?: string
}

const STATUS_META: Record<
  'kritis' | 'menipis' | 'aman' | 'unknown',
  {
    label: string
    icon: React.ComponentType<{ className?: string }>
    classes: string
  }
> = {
  kritis: {
    label: 'Kritis',
    icon: AlertOctagon,
    classes: 'bg-red-50 text-suka-danger border-red-200',
  },
  menipis: {
    label: 'Menipis',
    icon: AlertTriangle,
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  aman: {
    label: 'Aman',
    icon: CheckCircle2,
    classes: 'bg-emerald-50 text-suka-success border-emerald-200',
  },
  unknown: {
    label: 'Belum diatur',
    icon: HelpCircle,
    classes: 'bg-suka-gray-100 text-suka-gray-700 border-suka-gray-200',
  },
}

function normalizeStatus(status: CanonicalStockStatus): keyof typeof STATUS_META {
  switch (status) {
    case 'below':
    case 'kritis':
      return 'kritis'
    case 'warning':
    case 'menipis':
      return 'menipis'
    case 'ok':
    case 'aman':
      return 'aman'
    default:
      return 'unknown'
  }
}

export function StockStatusBadge({
  status,
  isFlagged = false,
  size = 'sm',
  className,
}: StockStatusBadgeProps) {
  const key = normalizeStatus(status)
  const meta = STATUS_META[key]
  const Icon = meta.icon

  return (
    <span
      data-slot="stock-status-badge"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-bold whitespace-nowrap',
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs',
        meta.classes,
        className
      )}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
      {isFlagged && (
        <span
          className="inline-block size-1.5 rounded-full bg-suka-danger shrink-0"
          title="Selisih opname ditandai"
          aria-label="Selisih opname ditandai"
        />
      )}
    </span>
  )
}
