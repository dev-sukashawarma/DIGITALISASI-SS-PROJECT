'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { X, BadgePercent, Search, HelpCircle, ChevronDown, Calculator } from 'lucide-react'
import { rupiah } from '@/lib/format'
import { ChannelLogo } from './ChannelLogo'
import type { KunciRincianPotongan, RincianPotongan } from '@/lib/platformSettlement/types'

type Platform = 'gofood' | 'grabfood' | 'shopeefood' | 'tiktokgo'

// sales_source Laba Rugi → platform file settlement.
const PLATFORM_DARI_KANAL: Record<string, Platform> = {
  gofood: 'gofood', grabfood: 'grabfood', shopeefood: 'shopeefood', tiktok: 'tiktokgo',
}

// Keterangan singkat saluran non-food-app (tak punya file settlement).
const KETERANGAN_KANAL: Record<string, string> = {
  pos: 'Diskon/promo yang diberikan kasir di outlet. Tidak ada komisi.',
  online: 'Diskon/voucher website + biaya Xendit per pembayaran (Rp 4.440 processing fee + MDR QRIS ≥ Rp 100 rb 0,63% + PPN / VA Rp 9.990).',
  app: 'Voucher & promo Aplikasi SukaShawarma.',
  tiktok_shop: 'Voucher penjual + komisi & biaya layanan TikTok Shop.',
  shopee_shop: 'Voucher penjual + komisi & biaya layanan Shopee.',
}

/**
 * Satu baris "isi potongan" file settlement. Nama kolom = header file asli yang dibaca
 * scraper (SCRAPE DATA/settlement_pipeline.py); nilai dari `rincian_potongan`
 * (lib/platformSettlement/types.ts) atau angka gabungan Promo/Komisi.
 *   kunci        → jumlah kunci rincian
 *   promo        → seluruh Promo saluran (platform dengan satu kolom promo)
 *   sisa_komisi  → Komisi saluran dikurangi kunci komisi baris lain (komisi pokok)
 *   aturan       → bukan angka
 */
/** Komponen Admin Fee tempat angka baris dihitung. */
type JenisBaris = 'promo' | 'komisi' | 'tidak_dihitung' | 'aturan'
interface BarisFile {
  judul: string
  kolom: string
  ket: string
  jenis: JenisBaris
  nilai: { dari: 'kunci'; kunci: KunciRincianPotongan[] } | { dari: 'promo' } | { dari: 'sisa_komisi' } | { dari: 'aturan'; teks: string }
  /** potong (bawaan) = beban merah; bertanda = bisa refund (+); info = tidak dihitung. */
  tampil?: 'potong' | 'bertanda' | 'info'
  status?: string
}
interface AturanFile {
  label: string
  file: string
  baris: BarisFile[]
  /** Kunci rincian yang sudah termasuk di Komisi (dikurangkan dari baris sisa_komisi). */
  kunciKomisi: KunciRincianPotongan[]
  /** Promo dirinci per kolom (sisanya ditampilkan sebagai "Promo tanpa rincian file"). */
  promoTerinci?: boolean
  rumus: string
  hariKosong: string
}

