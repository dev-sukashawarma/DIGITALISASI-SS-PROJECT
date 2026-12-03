'use client'

import React, { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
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
  Building2,
  LayoutList,
  ShoppingCart,
  ShieldAlert,
  Table2,
  Info,
} from 'lucide-react'
import {
  formatLabelPeriodeOpname,
  hitungRentangPresetOpname,
  normalisasiRentangTanggal,
  tanggalHariIniWIB,
  type RentangTanggalOpname,
} from '@/lib/stok/periodeOpname'
import { fetchSiklusBahanAction } from '@/app/actions/siklusBahan'
import { hitungRekomendasiPo, type SiklusBahanItem, type StatusRekomendasiPo } from '@/lib/stok/siklusBahan'
import { exportSiklusBahanToPdf } from '@/lib/export/exportSiklusBahanPdf'
import { exportSiklusBahanToCsv } from '@/lib/export/exportSiklusBahanCsv'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import { SiklusBahanDrillDown } from './SiklusBahanDrillDown'

type TimePreset = 'bulan_ini' | 'bulan_lalu' | '7_hari' | 'custom'
type ViewLens = 'ringkas' | 'rencana_po' | 'audit_bocor' | 'lengkap'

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
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-[#ba1a1a] border border-red-200 whitespace-nowrap">
          <AlertTriangle className="w-3 h-3" /> Segera PO
        </span>
      )
    case 'RENCANA_PO':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
          <Clock className="w-3 h-3" /> Rencana PO
        </span>
      )
    case 'TIDAK_BERGERAK':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
          <PauseCircle className="w-3 h-3" /> Belum Terpakai
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3" /> Stok Aman
        </span>
      )
  }
}

/** Ringkasan 1 kalimat di mana selisih paling menonjol terjadi untuk 1 bahan. */
function ringkasTitikSelisih(it: SiklusBahanItem): { label: string; tone: 'red' | 'green' | 'neutral' } {
  const parts: string[] = []
  if (it.ada_opname_hq && Math.abs(it.selisih_hq_qty) > 0.01) parts.push('Gudang HQ')
  if (Math.abs(it.selisih_sj_qty) > 0.01) parts.push('Pengiriman SJ')
  if (it.outlet_opname_count > 0 && Math.abs(it.selisih_outlet_qty) > 0.01) parts.push('Outlet')

  if (parts.length === 0) return { label: 'Tidak ada selisih', tone: 'neutral' }
  return {
    label: `Di ${parts.join(' & ')}`,
    tone: it.total_selisih_rp < 0 ? 'red' : it.total_selisih_rp > 0 ? 'green' : 'neutral',
  }
}

