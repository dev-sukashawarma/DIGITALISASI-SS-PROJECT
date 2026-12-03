'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@suka/auth'
import { toast } from 'sonner'
import {
  CalendarRange,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Search,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  Warehouse,
  LayoutList,
  ShoppingCart,
  ShieldAlert,
  Table2,
  BarChart3,
  Info,
  HelpCircle,
  ExternalLink,
  SlidersHorizontal,
  ClipboardCheck,
} from 'lucide-react'
import {
  formatLabelPeriodeOpname,
  hitungRentangPresetOpname,
  normalisasiRentangTanggal,
  tanggalHariIniWIB,
  type ModeFilterWaktuOpname,
  type RentangTanggalOpname,
} from '@/lib/stok/periodeOpname'
import { fetchSiklusBahanAction } from '@/app/actions/siklusBahan'
import { hitungRekomendasiPo, type SiklusBahanItem, type StatusRekomendasiPo } from '@/lib/stok/siklusBahan'
import {
  DEFAULT_BUFFER_PER_KATEGORI,
  getTargetBufferHari,
} from '@/lib/stok/siklusHqInsights'
import { getCrossAppUrl } from '@/lib/navigation'
import { exportSiklusBahanToPdf } from '@/lib/export/exportSiklusBahanPdf'
import { exportSiklusBahanToCsv } from '@/lib/export/exportSiklusBahanCsv'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { SiklusBahanDrillDown } from './SiklusBahanDrillDown'
import { MutasiBulananHqView } from './MutasiBulananHqView'
import { BuatPoDariSiklusModal } from './BuatPoDariSiklusModal'

type TimePreset = 'bulan_ini' | 'bulan_lalu' | '7_hari' | 'custom'
type ViewLens = 'ringkas' | 'rencana_po' | 'audit_bocor' | 'mutasi_bulanan' | 'lengkap'

function hitung7HariWIB(): RentangTanggalOpname {
  const today = tanggalHariIniWIB()
  const [y, m, d] = today.split('-').map(Number)
  const start = new Date(Date.UTC(y, m - 1, d - 6)).toISOString().slice(0, 10)
  return { startDate: start, endDate: today }
}

function fmtRpPlain(v: number): string {
  return `Rp ${Math.round(v).toLocaleString('id-ID')}`
}

