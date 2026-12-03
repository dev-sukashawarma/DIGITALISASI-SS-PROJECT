import React from 'react'
import { Package, TrendingUp, TrendingDown, CheckCircle2 } from 'lucide-react'
import type { FluktuasiHargaItem } from '@/hooks/useFluktuasiHarga'

interface HargaBahanSummaryCardsProps {
  items: FluktuasiHargaItem[]
  activeStatusFilter: 'all' | 'naik' | 'turun' | 'stabil'
  onStatusFilterChange: (status: 'all' | 'naik' | 'turun' | 'stabil') => void
}

export function HargaBahanSummaryCards({
  items,
  activeStatusFilter,
  onStatusFilterChange,
}: HargaBahanSummaryCardsProps) {
  const totalBahan = items.length

  const naikItems = items.filter(
    (it) => it.selisih_pct_prev !== null && it.selisih_pct_prev > 0
  )

  const turunItems = items.filter(
    (it) => it.selisih_pct_prev !== null && it.selisih_pct_prev < 0
  )

  const stabilItems = items.filter(
    (it) => it.harga_terakhir !== null && !naikItems.includes(it) && !turunItems.includes(it)
  )

  const cards = [
    {
      id: 'all' as const,
      label: 'Total Bahan',
      count: totalBahan,
      icon: Package,
      iconColor: 'text-suka-brown',
      bgColor: 'bg-suka-surface',
      borderColor: 'border-suka-border/60',
      activeBorder: 'ring-2 ring-suka-brown border-suka-brown',
    },
    {
      id: 'naik' as const,
      label: 'Harga Naik',
      count: naikItems.length,
      icon: TrendingUp,
      iconColor: 'text-red-600',
      bgColor: 'bg-red-50/70',
      borderColor: 'border-red-200',
      activeBorder: 'ring-2 ring-red-500 border-red-500',
    },
    {
      id: 'turun' as const,
      label: 'Harga Turun',
      count: turunItems.length,
      icon: TrendingDown,
      iconColor: 'text-emerald-600',
      bgColor: 'bg-emerald-50/70',
      borderColor: 'border-emerald-200',
      activeBorder: 'ring-2 ring-emerald-500 border-emerald-500',
    },
    {
      id: 'stabil' as const,
      label: 'Harga Stabil',
      count: stabilItems.length,
      icon: CheckCircle2,
      iconColor: 'text-blue-600',
      bgColor: 'bg-blue-50/60',
      borderColor: 'border-blue-200',
      activeBorder: 'ring-2 ring-blue-500 border-blue-500',
    },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {cards.map((card) => {
        const Icon = card.icon
        const isSelected = activeStatusFilter === card.id

        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onStatusFilterChange(card.id)}
            className={`px-3 py-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer relative overflow-hidden ${
              card.bgColor
            } ${card.borderColor} ${
              isSelected ? `${card.activeBorder} shadow-xs` : 'hover:border-suka-brown/30'
            }`}
          >
            <div className="size-8 rounded-lg bg-white/90 border border-black/5 flex items-center justify-center shrink-0">
              <Icon className={`size-4 ${card.iconColor}`} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold text-suka-text-muted truncate">{card.label}</div>
              <div className="text-base font-extrabold text-suka-brown leading-tight tabular-nums">
                {card.count} <span className="text-[11px] font-semibold text-suka-text-muted">item</span>
              </div>
            </div>
            {isSelected && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-suka-orange" />
            )}
          </button>
        )
      })}
    </div>
  )
}