const ATURAN_FILE: Record<Platform, AturanFile> = {
  shopeefood: {
    label: 'ShopeeFood',
    file: 'SUKA SHAWARMA KITCHEN_Settlements_*.xlsx',
    kunciKomisi: ['penyesuaian'],
    promoTerinci: true,
    baris: [
      { judul: 'Voucher Toko / Diskon Menu', kolom: 'Merchant Food Voucher Subsidy + Voucher Deals + Food Direct Discount', jenis: 'promo',
        ket: 'Voucher & diskon menu yang dibebankan ke restoran.', nilai: { dari: 'kunci', kunci: ['voucher_makanan', 'voucher_deals', 'diskon_langsung'] } },
      { judul: 'Beban Gratis Ongkir Toko', kolom: 'Merchant Shipping Fee Voucher Subsidy', jenis: 'promo',
        ket: 'Subsidi gratis ongkir yang ditanggung restoran.', nilai: { dari: 'kunci', kunci: ['voucher_ongkir'] } },
      { judul: 'Komisi Platform ShopeeFood', kolom: 'Commission', jenis: 'komisi',
        ket: 'Komisi ShopeeFood atas pesanan selesai.', nilai: { dari: 'sisa_komisi' } },
      { judul: 'Penyesuaian Saldo / Komplain Pelanggan', kolom: 'Shopeefood_Adjustment_Details · Balance Adjustment Amount', jenis: 'komisi',
        ket: 'Potongan saldo karena komplain/menu kurang (−) atau refund dari Shopee (+).', nilai: { dari: 'kunci', kunci: ['penyesuaian'] },
        tampil: 'bertanda' },
      { judul: 'Subsidi Flash Sale Platform', kolom: 'Platform Flash Sale Subsidy', jenis: 'tidak_dihitung',
        ket: 'Subsidi promo dari Shopee, bukan beban restoran.', nilai: { dari: 'kunci', kunci: ['flash_sale'] }, tampil: 'info', status: 'bukan beban toko' },
    ],
    rumus: 'Net Cair = Order Amount − Voucher Toko − Voucher Ongkir − Commission ± Penyesuaian Saldo',
    hariKosong: 'Hari yang filenya belum ada memakai diskon tercatat di kasir, dan komisinya Rp 0.',
  },
  grabfood: {
    label: 'GrabFood',
    file: 'Transaction_Store_*.csv',
    kunciKomisi: ['penyesuaian'],
    baris: [
      { judul: 'Diskon Promo Resto', kolom: 'Discount (Merchant-Funded)', jenis: 'promo',
        ket: 'Diskon promo yang ditanggung restoran.', nilai: { dari: 'promo' } },
      { judul: 'Komisi Platform Grab', kolom: 'Order commission', jenis: 'komisi',
        ket: 'Komisi layanan GrabFood per pesanan.', nilai: { dari: 'sisa_komisi' } },
      { judul: 'Penyesuaian / Kompensasi Grab', kolom: 'Category = Adjustment · Total', jenis: 'komisi',
        ket: 'Potongan (−) atau kompensasi pesanan dari Grab (+).', nilai: { dari: 'kunci', kunci: ['penyesuaian'] },
        tampil: 'bertanda' },
      { judul: 'Status Transferred', kolom: 'Status', jenis: 'aturan',
        ket: 'Hanya pesanan yang sudah dicairkan (Transferred) yang dihitung.', nilai: { dari: 'aturan', teks: 'aturan baris, bukan potongan' } },
    ],
    rumus: 'Total (cair) = Amount − Discount (Merchant-Funded) − Order commission ± Adjustment',
    hariKosong: 'Hari yang filenya belum ada memakai diskon tercatat di kasir, dan komisinya Rp 0.',
  },
  gofood: {
    label: 'GoFood',
    file: 'GoBiz_Settlement_*.xlsx',
    kunciKomisi: [],
    baris: [
      { judul: 'Diskon Promo Merchant', kolom: 'Promo contribution', jenis: 'promo',
        ket: 'Promo yang ditanggung restoran.', nilai: { dari: 'promo' } },
      { judul: 'Komisi Platform Gojek', kolom: 'Commission fee', jenis: 'komisi',
        ket: 'Komisi GoFood per pesanan.', nilai: { dari: 'sisa_komisi' } },
      { judul: 'Gopay promo', kolom: 'Gopay promo', jenis: 'tidak_dihitung',
        ket: 'Nilainya selalu sama dengan Promo contribution (kolom kembar), bukan subsidi tambahan.',
        nilai: { dari: 'aturan', teks: 'sama dengan Promo · tidak dihitung dua kali' } },
    ],
    rumus: 'Net Amount = Amount − Promo contribution − Commission fee',
    hariKosong: 'Hari yang filenya belum ada memakai diskon tercatat di kasir, dan komisinya Rp 0.',
  },
  tiktokgo: {
    label: 'TikTok Go',
    file: 'EarningsReports-OrderDetails-*.xlsx',
    kunciKomisi: ['komisi_kreator', 'pajak_wht'],
    baris: [
      { judul: 'Biaya Platform TikTok', kolom: 'Total platform fees', jenis: 'komisi',
        ket: 'Biaya layanan TikTok dari Commission base.', nilai: { dari: 'sisa_komisi' } },
      { judul: 'Komisi Afiliasi Kreator', kolom: 'Creator commission', jenis: 'komisi',
        ket: 'Komisi kreator bila voucher dibeli lewat konten kreator.', nilai: { dari: 'kunci', kunci: ['komisi_kreator'] } },
      { judul: 'Pajak WHT', kolom: 'WHT amount', jenis: 'komisi',
        ket: 'Pajak penghasilan yang dipotong TikTok.', nilai: { dari: 'kunci', kunci: ['pajak_wht'] } },
      { judul: 'Subsidi Voucher TikTok', kolom: 'Platform incentive', jenis: 'tidak_dihitung',
        ket: 'Voucher dari TikTok: sudah termasuk di omzet dan dibayar penuh ke restoran.', nilai: { dari: 'kunci', kunci: ['subsidi_platform'] },
        tampil: 'info', status: 'bukan beban toko' },
    ],
    rumus: 'Total settlement = Commission base − Platform fees − Creator commission − WHT',
    hariKosong: 'Hari yang laporannya belum turun memakai perkiraan dari data pesanan portal.',
  },
}

