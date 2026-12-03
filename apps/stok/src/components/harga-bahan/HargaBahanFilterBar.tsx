import React from 'react'
import { Search, Filter, Calendar, Download, RefreshCw, X } from 'lucide-react'
import { Select } from '@suka/design-system'

interface HargaBahanFilterBarProps {
  search: string
  onSearchChange: (val: string) => void
  selectedCategory: string
  onCategoryChange: (cat: string) => void
  categories: string[]
  statusFilter: 'all' | 'naik' | 'turun' | 'stabil'
  onStatusFilterChange: (status: 'all' | 'naik' | 'turun' | 'stabil') => void
  daysFilter: number | null
  onDaysFilterChange: (days: number | null) => void
  onExportCsv: () => void
  onRefresh: () => void
  isRefreshing?: boolean
}

export function HargaBahanFilterBar({
  search,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  categories,
  daysFilter,
  onDaysFilterChange,
  onExportCsv,
  onRefresh,
  isRefreshing = false,
}: HargaBahanFilterBarProps) {
  return (
    <div className="bg-suka-surface rounded-xl border border-suka-border/60 shadow-2xs p-2.5">
      {/* Single-Row Compact Filter Bar (status filter sudah clickable pada KPI Strip di atas) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="size-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-suka-text-muted/60" />
          <input
            type="text"
            placeholder="Cari bahan baku, SKU, atau supplier..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full h-9 pl-8 pr-8 py-1.5 text-xs font-semibold text-suka-brown bg-suka-surface-warm border border-suka-border/60 rounded-lg focus:outline-none focus:border-suka-orange focus:bg-white transition-colors placeholder:text-suka-text-muted/60"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-suka-text-muted hover:text-suka-brown rounded-md cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Select
            value={selectedCategory}
            onChange={onCategoryChange}
            aria-label="Filter Kategori"
            leadingIcon={<Filter className="size-3.5" />}
            searchPlaceholder="Cari kategori..."
            className="min-w-[155px]"
            triggerClassName="bg-suka-surface-warm border-suka-border/60 font-bold rounded-lg shadow-none py-1.5 text-xs"
            options={[
              { value: 'all', label: 'Semua Kategori' },
              ...categories.map((cat) => ({ value: cat, label: cat })),
            ]}
          />

          <Select
            value={daysFilter === null ? 'all' : String(daysFilter)}
            onChange={(val) => {
              onDaysFilterChange(val === 'all' ? null : Number(val))
            }}
            aria-label="Filter Rentang Waktu PO"
            leadingIcon={<Calendar className="size-3.5" />}
            className="min-w-[145px]"
            triggerClassName="bg-suka-surface-warm border-suka-border/60 font-bold rounded-lg shadow-none py-1.5 text-xs"
            options={[
              { value: '7', label: '7 Hari Terakhir' },
              { value: '30', label: '30 Hari Terakhir' },
              { value: '90', label: '90 Hari Terakhir' },
              { value: 'all', label: 'Semua Riwayat' },
            ]}
          />

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Muat ulang data"
            className="h-9 px-2.5 rounded-lg border border-suka-border/60 bg-suka-surface-warm hover:bg-suka-surface-muted text-suka-brown transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin text-suka-orange' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="h-9 inline-flex items-center gap-1.5 px-3 bg-suka-brown hover:bg-[#87200a] text-white text-xs font-bold rounded-lg transition-colors shadow-2xs active:scale-95 cursor-pointer"
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>
      </div>
    </div>
  )
}
