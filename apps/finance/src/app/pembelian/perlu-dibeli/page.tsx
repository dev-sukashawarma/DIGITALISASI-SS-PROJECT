'use client'

import { useEffect, useMemo, useState, Fragment } from 'react'
import { useRouter } from 'next/navigation'
import { usePurchaseSuggestion } from '@/hooks/usePurchaseSuggestion'
import { formatStok, rupiah, rupiahCompact } from '@/lib/format'
import {
  apakahButuhPo,
  DEFAULT_BUFFER_PER_KATEGORI,
  type ModeBufferPo,
  type PeriodePerluDibeli,
  type StatusRekomendasiPo,
} from '@/lib/purchase/suggestion'
import { PageHeader, StatCard } from '@/components/ui'
import {
  ShoppingCart,
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  PauseCircle,
  Sparkles,
  Package,
  ArrowRight,
  HelpCircle,
  SlidersHorizontal,
  RefreshCw,
  CalendarRange,
} from 'lucide-react'
import CountUp from 'react-countup'
import { Spinner } from '@suka/design-system'

const STATUS_META: Record<
  StatusRekomendasiPo,
  { label: string; bg: string; text: string; border: string }
> = {
  KRITIS_PO: {
    label: 'Segera PO',
    bg: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200',
  },
  RENCANA_PO: {
    label: 'Rencana PO',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
  },
  AMAN: {
    label: 'Stok Aman',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
  },
  TIDAK_BERGERAK: {
    label: 'Belum Keluar',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
  },
}

const CATEGORY_ORDER = ['FOOD & BEVERAGE', 'BUMBU', 'PACKAGING', 'OPERASIONAL']

