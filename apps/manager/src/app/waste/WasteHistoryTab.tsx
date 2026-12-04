'use client'

import React, { useState } from 'react'
import {
  TrendingDown,
  AlertOctagon,
  Calendar,
  Building2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  X,
  CheckCircle,
  XCircle,
  AlertCircle,
} from 'lucide-react'
import type { WasteHistoryItem, WasteSummaryData } from '../actions/waste'
import { presetRange } from '../../lib/period'

const formatRupiah = (amount: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

const formatWIB = (ts: string) => {
  try {
    const d = new Date(ts)
    return (
      d.toLocaleDateString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }) +
      ' ' +
      d.toLocaleTimeString('id-ID', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    )
  } catch {
    return ts
  }
}

interface WasteHistoryTabProps {
  summary: WasteSummaryData
  historyItems: WasteHistoryItem[]
  loading: boolean
  totalCount: number
  page: number
  totalPages: number
  onPageChange: (newPage: number) => void
  statusFilter: string
  onStatusFilterChange: (status: string) => void
  dateRange: { from: string; to: string }
  onDateRangeChange: (range: { from: string; to: string }) => void
}

export default function WasteHistoryTab({
  summary,
  historyItems,
  loading,
  totalCount,
  page,
  totalPages,
  onPageChange,
  statusFilter,
  onStatusFilterChange,
  dateRange,
  onDateRangeChange,
}: WasteHistoryTabProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<{ url: string; title: string } | null>(null)
  const [selectedBatch, setSelectedBatch] = useState<WasteHistoryItem | null>(null)
  const [selectedRejection, setSelectedRejection] = useState<{
    bahan: string
    reason: string
    outlet: string
  } | null>(null)

  const formatChannel = (ch?: string | null) => {
    const s = (ch || 'pos').toLowerCase()
    if (s === 'gofood') return 'GoFood'
    if (s === 'grabfood') return 'GrabFood'
    if (s === 'shopeefood') return 'ShopeeFood'
    if (s === 'tiktok') return 'TikTok'
    if (s === 'tiktokgo') return 'TikTok Go'
    if (s === 'online') return 'Online'
    return 'POS'
  }

  // Preset ranges (WIB Asia/Jakarta)
  const setPreset = (type: 'today' | '7d' | '30d') => {
    const range = presetRange(type)
    onDateRangeChange(range)
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Total Kerugian Rp */}
        <div className="bg-white rounded-2xl p-5 border border-suka-brown/10 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">
              Total Kerugian Waste
            </span>
            <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-black text-red-600 tracking-tight">
              {formatRupiah(summary.totalNilaiWaste)}
            </h3>
            <p className="text-[11px] font-semibold text-suka-gray-400 mt-0.5">
              Dari laporan yang telah disetujui (Approved)
            </p>
          </div>
        </div>

        {/* Card 2: Total Insiden */}
        <div className="bg-white rounded-2xl p-5 border border-suka-brown/10 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">
              Insiden Dilaporkan
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertOctagon className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-2xl font-black text-suka-brown tracking-tight">
              {summary.totalIncidents} <span className="text-sm font-bold text-suka-gray-400">Kejadian</span>
            </h3>
            <p className="text-[11px] font-semibold text-suka-gray-400 mt-0.5">
              Tercatat pada periode terpilih
            </p>
          </div>
        </div>

        {/* Card 3: Top Item Terbuang */}
        <div className="bg-white rounded-2xl p-5 border border-suka-brown/10 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">
              Bahan Paling Banyak Terbuang
            </span>
            <div className="w-8 h-8 rounded-xl bg-suka-cream text-suka-brown flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2.5 space-y-1">
            {summary.topItems.length > 0 ? (
              summary.topItems.slice(0, 2).map((item, idx) => (
                <div key={idx} className="flex justify-between items-center text-xs">
                  <span className="font-bold text-suka-brown truncate max-w-[150px]">
                    {idx + 1}. {item.nama}
                  </span>
                  <span className="font-semibold text-red-600">
                    {item.qty_kecil.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {item.satuan_kecil} ({formatRupiah(item.nilai)})
                  </span>
                </div>
              ))
            ) : (
              <p className="text-xs text-suka-gray-400 italic pt-1">Belum ada data waste</p>
            )}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-suka-brown/10 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        {/* Preset Date Buttons */}
        <div className="flex items-center flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setPreset('today')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-suka-brown/15 text-suka-brown hover:bg-suka-cream transition-colors cursor-pointer"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => setPreset('7d')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-suka-brown/15 text-suka-brown hover:bg-suka-cream transition-colors cursor-pointer"
          >
            7 Hari
          </button>
          <button
            type="button"
            onClick={() => setPreset('30d')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold border border-suka-brown/15 text-suka-brown hover:bg-suka-cream transition-colors cursor-pointer"
          >
            30 Hari
          </button>

          <div className="flex items-center gap-1.5 ml-1">
            <input
              type="date"
              value={dateRange.from}
              onChange={(e) => onDateRangeChange({ ...dateRange, from: e.target.value })}
              className="text-xs p-1.5 rounded-xl border border-suka-brown/20 bg-white text-suka-brown font-semibold focus:outline-none focus:border-suka-orange"
            />
            <span className="text-xs text-suka-gray-400">-</span>
            <input
              type="date"
              value={dateRange.to}
              onChange={(e) => onDateRangeChange({ ...dateRange, to: e.target.value })}
              className="text-xs p-1.5 rounded-xl border border-suka-brown/20 bg-white text-suka-brown font-semibold focus:outline-none focus:border-suka-orange"
            />
          </div>
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <label className="text-xs font-bold text-suka-gray-500">Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="text-xs py-1.5 px-3 rounded-xl border border-suka-brown/20 bg-white text-suka-brown font-bold focus:outline-none focus:border-suka-orange cursor-pointer"
          >
            <option value="all">Semua Status (Approved & Rejected)</option>
            <option value="APPROVED">Hanya Approved</option>
            <option value="REJECTED">Hanya Rejected</option>
          </select>
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white rounded-2xl border border-suka-brown/10 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-suka-brown">
            <thead className="bg-suka-gray-50/80 border-b border-suka-brown/10 text-[11px] font-black uppercase text-suka-gray-500 tracking-wider">
              <tr>
                <th className="px-4 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Outlet</th>
                <th className="px-4 py-3.5">Bahan Baku</th>
                <th className="px-4 py-3.5 text-right">Kuantitas</th>
                <th className="px-4 py-3.5 text-right">Estimasi Kerugian</th>
                <th className="px-4 py-3.5">Alasan & Bukti</th>
                <th className="px-4 py-3.5">Pelapor</th>
                <th className="px-4 py-3.5 text-center">Status</th>
                <th className="px-4 py-3.5">Approver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-suka-brown/5">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-suka-gray-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-suka-orange mb-2" />
                    <span>Memuat riwayat waste...</span>
                  </td>
                </tr>
              ) : historyItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-suka-gray-400 font-medium">
                    Tidak ada riwayat waste pada filter ini.
                  </td>
                </tr>
              ) : (
                historyItems.map((item) => (
                  <tr key={item.id} className="hover:bg-suka-cream/30 transition-colors">
                    <td className="px-4 py-3 font-semibold text-suka-gray-500 whitespace-nowrap">
                      {formatWIB(item.created_at)}
                    </td>
                    <td className="px-4 py-3 font-bold text-suka-brown whitespace-nowrap">
                      {item.outlet_name}
                    </td>
                    <td className="px-4 py-3 font-black text-suka-brown">
                      {item.is_batch ? (
                        <button
                          type="button"
                          onClick={() => setSelectedBatch(item)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="group-hover:text-suka-orange transition-colors">
                              {item.bahan_nama}
                            </span>
                            {item.sales_channel && (
                              <span className="px-1.5 py-0.5 rounded bg-pink-50 text-pink-700 border border-pink-200 text-[10px] font-black uppercase">
                                {formatChannel(item.sales_channel)}
                              </span>
                            )}
                          </div>
                          {item.menu_items_snapshot && item.menu_items_snapshot.length > 0 && (
                            <p className="text-[10px] font-semibold text-suka-gray-400 truncate max-w-[210px] mt-0.5">
                              {item.menu_items_snapshot.map((m) => `${m.quantity}x ${m.menu_item_name}`).join(', ')}
                            </p>
                          )}
                        </button>
                      ) : (
                        item.bahan_nama
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-suka-brown whitespace-nowrap">
                      {item.is_batch ? (
                        <button
                          type="button"
                          onClick={() => setSelectedBatch(item)}
                          className="text-[11px] font-bold text-suka-orange hover:underline cursor-pointer"
                        >
                          Lihat detail
                        </button>
                      ) : (
                        <>
                          <div>{item.qty.toLocaleString('id-ID', { maximumFractionDigits: 4 })} {item.satuan}</div>
                          {item.satuan_kecil && item.satuan_kecil.toLowerCase() !== item.satuan.toLowerCase() && (
                            <div className="text-[10px] font-semibold text-suka-gray-400">
                              ({item.qty_kecil.toLocaleString('id-ID', { maximumFractionDigits: 2 })} {item.satuan_kecil})
                            </div>
                          )}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-red-600 whitespace-nowrap">
                      {formatRupiah(item.nilai_waste)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-suka-brown max-w-[150px] truncate block" title={item.reason}>
                          {item.reason}
                        </span>
                        {item.photo_url && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPhoto({
                                url: item.photo_url!,
                                title: `${item.bahan_nama} - ${item.outlet_name}`,
                              })
                            }
                            className="text-suka-orange hover:text-suka-orange/80 p-1 rounded hover:bg-suka-orange/10 cursor-pointer"
                            title="Lihat foto bukti"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-suka-gray-500 whitespace-nowrap">
                      {item.reporter_name}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      {item.status === 'APPROVED' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle className="w-3 h-3" />
                          APPROVED
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedRejection({
                              bahan: item.bahan_nama,
                              outlet: item.outlet_name,
                              reason: item.rejection_reason || 'Tidak ada catatan penolakan',
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-3 h-3" />
                          REJECTED
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-suka-gray-500 font-medium whitespace-nowrap">
                      {item.approver_name || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-suka-brown/10 flex items-center justify-between text-xs font-bold text-suka-gray-500">
            <span>
              Halaman {page} dari {totalPages} ({totalCount} data)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
                className="p-2 rounded-xl border border-suka-brown/10 text-suka-brown hover:bg-suka-cream disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
                className="p-2 rounded-xl border border-suka-brown/10 text-suka-brown hover:bg-suka-cream disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Lightbox Foto */}
      {selectedPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="relative max-w-2xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-white/20">
            <div className="p-4 border-b border-suka-brown/10 flex items-center justify-between">
              <h4 className="text-sm font-black text-suka-brown truncate">
                {selectedPhoto.title}
              </h4>
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="w-8 h-8 rounded-full bg-suka-gray-100 flex items-center justify-center text-suka-brown hover:bg-suka-gray-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2 bg-suka-gray-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={selectedPhoto.url}
                alt="Bukti fisik waste"
                className="max-h-[70vh] w-auto object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal Detail Batch Pesanan Dibatalkan */}
      {selectedBatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in"
          onClick={() => setSelectedBatch(null)}
        >
          <div
            className="relative max-w-lg w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-suka-brown/10 max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-suka-brown/10 flex items-start justify-between gap-3 bg-suka-cream/40">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-base font-black text-suka-brown">
                    Pesanan #{selectedBatch.order_number ?? '-'}
                  </h4>
                  {selectedBatch.sales_channel && (
                    <span className="px-2 py-0.5 rounded-full bg-pink-50 text-pink-700 border border-pink-200 text-[10px] font-black uppercase">
                      {formatChannel(selectedBatch.sales_channel)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-suka-gray-500 font-semibold mt-0.5">
                  {selectedBatch.outlet_name} &middot; {formatWIB(selectedBatch.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBatch(null)}
                className="w-8 h-8 rounded-full bg-white border border-suka-brown/10 flex items-center justify-center text-suka-brown hover:bg-suka-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              {selectedBatch.batch_notes && (
                <div className="p-3 rounded-xl bg-suka-gray-50 border border-suka-brown/10">
                  <p className="text-[10px] font-black uppercase text-suka-gray-400">Alasan Pembatalan</p>
                  <p className="font-semibold text-suka-brown mt-0.5">&ldquo;{selectedBatch.batch_notes}&rdquo;</p>
                </div>
              )}

              {selectedBatch.menu_items_snapshot && selectedBatch.menu_items_snapshot.length > 0 && (
                <div>
                  <p className="text-[10px] font-black uppercase text-suka-gray-400 mb-1.5">Menu Pesanan</p>
                  <div className="bg-suka-cream/40 rounded-xl border border-suka-brown/10 divide-y divide-suka-brown/5">
                    {selectedBatch.menu_items_snapshot.map((m, idx) => (
                      <div key={idx} className="px-3 py-2 flex justify-between font-bold text-suka-brown">
                        <span>{m.quantity}x {m.menu_item_name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedBatch.unmapped_menus && selectedBatch.unmapped_menus.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                  Menu tanpa resep aktif saat dibatalkan: <b>{selectedBatch.unmapped_menus.join(', ')}</b>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-rose-900">
                  Total Kerugian Waste (Otomatis Resep)
                </span>
                <span className="text-sm font-black text-red-600 tabular-nums">
                  {formatRupiah(selectedBatch.nilai_waste)}
                </span>
              </div>

              {selectedBatch.photo_url && (
                <div>
                  <p className="text-[10px] font-black uppercase text-suka-gray-400 mb-1.5">Foto Bukti</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedBatch.photo_url}
                    alt="Foto bukti waste pesanan batal"
                    className="w-full max-h-64 object-contain rounded-xl border border-suka-brown/10 bg-suka-gray-50"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Alasan Penolakan Viewer */}
      {selectedRejection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative max-w-sm w-full bg-white rounded-3xl p-6 shadow-2xl border border-suka-brown/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-red-600 flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                Catatan Penolakan
              </h3>
              <button
                type="button"
                onClick={() => setSelectedRejection(null)}
                className="w-8 h-8 rounded-full bg-suka-gray-100 flex items-center justify-center text-suka-brown hover:bg-suka-gray-200 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-suka-gray-50 rounded-xl text-xs space-y-1">
              <p><strong>Bahan:</strong> {selectedRejection.bahan}</p>
              <p><strong>Outlet:</strong> {selectedRejection.outlet}</p>
            </div>

            <div className="p-3.5 bg-red-50/70 border border-red-200 rounded-xl">
              <p className="text-xs font-bold text-red-800">
                "{selectedRejection.reason}"
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedRejection(null)}
              className="w-full py-2.5 rounded-xl bg-suka-brown text-white text-xs font-bold hover:bg-suka-brown/90 transition-colors cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
