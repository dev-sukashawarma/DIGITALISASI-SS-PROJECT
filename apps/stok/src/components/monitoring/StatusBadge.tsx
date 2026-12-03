'use client'

import React from 'react'
import type { StockStatus } from '@/lib/types/monitoring'
import { StockStatusBadge } from '@/components/common/StockStatusBadge'

interface StatusBadgeProps {
  status: StockStatus
  isFlagged?: boolean
}

export function StatusBadge({ status, isFlagged }: StatusBadgeProps) {
  return <StockStatusBadge status={status} isFlagged={isFlagged} />
}
