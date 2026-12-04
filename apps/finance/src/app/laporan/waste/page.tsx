'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'
import { createSupabaseBrowserClient } from '@suka/auth'
import { useScopedFilter } from '@/hooks/useScopedFilter'
import { useOutlets } from '@/hooks/useOutlets'
import { useWasteBreakdown } from '@/hooks/useWasteBreakdown'
import { aggregateByOutlet, aggregateByDate, aggregateByBahanAndReason } from '@/lib/wasteBreakdown'
import { PeriodFilter } from '@/components/PeriodFilter'
import { PageHeader, StatTile, Section, StatTilesSkeleton } from '@/components/ui'
import { rupiah } from '@/lib/format'
import CountUp from 'react-countup'
import { TrendingDown, Target, Flame, X } from 'lucide-react'
import { useBudgetLoss } from '@/hooks/useBudgetLoss'
import { computeWasteGap } from '@/lib/wasteGap'

type OrderCancelWasteBatch = {
  id: string
  outlet_name: string
  order_number: number | null
  sales_channel: string | null
  batch_notes: string | null
  photo_url: string | null
  nilai: number
  created_at: string
  menu_items_snapshot: { menu_item_name: string; quantity: number }[]
  batch_items: { id: string; bahan_nama: string; qty_kecil: number; satuan_kecil: string; nilai: number }[]
}

const fmtChannel = (ch?: string | null) => {
  const s = (ch || 'pos').toLowerCase()
  if (s === 'gofood') return 'GoFood'
  if (s === 'grabfood') return 'GrabFood'
  if (s === 'shopeefood') return 'ShopeeFood'
  if (s === 'tiktok') return 'TikTok'
  if (s === 'tiktokgo') return 'TikTok Go'
  if (s === 'online') return 'Online'
  return 'POS'
}

const WasteTrendChart = dynamic(
  () => import('@/components/WasteTrendChart').then((m) => m.WasteTrendChart),
  { ssr: false, loading: () => <div className="h-64 bg-white rounded-2xl border border-suka-gray-200 animate-pulse" /> }
)

