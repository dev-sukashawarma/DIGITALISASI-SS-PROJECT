'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { X, BadgePercent, Search, HelpCircle, ExternalLink } from 'lucide-react'
import { rupiah } from '@/lib/format'
import { ChannelLogo } from './ChannelLogo'

/** Admin Fee satu saluran penjualan (GoFood, GrabFood, Website, ...). */
export interface AdminFeeChannelItem {
  key: string
  label: string
  /** Omzet kotor saluran — pembagi "% dari omzet saluran". */
  gross: number
  /** Potongan promo/diskon (`total_deductions`). */
  promo: number
  /** Komisi aplikasi (`platform_fee`). */
  komisi: number
  /** Biaya payment gateway (Xendit, khusus pesanan website). */
  biayaBayar: number
  total: number
  orderCount: number
}

/** Baris penyesuaian angka closing (tidak punya saluran). */
export interface AdminFeeAdjustmentItem {
  label: string
  amount: number
}

export interface AdminFeeOutletItem {
  id: string
  name: string
  isMitra?: boolean
  gross: number
  /** Admin Fee per kunci saluran (kunci = AdminFeeChannelItem.key). */
  perChannel: Record<string, number>
  /** Selisih angka closing outlet vs data live (0 bila bulan belum closing). */
  penyesuaian: number
  total: number
}

interface AdminFeeBreakdownModalProps {
  isOpen: boolean
  onClose: () => void
  periodLabel: string
  scopeLabel: string
  grossRevenue: number
  totalAdminFee: number
  totalPromo: number
  totalKomisi: number
  totalBiayaBayar: number
  channels: AdminFeeChannelItem[]
  adjustments: AdminFeeAdjustmentItem[]
  outlets: AdminFeeOutletItem[]
  /** Periode filter Laba Rugi (YYYY-MM-DD) untuk tautan Laporan POS. */
  periode: { from: string; to: string }
  /** Outlet dalam cakupan layar; null = semua outlet. */
  scopeOutletIds: string[] | null
}

// sales_source Laba Rugi → kunci channel Laporan POS (lib/posReport/compute.ts).
const KANAL_LAPORAN_POS: Record<string, string> = {
  pos: 'pos_kasir', endors: 'pos_kasir', gofood: 'gofood', grabfood: 'grabfood', shopeefood: 'shopeefood',
  tiktok: 'tiktokgo', online: 'online', app: 'app', tiktok_shop: 'tiktok_shop', shopee_shop: 'shopee_shop',
}
// Food app yang settlement-nya diunggah di halaman Platform Settlement.
const KANAL_SETTLEMENT = new Set(['gofood', 'grabfood', 'shopeefood', 'tiktok'])

/** Tautan Laporan POS terfilter periode + saluran (+ outlet). null bila saluran tak dikenal. */
function hrefLaporanPos(periode: { from: string; to: string }, outletIds: string[] | null, kanal?: string) {
  const q = new URLSearchParams({ from: periode.from, to: periode.to })
  if (kanal) {
    const ch = KANAL_LAPORAN_POS[kanal]
    if (!ch) return null
    q.set('channel', ch)
    // Toko marketplace hanya ada di outlet SS Online.
    if (ch === 'tiktok_shop' || ch === 'shopee_shop') q.set('outlets', 'ss-online')
  }
  if (!q.has('outlets') && outletIds && outletIds.length > 0) q.set('outlets', outletIds.join(','))
  return `/dashboard/reports/pos?${q.toString()}`
}

const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0)
const minus = (n: number) => (Math.abs(n) < 0.5 ? <span className="text-suka-gray-300">–</span> : `-${rupiah(n)}`)

