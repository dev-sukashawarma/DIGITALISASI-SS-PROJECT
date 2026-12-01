'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Calendar,
  Download,
  FileEdit,
  RefreshCw,
  Loader2,
  AlertTriangle,
  ArrowRight,
  TrendingDown,
  TrendingUp,
  Truck,
  Store,
  Printer,
} from 'lucide-react'
import {
  fetchAccessibleOutlets,
  fetchDailySummaryCardsBreakdown,
  fetchOpnameSessions,
  fetchReconciliationSnapshot,
  segarkanJurnalRekonsiliasi,
  type OpnameSessionSummary,
  type ReconciliationSnapshotResponse,
} from '@/app/actions/jurnalMutasi'
import { useOutletScope } from '@/hooks/useOutletScope'
import {
  exportDailySummaryCardsToCsv,
  exportDailySummaryCardsToXls,
  exportReconciliationToCsv,
  exportSummaryCardsToCsv,
  exportSummaryCardsToXls,
} from '@/lib/export/exportJurnalMutasi'
import { exportReconciliationToPdf } from '@/lib/export/exportJurnalMutasiPdf'
import { RekonsiliasiTable } from './RekonsiliasiTable'
import { cakupanJendela } from '@/lib/stok/jendelaRentangOpname'

/** Batas jendela dihitung dalam WIB, jadi label juga ditampilkan dalam WIB. */
function formatWaktuWIB(iso: string): string {
  return `${new Date(iso).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  })} WIB`
}

function formatTanggalWIB(tanggal: string): string {
  return new Date(`${tanggal}T00:00:00+07:00`).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  })
}
import { AuditNotesModal } from './AuditNotesModal'
import { Select } from '@suka/design-system'

interface JurnalMutasiDashboardProps {
  initialOutletId?: string | null
}

