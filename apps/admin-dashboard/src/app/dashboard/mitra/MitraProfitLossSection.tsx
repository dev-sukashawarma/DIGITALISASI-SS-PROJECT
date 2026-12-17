'use client'

import React, { useState, useEffect, useId } from 'react'
import { 
  Store, 
  Utensils, 
  ShoppingBag, 
  ChevronRight, 
  X, 
  TrendingDown, 
  TrendingUp, 
  Layers, 
  Receipt,
  RefreshCw,
  PauseCircle,
  AlertCircle,
  CheckCircle2,
  Clock
} from 'lucide-react'
import { PeriodFilter } from '@/components/PeriodFilter'
import type { ComprehensiveMitraPnl, OpexCategoryDetail } from '@/app/actions/mitraPnl'
import { RincianAdminFee, formatPlatformLabel } from './RincianAdminFee'
import { InfoIstilah } from './InfoIstilah'
import { ISTILAH, type IdIstilah } from '@/lib/mitra/panduanMitra'
import { kalimatAlurUang } from '@/lib/mitra/alurUang'

const formatRp = (num: number) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(num || 0)
}

const formatDate = (dateStr?: string) => {
  if (!dateStr) return ''
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date(dateStr))
  } catch {
    return dateStr
  }
}

export const formatCategoryTitle = (rawName?: string): string => {
  if (!rawName) return 'Biaya Operasional'
  const trimmed = rawName.trim()
  const lower = trimmed.toLowerCase()

  if (lower === 'bb' || lower === 'bahan_baku' || lower === 'bahan baku') {
    return 'Bahan Habis Pakai & Operasional Harian'
  }
  if (lower === 'outlet' || lower === 'pengeluaran_outlet' || lower === 'operasional_outlet') {
    return 'Operasional & Perlengkapan Outlet'
  }
  if (lower === 'overtime') {
    return 'Gaji, Lembur & Upah Crew'
  }

  return trimmed
    .replace(/[_-]+/g, ' ')
    .split(/\s+/)
    .map(word => {
      const wLower = word.toLowerCase()
      if (['dan', 'di', 'ke', 'per', 'atau'].includes(wLower)) return wLower
      if (['pos', 'qris', 'pks', 'nik', 'ktp', 'bep', 'hpp', 'pln', 'pdam', 'opex'].includes(wLower)) return wLower.toUpperCase()
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    })
    .join(' ')
}

/** Kartu <div> yang bisa diklik: beri peran tombol + Enter/Spasi supaya bisa dipakai keyboard. */
function kartuBisaDibuka(buka: () => void, label: string) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': label,
    onClick: buka,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget) return
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buka() }
    },
  }
}

/** Judul kartu: nomor urut alur uang + nama istilah ramah + tombol "?". */
function JudulKartu({ no, id, label, gelap = false }: { no: number; id: IdIstilah; label?: string; gelap?: boolean }) {
  return (
    <span className={`flex items-center gap-1.5 min-w-0 text-xs font-semibold uppercase tracking-wider ${gelap ? 'text-white/80' : 'text-[#8C7566]'}`}>
      <span aria-hidden>{no}.</span>
      <span className="leading-snug">{label ?? ISTILAH[id].nama}</span>
      <InfoIstilah id={id} gelap={gelap} />
    </span>
  )
}