export function SiklusBahanDashboard() {
  const [viewLens, setViewLens] = useState<ViewLens>('ringkas')
  const [timePreset, setTimePreset] = useState<TimePreset>('bulan_ini')
  const [customRange, setCustomRange] = useState<RentangTanggalOpname>(() =>
    hitungRentangPresetOpname('bulan_ini'),
  )
  const [scopeOutletId, setScopeOutletId] = useState<string>('ALL')
  const [targetHariBuffer, setTargetHariBuffer] = useState<number>(7)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedKategori, setSelectedKategori] = useState('ALL')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [exportingPdf, setExportingPdf] = useState(false)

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

  const { data: report, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['siklus_bahan', activeRange.startDate, activeRange.endDate, scopeOutletId],
    queryFn: async () => {
      const res = await fetchSiklusBahanAction({
        startDate: activeRange.startDate,
        endDate: activeRange.endDate,
        periodeLabel,
        scopeOutletId,
        targetHariBuffer: 7,
      })
      if (res.error || !res.data) throw new Error(res.error || 'Gagal memuat laporan Siklus & Audit Bahan')
      return res.data
    },
    staleTime: 60_000,
  })

  const reactiveItems = useMemo(() => {
    if (!report) return []
    return report.items.map((it) => {
      const rek = hitungRekomendasiPo(it, targetHariBuffer)
      return {
        ...it,
        ketahanan_hari: rek.ketahanan_hari,
        saran_po_qty: rek.saran_po_qty,
        saran_po_rp: rek.saran_po_rp,
        status_stok: rek.status_stok,
      }
    })
  }, [report, targetHariBuffer])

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
        it.sj_in_transit_qty > 0.01 ||
        (it.outlet_opname_count > 0 && Math.abs(it.selisih_outlet_qty) > 0.01)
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
            it.sj_in_transit_qty > 0.01 ||
            (it.outlet_opname_count > 0 && Math.abs(it.selisih_outlet_qty) > 0.01)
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
          return Math.abs(b.total_selisih_rp) - Math.abs(a.total_selisih_rp) || b.sj_in_transit_rp - a.sj_in_transit_rp
        }
        // Ringkas & Lengkap: urutkan dari pemakaian/perputaran terbesar agar bahan utama (Ayam, Sapi, Kulit) selalu di atas
        return b.pakai_pos_rp - a.pakai_pos_rp || b.total_belanja_faktur_rp - a.total_belanja_faktur_rp || a.nama.localeCompare(b.nama)
      })
  }, [reactiveItems, searchTerm, selectedKategori, viewLens])

  const handleExportPdf = async () => {
    if (!report || exportingPdf) return
    setExportingPdf(true)
    try {
      await exportSiklusBahanToPdf(report, targetHariBuffer)
      toast.success('PDF Siklus & Audit Bahan berhasil diunduh.')
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengekspor PDF')
    } finally {
      setExportingPdf(false)
    }
  }

  const handleExportCsv = () => {
    if (!report) return
    try {
      exportSiklusBahanToCsv(report, targetHariBuffer)
      toast.success('File CSV/Excel berhasil diunduh.')
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengekspor CSV')
    }
  }

  return (
    <div className="space-y-3.5">
      {/* 1. Filter Periode, Lokasi, & Export (Compact) */}
      <div className="bg-suka-surface rounded-xl border border-suka-border/60 p-3 shadow-2xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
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

          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="flex items-center gap-1">
              <Building2 className="size-3.5 text-suka-brown shrink-0" />
              <select
                value={scopeOutletId}
                onChange={(e) => {
                  setScopeOutletId(e.target.value)
                  setExpandedId(null)
                }}
                className="px-2.5 py-1.5 rounded-lg border border-suka-border/60 bg-suka-surface-warm text-xs font-bold text-suka-text"
              >
                <option value="ALL">Semua Lokasi (HQ + Outlet)</option>
                {report?.outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.is_hq ? `Gudang: ${o.name}` : `Outlet: ${o.name}`}
                  </option>
                ))}
              </select>
            </div>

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

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs font-bold text-[#ba1a1a]">
          {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-16 bg-suka-surface rounded-xl border border-suka-border/50">
          <Loader2 className="size-8 animate-spin text-suka-orange" />
          <p className="text-xs font-bold uppercase tracking-wider text-suka-text-muted mt-2.5">
            Menyusun ringkasan siklus bahan...
          </p>
        </div>
      ) : report ? (
        <>
          {/* 2. Compact 4-Column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-3 shadow-2xs">
              <p className="text-[11px] font-bold text-emerald-700 truncate">1. Belanja Masuk (PO/Vendor)</p>
              <p className="text-base sm:text-lg font-extrabold text-emerald-800 mt-0.5 tabular-nums">
                {fmtRpCompact(report.totals.total_belanja_faktur_rp)}
              </p>
              <p className="text-[11px] text-suka-text-muted mt-0.5 truncate">
                Awal: <strong>{fmtRpCompact(report.totals.saldo_awal_rp)}</strong>
              </p>
            </div>

            <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-3 shadow-2xs">
              <p className="text-[11px] font-bold text-suka-brown truncate">2. Terpakai Jualan (POS)</p>
              <p className="text-base sm:text-lg font-extrabold text-suka-brown mt-0.5 tabular-nums">
                {fmtRpCompact(report.totals.pakai_pos_rp)}
              </p>
              <p className="text-[11px] text-suka-text-muted mt-0.5 truncate">
                Waste: <strong>{fmtRpCompact(report.totals.total_waste_rp)}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => setViewLens('audit_bocor')}
              className="text-left bg-suka-surface hover:bg-red-50/40 border border-suka-border/60 hover:border-red-300 rounded-xl p-3 shadow-2xs transition-colors cursor-pointer"
            >
              <p className="text-[11px] font-bold text-[#ba1a1a] truncate">3. Selisih / Bocor Opname</p>
              <p
                className={`text-base sm:text-lg font-extrabold mt-0.5 tabular-nums ${
                  report.totals.total_selisih_rp < 0 ? 'text-[#ba1a1a]' : 'text-emerald-700'
                }`}
              >
                {fmtRpSigned(report.totals.total_selisih_rp)}
              </p>
              <p className="text-[11px] text-suka-text-muted mt-0.5 truncate">
                HQ {fmtRpCompact(report.totals.selisih_hq_rp)} · Outlet {fmtRpCompact(report.totals.selisih_outlet_rp)}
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
              <p className="text-[11px] font-bold text-blue-900 truncate">4. Sisa Stok &amp; Aksi PO</p>
              <p className="text-base sm:text-lg font-extrabold text-blue-900 mt-0.5 tabular-nums">
                {fmtRpCompact(report.totals.stok_akhir_total_rp)}
              </p>
              <p className="text-[11px] font-bold text-[#ba1a1a] mt-0.5 truncate">
                {summaryCounts.kritisPo > 0
                  ? `${summaryCounts.kritisPo} bahan kritis — cek PO`
                  : `${summaryCounts.butuhPo} rencana PO (${targetHariBuffer} hari)`}
              </p>
            </button>
          </div>

          {/* 3. Pilihan Lensa Baca (Compact) */}
          <div className="bg-suka-surface rounded-xl border border-suka-border/60 p-3 shadow-2xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      k: 'ringkas',
                      label: 'Ringkasan Alur',
                      desc: 'Paling mudah dibaca (5 kolom)',
                      icon: LayoutList,
                      count: reactiveItems.length,
                    },
                    {
                      k: 'rencana_po',
                      label: 'Harus PO Apa?',
                      desc: 'Stok menipis & saran belanja',
                      icon: ShoppingCart,
                      count: summaryCounts.butuhPo,
                    },
                    {
                      k: 'audit_bocor',
                      label: 'Bocor di Mana?',
                      desc: 'Pisah HQ vs Jalan vs Outlet',
                      icon: ShieldAlert,
                      count: summaryCounts.adaSelisih,
                    },
                    {
                      k: 'lengkap',
                      label: 'Tabel Lengkap',
                      desc: 'Semua angka detail',
                      icon: Table2,
                      count: reactiveItems.length,
                    },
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
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all border cursor-pointer ${
                        active
                          ? 'bg-[#701604] border-[#701604] text-white shadow-xs'
                          : 'bg-[#fff8f1]/60 border-[#d9c2b2]/50 text-[#544437] hover:bg-[#faf2e9]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                          active ? 'bg-white/20 text-white' : 'bg-white text-[#701604]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Pengaturan Target Hari PO (khusus relevan di Ringkas / Rencana PO / Lengkap) */}
              {viewLens !== 'audit_bocor' && (
                <div className="flex items-center gap-1.5 bg-[#fff4e5] border border-[#f29744]/40 rounded-xl px-2.5 py-1.5">
                  <span className="text-[10px] font-bold text-[#904d00]">Target Stok PO:</span>
                  {[5, 7, 14].map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setTargetHariBuffer(h)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-black cursor-pointer ${
                        targetHariBuffer === h ? 'bg-[#701604] text-white' : 'bg-white text-[#701604]'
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
                    className="w-11 px-1.5 py-0.5 rounded-md border border-[#d9c2b2]/60 bg-white text-center text-[11px] font-black text-[#1e1b15]"
                  />
                </div>
              )}
            </div>

            {/* Keterangan 1 baris cara baca lensa aktif */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#d9c2b2]/25">
              <p className="text-[11px] text-[#544437]/80 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#f29744] shrink-0" />
                {viewLens === 'ringkas' && (
                  <span>
                    Menampilkan alur inti tiap bahan dari <strong>Beli PO → Dipakai Jualan → Sisa Sekarang → Aksi PO</strong>. Klik baris mana saja untuk lihat rincian PO, Surat Jalan, Menu POS, dan tiap Outlet.
                  </span>
                )}
                {viewLens === 'rencana_po' && (
                  <span>
                    Menampilkan bahan yang stoknya cukup kurang dari <strong>{targetHariBuffer} hari</strong>. Saran jumlah beli sudah otomatis <strong>dikurangi PO yang masih berjalan</strong> agar tidak dobel order.
                  </span>
                )}
                {viewLens === 'audit_bocor' && (
                  <span>
                    Memisahkan selisih menjadi 3 kolom: <strong>Gudang HQ</strong>, <strong>Di Jalan / Surat Jalan</strong>, dan <strong>Outlet</strong> supaya langsung ketahuan titik masalahnya.
                  </span>
                )}
                {viewLens === 'lengkap' && (
                  <span>
                    Menampilkan seluruh angka mutasi secara penuh dalam satu tabel. Gunakan <strong>Export PDF</strong> atau <strong>Excel / CSV</strong> untuk cetak atau olah data.
                  </span>
                )}
              </p>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari nama bahan..."
                    className="w-44 sm:w-52 px-3 py-1.5 pl-8 rounded-xl border border-[#d9c2b2]/50 bg-[#fff8f1]/40 text-xs font-medium text-[#1e1b15] focus:outline-none focus:ring-1 focus:ring-[#f29744]"
                  />
                  <Search className="w-3.5 h-3.5 text-[#544437]/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
                </div>
                <select
                  value={selectedKategori}
                  onChange={(e) => setSelectedKategori(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-[#d9c2b2]/50 bg-white text-xs font-bold text-[#544437]"
                >
                  <option value="ALL">Semua Kategori</option>
                  <option value="FOOD & BEVERAGE">Food &amp; Beverage</option>
                  <option value="BUMBU">Bumbu</option>
                  <option value="PACKAGING">Packaging</option>
                  <option value="OPERASIONAL">Operasional</option>
                </select>
              </div>
            </div>
          </div>

          {/* 4. Tabel Sesuai Lensa Baca Aktif */}
          <div className="bg-white rounded-2xl border border-[#d9c2b2]/45 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              {/* ── LENSA 1: RINGKASAN ALUR (5 KOLOM BERSIH & NYAMAN DIBACA) ── */}
              {viewLens === 'ringkas' && (
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-[#701604] text-white text-[11px] font-black">
                      <th className="py-3 px-3 w-8"></th>
                      <th className="py-3 px-3">Nama Bahan</th>
                      <th className="py-3 px-3 text-right">Beli / Masuk PO</th>
                      <th className="py-3 px-3 text-right">Dipakai Jualan (POS)</th>
                      <th className="py-3 px-3 text-right">Selisih / Bocor</th>
                      <th className="py-3 px-3 text-right">Sisa Stok Sekarang</th>
                      <th className="py-3 px-3 text-right">Status &amp; Aksi PO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d9c2b2]/25 text-xs">
                    {visibleItems.map((it) => {
                      const isExpanded = expandedId === it.bahan_baku_id
                      const titik = ringkasTitikSelisih(it)
                      return (
                        <React.Fragment key={it.bahan_baku_id}>
                          <tr
                            onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                            className={`cursor-pointer transition-colors ${
                              isExpanded ? 'bg-[#fff8f1]' : 'hover:bg-[#fff8f1]/60'
                            }`}
                          >
                            <td className="py-3 px-3 text-[#701604]/70">
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-extrabold text-[#1e1b15] text-xs">{it.nama}</div>
                              <div className="text-[10px] text-[#544437]/65">{it.kategori}</div>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="font-bold text-emerald-700">
                                {it.total_belanja_qty > 0 ? fmtQty(it.total_belanja_qty, it) : '-'}
                              </div>
                              {it.total_belanja_faktur_rp > 0 && (
                                <div className="text-[10px] text-[#544437]/70">
                                  {fmtRpPlain(it.total_belanja_faktur_rp)}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="font-bold text-[#701604]">{fmtQty(it.pakai_pos_qty, it)}</div>
                              <div className="text-[10px] text-[#544437]/70">
                                {it.total_waste_qty > 0.01
                                  ? `+ Waste ${fmtQty(it.total_waste_qty, it)}`
                                  : fmtRpPlain(it.pakai_pos_rp)}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div
                                className={`font-black ${
                                  titik.tone === 'red'
                                    ? 'text-[#ba1a1a]'
                                    : titik.tone === 'green'
                                      ? 'text-emerald-700'
                                      : 'text-gray-400'
                                }`}
                              >
                                {it.total_selisih_rp !== 0 ? fmtRpSigned(it.total_selisih_rp) : 'Aman (0)'}
                              </div>
                              <div className="text-[10px] text-[#544437]/70">{titik.label}</div>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="font-black text-[#1e1b15]">{fmtQty(it.stok_siap_pakai_qty, it)}</div>
                              <div className="text-[10px] text-[#544437]/70">
                                HQ {fmtQty(it.stok_akhir_hq_qty, it)} • Outlet {fmtQty(it.stok_akhir_outlet_qty, it)}
                                {it.sj_in_transit_qty > 0.01 && ` • Jalan ${fmtQty(it.sj_in_transit_qty, it)}`}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="flex flex-col items-end gap-1">
                                <StatusPoBadge status={it.status_stok} />
                                <span className="text-[10px] text-[#544437]/80 font-semibold">
                                  {it.saran_po_qty > 0.01
                                    ? `Saran beli: ${fmtQty(it.saran_po_qty, it)}`
                                    : it.ketahanan_hari !== null
                                      ? `Cukup ${it.ketahanan_hari.toFixed(1)} hari`
                                      : 'Belum ada pemakaian'}
                                </span>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[#fffaf4]">
                              <td colSpan={7} className="p-4 border-t border-[#d9c2b2]/35">
                                <SiklusBahanDrillDown
                                  item={it}
                                  startDate={activeRange.startDate}
                                  endDate={activeRange.endDate}
                                  scopeOutletId={scopeOutletId}
                                  targetHariBuffer={targetHariBuffer}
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

              {/* ── LENSA 2: HARUS PO APA? (FOKUS PURCHASING) ── */}
              {viewLens === 'rencana_po' && (
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-[#701604] text-white text-[11px] font-black">
                      <th className="py-3 px-3 w-8"></th>
                      <th className="py-3 px-3">Nama Bahan</th>
                      <th className="py-3 px-3 text-right">Rata-rata Pakai / Hari</th>
                      <th className="py-3 px-3 text-right">Stok Tersedia Sekarang</th>
                      <th className="py-3 px-3 text-center">Habis Dalam</th>
                      <th className="py-3 px-3 text-right">PO Sedang Jalan</th>
                      <th className="py-3 px-3 text-right">Disarankan Beli (PO)</th>
                      <th className="py-3 px-3 text-center">Prioritas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d9c2b2]/25 text-xs">
                    {visibleItems.map((it) => {
                      const isExpanded = expandedId === it.bahan_baku_id
                      return (
                        <React.Fragment key={it.bahan_baku_id}>
                          <tr
                            onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                            className={`cursor-pointer transition-colors ${
                              isExpanded ? 'bg-[#fff8f1]' : 'hover:bg-[#fff8f1]/60'
                            }`}
                          >
                            <td className="py-3 px-3 text-[#701604]/70">
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-extrabold text-[#1e1b15]">{it.nama}</div>
                              <div className="text-[10px] text-[#544437]/65">{it.kategori}</div>
                            </td>
                            <td className="py-3 px-3 text-right font-semibold text-[#544437]">
                              {fmtQty(it.rata_pakai_harian_qty, it)} / hari
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="font-bold text-[#1e1b15]">{fmtQty(it.stok_siap_pakai_qty, it)}</div>
                              <div className="text-[10px] text-[#544437]/70">
                                HQ {fmtQty(it.stok_akhir_hq_qty, it)} • Outlet {fmtQty(it.stok_akhir_outlet_qty, it)}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`font-black text-xs ${
                                  (it.ketahanan_hari ?? 99) < 3 ? 'text-[#ba1a1a]' : 'text-amber-800'
                                }`}
                              >
                                {it.ketahanan_hari !== null ? `${it.ketahanan_hari.toFixed(1)} hari` : '-'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-semibold text-blue-700">
                              {it.po_terbuka_qty > 0.01 ? fmtQty(it.po_terbuka_qty, it) : '-'}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="font-black text-[#701604]">
                                {it.saran_po_qty > 0.01 ? `+${fmtQty(it.saran_po_qty, it)}` : 'Cukup oleh PO berjalan'}
                              </div>
                              {it.saran_po_rp > 0 && (
                                <div className="text-[10px] text-[#544437]/70">Est. {fmtRpPlain(it.saran_po_rp)}</div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <StatusPoBadge status={it.status_stok} />
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[#fffaf4]">
                              <td colSpan={8} className="p-4 border-t border-[#d9c2b2]/35">
                                <SiklusBahanDrillDown
                                  item={it}
                                  startDate={activeRange.startDate}
                                  endDate={activeRange.endDate}
                                  scopeOutletId={scopeOutletId}
                                  targetHariBuffer={targetHariBuffer}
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

              {/* ── LENSA 3: BOCOR DI MANA? (3 KOLOM TERPISAH: HQ | JALAN SJ | OUTLET) ── */}
              {viewLens === 'audit_bocor' && (
                <table className="w-full text-left border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-[#701604] text-white text-[11px] font-black">
                      <th className="py-3 px-3 w-8"></th>
                      <th className="py-3 px-3">Nama Bahan</th>
                      <th className="py-3 px-3 text-right">1. Selisih Gudang HQ</th>
                      <th className="py-3 px-3 text-right">2. Pengiriman / Di Jalan (SJ)</th>
                      <th className="py-3 px-3 text-right">3. Selisih Outlet</th>
                      <th className="py-3 px-3 text-right">Total Dampak (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d9c2b2]/25 text-xs">
                    {visibleItems.map((it) => {
                      const isExpanded = expandedId === it.bahan_baku_id
                      return (
                        <React.Fragment key={it.bahan_baku_id}>
                          <tr
                            onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                            className={`cursor-pointer transition-colors ${
                              isExpanded ? 'bg-[#fff8f1]' : 'hover:bg-[#fff8f1]/60'
                            }`}
                          >
                            <td className="py-3 px-3 text-[#701604]/70">
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-extrabold text-[#1e1b15]">{it.nama}</div>
                              <div className="text-[10px] text-[#544437]/65">{it.kategori}</div>
                            </td>
                            <td className="py-3 px-3 text-right">
                              {!it.ada_opname_hq ? (
                                <span className="text-[10px] text-gray-400 italic">Belum opname HQ</span>
                              ) : Math.abs(it.selisih_hq_qty) <= 0.01 ? (
                                <span className="text-gray-400">Pas (0)</span>
                              ) : (
                                <div>
                                  <div
                                    className={`font-black ${
                                      it.selisih_hq_qty < 0 ? 'text-[#ba1a1a]' : 'text-emerald-700'
                                    }`}
                                  >
                                    {fmtSignedQty(it.selisih_hq_qty, it)}
                                  </div>
                                  <div className="text-[10px] text-[#544437]/75">{fmtRpSigned(it.selisih_hq_rp)}</div>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right">
                              {Math.abs(it.selisih_sj_qty) > 0.01 && (
                                <div className="font-black text-[#ba1a1a]">
                                  Beda terima: {fmtSignedQty(it.selisih_sj_qty, it)}
                                </div>
                              )}
                              {it.sj_in_transit_qty > 0.01 ? (
                                <div className="text-[10px] font-bold text-blue-700">
                                  Masih di jalan: {fmtQty(it.sj_in_transit_qty, it)}
                                </div>
                              ) : Math.abs(it.selisih_sj_qty) <= 0.01 ? (
                                <span className="text-gray-400">Lancar (0)</span>
                              ) : null}
                            </td>
                            <td className="py-3 px-3 text-right">
                              {it.outlet_opname_count === 0 ? (
                                <span className="text-[10px] text-gray-400 italic">Belum opname outlet</span>
                              ) : Math.abs(it.selisih_outlet_qty) <= 0.01 ? (
                                <span className="text-gray-400">Pas (0)</span>
                              ) : (
                                <div>
                                  <div
                                    className={`font-black ${
                                      it.selisih_outlet_qty < 0 ? 'text-[#ba1a1a]' : 'text-emerald-700'
                                    }`}
                                  >
                                    {fmtSignedQty(it.selisih_outlet_qty, it)}
                                  </div>
                                  <div className="text-[10px] text-[#544437]/75">
                                    {fmtRpSigned(it.selisih_outlet_rp)} ({it.outlet_opname_count} outlet)
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <span
                                className={`font-black text-sm ${
                                  it.total_selisih_rp < 0
                                    ? 'text-[#ba1a1a]'
                                    : it.total_selisih_rp > 0
                                      ? 'text-emerald-700'
                                      : 'text-gray-400'
                                }`}
                              >
                                {fmtRpSigned(it.total_selisih_rp)}
                              </span>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[#fffaf4]">
                              <td colSpan={6} className="p-4 border-t border-[#d9c2b2]/35">
                                <SiklusBahanDrillDown
                                  item={it}
                                  startDate={activeRange.startDate}
                                  endDate={activeRange.endDate}
                                  scopeOutletId={scopeOutletId}
                                  targetHariBuffer={targetHariBuffer}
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

              {/* ── LENSA 4: TABEL LENGKAP (SEMUA KOLOM) ── */}
              {viewLens === 'lengkap' && (
                <table className="w-full text-left border-collapse min-w-[1040px]">
                  <thead>
                    <tr className="bg-[#701604] text-white text-[10px] font-black uppercase tracking-wider">
                      <th className="py-2.5 px-2.5 w-7"></th>
                      <th className="py-2.5 px-2">Bahan Baku</th>
                      <th className="py-2.5 px-2 text-right">Awal</th>
                      <th className="py-2.5 px-2 text-right">Belanja PO</th>
                      <th className="py-2.5 px-2 text-right">Kirim SJ</th>
                      <th className="py-2.5 px-2 text-right">Pakai POS</th>
                      <th className="py-2.5 px-2 text-right">Waste</th>
                      <th className="py-2.5 px-2 text-right">Total Selisih</th>
                      <th className="py-2.5 px-2 text-right">Sisa Akhir</th>
                      <th className="py-2.5 px-2.5 text-right">Saran PO ({targetHariBuffer}h)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d9c2b2]/25 text-xs">
                    {visibleItems.map((it) => {
                      const isExpanded = expandedId === it.bahan_baku_id
                      return (
                        <React.Fragment key={it.bahan_baku_id}>
                          <tr
                            onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                            className={`cursor-pointer transition-colors ${
                              isExpanded ? 'bg-[#fff8f1]' : 'hover:bg-[#fff8f1]/60'
                            }`}
                          >
                            <td className="py-2.5 px-2.5 text-[#701604]/70">
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="font-bold text-[#1e1b15]">{it.nama}</div>
                              <div className="text-[9px] text-[#544437]/60">{it.kategori}</div>
                            </td>
                            <td className="py-2.5 px-2 text-right">{fmtQty(it.saldo_awal_total_qty, it)}</td>
                            <td className="py-2.5 px-2 text-right text-emerald-700 font-semibold">
                              <div>{fmtQty(it.total_belanja_qty, it)}</div>
                              {it.total_belanja_faktur_rp > 0 && (
                                <div className="text-[9px] text-[#544437]/70">
                                  {fmtRpPlain(it.total_belanja_faktur_rp)}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-right">{fmtQty(it.kirim_sj_qty, it)}</td>
                            <td className="py-2.5 px-2 text-right font-semibold text-[#701604]">
                              {fmtQty(it.pakai_pos_qty, it)}
                            </td>
                            <td className="py-2.5 px-2 text-right">{fmtQty(it.total_waste_qty, it)}</td>
                            <td
                              className={`py-2.5 px-2 text-right font-black ${
                                it.total_selisih_rp < 0
                                  ? 'text-[#ba1a1a]'
                                  : it.total_selisih_rp > 0
                                    ? 'text-emerald-700'
                                    : 'text-gray-400'
                              }`}
                            >
                              {fmtRpSigned(it.total_selisih_rp)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-bold">{fmtQty(it.stok_siap_pakai_qty, it)}</td>
                            <td className="py-2.5 px-2.5 text-right font-black text-[#701604]">
                              {it.saran_po_qty > 0.01 ? `+${fmtQty(it.saran_po_qty, it)}` : 'Aman'}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[#fffaf4]">
                              <td colSpan={10} className="p-4 border-t border-[#d9c2b2]/35">
                                <SiklusBahanDrillDown
                                  item={it}
                                  startDate={activeRange.startDate}
                                  endDate={activeRange.endDate}
                                  scopeOutletId={scopeOutletId}
                                  targetHariBuffer={targetHariBuffer}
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
                <div className="py-12 text-center text-xs font-bold text-[#544437]/60">
                  {viewLens === 'rencana_po'
                    ? `Semua stok bahan aman untuk ${targetHariBuffer} hari ke depan.`
                    : viewLens === 'audit_bocor'
                      ? 'Tidak ada selisih opname atau surat jalan gantung pada periode ini.'
                      : 'Tidak ada bahan yang cocok dengan pencarian atau kategori.'}
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