export function JurnalMutasiDashboard({ initialOutletId }: JurnalMutasiDashboardProps) {
  const searchParams = useSearchParams()
  const urlOutletId = searchParams.get('outletId')
  const initialOpnameId = searchParams.get('opnameId')

  const { boundOutlets, selectedOutletId, setSelectedOutletId: syncGlobalOutlet } = useOutletScope()

  // Outlet State
  const [outlets, setOutlets] = useState<{ id: string; name: string }[]>(
    boundOutlets && boundOutlets.length > 0 ? boundOutlets : []
  )
  const [outletsLoading, setOutletsLoading] = useState(
    !(boundOutlets && boundOutlets.length > 0)
  )
  const [currentOutletId, setCurrentOutletId] = useState<string>(
    urlOutletId || selectedOutletId || initialOutletId || ''
  )

  // Mode Rekonsiliasi: 'opname_session' vs 'date_range'
  const [mode, setMode] = useState<'opname_session' | 'date_range'>('opname_session')

  // Sesi Opname State
  const [sessions, setSessions] = useState<OpnameSessionSummary[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [selectedOpnameId, setSelectedOpnameId] = useState<string>(initialOpnameId || '')

  // Date Range State
  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return d.toISOString().slice(0, 10)
  })
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10))

  // Reconciliation Snapshot Data State
  const [data, setData] = useState<ReconciliationSnapshotResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Export Loading States
  const [pdfExporting, setPdfExporting] = useState(false)
  const [cardsExporting, setCardsExporting] = useState<'csv' | 'xls' | null>(null)

  // Audit Notes Modal State
  const [showNotesModal, setShowNotesModal] = useState(false)

  // 1. Sinkronisasi boundOutlets dari hook useOutletScope
  useEffect(() => {
    if (boundOutlets && boundOutlets.length > 0) {
      setOutlets(boundOutlets)
      setOutletsLoading(false)
      if (!currentOutletId) {
        setCurrentOutletId(selectedOutletId || boundOutlets[0].id)
      }
    }
  }, [boundOutlets, currentOutletId, selectedOutletId])

  // 2. Sinkronisasi jika user mengganti outlet di Top Navbar (OutletSwitcher)
  useEffect(() => {
    if (selectedOutletId && selectedOutletId !== currentOutletId && currentOutletId !== 'ALL') {
      setCurrentOutletId(selectedOutletId)
    }
  }, [selectedOutletId, currentOutletId])

  // 3. Pastikan currentOutletId selalu valid di antara daftar outlets
  useEffect(() => {
    if (currentOutletId === 'ALL') return
    if (outlets.length > 0 && !outlets.some((o) => o.id === currentOutletId)) {
      const fallbackId = (selectedOutletId && outlets.some((o) => o.id === selectedOutletId))
        ? selectedOutletId
        : outlets[0].id
      setCurrentOutletId(fallbackId)
    }
  }, [outlets, currentOutletId, selectedOutletId])

  // 4. Fetch Accessible Outlets dari server sebagai sumber verifikasi otoritatif
  useEffect(() => {
    let active = true
    fetchAccessibleOutlets()
      .then((res) => {
        if (active && res && res.length > 0) {
          setOutlets(res)
          setOutletsLoading(false)
          if (!currentOutletId) {
            setCurrentOutletId(res[0].id)
          }
        }
      })
      .catch((err) => {
        if (active) {
          setOutletsLoading(false)
          console.error('Gagal memuat daftar outlet dari server:', err)
        }
      })

    return () => {
      active = false
    }
  }, [])

  // 5. Fetch Sesi Opname ketika outlet berubah
  useEffect(() => {
    let active = true
    if (!currentOutletId || currentOutletId === 'ALL') {
      setSessions([])
      setSessionsLoading(false)
      setSelectedOpnameId('')
      return
    }

    setSessionsLoading(true)
    fetchOpnameSessions(currentOutletId)
      .then((res) => {
        if (active) {
          setSessions(res)
          setSessionsLoading(false)
          if (res.length > 0) {
            const matched = res.find((s) => s.id === initialOpnameId)
            setSelectedOpnameId(matched ? matched.id : res[0].id)
          } else {
            setSelectedOpnameId('')
          }
        }
      })
      .catch((err) => {
        if (active) {
          setSessionsLoading(false)
          console.error('Gagal memuat sesi opname:', err)
        }
      })

    return () => {
      active = false
    }
  }, [currentOutletId, initialOpnameId])

  // 6. Fetch Detail Rekonsiliasi Snapshot
  // segarkan = tombol Refresh: buang cache periode lampau dulu (lihat fetchReconciliationSnapshot).
  const loadReconciliationData = useCallback(async (segarkan = false) => {
    if (!currentOutletId) return
    if (currentOutletId !== 'ALL' && mode === 'opname_session' && !selectedOpnameId) return

    setLoading(true)
    setError(null)

    try {
      const params = {
        mode: (currentOutletId === 'ALL' ? 'date_range' : mode) as 'opname_session' | 'date_range',
        opnameId: mode === 'opname_session' && currentOutletId !== 'ALL' ? selectedOpnameId : undefined,
        startDate: (mode === 'date_range' || currentOutletId === 'ALL') ? startDate : undefined,
        endDate: (mode === 'date_range' || currentOutletId === 'ALL') ? endDate : undefined,
      }
      if (segarkan) await segarkanJurnalRekonsiliasi(currentOutletId, params)
      const res = await fetchReconciliationSnapshot(currentOutletId, params)
      setData(res)
    } catch (err: any) {
      setError(err.message || 'Gagal memuat laporan rekonsiliasi mutasi')
    } finally {
      setLoading(false)
    }
  }, [currentOutletId, mode, selectedOpnameId, startDate, endDate])

  useEffect(() => {
    if (currentOutletId) {
      loadReconciliationData()
    }
  }, [currentOutletId, loadReconciliationData])

  const handleSelectOutlet = (id: string) => {
    setCurrentOutletId(id)
    if (id === 'ALL') {
      setMode('date_range')
    } else {
      syncGlobalOutlet(id)
    }
  }

  const setPresetRange = (preset: 'today' | '7days' | '30days' | 'this_month') => {
    const today = new Date()
    const todayStr = today.toISOString().slice(0, 10)
    if (preset === 'today') {
      setStartDate(todayStr)
      setEndDate(todayStr)
    } else if (preset === '7days') {
      const d = new Date()
      d.setDate(d.getDate() - 7)
      setStartDate(d.toISOString().slice(0, 10))
      setEndDate(todayStr)
    } else if (preset === '30days') {
      const d = new Date()
      d.setDate(d.getDate() - 30)
      setStartDate(d.toISOString().slice(0, 10))
      setEndDate(todayStr)
    } else if (preset === 'this_month') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
      setStartDate(firstDay.toISOString().slice(0, 10))
      setEndDate(todayStr)
    }
  }

  const handleExportPdf = async () => {
    if (!data) return
    setPdfExporting(true)
    try {
      await exportReconciliationToPdf(data)
    } catch (err) {
      console.error('Gagal mengekspor PDF:', err)
    } finally {
      setPdfExporting(false)
    }
  }

  const handleExportCards = async (format: 'csv' | 'xls') => {
    if (!data) return
    if (data.period.mode !== 'date_range') {
      if (format === 'csv') exportSummaryCardsToCsv(data)
      else exportSummaryCardsToXls(data)
      return
    }

    setCardsExporting(format)
    setError(null)
    try {
      const rangeStart = data.period.tanggal_mulai || startDate
      const rangeEnd = data.period.tanggal_akhir || endDate
      const dailyEntries = await fetchDailySummaryCardsBreakdown(currentOutletId, rangeStart, rangeEnd)
      if (format === 'csv') exportDailySummaryCardsToCsv(data, dailyEntries)
      else exportDailySummaryCardsToXls(data, dailyEntries)
    } catch (err: any) {
      console.error('Gagal mengekspor breakdown harian kartu:', err)
      setError(err?.message || 'Gagal mengekspor breakdown harian nilai kartu')
    } finally {
      setCardsExporting(null)
    }
  }

  const formatRp = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`

  return (
    <div className="space-y-5 pb-20">
      {/* ========================================================================= */}
      {/* 1. KONTROL UTAMA: PEMILIH OUTLET, SESI OPNAME, & TOMBOL AKSI EKSPOR      */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-3xl p-5 border border-suka-brown/10 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Outlet & Title */}
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-suka-orange/15 text-suka-orange">
                Audit Persediaan Bahan Baku
              </span>
              <span className="text-xs font-black text-suka-brown/60">
                • {currentOutletId === 'ALL' ? (data?.outlet.name || `Konsolidasi Semua Outlet (${outlets.length} Cabang)`) : (data?.outlet.name || 'Pilih Cabang')}
              </span>
            </div>
            <h2 className="text-xl font-black text-suka-brown tracking-tight mt-1">
              Rekonsiliasi Mutasi & Jurnal Bahan Baku
            </h2>
            <p className="text-xs text-suka-brown/60 font-medium mt-0.5">
              {currentOutletId === 'ALL'
                ? 'Rekapitulasi konsolidasi seluruh outlet: Masuk (Inbound), Pemakaian POS, dan Waste Bahan Baku.'
                : 'Melacak alur stok: Saldo Awal + Masuk − Pemakaian − Waste = Seharusnya Ada, dibandingkan dengan Hasil Hitung Opname.'}
            </p>
          </div>

          {/* Action Buttons: Ekspor PDF, Excel, Catatan Audit, Refresh */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              onClick={() => loadReconciliationData(true)}
              disabled={loading}
              className="p-2.5 bg-suka-cream/40 hover:bg-suka-cream text-suka-brown border border-suka-brown/15 rounded-2xl transition-all active:scale-95 cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-suka-orange' : ''}`} />
            </button>

            {data && (
              <>
                {currentOutletId !== 'ALL' && (
                  <button
                    onClick={() => setShowNotesModal(true)}
                    className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-2xl font-black text-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-2xs"
                  >
                    <FileEdit className="w-4 h-4 text-amber-600" />
                    <span>Catatan Audit</span>
                  </button>
                )}

                <button
                  onClick={handleExportPdf}
                  disabled={pdfExporting}
                  className="px-4 py-2.5 bg-[#701604] hover:bg-[#8B1E06] text-white rounded-2xl font-black text-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-2xs"
                >
                  {pdfExporting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                  ) : (
                    <Printer className="w-4 h-4 text-amber-300" />
                  )}
                  <span>Cetak PDF</span>
                </button>

                <button
                  onClick={() => exportReconciliationToCsv(data)}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-2xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Excel/CSV</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Filter Controls: Pilih Outlet & Cut-off Periode */}
        <div className="pt-3 border-t border-suka-brown/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Dropdown Pemilih Outlet */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <span className="text-xs font-black text-suka-brown/70 whitespace-nowrap flex items-center gap-1.5">
              <Store className="w-4 h-4 text-suka-orange shrink-0" />
              Cabang:
            </span>
            {outletsLoading && outlets.length === 0 ? (
              <span className="text-xs text-suka-brown/40">Memuat cabang...</span>
            ) : (
              <Select
                value={currentOutletId}
                onChange={handleSelectOutlet}
                aria-label="Pilih Cabang"
                searchPlaceholder="Cari cabang..."
                className="flex-1 md:w-64"
                triggerClassName="bg-suka-cream/30 border-suka-brown/20 rounded-2xl font-black shadow-none"
                options={[
                  { value: 'ALL', label: 'Semua Outlet (Konsolidasi)' },
                  ...outlets.map((o) => ({
                    value: o.id,
                    label: o.name,
                  })),
                ]}
              />
            )}
          </div>

          {/* Sesi Opname / Date Range */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Mode Switcher */}
            <div className="flex items-center p-1 bg-suka-cream/30 rounded-xl border border-suka-brown/15">
              <button
                onClick={() => {
                  if (currentOutletId !== 'ALL') setMode('opname_session')
                }}
                disabled={currentOutletId === 'ALL'}
                title={currentOutletId === 'ALL' ? 'Mode Sesi Opname hanya tersedia untuk pilihan satu cabang' : undefined}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                  currentOutletId === 'ALL'
                    ? 'opacity-40 cursor-not-allowed text-suka-brown/40'
                    : mode === 'opname_session'
                    ? 'bg-white text-suka-brown shadow-2xs cursor-pointer'
                    : 'text-suka-brown/60 hover:text-suka-brown cursor-pointer'
                }`}
              >
                Sesi Opname
              </button>
              <button
                onClick={() => setMode('date_range')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  mode === 'date_range' || currentOutletId === 'ALL'
                    ? 'bg-white text-suka-brown shadow-2xs'
                    : 'text-suka-brown/60 hover:text-suka-brown'
                }`}
              >
                Rentang Tanggal
              </button>
            </div>

            {/* Sesi Opname Select */}
            {mode === 'opname_session' && currentOutletId !== 'ALL' ? (
              sessionsLoading ? (
                <div className="flex items-center gap-1.5 text-xs text-suka-brown/50">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat sesi...
                </div>
              ) : sessions.length === 0 ? (
                <span className="text-xs font-bold text-red-600">Belum ada opname final</span>
              ) : (
                <Select
                  value={selectedOpnameId}
                  onChange={setSelectedOpnameId}
                  aria-label="Pilih Sesi Opname"
                  searchPlaceholder="Cari tanggal atau sesi opname..."
                  className="min-w-[260px]"
                  triggerClassName="bg-suka-cream/20 border-suka-brown/20 shadow-none"
                  options={sessions.map((s) => ({
                    value: s.id,
                    label: `${s.tanggal} (${s.tipe}) - Oleh: ${s.created_by_name || 'Staff'} (${s.status})`,
                  }))}
                />
              )
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPresetRange('today')}
                    className="px-2 py-1 rounded-lg text-[10px] font-black bg-suka-cream/40 hover:bg-suka-cream text-suka-brown border border-suka-brown/15 cursor-pointer"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetRange('7days')}
                    className="px-2 py-1 rounded-lg text-[10px] font-black bg-suka-cream/40 hover:bg-suka-cream text-suka-brown border border-suka-brown/15 cursor-pointer"
                  >
                    7 Hari
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetRange('this_month')}
                    className="px-2 py-1 rounded-lg text-[10px] font-black bg-suka-cream/40 hover:bg-suka-cream text-suka-brown border border-suka-brown/15 cursor-pointer"
                  >
                    Bulan Ini
                  </button>
                </div>
                <div className="flex items-center gap-1.5 bg-suka-cream/20 border border-suka-brown/20 rounded-xl px-2.5 py-1.5 text-xs">
                  <Calendar className="w-3.5 h-3.5 text-suka-brown/50" />
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-transparent text-suka-brown font-bold outline-none text-xs cursor-pointer"
                  />
                </div>
                <span className="text-xs font-bold text-suka-brown/40">s/d</span>
                <div className="flex items-center gap-1.5 bg-suka-cream/20 border border-suka-brown/20 rounded-xl px-2.5 py-1.5 text-xs">
                  <Calendar className="w-3.5 h-3.5 text-suka-brown/50" />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-transparent text-suka-brown font-bold outline-none text-xs cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Periode Cut-Off Badge */}
        {data && (
          <div className="p-3 bg-suka-cream/20 rounded-2xl border border-suka-brown/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            {data.outlet.id === 'ALL' && data.period.mode === 'date_range' && data.period.tanggal_mulai ? (
              // Semua Outlet: tiap outlet punya batas sendiri (waktu tutup opname masing-masing),
              // jadi yang jujur ditampilkan adalah tanggal pilihan + aturan batasnya.
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-suka-brown/60">Periode Audit:</span>
                <span className="font-black text-suka-brown">{formatTanggalWIB(data.period.tanggal_mulai)}</span>
                <ArrowRight className="w-3.5 h-3.5 text-suka-brown/40" />
                <span className="font-black text-suka-brown">
                  {formatTanggalWIB(data.period.tanggal_akhir || data.period.tanggal_mulai)}
                </span>
                <span className="text-[11px] font-bold text-suka-brown/60">
                  Batas awal & akhir mengikuti waktu tutup opname tiap outlet
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-bold text-suka-brown/60">Periode Audit:</span>
                <span className="font-black text-suka-brown">{formatWaktuWIB(data.period.start_date)}</span>
                <ArrowRight className="w-3.5 h-3.5 text-suka-brown/40" />
                <span className="font-black text-suka-brown">{formatWaktuWIB(data.period.end_date)}</span>
              </div>
            )}
            <div className="flex items-center gap-3 flex-wrap">
              {data.outlet.id === 'ALL' && data.period.mode === 'date_range' && data.period.jendela_outlet && (() => {
                const c = cakupanJendela(data.period.jendela_outlet)
                return (
                  <span className="text-[11px] font-bold text-suka-brown/60">
                    {c.denganPenutup} dari {c.total} outlet opname pada tanggal akhir · {c.denganBaseline} punya
                    opname sebelum tanggal mulai (tanpa opname: batas 00:00 / 23:59 WIB)
                  </span>
                )
              })()}
              {data.period.opname_sebelumnya ? (
                <span className="text-[11px] font-bold text-suka-brown/60">
                  Baseline Saldo Awal: Opname {data.period.opname_sebelumnya.tanggal}
                </span>
              ) : (
                data.outlet.id !== 'ALL' &&
                data.period.mode === 'date_range' && (
                  <span className="text-[11px] font-bold text-suka-brown/60">
                    Tanpa opname H-1: mulai 00:00 WIB, saldo awal dari saldo sistem
                  </span>
                )
              )}
              {data.period.opname_terpilih && data.period.mode === 'date_range' && (
                <span className="text-[11px] font-bold text-suka-orange bg-suka-orange/10 px-2 py-0.5 rounded-md">
                  Fisik Opname: {data.period.opname_terpilih.tanggal} ({data.period.opname_terpilih.tipe})
                </span>
              )}
              {!data.period.opname_terpilih && data.outlet.id !== 'ALL' && data.period.mode === 'date_range' && (
                <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                  Tidak ada opname pada tanggal akhir: sampai 23:59 WIB, tanpa stok fisik
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Pending Surat Jalan Alert */}
      {data && data.pending_surat_jalan_count > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-3xl p-4 flex items-center gap-3 text-amber-900 shadow-2xs">
          <Truck className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="text-xs">
            <span className="font-black">Peringatan Cut-Off Surat Jalan: </span>
            Ada <span className="font-black underline">{data.pending_surat_jalan_count} Surat Jalan</span> yang belum diverifikasi saat opname dilakukan. Jika fisik sudah tiba tapi belum tercatat di sistem, selisih fisik terlihat lebih banyak (surplus semu)!
          </div>
        </div>
      )}

      {/* Saved Audit Note Banner */}
      {data?.audit_note && (
        <div className="bg-blue-50 border border-blue-200 rounded-3xl p-4 text-blue-900 text-xs flex items-start gap-3 shadow-2xs">
          <FileEdit className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-black">Catatan Hasil Temuan Audit Manajemen:</span>
            <p className="mt-1 font-medium">{data.audit_note}</p>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-3xl text-xs font-bold text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-10 h-10 animate-spin text-suka-orange" />
          <p className="text-suka-brown font-black uppercase tracking-wider text-xs">
            Menghitung Jurnal Mutasi & Rincian Pemakaian Menu...
          </p>
          <p className="text-suka-brown/60 text-xs">
            Mengagregasi penerimaan, pesanan menu kasir POS, laporan waste, dan selisih opname.
          </p>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. RINGKASAN VALUASI NOMINAL (MINIMALIST EXECUTIVE SUMMARY)               */}
      {/* ========================================================================= */}
      {!loading && data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-suka-brown/70">
              Ringkasan Nilai Kartu
              {data.period.mode === 'date_range' ? ' (Export Breakdown Per Tanggal)' : ''}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={cardsExporting !== null}
                onClick={() => handleExportCards('csv')}
                className="px-3 py-1.5 bg-white hover:bg-suka-cream/40 disabled:opacity-60 text-suka-brown border border-suka-brown/20 rounded-xl font-black text-[11px] transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-2xs"
                title={
                  data.period.mode === 'date_range'
                    ? 'Ekspor breakdown harian nilai kartu ke CSV'
                    : 'Ekspor nilai kartu ringkasan ke CSV'
                }
              >
                {cardsExporting === 'csv' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <span>Kartu CSV</span>
              </button>
              <button
                type="button"
                disabled={cardsExporting !== null}
                onClick={() => handleExportCards('xls')}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 text-emerald-900 border border-emerald-200 rounded-xl font-black text-[11px] transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-2xs"
                title={
                  data.period.mode === 'date_range'
                    ? 'Ekspor breakdown harian nilai kartu ke Excel (.xls)'
                    : 'Ekspor nilai kartu ringkasan ke Excel (.xls)'
                }
              >
                {cardsExporting === 'xls' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-emerald-700" />
                )}
                <span>Kartu XLS</span>
              </button>
            </div>
          </div>

          <div
            className={`grid gap-3 ${
              currentOutletId === 'ALL'
                ? 'grid-cols-2 lg:grid-cols-4'
                : 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-8'
            }`}
          >
            {/* Omzet Penjualan (kotor, sama dengan baris "Omzet kotor periode" di PDF) */}
            <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 shadow-2xs space-y-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800">
                Omzet Penjualan
              </span>
              <div className="text-sm sm:text-base font-black text-amber-900">
                {formatRp(data.totals.omzet_rp)}
              </div>
              <p className="text-[9px] text-amber-800/70 font-bold">
                {data.totals.order_count.toLocaleString('id-ID')} order selesai
                {data.totals.potongan_rp > 0 && ` · diskon ${formatRp(data.totals.potongan_rp)}`}
              </p>
            </div>

            {/* Saldo Awal (hanya untuk cabang spesifik) */}
            {currentOutletId !== 'ALL' && (
              <div className="bg-white p-3.5 rounded-2xl border border-suka-brown/10 shadow-2xs space-y-0.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-suka-brown/60">
                  1. Saldo Awal
                </span>
                <div className="text-sm sm:text-base font-black text-suka-brown">
                  {formatRp(data.totals.total_awal_rp)}
                </div>
                <p className="text-[9px] text-suka-brown/40 font-bold">Stok awal periode</p>
              </div>
            )}

            {/* Masuk */}
            <div className="bg-white p-3.5 rounded-2xl border border-suka-brown/10 shadow-2xs space-y-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                {currentOutletId === 'ALL' ? 'Masuk (Inbound)' : '2. Masuk (Inbound)'}
              </span>
              <div className="text-sm sm:text-base font-black text-emerald-700">
                +{formatRp(data.totals.total_masuk_rp)}
              </div>
              <p className="text-[9px] text-emerald-700/60 font-bold">Kiriman & Pembelian · harga surat jalan</p>
            </div>

            {/* Pemakaian Menu POS */}
            <div className="bg-white p-3.5 rounded-2xl border border-suka-brown/10 shadow-2xs space-y-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                {currentOutletId === 'ALL' ? 'Pemakaian POS' : '3. Pemakaian Menu'}
              </span>
              <div className="text-sm sm:text-base font-black text-blue-700">
                -{formatRp(data.totals.total_pakai_rp)}
              </div>
              <p className="text-[9px] text-blue-700/60 font-bold">Serapan Resep BOM · harga surat jalan (FIFO)</p>
              {data.totals.perkiraan_bahan_count > 0 && (
                <p
                  className="text-[9px] font-bold text-amber-600"
                  title="Sebagian stok tidak punya harga surat jalan; dinilai harga kiriman terakhir ke outlet tersebut"
                >
                  {data.totals.perkiraan_bahan_count} bahan harga perkiraan
                </p>
              )}
            </div>

            {/* Waste */}
            <div className="bg-white p-3.5 rounded-2xl border border-suka-brown/10 shadow-2xs space-y-0.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-red-600">
                {currentOutletId === 'ALL' ? 'Waste' : '4. Waste / Rusak'}
              </span>
              <div className="text-sm sm:text-base font-black text-red-600">
                -{formatRp(data.totals.total_waste_rp)}
              </div>
              <p className="text-[9px] text-red-600/60 font-bold">Laporan kerusakan</p>
            </div>

            {/* 5-7: Seharusnya Ada -> Hasil Hitung -> Selisih (hanya untuk cabang spesifik).
                Urutan mengikuti alur stok; "Hasil Hitung" diberi kartu sendiri karena angka
                itulah yang menjadi Saldo Awal sesi opname berikutnya. */}
            {currentOutletId !== 'ALL' && (() => {
              // Bahan yang tidak dihitung saat opname tidak punya angka fisik; untuk sesi
              // berikutnya dipakai angka catatannya. Selisih hanya untuk bahan yang dihitung.
              const takDihitung = data.items.filter((i) => !i.has_opname)
              const takDihitungRp = takDihitung.reduce((acc, i) => acc + (i.stok_sistem_rp || 0), 0)
              const surplus = data.totals.total_selisih_rp >= 0
              return (
                <>
                  <div className="p-3.5 rounded-2xl border border-suka-brown/10 shadow-2xs space-y-0.5 bg-suka-cream/10">
                    <span className="text-[10px] font-black uppercase tracking-wider text-suka-brown">
                      5. Seharusnya Ada
                    </span>
                    <div className="text-sm sm:text-base font-black text-suka-brown">
                      {formatRp(data.totals.total_sistem_rp)}
                    </div>
                    <p className="text-[9px] text-suka-brown/50 font-bold">Menurut catatan: 1 + 2 − 3 − 4</p>
                    {!!data.totals.total_mutasi_lain_rp && Math.abs(data.totals.total_mutasi_lain_rp) >= 1 && (
                      <p
                        className="text-[9px] text-suka-brown/60 font-bold"
                        title="Transfer antar outlet, retur, dan penyesuaian manual"
                      >
                        termasuk mutasi lain {data.totals.total_mutasi_lain_rp > 0 ? '+' : '-'}
                        {formatRp(Math.abs(data.totals.total_mutasi_lain_rp))}
                      </p>
                    )}
                  </div>

                  <div className="p-3.5 rounded-2xl border-2 border-suka-brown/30 shadow-2xs space-y-0.5 bg-white">
                    <span className="text-[10px] font-black uppercase tracking-wider text-suka-brown">
                      6. Hasil Hitung Opname
                    </span>
                    <div className="text-sm sm:text-base font-black text-suka-brown">
                      {formatRp(data.totals.total_fisik_rp)}
                    </div>
                    <p className="text-[9px] text-suka-brown/50 font-bold">Jadi saldo awal sesi berikutnya</p>
                    {takDihitung.length > 0 && (
                      <p
                        className="text-[9px] text-amber-700 font-bold"
                        title="Bahan ini tidak dihitung saat opname; saldo awal sesi berikutnya memakai angka catatannya"
                      >
                        + {takDihitung.length} bahan tak dihitung ({formatRp(takDihitungRp)} menurut catatan)
                      </p>
                    )}
                  </div>

                  <div
                    className={`p-3.5 rounded-2xl border shadow-2xs space-y-0.5 ${
                      surplus ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-wider">7. Selisih</span>
                    <div className="text-sm sm:text-base font-black flex items-center gap-1">
                      {surplus ? (
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <TrendingDown className="w-4 h-4 text-red-600" />
                      )}
                      <span>
                        {data.totals.total_selisih_rp > 0 ? '+' : ''}
                        {formatRp(data.totals.total_selisih_rp)}
                      </span>
                    </div>
                    <p className="text-[9px] font-bold">
                      Hasil hitung − seharusnya · {surplus ? 'lebih dari catatan' : 'kurang dari catatan'}
                    </p>
                    {takDihitung.length > 0 && (
                      <p className="text-[9px] font-bold opacity-70">hanya bahan yang dihitung</p>
                    )}
                  </div>
                </>
              )
            })()}
          </div>

          {/* Diagnostic quick badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-black text-suka-brown/60 uppercase tracking-wider">
                Ringkasan Status:
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-suka-cream text-suka-brown">
                {data.items.length} Bahan Terdata
              </span>
              {currentOutletId === 'ALL' ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900">
                  {data.items.filter((i) => i.masuk_qty > 0 || i.pakai_qty > 0 || i.waste_qty > 0).length} Bahan Aktif Bergerak
                </span>
              ) : (
                <>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      data.totals.bahan_berselisih_count > 0
                        ? 'bg-red-100 text-red-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {data.totals.bahan_berselisih_count} Bahan Berselisih
                  </span>
                  {!!data.totals.tukar_bahan_count && (
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-600 text-white"
                      title="Bahan sejenis (mis. FOIL 5M vs FOIL 7,6M) dengan selisih berlawanan: kemungkinan dihitung di bahan yang salah"
                    >
                      ⇄ {data.totals.tukar_bahan_count} Bahan Kemungkinan Tertukar
                    </span>
                  )}
                  {data.totals.anomali_skala_count > 0 && (
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-800 border border-red-200"
                      title="Selisih tepat kelipatan isi kemasan (pas 1 tabung, pas 1 Dus): cek salah hitung atau salah pilih bahan"
                    >
                      {data.totals.anomali_skala_count} Selisih Pas Kelipatan Kemasan
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="text-[11px] font-bold text-suka-brown/60">
              Tip: Klik baris bahan untuk melihat rincian menu POS pemakai bahan tersebut.
            </div>
          </div>

          {/* ========================================================================= */}
          {/* 3. TABEL REKONSILIASI LENGKAP DENGAN ACCORDION BREAKDOWN MENU             */}
          {/* ========================================================================= */}
          <RekonsiliasiTable
            outletId={currentOutletId}
            outletName={data.outlet.name}
            items={data.items}
            startDate={data.period.start_date}
            endDate={data.period.end_date}
            period={data.period}
            menuBreakdown={data.menu_breakdown}
          />
        </>
      )}

      {/* Audit Notes Modal */}
      {showNotesModal && data?.period.opname_terpilih && (
        <AuditNotesModal
          opnameId={data.period.opname_terpilih.id}
          initialNote={data.audit_note}
          outletName={data.outlet.name}
          opnameTanggal={data.period.opname_terpilih.tanggal}
          onClose={() => setShowNotesModal(false)}
          onSaved={() => {
            setShowNotesModal(false)
            loadReconciliationData()
          }}
        />
      )}
    </div>
  )
}
