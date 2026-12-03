'use client'
import { format } from 'date-fns'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { MutasiAntarOutlet, MutasiStatus } from '@/lib/types/mutasi'
import { convertToDistribusiUnit } from '@/lib/format/compositeUnit'
import { ArrowRight, ChevronRight } from 'lucide-react'

const STATUS_META: Record<MutasiStatus, { label: string; dot: string; pill: string }> = {
  menunggu_persetujuan: {
    label: 'Persetujuan',
    dot: 'bg-amber-500',
    pill: 'bg-amber-50 text-amber-800',
  },
  ditolak: {
    label: 'Ditolak',
    dot: 'bg-red-500',
    pill: 'bg-red-50 text-red-700',
  },
  menunggu_pengiriman: {
    label: 'Menunggu Kirim',
    dot: 'bg-blue-500',
    pill: 'bg-blue-50 text-blue-700',
  },
  dikirim: {
    label: 'Dikirim',
    dot: 'bg-indigo-500',
    pill: 'bg-indigo-50 text-indigo-700',
  },
  selesai: {
    label: 'Selesai',
    dot: 'bg-emerald-500',
    pill: 'bg-emerald-50 text-emerald-700',
  },
}

function cleanOutletName(name?: string | null): string {
  if (!name) return '-'
  return name.replace(/^SUKA SHAWARMA\s+/i, '')
}

function StatusPill({ status }: { status: MutasiStatus }) {
  const meta = STATUS_META[status]
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${meta.pill}`}>
      <span className={`size-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  )
}

function formatMutasiItem(it: NonNullable<MutasiAntarOutlet['items']>[number]): string {
  const b = it.bahan_baku
  const distUnit = b?.satuan_distribusi || b?.satuan || ''
  const rawQtyDist = b ? convertToDistribusiUnit(it.qty_diajukan, b) : it.qty_diajukan
  const qtyDist = Math.round(rawQtyDist * 100) / 100
  return `${b?.nama || '-'} (${qtyDist} ${distUnit})`
}

export function MutasiList({
  items,
  emptyMessage,
}: {
  items: MutasiAntarOutlet[]
  emptyMessage?: string
}) {
  const router = useRouter()

  if (items.length === 0) {
    return (
      <div className="text-center py-12 bg-white border border-suka-border/50 rounded-xl">
        <p className="text-suka-text-muted font-medium text-xs">
          {emptyMessage || 'Belum ada riwayat mutasi antar outlet.'}
        </p>
      </div>
    )
  }

  return (
    <>
      {/* Desktop: Calm Full-Width Table */}
      <div className="hidden md:block bg-white border border-suka-border/50 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-suka-surface-warm/80 border-b border-suka-border/40 text-[11px] font-bold uppercase tracking-wider text-suka-text-muted">
                <th className="py-3 px-4 whitespace-nowrap w-40">Waktu</th>
                <th className="py-3 px-4 whitespace-nowrap">Asal → Tujuan</th>
                <th className="py-3 px-4">Daftar Bahan</th>
                <th className="py-3 px-4 whitespace-nowrap w-44">Dibuat Oleh</th>
                <th className="py-3 px-4 whitespace-nowrap w-40">Status</th>
                <th className="py-3 pr-4 pl-2 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-suka-border/30 text-xs">
              {items.map((mutasi) => {
                const list = mutasi.items || []
                const preview = list.slice(0, 3)
                const extra = list.length - preview.length

                return (
                  <tr
                    key={mutasi.id}
                    onClick={() => router.push(`/stok/mutasi/${mutasi.id}`)}
                    className="hover:bg-suka-surface-warm/50 transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-4 whitespace-nowrap text-suka-text-muted tabular-nums align-top">
                      <div className="font-semibold text-suka-text">
                        {format(new Date(mutasi.created_at), 'dd MMM yyyy')}
                      </div>
                      <div className="text-[11px] mt-0.5">
                        {format(new Date(mutasi.created_at), 'HH:mm')} WIB
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top">
                      <Link
                        href={`/stok/mutasi/${mutasi.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-2 font-bold text-suka-text group-hover:text-suka-orange transition-colors"
                      >
                        <span>{cleanOutletName(mutasi.outlet_asal?.nama)}</span>
                        <ArrowRight className="size-3.5 text-suka-text-muted/60 shrink-0" aria-hidden="true" />
                        <span>{cleanOutletName(mutasi.outlet_tujuan?.nama)}</span>
                      </Link>
                      <div className="text-[11px] text-suka-text-muted mt-0.5">
                        {list.length} item bahan
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top">
                      {list.length === 0 ? (
                        <span className="text-suka-text-muted">—</span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-suka-text leading-relaxed">
                          {preview.map((it, idx) => (
                            <span key={it.id} className="inline-flex items-center gap-1">
                              <span>{formatMutasiItem(it)}</span>
                              {idx < preview.length - 1 && (
                                <span className="text-suka-border">·</span>
                              )}
                            </span>
                          ))}
                          {extra > 0 && (
                            <span className="text-[11px] font-semibold text-suka-text-muted">
                              +{extra} lainnya
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap text-suka-text-muted font-medium align-top">
                      {mutasi.creator?.name || '-'}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap align-top">
                      <StatusPill status={mutasi.status} />
                    </td>

                    <td className="py-3 pr-4 pl-2 text-right align-top">
                      <ChevronRight
                        className="size-4 text-suka-text-muted/40 group-hover:text-suka-orange transition-colors inline-block"
                        aria-hidden="true"
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile: Clean Minimal List */}
      <div className="md:hidden bg-white border border-suka-border/50 rounded-xl divide-y divide-suka-border/35 overflow-hidden">
        {items.map((mutasi) => {
          const list = mutasi.items || []
          return (
            <Link
              href={`/stok/mutasi/${mutasi.id}`}
              key={mutasi.id}
              className="block p-3.5 hover:bg-suka-surface-warm/50 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <StatusPill status={mutasi.status} />
                <span className="text-[11px] text-suka-text-muted tabular-nums">
                  {format(new Date(mutasi.created_at), 'dd MMM · HH:mm')}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-bold text-suka-text">
                <span className="truncate">{cleanOutletName(mutasi.outlet_asal?.nama)}</span>
                <ArrowRight className="size-3.5 text-suka-text-muted shrink-0" />
                <span className="truncate">{cleanOutletName(mutasi.outlet_tujuan?.nama)}</span>
              </div>

              {list.length > 0 && (
                <p className="text-xs text-suka-text-muted line-clamp-2">
                  {list.slice(0, 3).map(formatMutasiItem).join(' · ')}
                  {list.length > 3 ? ` · +${list.length - 3} lainnya` : ''}
                </p>
              )}

              <div className="flex items-center justify-between text-[11px] text-suka-text-muted pt-0.5">
                <span>{list.length} item</span>
                <span>{mutasi.creator?.name || '-'}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </>
  )
}