export function MitraProfitLossSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Memuat laporan laba rugi">
      {/* 1. Waterfall Summary 4 Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4 mb-6">
        {/* Card 1: Omzet Kotor */}
        <div className="bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl flex flex-col justify-between h-[130px]">
          <div className="flex items-center justify-between mb-3">
            <div className="h-3.5 w-24 bg-amber-200/70 rounded-md" />
            <div className="w-8 h-8 rounded-xl bg-blue-100/70" />
          </div>
          <div className="space-y-2">
            <div className="h-7 w-36 bg-amber-300/50 rounded-lg" />
            <div className="h-3 w-28 bg-amber-200/50 rounded-md" />
          </div>
        </div>

        {/* Card 2 & 3: HPP, Admin Fee */}
        {[1, 2].map((i) => (
          <div key={i} className="bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl flex flex-col justify-between h-[130px]">
            <div className="flex items-center justify-between mb-3">
              <div className="h-3.5 w-28 bg-amber-200/70 rounded-md" />
              <div className="w-8 h-8 rounded-xl bg-orange-100/70" />
            </div>
            <div className="space-y-2">
              <div className="h-7 w-36 bg-orange-200/60 rounded-lg" />
              <div className="h-3 w-32 bg-amber-200/50 rounded-md" />
            </div>
          </div>
        ))}

        {/* Card 3: OPEX & Waste */}
        <div className="bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl flex flex-col justify-between h-[130px]">
          <div className="flex items-center justify-between mb-3">
            <div className="h-3.5 w-32 bg-amber-200/70 rounded-md" />
            <div className="h-4 w-12 bg-red-100/70 rounded-full" />
          </div>
          <div className="space-y-2">
            <div className="h-7 w-36 bg-red-200/60 rounded-lg" />
            <div className="h-3 w-36 bg-amber-200/50 rounded-md" />
          </div>
        </div>

        {/* Card 5: Bagi Hasil Mitra */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-[#38261C] to-[#251A14] flex flex-col justify-between h-[130px] relative overflow-hidden sm:col-span-2 2xl:col-span-1">
          <div className="flex items-center justify-between mb-3">
            <div className="h-3.5 w-36 bg-white/20 rounded-md" />
            <div className="h-4 w-14 bg-white/10 rounded-full" />
          </div>
          <div className="space-y-2">
            <div className="h-7 w-40 bg-amber-400/50 rounded-lg" />
            <div className="flex justify-between items-center">
              <div className="h-3 w-24 bg-white/20 rounded-md" />
              <div className="h-3 w-20 bg-emerald-400/40 rounded-md" />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Channel Breakdown Skeleton */}
      <div className="border-t border-amber-100/80 pt-6 mt-4">
        <div className="flex items-center justify-between mb-4">
          <div className="h-4 w-52 bg-amber-200/60 rounded-md" />
          <div className="h-4 w-24 bg-amber-100/80 rounded-full" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl flex flex-col justify-between h-[135px]">
              <div className="flex items-center gap-3.5 mb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-200/50 shrink-0" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-28 bg-amber-300/50 rounded-md" />
                  <div className="h-3 w-36 bg-amber-200/50 rounded-md" />
                </div>
              </div>
              <div className="pt-3 border-t border-amber-200/40 flex justify-between items-end">
                <div className="space-y-1">
                  <div className="h-2.5 w-16 bg-amber-200/50 rounded-sm" />
                  <div className="h-5 w-24 bg-amber-300/50 rounded-md" />
                </div>
                <div className="w-4 h-4 bg-amber-200/50 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. OPEX Categories Skeleton */}
      <div className="border-t border-amber-100/80 pt-6 mt-6">
        <div className="mb-4 space-y-2">
          <div className="h-4 w-48 bg-amber-200/60 rounded-md" />
          <div className="h-3 w-64 bg-amber-100/80 rounded-md" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-[#FAF7F2] p-3.5 rounded-2xl border border-amber-200/50 flex items-center justify-between h-[58px]">
              <div className="space-y-1.5 flex-1 pr-2">
                <div className="h-3.5 w-32 bg-amber-300/50 rounded-md" />
                <div className="h-2.5 w-16 bg-amber-200/40 rounded-sm" />
              </div>
              <div className="h-4 w-20 bg-amber-300/40 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

interface MitraProfitLossSectionProps {
  pnlData: ComprehensiveMitraPnl
  currentFilter: any
  onFilterChange: (newFilter: any) => void
  isLoading?: boolean
  outlets?: { id: string; name: string }[]
  className?: string
  /**
   * Teks penanda untuk angka yang berasal dari closing penuh. HANYA diisi oleh
   * tampilan internal owner/admin (Dashboard Kemitraan); dashboard yang dilihat
   * mitra tidak boleh mengisinya. Teksnya sengaja dikirim dari pemanggil supaya
   * tidak ikut terbawa ke bundel halaman mitra.
   */
  labelClosingInternal?: string
  /** Catatan "Rugi ditangguhkan" hanya untuk sisi owner/admin — JANGAN di dashboard mitra. */
  tampilkanRugiDitangguhkan?: boolean
  /**
   * Tampilkan pemilih outlet di dalam filter. Dashboard mitra tidak memakainya
   * (pemilih outletnya ada di kepala halaman); Dashboard Kemitraan memerlukannya.
   */
  tampilkanFilterOutlet?: boolean
}

export function MitraProfitLossSection({
  pnlData,
  currentFilter,
  onFilterChange,
  isLoading = false,
  outlets = [],
  className = 'mt-6',
  labelClosingInternal,
  tampilkanRugiDitangguhkan = false,
  tampilkanFilterOutlet = false,
}: MitraProfitLossSectionProps) {
  const [activeDrilldown, setActiveDrilldown] = useState<'pos' | 'foodapps' | 'tiktok' | 'opex' | 'netprofit' | 'potongan' | null>(null)
  const [selectedOpexCategory, setSelectedOpexCategory] = useState<OpexCategoryDetail | null>(null)
  const idRingkasnya = useId()

  useEffect(() => {
    if (!activeDrilldown) return

    const prevOverflow = document.body.style.overflow
    const prevPaddingRight = document.body.style.paddingRight
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth

    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveDrilldown(null)
        setSelectedOpexCategory(null)
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = prevOverflow
      document.body.style.paddingRight = prevPaddingRight
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeDrilldown])

  const { summary, channels, opex, profitSharingPct, outletName } = pnlData
  const isConsolidated = outletName.toLowerCase().includes('semua')

  // Bulan closing penuh tidak pernah dipotong, jadi rentang yang disajikan bisa lebih
  // lebar dari yang dipilih. Yang ditulis di sini selalu rentang yang benar-benar tampil.
  const rentangTampil = pnlData.periodeDisajikan ?? currentFilter
  let filterText = 'Semua Waktu'
  if (rentangTampil.from && rentangTampil.to) {
    filterText = `${formatDate(rentangTampil.from)} - ${formatDate(rentangTampil.to)}`
  } else if (rentangTampil.from) {
    filterText = `Sejak ${formatDate(rentangTampil.from)}`
  }
  const labelClosing = labelClosingInternal && (pnlData.bulanClosing?.length ?? 0) > 0
    ? `${labelClosingInternal} · ${pnlData.bulanClosing!.join(', ')}`
    : null

  const isDeficit = summary.netProfit <= 0
  const isClosingFinal = Boolean(
    pnlData.dataStatus?.isClosingFinal || (pnlData.bulanClosing?.length ?? 0) > 0
  )
  const missingSettlements = pnlData.dataStatus?.missingSettlements ?? []
  const missingPlatforms = new Set(missingSettlements.map(m => m.platform))
  const missingHarian = new Set(missingSettlements.map(m => `${m.platform}|${String(m.date).slice(0, 10)}`))

  return (
    <div className={`bg-white/95 backdrop-blur-xl border border-amber-200/70 p-6 sm:p-8 rounded-3xl shadow-xs relative overflow-hidden animate-fade-in ${className}`}>
      <div className="absolute top-0 right-0 w-[350px] h-[350px] bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent rounded-full blur-[80px] -z-10 translate-x-1/2 -translate-y-1/2 pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-6 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 rounded-full border border-amber-200/70">
              <TrendingDown className="w-3.5 h-3.5 text-amber-600" />
              <span className="text-xs font-semibold text-amber-900 tracking-wider uppercase">
                Laporan Keuangan Real-Time
              </span>
            </div>
            {isClosingFinal ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 rounded-full border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-xs font-semibold text-emerald-800 tracking-wider uppercase">
                  Laporan Final
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100/80 rounded-full border border-amber-300">
                <Clock className="w-3.5 h-3.5 text-amber-700" />
                <span className="text-xs font-semibold text-amber-900 tracking-wider uppercase">
                  Estimasi Berjalan (Belum Final)
                </span>
              </div>
            )}
            {labelClosing && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 rounded-full border border-rose-200">
                <span className="text-xs font-semibold text-rose-800 tracking-wider uppercase">
                  {labelClosing}
                </span>
              </div>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#2A1D16] tracking-tight">
            Laba Rugi Operasional ({outletName})
          </h2>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 mt-1.5">
            <p className="text-[#6E5A4E] font-normal text-sm">
              Perhitungan laba bersih & bagi hasil transparan berdasarkan data riil
            </p>
            <span className="hidden sm:inline text-gray-300">•</span>
            {isLoading ? (
              <div className="inline-flex items-center gap-1.5 bg-amber-500/10 border border-amber-300 text-amber-900 text-xs px-2.5 py-1 rounded-lg font-bold shadow-xs animate-pulse">
                <RefreshCw className="w-3.5 h-3.5 text-amber-600 animate-spin" />
                <span>Memuat data periode baru...</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 bg-[#FAF7F2] border border-amber-200/70 text-[#6E5A4E] text-xs px-2.5 py-1 rounded-lg font-medium shadow-xs w-fit">
                <Store className="w-3.5 h-3.5 text-amber-600" />
                {filterText}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap w-full lg:w-auto justify-start lg:justify-end">
          {onFilterChange && (
            <div className="flex-shrink-0 z-20 w-full sm:w-auto">
              <PeriodFilter
                value={currentFilter}
                onChange={onFilterChange}
                outlets={outlets}
                hideSource
                hideOutlet={!tampilkanFilterOutlet}
                isLoading={isLoading}
              />
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <MitraProfitLossSkeleton />
      ) : (
        <>
          {!isClosingFinal && (
            <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5 leading-relaxed">
                <p className="font-semibold">Ini angka sementara, belum final.</p>
                <p className="text-amber-900/80">
                  Laba bersih masih bisa naik atau turun sampai tutup buku akhir bulan, karena:
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-amber-900/80">
                  <li>laporan potongan dari aplikasi online (GoFood, Grab, Shopee, TikTok) kadang masuk terlambat,</li>
                  <li>tagihan bulanan (listrik, internet, promosi) belum semua tercatat,</li>
                  <li>gaji baru dihitung final di akhir bulan.</li>
                </ul>
                {missingSettlements.length > 0 && (
                  <p className="text-amber-900 font-medium">
                    Belum masuk: laporan{' '}
                    {missingSettlements
                      .slice(0, 3)
                      .map(m => `${formatPlatformLabel(m.platform)} tanggal ${formatDate(m.date)}`)
                      .join(', ')}
                    {missingSettlements.length > 3 ? ` dan ${missingSettlements.length - 3} lainnya` : ''}.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* KARTU ALUR UANG: 1 omzet → 2 HPP → 3 admin fee → 4 opex → 5 bagian mitra */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-4 mb-4 relative z-10">
            {/* 1. Uang masuk */}
            <div className="bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3 gap-2">
                <JudulKartu no={1} id="omzet" />
                <div className="w-8 h-8 shrink-0 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
              </div>
              <div>
                <h3 className="text-lg sm:text-xl 2xl:text-2xl font-bold text-[#2A1D16] tracking-tight tabular-nums break-words">
                  {formatRp(summary.grossRevenue)}
                </h3>
                <p className="text-xs text-[#8C7566] font-normal mt-1">Total penjualan semua kanal</p>
              </div>
            </div>

            {/* 2. HPP (biaya bahan baku) */}
            <div className="bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-3 gap-2">
                <JudulKartu no={2} id="hpp" />
                <div className="w-8 h-8 shrink-0 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <div>
                <h3 className="text-lg sm:text-xl 2xl:text-2xl font-bold text-orange-600 tracking-tight tabular-nums break-words">
                  -{formatRp(summary.totalCogs)}
                </h3>
                <p className="text-xs text-[#8C7566] font-normal mt-1">Modal bahan baku menu yang terjual</p>
              </div>
            </div>

            {/* 3. Admin Fee & Potongan — tombol membentang seluruh kartu, "?" di atasnya */}
            <div className="group relative bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl shadow-xs flex flex-col justify-between hover:border-rose-300 hover:shadow-sm transition-all">
              <button
                type="button"
                onClick={() => setActiveDrilldown('potongan')}
                aria-label={`Lihat rincian Admin Fee & Potongan: -${formatRp(summary.totalDeductions)}`}
                className="absolute inset-0 rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              />
              <div className="relative pointer-events-none flex items-center justify-between mb-3 gap-2">
                <JudulKartu no={3} id="admin-fee" />
              </div>
              <div className="relative pointer-events-none">
                <h3 className="text-lg sm:text-xl 2xl:text-2xl font-bold text-rose-600 tracking-tight tabular-nums break-words">
                  -{formatRp(summary.totalDeductions)}
                </h3>
                <p className="text-xs text-[#8C7566] font-normal mt-1">GoFood, Grab, Shopee, TikTok & diskon kasir</p>
                <span className="mt-2 inline-flex items-center gap-1 text-rose-600 text-xs font-semibold">
                  Rincian <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </div>

            {/* 4. Biaya operasional & waste */}
            <div
              {...kartuBisaDibuka(() => setActiveDrilldown('opex'), `Lihat rincian Biaya Operasional & Waste: -${formatRp(summary.totalOpex + summary.totalWaste)}`)}
              className="group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl shadow-xs flex flex-col justify-between hover:border-red-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-center justify-between mb-3 gap-2">
                <JudulKartu no={4} id="opex" label="Biaya Operasional & Waste" />
              </div>
              <div>
                <h3 className="text-lg sm:text-xl 2xl:text-2xl font-bold text-red-500 tracking-tight tabular-nums break-words">
                  -{formatRp(summary.totalOpex + summary.totalWaste)}
                </h3>
                <p className="text-xs text-[#8C7566] font-normal mt-1">Gaji, listrik/air/internet, kas kecil & bahan terbuang</p>
                <span className="mt-2 inline-flex items-center gap-1 text-red-500 text-xs font-semibold">
                  Rincian <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </div>

            {/* 5. Bagian mitra */}
            <div
              {...kartuBisaDibuka(() => setActiveDrilldown('netprofit'), `Lihat rincian bagi hasil: ${formatRp(summary.mitraShare)}`)}
              className={`group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 p-5 rounded-2xl shadow-md relative overflow-hidden flex flex-col justify-between hover:shadow-lg transition-all duration-300 sm:col-span-2 2xl:col-span-1 ${
                isDeficit
                  ? 'bg-gradient-to-br from-slate-800 to-slate-900 text-white'
                  : 'bg-gradient-to-br from-[#38261C] to-[#251A14] text-white'
              }`}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-bl-full pointer-events-none" />
              <div className="flex items-center justify-between mb-3 relative z-10 gap-2">
                <JudulKartu
                  no={5}
                  id="bagi-hasil"
                  gelap
                  label={isConsolidated ? 'Total Bagian Mitra' : `Bagian Anda (${profitSharingPct}%)`}
                />
              </div>

              <div className="relative z-10">
                <h3 className="text-lg sm:text-xl 2xl:text-2xl font-bold tracking-tight tabular-nums break-words text-amber-400">
                  {formatRp(summary.mitraShare)}
                </h3>
                <div className="flex items-center justify-between text-xs text-white/80 mt-1 font-medium gap-2">
                  <span>Laba Bersih Outlet:</span>
                  <span className={summary.netProfit < 0 ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                    {formatRp(summary.netProfit)}
                  </span>
                </div>
                {(summary.managementFeeAmount || 0) > 0 ? (
                  <div className="text-xs text-amber-300 font-normal mt-1">
                    {isConsolidated
                      ? `Sudah dipotong fee manajemen dari outlet belum BEP (${formatRp(summary.managementFeeAmount || 0)})`
                      : `Sudah dipotong fee manajemen ${summary.managementFeePct}% (${formatRp(summary.managementFeeAmount || 0)})`
                    }
                  </div>
                ) : summary.isBep ? (
                  <div className="text-xs text-emerald-300 font-normal mt-1">
                    Bebas fee manajemen — sudah BEP 100%
                  </div>
                ) : isDeficit ? (
                  <div className="text-xs text-slate-300 font-normal mt-1">
                    Fee manajemen Rp 0 — outlet belum untung
                  </div>
                ) : null}
                <span className="mt-2 inline-flex items-center gap-1 text-white/70 text-xs font-semibold bg-white/10 px-2 py-0.5 rounded-full">
                  Rincian <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </div>
            </div>
          </div>

          {/* RINGKASNYA: alur uang dalam kalimat */}
          <div className="mb-6 rounded-2xl border border-amber-200/70 bg-white px-4 sm:px-5 py-4 relative z-10">
            <p id={idRingkasnya} className="text-sm font-bold text-[#2A1D16] mb-2">Ringkasnya</p>
            <ol aria-labelledby={idRingkasnya} className="space-y-1.5 text-sm text-[#4A3A30] list-decimal pl-5 marker:text-amber-600 marker:font-semibold">
              {kalimatAlurUang(summary, profitSharingPct, isConsolidated).map((k, i, arr) => (
                <li key={i} className={i === arr.length - 1 ? 'font-semibold text-[#2A1D16]' : ''}>{k}</li>
              ))}
            </ol>
          </div>

          {/* RUGI DITANGGUHKAN — aturan owner 10 Des 2026 */}
          {tampilkanRugiDitangguhkan && (pnlData.rugiDitangguhkan?.length ?? 0) > 0 && (
            <div className="mb-6 p-4 rounded-2xl border border-slate-300 bg-slate-50 flex gap-3">
              <PauseCircle className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
              <div className="space-y-1.5 min-w-0">
                <p className="text-sm font-bold text-slate-800">
                  Rugi ditangguhkan · menunggu persetujuan manajemen
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Outlet yang net profit-nya minus di akhir bulan tidak dibagi hasilkan (bagi hasil mitra Rp 0).
                  Penyesuaiannya bisa diambil dari pos mana saja setelah disetujui manajemen.
                </p>
                <ul className="text-xs text-slate-700 space-y-0.5">
                  {pnlData.rugiDitangguhkan!.map((r) => (
                    <li key={`${r.outletId}-${r.from}`} className="flex flex-wrap gap-x-2">
                      <span className="font-semibold">{r.outletName}</span>
                      {pnlData.rugiDitangguhkan!.some((x) => x.from !== r.from) && r.from && (
                        <span className="text-slate-500">{formatDate(r.from)} – {formatDate(r.to)}</span>
                      )}
                      <span className="text-rose-600 font-semibold tabular-nums">{formatRp(r.netProfit)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* CHANNEL BREAKDOWN SECTION */}
          <div className="relative z-10 border-t border-amber-100 pt-6 mt-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-semibold text-[#8C7566] uppercase tracking-wider flex items-center gap-2">
                <span>Laba Kotor per Kanal Penjualan</span>
                <InfoIstilah id="laba-kotor" />
                <span className="text-xs normal-case tracking-normal bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full font-semibold">
                  Ketuk kartu untuk lihat rincian
                </span>
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Channel 1: POS Kasir */}
              <div
                {...kartuBisaDibuka(() => setActiveDrilldown('pos'), `Lihat rincian POS Kasir: laba kotor ${formatRp(channels.pos.grossProfit)}`)}
                className="group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl hover:shadow-sm hover:border-amber-300 transition-all flex flex-col justify-between"
              >
                <div className="flex items-center gap-3.5 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-700 shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-[#2A1D16] text-sm">POS Kasir & QRIS</h4>
                    <p className="text-xs text-[#6E5A4E] font-normal">
                      Omzet: {formatRp(channels.pos.revenue)} ({channels.pos.orderCount} Order)
                    </p>
                  </div>
                </div>

                <div className="flex items-end justify-between mt-auto pt-3 border-t border-amber-200/50">
                  <div>
                    <span className="text-xs text-[#8C7566] font-semibold uppercase tracking-wider block">
                      Laba Kotor
                    </span>
                    <span className="font-bold text-base text-amber-700 tabular-nums">
                      {formatRp(channels.pos.grossProfit)}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-amber-600 transition-colors" />
                </div>
              </div>

              {/* Channel 2: Food Apps */}
              <button
                type="button"
                onClick={() => setActiveDrilldown('foodapps')}
                aria-label={`Lihat rincian Food Apps: laba kotor ${formatRp(channels.foodApps.grossProfit)}`}
                className="group text-left cursor-pointer bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl hover:shadow-sm hover:border-green-300 transition-all flex flex-col justify-between"
              >
                <div className="flex items-center gap-3.5 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-green-600 shrink-0">
                    <Utensils className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-[#2A1D16] text-sm">Food Apps Delivery</h4>
                    <p className="text-xs text-[#6E5A4E] font-normal">
                      Grab, GoFood, Shopee ({channels.foodApps.orderCount} Order)
                    </p>
                  </div>
                </div>

                <div className="flex items-end justify-between mt-auto pt-3 border-t border-amber-200/50">
                  <div>
                    <span className="text-xs text-[#8C7566] font-semibold uppercase tracking-wider block">
                      Laba Kotor
                    </span>
                    <span className="font-bold text-base text-green-700 tabular-nums">
                      {formatRp(channels.foodApps.grossProfit)}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-green-600 transition-colors" />
                </div>
              </button>

              {/* Channel 3: TikTok GO */}
              <div
                {...kartuBisaDibuka(() => setActiveDrilldown('tiktok'), `Lihat rincian TikTok GO: laba kotor ${formatRp(channels.tiktok.grossProfit)}`)}
                className="group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 bg-[#FAF7F2] border border-amber-200/60 p-5 rounded-2xl hover:shadow-sm hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div className="flex items-center gap-3.5 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-800 shrink-0">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-[#2A1D16] text-sm">TikTok GO</h4>
                    <p className="text-xs text-[#6E5A4E] font-normal">
                      Omzet: {formatRp(channels.tiktok.revenue)} ({channels.tiktok.orderCount} Order)
                    </p>
                  </div>
                </div>

                <div className="flex items-end justify-between mt-auto pt-3 border-t border-amber-200/50">
                  <div>
                    <span className="text-xs text-[#8C7566] font-semibold uppercase tracking-wider block">
                      Laba Kotor
                    </span>
                    <span className="font-bold text-base text-slate-800 tabular-nums">
                      {formatRp(channels.tiktok.grossProfit)}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-slate-800 transition-colors" />
                </div>
              </div>
            </div>
          </div>

          {/* OPEX CATEGORIES BREAKDOWN ROW */}
          <div className="relative z-10 border-t border-amber-100 pt-6 mt-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xs font-semibold text-[#8C7566] uppercase tracking-wider">
                  Rincian Biaya Operasional Riil (OPEX)
                </h3>
                <p className="text-xs text-[#6E5A4E] font-normal mt-0.5">
                  Total Kas Kecil: <span className="font-semibold text-[#2A1D16]">{formatRp(opex.totalPettyCash)}</span> • Biaya Bulanan: <span className="font-semibold text-[#2A1D16]">{formatRp(opex.totalMonthly)}</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {opex.categories.map((cat, idx) => (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedOpexCategory(cat)
                    setActiveDrilldown('opex')
                  }}
                  className="group cursor-pointer bg-[#FAF7F2] p-3.5 rounded-2xl border border-amber-200/50 hover:border-amber-300 hover:shadow-xs transition-all flex items-center justify-between"
                >
                  <div className="min-w-0 flex-1 pr-2">
                    <h5 className="font-semibold text-xs text-[#2A1D16] truncate group-hover:text-amber-700 transition-colors">
                      {formatCategoryTitle(cat.category)}
                    </h5>
                    <span className="text-xs text-[#8C7566] font-normal">
                      {cat.items.length} transaksi
                    </span>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-1">
                    <span className="font-bold text-xs text-red-500 tabular-nums">
                      -{formatRp(cat.amount)}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-400 group-hover:text-amber-600 transition-colors" />
                  </div>
                </div>
              ))}

              {opex.categories.length === 0 && (
                <div className="col-span-full p-6 text-center text-xs text-[#8C7566] bg-[#FAF7F2] rounded-2xl font-normal">
                  Tidak ada catatan biaya operasional pada periode ini.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* DRILLDOWN MODAL */}
      {activeDrilldown && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-fade-in overscroll-contain"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-[#2A1D16]/60 backdrop-blur-xs"
            onClick={() => {
              setActiveDrilldown(null)
              setSelectedOpexCategory(null)
            }}
          />

          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg relative z-10 border border-amber-100 max-h-[85vh] flex flex-col overflow-hidden">
            {/* Header (pinned at top) */}
            <div className="p-6 sm:p-7 pb-4 shrink-0 relative pr-14 border-b border-amber-100/70">
              <button
                onClick={() => {
                  setActiveDrilldown(null)
                  setSelectedOpexCategory(null)
                }}
                className="absolute top-5 right-5 p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors"
                aria-label="Tutup modal detail"
              >
                <X className="w-4 h-4 text-gray-500" />
              </button>

              {activeDrilldown === 'pos' && (
                <>
                  <h3 className="text-lg font-bold text-[#2A1D16] mb-1">Detail POS Kasir & Offline</h3>
                  <p className="text-xs text-[#6E5A4E] font-normal">Transaksi kasir, takeaway, dine-in, dan QRIS outlet</p>
                </>
              )}

              {activeDrilldown === 'foodapps' && (
                <>
                  <h3 className="text-lg font-bold text-[#2A1D16] mb-1">Detail Food Delivery Apps</h3>
                  <p className="text-xs text-[#6E5A4E] font-normal">Omzet online GrabFood, GoFood, dan ShopeeFood</p>
                </>
              )}

              {activeDrilldown === 'tiktok' && (
                <>
                  <h3 className="text-lg font-bold text-[#2A1D16] mb-1">Detail TikTok GO</h3>
                  <p className="text-xs text-[#6E5A4E] font-normal">Penjualan voucher dan order TikTok Live / Go</p>
                </>
              )}

              {activeDrilldown === 'opex' && (
                <>
                  <h3 className="text-lg font-bold text-[#2A1D16] mb-1">
                    {selectedOpexCategory ? `Kategori: ${formatCategoryTitle(selectedOpexCategory.category)}` : 'Rincian Pengeluaran Operasional'}
                  </h3>
                  <p className="text-xs text-[#6E5A4E] font-normal">
                    {selectedOpexCategory 
                      ? `Total: ${formatRp(selectedOpexCategory.amount)} (${selectedOpexCategory.items.length} item nota)`
                      : `Total OPEX: ${formatRp(summary.totalOpex)}`
                    }
                  </p>
                </>
              )}

              {activeDrilldown === 'potongan' && (
                <>
                  <h3 className="text-lg font-bold text-[#2A1D16] mb-1">Rincian Admin Fee & Potongan</h3>
                  <p className="text-xs text-[#6E5A4E] font-normal">
                    Potongan dari aplikasi ojek online (admin fee & promo) dan diskon di kasir
                  </p>
                </>
              )}

              {activeDrilldown === 'netprofit' && (
                <>
                  <h3 className="text-lg font-bold text-[#2A1D16] mb-1">Kalkulasi Pembagian Hasil Mitra</h3>
                  <p className="text-xs text-[#6E5A4E] font-normal">Formula transparan pembagian laba bersih dari omzet hingga bagi hasil</p>
                </>
              )}
            </div>

            {/* Scrollable Body Container */}
            <div className="p-6 sm:p-7 pt-4 overflow-y-auto overscroll-contain flex-1">
              {/* Drilldown: Admin Fee & Potongan */}
              {activeDrilldown === 'potongan' && (
                <RincianAdminFee
                  rincian={pnlData.rincianPotongan}
                  total={summary.totalDeductions}
                  missingPlatforms={missingPlatforms}
                  missingHarian={missingHarian}
                />
              )}

              {/* Drilldown: POS Kasir */}
              {activeDrilldown === 'pos' && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between p-3.5 bg-gray-50 rounded-xl font-semibold">
                    <span className="text-[#6E5A4E]">Omzet Kotor POS</span>
                    <span className="text-[#2A1D16] font-bold text-sm">{formatRp(channels.pos.revenue)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 px-2 border-b border-dashed border-gray-200">
                    <span className="text-red-500 font-medium">Biaya Bahan (HPP)</span>
                    <span className="text-red-500 font-semibold">-{formatRp(channels.pos.cogs)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 px-2 border-b border-dashed border-gray-200">
                    <span className="text-red-500 font-medium">Admin Fee &amp; Potongan</span>
                    <span className="text-red-500 font-semibold">-{formatRp(channels.pos.deductions)}</span>
                  </div>
                  <div className="flex justify-between p-3.5 bg-amber-50 rounded-xl border border-amber-200/80 font-bold">
                    <span className="text-amber-950">Laba Kotor POS</span>
                    <span className="text-amber-700 text-sm">{formatRp(channels.pos.grossProfit)}</span>
                  </div>
                </div>
              )}

              {/* Drilldown: Food Apps */}
              {activeDrilldown === 'foodapps' && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between p-3.5 bg-gray-50 rounded-xl font-semibold">
                    <span className="text-[#6E5A4E]">Omzet Kotor Food Apps</span>
                    <span className="text-[#2A1D16] font-bold text-sm">{formatRp(channels.foodApps.revenue)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 px-2 border-b border-dashed border-gray-200">
                    <span className="text-red-500 font-medium">Biaya Bahan (HPP)</span>
                    <span className="text-red-500 font-semibold">-{formatRp(channels.foodApps.cogs)}</span>
                  </div>
                  <div className="py-2 space-y-2">
                    {!pnlData.rincianPotongan && (
                      <div className="flex justify-between px-2 text-red-500 font-medium">
                        <span>Admin Fee & Potongan</span>
                        <span className="font-semibold">-{formatRp(channels.foodApps.deductions)}</span>
                      </div>
                    )}
                    {pnlData.rincianPotongan && (
                      <RincianAdminFee
                        rincian={pnlData.rincianPotongan}
                        total={channels.foodApps.deductions}
                        missingPlatforms={missingPlatforms}
                  missingHarian={missingHarian}
                        hanyaFoodApps
                      />
                    )}
                  </div>
                  <div className="flex justify-between p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 font-bold">
                    <span className="text-emerald-950">Laba Kotor Food Apps</span>
                    <span className="text-emerald-700 text-sm">{formatRp(channels.foodApps.grossProfit)}</span>
                  </div>
                </div>
              )}

              {/* Drilldown: TikTok */}
              {activeDrilldown === 'tiktok' && (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between p-3.5 bg-gray-50 rounded-xl font-semibold">
                    <span className="text-[#6E5A4E]">Omzet Kotor TikTok GO</span>
                    <span className="text-[#2A1D16] font-bold text-sm">{formatRp(channels.tiktok.revenue)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 px-2 border-b border-dashed border-gray-200">
                    <span className="text-red-500 font-medium">Biaya Bahan (HPP)</span>
                    <span className="text-red-500 font-semibold">-{formatRp(channels.tiktok.cogs)}</span>
                  </div>
                  <div className="flex justify-between py-2.5 px-2 border-b border-dashed border-gray-200">
                    <span className="text-red-500 font-medium">Admin Fee &amp; Potongan</span>
                    <span className="text-red-500 font-semibold">-{formatRp(channels.tiktok.deductions)}</span>
                  </div>
                  <div className="flex justify-between p-3.5 bg-slate-100 rounded-xl border border-slate-200 font-bold">
                    <span className="text-slate-900">Laba Kotor TikTok GO</span>
                    <span className="text-slate-800 text-sm">{formatRp(channels.tiktok.grossProfit)}</span>
                  </div>
                </div>
              )}

              {/* Drilldown: OPEX */}
              {activeDrilldown === 'opex' && (
                <div className="space-y-2 pr-1">
                  {(selectedOpexCategory ? selectedOpexCategory.items : opex.categories.flatMap(c => c.items)).map((item: any, idx: number) => (
                    <div key={idx} className="p-3 bg-gray-50 rounded-xl flex items-center justify-between text-xs">
                      <div className="min-w-0 pr-2">
                        <span className="font-semibold text-[#2A1D16] block truncate">
                          {formatCategoryTitle(item.description || item.category || 'Biaya Operasional')}
                        </span>
                        <span className="text-xs text-gray-500 font-normal">
                          {formatDate(item.expense_date || item.date)} • {item.source === 'petty_cash' ? 'Kas Kecil Outlet' : 'Biaya Bulanan Pusat'}
                        </span>
                      </div>
                      <span className="font-bold text-red-500 shrink-0 text-xs">
                        -{formatRp(item.amount)}
                      </span>
                    </div>
                  ))}

                  {(selectedOpexCategory ? selectedOpexCategory.items : opex.categories).length === 0 && (
                    <div className="p-8 text-center text-xs text-gray-400 font-normal">
                      Tidak ada detail transaksi pengeluaran.
                    </div>
                  )}
                </div>
              )}

              {/* Drilldown: Net Profit */}
              {activeDrilldown === 'netprofit' && (
                <div className="space-y-3 text-xs">
                  {/* Step 1: Waterfall Pendapatan Kotor -> Bersih -> Gross Profit */}
                  <div className="bg-[#FAF7F2] rounded-2xl p-4 border border-amber-200/70 space-y-2.5">
                    <div className="flex justify-between items-center text-[#2A1D16] font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Store className="w-4 h-4 text-amber-600" />
                        <span>1. Uang Masuk (Omzet)</span>
                      </span>
                      <span className="text-[#2A1D16] font-bold text-sm">{formatRp(summary.grossRevenue)}</span>
                    </div>

                    <div className="flex justify-between items-center text-amber-900 pl-5 text-xs">
                      <span>2. Biaya Bahan (HPP)</span>
                      <span className="font-semibold text-red-600">-{formatRp(summary.totalCogs)}</span>
                    </div>

                    <div className="flex justify-between items-center text-red-500 pl-5 text-xs pb-2 border-b border-dashed border-amber-200/80">
                      <span>3. Admin Fee & Potongan</span>
                      <span className="font-semibold">-{formatRp(summary.totalDeductions)}</span>
                    </div>

                    {/* Gross Profit Result */}
                    <div className="flex justify-between items-center pt-0.5 font-bold text-xs">
                      <span className="text-[#2A1D16] flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                        <span>= Laba Kotor Semua Kanal</span>
                      </span>
                      <span className="text-emerald-700 font-bold text-sm">{formatRp(summary.grossProfit)}</span>
                    </div>

                    {/* Channel Contribution Sub-breakdown */}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-amber-200/50 text-xs">
                      <div className="bg-white/90 p-2 rounded-xl border border-amber-200/50 text-center">
                        <span className="text-[#8C7566] block font-medium">POS Kasir</span>
                        <span className="font-bold text-[#2A1D16]">{formatRp(channels.pos.grossProfit)}</span>
                      </div>
                      <div className="bg-white/90 p-2 rounded-xl border border-amber-200/50 text-center">
                        <span className="text-[#8C7566] block font-medium">Food Delivery</span>
                        <span className="font-bold text-[#2A1D16]">{formatRp(channels.foodApps.grossProfit)}</span>
                      </div>
                      <div className="bg-white/90 p-2 rounded-xl border border-amber-200/50 text-center">
                        <span className="text-[#8C7566] block font-medium">TikTok GO</span>
                        <span className="font-bold text-[#2A1D16]">{formatRp(channels.tiktok.grossProfit)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Pengurangan Biaya Operasional */}
                  <div className="space-y-1.5 px-1">
                    <div className="flex justify-between py-1.5 px-2 border-b border-dashed border-gray-200">
                      <span className="text-red-500 font-medium">4. Biaya Operasional (Kas Kecil + Bulanan)</span>
                      <span className="text-red-500 font-semibold">-{formatRp(summary.totalOpex)}</span>
                    </div>

                    <div className="flex justify-between py-1.5 px-2 border-b border-dashed border-gray-200">
                      <span className="text-red-500 font-medium">4b. Bahan Rusak / Terbuang (Waste)</span>
                      <span className="text-red-500 font-semibold">-{formatRp(summary.totalWaste)}</span>
                    </div>

                    {(summary.managementFeeAmount || 0) > 0 ? (
                      <div className="flex justify-between py-1.5 px-2 border-b border-dashed border-amber-200 bg-amber-50/50 rounded-lg">
                        <span className="text-amber-800 font-medium">
                          6. Management Fee Pusat {isConsolidated ? '(tarif kontrak, outlet belum BEP)' : `(${summary.managementFeePct}%)`}
                        </span>
                        <span className="text-amber-700 font-semibold">-{formatRp(summary.managementFeeAmount || 0)}</span>
                      </div>
                    ) : summary.isBep ? (
                      <div className="flex justify-between py-1.5 px-2 border-b border-dashed border-emerald-200 bg-emerald-50/50 rounded-lg">
                        <span className="text-emerald-800 font-medium">
                          6. Management Fee Pusat (0% — Bebas Fee BEP 100%)
                        </span>
                        <span className="text-emerald-700 font-semibold">Rp 0</span>
                      </div>
                    ) : (
                      <div className="flex justify-between py-1.5 px-2 border-b border-dashed border-slate-200 bg-slate-50 rounded-lg">
                        <span className="text-slate-700 font-medium">
                          {isDeficit
                            ? '6. Management Fee Pusat (0% — tidak dipotong saat rugi)'
                            : '6. Management Fee Pusat (0% — tidak dipotong periode ini)'}
                        </span>
                        <span className="text-slate-700 font-semibold">Rp 0</span>
                      </div>
                    )}
                  </div>

                  {/* Step 3: Net Profit Outlet */}
                  <div className="flex justify-between p-3.5 bg-gray-100 rounded-2xl font-bold">
                    <span className="text-[#2A1D16]">= Laba Bersih Outlet</span>
                    <span className={`text-sm ${summary.netProfit < 0 ? 'text-red-500' : 'text-emerald-700'}`}>
                      {formatRp(summary.netProfit)}
                    </span>
                  </div>

                  {/* Step 4: Jatah Bagi Hasil Mitra */}
                  <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200/80 space-y-1">
                    <div className="flex justify-between font-bold text-amber-950">
                      <span>{isConsolidated ? 'Total Bagi Hasil Mitra (Konsolidasi)' : `Jatah Bagi Hasil Mitra (${profitSharingPct}%)`}</span>
                      <span className="text-amber-700 text-sm">{formatRp(summary.mitraShare)}</span>
                    </div>
                    <p className="text-xs text-[#6E5A4E] font-normal leading-relaxed">
                      {summary.netProfit > 0 
                        ? (isConsolidated
                            ? 'Agregasi hasil seluruh outlet: 100% laba outlet belum BEP (percepatan modal) dan 50% laba outlet sudah BEP (proporsional 50:50).'
                            : (profitSharingPct === 100 
                                ? 'Outlet belum BEP: Keuntungan 100% dialokasikan untuk mitra demi percepatan pengembalian modal investasi.'
                                : (profitSharingPct === 50 
                                    ? 'Outlet telah mencapai 100% BEP: Pembagian hasil proporsional 50% Mitra dan 50% Pusat.'
                                    : `Mitra berhak menerima ${profitSharingPct}% dari laba bersih outlet periode ini.`
                                  )
                              )
                          )
                        : 'Outlet dalam posisi defisit pada periode ini, tidak ada kewajiban transfer bagi hasil.'
                      }
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