/** Badge = komponen Admin Fee tempat angka baris itu dihitung (sama dengan kolom Promo/Komisi). */
const LABEL_JENIS: Record<JenisBaris, { teks: string; kelas: string }> = {
  promo: { teks: 'Promo', kelas: 'bg-rose-50 text-rose-700 border-rose-200' },
  komisi: { teks: 'Komisi', kelas: 'bg-amber-50 text-amber-800 border-amber-200' },
  tidak_dihitung: { teks: 'Tidak dihitung', kelas: 'bg-suka-gray-50 text-suka-gray-500 border-suka-gray-200' },
  aturan: { teks: 'Aturan', kelas: 'bg-suka-gray-50 text-suka-gray-500 border-suka-gray-200' },
}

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
  /** Rincian saluran ini per outlet (dibuka saat baris saluran diklik). */
  outlets: AdminFeeChannelOutlet[]
  /** Jumlah per kolom file settlement (hanya hari yang filenya sudah dirinci). */
  rincian?: RincianPotongan
  /** Bagian `promo` yang punya rincian per kolom; sisanya angka gabungan. */
  promoTerinci?: number
}

export interface AdminFeeChannelOutlet {
  id: string
  name: string
  gross: number
  promo: number
  komisi: number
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
}

const pct = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0)
const minus = (n: number) => (Math.abs(n) < 0.5 ? <span className="text-suka-gray-300">–</span> : `-${rupiah(n)}`)

/** Isi baris saluran yang dibuka: isi potongan file asli platform dan rincian per outlet.
 * Angka Promo/Komisi/Total saluran sudah ada di baris induknya, jadi tidak diulang. */
