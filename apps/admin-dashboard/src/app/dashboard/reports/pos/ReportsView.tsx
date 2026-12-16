// @ts-nocheck
'use client'

import { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import Link from 'next/link'
import {
  FileText, Calendar, ChevronDown, ChevronUp, Award, Banknote, Store,
  QrCode, CreditCard, Package, Search, CheckCircle2, XCircle, Printer, Wallet, Filter, X, FileSpreadsheet,
  Clock, RefreshCw, Loader2
} from 'lucide-react'
import { createClient } from '@/lib/supabase'
import {
  getPosReport,
  getPosReportExport,
  getPosTransactionHistoryExport,
  invalidatePosReportDays,
  refreshPosReportRange,
} from '@/app/actions/posReport'
import { extractOrderPackages, type ShiftRow } from '@/lib/posReport/compute'
import { addDaysStr, orderDatesFromRealtime, refreshDelayMs } from '@/lib/ownerDashboardCache'
import { cleanItemName } from '@/lib/order-item-name'
import {
  RECEIPT_FILTERS, RECEIPT_FILTER_LABEL, receiptChips, toReceiptFilter, type ReceiptFilter,
} from '@/lib/posReport/receiptReprint'
import { formatRupiah } from '@/lib/validations'
import OrderSourceBadge from '@/components/OrderSourceBadge'
import BigOrderBadge from '@/components/BigOrderBadge'
import { isBigOrder } from '@/lib/big-order'
import ReceiptChipBadge from './ReceiptReprintBadge'
import XenditBadge, { XenditLainBlok } from './XenditBadge'
import ScheduledPromoBadge from '@/components/ScheduledPromoBadge'
import { resolveOrderSource } from '@/lib/order-source'
import AdminFeeBreakdownTooltip from '@/components/profit/AdminFeeBreakdownTooltip'

type XenditFilterUi = 'all' | 'terverifikasi' | 'belum' | 'selisih' | 'hanya_xendit'
const XENDIT_FILTERS: XenditFilterUi[] = ['all', 'terverifikasi', 'belum', 'selisih', 'hanya_xendit']
const XENDIT_FILTER_LABEL: Record<XenditFilterUi, string> = {
  all: 'Xendit: Semua',
  terverifikasi: '✓ Terverifikasi',
  belum: '⏳ Belum di Xendit',
  selisih: '⚠ Selisih / Dobel',
  hanya_xendit: '⚠ Hanya di Xendit',
}

function formatLastUpdated(dateIso?: string) {
  if (!dateIso) return ''
  try {
    const d = new Date(dateIso)
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d) + ' WIB'
  } catch {
    return ''
  }
}

import type { Outlet } from '@/pos-types'
import MultiSelectDropdown from '@/components/MultiSelectDropdown'
import BranchFilter from '@/components/BranchFilter'
import { splitOutletsByType } from '@/lib/marketplaceOutlets'
import { ssOnlineTampilDiPeriode } from '@/lib/outletTutup'
import { isTestOutlet, TEST_OUTLET_ID } from '@/lib/outletFilters'

type DateRangeType = 'today' | 'yesterday' | '7days' | 'thisMonth' | 'lastMonth' | 'all' | 'custom'

const RANGE_LABELS: Record<DateRangeType, string> = {
  today: 'Hari Ini',
  yesterday: 'Kemarin',
  '7days': '7 Hari Terakhir',
  thisMonth: 'Bulan Ini',
  lastMonth: 'Bulan Lalu',
  all: 'Semua Waktu',
  custom: 'Kustom Tanggal',
}

interface ReportsViewProps {
  initialOutlets: Outlet[]
  /** Hasil getPosReport yang sudah disiapkan server untuk filter bawaan,
   *  agar halaman tampil berisi tanpa menunggu permintaan kedua dari browser. */
  initialReport?: Awaited<ReturnType<typeof getPosReport>> | null
  /** JSON permintaan yang menghasilkan initialReport — dipakai hanya bila
   *  permintaan pertama browser persis sama (mis. zona waktu browser berbeda). */
  initialRequestKey?: string | null
  /** Filter awal dari tautan halaman lain (?from&to&channel&outlets), sudah divalidasi page.tsx. */
  initialFilter?: { from: string; to: string; channels: string[]; outlets: string[] } | null
}

