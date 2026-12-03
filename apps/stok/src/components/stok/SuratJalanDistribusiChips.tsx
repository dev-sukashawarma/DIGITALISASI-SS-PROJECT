'use client'

import { Clock, ExternalLink } from 'lucide-react'
import type { DokumenSjTerkaitHq } from '@/lib/stok/diagnosaSelisihHq'
import {
  bandingkanJamSjDenganOpname,
  getStatusSjDistribusi,
  getSuratJalanDistribusiUrl,
} from '@/lib/stok/statusSjDistribusi'

function cleanOutletName(name?: string | null): string {
  if (!name) return ''
  return name.replace(/^SUKA SHAWARMA\s+/i, '')
}

export function SuratJalanDistribusiChips({
  list,
  compact = false,
}: {
  list?: DokumenSjTerkaitHq[]
  compact?: boolean
}) {
  if (!list || list.length === 0) return null

  return (
    <div className={`space-y-1 ${compact ? 'mt-1' : 'mt-1.5'}`}>
      {list.map((sj) => {
        const statusInfo = getStatusSjDistribusi(sj.status, sj.ada_selisih_terima)
        const href = getSuratJalanDistribusiUrl(sj)
        const outletLabel = cleanOutletName(sj.outlet_tujuan)
        const bandingJam = bandingkanJamSjDenganOpname({
          status: sj.status,
          created_at: sj.created_at,
          verif_gudang_at: sj.verif_gudang_at,
          opname_cutoff_at: sj.opname_cutoff_at,
        })

        return (
          <div key={`${sj.id}-${sj.document_number}`} className="flex flex-wrap items-center gap-1.5">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`Buka ${sj.document_number} (${statusInfo.label}) di App Distribusi`}
              className="inline-flex flex-wrap items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-suka-border/60 hover:border-suka-orange/60 hover:bg-suka-surface-warm/60 transition-colors text-[11px] leading-tight group"
            >
              <span className="font-mono font-bold text-suka-brown group-hover:text-suka-orange inline-flex items-center gap-1">
                <span>{sj.document_number}</span>
                <ExternalLink className="size-3 shrink-0 opacity-70 group-hover:opacity-100" aria-hidden="true" />
              </span>

              {!compact && outletLabel && (
                <span className="text-suka-text-muted truncate max-w-[140px]">
                  → {outletLabel}
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1 px-1.5 py-px rounded-full border text-[10px] font-semibold whitespace-nowrap ${statusInfo.pillClass}`}
              >
                <span className={`size-1.5 rounded-full ${statusInfo.dotClass}`} aria-hidden="true" />
                <span>{statusInfo.label}</span>
              </span>

              {!compact && sj.ada_selisih_terima && sj.qty_terima_label && (
                <span className="text-[10px] text-orange-700 font-medium whitespace-nowrap">
                  (kirim {sj.qty_dikirim_label} / terima {sj.qty_terima_label})
                </span>
              )}
            </a>

            {bandingJam && (
              <span
                title={bandingJam.tooltip}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap tabular-nums ${bandingJam.pillClass}`}
              >
                <Clock className="size-3 shrink-0 opacity-80" aria-hidden="true" />
                <span>{bandingJam.labelRingkas}</span>
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
