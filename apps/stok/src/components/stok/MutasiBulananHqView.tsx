'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  CalendarRange,
  FileDown,
  Loader2,
  Search,
  ChevronDown,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Repeat,
  Clock,
  ExternalLink,
  SearchCheck,
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
} from 'lucide-react'
import {
  formatLabelPeriodeOpname,
  type ModeFilterWaktuOpname,
  type RentangTanggalOpname,
} from '@/lib/stok/periodeOpname'
import { fetchMutasiBulananHqAction } from '@/app/actions/mutasiBulananHq'
import { exportMutasiBulananHqToPdf } from '@/lib/export/exportMutasiBulananHqPdf'
import { SuratJalanDistribusiChips } from '@/components/stok/SuratJalanDistribusiChips'
import type { MutasiBulananItemHq, StatusPolaBulananHq } from '@/lib/stok/mutasiBulananHq'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'

const TIME_MODE_LABELS: Array<{ key: ModeFilterWaktuOpname; label: string }> = [
  { key: 'bulan_ini', label: 'Bulan Ini' },
  { key: 'bulan_lalu', label: 'Bulan Lalu' },
  { key: 'custom', label: 'Custom' },
]

const POLA_FILTERS = [
  { key: 'ALL', label: 'Semua Bahan' },
  { key: 'PERMANEN', label: 'Bocor / Surplus Permanen' },
  { key: 'PANTUL_NOISE', label: 'Pantul (Noise)' },
  { key: 'BERSELISIH', label: 'Ada Selisih' },
] as const

const KATEGORI_FILTERS = ['ALL', 'FOOD & BEVERAGE', 'BUMBU', 'PACKAGING', 'OPERASIONAL'] as const

function fmtRpPlain(v: number): string {
  return `Rp ${Math.round(v).toLocaleString('id-ID')}`
}

function fmtRpSigned(v: number): string {
  const abs = Math.abs(Math.round(v)).toLocaleString('id-ID')
  if (v < 0) return `-Rp ${abs}`
  if (v > 0) return `+Rp ${abs}`
  return 'Rp 0'
}

function fmtQty(qty: number | null, it: MutasiBulananItemHq): string {
  if (qty === null || qty === undefined) return '-'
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

function fmtSignedQty(qty: number, it: MutasiBulananItemHq): string {
  if (Math.abs(qty) <= 0.01) return '0'
  return `${qty > 0 ? '+' : '-'}${fmtQty(Math.abs(qty), it)}`
}

function fmtTanggalSingkat(ymd: string): string {
  const d = String(ymd || '').slice(0, 10)
  const [y, m, day] = d.split('-').map(Number)
  if (!y || !m || !day) return d || '-'
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function fmtWaktuWib(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return (
    d.toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' WIB'
  )
}

function PolaBadge({ pola }: { pola: StatusPolaBulananHq }) {
  switch (pola) {
    case 'BOCOR_PERMANEN':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-black uppercase bg-red-50 text-suka-danger border border-red-200 whitespace-nowrap">
          <AlertCircle className="w-2.5 h-2.5" /> Bocor Permanen
        </span>
      )
    case 'SURPLUS_PERMANEN':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
          <CheckCircle2 className="w-2.5 h-2.5" /> Surplus Permanen
        </span>
      )
    case 'PANTUL_NOISE':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-black uppercase bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
          <Repeat className="w-2.5 h-2.5" /> Pantul (Noise)
        </span>
      )
    case 'PAS':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold uppercase bg-gray-100 text-gray-600 border border-gray-200 whitespace-nowrap">
          Pas
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold uppercase bg-slate-100 text-slate-500 border border-slate-200 whitespace-nowrap">
          <Clock className="w-2.5 h-2.5" /> Tanpa Penutup
        </span>
      )
  }
}

export interface MutasiBulananHqViewProps {
  timeMode: ModeFilterWaktuOpname
  dateRange: RentangTanggalOpname
  onTimeModeChange: (mode: ModeFilterWaktuOpname) => void
  onCustomRangeChange: (range: RentangTanggalOpname) => void
}

