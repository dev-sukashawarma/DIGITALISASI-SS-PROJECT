'use client'

import Link from 'next/link'
import { AlertTriangle, ArrowRight, Clock, ShoppingCart } from 'lucide-react'
import { usePurchaseSuggestion } from '@/hooks/usePurchaseSuggestion'
import { apakahButuhPo } from '@/lib/purchase/suggestion'
import { formatStok, rupiahCompact } from '@/lib/format'

/**
 * Strip ringkas bahan baku Gudang Pusat (HQ) yang sudah butuh PO.
 * Dipakai di Dashboard Finance & Dashboard Purchasing agar kebutuhan kas/pembelian langsung terlihat.
 */
export function PerluDibeliBanner({ compact = false }: { compact?: boolean }) {
  const { rows, rekap, meta, loading, error } = usePurchaseSuggestion({
    preset: 'bulan_ini',
    modeBuffer: 'seragam',
    targetHariGlobal: 7,
  })

  if (loading || error || rekap.butuh_po_count === 0) return null

  const topUrgent = rows.filter(apakahButuhPo).slice(0, compact ? 4 : 6)
  const sisaLainnya = Math.max(0, rekap.butuh_po_count - topUrgent.length)

  return (
    <div className="bg-white rounded-2xl border border-suka-brown/15 shadow-2xs p-3.5 sm:p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 border border-red-200/80 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-xs sm:text-sm font-extrabold text-suka-brown">
                Bahan Baku Perlu Dibeli (Gudang HQ)
              </h2>
              {rekap.kritis_count > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-50 text-red-700 border border-red-200">
                  <AlertTriangle className="w-3 h-3" />
                  {rekap.kritis_count} Segera PO
                </span>
              )}
              {rekap.rencana_count > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  <Clock className="w-3 h-3" />
                  {rekap.rencana_count} Rencana PO
                </span>
              )}
            </div>
            <p className="text-[11px] text-suka-gray-500 mt-0.5">
              Estimasi kebutuhan beli:{' '}
              <strong className="text-suka-brown">{rupiahCompact(rekap.estimasi_butuh_po_rp)}</strong>
              {meta?.periode_label ? ` · Basis keluar ${meta.periode_label}` : ''}
            </p>
          </div>
        </div>

        <Link
          href="/pembelian/perlu-dibeli"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-suka-brown hover:bg-suka-ink text-white text-xs font-bold transition-colors shrink-0"
        >
          <span>Lihat &amp; Buat PO</span>
          <ArrowRight className="w-3.5 h-3.5 text-suka-orange" />
        </Link>
      </div>

      {topUrgent.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-suka-brown/10">
          {topUrgent.map((it) => {
            const isKritis = it.status_stok === 'KRITIS_PO'
            return (
              <Link
                key={it.bahan_baku_id}
                href="/pembelian/perlu-dibeli"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors tabular-nums ${
                  isKritis
                    ? 'bg-red-50/70 hover:bg-red-100/70 border-red-200/80 text-red-900'
                    : 'bg-amber-50/70 hover:bg-amber-100/70 border-amber-200/80 text-amber-900'
                }`}
              >
                <span className="font-extrabold">{it.nama}</span>
                {it.ketahanan_hari !== null && (
                  <span className="opacity-75">{it.ketahanan_hari.toFixed(1)} hr</span>
                )}
                {it.qty_saran > 0.01 && (
                  <span className="font-bold">+{formatStok(it.qty_saran, it.satuan)}</span>
                )}
              </Link>
            )
          })}
          {sisaLainnya > 0 && (
            <Link
              href="/pembelian/perlu-dibeli"
              className="px-2 py-1 text-[11px] font-bold text-suka-orange hover:underline"
            >
              +{sisaLainnya} bahan lainnya
            </Link>
          )}
        </div>
      )}
    </div>
  )
}