export default function WastePage() {
  const { data: outlets = [] } = useOutlets()
  const { filter, setFilter, lockedOutletId } = useScopedFilter()
  const [selectedBatch, setSelectedBatch] = useState<OrderCancelWasteBatch | null>(null)

  const { rows, loading: wasteLoading, error: wasteError } = useWasteBreakdown(filter)
  const budgetLoss = useBudgetLoss(filter)
  const supabase = useMemo(() => createSupabaseBrowserClient(), [])

  const orderCancelQuery = useQuery<OrderCancelWasteBatch[]>({
    queryKey: ['finance_waste_order_cancel', filter.from, filter.to, filter.outletId],
    staleTime: 2 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_waste_incidents', {
        p_from: filter.from,
        p_to: filter.to,
        p_outlet_id: filter.outletId === 'all' ? null : filter.outletId,
        p_limit: 50,
        p_offset: 0,
        p_channel: 'order_cancel',
      })
      if (error) return []
      return (data ?? []).map((r: any) => ({
        id: r.id as string,
        outlet_name: r.outlet_name as string,
        order_number: r.order_number != null ? Number(r.order_number) : null,
        sales_channel: (r.sales_channel as string) ?? null,
        batch_notes: (r.batch_notes as string) ?? null,
        photo_url: (r.photo_url as string) ?? null,
        nilai: Number(r.nilai) || 0,
        created_at: r.created_at as string,
        menu_items_snapshot: Array.isArray(r.menu_items_snapshot) ? r.menu_items_snapshot : [],
        batch_items: Array.isArray(r.batch_items)
          ? r.batch_items.map((bi: any) => ({
              id: bi.id as string,
              bahan_nama: bi.bahan_nama as string,
              qty_kecil: Number(bi.qty_kecil) || 0,
              satuan_kecil: (bi.satuan_kecil as string) ?? '',
              nilai: Number(bi.nilai) || 0,
            }))
          : [],
      }))
    },
  })
  const orderCancelBatches = orderCancelQuery.data ?? []

  const loading = wasteLoading || budgetLoss.loading
  const error = wasteError || budgetLoss.error

  const totalNilai = useMemo(() => rows.reduce((s, r) => s + r.nilai, 0), [rows])
  const byOutlet = useMemo(() => aggregateByOutlet(rows), [rows])
  const byBahanAndReason = useMemo(() => aggregateByBahanAndReason(rows), [rows])
  const byDate = useMemo(() => aggregateByDate(rows), [rows])
  const totalBudget = useMemo(() => budgetLoss.rows.reduce((s, r) => s + r.budget_loss, 0), [budgetLoss.rows])
  const gap = useMemo(() => computeWasteGap(totalNilai, totalBudget), [totalNilai, totalBudget])
  const budgetByOutlet = useMemo(() => {
    const map = new Map<string, number>()
    budgetLoss.rows.forEach(r => map.set(r.outlet_id, r.budget_loss))
    return map
  }, [budgetLoss.rows])

  return (
    <div className="space-y-6">
      <PageHeader title="Kerugian Waste" description="Rincian waste bahan baku yang sudah di-approve">
        <PeriodFilter value={filter} onChange={setFilter} outlets={outlets} lockedOutletId={lockedOutletId} hideSource />
      </PageHeader>

      {error && (
        <div className="p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm">
          Gagal memuat data waste: {error}
        </div>
      )}

      {loading ? (
        <StatTilesSkeleton count={3} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatTile
              label="Total Kerugian Waste"
              value={<><span className="text-lg align-top">Rp </span><CountUp end={totalNilai} duration={1} separator="." /></>}
              sub="Approved, periode terpilih"
              icon={TrendingDown}
              accent="red"
            />
            <StatTile
              label="Budget Loss (BOM)"
              value={<><span className="text-lg align-top">Rp </span><CountUp end={totalBudget} duration={1} separator="." /></>}
              sub="Alokasi Loss dari resep x qty terjual"
              icon={Target}
              accent="brown"
            />
            <StatTile
              label="Gap %"
              value={gap.gapPct === null ? 'N/A' : <><CountUp end={gap.gapPct} duration={1} decimals={1} /> %</>}
              sub={gap.gapPct === null ? 'Belum ada budget pada periode ini' : gap.gapPct > 0 ? 'Waste melebihi alokasi BOM' : 'Di bawah alokasi BOM'}
              icon={TrendingDown}
              accent={gap.gapPct === null ? 'brown' : gap.gapPct > 0 ? 'red' : 'green'}
            />
          </div>

          <Section title="Tren Waktu">
            <WasteTrendChart data={byDate} />
          </Section>

          {/* Layout berubah tergantung apakah filter outlet 'all' atau spesifik */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {filter.outletId === 'all' && (
              <div className="bg-white rounded-2xl border border-suka-gray-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-suka-gray-100">
                  <h3 className="font-extrabold text-suka-brown text-sm tracking-tight uppercase">Ranking per Outlet</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-amber-50/50 text-left text-gray-500 font-bold border-b border-suka-gray-100">
                        <th className="py-3 px-6">Outlet</th>
                        <th className="py-3 px-6 text-right">Nilai</th>
                        <th className="py-3 px-6 text-right">Budget Loss</th>
                        <th className="py-3 px-6 text-right">Gap %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-suka-gray-100 font-medium">
                      {byOutlet.length === 0 ? (
                        <tr><td colSpan={4} className="py-8 text-center text-gray-400">Belum ada waste pada periode ini</td></tr>
                      ) : byOutlet.map(o => {
                        const budget = budgetByOutlet.get(o.id) ?? 0
                        const rowGap = computeWasteGap(o.nilai, budget)
                        return (
                          <tr key={o.id}>
                            <td className="py-3 px-6 text-suka-brown font-bold">{o.name.replace('SUKA SHAWARMA ', '')}</td>
                            <td className="py-3 px-6 text-right text-rose-700 font-extrabold">{rupiah(o.nilai)}</td>
                            <td className="py-3 px-6 text-right text-gray-600">{rupiah(budget)}</td>
                            <td className={`py-3 px-6 text-right font-bold ${rowGap.gapPct === null ? 'text-gray-400' : rowGap.gapPct > 0 ? 'text-rose-700' : 'text-emerald-600'}`}>
                              {rowGap.gapPct === null ? 'N/A' : `${rowGap.gapPct.toFixed(1)}%`}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className={`bg-white rounded-2xl border border-suka-gray-200 shadow-sm overflow-hidden ${filter.outletId !== 'all' ? 'lg:col-span-2' : ''}`}>
              <div className="px-6 py-4 border-b border-suka-gray-100">
                <h3 className="font-extrabold text-suka-brown text-sm tracking-tight uppercase">Rincian Waste</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-amber-50/50 text-left text-gray-500 font-bold border-b border-suka-gray-100">
                      <th className="py-3 px-6">Tanggal</th>
                      <th className="py-3 px-6">Bahan Baku</th>
                      <th className="py-3 px-6">Alasan</th>
                      <th className="py-3 px-6 text-right">Qty</th>
                      <th className="py-3 px-6 text-right">HPP / satuan</th>
                      <th className="py-3 px-6 text-right">Nilai</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-suka-gray-100 font-medium">
                    {byBahanAndReason.length === 0 ? (
                      <tr><td colSpan={6} className="py-8 text-center text-gray-400">Belum ada waste pada periode ini</td></tr>
                    ) : byBahanAndReason.map(b => (
                      <tr key={b.id}>
                        <td className="py-3 px-6 text-gray-600 whitespace-nowrap">
                          {new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(b.tanggal))}
                        </td>
                        <td className="py-3 px-6 text-gray-900 font-bold">{b.bahan_nama}</td>
                        <td className="py-3 px-6 text-gray-600">{b.reason}</td>
                        <td className="py-3 px-6 text-right text-gray-600">{b.qty_kecil} {b.satuan_kecil}</td>
                        <td className="py-3 px-6 text-right text-gray-600">{rupiah(b.hpp_kecil)}</td>
                        <td className="py-3 px-6 text-right text-rose-700 font-extrabold">{rupiah(b.nilai)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          {/* Pesanan Dibatalkan (Sudah Dimasak / Auto-BOM) */}
          {orderCancelBatches.length > 0 && (
            <div className="bg-white rounded-2xl border border-suka-gray-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-suka-gray-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-rose-600" />
                  <h3 className="font-extrabold text-suka-brown text-sm tracking-tight uppercase">
                    Waste Pesanan Dibatalkan (Auto-BOM)
                  </h3>
                </div>
                <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                  {orderCancelBatches.length} Pesanan &middot; {rupiah(orderCancelBatches.reduce((s, b) => s + b.nilai, 0))}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-amber-50/50 text-left text-gray-500 font-bold border-b border-suka-gray-100">
                      <th className="py-3 px-6">Tanggal</th>
                      <th className="py-3 px-6">Outlet</th>
                      <th className="py-3 px-6">Pesanan &amp; Channel</th>
                      <th className="py-3 px-6">Menu</th>
                      <th className="py-3 px-6 text-right">Bahan</th>
                      <th className="py-3 px-6 text-right">Nilai Kerugian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-suka-gray-100 font-medium">
                    {orderCancelBatches.map((b) => (
                      <tr
                        key={b.id}
                        onClick={() => setSelectedBatch(b)}
                        className="hover:bg-amber-50/40 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-6 text-gray-600 whitespace-nowrap">
                          {new Intl.DateTimeFormat('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Asia/Jakarta',
                          }).format(new Date(b.created_at))}
                        </td>
                        <td className="py-3 px-6 text-suka-brown font-bold">
                          {b.outlet_name.replace('SUKA SHAWARMA ', '')}
                        </td>
                        <td className="py-3 px-6">
                          <span className="font-bold text-gray-900">#{b.order_number ?? '-'}</span>{' '}
                          <span className="ml-1 px-2 py-0.5 rounded-full bg-pink-50 text-pink-700 border border-pink-200 text-[10px] font-bold uppercase">
                            {fmtChannel(b.sales_channel)}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-gray-600 max-w-[220px] truncate">
                          {b.menu_items_snapshot.map((m) => `${m.quantity}x ${m.menu_item_name}`).join(', ') || '—'}
                        </td>
                        <td className="py-3 px-6 text-right text-gray-600 whitespace-nowrap">
                          {b.batch_items.length} bahan
                        </td>
                        <td className="py-3 px-6 text-right text-rose-700 font-extrabold whitespace-nowrap">
                          {rupiah(b.nilai)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {selectedBatch && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
              onClick={() => setSelectedBatch(null)}
            >
              <div
                className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto shadow-2xl border border-suka-gray-200"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-5 py-4 border-b border-suka-gray-100 flex items-center justify-between">
                  <div>
                    <h4 className="font-extrabold text-suka-brown">
                      Pesanan #{selectedBatch.order_number ?? '-'} &middot; {fmtChannel(selectedBatch.sales_channel)}
                    </h4>
                    <p className="text-xs text-gray-500">{selectedBatch.outlet_name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBatch(null)}
                    className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-5 space-y-4 text-xs">
                  {selectedBatch.batch_notes && (
                    <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                      <p className="text-[10px] font-bold uppercase text-gray-400">Alasan Pembatalan</p>
                      <p className="font-semibold text-gray-800 mt-0.5">&ldquo;{selectedBatch.batch_notes}&rdquo;</p>
                    </div>
                  )}
                  <div className="rounded-xl border border-gray-200 divide-y divide-gray-100">
                    {selectedBatch.batch_items.map((bi) => (
                      <div key={bi.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                        <span className="font-bold text-gray-900">{bi.bahan_nama}</span>
                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="text-gray-500">
                            {bi.qty_kecil.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {bi.satuan_kecil}
                          </span>
                          <span className="font-extrabold text-rose-700 w-20 text-right">{rupiah(bi.nilai)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  {selectedBatch.photo_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selectedBatch.photo_url}
                      alt="Foto bukti waste pesanan batal"
                      className="w-full max-h-60 object-contain rounded-xl border border-gray-200 bg-gray-50"
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