export function MutasiBulananHqView({
  timeMode,
  dateRange,
  onTimeModeChange,
  onCustomRangeChange,
}: MutasiBulananHqViewProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedKategori, setSelectedKategori] = useState<string>('ALL')
  const [selectedPola, setSelectedPola] = useState<(typeof POLA_FILTERS)[number]['key']>('ALL')
  const [sortBy, setSortBy] = useState<'selisih_rp_desc' | 'keluar_rp_desc' | 'nama_asc'>('selisih_rp_desc')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [exportingPdf, setExportingPdf] = useState(false)

  const periodeLabel = useMemo(() => formatLabelPeriodeOpname(timeMode, dateRange), [timeMode, dateRange])

  const { data: report, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['mutasi_bulanan_hq', dateRange.startDate, dateRange.endDate],
    queryFn: async () => {
      const res = await fetchMutasiBulananHqAction({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        periodeLabel,
      })
      if (res.error || !res.data) throw new Error(res.error || 'Gagal memuat data mutasi bulanan HQ')
      return res.data
    },
    staleTime: 60_000,
  })

  const filteredItems = useMemo(() => {
    if (!report) return []
    const q = searchTerm.trim().toLowerCase()
    return report.items
      .filter((it) => {
        if (q && !it.nama.toLowerCase().includes(q) && !it.kategori.toLowerCase().includes(q)) return false
        if (selectedKategori !== 'ALL' && it.kategori.toUpperCase() !== selectedKategori) return false
        if (selectedPola === 'PERMANEN') {
          return it.status_pola === 'BOCOR_PERMANEN' || it.status_pola === 'SURPLUS_PERMANEN'
        }
        if (selectedPola === 'PANTUL_NOISE') {
          return it.status_pola === 'PANTUL_NOISE'
        }
        if (selectedPola === 'BERSELISIH') {
          return it.stok_fisik_akhir_qty !== null && Math.abs(it.selisih_netto_qty) > 0.01
        }
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'selisih_rp_desc') {
          return Math.abs(b.selisih_netto_rp) - Math.abs(a.selisih_netto_rp) || a.nama.localeCompare(b.nama)
        }
        if (sortBy === 'keluar_rp_desc') {
          return b.total_keluar_rp - a.total_keluar_rp || a.nama.localeCompare(b.nama)
        }
        return a.nama.localeCompare(b.nama)
      })
  }, [report, searchTerm, selectedKategori, selectedPola, sortBy])

  const handleExportPdf = async () => {
    if (!report || exportingPdf) return
    setExportingPdf(true)
    try {
      await exportMutasiBulananHqToPdf(report)
      toast.success('PDF Mutasi Opname Bulanan HQ berhasil diunduh.')
    } catch (e: any) {
      toast.error(e?.message || 'Gagal mengekspor PDF Mutasi Bulanan HQ')
    } finally {
      setExportingPdf(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Bar Filter Periode & Export PDF */}
      <div className="bg-white rounded-2xl border border-suka-border/45 p-3.5 shadow-[0px_4px_12px_rgba(144,77,0,0.03)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider text-suka-brown">
              <CalendarRange className="w-3.5 h-3.5 text-suka-orange" />
              Periode:
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 bg-suka-surface-muted rounded-xl border border-suka-border/40">
              {TIME_MODE_LABELS.map(({ key, label }) => {
                const active = timeMode === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onTimeModeChange(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                      active ? 'bg-suka-brown text-white shadow-xs' : 'text-suka-text-muted/80 hover:text-suka-brown'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
            <span className="text-xs font-semibold text-suka-text-muted/70 hidden sm:inline">{periodeLabel}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="p-2 rounded-xl border border-suka-border/50 bg-suka-surface-muted/60 hover:bg-suka-surface-muted text-suka-brown transition-all cursor-pointer"
              title="Muat ulang data mutasi bulanan"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={!report || exportingPdf || isLoading || report.items.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-suka-brown hover:bg-[#581002] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-black uppercase tracking-wider transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              {exportingPdf ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyiapkan PDF...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Export PDF Mutasi Bulanan</span>
                </>
              )}
            </button>
          </div>
        </div>

        {timeMode === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-suka-border/25">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-suka-text-muted/65">Dari Tanggal</span>
              <input
                type="date"
                value={dateRange.startDate}
                max={dateRange.endDate}
                onChange={(e) => onCustomRangeChange({ startDate: e.target.value, endDate: dateRange.endDate })}
                className="px-3 py-1.5 rounded-xl border border-suka-border/50 bg-suka-surface-warm/50 text-xs font-bold text-suka-text focus:outline-none focus:ring-1 focus:ring-suka-orange"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-wider text-suka-text-muted/65">Sampai Tanggal</span>
              <input
                type="date"
                value={dateRange.endDate}
                min={dateRange.startDate}
                onChange={(e) => onCustomRangeChange({ startDate: dateRange.startDate, endDate: e.target.value })}
                className="px-3 py-1.5 rounded-xl border border-suka-border/50 bg-suka-surface-warm/50 text-xs font-bold text-suka-text focus:outline-none focus:ring-1 focus:ring-suka-orange"
              />
            </label>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-xs font-bold text-suka-danger">
          {(error as Error).message}
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white/80 rounded-2xl border border-suka-border/40">
          <Loader2 className="w-9 h-9 animate-spin text-suka-orange" />
          <p className="text-xs font-bold uppercase tracking-wider text-suka-brown/70 mt-3 animate-pulse">
            Menghitung mutasi 1 bulan penuh Gudang HQ...
          </p>
        </div>
      ) : report ? (
        <>
          {/* Banner Cut-off Jendela */}
          <div className="bg-suka-surface-tint/80 border border-suka-orange/40 rounded-2xl p-3.5 text-xs text-suka-text-muted flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="font-black text-suka-brown text-xs uppercase tracking-wider">
                Jendela Rekonsiliasi Gudang Pusat (HQ) — {report.cutoff.jumlah_sesi_final} Sesi Opname Final
              </p>
              <p className="text-xs">
                <strong>Saldo Awal:</strong>{' '}
                {report.cutoff.sumber_awal === 'opname_h1' && report.cutoff.opname_awal
                  ? `Opname ${fmtTanggalSingkat(report.cutoff.opname_awal.tanggal)} (${fmtWaktuWib(report.cutoff.opname_awal.waktu_tutup)})`
                  : `Saldo Sistem ${fmtWaktuWib(report.cutoff.start_iso)}`}
                <span className="mx-1.5 text-suka-orange">→</span>
                <strong>Fisik Akhir:</strong>{' '}
                {report.cutoff.opname_penutup
                  ? `Opname ${fmtTanggalSingkat(report.cutoff.opname_penutup.tanggal)} (${fmtWaktuWib(report.cutoff.opname_penutup.waktu_tutup)})`
                  : `Belum ada opname final (s/d ${fmtTanggalSingkat(report.cutoff.end_date)})`}
              </p>
            </div>
            <span className="text-xs font-bold bg-white/90 text-suka-brown border border-suka-orange/40 px-2.5 py-1 rounded-lg self-start md:self-center whitespace-nowrap">
              Valuasi: Harga Beli Master
            </span>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-suka-border/45 rounded-2xl p-3.5 shadow-2xs">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                <ArrowDownToLine className="w-3 h-3" /> Total Masuk HQ
              </span>
              <p className="text-base font-black text-emerald-700 mt-1">{fmtRpPlain(report.totals.total_masuk_rp)}</p>
              <p className="text-xs text-suka-text-muted/65 mt-0.5">
                Saldo Awal: {fmtRpPlain(report.totals.saldo_awal_rp)}
              </p>
            </div>

            <div className="bg-white border border-suka-border/45 rounded-2xl p-3.5 shadow-2xs">
              <span className="text-xs font-bold uppercase tracking-wider text-suka-brown flex items-center gap-1">
                <ArrowUpFromLine className="w-3 h-3" /> Total Keluar HQ (SJ)
              </span>
              <p className="text-base font-black text-suka-brown mt-1">{fmtRpPlain(report.totals.total_keluar_rp)}</p>
              <p className="text-xs text-suka-text-muted/65 mt-0.5">
                Waste Tercatat: {fmtRpPlain(report.totals.waste_rp)}
              </p>
            </div>

            <div className="bg-white border border-suka-border/45 rounded-2xl p-3.5 shadow-2xs">
              <span className="text-xs font-bold uppercase tracking-wider text-suka-text-muted/70">
                Selisih Netto 1 Bulan
              </span>
              <p
                className={`text-base font-black mt-1 ${
                  report.totals.selisih_netto_rp < 0
                    ? 'text-suka-danger'
                    : report.totals.selisih_netto_rp > 0
                      ? 'text-emerald-700'
                      : 'text-gray-700'
                }`}
              >
                {fmtRpSigned(report.totals.selisih_netto_rp)}
              </p>
              <p className="text-xs text-suka-text-muted/65 mt-0.5">
                Loss {fmtRpSigned(report.totals.total_loss_rp)} • Surplus {fmtRpSigned(report.totals.total_surplus_rp)}
              </p>
            </div>

            <div className="bg-white border border-suka-border/45 rounded-2xl p-3.5 shadow-2xs">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Pola Selisih Bulanan</span>
              <p className="text-base font-black text-suka-text mt-1">
                <span className="text-suka-danger">{report.totals.total_bocor_permanen} Bocor</span>
                <span className="text-xs font-bold text-suka-text-muted/50 mx-1">•</span>
                <span className="text-amber-700">{report.totals.total_pantul_noise} Pantul</span>
              </p>
              <p className="text-xs text-suka-text-muted/65 mt-0.5">
                {report.totals.total_surplus_permanen} Surplus • {report.totals.total_pas} Pas •{' '}
                {report.totals.total_belum_penutup} Tanpa Penutup
              </p>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="bg-white rounded-2xl border border-suka-border/45 p-3.5 space-y-3 shadow-2xs">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari nama bahan baku atau kategori..."
                  className="w-full px-3.5 py-2 pl-9 rounded-xl border border-suka-border/45 bg-suka-surface-warm/40 text-xs font-medium text-suka-text focus:outline-none focus:ring-1 focus:ring-suka-orange"
                />
                <Search className="w-4 h-4 text-suka-text-muted/50 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>

              <select
                value={selectedKategori}
                onChange={(e) => setSelectedKategori(e.target.value)}
                className="px-3 py-2 rounded-xl border border-suka-border/45 bg-white text-xs font-bold text-suka-text-muted focus:outline-none focus:ring-1 focus:ring-suka-orange"
              >
                {KATEGORI_FILTERS.map((k) => (
                  <option key={k} value={k}>
                    {k === 'ALL' ? 'Semua Kategori' : k}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3 py-2 rounded-xl border border-suka-border/45 bg-white text-xs font-bold text-suka-text-muted focus:outline-none focus:ring-1 focus:ring-suka-orange"
              >
                <option value="selisih_rp_desc">Urut: Selisih Rp Terbesar</option>
                <option value="keluar_rp_desc">Urut: Keluar Terbesar</option>
                <option value="nama_asc">Urut: Nama A–Z</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {POLA_FILTERS.map((p) => {
                const active = selectedPola === p.key
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setSelectedPola(p.key)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer ${
                      active
                        ? 'bg-suka-brown border-suka-brown text-white'
                        : 'bg-white border-suka-border/45 text-suka-text-muted/80 hover:bg-suka-surface-muted'
                    }`}
                  >
                    {p.label}
                  </button>
                )
              })}
              <span className="ml-auto text-xs font-bold text-suka-text-muted/60">
                Menampilkan {filteredItems.length} dari {report.items.length} bahan
              </span>
            </div>
          </div>

          {/* Tabel Interaktif Mutasi Bulanan */}
          <div className="bg-white rounded-2xl border border-suka-border/45 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="bg-suka-brown text-white text-xs font-black uppercase tracking-wider">
                    <th className="py-2.5 px-3 w-7"></th>
                    <th className="py-2.5 px-2">Bahan Baku</th>
                    <th className="py-2.5 px-2 text-right">Awal</th>
                    <th className="py-2.5 px-2 text-right">Masuk</th>
                    <th className="py-2.5 px-2 text-right">Keluar (SJ)</th>
                    <th className="py-2.5 px-2 text-right">Waste / Adj</th>
                    <th className="py-2.5 px-2 text-right">Teoritis</th>
                    <th className="py-2.5 px-2 text-right">Fisik Akhir</th>
                    <th className="py-2.5 px-2 text-right">Selisih Netto</th>
                    <th className="py-2.5 px-3 text-center">Pola 1 Bulan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-suka-border/25 text-xs">
                  {filteredItems.map((it) => {
                    const isExpanded = expandedId === it.bahan_baku_id
                    return (
                      <React.Fragment key={it.bahan_baku_id}>
                        <tr
                          onClick={() => setExpandedId(isExpanded ? null : it.bahan_baku_id)}
                          className={`cursor-pointer transition-colors ${
                            isExpanded ? 'bg-suka-surface-warm' : 'hover:bg-suka-surface-warm/60'
                          }`}
                        >
                          <td className="py-2.5 px-3 text-suka-brown/70">
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="font-bold text-suka-text text-xs">{it.nama}</div>
                            <div className="text-xs text-suka-text-muted/60 font-semibold uppercase">
                              {it.kategori} • {it.frekuensi_opname}× opname
                              {it.frekuensi_selisih > 0 && ` (${it.frekuensi_selisih}× selisih)`}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right font-medium text-suka-text-muted">
                            {fmtQty(it.saldo_awal_qty, it)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-semibold text-emerald-700">
                            {it.total_masuk_qty > 0 ? `+${fmtQty(it.total_masuk_qty, it)}` : '0'}
                          </td>
                          <td className="py-2.5 px-2 text-right font-semibold text-suka-brown">
                            {it.total_keluar_qty > 0 ? `-${fmtQty(it.total_keluar_qty, it)}` : '0'}
                          </td>
                          <td className="py-2.5 px-2 text-right text-xs text-suka-text-muted">
                            <div>{it.waste_qty > 0 ? `W: -${fmtQty(it.waste_qty, it)}` : 'W: 0'}</div>
                            {Math.abs(it.adjustment_lain_qty) > 0.01 && (
                              <div className="text-xs text-amber-700 font-semibold">
                                A: {fmtSignedQty(it.adjustment_lain_qty, it)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-suka-text">
                            {fmtQty(it.stok_teoritis_qty, it)}
                          </td>
                          <td className="py-2.5 px-2 text-right font-bold text-suka-text">
                            {fmtQty(it.stok_fisik_akhir_qty, it)}
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            {it.stok_fisik_akhir_qty === null ? (
                              <span className="text-xs text-gray-400 italic">-</span>
                            ) : (
                              <div>
                                <div
                                  className={`font-black text-xs ${
                                    it.selisih_netto_qty < -0.01
                                      ? 'text-suka-danger'
                                      : it.selisih_netto_qty > 0.01
                                        ? 'text-emerald-700'
                                        : 'text-gray-500'
                                  }`}
                                >
                                  {fmtSignedQty(it.selisih_netto_qty, it)}
                                </div>
                                <div className="text-xs font-semibold text-suka-text-muted/75">
                                  {fmtRpSigned(it.selisih_netto_rp)}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <PolaBadge pola={it.status_pola} />
                          </td>
                        </tr>

                        {/* Drill-Down Accordion */}
                        {isExpanded && (
                          <tr className="bg-[#fffaf4]">
                            <td colSpan={10} className="p-4 border-t border-suka-border/30">
                              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                {/* 1. Breakdown Arus Gudang HQ */}
                                <div className="bg-white rounded-xl border border-suka-border/40 p-3 space-y-2">
                                  <h5 className="text-xs font-black uppercase tracking-wider text-suka-brown">
                                    Rincian Arus Gudang HQ
                                  </h5>
                                  <div className="space-y-1 text-xs text-suka-text-muted">
                                    <div className="flex justify-between">
                                      <span>Masuk PO / Vendor</span>
                                      <strong className="text-emerald-700">{fmtQty(it.masuk_po_qty, it)}</strong>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Masuk Retur Outlet</span>
                                      <strong className="text-emerald-700">{fmtQty(it.masuk_retur_outlet_qty, it)}</strong>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Masuk Lain / Inbound</span>
                                      <strong>{fmtQty(it.masuk_lain_qty, it)}</strong>
                                    </div>
                                    <div className="border-t border-suka-border/25 my-1" />
                                    <div className="flex justify-between">
                                      <span>Keluar SJ ke Outlet</span>
                                      <strong className="text-suka-brown">{fmtQty(it.keluar_sj_qty, it)}</strong>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Keluar Retur Vendor</span>
                                      <strong>{fmtQty(it.keluar_retur_vendor_qty, it)}</strong>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Keluar Produksi HQ</span>
                                      <strong>{fmtQty(it.keluar_pakai_qty, it)}</strong>
                                    </div>
                                    <div className="border-t border-suka-border/25 my-1" />
                                    <div className="flex justify-between text-xs">
                                      <span>Akumulasi Absolut Sesi Tengah Bulan</span>
                                      <strong>{fmtQty(it.total_absolut_sesi_qty, it)}</strong>
                                    </div>
                                  </div>
                                </div>

                                {/* 2. Timeline Sesi Opname dalam Periode */}
                                <div className="bg-white rounded-xl border border-suka-border/40 p-3 space-y-2">
                                  <h5 className="text-xs font-black uppercase tracking-wider text-suka-brown">
                                    Timeline Sesi Opname ({it.timeline_sesi.length})
                                  </h5>
                                  {it.timeline_sesi.length === 0 ? (
                                    <p className="text-xs text-gray-400 italic">
                                      Bahan ini belum pernah dihitung pada sesi opname final di periode ini.
                                    </p>
                                  ) : (
                                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                                      {it.timeline_sesi.map((s) => (
                                        <Link
                                          key={s.opname_id}
                                          href={`/stok/opname/${s.opname_id}`}
                                          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-suka-surface-muted/60 hover:bg-suka-surface-muted border border-suka-border/30 text-xs transition-colors"
                                        >
                                          <span className="font-bold text-suka-text flex items-center gap-1">
                                            {fmtTanggalSingkat(s.tanggal)}
                                            <ExternalLink className="w-2.5 h-2.5 text-suka-orange" />
                                          </span>
                                          <span
                                            className={`font-black ${
                                              s.selisih < -0.01
                                                ? 'text-suka-danger'
                                                : s.selisih > 0.01
                                                  ? 'text-emerald-700'
                                                  : 'text-gray-500'
                                            }`}
                                          >
                                            {fmtSignedQty(s.selisih, it)}
                                          </span>
                                        </Link>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                {/* 3. Analisa Kemungkinan Penyebab HQ */}
                                <div className="bg-white rounded-xl border border-suka-border/40 p-3 space-y-2">
                                  <h5 className="text-xs font-black uppercase tracking-wider text-suka-brown flex items-center gap-1">
                                    <SearchCheck className="w-3.5 h-3.5 text-suka-orange" />
                                    Analisa Kemungkinan Penyebab (HQ)
                                  </h5>
                                  {it.status_pola === 'PANTUL_NOISE' && it.kemungkinan.length === 0 ? (
                                    <div className="rounded-lg p-2 bg-amber-50 border border-amber-200 text-xs text-amber-900">
                                      <strong>Pola Pantul (Noise):</strong> Bahan ini berselisih {it.frekuensi_selisih}× di
                                      tengah bulan tetapi saling meniadakan (netto 1 bulan{' '}
                                      <strong>{fmtSignedQty(it.selisih_netto_qty, it)}</strong>). Fokus perbaikan ada pada
                                      ketelitian hitung & input kru, bukan kehilangan fisik.
                                    </div>
                                  ) : it.kemungkinan.length > 0 ? (
                                    <div className="space-y-1.5">
                                      {it.kemungkinan.slice(0, 3).map((k, kIdx) => (
                                        <div
                                          key={`${k.kategori}-${kIdx}`}
                                          className={`rounded-lg px-2.5 py-1.5 border text-xs ${
                                            k.tingkat === 'tinggi'
                                              ? 'bg-red-50/75 border-red-200 text-suka-brown'
                                              : k.tingkat === 'sedang'
                                                ? 'bg-amber-50 border-amber-200 text-amber-900'
                                                : 'bg-slate-50 border-slate-200 text-slate-700'
                                          }`}
                                        >
                                          <div className="font-extrabold flex items-center gap-1.5">
                                            <span
                                              className={`px-1 py-0.5 rounded text-xs font-black uppercase text-white ${
                                                k.tingkat === 'tinggi'
                                                  ? 'bg-suka-danger'
                                                  : k.tingkat === 'sedang'
                                                    ? 'bg-amber-600'
                                                    : 'bg-slate-500'
                                              }`}
                                            >
                                              {k.tingkat}
                                            </span>
                                            <span>{k.judul}</span>
                                          </div>
                                          <p className="mt-0.5 text-xs opacity-90">{k.ringkas}</p>
                                          <SuratJalanDistribusiChips list={k.surat_jalan_terkait} />
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-gray-400 italic">
                                      Tidak ada selisih netto yang memerlukan investigasi.
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    )
                  })}

                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-xs font-bold text-suka-text-muted/60">
                        Tidak ada bahan yang cocok dengan filter aktif.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