export default function PerluDibeliPage() {
  const router = useRouter()
  const [preset, setPreset] = useState<PeriodePerluDibeli>('bulan_ini')
  const [modeBuffer, setModeBuffer] = useState<ModeBufferPo>('seragam')
  const [targetHariGlobal, setTargetHariGlobal] = useState<number>(7)
  const [bufferPerKategori, setBufferPerKategori] = useState<Record<string, number>>(() => ({
    ...DEFAULT_BUFFER_PER_KATEGORI,
  }))
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'butuh_po' | 'kritis' | 'rencana' | 'all'>('butuh_po')
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [showRumus, setShowRumus] = useState(false)

  const { rows, rekap, meta, loading, isFetching, error, refetch } = usePurchaseSuggestion({
    preset,
    modeBuffer,
    targetHariGlobal,
    bufferPerKategori,
  })

  // Reset centang setiap kali periode atau pengaturan buffer berubah agar tidak mengirim rekomendasi basi
  useEffect(() => {
    setChecked({})
  }, [preset, modeBuffer, targetHariGlobal, bufferPerKategori])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (q && !r.nama.toLowerCase().includes(q) && !r.kategori.toLowerCase().includes(q)) return false
      if (statusFilter === 'butuh_po') return apakahButuhPo(r)
      if (statusFilter === 'kritis') return r.status_stok === 'KRITIS_PO'
      if (statusFilter === 'rencana') return r.status_stok === 'RENCANA_PO'
      return true
    })
  }, [rows, search, statusFilter])

  // Hanya kirim item yang terlihat & benar-benar memiliki qty_saran > 0
  const selectedRows = useMemo(
    () => filteredRows.filter((r) => checked[r.bahan_baku_id] && r.qty_saran > 0.01),
    [filteredRows, checked],
  )
  const selectedCount = selectedRows.length
  const selectedEstRp = useMemo(
    () => selectedRows.reduce((acc, r) => acc + r.estimasi_po_rp, 0),
    [selectedRows],
  )

  const toggle = (id: string, bisaDipilih: boolean) => {
    if (!bisaDipilih) return
    setChecked((c) => ({ ...c, [id]: !c[id] }))
  }

  const selectAllKritis = () => {
    const next: Record<string, boolean> = {}
    for (const r of filteredRows) {
      if (r.status_stok === 'KRITIS_PO' && r.qty_saran > 0.01) {
        next[r.bahan_baku_id] = true
      }
    }
    setChecked(next)
  }

  const buatDraft = () => {
    if (selectedRows.length === 0) return
    sessionStorage.setItem(
      'po_draft_items',
      JSON.stringify(
        selectedRows.map((r) => ({
          bahan_baku_id: r.bahan_baku_id,
          nama: r.nama,
          satuan: r.satuan,
          qty: r.qty_saran,
          harga_pesan: r.harga_beli_master,
        })),
      ),
    )
    router.push('/pembelian/new?from=suggestion')
  }

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center text-suka-gray-400 font-medium">
        <Spinner className="w-8 h-8 text-suka-orange" />
        <span className="mt-3 text-xs font-bold text-suka-brown">
          Menghitung kebutuhan pembelian Gudang Pusat (HQ)…
        </span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold space-y-2">
        <p>Gagal memuat usulan bahan baku Perlu Dibeli: {(error as Error).message}</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold cursor-pointer"
        >
          Coba Muat Ulang
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4 animate-fade-in pb-12">
      {/* Header */}
      <PageHeader
        title="Usulan Bahan Baku (Perlu Dibeli)"
        description={`Sinkron dengan Siklus Gudang Pusat (HQ) · Periode ${meta?.periode_label ?? 'Bulan Ini'} · Otomatis dikurangi PO berjalan.`}
      >
        <div className="flex flex-wrap items-center gap-2 mt-3 sm:mt-0">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-suka-brown/15 text-xs font-bold text-suka-brown hover:bg-suka-cream/60 cursor-pointer disabled:opacity-50"
            title="Segarkan data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Segarkan</span>
          </button>

          <button
            type="button"
            onClick={buatDraft}
            disabled={selectedCount === 0}
            className="flex items-center justify-center gap-2 bg-gradient-to-r from-suka-brown to-suka-ink text-white font-extrabold px-5 py-2.5 rounded-xl hover:opacity-95 active:scale-[.98] transition-all text-xs sm:text-sm shadow-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4 text-suka-orange" />
            <span>Buat PO ({selectedCount})</span>
            {selectedCount > 0 && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </PageHeader>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Segera PO (< 3 hr)"
          value={<CountUp end={rekap.kritis_count} duration={0.7} />}
          hint={rekap.estimasi_kritis_rp > 0 ? `Est. ${rupiahCompact(rekap.estimasi_kritis_rp)}` : 'Stok HQ aman'}
          icon={<AlertTriangle className="w-5 h-5" />}
          tone="red"
        />
        <StatCard
          label="Rencana PO"
          value={<CountUp end={rekap.rencana_count} duration={0.7} />}
          hint={modeBuffer === 'per_kategori' ? 'Target per kategori' : `Target buffer ${targetHariGlobal} hari`}
          icon={<Clock className="w-5 h-5" />}
          tone="orange"
        />
        <StatCard
          label="Estimasi Total Beli"
          value={rupiahCompact(rekap.estimasi_butuh_po_rp)}
          hint={`${rekap.butuh_po_count} bahan butuh PO`}
          icon={<Package className="w-5 h-5" />}
          tone="blue"
        />
        <StatCard
          label="Dipilih ke PO"
          value={<CountUp end={selectedCount} duration={0.5} />}
          hint={selectedEstRp > 0 ? `Est. ${rupiahCompact(selectedEstRp)}` : 'Centang bahan di tabel'}
          icon={<CheckCircle2 className="w-5 h-5" />}
          tone="green"
        />
      </div>

      {/* Filter, Periode & Pengaturan Buffer */}
      <div className="bg-white rounded-2xl border border-suka-brown/10 shadow-2xs p-3.5 space-y-3">
        {/* Baris 1: Periode & Target Buffer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-suka-brown/10">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 text-[11px] font-bold text-suka-brown">
              <CalendarRange className="w-3.5 h-3.5 text-suka-orange" />
              <span>Basis Keluar HQ:</span>
            </div>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-suka-cream/60 rounded-lg border border-suka-brown/10">
              {(
                [
                  { k: 'bulan_ini', l: 'Bulan Ini' },
                  { k: '7_hari', l: '7 Hari' },
                  { k: '30_hari', l: '30 Hari' },
                ] as const
              ).map(({ k, l }) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPreset(k)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    preset === k
                      ? 'bg-suka-brown text-white shadow-2xs'
                      : 'text-suka-brown/70 hover:text-suka-brown'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-suka-brown">
              <SlidersHorizontal className="w-3.5 h-3.5 text-suka-orange" />
              <span>Buffer PO:</span>
            </span>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-suka-cream/60 rounded-lg border border-suka-brown/10">
              <button
                type="button"
                onClick={() => setModeBuffer('seragam')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  modeBuffer === 'seragam' ? 'bg-suka-brown text-white' : 'text-suka-brown/70 hover:text-suka-brown'
                }`}
              >
                Seragam
              </button>
              <button
                type="button"
                onClick={() => setModeBuffer('per_kategori')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  modeBuffer === 'per_kategori' ? 'bg-suka-brown text-white' : 'text-suka-brown/70 hover:text-suka-brown'
                }`}
              >
                Per Kategori
              </button>
            </div>

            {modeBuffer === 'seragam' ? (
              <div className="inline-flex items-center gap-1">
                {[3, 5, 7, 14].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setTargetHariGlobal(h)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                      targetHariGlobal === h
                        ? 'bg-suka-orange text-white border-suka-orange'
                        : 'bg-white text-suka-brown border-suka-brown/15 hover:border-suka-orange/50'
                    }`}
                  >
                    {h} hr
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORY_ORDER.map((kat) => (
                  <label
                    key={kat}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-suka-cream/60 border border-suka-brown/10 text-[10px] font-bold text-suka-brown"
                  >
                    <span>{kat === 'FOOD & BEVERAGE' ? 'F&B' : kat.charAt(0) + kat.slice(1).toLowerCase()}</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={bufferPerKategori[kat] ?? 7}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(60, Number(e.target.value) || 1))
                        setBufferPerKategori((prev) => ({ ...prev, [kat]: val }))
                      }}
                      className="w-9 px-1 py-0.5 rounded border border-suka-brown/15 bg-white text-center text-[10px] font-extrabold text-suka-ink"
                    />
                    <span className="opacity-70">hr</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Baris 2: Pencarian, Tab Status, Quick Action, & Cara Hitung */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-suka-gray-400" />
            <input
              type="text"
              placeholder="Cari bahan atau kategori..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs font-medium text-suka-ink bg-suka-cream/30 border border-suka-brown/15 rounded-xl focus:outline-none focus:border-suka-orange bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { k: 'butuh_po', l: `Butuh PO (${rekap.butuh_po_count})` },
                { k: 'kritis', l: `Segera PO (${rekap.kritis_count})` },
                { k: 'rencana', l: `Rencana PO (${rekap.rencana_count})` },
                { k: 'all', l: `Semua (${rekap.total_bahan})` },
              ] as const
            ).map(({ k, l }) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors border cursor-pointer ${
                  statusFilter === k
                    ? k === 'kritis'
                      ? 'bg-red-600 text-white border-red-600'
                      : 'bg-suka-brown text-white border-suka-brown'
                    : 'bg-white text-suka-brown/80 border-suka-brown/15 hover:bg-suka-cream/60'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {rekap.kritis_count > 0 && (
              <button
                type="button"
                onClick={selectAllKritis}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>Pilih Semua Segera PO</span>
              </button>
            )}
            {selectedCount > 0 && (
              <button
                type="button"
                onClick={() => setChecked({})}
                className="px-2 py-1.5 text-[11px] font-semibold text-suka-gray-500 hover:text-suka-brown cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowRumus((v) => !v)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                showRumus
                  ? 'bg-suka-brown text-white border-suka-brown'
                  : 'bg-suka-cream/60 text-suka-brown border-suka-brown/15 hover:border-suka-orange/60'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{showRumus ? 'Tutup Rumus' : 'Cara Hitung'}</span>
            </button>
          </div>
        </div>

        {/* Panel Keterangan Cara Hitung */}
        {showRumus && (
          <div className="rounded-xl bg-suka-cream/50 border border-suka-brown/10 p-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-suka-gray-600">
            <div className="space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                Rumus Stok, Threshold &amp; Saran PO (Gudang HQ)
              </div>
              <ul className="space-y-0.5 leading-relaxed">
                <li>
                  • <strong className="text-suka-ink">Stok Sekarang (HQ)</strong> = Fisik opname terakhir + mutasi pasca opname{' '}
                  <span className="opacity-80">(tidak memasukkan barang In-Transit)</span>, dibandingkan terhadap{' '}
                  <strong className="text-suka-ink">Threshold Min.</strong> yang sudah disetting.
                </li>
                <li>
                  • <strong className="text-suka-ink">Rata keluar / hari</strong> = Total keluar Gudang HQ ÷{' '}
                  <strong>{meta?.jumlah_hari ?? 1} hari berjalan</strong> ({meta?.start_date} s/d {meta?.end_date}).
                </li>
                <li>
                  • <strong className="text-suka-ink">Saran PO Baru</strong> = max(Rata keluar × Target Buffer, Threshold Min.) − Stok Sekarang HQ − PO Berjalan.
                </li>
              </ul>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                Arti Status Badge
              </div>
              <ul className="space-y-0.5 leading-relaxed">
                <li>
                  • <strong className="text-red-700">Segera PO</strong>: <strong>Stok Sekarang &lt; Threshold Min.</strong>{' '}
                  atau ketahanan <strong>&lt; 3 hari</strong>.
                </li>
                <li>
                  • <strong className="text-amber-800">Rencana PO</strong>: ketahanan <strong>≤ target buffer</strong> atau masih ada saran PO &gt; 0.
                </li>
                <li>
                  • <strong className="text-emerald-700">Stok Aman</strong>: stok di atas threshold, ketahanan <strong>&gt; target buffer</strong>, dan saran PO = 0.
                </li>
                <li>
                  • <strong className="text-slate-600">Belum Keluar</strong>: belum ada pengiriman keluar HQ di periode ini &amp; stok masih di atas threshold.
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-2xl border border-suka-brown/10 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="bg-suka-brown text-white text-[11px] font-extrabold">
                <th className="py-2.5 pl-4 pr-2 text-center w-10">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua bahan saran PO"
                    checked={
                      filteredRows.some((r) => r.qty_saran > 0.01) &&
                      filteredRows
                        .filter((r) => r.qty_saran > 0.01)
                        .every((r) => checked[r.bahan_baku_id])
                    }
                    onChange={(e) => {
                      const next: Record<string, boolean> = {}
                      if (e.target.checked) {
                        for (const r of filteredRows) {
                          if (r.qty_saran > 0.01) next[r.bahan_baku_id] = true
                        }
                      }
                      setChecked(next)
                    }}
                    className="rounded cursor-pointer accent-suka-orange"
                  />
                </th>
                <th className="py-2.5 px-3">Nama Bahan</th>
                <th className="py-2.5 px-3 text-right">Stok Sekarang (HQ)</th>
                <th className="py-2.5 px-3 text-right">Threshold Min.</th>
                <th className="py-2.5 px-3 text-right">Rata Keluar / Hr</th>
                <th className="py-2.5 px-3 text-center">Habis Dalam</th>
                <th className="py-2.5 px-3 text-right">PO Berjalan</th>
                <th className="py-2.5 px-3 text-right">Saran Beli (PO)</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-suka-brown/10 text-xs">
              {(() => {
                if (filteredRows.length === 0) {
                  return (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-suka-gray-500 space-y-1.5">
                        <Package className="w-8 h-8 mx-auto text-suka-gray-300" />
                        <p className="font-bold text-suka-brown text-sm">
                          {statusFilter === 'butuh_po'
                            ? 'Semua stok Gudang HQ aman sesuai target buffer & threshold'
                            : 'Tidak ada bahan yang cocok dengan filter'}
                        </p>
                        <p className="text-[11px] text-suka-gray-400">
                          Ubah filter status ke &ldquo;Semua&rdquo; atau sesuaikan target hari buffer di atas.
                        </p>
                      </td>
                    </tr>
                  )
                }

                const grouped = filteredRows.reduce((acc, r) => {
                  const k = (r.kategori || 'LAINNYA').toUpperCase()
                  if (!acc[k]) acc[k] = []
                  acc[k].push(r)
                  return acc
                }, {} as Record<string, typeof filteredRows>)

                const sortedGroups = Object.entries(grouped).sort(([catA], [catB]) => {
                  const iA = CATEGORY_ORDER.indexOf(catA)
                  const iB = CATEGORY_ORDER.indexOf(catB)
                  if (iA !== -1 && iB !== -1) return iA - iB
                  if (iA !== -1) return -1
                  if (iB !== -1) return 1
                  return catA.localeCompare(catB)
                })

                return sortedGroups.map(([kategori, items]) => (
                  <Fragment key={kategori}>
                    <tr className="bg-suka-cream/60 text-suka-brown font-extrabold text-[10px] uppercase tracking-wider border-y border-suka-brown/10">
                      <td colSpan={9} className="py-2 px-4">
                        {kategori} ({items.length} bahan)
                      </td>
                    </tr>

                    {items.map((r) => {
                      const bisaDipilih = r.qty_saran > 0.01
                      const isSelected = bisaDipilih && Boolean(checked[r.bahan_baku_id])
                      const badge = STATUS_META[r.status_stok]
                      const rowTooltip =
                        r.ketahanan_hari !== null
                          ? `Stok ${formatStok(r.stok_hq_besar, r.satuan)} (Threshold ${formatStok(r.threshold_min_besar, r.satuan)}) · Tahan ${r.ketahanan_hari.toFixed(1)} hr · Target ${r.target_hari} hr · Kebutuhan ${formatStok(r.kebutuhan_target_besar, r.satuan)} − Stok − PO berjalan ${formatStok(r.po_berjalan_besar, r.satuan)}`
                          : `Stok ${formatStok(r.stok_hq_besar, r.satuan)} · Threshold ${formatStok(r.threshold_min_besar, r.satuan)}`

                      return (
                        <tr
                          key={r.bahan_baku_id}
                          onClick={() => toggle(r.bahan_baku_id, bisaDipilih)}
                          title={rowTooltip}
                          className={`transition-colors ${
                            bisaDipilih ? 'cursor-pointer' : 'cursor-default'
                          } ${isSelected ? 'bg-orange-50/70' : 'hover:bg-suka-cream/30'}`}
                        >
                          <td className="py-2.5 pl-4 pr-2 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              disabled={!bisaDipilih}
                              checked={isSelected}
                              onChange={() => toggle(r.bahan_baku_id, bisaDipilih)}
                              className="rounded cursor-pointer disabled:opacity-30 accent-suka-orange"
                            />
                          </td>

                          <td className="py-2.5 px-3">
                            <div className="font-bold text-suka-ink">{r.nama}</div>
                            <div className="text-[10px] text-suka-gray-500">
                              Target {r.target_hari} hr
                              {r.harga_beli_master > 0 ? ` · Master ${rupiah(r.harga_beli_master)}/${r.satuan}` : ''}
                            </div>
                          </td>

                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            <div className={`font-extrabold ${r.di_bawah_threshold ? 'text-red-700' : 'text-suka-ink'}`}>
                              {formatStok(r.stok_hq_besar, r.satuan)}
                            </div>
                            {r.di_bawah_threshold && (
                              <div className="text-[10px] font-bold text-red-600">Di bawah threshold</div>
                            )}
                            {r.in_transit_besar > 0.01 && (
                              <div className="text-[10px] text-suka-gray-500">
                                In-Transit {formatStok(r.in_transit_besar, r.satuan)}
                              </div>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {r.threshold_min_besar > 0 ? (
                              <div>
                                <div className="font-semibold text-suka-brown">
                                  {formatStok(r.threshold_min_besar, r.satuan)}
                                </div>
                                <div className="text-[10px] text-suka-gray-400">
                                  {r.is_threshold_hq_override ? 'Setting HQ' : 'Default'}
                                </div>
                              </div>
                            ) : (
                              <span className="text-suka-gray-400">—</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right font-semibold text-suka-gray-600 tabular-nums whitespace-nowrap">
                            {r.rata_keluar_harian_besar > 0.001
                              ? `${formatStok(r.rata_keluar_harian_besar, r.satuan)} / hr`
                              : '—'}
                          </td>

                          <td className="py-2.5 px-3 text-center tabular-nums whitespace-nowrap">
                            {r.ketahanan_hari !== null ? (
                              <span
                                className={`font-extrabold ${
                                  r.ketahanan_hari < 3
                                    ? 'text-red-700'
                                    : r.ketahanan_hari <= r.target_hari
                                      ? 'text-amber-800'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {r.ketahanan_hari.toFixed(1)} hari
                              </span>
                            ) : (
                              <span className="text-suka-gray-400">—</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-blue-700">
                              {r.po_berjalan_besar > 0.01 ? formatStok(r.po_berjalan_besar, r.satuan) : '—'}
                            </div>
                            {r.po_menunggu_approval_besar > 0.01 && (
                              <div className="text-[10px] text-amber-700 font-medium">
                                +{formatStok(r.po_menunggu_approval_besar, r.satuan)} tunggu approval
                              </div>
                            )}
                            {r.permintaan_pending_besar > 0.01 && (
                              <div className="text-[10px] text-suka-gray-500">
                                PR cabang: {formatStok(r.permintaan_pending_besar, r.satuan)}
                              </div>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {r.qty_saran > 0.01 ? (
                              <div>
                                <div className="font-extrabold text-suka-brown">
                                  +{formatStok(r.qty_saran, r.satuan)}
                                </div>
                                {r.estimasi_po_rp > 0 && (
                                  <div className="text-[10px] text-suka-gray-500">
                                    Est. {rupiah(r.estimasi_po_rp)}
                                  </div>
                                )}
                              </div>
                            ) : r.status_stok === 'RENCANA_PO' && r.po_berjalan_besar > 0.01 ? (
                              <span className="text-[11px] font-semibold text-blue-700">Cukup oleh PO berjalan</span>
                            ) : (
                              <span className="text-suka-gray-400">—</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${badge.bg} ${badge.text} ${badge.border}`}
                            >
                              {r.status_stok === 'KRITIS_PO' && <AlertTriangle className="w-3 h-3" />}
                              {r.status_stok === 'RENCANA_PO' && <Clock className="w-3 h-3" />}
                              {r.status_stok === 'AMAN' && <CheckCircle2 className="w-3 h-3" />}
                              {r.status_stok === 'TIDAK_BERGERAK' && <PauseCircle className="w-3 h-3" />}
                              <span>{badge.label}</span>
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </Fragment>
                ))
              })()}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