function fmtRpCompact(v: number): string {
  const abs = Math.abs(v)
  const sign = v < 0 ? '-' : ''
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2)} M`
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)} Jt`
  return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`
}

function fmtRpSigned(v: number): string {
  const abs = Math.abs(Math.round(v)).toLocaleString('id-ID')
  if (v < 0) return `-Rp ${abs}`
  if (v > 0) return `+Rp ${abs}`
  return 'Rp 0'
}

function fmtQty(qty: number, it: SiklusBahanItem): string {
  if (Math.abs(qty) <= 0.001) return '0'
  return formatTriUnitSaldoFromGram(
    qty,
    it.satuan,
    it.satuan_tengah,
    it.faktor_tengah,
    it.satuan_kecil,
    it.faktor_tampilan,
    false,
  )
}

function fmtSignedQty(qty: number, it: SiklusBahanItem): string {
  if (Math.abs(qty) <= 0.01) return '0'
  return `${qty > 0 ? '+' : '-'}${fmtQty(Math.abs(qty), it)}`
}

function StatusPoBadge({ status }: { status: StatusRekomendasiPo }) {
  switch (status) {
    case 'KRITIS_PO':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-[#ba1a1a] border border-red-200 whitespace-nowrap">
          <AlertTriangle className="size-3" /> Segera PO
        </span>
      )
    case 'RENCANA_PO':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
          <Clock className="size-3" /> Rencana PO
        </span>
      )
    case 'TIDAK_BERGERAK':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
          <PauseCircle className="size-3" /> Belum Keluar
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 whitespace-nowrap">
          <CheckCircle2 className="size-3" /> Stok Aman
        </span>
      )
  }
}

function ringkasTitikSelisihHq(it: SiklusBahanItem): { label: string; tone: 'red' | 'green' | 'neutral' } {
  const parts: string[] = []
  if (it.ada_opname_hq && Math.abs(it.selisih_hq_qty) > 0.01) parts.push('Opname HQ')
  if (Math.abs(it.selisih_sj_qty) > 0.01) parts.push('Pengiriman SJ')

  if (parts.length === 0) return { label: 'Tidak ada selisih', tone: 'neutral' }
  const totalHqSj = it.selisih_hq_rp + it.selisih_sj_rp
  return {
    label: `Di ${parts.join(' & ')}`,
    tone: totalHqSj < 0 ? 'red' : totalHqSj > 0 ? 'green' : 'neutral',
  }
}

const PO_MANAGER_ROLES = new Set(['admin', 'owner', 'kitchen', 'purchasing', 'admin_finance', 'developer'])

export function SiklusBahanDashboard() {
  const { outletStaff } = useAuth()
  const canManagePo = PO_MANAGER_ROLES.has(String(outletStaff?.role || '').toLowerCase())

  const [viewLens, setViewLens] = useState<ViewLens>('ringkas')
  const [timePreset, setTimePreset] = useState<TimePreset>('bulan_ini')
  const [customRange, setCustomRange] = useState<RentangTanggalOpname>(() =>
    hitungRentangPresetOpname('bulan_ini'),
  )
  const [targetHariBuffer, setTargetHariBuffer] = useState<number>(7)
  const [modeBuffer, setModeBuffer] = useState<'seragam' | 'per_kategori'>('seragam')
  const [bufferPerKategori, setBufferPerKategori] = useState<Record<string, number>>(() => ({
    ...DEFAULT_BUFFER_PER_KATEGORI,
  }))
  const [selectedPoIds, setSelectedPoIds] = useState<Record<string, boolean>>({})
  const [showBuatPoModal, setShowBuatPoModal] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedKategori, setSelectedKategori] = useState('ALL')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [exportingPdf, setExportingPdf] = useState(false)
  const [showRumusPo, setShowRumusPo] = useState(false)

  // Reset centang Draft PO setiap kali periode atau aturan buffer berubah agar tidak mengirim rekomendasi basi
  useEffect(() => {
    setSelectedPoIds({})
  }, [timePreset, customRange.startDate, customRange.endDate, modeBuffer, targetHariBuffer, bufferPerKategori])

  const getItemTargetHari = (kategori: string | null | undefined) =>
    getTargetBufferHari(kategori, modeBuffer, targetHariBuffer, bufferPerKategori)

  const activeRange = useMemo<RentangTanggalOpname>(() => {
    if (timePreset === '7_hari') return hitung7HariWIB()
    if (timePreset === 'custom') return normalisasiRentangTanggal(customRange.startDate, customRange.endDate)
    return hitungRentangPresetOpname(timePreset)
  }, [timePreset, customRange])

  const periodeLabel = useMemo(() => {
    if (timePreset === '7_hari') return `7 Hari Terakhir (${activeRange.startDate} s/d ${activeRange.endDate})`
    return formatLabelPeriodeOpname(timePreset, activeRange)
  }, [timePreset, activeRange])

  const handlePresetChange = (p: TimePreset) => {
    setTimePreset(p)
    if (p === 'bulan_ini' || p === 'bulan_lalu') {
      setCustomRange(hitungRentangPresetOpname(p))
    } else if (p === '7_hari') {
      setCustomRange(hitung7HariWIB())
    }
  }

  const handleOpnameTimeModeChange = (mode: ModeFilterWaktuOpname) => {
    handlePresetChange(mode)
  }

  const { data: report, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['siklus_bahan_hq', activeRange.startDate, activeRange.endDate],
    queryFn: async () => {
      const res = await fetchSiklusBahanAction({
        startDate: activeRange.startDate,
        endDate: activeRange.endDate,
        periodeLabel,
        scopeOutletId: GUDANG_PUSAT_ID,
        targetHariBuffer: 7,
      })
      if (res.error || !res.data) throw new Error(res.error || 'Gagal memuat laporan Siklus & Audit Gudang HQ')
      return res.data
    },
    staleTime: 60_000,
  })

  const reactiveItems = useMemo(() => {
    if (!report) return []
    return report.items.map((it) => {
      const targetHari = getTargetBufferHari(it.kategori, modeBuffer, targetHariBuffer, bufferPerKategori)
      const rek = hitungRekomendasiPo(it, targetHari)
      return {
        ...it,
        ketahanan_hari: rek.ketahanan_hari,
        saran_po_qty: rek.saran_po_qty,
        saran_po_rp: rek.saran_po_rp,
        status_stok: rek.status_stok,
      }
    })
  }, [report, modeBuffer, targetHariBuffer, bufferPerKategori])

  const summaryCounts = useMemo(() => {
    let kritisPo = 0
    let rencanaPo = 0
    let saranPoRp = 0
    let adaSelisih = 0
    for (const it of reactiveItems) {
      saranPoRp += it.saran_po_rp
      if (it.status_stok === 'KRITIS_PO') kritisPo++
      else if (it.status_stok === 'RENCANA_PO') rencanaPo++
      if (
        (it.ada_opname_hq && Math.abs(it.selisih_hq_qty) > 0.01) ||
        Math.abs(it.selisih_sj_qty) > 0.01 ||
        it.sj_in_transit_qty > 0.01
      ) {
        adaSelisih++
      }
    }
    return { kritisPo, rencanaPo, butuhPo: kritisPo + rencanaPo, saranPoRp, adaSelisih }
  }, [reactiveItems])

  const visibleItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    const statusRank = (s: StatusRekomendasiPo) =>
      s === 'KRITIS_PO' ? 0 : s === 'RENCANA_PO' ? 1 : s === 'AMAN' ? 2 : 3

    return reactiveItems
      .filter((it) => {
        if (q && !it.nama.toLowerCase().includes(q) && !it.kategori.toLowerCase().includes(q)) return false
        if (selectedKategori !== 'ALL' && it.kategori.toUpperCase() !== selectedKategori) return false

        if (viewLens === 'rencana_po') {
          return it.saran_po_qty > 0.01 || it.status_stok === 'KRITIS_PO' || it.status_stok === 'RENCANA_PO'
        }
        if (viewLens === 'audit_bocor') {
          return (
            (it.ada_opname_hq && Math.abs(it.selisih_hq_qty) > 0.01) ||
            Math.abs(it.selisih_sj_qty) > 0.01 ||
            it.sj_in_transit_qty > 0.01
          )
        }
        return true
      })
      .sort((a, b) => {
        if (viewLens === 'rencana_po') {
          return (
            statusRank(a.status_stok) - statusRank(b.status_stok) ||
            (a.ketahanan_hari ?? 999) - (b.ketahanan_hari ?? 999) ||
            b.saran_po_rp - a.saran_po_rp
          )
        }
        if (viewLens === 'audit_bocor') {
          return (
            Math.abs(b.selisih_hq_rp + b.selisih_sj_rp) - Math.abs(a.selisih_hq_rp + a.selisih_sj_rp) ||
            b.sj_in_transit_rp - a.sj_in_transit_rp
          )
        }
        return b.keluar_hq_rp - a.keluar_hq_rp || b.total_belanja_faktur_rp - a.total_belanja_faktur_rp || a.nama.localeCompare(b.nama)
      })
  }, [reactiveItems, searchTerm, selectedKategori, viewLens])

  // Hanya kirim item yang sedang terlihat & masih butuh PO agar item tersembunyi oleh filter tidak diam-diam ikut dibuatkan PO
  const selectedPoItems = useMemo(
    () => visibleItems.filter((it) => selectedPoIds[it.bahan_baku_id] && it.saran_po_qty > 0.01),
    [visibleItems, selectedPoIds],
  )

  const handleExportPdf = async () => {
    if (!report || exportingPdf) return
    setExportingPdf(true)
    try {
      await exportSiklusBahanToPdf(report, targetHariBuffer, {
        mode: modeBuffer,
        bufferPerKategori,
      })
      toast.success('PDF Siklus & Audit Gudang HQ berhasil diunduh.')
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengekspor PDF')
    } finally {
      setExportingPdf(false)
    }
  }

  const handleExportCsv = () => {
    if (!report) return
    try {
      exportSiklusBahanToCsv(report, targetHariBuffer, {
        mode: modeBuffer,
        bufferPerKategori,
      })
      toast.success('File CSV/Excel berhasil diunduh.')
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengekspor CSV')
    }
  }

  const totalSelisihHqSjRp = report ? report.totals.selisih_hq_rp + report.totals.selisih_sj_rp : 0

  return (
    <div className="space-y-3.5">
      {/* 1. Filter Periode & Export (Khusus Gudang Pusat HQ) */}
      <div className="bg-suka-surface rounded-xl border border-suka-border/60 p-3 shadow-2xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-extrabold text-suka-brown">
              <Warehouse className="size-3.5 text-suka-orange" />
              <span>Gudang Pusat (HQ)</span>
            </span>

            <div className="flex items-center gap-1">
              <CalendarRange className="size-3.5 text-suka-orange shrink-0" />
              <div className="inline-flex items-center gap-0.5 p-0.5 bg-suka-surface-warm rounded-lg border border-suka-border/50">
                {(
                  [
                    { k: 'bulan_ini', l: 'Bulan Ini' },
                    { k: 'bulan_lalu', l: 'Bulan Lalu' },
                    { k: '7_hari', l: '7 Hari' },
                    { k: 'custom', l: 'Custom' },
                  ] as const
                ).map(({ k, l }) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => handlePresetChange(k)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      timePreset === k ? 'bg-suka-brown text-white shadow-2xs' : 'text-suka-text-muted hover:text-suka-brown'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {viewLens !== 'mutasi_bulanan' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="p-1.5 rounded-lg border border-suka-border/60 bg-suka-surface-warm hover:bg-suka-surface-muted text-suka-brown cursor-pointer"
                title="Muat ulang data"
              >
                <RefreshCw className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!report || isLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold shadow-2xs cursor-pointer"
              >
                <FileSpreadsheet className="size-3.5" />
                <span>CSV</span>
              </button>

              <button
                type="button"
                onClick={handleExportPdf}
                disabled={!report || exportingPdf || isLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-suka-brown hover:bg-[#581002] disabled:opacity-50 text-white text-xs font-bold shadow-2xs cursor-pointer"
              >
                {exportingPdf ? <Loader2 className="size-3.5 animate-spin" /> : <FileDown className="size-3.5" />}
                <span>PDF</span>
              </button>
            </div>
          )}
        </div>

        {timePreset === 'custom' && (
          <div className="flex items-center gap-2 pt-2 border-t border-suka-border/40">
            <span className="text-xs font-bold text-suka-text-muted">Dari:</span>
            <input
              type="date"
              value={activeRange.startDate}
              max={activeRange.endDate}
              onChange={(e) => setCustomRange({ startDate: e.target.value, endDate: activeRange.endDate })}
              className="px-2 py-1 rounded-lg border border-suka-border/60 bg-suka-surface-warm text-xs font-bold text-suka-text"
            />
            <span className="text-xs font-bold text-suka-text-muted">Sampai:</span>
            <input
              type="date"
              value={activeRange.endDate}
              min={activeRange.startDate}
              onChange={(e) => setCustomRange({ startDate: activeRange.startDate, endDate: e.target.value })}
              className="px-2 py-1 rounded-lg border border-suka-border/60 bg-suka-surface-warm text-xs font-bold text-suka-text"
            />
          </div>
        )}
      </div>

      {/* 2. Pilihan Lensa Baca Khusus Gudang HQ (termasuk serapan Mutasi Bulanan HQ) */}
      <div className="bg-suka-surface rounded-xl border border-suka-border/60 p-3 shadow-2xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { k: 'ringkas', label: 'Ringkasan Gudang', icon: LayoutList, count: report ? reactiveItems.length : null },
                { k: 'rencana_po', label: 'Harus PO Apa?', icon: ShoppingCart, count: report ? summaryCounts.butuhPo : null },
                { k: 'audit_bocor', label: 'Audit Selisih HQ & SJ', icon: ShieldAlert, count: report ? summaryCounts.adaSelisih : null },
                { k: 'mutasi_bulanan', label: 'Mutasi Bulanan HQ', icon: BarChart3, count: null },
                { k: 'lengkap', label: 'Tabel Lengkap', icon: Table2, count: report ? reactiveItems.length : null },
              ] as const
            ).map(({ k, label, icon: Icon, count }) => {
              const active = viewLens === k
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setViewLens(k)
                    setExpandedId(null)
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border cursor-pointer ${
                    active
                      ? 'bg-suka-brown border-suka-brown text-white shadow-2xs'
                      : 'bg-suka-surface-warm border-suka-border/60 text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span>{label}</span>
                  {count !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-white text-suka-brown'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          {viewLens !== 'audit_bocor' && viewLens !== 'mutasi_bulanan' && (
            <div className="flex flex-wrap items-center gap-1.5 bg-amber-50 border border-suka-orange/40 rounded-lg px-2 py-1">
              <span className="text-[10px] font-bold text-amber-900 inline-flex items-center gap-1">
                <SlidersHorizontal className="size-3" />
                <span>Buffer PO:</span>
              </span>

              <div className="flex items-center bg-white/80 rounded p-0.5 border border-suka-border/40">
                <button
                  type="button"
                  onClick={() => setModeBuffer('seragam')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    modeBuffer === 'seragam' ? 'bg-suka-brown text-white' : 'text-suka-text-muted'
                  }`}
                >
                  Seragam
                </button>
                <button
                  type="button"
                  onClick={() => setModeBuffer('per_kategori')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    modeBuffer === 'per_kategori' ? 'bg-suka-brown text-white' : 'text-suka-text-muted'
                  }`}
                >
                  Per Kategori
                </button>
              </div>

              {modeBuffer === 'seragam' ? (
                <>
                  {[5, 7, 14].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setTargetHariBuffer(h)}
                      className={`px-2 py-0.5 rounded text-[10px] font-extrabold cursor-pointer ${
                        targetHariBuffer === h ? 'bg-suka-brown text-white' : 'bg-white text-suka-brown'
                      }`}
                    >
                      {h} hr
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={targetHariBuffer}
                    onChange={(e) => setTargetHariBuffer(Math.max(1, Math.min(60, Number(e.target.value) || 7)))}
                    className="w-10 px-1 py-0.5 rounded border border-suka-border/60 bg-white text-center text-[11px] font-extrabold text-suka-text"
                  />
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { k: 'FOOD & BEVERAGE', l: 'F&B' },
                      { k: 'BUMBU', l: 'Bumbu' },
                      { k: 'PACKAGING', l: 'Pack' },
                      { k: 'OPERASIONAL', l: 'Ops' },
                    ] as const
                  ).map(({ k, l }) => (
                    <label key={k} className="inline-flex items-center gap-1 text-[10px] font-bold text-suka-brown">
                      <span>{l}</span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={bufferPerKategori[k] ?? 7}
                        onChange={(e) => {
                          const val = Math.max(1, Math.min(60, Number(e.target.value) || 1))
                          setBufferPerKategori((prev) => ({ ...prev, [k]: val }))
                        }}
                        className="w-9 px-1 py-0.5 rounded border border-suka-border/60 bg-white text-center text-[10px] font-extrabold text-suka-text"
                      />
                      <span className="text-suka-text-muted font-medium">hr</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {viewLens !== 'mutasi_bulanan' && (
          <div className="space-y-2 pt-2 border-t border-suka-border/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-[11px] text-suka-text-muted flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <Info className="size-3.5 text-suka-orange shrink-0" />
                  {viewLens === 'ringkas' && (
                    <span>
                      Alur Gudang HQ: <strong>Masuk PO → Distribusi SJ ke Outlet → Sisa Gudang → Saran PO</strong>.
                    </span>
                  )}
                  {viewLens === 'rencana_po' && (
                    <span>
                      Ketahanan stok gudang dihitung dari <strong>rata-rata kirim/keluar HQ per hari</strong> untuk target{' '}
                      <strong>{modeBuffer === 'per_kategori' ? 'buffer per kategori' : `${targetHariBuffer} hari`}</strong>,
                      otomatis dikurangi PO terbuka.
                    </span>
                  )}
                  {viewLens === 'audit_bocor' && (
                    <span>
                      Memisahkan selisih khusus jalur gudang: <strong>Opname Gudang HQ</strong> vs <strong>Selisih &amp; In-Transit Surat Jalan</strong>.
                    </span>
                  )}
                  {viewLens === 'lengkap' && (
                    <span>
                      Seluruh kolom mutasi Gudang HQ dalam 1 tabel. Gunakan tombol <strong>PDF</strong> atau <strong>CSV</strong> untuk arsip.
                    </span>
                  )}
                </span>
                {viewLens !== 'audit_bocor' && (
                  <button
                    type="button"
                    onClick={() => setShowRumusPo((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold transition-colors cursor-pointer ${
                      showRumusPo
                        ? 'bg-suka-brown text-white border-suka-brown'
                        : 'bg-suka-surface-warm text-suka-brown border-suka-border/60 hover:border-suka-orange/60'
                    }`}
                  >
                    <HelpCircle className="size-3" />
                    <span>{showRumusPo ? 'Tutup cara hitung' : 'Cara hitung Status & Saran PO'}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari nama bahan..."
                    className="w-44 sm:w-52 px-2.5 py-1.5 pl-7 rounded-lg border border-suka-border/60 bg-suka-surface-warm text-xs font-medium text-suka-text focus:outline-none focus:border-suka-orange"
                  />
                  <Search className="size-3.5 text-suka-text-muted/60 absolute left-2 top-1/2 -translate-y-1/2" />
                </div>
                <select
                  value={selectedKategori}
                  onChange={(e) => setSelectedKategori(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-suka-border/60 bg-suka-surface text-xs font-bold text-suka-brown"
                >
                  <option value="ALL">Semua Kategori</option>
                  <option value="FOOD & BEVERAGE">Food &amp; Beverage</option>
                  <option value="BUMBU">Bumbu</option>
                  <option value="PACKAGING">Packaging</option>
                  <option value="OPERASIONAL">Operasional</option>
                </select>
              </div>
            </div>

            {showRumusPo && viewLens !== 'audit_bocor' && (
              <div className="rounded-xl bg-suka-surface-warm/80 border border-suka-border/50 p-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-suka-text-muted">
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                    Rumus Ketahanan &amp; Saran PO
                  </div>
                  <ul className="space-y-0.5 leading-relaxed">
                    <li>
                      • <strong className="text-suka-text">Rata keluar / hari</strong> = Total Keluar HQ ÷{' '}
                      <strong>{report?.jumlah_hari ?? 1} hari berjalan</strong> pada periode ini.
                    </li>
                    <li>
                      • <strong className="text-suka-text">Ketahanan stok</strong> = Sisa Gudang HQ ÷ Rata keluar / hari{' '}
                      <span className="opacity-80">(In-Transit tidak dihitung karena sudah dikirim ke outlet)</span>.
                    </li>
                    <li>
                      • <strong className="text-suka-text">Saran PO Baru</strong> = (Rata keluar / hari × Target Buffer{' '}
                      <strong>{modeBuffer === 'per_kategori' ? 'per kategori' : `${targetHariBuffer} hr`}</strong>) − Sisa Gudang HQ − PO Berjalan.
                    </li>
                  </ul>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                    Arti Status Badge
                  </div>
                  <ul className="space-y-0.5 leading-relaxed">
                    <li>
                      • <strong className="text-[#ba1a1a]">Segera PO</strong>: ketahanan <strong>&lt; 3 hari</strong> (atau masih butuh PO &amp; stok HQ &lt; 2 hari).
                    </li>
                    <li>
                      • <strong className="text-amber-800">Rencana PO</strong>: ketahanan <strong>≤ target buffer</strong> atau masih ada saran PO &gt; 0.
                    </li>
                    <li>
                      • <strong className="text-emerald-700">Stok Aman</strong>: ketahanan <strong>&gt; target buffer</strong> dan saran PO = 0.
                    </li>
                    <li>
                      • <strong className="text-slate-600">Belum Keluar</strong>: belum ada pengiriman keluar di periode ini.
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Konten Tab Mutasi Bulanan HQ (Serapan dari Opname) */}
      {viewLens === 'mutasi_bulanan' ? (
        <MutasiBulananHqView
          timeMode={timePreset === '7_hari' ? 'custom' : timePreset}
          dateRange={activeRange}
          onTimeModeChange={handleOpnameTimeModeChange}
          onCustomRangeChange={setCustomRange}
        />
      ) : (
        <>
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs font-bold text-suka-danger">
              {(error as Error).message}
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 bg-suka-surface rounded-xl border border-suka-border/50">
              <Loader2 className="size-8 animate-spin text-suka-orange" />
              <p className="text-xs font-bold uppercase tracking-wider text-suka-text-muted mt-2.5">
                Menyusun siklus &amp; audit Gudang HQ...
              </p>
            </div>
          ) : report ? (
            <>
              {/* Strip Tindak Lanjut Dokumen HQ (Live Backlog — hanya tampil jika ada item aktif) */}
              {report.hq_insights &&
                (report.hq_insights.tindak_lanjut.sj_selisih_belum_resolusi > 0 ||
                  report.hq_insights.tindak_lanjut.sj_tiba_belum_verif > 0 ||
                  report.hq_insights.tindak_lanjut.po_terbuka_count > 0) && (
                  <div className="bg-white border border-suka-border/60 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-2 shadow-2xs">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-suka-text-muted mr-1">
                      Perlu Tindak Lanjut:
                    </span>

                    {report.hq_insights.tindak_lanjut.sj_selisih_belum_resolusi > 0 && (
                      <a
                        href={getCrossAppUrl('/distribusi/surat-jalan?tab=selisih')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-bold text-red-700 transition-colors"
                      >
                        <span className="size-1.5 rounded-full bg-red-600" />
                        <span>
                          {report.hq_insights.tindak_lanjut.sj_selisih_belum_resolusi} SJ terima selisih belum diresolusi
                        </span>
                        <ExternalLink className="size-3 opacity-70" />
                      </a>
                    )}

                    {report.hq_insights.tindak_lanjut.sj_tiba_belum_verif > 0 && (
                      <a
                        href={getCrossAppUrl('/distribusi/surat-jalan?tab=belum_verif')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 border border-purple-200 text-xs font-bold text-purple-700 transition-colors"
                      >
                        <span className="size-1.5 rounded-full bg-purple-600" />
                        <span>
                          {report.hq_insights.tindak_lanjut.sj_tiba_belum_verif} SJ tiba di outlet belum verif akhir
                        </span>
                        <ExternalLink className="size-3 opacity-70" />
                      </a>
                    )}

                    {report.hq_insights.tindak_lanjut.po_terlambat_count > 0 ? (
                      <Link
                        href="/stok/penerimaan-po"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-800 transition-colors"
                      >
                        <span className="size-1.5 rounded-full bg-amber-600" />
                        <span>
                          {report.hq_insights.tindak_lanjut.po_terlambat_count} PO melewati estimasi tiba (dari{' '}
                          {report.hq_insights.tindak_lanjut.po_terbuka_count} PO berjalan)
                        </span>
                      </Link>
                    ) : report.hq_insights.tindak_lanjut.po_terbuka_count > 0 ? (
                      <Link
                        href="/stok/penerimaan-po"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-blue-700 transition-colors"
                      >
                        <span className="size-1.5 rounded-full bg-blue-600" />
                        <span>{report.hq_insights.tindak_lanjut.po_terbuka_count} PO terbuka sedang berjalan</span>
                      </Link>
                    ) : null}
                  </div>
                )}

              {/* 4-Column KPI Strip Khusus Gudang HQ */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-3 shadow-2xs">
                  <p className="text-[11px] font-bold text-emerald-700 truncate">1. Belanja Masuk (PO Vendor)</p>
                  <p className="text-base sm:text-lg font-extrabold text-emerald-800 mt-0.5 tabular-nums">
                    {fmtRpCompact(report.totals.total_belanja_faktur_rp)}
                  </p>
                  <p className="text-[11px] text-suka-text-muted mt-0.5 truncate">
                    Stok awal HQ: <strong>{fmtRpCompact(report.totals.saldo_awal_rp)}</strong>
                  </p>
                </div>

                <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-3 shadow-2xs">
                  <p className="text-[11px] font-bold text-suka-brown truncate">2. Distribusi Keluar (Kirim SJ)</p>
                  <p className="text-base sm:text-lg font-extrabold text-suka-brown mt-0.5 tabular-nums">
                    {fmtRpCompact(report.totals.keluar_hq_rp)}
                  </p>
                  <p className="text-[11px] text-suka-text-muted mt-0.5 truncate">
                    Waste HQ: <strong>{fmtRpCompact(report.totals.total_waste_rp)}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setViewLens('audit_bocor')}
                  className="text-left bg-suka-surface hover:bg-red-50/40 border border-suka-border/60 hover:border-red-300 rounded-xl p-3 shadow-2xs transition-colors cursor-pointer"
                >
                  <p className="text-[11px] font-bold text-[#ba1a1a] truncate">3. Selisih / Audit Gudang HQ</p>
                  <p
                    className={`text-base sm:text-lg font-extrabold mt-0.5 tabular-nums ${
                      totalSelisihHqSjRp < 0 ? 'text-[#ba1a1a]' : 'text-emerald-700'
                    }`}
                  >
                    {fmtRpSigned(totalSelisihHqSjRp)}
                  </p>
                  <p className="text-[11px] text-suka-text-muted mt-0.5 truncate">
                    Opname HQ {fmtRpCompact(report.totals.selisih_hq_rp)} · SJ {fmtRpCompact(report.totals.selisih_sj_rp)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setViewLens('rencana_po')}
                  className={`text-left border rounded-xl p-3 shadow-2xs transition-colors cursor-pointer ${
                    summaryCounts.kritisPo > 0
                      ? 'bg-red-50/60 border-red-200 hover:border-red-400'
                      : 'bg-blue-50/50 border-blue-200 hover:border-blue-400'
                  }`}
                >
                  <p className="text-[11px] font-bold text-blue-900 truncate">4. Sisa Stok Gudang &amp; Aksi PO</p>
                  <p className="text-base sm:text-lg font-extrabold text-blue-900 mt-0.5 tabular-nums">
                    {fmtRpCompact(report.totals.stok_akhir_total_rp)}
                  </p>
                  <p className="text-[11px] font-bold text-[#ba1a1a] mt-0.5 truncate">
                    {summaryCounts.kritisPo > 0
                      ? `${summaryCounts.kritisPo} bahan kritis — cek PO`
                      : `${summaryCounts.butuhPo} rencana PO (${modeBuffer === 'per_kategori' ? 'per kategori' : `${targetHariBuffer} hr`})`}
                  </p>
                </button>
              </div>

              {/* 4. Tabel Sesuai Lensa Baca */}
              <div className="bg-suka-surface rounded-xl border border-suka-border/60 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  {/* LENSA 1: RINGKASAN GUDANG HQ */}
                  {viewLens === 'ringkas' && (
                    <table className="w-full text-left border-collapse min-w-[760px]">
                      <thead>
                        <tr className="bg-suka-brown text-white text-[11px] font-extrabold">
                          <th className="py-2.5 px-3 w-8"></th>
                          <th className="py-2.5 px-3">Nama Bahan</th>
                          <th className="py-2.5 px-3 text-right">Masuk PO</th>
                          <th className="py-2.5 px-3 text-right">Keluar / Kirim SJ</th>
                          <th className="py-2.5 px-3 text-right">Selisih HQ / SJ</th>
                          <th className="py-2.5 px-3 text-right">Sisa Gudang HQ</th>
                          <th className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => setShowRumusPo((v) => !v)}
                              title="Lihat cara hitung Status & Saran PO"
                              className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                            >
                              <span>Status &amp; Saran PO</span>
                              <HelpCircle className="size-3 opacity-80" />
                            </button>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-suka-border/35 text-xs">
                        {visibleItems.map((it) => {
                          const isExpanded = expandedId === it.bahan_baku_id
                          const titik = ringkasTitikSelisihHq(it)
                          const selisihHqSjRp = it.selisih_hq_rp + it.selisih_sj_rp
                          const itemTargetHari = getItemTargetHari(it.kategori)
                          const poTooltip =
                            it.ketahanan_hari !== null
                              ? `Tahan ${it.ketahanan_hari.toFixed(1)} hr (Sisa ${fmtQty(it.stok_akhir_hq_qty, it)} ÷ ${fmtQty(it.rata_pakai_harian_qty, it)}/hr) · Target ${itemTargetHari} hr${it.po_terbuka_qty > 0.01 ? ` · PO berjalan ${fmtQty(it.po_terbuka_qty, it)}` : ''}. Klik baris untuk lihat Kalkulator PO.`
                              : 'Belum ada keluar HQ di periode ini. Klik baris untuk detail.'
                          return (
                            <React.Fragment key={it.bahan_baku_id}>
                              <tr
                                onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                                className={`cursor-pointer transition-colors ${
                                  isExpanded ? 'bg-suka-surface-warm' : 'hover:bg-suka-surface-warm/60'
                                }`}
                              >
                                <td className="py-2 px-3 text-suka-brown/70">
                                  {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                                </td>
                                <td className="py-2 px-3">
                                  <div className="font-bold text-suka-text text-xs">{it.nama}</div>
                                  <div className="text-[10px] text-suka-text-muted">{it.kategori}</div>
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums">
                                  <div className="font-bold text-emerald-700">
                                    {it.masuk_po_qty > 0 ? fmtQty(it.masuk_po_qty, it) : '-'}
                                  </div>
                                  {it.belanja_po_faktur_rp > 0 && (
                                    <div className="text-[10px] text-suka-text-muted">
                                      {fmtRpPlain(it.belanja_po_faktur_rp)}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums">
                                  <div className="font-bold text-suka-brown">{fmtQty(it.keluar_hq_qty, it)}</div>
                                  <div className="text-[10px] text-suka-text-muted">
                                    {it.waste_hq_qty > 0.01
                                      ? `+ Waste ${fmtQty(it.waste_hq_qty, it)}`
                                      : fmtRpPlain(it.keluar_hq_rp)}
                                  </div>
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums">
                                  <div
                                    className={`font-extrabold ${
                                      titik.tone === 'red'
                                        ? 'text-[#ba1a1a]'
                                        : titik.tone === 'green'
                                          ? 'text-emerald-700'
                                          : 'text-gray-400'
                                    }`}
                                  >
                                    {selisihHqSjRp !== 0 ? fmtRpSigned(selisihHqSjRp) : 'Aman (0)'}
                                  </div>
                                  <div className="text-[10px] text-suka-text-muted">{titik.label}</div>
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums">
                                  <div className="font-extrabold text-suka-text">{fmtQty(it.stok_akhir_hq_qty, it)}</div>
                                  <div className="text-[10px] text-suka-text-muted">
                                    {it.sj_in_transit_qty > 0.01
                                      ? `In-Transit ${fmtQty(it.sj_in_transit_qty, it)}`
                                      : fmtRpPlain(it.stok_akhir_total_rp)}
                                  </div>
                                </td>
                                <td className="py-2 px-3 text-right" title={poTooltip}>
                                  <div className="flex flex-col items-end gap-0.5">
                                    <StatusPoBadge status={it.status_stok} />
                                    {it.saran_po_qty > 0.01 ? (
                                      <>
                                        <span className="text-[10px] text-suka-text font-semibold tabular-nums">
                                          Saran PO: {fmtQty(it.saran_po_qty, it)}
                                        </span>
                                        {it.ketahanan_hari !== null && (
                                          <span className="text-[10px] text-suka-text-muted tabular-nums">
                                            Tahan {it.ketahanan_hari.toFixed(1)} hr · target {itemTargetHari} hr
                                          </span>
                                        )}
                                      </>
                                    ) : it.ketahanan_hari !== null ? (
                                      <>
                                        <span className="text-[10px] text-suka-text-muted font-semibold tabular-nums">
                                          Tahan {it.ketahanan_hari.toFixed(1)} hr (target {itemTargetHari} hr)
                                        </span>
                                        {it.status_stok === 'RENCANA_PO' && it.po_terbuka_qty > 0.01 && (
                                          <span className="text-[10px] text-blue-700 tabular-nums">
                                            PO berjalan cukup ({fmtQty(it.po_terbuka_qty, it)})
                                          </span>
                                        )}
                                      </>
                                    ) : (
                                      <span className="text-[10px] text-suka-text-muted font-semibold">
                                        Belum ada keluar
                                      </span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-suka-surface-warm/60">
                                  <td colSpan={7} className="p-3.5 border-t border-suka-border/40">
                                      <SiklusBahanDrillDown
                                        item={it}
                                        startDate={activeRange.startDate}
                                        endDate={activeRange.endDate}
                                        targetHariBuffer={itemTargetHari}
                                        jumlahHariPeriode={report.jumlah_hari}
                                      />
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            )
                          })}
                        </tbody>
                      </table>
                  )}

                  {/* LENSA 2: HARUS PO APA? (BERBASIS DISTRIBUSI KELUAR HQ) */}
                  {viewLens === 'rencana_po' && (
                    <>
                      {/* Action bar Buat Draft PO langsung dari rekomendasi (hanya untuk role yang diizinkan can_manage_po) */}
                      {canManagePo && (
                        <div className="px-3.5 py-2.5 bg-suka-surface-warm/70 border-b border-suka-border/40 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-suka-brown">
                              {selectedPoItems.length > 0
                                ? `${selectedPoItems.length} bahan dipilih (Est. ${fmtRpPlain(
                                    selectedPoItems.reduce((acc, x) => acc + x.saran_po_rp, 0),
                                  )})`
                                : 'Centang bahan yang perlu dibeli untuk membuat Draft PO sekaligus.'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const next: Record<string, boolean> = {}
                                for (const it of visibleItems) {
                                  if (it.status_stok === 'KRITIS_PO' && it.saran_po_qty > 0.01) {
                                    next[it.bahan_baku_id] = true
                                  }
                                }
                                setSelectedPoIds(next)
                              }}
                              className="px-2 py-0.5 rounded-md bg-white border border-suka-border/60 hover:border-red-300 text-[11px] font-bold text-[#ba1a1a] cursor-pointer"
                            >
                              Pilih Semua Kritis
                            </button>
                            {selectedPoItems.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedPoIds({})}
                                className="text-[11px] font-semibold text-suka-text-muted hover:text-suka-text cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={selectedPoItems.length === 0}
                            onClick={() => setShowBuatPoModal(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-suka-brown hover:bg-[#581002] disabled:opacity-40 text-white text-xs font-bold shadow-2xs cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ShoppingCart className="size-3.5" />
                            <span>Buat Draft PO ({selectedPoItems.length})</span>
                          </button>
                        </div>
                      )}

                      <table className="w-full text-left border-collapse min-w-[780px]">
                        <thead>
                          <tr className="bg-suka-brown text-white text-[11px] font-extrabold">
                            {canManagePo && (
                              <th className="py-2.5 pl-3 pr-1 w-8 text-center">
                                <input
                                  type="checkbox"
                                  aria-label="Pilih semua bahan saran PO"
                                  checked={
                                    visibleItems.some((it) => it.saran_po_qty > 0.01) &&
                                    visibleItems
                                      .filter((it) => it.saran_po_qty > 0.01)
                                      .every((it) => selectedPoIds[it.bahan_baku_id])
                                  }
                                  onChange={(e) => {
                                    const checked = e.target.checked
                                    const next: Record<string, boolean> = {}
                                    if (checked) {
                                      for (const it of visibleItems) {
                                        if (it.saran_po_qty > 0.01) next[it.bahan_baku_id] = true
                                      }
                                    }
                                    setSelectedPoIds(next)
                                  }}
                                  className="rounded cursor-pointer accent-suka-orange"
                                />
                              </th>
                            )}
                            <th className="py-2.5 px-2 w-7"></th>
                            <th className="py-2.5 px-3">Nama Bahan</th>
                            <th className="py-2.5 px-3 text-right">Rata Keluar HQ / Hari</th>
                            <th className="py-2.5 px-3 text-right">Sisa Gudang HQ</th>
                            <th className="py-2.5 px-3 text-center">Habis Dalam</th>
                            <th className="py-2.5 px-3 text-right">PO Berjalan</th>
                            <th className="py-2.5 px-3 text-right">Saran Beli (PO)</th>
                            <th className="py-2.5 px-3 text-center">Prioritas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-suka-border/35 text-xs">
                          {visibleItems.map((it) => {
                            const isExpanded = expandedId === it.bahan_baku_id
                            const itemTargetHari = getItemTargetHari(it.kategori)
                            const bisaDipilih = it.saran_po_qty > 0.01
                            return (
                              <React.Fragment key={it.bahan_baku_id}>
                                <tr
                                  onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                                  className={`cursor-pointer transition-colors ${
                                    isExpanded ? 'bg-suka-surface-warm' : 'hover:bg-suka-surface-warm/60'
                                  }`}
                                >
                                  {canManagePo && (
                                    <td
                                      className="py-2 pl-3 pr-1 text-center"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <input
                                        type="checkbox"
                                        disabled={!bisaDipilih}
                                        checked={bisaDipilih && Boolean(selectedPoIds[it.bahan_baku_id])}
                                        onChange={(e) =>
                                          setSelectedPoIds((prev) => ({
                                            ...prev,
                                            [it.bahan_baku_id]: e.target.checked,
                                          }))
                                        }
                                        className="rounded cursor-pointer disabled:opacity-30 accent-suka-orange"
                                      />
                                    </td>
                                  )}
                                  <td className="py-2 px-2 text-suka-brown/70">
                                    {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                                  </td>
                                  <td className="py-2 px-3">
                                    <div className="font-bold text-suka-text">{it.nama}</div>
                                    <div className="text-[10px] text-suka-text-muted">
                                      {it.kategori}
                                      {modeBuffer === 'per_kategori' && ` · Target ${itemTargetHari} hr`}
                                    </div>
                                  </td>
                                  <td className="py-2 px-3 text-right font-semibold text-suka-text-muted tabular-nums">
                                    {fmtQty(it.rata_pakai_harian_qty, it)} / hr
                                  </td>
                                  <td className="py-2 px-3 text-right font-bold text-suka-text tabular-nums">
                                    {fmtQty(it.stok_akhir_hq_qty, it)}
                                  </td>
                                  <td className="py-2 px-3 text-center tabular-nums">
                                    <span
                                      className={`font-extrabold text-xs ${
                                        (it.ketahanan_hari ?? 99) < 3 ? 'text-[#ba1a1a]' : 'text-amber-800'
                                      }`}
                                    >
                                      {it.ketahanan_hari !== null ? `${it.ketahanan_hari.toFixed(1)} hari` : '-'}
                                    </span>
                                  </td>
                                  <td className="py-2 px-3 text-right font-semibold text-blue-700 tabular-nums">
                                    {it.po_terbuka_qty > 0.01 ? fmtQty(it.po_terbuka_qty, it) : '-'}
                                  </td>
                                  <td className="py-2 px-3 text-right tabular-nums">
                                    <div className="font-extrabold text-suka-brown">
                                      {it.saran_po_qty > 0.01 ? `+${fmtQty(it.saran_po_qty, it)}` : 'Cukup oleh PO berjalan'}
                                    </div>
                                    {it.saran_po_rp > 0 && (
                                      <div className="text-[10px] text-suka-text-muted">Est. {fmtRpPlain(it.saran_po_rp)}</div>
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-center">
                                    <StatusPoBadge status={it.status_stok} />
                                  </td>
                                </tr>
                                {isExpanded && (
                                  <tr className="bg-suka-surface-warm/60">
                                    <td colSpan={canManagePo ? 9 : 8} className="p-3.5 border-t border-suka-border/40">
                                      <SiklusBahanDrillDown
                                        item={it}
                                        startDate={activeRange.startDate}
                                        endDate={activeRange.endDate}
                                        targetHariBuffer={itemTargetHari}
                                        jumlahHariPeriode={report.jumlah_hari}
                                      />
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            )
                          })}
                        </tbody>
                      </table>
                    </>
                  )}

                  {/* LENSA 3: AUDIT SELISIH HQ & SJ */}
                  {viewLens === 'audit_bocor' && (
                    <>
                      {/* Rekap Resolusi Selisih SJ + Kepatuhan Opname HQ */}
                      {report.hq_insights && (
                        <div className="p-3.5 bg-suka-surface-warm/50 border-b border-suka-border/40 grid grid-cols-1 lg:grid-cols-2 gap-3">
                          {/* Card A: Rekap Resolusi Selisih SJ */}
                          <div className="bg-white border border-suka-border/50 rounded-xl p-3 space-y-2">
                            <div className="text-[11px] font-extrabold uppercase tracking-wider text-suka-brown">
                              Rekap Resolusi Selisih Terima SJ (Periode Ini)
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                              <div className="rounded-lg bg-emerald-50/70 border border-emerald-200/70 p-2">
                                <div className="text-[10px] font-bold text-emerald-800">Kembali HQ</div>
                                <div className="font-extrabold text-emerald-900 tabular-nums mt-0.5">
                                  {report.hq_insights.resolusi_sj_periode.kembali_gudang_count} item
                                </div>
                                <div className="text-[10px] text-emerald-700 tabular-nums">
                                  {fmtRpCompact(report.hq_insights.resolusi_sj_periode.kembali_gudang_rp)}
                                </div>
                              </div>

                              <div className="rounded-lg bg-rose-50/70 border border-rose-200/70 p-2">
                                <div className="text-[10px] font-bold text-rose-800">Loss Jalan</div>
                                <div className="font-extrabold text-rose-900 tabular-nums mt-0.5">
                                  {report.hq_insights.resolusi_sj_periode.loss_perjalanan_count} item
                                </div>
                                <div className="text-[10px] text-rose-700 tabular-nums">
                                  {fmtRpCompact(report.hq_insights.resolusi_sj_periode.loss_perjalanan_rp)}
                                </div>
                              </div>

                              <div className="rounded-lg bg-blue-50/70 border border-blue-200/70 p-2">
                                <div className="text-[10px] font-bold text-blue-800">Salah Input</div>
                                <div className="font-extrabold text-blue-900 tabular-nums mt-0.5">
                                  {report.hq_insights.resolusi_sj_periode.salah_input_outlet_count} item
                                </div>
                                <div className="text-[10px] text-blue-700 tabular-nums">
                                  {fmtRpCompact(report.hq_insights.resolusi_sj_periode.salah_input_outlet_rp)}
                                </div>
                              </div>

                              <div className="rounded-lg bg-amber-50/70 border border-amber-200/70 p-2">
                                <div className="text-[10px] font-bold text-amber-900">Belum Resolusi</div>
                                <div className="font-extrabold text-amber-950 tabular-nums mt-0.5">
                                  {report.hq_insights.resolusi_sj_periode.belum_diresolusi_count} item
                                </div>
                                <div className="text-[10px] text-amber-800 tabular-nums">
                                  {fmtRpCompact(report.hq_insights.resolusi_sj_periode.belum_diresolusi_rp)}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Card B: Kepatuhan Opname HQ & Pola Pas-0-Lalu-Loncat */}
                          <div className="bg-white border border-suka-border/50 rounded-xl p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-suka-brown inline-flex items-center gap-1.5">
                                <ClipboardCheck className="size-3.5 text-suka-orange" />
                                <span>Kepatuhan Opname HQ</span>
                              </span>
                              <span className="text-xs font-extrabold text-suka-brown tabular-nums">
                                {report.hq_insights.kepatuhan_opname.hari_opname} /{' '}
                                {report.hq_insights.kepatuhan_opname.total_hari_periode} hari
                              </span>
                            </div>

                            {report.hq_insights.kepatuhan_opname.bahan_pola_loncat.length === 0 ? (
                              <p className="text-[11px] text-suka-text-muted">
                                Tidak terdeteksi pola bahan yang berturut-turut pas 0 lalu tiba-tiba loncat selisih pada periode ini.
                              </p>
                            ) : (
                              <div className="space-y-1.5">
                                <p className="text-[11px] text-amber-900">
                                  <strong>Pola Pas 0 Beruntun → Loncat:</strong> cek apakah opname sebelumnya benar-benar dihitung fisik:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {report.hq_insights.kepatuhan_opname.bahan_pola_loncat.map((b) => (
                                    <button
                                      key={b.bahan_baku_id}
                                      type="button"
                                      onClick={() => setSearchTerm(b.nama)}
                                      className="px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-bold text-amber-900 cursor-pointer tabular-nums"
                                    >
                                      {b.nama}: {b.streak_nol}× pas 0 → {b.selisih_loncat_qty > 0 ? '+' : ''}
                                      {b.selisih_loncat_qty} {b.satuan}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <table className="w-full text-left border-collapse min-w-[680px]">
                      <thead>
                        <tr className="bg-suka-brown text-white text-[11px] font-extrabold">
                          <th className="py-2.5 px-3 w-8"></th>
                          <th className="py-2.5 px-3">Nama Bahan</th>
                          <th className="py-2.5 px-3 text-right">1. Selisih Opname Gudang HQ</th>
                          <th className="py-2.5 px-3 text-right">2. Pengiriman / Di Jalan (SJ)</th>
                          <th className="py-2.5 px-3 text-right">Total Dampak (Rp)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-suka-border/35 text-xs">
                        {visibleItems.map((it) => {
                          const isExpanded = expandedId === it.bahan_baku_id
                          const totalHqSjRp = it.selisih_hq_rp + it.selisih_sj_rp
                          return (
                            <React.Fragment key={it.bahan_baku_id}>
                              <tr
                                onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                                className={`cursor-pointer transition-colors ${
                                  isExpanded ? 'bg-suka-surface-warm' : 'hover:bg-suka-surface-warm/60'
                                }`}
                              >
                                <td className="py-2 px-3 text-suka-brown/70">
                                  {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                                </td>
                                <td className="py-2 px-3">
                                  <div className="font-bold text-suka-text">{it.nama}</div>
                                  <div className="text-[10px] text-suka-text-muted">{it.kategori}</div>
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums">
                                  {!it.ada_opname_hq ? (
                                    <span className="text-[11px] text-gray-400 italic">Belum opname HQ</span>
                                  ) : Math.abs(it.selisih_hq_qty) <= 0.01 ? (
                                    <span className="text-gray-400">Pas (0)</span>
                                  ) : (
                                    <div>
                                      <div
                                        className={`font-extrabold ${
                                          it.selisih_hq_qty < 0 ? 'text-[#ba1a1a]' : 'text-emerald-700'
                                        }`}
                                      >
                                        {fmtSignedQty(it.selisih_hq_qty, it)}
                                      </div>
                                      <div className="text-[10px] text-suka-text-muted">{fmtRpSigned(it.selisih_hq_rp)}</div>
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums">
                                  {Math.abs(it.selisih_sj_qty) > 0.01 && (
                                    <div className="font-extrabold text-[#ba1a1a]">
                                      Beda terima: {fmtSignedQty(it.selisih_sj_qty, it)}
                                    </div>
                                  )}
                                  {it.sj_in_transit_qty > 0.01 ? (
                                    <div className="text-[10px] font-bold text-blue-700">
                                      In-Transit: {fmtQty(it.sj_in_transit_qty, it)}
                                    </div>
                                  ) : Math.abs(it.selisih_sj_qty) <= 0.01 ? (
                                    <span className="text-gray-400">Lancar (0)</span>
                                  ) : null}
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums">
                                  <span
                                    className={`font-extrabold text-xs ${
                                      totalHqSjRp < 0
                                        ? 'text-[#ba1a1a]'
                                        : totalHqSjRp > 0
                                          ? 'text-emerald-700'
                                          : 'text-gray-400'
                                    }`}
                                  >
                                    {fmtRpSigned(totalHqSjRp)}
                                  </span>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-suka-surface-warm/60">
                                  <td colSpan={5} className="p-3.5 border-t border-suka-border/40">
                                      <SiklusBahanDrillDown
                                        item={it}
                                        startDate={activeRange.startDate}
                                        endDate={activeRange.endDate}
                                        targetHariBuffer={getItemTargetHari(it.kategori)}
                                        jumlahHariPeriode={report.jumlah_hari}
                                      />
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            )
                          })}
                        </tbody>
                      </table>
                    </>
                  )}

                  {/* LENSA 4: TABEL LENGKAP KHUSUS GUDANG HQ */}
                  {viewLens === 'lengkap' && (
                    <table className="w-full text-left border-collapse min-w-[960px]">
                      <thead>
                        <tr className="bg-suka-brown text-white text-[10px] font-extrabold uppercase tracking-wider">
                          <th className="py-2.5 px-2.5 w-7"></th>
                          <th className="py-2.5 px-2">Bahan Baku</th>
                          <th className="py-2.5 px-2 text-right">Awal HQ</th>
                          <th className="py-2.5 px-2 text-right">Masuk PO</th>
                          <th className="py-2.5 px-2 text-right">Kirim SJ</th>
                          <th className="py-2.5 px-2 text-right">In-Transit</th>
                          <th className="py-2.5 px-2 text-right">Waste HQ</th>
                          <th className="py-2.5 px-2 text-right">Selisih HQ/SJ</th>
                          <th className="py-2.5 px-2 text-right">Sisa HQ</th>
                          <th className="py-2.5 px-2.5 text-right">
                            {modeBuffer === 'per_kategori' ? 'Saran PO (Kat)' : `Saran PO (${targetHariBuffer}h)`}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-suka-border/35 text-xs">
                        {visibleItems.map((it) => {
                          const isExpanded = expandedId === it.bahan_baku_id
                          const selisihHqSjRp = it.selisih_hq_rp + it.selisih_sj_rp
                          return (
                            <React.Fragment key={it.bahan_baku_id}>
                              <tr
                                onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                                className={`cursor-pointer transition-colors ${
                                  isExpanded ? 'bg-suka-surface-warm' : 'hover:bg-suka-surface-warm/60'
                                }`}
                              >
                                <td className="py-2 px-2.5 text-suka-brown/70">
                                  {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                                </td>
                                <td className="py-2 px-2">
                                  <div className="font-bold text-suka-text">{it.nama}</div>
                                  <div className="text-[10px] text-suka-text-muted">{it.kategori}</div>
                                </td>
                                <td className="py-2 px-2 text-right tabular-nums">{fmtQty(it.saldo_awal_hq_qty, it)}</td>
                                <td className="py-2 px-2 text-right text-emerald-700 font-semibold tabular-nums">
                                  <div>{fmtQty(it.masuk_po_qty, it)}</div>
                                  {it.belanja_po_faktur_rp > 0 && (
                                    <div className="text-[10px] text-suka-text-muted">
                                      {fmtRpPlain(it.belanja_po_faktur_rp)}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-2 text-right font-semibold text-suka-brown tabular-nums">
                                  {fmtQty(it.keluar_hq_qty, it)}
                                </td>
                                <td className="py-2 px-2 text-right text-blue-700 tabular-nums">
                                  {it.sj_in_transit_qty > 0.01 ? fmtQty(it.sj_in_transit_qty, it) : '-'}
                                </td>
                                <td className="py-2 px-2 text-right tabular-nums">{fmtQty(it.waste_hq_qty, it)}</td>
                                <td
                                  className={`py-2 px-2 text-right font-extrabold tabular-nums ${
                                    selisihHqSjRp < 0
                                      ? 'text-[#ba1a1a]'
                                      : selisihHqSjRp > 0
                                        ? 'text-emerald-700'
                                        : 'text-gray-400'
                                  }`}
                                >
                                  {fmtRpSigned(selisihHqSjRp)}
                                </td>
                                <td className="py-2 px-2 text-right font-bold tabular-nums">{fmtQty(it.stok_akhir_hq_qty, it)}</td>
                                <td className="py-2 px-2.5 text-right font-extrabold text-suka-brown tabular-nums">
                                  {it.saran_po_qty > 0.01 ? `+${fmtQty(it.saran_po_qty, it)}` : 'Aman'}
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-suka-surface-warm/60">
                                  <td colSpan={10} className="p-3.5 border-t border-suka-border/40">
                                      <SiklusBahanDrillDown
                                        item={it}
                                        startDate={activeRange.startDate}
                                        endDate={activeRange.endDate}
                                        targetHariBuffer={getItemTargetHari(it.kategori)}
                                        jumlahHariPeriode={report.jumlah_hari}
                                      />
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            )
                          })}
                        </tbody>
                      </table>
                  )}

                  {visibleItems.length === 0 && (
                    <div className="py-10 text-center text-xs font-bold text-suka-text-muted">
                      {viewLens === 'rencana_po'
                        ? modeBuffer === 'per_kategori'
                          ? 'Semua stok Gudang HQ aman sesuai target buffer per kategori.'
                          : `Semua stok Gudang HQ aman untuk ${targetHariBuffer} hari ke depan.`
                        : viewLens === 'audit_bocor'
                          ? 'Tidak ada selisih opname HQ atau surat jalan gantung pada periode ini.'
                          : 'Tidak ada bahan yang cocok dengan pencarian atau kategori.'}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </>
      )}

      {canManagePo && showBuatPoModal && report && selectedPoItems.length > 0 && (
        <BuatPoDariSiklusModal
          items={selectedPoItems}
          suppliers={report.suppliers ?? []}
          onClose={() => setShowBuatPoModal(false)}
          onSuccess={() => {
            setShowBuatPoModal(false)
            setSelectedPoIds({})
            refetch()
          }}
        />
      )}
    </div>
  )
}
