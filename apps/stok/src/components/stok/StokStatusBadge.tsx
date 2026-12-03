'use client'

import React from 'react'
import type { StokLevel } from '@/types/stok'
import { StockStatusBadge } from '@/components/common/StockStatusBadge'

export function StokStatusBadge({ level }: { level: StokLevel }) {
  return <StockStatusBadge status={level} />
}
