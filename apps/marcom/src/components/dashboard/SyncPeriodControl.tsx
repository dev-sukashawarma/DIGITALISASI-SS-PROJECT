'use client'

import { Calendar } from 'lucide-react'

export type SyncPeriodPreset = '7D' | '30D' | 'THIS_MONTH' | 'LAST_MONTH' | 'CUSTOM' | 'ALL'

export interface SyncDateRangeOptions {
  dateFrom?: string
  dateTo?: string
}

function toIsoDate(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function resolveSyncDateRange(
  preset: SyncPeriodPreset,
  customFrom: string,
  customTo: string
): SyncDateRangeOptions {
  const now = new Date()

  if (preset === 'ALL') {
    return {}
  }

  if (preset === '7D') {
    const from = new Date(now)
    from.setDate(now.getDate() - 6)
    return { dateFrom: toIsoDate(from), dateTo: toIsoDate(now) }
  }

  if (preset === '30D') {
    const from = new Date(now)
    from.setDate(now.getDate() - 29)
    return { dateFrom: toIsoDate(from), dateTo: toIsoDate(now) }
  }

  if (preset === 'THIS_MONTH') {
    const from = new Date(now.getFullYear(), now.getMonth(), 1)
    const to = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    return { dateFrom: toIsoDate(from), dateTo: toIsoDate(to) }
  }

  if (preset === 'LAST_MONTH') {
    const from = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const to = new Date(now.getFullYear(), now.getMonth(), 0)
    return { dateFrom: toIsoDate(from), dateTo: toIsoDate(to) }
  }

  // CUSTOM
  return {
    dateFrom: customFrom || undefined,
    dateTo: customTo || undefined,
  }
}

export function getSyncPeriodLabel(preset: SyncPeriodPreset, customFrom: string, customTo: string): string {
  switch (preset) {
    case '7D':
      return '7 Hari Terakhir'
    case '30D':
      return '30 Hari Terakhir'
    case 'THIS_MONTH':
      return 'Bulan Ini'
    case 'LAST_MONTH':
      return 'Bulan Lalu'
    case 'ALL':
      return 'Semua Waktu'
    case 'CUSTOM':
      if (customFrom && customTo) return `${customFrom} s/d ${customTo}`
      if (customFrom) return `Mulai ${customFrom}`
      if (customTo) return `Sampai ${customTo}`
      return 'Custom Tanggal'
  }
}

interface SyncPeriodControlProps {
  preset: SyncPeriodPreset
  customFrom: string
  customTo: string
  disabled?: boolean
  onPresetChange: (preset: SyncPeriodPreset) => void
  onCustomFromChange: (val: string) => void
  onCustomToChange: (val: string) => void
}

export default function SyncPeriodControl({
  preset,
  customFrom,
  customTo,
  disabled,
  onPresetChange,
  onCustomFromChange,
  onCustomToChange,
}: SyncPeriodControlProps) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-2 bg-white border border-[#EFE8DE] rounded-xl text-xs font-semibold text-stone-700 shadow-2xs">
        <Calendar className="w-3.5 h-3.5 text-stone-400 shrink-0" />
        <select
          value={preset}
          disabled={disabled}
          onChange={(e) => onPresetChange(e.target.value as SyncPeriodPreset)}
          className="bg-transparent focus:outline-none cursor-pointer disabled:opacity-50"
          aria-label="Filter rentang waktu sync video"
          title="Pilih rentang tanggal video yang akan disinkronkan"
        >
          <option value="7D">7 Hari</option>
          <option value="30D">30 Hari</option>
          <option value="THIS_MONTH">Bulan Ini</option>
          <option value="LAST_MONTH">Bulan Lalu</option>
          <option value="CUSTOM">Custom Tanggal</option>
          <option value="ALL">Semua Waktu</option>
        </select>
      </div>

      {preset === 'CUSTOM' && (
        <div className="inline-flex items-center gap-1">
          <input
            type="date"
            value={customFrom}
            disabled={disabled}
            onChange={(e) => onCustomFromChange(e.target.value)}
            className="px-2 py-1.5 text-[11px] bg-white border border-[#EFE8DE] rounded-lg focus:outline-none focus:border-[#D9480F] disabled:opacity-50"
            aria-label="Tanggal mulai sync"
          />
          <span className="text-[11px] text-stone-400">–</span>
          <input
            type="date"
            value={customTo}
            disabled={disabled}
            onChange={(e) => onCustomToChange(e.target.value)}
            className="px-2 py-1.5 text-[11px] bg-white border border-[#EFE8DE] rounded-lg focus:outline-none focus:border-[#D9480F] disabled:opacity-50"
            aria-label="Tanggal akhir sync"
          />
        </div>
      )}
    </div>
  )
}