export function AdminFeeBreakdownModal({
  isOpen,
  onClose,
  periodLabel,
  scopeLabel,
  grossRevenue,
  totalAdminFee,
  totalPromo,
  totalKomisi,
  totalBiayaBayar,
  channels,
  adjustments,
  outlets,
  periode,
  scopeOutletIds,
}: AdminFeeBreakdownModalProps) {
  const [activeTab, setActiveTab] = useState<'channel' | 'outlet'>('channel')
  const [outletQuery, setOutletQuery] = useState('')

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Kolom tab outlet = saluran yang punya Admin Fee, urut terbesar.
  const outletColumns = useMemo(() => channels.filter((c) => Math.abs(c.total) >= 0.5), [channels])
  const adaPenyesuaianOutlet = useMemo(() => outlets.some((o) => Math.abs(o.penyesuaian) >= 0.5), [outlets])

  const filteredOutlets = useMemo(() => {
    const q = outletQuery.trim().toLowerCase()
    return outlets
      .filter((o) => Math.abs(o.total) >= 0.5)
      .filter((o) => !q || o.name.toLowerCase().includes(q))
      .sort((a, b) => b.total - a.total)
  }, [outlets, outletQuery])

  if (!isOpen) return null

  const totalPenyesuaian = adjustments.reduce((s, a) => s + a.amount, 0)
  const outletTotalPerKolom = (key: string) => filteredOutlets.reduce((s, o) => s + (o.perChannel[key] ?? 0), 0)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Rincian Admin Fee"
        className="w-full max-w-6xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] border border-suka-gray-100 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-suka-gray-100 bg-suka-gray-50/70">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-purple-100/80 flex items-center justify-center text-purple-600 shadow-2xs">
              <BadgePercent className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-suka-brown tracking-tight">Rincian Admin Fee</h2>
              <p className="text-xs text-suka-gray-500 font-medium mt-0.5">
                {scopeLabel} · <span className="text-suka-brown font-semibold">{periodLabel}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-2 rounded-xl text-suka-gray-400 hover:text-suka-brown hover:bg-suka-gray-200/60 transition-colors active:scale-95 cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Ringkasan */}
        <div className="p-5 sm:p-6 bg-gradient-to-b from-suka-gray-50/40 to-white border-b border-suka-gray-100">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
            <div className="min-w-0 bg-purple-50/60 p-3.5 sm:p-4 rounded-2xl border border-purple-200/70 shadow-2xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700 truncate">Total Admin Fee</p>
              <h3 className="text-base sm:text-lg xl:text-xl font-black text-purple-800 tracking-tight mt-1 whitespace-nowrap tabular-nums">
                -{rupiah(totalAdminFee)}
              </h3>
              <p className="text-[11px] font-semibold text-purple-600 mt-1 truncate">
                {pct(totalAdminFee, grossRevenue).toFixed(1)}% dari Omzet {rupiah(grossRevenue)}
              </p>
            </div>
            <div className="min-w-0 bg-white p-3.5 sm:p-4 rounded-2xl border border-suka-gray-200/80 shadow-2xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-suka-gray-500 truncate">Promo / Diskon</p>
              <h3 className="text-base sm:text-lg xl:text-xl font-black text-suka-brown tracking-tight mt-1 whitespace-nowrap tabular-nums">
                -{rupiah(totalPromo)}
              </h3>
              <p className="text-[11px] font-semibold text-suka-gray-400 mt-1 truncate">
                {pct(totalPromo, totalAdminFee).toFixed(1)}% dari Admin Fee
              </p>
            </div>
            <div className="min-w-0 bg-white p-3.5 sm:p-4 rounded-2xl border border-suka-gray-200/80 shadow-2xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-suka-gray-500 truncate">Komisi Aplikasi</p>
              <h3 className="text-base sm:text-lg xl:text-xl font-black text-suka-brown tracking-tight mt-1 whitespace-nowrap tabular-nums">
                -{rupiah(totalKomisi)}
              </h3>
              <p className="text-[11px] font-semibold text-suka-gray-400 mt-1 truncate">
                {pct(totalKomisi, totalAdminFee).toFixed(1)}% dari Admin Fee
              </p>
            </div>
            <div className="min-w-0 bg-white p-3.5 sm:p-4 rounded-2xl border border-suka-gray-200/80 shadow-2xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-suka-gray-500 truncate">
                {Math.abs(totalPenyesuaian) >= 0.5 ? 'Xendit & Closing' : 'Biaya Bayar (Xendit)'}
              </p>
              <h3 className="text-base sm:text-lg xl:text-xl font-black text-suka-brown tracking-tight mt-1 whitespace-nowrap tabular-nums">
                -{rupiah(totalBiayaBayar + totalPenyesuaian)}
              </h3>
              <p className="text-[11px] font-semibold text-suka-gray-400 mt-1 truncate">
                {Math.abs(totalPenyesuaian) >= 0.5
                  ? `Xendit ${rupiah(totalBiayaBayar)} · Closing ${rupiah(totalPenyesuaian)}`
                  : 'Pesanan website (QRIS/VA)'}
              </p>
            </div>
          </div>
        </div>

        {/* Tab */}
        <div className="px-6 pt-4 pb-2.5 border-b border-suka-gray-100 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-suka-gray-100 rounded-xl">
            {([
              ['channel', `Per Aplikasi / Saluran (${channels.length})`],
              ['outlet', `Per Outlet (${outlets.filter((o) => Math.abs(o.total) >= 0.5).length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === key
                    ? 'bg-white text-suka-brown shadow-xs border border-suka-gray-200/50'
                    : 'text-suka-gray-500 hover:text-suka-brown'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {activeTab === 'outlet' && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-suka-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari outlet..."
                value={outletQuery}
                onChange={(e) => setOutletQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-suka-gray-200 rounded-xl focus:outline-hidden focus:border-suka-orange w-36 sm:w-52"
              />
            </div>
          )}
        </div>

        {/* Isi */}
        <div className="overflow-y-auto p-5 sm:p-6 max-h-[52vh]">
          {activeTab === 'channel' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-suka-gray-200 text-suka-gray-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="pb-3 pl-3">Aplikasi / Saluran</th>
                    <th className="pb-3 text-right">Omzet Kotor</th>
                    <th className="pb-3 text-right">Promo</th>
                    <th className="pb-3 text-right">Komisi</th>
                    <th className="pb-3 text-right">Xendit</th>
                    <th className="pb-3 text-right">Total Admin Fee</th>
                    <th className="pb-3 text-right" title="Admin Fee dibagi omzet kotor saluran itu sendiri">% Omzet Saluran</th>
                    <th className="pb-3 text-right pr-3">Porsi Admin Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-suka-gray-100 font-medium">
                  {channels.map((ch) => {
                    const porsi = pct(ch.total, totalAdminFee)
                    return (
                      <tr key={ch.key} className="hover:bg-suka-gray-50/80 transition-colors">
                        <td className="py-3 pl-3">
                          <div className="flex items-center gap-3">
                            <ChannelLogo channelKey={ch.key} size="md" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-bold text-suka-brown text-sm tracking-tight">{ch.label}</span>
                              {ch.orderCount > 0 && (
                                <span className="text-[11px] text-suka-gray-400 font-medium mt-0.5">
                                  {ch.orderCount.toLocaleString('id-ID')} pesanan
                                </span>
                              )}
                              <div className="flex items-center gap-2.5 mt-1 text-[11px] font-semibold">
                                {(() => {
                                  const href = hrefLaporanPos(periode, scopeOutletIds, ch.key)
                                  return href ? (
                                    <Link
                                      href={href}
                                      target="_blank"
                                      title="Laporan POS per pesanan, terfilter saluran & periode ini"
                                      className="inline-flex items-center gap-0.5 text-purple-700 hover:text-purple-900 underline decoration-dotted underline-offset-2"
                                    >
                                      Laporan POS <ExternalLink className="w-3 h-3" />
                                    </Link>
                                  ) : null
                                })()}
                                {KANAL_SETTLEMENT.has(ch.key) && (
                                  <Link
                                    href="/dashboard/platform-settlement?tab=history"
                                    target="_blank"
                                    title="Riwayat unggah settlement food app (promo & komisi dari file asli platform)"
                                    className="inline-flex items-center gap-0.5 text-suka-gray-500 hover:text-suka-brown underline decoration-dotted underline-offset-2"
                                  >
                                    Settlement <ExternalLink className="w-3 h-3" />
                                  </Link>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-right font-semibold text-suka-gray-600 tabular-nums whitespace-nowrap">{rupiah(ch.gross)}</td>
                        <td className="py-3 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(ch.promo)}</td>
                        <td className="py-3 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(ch.komisi)}</td>
                        <td className="py-3 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(ch.biayaBayar)}</td>
                        <td className="py-3 text-right font-black text-purple-800 text-sm tabular-nums whitespace-nowrap">{minus(ch.total)}</td>
                        <td className="py-3 text-right font-bold text-suka-brown tabular-nums">
                          {ch.gross > 0 ? `${pct(ch.total, ch.gross).toFixed(1)}%` : '–'}
                        </td>
                        <td className="py-3 text-right pr-3">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span className="font-bold text-xs text-suka-brown tabular-nums">{porsi.toFixed(1)}%</span>
                            <div className="w-20 h-1.5 bg-suka-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-purple-500 rounded-full" style={{ width: `${Math.min(100, Math.max(2, porsi))}%` }} />
                            </div>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {adjustments.map((a) => (
                    <tr key={a.label} className="bg-amber-50/40">
                      <td className="py-2.5 pl-3 text-[11px] font-semibold text-amber-800 italic" colSpan={5}>{a.label}</td>
                      <td className="py-2.5 text-right font-bold text-amber-800 tabular-nums whitespace-nowrap">{minus(a.amount)}</td>
                      <td />
                      <td className="py-2.5 text-right pr-3 text-[11px] font-bold text-amber-800 tabular-nums">
                        {pct(a.amount, totalAdminFee).toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-suka-brown/20 bg-suka-cream/40 font-black text-sm text-suka-brown">
                    <td className="py-3.5 pl-3 uppercase tracking-wider text-xs">Total</td>
                    <td className="py-3.5 text-right tabular-nums whitespace-nowrap">{rupiah(grossRevenue)}</td>
                    <td className="py-3.5 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(totalPromo)}</td>
                    <td className="py-3.5 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(totalKomisi)}</td>
                    <td className="py-3.5 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(totalBiayaBayar)}</td>
                    <td className="py-3.5 text-right text-purple-800 tabular-nums whitespace-nowrap">{minus(totalAdminFee)}</td>
                    <td className="py-3.5 text-right tabular-nums">{pct(totalAdminFee, grossRevenue).toFixed(1)}%</td>
                    <td className="py-3.5 text-right pr-3">100%</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : filteredOutlets.length === 0 ? (
            <div className="text-center py-10 text-suka-gray-400 text-xs">Tidak ada outlet dengan Admin Fee yang cocok.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-suka-gray-200 text-suka-gray-400 font-bold uppercase tracking-wider text-[10px]">
                    <th className="pb-3 pl-3 sticky left-0 bg-white">Outlet</th>
                    {outletColumns.map((c) => (
                      <th key={c.key} className="pb-3 text-right whitespace-nowrap px-2">{c.label}</th>
                    ))}
                    {adaPenyesuaianOutlet && <th className="pb-3 text-right whitespace-nowrap px-2">Penyesuaian Closing</th>}
                    <th className="pb-3 text-right px-2">Total</th>
                    <th className="pb-3 text-right pr-3 whitespace-nowrap">% Omzet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-suka-gray-100 font-medium">
                  {filteredOutlets.map((o) => (
                    <tr key={o.id} className="hover:bg-suka-gray-50/80 transition-colors">
                      <td className="py-3 pl-3 sticky left-0 bg-white">
                        <div className="flex items-center gap-2">
                          <Link
                            href={hrefLaporanPos(periode, [o.id]) ?? '#'}
                            target="_blank"
                            title="Laporan POS outlet ini untuk periode yang sama"
                            className="font-bold text-suka-brown text-sm whitespace-nowrap hover:text-purple-700 underline decoration-dotted decoration-suka-gray-300 underline-offset-2"
                          >
                            {o.name}
                          </Link>
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                              o.isMitra ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {o.isMitra ? 'Mitra' : 'Pusat'}
                          </span>
                        </div>
                      </td>
                      {outletColumns.map((c) => (
                        <td key={c.key} className="py-3 text-right text-rose-600 tabular-nums whitespace-nowrap px-2">{minus(o.perChannel[c.key] ?? 0)}</td>
                      ))}
                      {adaPenyesuaianOutlet && (
                        <td className="py-3 text-right text-amber-800 tabular-nums whitespace-nowrap px-2">{minus(o.penyesuaian)}</td>
                      )}
                      <td className="py-3 text-right font-black text-purple-800 text-sm tabular-nums whitespace-nowrap px-2">{minus(o.total)}</td>
                      <td className="py-3 text-right pr-3 font-bold text-suka-gray-600 tabular-nums">
                        {o.gross > 0 ? `${pct(o.total, o.gross).toFixed(1)}%` : '–'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-suka-brown/20 bg-suka-cream/40 font-black text-sm text-suka-brown">
                    <td className="py-3.5 pl-3 uppercase tracking-wider text-xs sticky left-0 bg-suka-cream/40">Total</td>
                    {outletColumns.map((c) => (
                      <td key={c.key} className="py-3.5 text-right text-rose-600 tabular-nums whitespace-nowrap px-2">{minus(outletTotalPerKolom(c.key))}</td>
                    ))}
                    {adaPenyesuaianOutlet && (
                      <td className="py-3.5 text-right text-amber-800 tabular-nums whitespace-nowrap px-2">
                        {minus(filteredOutlets.reduce((s, o) => s + o.penyesuaian, 0))}
                      </td>
                    )}
                    <td className="py-3.5 text-right text-purple-800 tabular-nums whitespace-nowrap px-2">
                      {minus(filteredOutlets.reduce((s, o) => s + o.total, 0))}
                    </td>
                    <td className="py-3.5 pr-3" />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-suka-gray-100 bg-suka-gray-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-suka-gray-500">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-suka-gray-400 shrink-0" />
            <span>
              <strong>Promo</strong> = potongan harga/diskon pesanan. <strong>Komisi</strong> = biaya layanan yang dipotong aplikasi (Grab, TikTok Go, dll.).
              <strong> Xendit</strong> = biaya pembayaran pesanan website. Total Admin Fee = angka di card.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-suka-brown text-white text-xs font-bold rounded-xl hover:bg-suka-brown/90 transition-all self-end sm:self-auto cursor-pointer shadow-2xs active:scale-95"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}