function RincianKanal({ ch }: { ch: AdminFeeChannelItem }) {
  const platform = PLATFORM_DARI_KANAL[ch.key]
  const aturan = platform ? ATURAN_FILE[platform] : null
  const r = (k: KunciRincianPotongan) => Number(ch.rincian?.[k]) || 0
  const jumlahKunci = (ks: KunciRincianPotongan[]) => ks.reduce((t, k) => t + r(k), 0)
  // Sisa promo, supaya baris-baris promo tetap berjumlah = Promo saluran.
  const sisaPromo = aturan?.promoTerinci
    ? [
        { label: 'Potongan lain di file', nilai: r('lainnya'), ket: 'Selisih Order Amount − Total yang tidak berasal dari kolom subsidi yang dikenali.' },
        { label: 'Promo tanpa rincian file', nilai: ch.promo - (ch.promoTerinci ?? 0), ket: 'Hari yang file settlement-nya belum ada: memakai diskon tercatat di kasir.' },
      ].filter((b) => Math.abs(b.nilai) >= 0.5)
    : []
  // Penyesuaian bulan closing (Sep–Nov 2026) yang sengaja tidak masuk Komisi.
  const penyesuaianInfo = r('penyesuaian_info')
  const adaXendit = ch.biayaBayar >= 0.5
  const outlets = ch.outlets.filter((o) => Math.abs(o.total) >= 0.5 || o.gross >= 0.5)
  // Satu outlet saja: tabel per outlet hanya mengulang angka baris induk — tidak ditampilkan.
  const tampilPerOutlet = outlets.length > 1

  const nilaiBaris = (b: BarisFile): number | null => {
    switch (b.nilai.dari) {
      case 'kunci': return jumlahKunci(b.nilai.kunci)
      case 'promo': return ch.promo
      case 'sisa_komisi': return ch.komisi - jumlahKunci(aturan?.kunciKomisi ?? [])
      default: return null
    }
  }

  return (
    <div
      className={`grid grid-cols-1 gap-4 items-start cursor-default ${tampilPerOutlet ? 'lg:grid-cols-5' : ''}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className={tampilPerOutlet ? 'lg:col-span-2' : ''}>
        {aturan ? (
          <div className="bg-white rounded-2xl border border-suka-gray-200/80 p-3.5 space-y-2">
            <p className="text-[10.5px] font-bold text-suka-gray-500 uppercase tracking-wider">
              Isi potongan di file {aturan.label} <span className="normal-case font-semibold text-suka-gray-400">· {aturan.file}</span>
            </p>
            <p className="text-[10.5px] text-suka-gray-400 leading-snug">{aturan.hariKosong}</p>
            {aturan.baris.map((b) => {
              const nilai = nilaiBaris(b)
              const tampil = b.tampil ?? 'potong'
              const adaPenyesuaianInfo = b.nilai.dari === 'kunci' && b.nilai.kunci.includes('penyesuaian') && Math.abs(penyesuaianInfo) >= 0.5
              return (
                <div key={b.judul} className="text-[11px] leading-snug">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-suka-brown">{b.judul}</span>
                      <span className={`ml-1.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded-md border whitespace-nowrap ${LABEL_JENIS[b.jenis].kelas}`}>
                        {LABEL_JENIS[b.jenis].teks}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      {nilai === null ? (
                        <span className="text-[10.5px] font-semibold text-suka-gray-400 whitespace-nowrap">
                          {b.nilai.dari === 'aturan' ? b.nilai.teks : ''}
                        </span>
                      ) : (
                        <>
                          <span className={`block font-black tabular-nums whitespace-nowrap ${
                            tampil === 'info' ? 'text-suka-gray-500' : tampil === 'bertanda' && nilai < -0.5 ? 'text-emerald-600' : 'text-rose-600'
                          }`}>
                            {tampil === 'bertanda' && nilai < -0.5 ? `+${rupiah(-nilai)}` : minus(nilai)}
                          </span>
                          {b.status && Math.abs(nilai) >= 0.5 && (
                            <span className="block text-[10px] font-semibold text-suka-gray-400 whitespace-nowrap">
                              {b.status}
                            </span>
                          )}
                          {adaPenyesuaianInfo && (
                            <span className="block text-[10px] font-semibold text-amber-700 whitespace-nowrap">
                              {penyesuaianInfo < 0 ? '+' : '-'}{rupiah(Math.abs(penyesuaianInfo))} bulan closing, tidak dihitung
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  <p className="text-suka-gray-500">
                    <span className="font-mono text-[10px] text-suka-gray-600">{b.kolom}</span> — {b.ket}
                  </p>
                </div>
              )
            })}
            {sisaPromo.map((b) => (
              <div key={b.label} className="text-[11px] leading-snug">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-bold text-suka-brown">{b.label}</span>
                    <span className={`ml-1.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded-md border whitespace-nowrap ${LABEL_JENIS.promo.kelas}`}>
                      {LABEL_JENIS.promo.teks}
                    </span>
                  </div>
                  <span className="font-black text-rose-600 tabular-nums whitespace-nowrap">{minus(b.nilai)}</span>
                </div>
                <p className="text-suka-gray-500">{b.ket}</p>
              </div>
            ))}
            <div className="flex items-start gap-1.5 pt-2 border-t border-suka-gray-100 text-[10.5px] text-suka-brown">
              <Calculator className="w-3.5 h-3.5 shrink-0 mt-0.5 text-purple-600" />
              <span className="font-mono font-semibold">{aturan.rumus}</span>
            </div>
          </div>
        ) : KETERANGAN_KANAL[ch.key] ? (
          <p className="text-[11px] text-suka-gray-500 bg-white rounded-2xl border border-suka-gray-200/80 p-3.5 leading-snug">
            {KETERANGAN_KANAL[ch.key]}
          </p>
        ) : null}
      </div>

      {/* Per outlet */}
      {tampilPerOutlet && (
      <div className="lg:col-span-3 bg-white rounded-2xl border border-suka-gray-200/80 overflow-hidden">
        <p className="px-3.5 pt-3 pb-2 text-[10.5px] font-bold text-suka-gray-500 uppercase tracking-wider">
          {ch.label} per Outlet ({outlets.length})
        </p>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-suka-gray-200 text-suka-gray-400 font-bold uppercase tracking-wider text-[9.5px]">
                <th className="py-2 pl-3.5">Outlet</th>
                <th className="py-2 text-right">Omzet</th>
                <th className="py-2 text-right">Promo</th>
                <th className="py-2 text-right">Komisi</th>
                {adaXendit && <th className="py-2 text-right">Xendit</th>}
                <th className="py-2 text-right">Total</th>
                <th className="py-2 text-right pr-3.5">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-suka-gray-100">
              {outlets.map((o) => (
                <tr key={o.id} className="hover:bg-suka-gray-50/80">
                  <td className="py-2 pl-3.5 font-bold text-suka-brown whitespace-nowrap">
                    {o.name}
                    {o.orderCount > 0 && <span className="ml-1.5 text-[10px] font-medium text-suka-gray-400">{o.orderCount.toLocaleString('id-ID')} psn</span>}
                  </td>
                  <td className="py-2 text-right text-suka-gray-600 tabular-nums whitespace-nowrap">{rupiah(o.gross)}</td>
                  <td className="py-2 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(o.promo)}</td>
                  <td className="py-2 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(o.komisi)}</td>
                  {adaXendit && <td className="py-2 text-right text-rose-600 tabular-nums whitespace-nowrap">{minus(o.biayaBayar)}</td>}
                  <td className="py-2 text-right font-black text-purple-800 tabular-nums whitespace-nowrap">{minus(o.total)}</td>
                  <td className="py-2 text-right pr-3.5 font-bold text-suka-brown tabular-nums">
                    {o.gross > 0 ? `${pct(o.total, o.gross).toFixed(1)}%` : '–'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  )
}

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
}: AdminFeeBreakdownModalProps) {
  const [activeTab, setActiveTab] = useState<'channel' | 'outlet'>('channel')
  const [outletQuery, setOutletQuery] = useState('')
  const [kanalTerbuka, setKanalTerbuka] = useState<string | null>(null)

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

  // Satu outlet saja (mis. filter satu outlet): tab Per Outlet hanya mengulang tab aplikasi.
  const jumlahOutletBerFee = useMemo(() => outlets.filter((o) => Math.abs(o.total) >= 0.5).length, [outlets])
  const adaTabOutlet = jumlahOutletBerFee > 1
  const tabAktif = adaTabOutlet ? activeTab : 'channel'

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
        {adaTabOutlet && (
        <div className="px-6 pt-4 pb-2.5 border-b border-suka-gray-100 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 bg-suka-gray-100 rounded-xl">
            {([
              ['channel', `Per Aplikasi / Saluran (${channels.length})`],
              ['outlet', `Per Outlet (${jumlahOutletBerFee})`],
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
        )}

        {/* Isi */}
        <div className="overflow-y-auto p-5 sm:p-6 max-h-[52vh]">
          {tabAktif === 'channel' ? (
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
                    const terbuka = kanalTerbuka === ch.key
                    return (
                      <React.Fragment key={ch.key}>
                      <tr
                        onClick={() => setKanalTerbuka(terbuka ? null : ch.key)}
                        aria-expanded={terbuka}
                        className={`cursor-pointer transition-colors ${terbuka ? 'bg-purple-50/50' : 'hover:bg-suka-gray-50/80'}`}
                      >
                        <td className="py-3 pl-3">
                          <div className="flex items-center gap-3">
                            <ChevronDown className={`w-4 h-4 shrink-0 text-suka-gray-400 transition-transform ${terbuka ? 'rotate-180 text-purple-700' : ''}`} />
                            <ChannelLogo channelKey={ch.key} size="md" />
                            <div className="flex flex-col min-w-0">
                              <span className="font-bold text-suka-brown text-sm tracking-tight">{ch.label}</span>
                              <span className="text-[11px] text-suka-gray-400 font-medium mt-0.5">
                                {ch.orderCount > 0 ? `${ch.orderCount.toLocaleString('id-ID')} pesanan · ` : ''}
                                {terbuka ? 'tutup rincian' : 'klik untuk rincian'}
                              </span>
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
                      {terbuka && (
                        <tr className="bg-purple-50/30">
                          <td colSpan={8} className="px-3 pb-4 pt-1">
                            <RincianKanal ch={ch} />
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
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
                          <span className="font-bold text-suka-brown text-sm whitespace-nowrap">{o.name}</span>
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