export default function ReportsView({ initialOutlets: rawInitialOutlets, initialReport = null, initialRequestKey = null, initialFilter = null }: ReportsViewProps) {
  const initialOutlets = useMemo(() => rawInitialOutlets.filter(o => !isTestOutlet(o)), [rawInitialOutlets])
  // Hasil laporan dari server (lihat app/actions/posReport). Browser tidak lagi
  // menyimpan seluruh order mentah — hanya ringkasan + satu halaman tabel.
  const [report, setReport] = useState<Awaited<ReturnType<typeof getPosReport>> | null>(initialReport)
  // Permintaan pertama yang sama persis dengan data dari server tidak perlu dikirim ulang.
  const skipInitialFetchRef = useRef<string | null>(initialReport ? initialRequestKey : null)
  const [reportError, setReportError] = useState<string | null>(null)
  const [isBestSellersCollapsed, setIsBestSellersCollapsed] = useState(false)
  const [showAllBestSellers, setShowAllBestSellers] = useState(false)
  const BEST_SELLERS_PREVIEW_COUNT = 20
  const [outlets] = useState<Outlet[]>(initialOutlets)
  const [selectedOutlets, setSelectedOutlets] = useState<string[]>(
    initialFilter?.outlets ?? (initialOutlets.length === 1 ? [initialOutlets[0].id] : ['all'])
  )
  const { physical: physicalOutlets, marketplace: marketplaceOutlets } = useMemo(
    () => splitOutletsByType(outlets),
    [outlets]
  )
  const marketplaceOutletIds = useMemo(
    () => new Set(marketplaceOutlets.map(o => o.id)),
    [marketplaceOutlets]
  )
  // selectedOutlet menunjuk salah satu dari outlet fisik.
  const branchFilterValue = selectedOutlets
  const isSSOnlineSelected = selectedOutlets.length === 1 && selectedOutlets[0] === 'ss-online'
  const [selectedChannels, setSelectedChannels] = useState<string[]>(initialFilter?.channels ?? ['all'])
  const isPosKasirOnly = !selectedChannels.includes('all') && selectedChannels.length > 0 && selectedChannels.every(c => c === 'pos_kasir' || c === 'pos_pawoon')
  const isWebsiteOnly = selectedChannels.length === 1 && selectedChannels[0] === 'online'
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('all')
  const [selectedReceiptFilter, setSelectedReceiptFilter] = useState<ReceiptFilter>('all')
  // Status Xendit pesanan website (spec 2026-11-18-validasi-xendit).
  const [selectedXenditFilter, setSelectedXenditFilter] = useState<XenditFilterUi>('all')
  // false = peran ini tak berhak membaca data Xendit (lihat laporan.ts terapkanXendit).
  const xenditTersedia = report?.xenditTersedia !== false
  const tampilFilterXendit = xenditTersedia && !isSSOnlineSelected && (selectedChannels.includes('all') || selectedChannels.includes('online'))
  const [refreshing, setRefreshing] = useState(false)
  // Kerangka (skeleton) hanya saat belum ada data sama sekali; pembaruan
  // berikutnya (ganti halaman, cari, realtime) tidak mengosongkan layar.
  const loading = !report
  const [lastUpdated, setLastUpdated] = useState<string>(() => initialReport?.fetchedAt ?? new Date().toISOString())
  const todayJakarta = useMemo(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()), [])

  // Date Range State
  const [range, setRange] = useState<DateRangeType>(initialFilter ? 'custom' : initialOutlets.length === 1 ? 'yesterday' : 'thisMonth')
  const [showRangePicker, setShowRangePicker] = useState(false)
  const [customStartDate, setCustomStartDate] = useState<string>(initialFilter?.from ?? '')
  const [customEndDate, setCustomEndDate] = useState<string>(initialFilter?.to ?? '')

  const dateStrRange = useMemo(() => {
    if (range === 'today') return { from: todayJakarta, to: todayJakarta }
    if (range === 'yesterday') {
      const y = addDaysStr(todayJakarta, -1)
      return { from: y, to: y }
    }
    if (range === '7days') {
      return { from: addDaysStr(todayJakarta, -7), to: todayJakarta }
    }
    if (range === 'thisMonth') {
      return { from: `${todayJakarta.slice(0, 8)}01`, to: todayJakarta }
    }
    if (range === 'lastMonth') {
      const jkt = new Date(Date.now() + 7 * 3600 * 1000)
      const month = jkt.getUTCMonth() + 1
      const year = jkt.getUTCFullYear()
      const prevYear = month === 1 ? year - 1 : year
      const prevMonth = month === 1 ? 12 : month - 1
      const mm = String(prevMonth).padStart(2, '0')
      const lastDay = new Date(prevYear, prevMonth, 0).getDate()
      return {
        from: `${prevYear}-${mm}-01`,
        to: `${prevYear}-${mm}-${String(lastDay).padStart(2, '0')}`,
      }
    }
    if (range === 'custom') {
      // Salah satu input masih kosong = rentang belum valid. Kembalikan kosong
      // supaya query HPP di-skip; JANGAN jatuh ke fallback all-time di bawah,
      // karena itu bikin kartu Total COGS menampilkan HPP sepanjang masa.
      if (!customStartDate || !customEndDate) return { from: '', to: '' }
      return { from: customStartDate, to: customEndDate }
    }
    return { from: '2000-01-01', to: todayJakarta }
  }, [range, customStartDate, customEndDate, todayJakarta])

  const isPast = useMemo(() => {
    if (range === 'yesterday' || range === '7days' || range === 'lastMonth') {
      if (dateStrRange.to && dateStrRange.to < todayJakarta) return true
    }
    if (range === 'custom' && customEndDate && customEndDate < todayJakarta) return true
    return false
  }, [range, dateStrRange, customEndDate, todayJakarta])

  // Pawoon data hanya tersedia s.d. Juli 2026 — sembunyikan filter Pawoon
  // jika rentang filter tidak mencakup satupun hari di Juli 2026 atau sebelumnya.
  const PAWOON_CUTOFF = '2026-08-01'
  const isPawoonVisible = useMemo(() => {
    if (range === 'all') return true
    const from = dateStrRange.from
    if (!from) return false
    return new Date(from) < new Date(PAWOON_CUTOFF)
  }, [range, dateStrRange.from])

  // SS Online ditutup permanen per 1 Des 2026: jika periode mulai >= 2026-12-01,
  // reset pilihan 'ss-online' agar tidak menampilkan layar kosong.
  const isSsOnlineVisible = ssOnlineTampilDiPeriode(dateStrRange.from)
  useEffect(() => {
    if (!isSsOnlineVisible && selectedOutlets.includes('ss-online')) {
      const sisa = selectedOutlets.filter((id) => id !== 'ss-online')
      setSelectedOutlets(sisa.length > 0 ? sisa : ['all'])
    }
  }, [isSsOnlineVisible, selectedOutlets])

  // Table State
  const [searchQuery, setSearchQuery] = useState('')
  // Pencarian dijalankan di server; tunggu pengguna berhenti mengetik dulu.
  const [debouncedSearch, setDebouncedSearch] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 350)
    return () => clearTimeout(t)
  }, [searchQuery])
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  // Modal State for Shift Expenses
  const [selectedShiftForExpenses, setSelectedShiftForExpenses] = useState<ShiftRow | null>(null)
  const [shiftExpenses, setShiftExpenses] = useState<any[]>([])
  const [shiftTopups, setShiftTopups] = useState<any[]>([])
  const [activePettyCashTab, setActivePettyCashTab] = useState<'pengeluaran' | 'pemasukan'>('pengeluaran')
  const [loadingShiftExpenses, setLoadingShiftExpenses] = useState(false)
  const [selectedReceiptUrl, setSelectedReceiptUrl] = useState<string | null>(null)

  const openShiftExpenses = async (shift: ShiftRow) => {
    setSelectedShiftForExpenses(shift)
    setActivePettyCashTab('pengeluaran')
    setLoadingShiftExpenses(true)
    const supabase = createClient()
    const endTimeIso = shift.end_time || new Date().toISOString()

    const expensesPromise = supabase
      .from('petty_cash_expenses')
      .select('id, outlet_id, category, description, amount, receipt_url, created_at')
      .eq('outlet_id', shift.outlet_id)
      // Daftar ini ikut dijumlahkan jadi total shift, jadi hanya yang sudah disetujui & belum ter-void
      // yang dihitung agar totalnya cocok dengan get_petty_cash_balance() di DB.
      .eq('status', 'approved')
      .is('deleted_at', null)
      .gte('created_at', shift.start_time)
      .lte('created_at', endTimeIso)
      .order('created_at', { ascending: true })

    const topupsPromise = supabase
      .from('petty_cash_topups')
      .select('id, outlet_id, description, status, amount, created_at')
      .eq('outlet_id', shift.outlet_id)
      .gte('created_at', shift.start_time)
      .lte('created_at', endTimeIso)
      .order('created_at', { ascending: true })

    const [expRes, topRes] = await Promise.all([expensesPromise, topupsPromise])

    setShiftExpenses(expRes.data || [])
    setShiftTopups(topRes.data || [])
    setLoadingShiftExpenses(false)
  }

  const fetchOrdersRequestId = useRef(0)

  const reportRequest = useMemo(() => {
    // Kustom Tanggal butuh KEDUA input terisi — kalau salah satu masih kosong
    // (state transisi normal), jangan ambil data sama sekali.
    if (!dateStrRange.from || !dateStrRange.to) return null
    return {
      from: dateStrRange.from,
      to: dateStrRange.to,
      outlets: selectedOutlets,
      channels: selectedChannels,
      paymentMethod: selectedPaymentMethod,
      receiptFilter: selectedReceiptFilter,
      xenditFilter: tampilFilterXendit ? selectedXenditFilter : 'all',
      search: debouncedSearch,
      page: currentPage,
      pageSize: itemsPerPage,
      isPawoonVisible,
    }
  }, [dateStrRange, selectedOutlets, selectedChannels, selectedPaymentMethod, selectedReceiptFilter, tampilFilterXendit, selectedXenditFilter, debouncedSearch, currentPage, isPawoonVisible])

  const fetchOrders = useCallback(async () => {
    if (!reportRequest) return
    const requestId = ++fetchOrdersRequestId.current
    setRefreshing(true)
    try {
      const res = await getPosReport(reportRequest)
      // Abaikan hasil basi — request yang lebih baru bisa selesai lebih dulu.
      if (requestId !== fetchOrdersRequestId.current) return
      setReport(res)
      setReportError(null)
      setLastUpdated(res.fetchedAt)
      if (res.table.page !== reportRequest.page) setCurrentPage(res.table.page)
    } catch (err: any) {
      if (requestId !== fetchOrdersRequestId.current) return
      console.error('getPosReport error:', err)
      setReportError('Data laporan gagal dimuat. Database mungkin sedang sibuk — coba lagi sebentar.')
    } finally {
      if (requestId === fetchOrdersRequestId.current) setRefreshing(false)
    }
  }, [reportRequest])

  useEffect(() => {
    const skipKey = skipInitialFetchRef.current
    skipInitialFetchRef.current = null
    if (skipKey && reportRequest && JSON.stringify(reportRequest) === skipKey) return
    fetchOrders()
  }, [fetchOrders])

  // Realtime: dulu setiap order dari outlet MANA PUN membuat browser menarik
  // ulang seluruh rentang langsung dari Supabase (±24 MB "Bulan ini").
  // Sekarang: order hari ini → minta ringkasan baru (server hanya mengambil
  // ulang hari ini); order hari lampau → buang cache tanggal itu saja.
  // Dibatasi paling sering sekali per 20 detik, dan ditunda saat tab tersembunyi.
  const fetchOrdersRef = useRef(fetchOrders)
  fetchOrdersRef.current = fetchOrders
  const rangeRef = useRef(dateStrRange)
  rangeRef.current = dateStrRange

  useEffect(() => {
    const supabase = createClient()
    let timer: ReturnType<typeof setTimeout> | null = null
    let lastRefreshAt: number | null = null
    let pendingWhileHidden = false
    const pendingPastDates = new Set<string>()

    const runRefresh = async () => {
      timer = null
      if (typeof document !== 'undefined' && document.hidden) {
        pendingWhileHidden = true
        return
      }
      const dates = Array.from(pendingPastDates)
      pendingPastDates.clear()
      if (dates.length > 0) {
        try { await invalidatePosReportDays(dates) } catch { /* TTL 1 jam tetap berlaku */ }
      }
      lastRefreshAt = Date.now()
      fetchOrdersRef.current()
    }
    const schedule = () => {
      if (timer) return
      timer = setTimeout(runRefresh, refreshDelayMs(lastRefreshAt, Date.now()))
    }
    const onChange = (payload: any) => {
      const { from, to } = rangeRef.current
      if (!from || !to) return
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
      const dates = orderDatesFromRealtime(payload)
      const pastDates = dates.filter(d => d < today)
      pastDates.forEach(d => pendingPastDates.add(d))
      // order_items tidak punya created_at: anggap menyentuh hari ini.
      const touchesToday = dates.length === 0 || dates.includes(today)
      const viewIncludesToday = from <= today && today <= to
      const pastInView = pastDates.some(d => d >= from && d <= to)
      if (pastInView || (touchesToday && viewIncludesToday)) schedule()
    }
    const onVisible = () => {
      if (!document.hidden && pendingWhileHidden) {
        pendingWhileHidden = false
        schedule()
      }
    }

    document.addEventListener('visibilitychange', onVisible)
    const realtime = supabase
      .channel('pos-reports-orders-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, onChange)
      .subscribe()
    return () => {
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(realtime)
    }
  }, [])

  // Auto-reset selectedChannel jika filter Pawoon aktif tapi Pawoon sudah
  // tidak relevan untuk range yang dipilih (Agustus 2026 ke atas).
  const PAWOON_CHANNEL_KEYS = useMemo(() => new Set(['pos_pawoon_all', 'pos_pawoon', 'pos_fa']), [])
  useEffect(() => {
    if (!isPawoonVisible && selectedChannels.some(ch => PAWOON_CHANNEL_KEYS.has(ch))) {
      setSelectedChannels(['all'])
    }
  }, [isPawoonVisible])

  useEffect(() => {
    if (isSSOnlineSelected) {
      setSelectedPaymentMethod('all')
      // Order SS Online tidak lewat tablet kasir, jadi tidak punya data struk.
      setSelectedReceiptFilter('all')
      if (selectedChannels.some(ch => ch !== 'all' && ch !== 'tiktok_shop' && ch !== 'shopee_shop')) {
        setSelectedChannels(['all'])
      }
    }
  }, [isSSOnlineSelected])

  // ─── Hasil dari server ───
  const availableChannels = report?.availableChannels ?? []
  const EMPTY_ANALYTICS = {
    completedCount: 0, paymentBreakdown: {}, bestSellers: [], bestSellersPdf: [], categoryData: [],
    totalOrders: 0, buyOneGetOneTransactions: 0, buyOneGetOneGiftUnits: 0, successRate: 0, cancelledCount: 0,
    grossRevenue: 0, totalDeductions: 0, totalPlatformSubsidy: 0, netRevenue: 0, totalHPP: 0, grossProfit: 0,
    totalCommission: 0, isCommissionEstimated: false, netDisbursement: 0, realGrossProfit: 0,
    biayaXendit: 0, biayaXenditEstimasi: 0, jumlahPesananEstimasiXendit: 0, biayaXenditPeriode: '', biayaXenditDiunggah: '',
    totalSettlement: 0, totalSettlementGross: 0, settlementRate: 0, settlementGrossRate: 0, totalRealAdmin: 0, settlementDateRange: '', settlementLastUpdate: '', hasSettlementData: false,
  }
  const analytics = report?.analytics ?? EMPTY_ANALYTICS
  const shifts: ShiftRow[] = report?.shifts ?? []
  const hasOrders = (report?.orderCount ?? 0) > 0

  const selectedOutletName = selectedOutlets.includes('all') 
      ? 'Semua Cabang' 
      : selectedOutlets.map(id => (id === 'ss-online' ? 'SS Online' : outlets.find(o => o.id === id)?.name)).filter(Boolean).join(', ') || 'Cabang Tidak Ditemukan'

  const PAYMENT_META: Record<string, { label: string; color: string; bg: string; icon: any }> = {
    cash: { label: 'Tunai', color: '#10b981', bg: 'bg-emerald-50', icon: Banknote },
    qris: { label: 'QRIS', color: '#3b82f6', bg: 'bg-blue-50', icon: QrCode },
    card: { label: 'Kartu', color: '#8b5cf6', bg: 'bg-purple-50', icon: CreditCard },
    unknown: { label: 'Lainnya', color: '#6b7280', bg: 'bg-gray-50', icon: Package },
  }

  const availablePaymentMethods = report?.availablePaymentMethods ?? []

  // Tabel transaksi: difilter, dicari, dan dipotong per halaman di server.
  const paginatedData = report?.table.rows ?? []
  const filteredTableCount = report?.table.total ?? 0
  const tableFooter = report?.table.footer ?? { totalGross: 0, totalNet: 0, totalOfflineDiscount: 0, totalAppSubsidy: 0, totalMerchantDeductions: 0, totalPlatformSubsidy: 0, totalEcommerceDiscount: 0, totalItems: 0 }
  const totalPages = report?.table.totalPages ?? 0

  // Item Breakdown (Rekap) — dihitung di server dari seluruh hasil filter tabel.
  const itemBreakdownData = report?.itemBreakdown ?? []

  const [itemBreakdownSearch, setItemBreakdownSearch] = useState('')
  const [itemBreakdownFilter, setItemBreakdownFilter] = useState('all')
  const [itemBreakdownSortColumn, setItemBreakdownSortColumn] = useState<'name' | 'groupLabel' | 'qty' | 'grossRevenue'>('qty')
  const [itemBreakdownSortDirection, setItemBreakdownSortDirection] = useState<'asc' | 'desc'>('desc')

  const filteredItemBreakdownData = useMemo(() => {
    let result = itemBreakdownData
    if (itemBreakdownFilter !== 'all') {
      result = result.filter(item => item.groupLabel === itemBreakdownFilter)
    }
    if (itemBreakdownSearch) {
      const q = itemBreakdownSearch.toLowerCase()
      result = result.filter(item => item.name.toLowerCase().includes(q) || item.groupLabel.toLowerCase().includes(q))
    }
    
    result = [...result].sort((a, b) => {
      let valA = a[itemBreakdownSortColumn]
      let valB = b[itemBreakdownSortColumn]
      
      if (typeof valA === 'string' && typeof valB === 'string') {
        return itemBreakdownSortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA)
      } else {
        return itemBreakdownSortDirection === 'asc' ? (valA as number) - (valB as number) : (valB as number) - (valA as number)
      }
    })
    
    return result
  }, [itemBreakdownData, itemBreakdownFilter, itemBreakdownSearch, itemBreakdownSortColumn, itemBreakdownSortDirection])

  const itemBreakdownFooter = useMemo(() => {
    let totalQty = 0
    let totalHpp = 0
    let totalGross = 0
    for (let i = 0; i < filteredItemBreakdownData.length; i++) {
      const curr = filteredItemBreakdownData[i]
      totalQty += curr.qty
      totalHpp += curr.totalHpp
      totalGross += curr.grossRevenue
    }
    return { totalQty, totalHpp, totalGross }
  }, [filteredItemBreakdownData])

  const [itemBreakdownPage, setItemBreakdownPage] = useState(1)
  const paginatedItemBreakdown = filteredItemBreakdownData.slice((itemBreakdownPage - 1) * itemsPerPage, itemBreakdownPage * itemsPerPage)
  const totalItemBreakdownPages = Math.ceil(filteredItemBreakdownData.length / itemsPerPage)

  const toggleItemBreakdownSort = (col: 'name' | 'groupLabel' | 'qty' | 'grossRevenue') => {
    if (itemBreakdownSortColumn === col) {
      setItemBreakdownSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')
    } else {
      setItemBreakdownSortColumn(col)
      setItemBreakdownSortDirection('desc')
    }
  }

  const renderItemBreakdownSortIcon = (col: 'name' | 'groupLabel' | 'qty' | 'grossRevenue') => {
    if (itemBreakdownSortColumn !== col) return <ChevronDown className="w-4 h-4 opacity-0 group-hover:opacity-30 transition-opacity" />
    return itemBreakdownSortDirection === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
  }
  // Ekspor PDF & Excel: data per outlet × channel × menu dihitung di server
  // (lib/posReport/ekspor, rumus sama dengan kartu KPI) dan baru diminta saat
  // tombol ditekan. Pustaka PDF/Excel dimuat dinamis agar halaman tetap ringan.
  // Snapshot ekspor disimpan per (filter, report.fetchedAt) agar unduhan PDF &
  // Excel dari tampilan yang sama selalu mengeluarkan angka yang 100% identik.
  const [exporting, setExporting] = useState<null | 'pdf' | 'excel' | 'historyPdf' | 'historyExcel'>(null)
  const exportSnapshotRef = useRef<{ key: string; data: any; histori?: any } | null>(null)
  const historySnapshotRef = useRef<{ key: string; mode: 'pdf' | 'excel'; data: any } | null>(null)

  const exportChannelLabel = () => {
    if (selectedChannels.includes('all')) return isSSOnlineSelected ? 'Semua Platform' : 'Semua Channel'
    return selectedChannels
      .map(ch => ch === 'food_apps' ? 'Semua Food Apps' : ch === 'tiktok_shop' ? 'TikTok Seller' : ch === 'shopee_shop' ? 'Shopee Seller' : (availableChannels.find(c => c.key === ch)?.label || ch))
      .join(', ')
  }

  const downloadExport = async (jenis: 'pdf' | 'excel') => {
    if (!reportRequest || exporting) return
    setExporting(jenis)
    try {
      const ctx = { cabang: selectedOutletName, channel: exportChannelLabel() }
      const snapKey = JSON.stringify([
        reportRequest.from,
        reportRequest.to,
        reportRequest.outlets,
        reportRequest.channels,
        reportRequest.isPawoonVisible,
        report?.fetchedAt ?? '',
      ])
      const cached = exportSnapshotRef.current?.key === snapKey ? exportSnapshotRef.current : null

      if (jenis === 'pdf') {
        let data = cached?.data
        if (!data) {
          data = await getPosReportExport(reportRequest)
          if (data) exportSnapshotRef.current = { key: snapKey, data }
        }
        if (!data || data.total.trx === 0) {
          alert('Tidak ada transaksi selesai pada filter ini.')
          return
        }
        const { buatPdfLaporan } = await import('@/lib/posReport/eksporPdf')
        await buatPdfLaporan(data, ctx)
      } else {
        let data = cached?.data
        let histori = cached?.histori
        if (!data || !histori) {
          const bundle = await getPosReportExport({
            ...reportRequest,
            includeHistory: true,
          })
          if (bundle) {
            const { histori: bundleHistori, ...bundleReport } = bundle as any
            data = bundleReport
            histori = bundleHistori
            exportSnapshotRef.current = { key: snapKey, data, histori }
          }
        }
        if (!data || data.total.trx === 0) {
          alert('Tidak ada transaksi selesai pada filter ini.')
          return
        }
        const { buatExcelLaporan } = await import('@/lib/posReport/eksporExcel')
        await buatExcelLaporan(data, ctx, histori)
      }
    } catch (err) {
      console.error('export error:', err)
      alert('Gagal menyiapkan file ekspor. Coba lagi sebentar.')
    } finally {
      setExporting(null)
    }
  }

  const downloadHistory = async (jenis: 'pdf' | 'excel') => {
    if (!reportRequest || exporting) return
    setExporting(jenis === 'pdf' ? 'historyPdf' : 'historyExcel')
    try {
      const activeSearch = searchQuery.trim()
      const snapKey = JSON.stringify([
        reportRequest.from,
        reportRequest.to,
        reportRequest.outlets,
        reportRequest.channels,
        reportRequest.paymentMethod,
        reportRequest.receiptFilter,
        reportRequest.xenditFilter,
        activeSearch,
        reportRequest.isPawoonVisible,
        report?.fetchedAt ?? '',
      ])
      const cached = historySnapshotRef.current?.key === snapKey ? historySnapshotRef.current : null
      let data: any = null
      if (cached) {
        if (cached.mode === jenis || (cached.mode === 'pdf' && jenis === 'excel' && !cached.data?.truncated)) {
          data = cached.data
        } else if (cached.mode === 'excel' && jenis === 'pdf' && cached.data) {
          const { MAX_HISTORI_PDF_ROWS } = await import('@/lib/posReport/eksporHistori')
          const rows = cached.data.rows.slice(0, MAX_HISTORI_PDF_ROWS)
          data = { ...cached.data, rows, truncated: cached.data.totalMatching > rows.length }
        }
      }
      if (!data) {
        data = await getPosTransactionHistoryExport({
          ...reportRequest,
          search: activeSearch,
          exportMode: jenis,
        })
        if (data && (!cached || jenis === 'excel')) {
          historySnapshotRef.current = { key: snapKey, mode: jenis, data }
        }
      }
      if (!data || data.totalMatching === 0) {
        alert('Tidak ada transaksi yang cocok dengan filter ini.')
        return
      }
      const paymentLabel =
        selectedPaymentMethod === 'all'
          ? 'Semua Metode Bayar'
          : availablePaymentMethods.find((m) => m.key === selectedPaymentMethod)?.label || selectedPaymentMethod.toUpperCase()
      const ctx = {
        cabang: selectedOutletName,
        channel: exportChannelLabel(),
        paymentLabel,
        receiptLabel: isSSOnlineSelected ? '-' : RECEIPT_FILTER_LABEL[selectedReceiptFilter],
        search: activeSearch,
        multiOutlet: selectedOutlets.includes('all') || selectedOutlets.length > 1,
      }
      if (jenis === 'pdf') {
        const { buatPdfHistoriTransaksi } = await import('@/lib/posReport/eksporHistoriPdf')
        await buatPdfHistoriTransaksi(data, ctx)
      } else {
        const { buatExcelHistoriTransaksi } = await import('@/lib/posReport/eksporExcel')
        await buatExcelHistoriTransaksi(data, ctx)
      }
    } catch (err) {
      console.error(`history ${jenis} export error:`, err)
      alert(`Gagal menyiapkan ${jenis === 'pdf' ? 'PDF' : 'Excel'} histori transaksi. Coba lagi sebentar.`)
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="space-y-8 pb-12 animate-fade-in" id="report-content">

      {/* ── Header Web (Hidden on Print) ── */}
      <div className="no-print flex flex-col xl:flex-row items-start xl:items-center justify-between gap-5 bg-white p-6 sm:p-8 rounded-[2rem] shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100/80">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-3">
              <FileText className="w-7 h-7 text-amber-500" />
              Laporan & Analitik Detail
            </h1>
            <p className="text-gray-500 text-sm mt-1 flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block"></span>
              Menampilkan data untuk: <strong className="text-gray-900">{selectedOutletName}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {initialOutlets.length > 1 && (
              <MultiSelectDropdown
                icon={Store}
                options={[
                  ...(ssOnlineTampilDiPeriode(dateStrRange.from)
                    ? [{ id: 'ss-online', name: 'SS Online (Semua Channel) · Tutup 30 Nov' }]
                    : []),
                  ...physicalOutlets.map(o => ({ id: o.id, name: o.name }))
                ]}
                selectedIds={branchFilterValue}
                onChange={setSelectedOutlets}
                allLabel="Semua Cabang"
              />
            )}

            <MultiSelectDropdown
              options={
                isSSOnlineSelected
                  ? [
                      { id: 'tiktok_shop', name: 'TikTok Seller' },
                      { id: 'shopee_shop', name: 'Shopee Seller' }
                    ]
                  : [
                      { id: 'food_apps', name: 'Semua Food Apps' },
                      ...availableChannels.map(ch => ({ id: ch.key, name: ch.label }))
                    ]
              }
              selectedIds={selectedChannels}
              onChange={setSelectedChannels}
              allLabel={isSSOnlineSelected ? 'Semua Platform' : 'Semua Channel'}
            />

            <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full xl:w-auto">
              <button
                onClick={() => setShowRangePicker(!showRangePicker)}
                className="w-full sm:w-auto flex items-center justify-between gap-2 bg-white border border-gray-200 hover:border-gray-300 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 transition-all shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-500" />
                  {RANGE_LABELS[range]}
                </div>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showRangePicker ? 'rotate-180' : ''}`} />
              </button>

              {range === 'custom' && (
                <div className="flex flex-col sm:flex-row items-center gap-2 text-sm bg-gray-50 px-3 py-2.5 rounded-xl border border-gray-200">
                  <input type="date" value={customStartDate} onChange={e => setCustomStartDate(e.target.value)} className="w-full sm:w-auto bg-transparent outline-none font-medium text-gray-700"/>
                  <span className="hidden sm:inline">-</span>
                  <span className="sm:hidden text-gray-400 text-xs">sampai</span>
                  <input type="date" value={customEndDate} onChange={e => setCustomEndDate(e.target.value)} className="w-full sm:w-auto bg-transparent outline-none font-medium text-gray-700"/>
                </div>
              )}

              {showRangePicker && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowRangePicker(false)} />
                  <div className="absolute left-0 top-full mt-2 bg-white border border-gray-100 rounded-2xl shadow-xl py-2 z-50 w-48 animate-fade-in">
                    {(Object.keys(RANGE_LABELS) as DateRangeType[]).map((r) => (
                      <button
                        key={r}
                        onClick={() => { setRange(r); setShowRangePicker(false) }}
                        className={`w-full text-left px-4 py-2.5 text-sm transition-colors
                          ${range === r ? 'bg-amber-50 text-amber-700 font-bold' : 'text-gray-600 hover:bg-gray-50'}`}
                      >
                        {RANGE_LABELS[r]}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>



            {initialOutlets.length > 1 && (
              <>
                <button
                  onClick={() => downloadExport('excel')}
                  disabled={!hasOrders || !!exporting}
                  className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm shadow-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  title="Unduh Excel (.xlsx): ringkasan, per outlet, channel, menu & histori detail transaksi — berwarna, bisa difilter"
                >
                  {exporting === 'excel' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                  <span>{exporting === 'excel' ? 'Menyiapkan…' : 'Excel'}</span>
                </button>

                <button
                  onClick={() => downloadExport('pdf')}
                  disabled={!hasOrders || !!exporting}
                  className="flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm shadow-rose-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  title="Unduh PDF: ringkasan KPI, per outlet, channel, tren harian, menu terlaris & rincian tiap outlet"
                >
                  {exporting === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                  <span>{exporting === 'pdf' ? 'Menyiapkan…' : 'PDF'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Status Sinkronisasi / Last Updated */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2.5 -mt-4 mb-2 text-xs">
          <div className="flex items-center gap-2">
            {isPast ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200/80 font-bold text-[11px] shadow-2xs">
                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>Terakhir diperbarui: <strong>{formatLastUpdated(lastUpdated)}</strong> (Data Lampau Tersimpan)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200/80 font-bold text-[11px] shadow-2xs">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span>Live Realtime · Sinkronisasi POS: <strong>{formatLastUpdated(lastUpdated)}</strong></span>
              </span>
            )}
          </div>
          <button
            onClick={async () => {
              // Buang cache tanggal yang sedang dilihat, lalu hitung ulang dari database.
              if (dateStrRange.from && dateStrRange.to) {
                try { await refreshPosReportRange(dateStrRange.from, dateStrRange.to) } catch { /* tetap muat ulang */ }
              }
              fetchOrders()
            }}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-suka-brown hover:text-suka-ink bg-white hover:bg-suka-gray-50 border border-suka-gray-200 rounded-xl transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
            title="Muat ulang data transaksi dari database"
          >
            <RefreshCw className={`w-3 h-3 text-suka-orange ${refreshing ? 'animate-spin' : ''}`} />
            <span>Segarkan Data</span>
          </button>
        </div>
      

      {/* ── Header Print (Only Visible on Print) ── */}
      <div className="hidden print:flex bg-white py-4 mb-6 border-b-2 border-gray-900 items-start justify-between">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
            <FileText className="w-8 h-8 text-amber-500" />
            Laporan Analitik Performa
          </h1>
          <p className="text-gray-900 text-sm mt-2 font-bold">Generated by Enterprise POS System</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold text-gray-900 uppercase tracking-widest mb-1">Informasi Laporan</p>
          <p className="text-base font-bold text-gray-900">Cabang: <span className="text-gray-900">{selectedOutletName}</span></p>
          <p className="text-sm font-bold text-gray-900">Periode: {RANGE_LABELS[range]}</p>
        </div>
      </div>

      {reportError && (
        <div className="no-print -mt-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center justify-between gap-3">
          <span>{reportError}</span>
          <button onClick={() => fetchOrders()} className="shrink-0 px-3 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer">Coba lagi</button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
          {[1,2,3].map(i => <div key={i} className="card h-28 animate-pulse bg-gray-50" />)}
        </div>
      ) : (
        <>
          {/* ── 4 KPI Cards (Alur Kas & Potongan Platform + Profitabilitas P&L) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 xl:gap-5">
            {/* 1. Gross Revenue — omzet SEBELUM potongan (net + promo/diskon). */}
            <div className="bg-gradient-to-br from-amber-400 to-amber-600 text-white p-5 sm:p-6 rounded-3xl shadow-lg shadow-amber-500/20 relative overflow-hidden flex flex-col justify-between group hover:-translate-y-1 transition-transform duration-300">
              <div className="absolute -top-8 -right-8 w-40 h-40 bg-white/20 rounded-full blur-2xl group-hover:scale-110 transition-transform duration-500" />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-white/90 uppercase tracking-widest mb-1.5">Gross Revenue</p>
                  <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full backdrop-blur-xs">Omset Kotor</span>
                </div>
                <p className="text-2xl sm:text-3xl font-black mt-1 tracking-tight leading-tight tabular-nums">{formatRupiah(analytics.grossRevenue)}</p>
                <p className="text-[11px] text-white/80 mt-2.5 font-medium leading-relaxed">
                  {isSSOnlineSelected
                    ? 'Total omset produk (Subtotal setelah diskon penjual)'
                    : 'Total nilai omzet kotor sebelum diskon promo & potongan aplikasi'}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 flex-wrap text-[11px] text-white/80 font-medium">
                  <span>{analytics.totalOrders.toLocaleString('id-ID')} pesanan selesai</span>
                </div>
              </div>
            </div>

            {/* 2. Admin Fee (Gabungan Diskon Promo Resto & Komisi Platform) */}
            <div className="bg-gradient-to-br from-rose-500 to-rose-700 text-white p-5 sm:p-6 rounded-3xl shadow-lg shadow-rose-500/20 relative flex flex-col justify-between group hover:-translate-y-1 transition-transform duration-300">
              <div className="absolute inset-0 overflow-hidden rounded-3xl pointer-events-none">
                <div className="absolute -top-8 -right-8 w-40 h-40 bg-white/20 rounded-full blur-2xl group-hover:scale-110 transition-transform duration-500" />
              </div>
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-bold text-white/90 uppercase tracking-widest">
                      Admin Fee
                    </p>
                    <AdminFeeBreakdownTooltip
                      selectedChannels={selectedChannels}
                      analytics={analytics}
                      isPosKasirOnly={isPosKasirOnly}
                    />
                  </div>
                  <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full backdrop-blur-xs shrink-0">
                    {(analytics.totalRealAdmin ?? 0) > 0 ? '✓ Settlement' : isPosKasirOnly ? '0% Kasir' : isWebsiteOnly ? 'Promo & Xendit' : 'Promo & Komisi'}
                  </span>
                </div>
                <p className="text-2xl sm:text-3xl font-black mt-1 tracking-tight leading-tight tabular-nums">
                  {formatRupiah(analytics.totalAdminFee ?? (analytics.totalDeductions + (analytics.totalCommission ?? 0)))}
                </p>
                <p className="text-[11px] text-white/80 mt-2.5 font-medium leading-relaxed">
                  {isSSOnlineSelected
                    ? 'Total voucher diskon penjual, komisi marketplace & biaya layanan'
                    : isPosKasirOnly
                      ? 'Total diskon kasir offline di outlet'
                      : isWebsiteOnly
                        ? 'Total potongan: Diskon Promo + Biaya Xendit (payment gateway website)'
                        : 'Total potongan: Diskon Promo Resto + Komisi Platform Aplikasi'}
                </p>

                {/* Sub-rincian promo vs komisi */}
                {!isPosKasirOnly && (
                  <div className="mt-3 pt-2.5 border-t border-white/20 flex flex-col gap-1 text-[11px] text-white/90 font-medium">
                    {(analytics.totalDeductions ?? 0) > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-white/75">Diskon Promo:</span>
                        <span className="font-bold">{formatRupiah(analytics.totalDeductions)}</span>
                      </div>
                    )}
                    {!isWebsiteOnly && (
                      <div className="flex justify-between items-center">
                        <span className="text-white/75">Komisi Platform:</span>
                        <span className="font-bold">
                          {(analytics.totalCommission ?? 0) > 0
                            ? formatRupiah(analytics.totalCommission)
                            : 'Belum di-upload'}
                        </span>
                      </div>
                    )}
                    {/* Biaya Xendit dipecah: yang sudah pasti dari file Balance History vs perkiraan
                        tarif untuk pesanan yang pembayarannya belum ada di file yang diunggah. */}
                    {(analytics.biayaXendit ?? 0) - (analytics.biayaXenditEstimasi ?? 0) > 0 && (
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-white/75">Biaya Xendit:</span>
                        <span className="font-bold">{formatRupiah((analytics.biayaXendit ?? 0) - (analytics.biayaXenditEstimasi ?? 0))}</span>
                      </div>
                    )}
                    {(analytics.biayaXenditEstimasi ?? 0) > 0 && (
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-white/75 leading-snug">
                          Biaya Xendit sementara:
                          <span className="block text-[10px] text-white/70">
                            {analytics.jumlahPesananEstimasiXendit} pesanan, menunggu laporan Xendit
                          </span>
                        </span>
                        <span className="font-bold">{formatRupiah(analytics.biayaXenditEstimasi)}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap text-[10px]">
                  {analytics.settlementDateRange ? (
                    <div className="flex flex-col gap-1">
                      <span className="text-white/90 font-medium bg-white/15 px-2.5 py-0.5 rounded-full flex items-center gap-1.5 w-fit">
                        <Calendar className="w-3 h-3" />
                        Periode: {analytics.settlementDateRange}
                      </span>
                      {analytics.settlementLastUpdate && (
                        <span className="text-white/85 text-[9.5px] ml-1 flex items-center gap-1 font-medium">
                          <Clock className="w-2.5 h-2.5" />
                          Last Update: {analytics.settlementLastUpdate}
                        </span>
                      )}
                    </div>
                  ) : analytics.biayaXenditPeriode ? (
                    <div className="flex flex-col gap-1">
                      <span className="text-white/90 font-medium bg-white/15 px-2.5 py-0.5 rounded-full flex items-center gap-1.5 w-fit">
                        <Calendar className="w-3 h-3" />
                        Periode Xendit: {analytics.biayaXenditPeriode}
                      </span>
                      {analytics.biayaXenditDiunggah && (
                        <span className="text-white/85 text-[9.5px] ml-1 flex items-center gap-1 font-medium">
                          <Clock className="w-2.5 h-2.5" />
                          Last Update: {analytics.biayaXenditDiunggah}
                        </span>
                      )}
                    </div>
                  ) : (analytics.totalCommission ?? 0) === 0 && (analytics.estimatedCommission ?? 0) > 0 ? (
                    <span className="text-white/75 italic">
                      * Est. komisi: {formatRupiah(analytics.estimatedCommission)}
                    </span>
                  ) : null}
                  <Link
                    href="/dashboard/platform-settlement"
                    className="no-print inline-flex items-center gap-1 text-[10px] text-white/90 hover:text-white underline underline-offset-2 ml-auto font-medium"
                    title="Upload file settlement GoBiz/Grab/Shopee/TikTok"
                  >
                    Upload Settlement ↗
                  </Link>
                </div>
              </div>
            </div>


            {/* 3. Total COGS (HPP Bahan Baku) — WAJIB TETAP ADA */}
            <div className="bg-gradient-to-br from-slate-600 to-slate-800 text-white p-5 sm:p-6 rounded-3xl shadow-lg shadow-slate-600/20 relative overflow-hidden flex flex-col justify-between group hover:-translate-y-1 transition-transform duration-300">
              <div className="absolute -top-8 -right-8 w-40 h-40 bg-white/20 rounded-full blur-2xl group-hover:scale-110 transition-transform duration-500" />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-white/90 uppercase tracking-widest mb-1.5">Total COGS (HPP)</p>
                  <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full backdrop-blur-xs">Modal Bahan</span>
                </div>
                <p className="text-2xl sm:text-3xl font-black mt-1 tracking-tight leading-tight tabular-nums">{formatRupiah(analytics.totalHPP)}</p>
                <p className="text-[11px] text-white/80 mt-2.5 font-medium leading-relaxed">
                  {isSSOnlineSelected
                    ? 'Modal bahan dasar (Tarif HPP khusus SS Online)'
                    : 'Total beban modal bahan dasar (HPP Resep)'}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 flex-wrap text-[11px] text-white/80 font-medium">
                  {analytics.grossRevenue > 0 && (
                    <span>
                      {((analytics.totalHPP / analytics.grossRevenue) * 100).toFixed(1)}% dari Gross Revenue
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 4. Gross Profit (Laba Kotor) — WAJIB TETAP ADA */}
            <div className="bg-gradient-to-br from-emerald-500 to-emerald-700 text-white p-5 sm:p-6 rounded-3xl shadow-lg shadow-emerald-500/20 relative overflow-hidden flex flex-col justify-between group hover:-translate-y-1 transition-transform duration-300">
              <div className="absolute -top-8 -right-8 w-40 h-40 bg-white/20 rounded-full blur-2xl group-hover:scale-110 transition-transform duration-500" />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-white/90 uppercase tracking-widest mb-1.5">Gross Profit</p>
                  <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full backdrop-blur-xs">Laba Kotor</span>
                </div>
                <p className="text-2xl sm:text-3xl font-black mt-1 tracking-tight leading-tight tabular-nums">
                  {formatRupiah(analytics.realGrossProfit ?? analytics.grossProfit)}
                </p>
                <p className="text-[11px] text-white/80 mt-2.5 font-medium leading-relaxed">
                  Laba kotor setelah HPP & Admin Fee
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 flex-wrap text-[11px] text-white/80 font-medium">
                  {analytics.grossRevenue > 0 && (
                    <span>
                      {(((analytics.realGrossProfit ?? analytics.grossProfit) / analytics.grossRevenue) * 100).toFixed(1)}% Gross Margin
                    </span>
                  )}
                  {analytics.grossRevenue > 0 && (analytics.netDisbursement ?? 0) > 0 && (
                    <span className="text-[10px] text-white/75">
                      ({(((analytics.realGrossProfit ?? analytics.grossProfit) / (analytics.netDisbursement ?? 1)) * 100).toFixed(1)}% kas masuk)
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Catatan Edukasi Siklus Settlement TikTok Go T+4 */}
          {selectedChannels.some(c => c === 'tiktokgo' || c === 'tiktok') && (
            <div className="mt-4 p-4 rounded-2xl bg-indigo-50/80 border border-indigo-100 flex items-start gap-3 text-xs text-indigo-950 shadow-2xs">
              <Clock className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-indigo-900">
                  Catatan Siklus Settlement TikTok Go (T+4 Hari Kerja)
                </p>
                <p className="text-indigo-800 leading-relaxed">
                  Siklus pencairan voucher TikTok Go membutuhkan waktu <strong>4 hari kerja perbankan</strong> (Sabtu, Minggu, dan hari libur tidak dihitung). Transaksi akhir bulan (29–30 September 2026) akan tuntas cair pada <strong>Selasa sore, 6 Oktober 2026</strong>. Silakan tarik ulang file settlement dari TikTok Seller Center pada <strong>Rabu, 7 Oktober 2026</strong> agar angka rekonsiliasi menjadi <strong>100% tuntas</strong>.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Success vs Failure Rate */}
            <div className="card bg-white p-6 sm:p-8 rounded-[2rem] shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100/80">
              <h2 className="font-bold text-gray-900 text-lg mb-1">Status Transaksi</h2>
              <p className="text-gray-400 print-dark-text text-xs mb-5">Pesanan Lunas vs Batal</p>

              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-xl border border-emerald-100">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                    <div>
                      <p className="text-sm font-bold text-emerald-800">Selesai</p>
                      <p className="text-[10px] text-emerald-600 font-medium">Pembayaran sukses</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-emerald-700 text-lg">{analytics.completedCount}</p>
                    <p className="text-[10px] font-bold text-emerald-600">{analytics.successRate}%</p>
                  </div>
                </div>

                <div className="flex items-center justify-between p-3 bg-red-50 rounded-xl border border-red-100">
                  <div className="flex items-center gap-3">
                    <XCircle className="w-6 h-6 text-red-500" />
                    <div>
                      <p className="text-sm font-bold text-red-800">Dibatalkan</p>
                      <p className="text-[10px] text-red-600 font-medium">Kadaluarsa / Batal Kasir</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-red-700 text-lg">{analytics.cancelledCount}</p>
                    <p className="text-[10px] font-bold text-red-600">{100 - analytics.successRate}%</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Total Items Sold */}
            <div className="card bg-white p-6 sm:p-8 rounded-[2rem] shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100/80 flex flex-col">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="font-bold text-gray-900 text-lg mb-1">Kinerja Penjualan</h2>
                  <p className="text-gray-400 print-dark-text text-xs">Total item produk terjual</p>
                </div>
                <div className="w-10 h-10 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center">
                  <Package className="w-5 h-5" />
                </div>
              </div>
              
              <div className="flex-1 flex flex-col justify-center items-center py-8 mt-2 bg-gradient-to-b from-gray-50/50 to-white rounded-2xl border border-gray-100/50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.01)]">
                <span className="text-[5.5rem] leading-none font-black text-gray-900 tracking-tighter drop-shadow-sm mb-2">
                  {analytics.categoryData.reduce((sum, item) => sum + item.value, 0)}
                </span>
                <span className="text-amber-500 font-bold uppercase tracking-[0.2em] text-[10px] bg-amber-50 px-3 py-1 rounded-full">
                  Item Terjual
                </span>
              </div>
            </div>

            {/* Payment Method Breakdown */}
            <div className="card bg-white p-6 sm:p-8 rounded-[2rem] shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100/80">
              <h2 className="font-bold text-gray-900 text-lg mb-1">Distribusi Pembayaran</h2>
              <p className="text-gray-400 print-dark-text text-xs mb-5">Rincian per metode bayar</p>

              {Object.keys(analytics.paymentBreakdown).length === 0 ? (
                <div className="h-32 flex items-center justify-center text-gray-400 text-sm">
                  Belum ada data
                </div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(analytics.paymentBreakdown)
                    .sort((a, b) => b[1].count - a[1].count)
                    .map(([method, data]) => {
                      const meta = PAYMENT_META[method] || PAYMENT_META.unknown
                      const Icon = meta.icon
                      const pct = analytics.totalOrders > 0 ? Math.round((data.count / analytics.totalOrders) * 100) : 0
                      return (
                        <div key={method}>
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2.5">
                              <div className={`w-8 h-8 ${meta.bg} rounded-xl flex items-center justify-center`}>
                                <Icon className="w-4 h-4" style={{ color: meta.color }} />
                              </div>
                              <div>
                                <p className="text-sm font-bold text-gray-800">{meta.label}</p>
                                <p className="text-[10px] text-gray-400">{data.count} pesanan</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-bold text-gray-900">{pct}%</p>
                              <p className="text-[10px] text-gray-400">{formatRupiah(data.revenue)}</p>
                            </div>
                          </div>
                          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${pct}%`, backgroundColor: meta.color }}
                            />
                          </div>
                        </div>
                      )
                    })}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6">
            {/* ── Best Sellers (Collapsible) ── */}
            <div className="card bg-white p-6 sm:p-8 rounded-[2rem] shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100/80">
              <button
                type="button"
                onClick={() => setIsBestSellersCollapsed(prev => !prev)}
                aria-expanded={!isBestSellersCollapsed}
                className={`w-full flex items-center justify-between gap-3 text-left group ${isBestSellersCollapsed ? '' : 'mb-5'}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Award className="w-5 h-5 text-amber-500 flex-shrink-0" />
                  <h2 className="font-bold text-gray-900 text-lg">Item Yang Terjual</h2>
                  {analytics.bestSellers.length > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
                      {analytics.bestSellers.length} item
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-500 bg-gray-50 group-hover:bg-gray-100 group-hover:text-gray-700 transition-colors print:hidden flex-shrink-0">
                  {isBestSellersCollapsed ? 'Tampilkan' : 'Sembunyikan'}
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isBestSellersCollapsed ? '' : 'rotate-180'}`} />
                </span>
              </button>

              {!isBestSellersCollapsed && (
                analytics.bestSellers.length === 0 ? (
                  <div className="py-8 text-center text-gray-400 text-sm">Belum ada data penjualan</div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                      {(showAllBestSellers
                        ? analytics.bestSellers
                        : analytics.bestSellers.slice(0, BEST_SELLERS_PREVIEW_COUNT)
                      ).map((item, idx) => {
                        const maxQty = analytics.bestSellers[0].qty
                        const pct = (item.qty / maxQty) * 100
                        const medals = ['🥇', '🥈', '🥉']
                        const isBogo = Boolean((item as any).isBogo) || item.name.startsWith('[BOGO] ')
                        const displayName = isBogo ? item.name.replace(/^\[BOGO\]\s*/i, '') : item.name
                        return (
                          <div key={item.name} className="group">
                            <div className="flex items-center gap-3 mb-1.5">
                              <span className="w-6 text-center text-sm">
                                {idx < 3 ? medals[idx] : <span className="text-gray-400 font-bold text-xs">#{idx + 1}</span>}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    {isBogo && (
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-extrabold tracking-wide bg-orange-100 text-orange-800 border border-orange-200 flex-shrink-0">
                                        BOGO
                                      </span>
                                    )}
                                    <p className="text-sm font-semibold text-gray-800 truncate uppercase">{displayName}</p>
                                  </div>
                                  <div className="flex items-center gap-3 flex-shrink-0 ml-2">
                                    <span className="text-xs text-gray-500 font-medium">{item.qty} terjual</span>
                                    <span className="text-xs font-bold text-gray-900">{formatRupiah(item.revenue)}</span>
                                  </div>
                                </div>
                                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mt-1">
                                  <div
                                    className={`h-full rounded-full bg-gradient-to-r ${isBogo ? 'from-orange-500 to-rose-400' : 'from-amber-400 to-orange-400'} transition-all duration-500`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    {analytics.bestSellers.length > BEST_SELLERS_PREVIEW_COUNT && (
                      <div className="mt-5 pt-4 border-t border-gray-100 flex justify-center print:hidden">
                        <button
                          type="button"
                          onClick={() => setShowAllBestSellers(prev => !prev)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 transition-colors"
                        >
                          {showAllBestSellers ? (
                            <>
                              Tampilkan Top {BEST_SELLERS_PREVIEW_COUNT} saja
                              <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              Lihat semua (+{analytics.bestSellers.length - BEST_SELLERS_PREVIEW_COUNT} item lainnya)
                              <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </>
                )
              )}
            </div>
          </div>
          

          
          {/* Advanced Data Table Transaksi */}
          <div className="card bg-white p-6 sm:p-8 rounded-[2rem] shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100/80 mt-6 overflow-hidden no-print">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4 border-b border-gray-100/80 pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-bold text-gray-900 text-lg">Histori Transaksi Detail</h2>
                  {!selectedChannels.includes('all') && (
                    <button
                      type="button"
                      onClick={() => { setSelectedChannels(['all']); setCurrentPage(1); }}
                      className="inline-flex items-center gap-1.5 text-xs bg-amber-100 hover:bg-amber-200 text-amber-800 font-semibold px-2.5 py-1 rounded-full transition-all shadow-xs cursor-pointer"
                      title="Klik untuk hapus filter sumber"
                    >
                      <span>Sumber: <strong className="font-bold">{selectedChannels.map(ch => ch === 'food_apps' ? 'Semua Food Apps' : (isSSOnlineSelected ? (ch === 'tiktok_shop' ? 'TikTok Seller' : ch === 'shopee_shop' ? 'Shopee Seller' : ch) : (availableChannels.find(c => c.key === ch)?.label || ch))).join(', ')}</strong></span>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {!isSSOnlineSelected && selectedPaymentMethod !== 'all' && (
                    <button
                      type="button"
                      onClick={() => { setSelectedPaymentMethod('all'); setCurrentPage(1); }}
                      className="inline-flex items-center gap-1.5 text-xs bg-blue-100 hover:bg-blue-200 text-blue-800 font-semibold px-2.5 py-1 rounded-full transition-all shadow-xs cursor-pointer"
                      title="Klik untuk hapus filter metode bayar"
                    >
                      <span>Metode: <strong className="font-bold">{availablePaymentMethods.find(m => m.key === selectedPaymentMethod)?.label || selectedPaymentMethod.toUpperCase()}</strong></span>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {!isSSOnlineSelected && selectedReceiptFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => { setSelectedReceiptFilter('all'); setCurrentPage(1); }}
                      className="inline-flex items-center gap-1.5 text-xs bg-rose-100 hover:bg-rose-200 text-rose-800 font-semibold px-2.5 py-1 rounded-full transition-all shadow-xs cursor-pointer"
                      title="Klik untuk hapus filter status struk"
                    >
                      <span>Struk: <strong className="font-bold">{RECEIPT_FILTER_LABEL[selectedReceiptFilter]}</strong></span>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {tampilFilterXendit && selectedXenditFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => { setSelectedXenditFilter('all'); setCurrentPage(1); }}
                      className="inline-flex items-center gap-1.5 text-xs bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-semibold px-2.5 py-1 rounded-full transition-all shadow-xs cursor-pointer"
                      title="Klik untuk hapus filter status Xendit"
                    >
                      <span>Xendit: <strong className="font-bold">{XENDIT_FILTER_LABEL[selectedXenditFilter]}</strong></span>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-gray-400 text-xs mt-0.5">
                  {selectedChannels.includes('all') && selectedPaymentMethod === 'all' && selectedReceiptFilter === 'all'
                    ? 'Semua transaksi sukses pada periode ini' 
                    : `Menampilkan transaksi terfilter (${filteredTableCount} transaksi)`}
                </p>
              </div>
              
              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                {/* Dropdown Select Sumber */}
                <div className="relative flex-1 sm:flex-none min-w-[180px]">
                  <MultiSelectDropdown
                    options={
                      isSSOnlineSelected
                        ? [
                            { id: 'tiktok_shop', name: 'TikTok Seller' },
                            { id: 'shopee_shop', name: 'Shopee Seller' }
                          ]
                        : [
                            { id: 'food_apps', name: 'Semua Food Apps' },
                            ...availableChannels.map(ch => ({ id: ch.key, name: ch.label }))
                          ]
                    }
                    selectedIds={selectedChannels}
                    onChange={(ids) => {
                      setSelectedChannels(ids)
                      setCurrentPage(1)
                    }}
                    allLabel="Semua Sumber"
                    className="w-full"
                  />
                </div>

                {/* Dropdown Select Metode Bayar (Disembunyikan jika filter SS Online aktif) */}
                {!isSSOnlineSelected && (
                  <div className="relative flex-1 sm:flex-none min-w-[160px]">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <Wallet className="h-4 w-4 text-blue-500" />
                    </div>
                    <select
                      value={selectedPaymentMethod}
                      onChange={(e) => {
                        setSelectedPaymentMethod(e.target.value)
                        setCurrentPage(1)
                      }}
                      className="block w-full pl-9 pr-8 py-2 border border-gray-200 rounded-xl leading-5 bg-gray-50 text-gray-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-colors text-sm cursor-pointer shadow-2xs"
                    >
                      <option value="all">Semua Metode Bayar</option>
                      {availablePaymentMethods.map(pm => (
                        <option key={pm.key} value={pm.key}>{pm.label}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Dropdown Status Struk (order SS Online tidak punya data struk) */}
                {!isSSOnlineSelected && (
                  <div className="relative flex-1 sm:flex-none min-w-[170px]">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <Printer className="h-4 w-4 text-rose-500" />
                    </div>
                    <select
                      value={selectedReceiptFilter}
                      onChange={(e) => {
                        setSelectedReceiptFilter(toReceiptFilter(e.target.value))
                        setCurrentPage(1)
                      }}
                      title="Status struk dari tablet kasir; order dari APK lama tidak punya data ini"
                      className="block w-full pl-9 pr-8 py-2 border border-gray-200 rounded-xl leading-5 bg-gray-50 text-gray-700 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition-colors text-sm cursor-pointer shadow-2xs"
                    >
                      {RECEIPT_FILTERS.map((key) => (
                        <option key={key} value={key}>{RECEIPT_FILTER_LABEL[key]}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Dropdown Status Xendit — hanya untuk sumber Website */}
                {tampilFilterXendit && (
                  <div className="relative flex-1 sm:flex-none min-w-[170px]">
                    <select
                      value={selectedXenditFilter}
                      onChange={(e) => {
                        setSelectedXenditFilter(XENDIT_FILTERS.includes(e.target.value as XenditFilterUi) ? (e.target.value as XenditFilterUi) : 'all')
                        setCurrentPage(1)
                      }}
                      title="Status pembayaran Xendit untuk pesanan website"
                      className="block w-full px-3 pr-8 py-2 border border-gray-200 rounded-xl leading-5 bg-gray-50 text-gray-700 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-colors text-sm cursor-pointer shadow-2xs"
                    >
                      {XENDIT_FILTERS.map((key) => (
                        <option key={key} value={key}>{XENDIT_FILTER_LABEL[key]}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Input Cari */}
                <div className="relative flex-1 sm:flex-none min-w-[180px]">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-4 w-4 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    className="block w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl leading-5 bg-gray-50 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-colors text-sm font-medium shadow-2xs"
                    placeholder="Cari no antrian / nama / item..."
                    value={searchQuery}
                    onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  />
                </div>

                {/* Tombol Export Excel & PDF Histori Transaksi Detail */}
                <button
                  type="button"
                  onClick={() => downloadHistory('excel')}
                  disabled={filteredTableCount === 0 || !!exporting}
                  title="Unduh Excel (.xlsx) Histori Transaksi Detail sesuai filter aktif"
                  className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-sm shadow-emerald-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
                >
                  {exporting === 'historyExcel' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                  <span>{exporting === 'historyExcel' ? 'Menyiapkan…' : 'Export Excel'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadHistory('pdf')}
                  disabled={filteredTableCount === 0 || !!exporting}
                  title="Unduh PDF Histori Transaksi Detail sesuai filter aktif"
                  className="flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-sm shadow-rose-200 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0"
                >
                  {exporting === 'historyPdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                  <span>{exporting === 'historyPdf' ? 'Menyiapkan…' : 'Export PDF'}</span>
                </button>
              </div>
            </div>

            {tampilFilterXendit && (
              <XenditLainBlok items={report?.xenditLain ?? []} tersembunyi={report?.xenditTanpaOutletTersembunyi ?? 0} />
            )}

            <div className="overflow-x-auto rounded-xl border border-gray-100">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-100">
                  <tr>
                    <th className="px-5 py-4">No. Antrian</th>
                    <th className="px-5 py-4">Waktu</th>
                    <th className="px-5 py-4">Nama</th>
                    <th className="px-5 py-4">Nama Item</th>
                    {!isSSOnlineSelected && <th className="px-5 py-4">Paket / Combo</th>}
                    <th className="px-5 py-4">
                      <div className="flex items-center gap-1.5">
                        <span>Sumber</span>
                        <Filter className={`w-3.5 h-3.5 ${!selectedChannels.includes('all') ? 'text-amber-600' : 'text-gray-400 opacity-50'}`} />
                      </div>
                    </th>
                    {!isSSOnlineSelected && (
                      <th className="px-5 py-4">
                        <div className="flex items-center gap-1.5">
                          <span>Metode Bayar</span>
                          <Filter className={`w-3.5 h-3.5 ${selectedPaymentMethod !== 'all' ? 'text-blue-600' : 'text-gray-400 opacity-50'}`} />
                        </div>
                      </th>
                    )}
                    <th className="px-5 py-4 text-right">Total Transaksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedData.length === 0 ? (
                    <tr>
                      <td colSpan={isSSOnlineSelected ? 6 : 8} className="px-5 py-10 text-center text-gray-400 font-medium">Data tidak ditemukan</td>
                    </tr>
                  ) : (
                    paginatedData.map((order) => {
                      const orderSubtotal = order.order_items.reduce((sum, i) => sum + (Number(i.subtotal) || (Number(i.quantity) * Number(i.unit_price)) || 0), 0);
                      const offlineDiscount = Number((order as any).discount_amount) || 0;
                      const appSubsidy = Number((order as any).promo_subsidy) || 0;
                      const isEcommerce = order.outlet_id === 'ss-online' || isSSOnlineSelected;
                      const itemPromoDiscount = orderSubtotal > Number(order.total_amount) ? (orderSubtotal - Number(order.total_amount)) : 0;
                      const pkgs = extractOrderPackages(order);
                      const rewardItem = order.order_items.find(i => i.is_promo_reward)
                      const buyOneGetOneName = rewardItem?.promo_name
                      const orderIsBigOrder = isBigOrder(order)
                      
                      return (
                        <tr key={order.id} className="hover:bg-amber-50/50 transition-colors">
                          <td className="px-5 py-4 font-bold text-gray-900">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded-md">#{order.order_number || 'ECOM'}</span>
                              <BigOrderBadge active={orderIsBigOrder} />
                              <ScheduledPromoBadge names={order.scheduled_promo_names} />
                              {buyOneGetOneName && <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-1 rounded-md text-[10px] font-bold">BUY {rewardItem?.promo_buy_quantity ?? 1} GET {rewardItem?.promo_get_quantity ?? 1}</span>}
                              {receiptChips(order).map((chip) => (
                                <ReceiptChipBadge key={chip.kind} orderId={order.id} chip={chip} />
                              ))}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-gray-500 font-medium text-xs">
                            {new Date(order.created_at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric',
                              hour: '2-digit', minute: '2-digit'
                            })}
                          </td>
                          <td className="px-5 py-4 font-semibold text-gray-800 text-xs">
                            <div className="flex flex-col gap-1.5 items-start">
                              {order.customer_name ? (
                                <span className="bg-gray-50 text-gray-700 px-2 py-1 rounded-md border border-gray-200/60 inline-block font-medium">{order.customer_name}</span>
                              ) : (
                                <span className="text-gray-400 font-normal italic">-</span>
                              )}
                              {order.cashier_name && (
                                <span className="bg-amber-50 text-amber-700 px-2 py-0.5 rounded border border-amber-200/60 font-medium text-[10px] uppercase tracking-wider">
                                  Kasir: {order.cashier_name}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-gray-600 font-medium">
                            <div className="flex flex-col gap-1.5">
                              {order.order_items.map((i, idx) => (
                                <div key={idx} className="whitespace-normal leading-tight text-[13px] flex items-start gap-1.5">
                                  <span className="font-bold text-gray-900 bg-gray-100 px-1.5 py-0.5 rounded text-[11px] whitespace-nowrap">{i.quantity}x</span> 
                                  <span className={i.is_promo_reward ? 'text-emerald-700 font-semibold' : ''}>
                                    {i.is_promo_reward ? `Gratis · ${cleanItemName(i.menu_item_name)}` : cleanItemName(i.menu_item_name)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </td>
                          {!isSSOnlineSelected && (
                            <td className="px-5 py-4 font-medium text-gray-700">
                              {pkgs.length === 0 ? (
                                <span className="text-gray-400 font-normal italic">-</span>
                              ) : (
                                <div className="flex flex-col gap-1.5">
                                  {pkgs.map((pkg, idx) => (
                                    <div key={idx} className="flex flex-col gap-0.5">
                                      <div className="inline-flex items-center gap-1.5 whitespace-normal leading-tight text-[12px]">
                                        <span className="font-bold text-amber-900 bg-amber-100/90 px-1.5 py-0.5 rounded text-[11px] whitespace-nowrap">
                                          {pkg.qty}x
                                        </span>
                                        <span className="font-semibold text-amber-950 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/80">
                                          {pkg.name}
                                        </span>
                                      </div>
                                      {pkg.choices && Object.keys(pkg.choices).length > 0 && (
                                        <div className="pl-6 flex flex-wrap gap-1 text-[10px] text-gray-500 mt-0.5">
                                          {Object.entries(pkg.choices).map(([k, v]) => (
                                            <span key={k} className="bg-gray-100 text-gray-600 px-1.5 py-0.2 rounded border border-gray-200/50">
                                              {k}: <strong className="text-gray-800">{v}</strong>
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          )}
                          <td className="px-5 py-4">
                            <button
                              type="button"
                              onClick={() => {
                                const srcKey = resolveOrderSource(order.channel, order.sales_source, order.customer_name, order.is_endorse).key
                                setSelectedChannels(prev => prev.includes(srcKey) ? (prev.length === 1 ? ['all'] : prev.filter(x => x !== srcKey)) : [...prev.filter(x => x !== 'all'), srcKey])
                                setCurrentPage(1)
                              }}
                              className="hover:scale-105 active:scale-95 transition-all text-left inline-flex focus:outline-none cursor-pointer"
                              title="Klik untuk memfilter transaksi berdasarkan sumber ini"
                            >
                              <OrderSourceBadge channel={order.channel} salesSource={order.sales_source} customerName={order.customer_name} isEndorse={order.is_endorse} isBigOrder={orderIsBigOrder} size="sm" />
                            </button>
                          </td>
                          {!isSSOnlineSelected && (
                            <td className="px-5 py-4">
                              <button
                                type="button"
                                onClick={() => {
                                  const pm = (order.payment_method || 'unknown').toLowerCase()
                                  setSelectedPaymentMethod(prev => prev === pm ? 'all' : pm)
                                  setCurrentPage(1)
                                }}
                                className="hover:scale-105 active:scale-95 transition-all text-left inline-flex focus:outline-none cursor-pointer"
                                title="Klik untuk memfilter transaksi berdasarkan metode bayar ini"
                              >
                                <span className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-600 border border-blue-100 text-[10px] font-bold rounded-lg uppercase transition-colors">
                                  {order.payment_method || '-'}
                                </span>
                              </button>
                            </td>
                          )}
                          <td className="px-5 py-4 text-right">
                            {isEcommerce ? (
                              <>
                                {orderSubtotal > Number(order.total_amount) && (
                                  <div className="text-gray-400 text-[11px] font-medium line-through mb-0.5" title="Harga awal sebelum diskon">
                                    {formatRupiah(orderSubtotal)}
                                  </div>
                                )}
                                <div className="font-bold text-gray-900 text-base">{formatRupiah(order.total_amount)}</div>
                                {itemPromoDiscount > 0 && (
                                  <div className="text-[11px] font-medium text-red-500 mt-1">
                                    (Diskon: -{formatRupiah(itemPromoDiscount)})
                                  </div>
                                )}
                                {offlineDiscount > 0 && (
                                  <div className="text-[11px] font-medium text-orange-600 mt-1">
                                    (Biaya Platform: -{formatRupiah(offlineDiscount)})
                                  </div>
                                )}
                              </>
                            ) : (
                              <>
                                {offlineDiscount > 0 && (
                                  <div className="text-gray-400 text-[11px] font-medium line-through mb-0.5" title="Harga awal sebelum diskon">
                                    {formatRupiah(Number(order.total_amount) + offlineDiscount)}
                                  </div>
                                )}
                                <div className="font-bold text-gray-900 text-base">{formatRupiah(order.total_amount)}</div>
                                {offlineDiscount > 0 && (
                                  <div className={`text-[11px] font-medium mt-1 ${orderIsBigOrder ? 'text-emerald-700 font-bold' : 'text-red-500'}`}>
                                    ({orderIsBigOrder ? 'Diskon Big Order 15%' : 'Diskon'}: -{formatRupiah(offlineDiscount)})
                                  </div>
                                )}
                                {appSubsidy > 0 && (
                                  (order as any).settlement_promo_merchant !== undefined && (order as any).settlement_promo_merchant !== appSubsidy ? (
                                    (order as any).settlement_promo_merchant > 0 ? (
                                      <div className="text-[11px] font-medium text-rose-600 mt-1">
                                        (Promo Toko: -{formatRupiah((order as any).settlement_promo_merchant)})
                                      </div>
                                    ) : null
                                  ) : (
                                    <div className="text-[11px] font-medium text-orange-600 mt-1">
                                      (Diskon Promo: -{formatRupiah(appSubsidy)})
                                    </div>
                                  )
                                )}
                              </>
                            )}
                            {(order as any).xendit && (
                              <XenditBadge info={(order as any).xendit} total={Number(order.total_amount)} />
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
                <tfoot className="bg-amber-50/50">
                  {(() => {
                    // Total seluruh hasil filter (bukan satu halaman) — dihitung di server.
                    const { totalGross, totalNet, totalOfflineDiscount, totalAppSubsidy, totalEcommerceDiscount, totalItems } = tableFooter;
                    
                    return (
                      <>
                        <tr className="border-t border-amber-200">
                          <td colSpan={isSSOnlineSelected ? 4 : 6} className="px-5 py-3 text-right uppercase tracking-wider text-xs font-bold text-amber-900">
                            Total Harga Kotor
                          </td>
                          <td className="px-5 py-3 text-left">
                            <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap">
                              {totalItems} Item
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right text-sm font-bold text-amber-800">
                            {formatRupiah(totalGross)}
                          </td>
                        </tr>
                        {isSSOnlineSelected ? (
                          <>
                            {totalEcommerceDiscount > 0 && (
                              <tr>
                                <td colSpan={5} className="px-5 py-3 text-right uppercase tracking-wider text-xs font-bold text-red-600">
                                  Potongan Promo / Diskon Produk
                                </td>
                                <td className="px-5 py-3 text-right text-sm font-bold text-red-600 whitespace-nowrap">
                                  - {formatRupiah(totalEcommerceDiscount)}
                                </td>
                              </tr>
                            )}
                            {totalOfflineDiscount > 0 && (
                              <tr>
                                <td colSpan={5} className="px-5 py-3 text-right uppercase tracking-wider text-xs font-bold text-orange-600">
                                  Biaya Admin & Komisi Platform
                                </td>
                                <td className="px-5 py-3 text-right text-sm font-bold text-orange-600 whitespace-nowrap">
                                  - {formatRupiah(totalOfflineDiscount)}
                                </td>
                              </tr>
                            )}
                          </>
                        ) : (
                          <>
                            {totalOfflineDiscount > 0 && (
                              <tr>
                                <td colSpan={7} className="px-5 py-3 text-right uppercase tracking-wider text-xs font-bold text-red-600">
                                  Potongan Diskon Promo Offline
                                </td>
                                <td className="px-5 py-3 text-right text-sm font-bold text-red-600 whitespace-nowrap">
                                  - {formatRupiah(totalOfflineDiscount)}
                                </td>
                              </tr>
                            )}
                            {totalAppSubsidy > 0 && (
                              <tr>
                                <td colSpan={7} className="px-5 py-3 text-right uppercase tracking-wider text-xs font-bold text-orange-600">
                                  Total Diskon Promo Food Apps (Kasir)
                                </td>
                                <td className="px-5 py-3 text-right text-sm font-bold text-orange-600 whitespace-nowrap">
                                  - {formatRupiah(totalAppSubsidy)}
                                </td>
                              </tr>
                            )}
                          </>
                        )}
                      </>
                    );
                  })()}
                </tfoot>
              </table>
            </div>
            
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <p className="text-xs font-medium text-gray-400">
                  Menampilkan {((currentPage - 1) * itemsPerPage) + 1} - {Math.min(currentPage * itemsPerPage, filteredTableCount)} dari {filteredTableCount}
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Sebelumnya
                  </button>
                  <button 
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Selanjutnya
                  </button>
                </div>
              </div>
            )}
          </div>
          
          {/* Rekap Rincian Item Terjual & Laporan Laci Cash (Hanya Admin) */}
          {initialOutlets.length > 1 && (
            <>
              {/* Rekap Rincian Item Terjual */}
              <div className="card bg-white p-6 sm:p-8 rounded-[2rem] shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100/80 mt-6 overflow-hidden no-print">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-bold text-gray-900 text-lg">Rekap Rincian Item Terjual</h2>
                <p className="text-gray-400 text-xs mt-0.5">Ringkasan total kuantitas per item berdasarkan sumber pesanan</p>
              </div>
              
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-4 w-4 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    className="block w-full pl-9 pr-3 py-2 border border-gray-200 rounded-xl leading-5 bg-gray-50 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-colors text-sm font-medium"
                    placeholder="Cari item..."
                    value={itemBreakdownSearch}
                    onChange={(e) => { setItemBreakdownSearch(e.target.value); setItemBreakdownPage(1); }}
                  />
                </div>
                <select
                  value={itemBreakdownFilter}
                  onChange={e => { setItemBreakdownFilter(e.target.value); setItemBreakdownPage(1); }}
                  className="w-full sm:w-auto bg-white border border-gray-200 hover:border-gray-300 px-3 py-2 rounded-xl text-sm font-semibold text-gray-700 transition-all shadow-sm outline-none cursor-pointer"
                >
                  <option value="all">Semua Kategori</option>
                  <option value="OFFLINE">OFFLINE (POS PAWOON)</option>
                  <option value="FOOD APPS">FOOD APPS (GrabFood/GoFood/Shopee)</option>
                  <option value="TIKTOK">TIKTOK</option>
                  <option value="WEB ONLINE">WEB ONLINE</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-gray-100">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-100 select-none">
                  <tr>
                    <th 
                      className="px-5 py-4 cursor-pointer hover:bg-gray-200 transition-colors group"
                      onClick={() => toggleItemBreakdownSort('name')}
                    >
                      <div className="flex items-center gap-2">
                        Nama Item {renderItemBreakdownSortIcon('name')}
                      </div>
                    </th>
                    <th 
                      className="px-5 py-4 cursor-pointer hover:bg-gray-200 transition-colors group"
                      onClick={() => toggleItemBreakdownSort('groupLabel')}
                    >
                      <div className="flex items-center gap-2">
                        Sumber Pesanan {renderItemBreakdownSortIcon('groupLabel')}
                      </div>
                    </th>
                    <th 
                      className="px-5 py-4 text-center cursor-pointer hover:bg-gray-200 transition-colors group"
                      onClick={() => toggleItemBreakdownSort('qty')}
                    >
                      <div className="flex items-center justify-center gap-2">
                        Total Qty Terjual {renderItemBreakdownSortIcon('qty')}
                      </div>
                    </th>
                    <th className="px-5 py-4 text-right cursor-default">
                      <div className="flex items-center justify-end gap-2">
                        HPP / Unit
                      </div>
                    </th>
                    <th className="px-5 py-4 text-right cursor-default">
                      <div className="flex items-center justify-end gap-2">
                        Total HPP
                      </div>
                    </th>
                    <th 
                      className="px-5 py-4 text-right cursor-pointer hover:bg-gray-200 transition-colors group"
                      onClick={() => toggleItemBreakdownSort('grossRevenue')}
                    >
                      <div className="flex items-center justify-end gap-2">
                        Total Pendapatan {renderItemBreakdownSortIcon('grossRevenue')}
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedItemBreakdown.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-gray-400 font-medium">Data tidak ditemukan</td>
                    </tr>
                  ) : (
                    paginatedItemBreakdown.map((item, idx) => {
                      const isBogo = Boolean((item as any).isBogo) || item.name.startsWith('[BOGO] ')
                      const displayName = isBogo ? item.name.replace(/^\[BOGO\]\s*/i, '') : item.name
                      return (
                        <tr key={idx} className="hover:bg-amber-50/50 transition-colors">
                          <td className="px-5 py-4 font-bold text-gray-900 uppercase">
                            <span className="inline-flex items-center gap-1.5 flex-wrap">
                              {isBogo && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-extrabold tracking-wide bg-orange-100 text-orange-800 border border-orange-200">
                                  BOGO
                                </span>
                              )}
                              <span>{item.groupLabel} {displayName}</span>
                            </span>
                          </td>
                          <td className="px-5 py-4 uppercase text-gray-500 font-bold text-xs">
                            {item.groupLabel}
                          </td>
                          <td className="px-5 py-4 text-center font-bold text-gray-900">
                            {item.qty}
                          </td>
                          <td className="px-5 py-4 text-right font-medium text-rose-600">
                            {formatRupiah(item.hppPerUnit)}
                          </td>
                          <td className="px-5 py-4 text-right font-bold text-rose-700">
                            {formatRupiah(item.totalHpp)}
                          </td>
                          <td className="px-5 py-4 text-right font-bold text-gray-900">
                            {formatRupiah(item.grossRevenue)}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
                {filteredItemBreakdownData.length > 0 && (
                  <tfoot className="bg-amber-50/50 font-bold text-gray-900 border-t border-amber-200">
                    <tr>
                      <td colSpan={2} className="px-5 py-3 text-right uppercase tracking-wider text-xs text-amber-800">
                        Total Harga Kotor
                      </td>
                      <td className="px-5 py-3 text-center">
                        <span className="bg-amber-100 text-amber-800 px-2.5 py-1 rounded-md text-xs">
                          {itemBreakdownFooter.totalQty} Item
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right text-base text-rose-700 col-span-2" colSpan={2}>
                        {formatRupiah(itemBreakdownFooter.totalHpp)}
                      </td>
                      <td className="px-5 py-3 text-right text-base text-amber-700">
                        {formatRupiah(itemBreakdownFooter.totalGross)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            
            {totalItemBreakdownPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <p className="text-xs font-medium text-gray-400">
                  Menampilkan {((itemBreakdownPage - 1) * itemsPerPage) + 1} - {Math.min(itemBreakdownPage * itemsPerPage, filteredItemBreakdownData.length)} dari {filteredItemBreakdownData.length}
                </p>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setItemBreakdownPage(p => Math.max(1, p - 1))}
                    disabled={itemBreakdownPage === 1}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Sebelumnya
                  </button>
                  <button 
                    onClick={() => setItemBreakdownPage(p => Math.min(totalItemBreakdownPages, p + 1))}
                    disabled={itemBreakdownPage === totalItemBreakdownPages}
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Selanjutnya
                  </button>
                </div>
              </div>
            )}
          </div>
          
          
          {/* Laporan Tutup Shift */}
          {!selectedOutlets.includes('ss-online') && (
            <div className="card bg-white p-6 sm:p-8 rounded-[2rem] shadow-[0_4px_24px_rgba(0,0,0,0.02)] border border-gray-100/80 mt-6 overflow-hidden no-print">
            <div>
              <h2 className="font-bold text-gray-900 text-lg">Laporan Laci Cash</h2>
              <p className="text-gray-400 text-xs mt-0.5 mb-6">Rekonsiliasi kas laci dan petty cash (uang operasional)</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedOutlets.includes('all') || selectedOutlets.length !== 1 ? (
                <div className="col-span-full p-10 text-center bg-amber-50 rounded-xl border border-amber-100">
                  <p className="text-amber-700 font-medium">Silakan pilih 1 spesifik outlet di filter atas untuk melihat Laporan Laci Cash (Petty Cash).</p>
                </div>
              ) : shifts.length === 0 ? (
                <div className="col-span-full p-10 text-center bg-gray-50 rounded-xl border border-gray-100">
                  <p className="text-gray-400 font-medium">Data shift tidak ditemukan</p>
                </div>
              ) : (
                shifts.map((shift) => {
                  const dateStr = new Date(shift.start_time).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
                  const startTimeStr = new Date(shift.start_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                  const endTimeStr = shift.end_time ? new Date(shift.end_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'Berjalan';
                  
                  const variance = shift.variance || 0;
                  const pcVariance = shift.petty_cash_variance || 0;
                  const outletName = initialOutlets.find(o => o.id === shift.outlet_id)?.name || 'Unknown Outlet';

                  return (
                    <div key={shift.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm flex flex-col">
                      {/* Header Kartu */}
                      <div className="bg-amber-50 px-5 py-4 border-b border-amber-100 flex items-center gap-4">
                        <div className="bg-amber-100 p-2.5 rounded-lg text-amber-700">
                          <Calendar className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-bold text-amber-900 text-sm mb-0.5">Shift {dateStr} - {outletName}</h3>
                          <p className="text-xs font-medium text-amber-700/80">{startTimeStr} - {endTimeStr}</p>
                        </div>
                      </div>
                      
                      {/* Body Kartu */}
                      <div className="p-5 flex-1 flex flex-col gap-4">
                        {/* Box Uang Laci */}
                        <div className="bg-gray-50/80 rounded-xl p-4 border border-gray-100 flex-1">
                          <div className="flex items-center gap-2 mb-4">
                            <Wallet className="w-4 h-4 text-gray-400" />
                            <span className="font-bold text-gray-700 text-xs tracking-wider uppercase">Uang Laci (Sales)</span>
                          </div>
                          
                          <div className="space-y-3">
                            <div className="flex justify-between items-center">
                              <span className="text-sm font-medium text-gray-500">Diserahkan Kasir</span>
                              <span className="font-extrabold text-gray-900 text-base">{formatRupiah(shift.actual_ending_cash)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-xs font-medium text-gray-400">Menurut Sistem</span>
                              <span className="text-xs font-semibold text-gray-500">{formatRupiah(shift.expected_ending_cash)}</span>
                            </div>
                          </div>
                          
                          <div className="pt-3 mt-4 border-t border-gray-200/60 flex justify-between items-center">
                            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Status Uang Laci</span>
                            <span className={`text-xs font-bold px-2.5 py-1.5 rounded-lg ${
                              variance > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 
                              variance < 0 ? 'bg-red-50 text-red-700 border border-red-200' : 
                              'bg-gray-100 text-gray-600 border border-gray-200'
                            }`}>
                              {variance > 0 ? `Lebih ${formatRupiah(variance)}` : 
                               variance < 0 ? `Kurang ${formatRupiah(Math.abs(variance))}` : 
                               'Pas (Balance)'}
                            </span>
                          </div>
                        </div>

                        {/* Box Petty Cash */}
                        <div className="bg-gray-50/80 rounded-xl p-4 border border-gray-100 flex-1">
                          <div className="flex items-center gap-2 mb-4">
                            <Banknote className="w-4 h-4 text-gray-400" />
                            <span className="font-bold text-gray-700 text-xs tracking-wider uppercase">Dana Operasional</span>
                          </div>
                          
                          <div className="space-y-3">
                            <div className="flex justify-between items-center">
                              <span className="text-sm font-medium text-gray-500">Sisa Uang (Fisik)</span>
                              <span className="font-extrabold text-blue-700 text-base">{formatRupiah(shift.actual_ending_petty_cash || 0)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-xs font-medium text-gray-400">Menurut Sistem</span>
                              <span className="text-xs font-semibold text-gray-500">{formatRupiah(shift.expected_ending_petty_cash || 0)}</span>
                            </div>
                          </div>
                          
                          <div className="pt-3 mt-4 border-t border-gray-200/60 flex justify-between items-center">
                            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Status Operasional</span>
                            <span className={`text-xs font-bold px-2.5 py-1.5 rounded-lg ${
                              pcVariance > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 
                              pcVariance < 0 ? 'bg-red-50 text-red-700 border border-red-200' : 
                              'bg-gray-100 text-gray-600 border border-gray-200'
                            }`}>
                              {pcVariance > 0 ? `Lebih ${formatRupiah(pcVariance)}` : 
                               pcVariance < 0 ? `Kurang ${formatRupiah(Math.abs(pcVariance))}` : 
                               'Pas (Balance)'}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      {/* Footer Kartu */}
                      <div className="bg-gray-50 border-t border-gray-100 p-3 flex justify-end">
                        <button 
                          onClick={() => openShiftExpenses(shift)}
                          className="text-xs font-bold text-amber-600 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors border border-amber-200/50"
                        >
                          <FileText className="w-4 h-4" />
                          Rincian Petty Cash
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
          )}
            </>
          )}
        </>
      )}

      {selectedShiftForExpenses && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <div>
                <h3 className="font-bold text-gray-900 text-lg">Rincian Petty Cash</h3>
                <p className="text-xs text-gray-500 mt-1">Shift: {new Date(selectedShiftForExpenses.start_time).toLocaleString('id-ID')}</p>
              </div>
              <button 
                onClick={() => setSelectedShiftForExpenses(null)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex border-b border-gray-100">
              <button
                className={`flex-1 py-3 text-sm font-bold text-center border-b-2 transition-colors ${activePettyCashTab === 'pengeluaran' ? 'border-amber-500 text-amber-700' : 'border-transparent text-gray-500 hover:bg-gray-50'}`}
                onClick={() => setActivePettyCashTab('pengeluaran')}
              >
                Pengeluaran
              </button>
              <button
                className={`flex-1 py-3 text-sm font-bold text-center border-b-2 transition-colors ${activePettyCashTab === 'pemasukan' ? 'border-amber-500 text-amber-700' : 'border-transparent text-gray-500 hover:bg-gray-50'}`}
                onClick={() => setActivePettyCashTab('pemasukan')}
              >
                Pemasukan (Top Up)
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {loadingShiftExpenses ? (
                <div className="flex justify-center py-10 text-gray-400">Memuat data...</div>
              ) : activePettyCashTab === 'pengeluaran' ? (
                shiftExpenses.length === 0 ? (
                  <div className="flex justify-center py-10 text-gray-400 font-medium text-sm">Tidak ada pengeluaran petty cash di shift ini.</div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-100">
                        <tr>
                          <th className="px-4 py-3">Waktu</th>
                          <th className="px-4 py-3">Kategori</th>
                          <th className="px-4 py-3">Catatan</th>
                          <th className="px-4 py-3 text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {shiftExpenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-amber-50/50">
                            <td className="px-4 py-3 text-gray-500 font-medium text-xs">
                              {new Date(exp.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-4 py-3 text-gray-700 capitalize font-medium">
                              {exp.category?.replace('_', ' ')}
                            </td>
                            <td className="px-4 py-3 text-gray-600 italic">
                              {exp.description}
                              {exp.receipt_url && (
                                <button onClick={() => setSelectedReceiptUrl(exp.receipt_url || null)} className="ml-2 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-md inline-flex items-center gap-1 hover:bg-blue-100 transition-colors">
                                  <FileText className="w-3 h-3" />
                                  Lihat Bukti
                                </button>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-gray-900">
                              {formatRupiah(exp.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-50 border-t border-gray-200">
                        <tr>
                          <td colSpan={3} className="px-4 py-3 text-right font-bold text-gray-700">Total Pengeluaran</td>
                          <td className="px-4 py-3 text-right font-bold text-red-600">
                            {formatRupiah(shiftExpenses.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0))}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )
              ) : (
                shiftTopups.length === 0 ? (
                  <div className="flex justify-center py-10 text-gray-400 font-medium text-sm">Tidak ada top up petty cash di shift ini.</div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-100">
                        <tr>
                          <th className="px-4 py-3">Waktu</th>
                          <th className="px-4 py-3">Keterangan</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {shiftTopups.map((topup) => (
                          <tr key={topup.id} className="hover:bg-amber-50/50">
                            <td className="px-4 py-3 text-gray-500 font-medium text-xs">
                              {new Date(topup.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-4 py-3 text-gray-600 italic">
                              {topup.description || '-'}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-1 text-[10px] font-bold rounded-md ${
                                topup.status === 'approved' || topup.status === 'completed' ? 'bg-emerald-100 text-emerald-700' :
                                topup.status === 'rejected' ? 'bg-red-100 text-red-700' :
                                'bg-amber-100 text-amber-700'
                              }`}>
                                {topup.status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-gray-900">
                              {formatRupiah(topup.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-gray-50 border-t border-gray-200">
                        <tr>
                          <td colSpan={3} className="px-4 py-3 text-right font-bold text-gray-700">Total Pemasukan (Approved/Completed)</td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-600">
                            {formatRupiah(shiftTopups.filter(t => t.status === 'approved' || t.status === 'completed').reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0))}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )
              )}
            </div>
            
            <div className="p-5 border-t border-gray-100 bg-gray-50 flex justify-end">
              <button 
                onClick={() => setSelectedShiftForExpenses(null)}
                className="px-4 py-2 font-bold text-gray-600 hover:text-gray-900 transition-colors bg-white border border-gray-200 rounded-xl shadow-sm"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Image Modal */}
      {selectedReceiptUrl && (
        <div 
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/95 backdrop-blur-sm animate-fade-in" 
          onClick={() => setSelectedReceiptUrl(null)}
        >
          {/* Image Container */}
          <div 
            className="relative w-full h-full flex items-center justify-center p-4 pb-24" 
            onClick={e => e.stopPropagation()}
          >
            <img 
              src={selectedReceiptUrl} 
              alt="Bukti Pengeluaran" 
              className="max-w-full max-h-full object-contain rounded-lg" 
            />
          </div>

          {/* Close Button (Bottom Center) */}
          <div className="absolute bottom-8 left-0 right-0 flex justify-center z-[10000] pointer-events-none">
            <button 
              onClick={() => setSelectedReceiptUrl(null)} 
              className="pointer-events-auto bg-white/20 hover:bg-white/30 border border-white/30 text-white text-sm font-bold rounded-full px-8 py-3.5 backdrop-blur-md transition-all active:scale-95 flex items-center gap-2 shadow-2xl"
            >
              <XCircle className="w-5 h-5" />
              Tutup Gambar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}









