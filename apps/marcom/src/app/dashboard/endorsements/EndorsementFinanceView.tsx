'use client'

import { useState, useTransition, useMemo } from 'react'
import {
  CreditCard,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  Check,
  Download,
  DollarSign,
  Utensils,
  Store,
  Calendar,
  ExternalLink,
  ChevronDown,
  RefreshCw,
  HelpCircle,
  Truck,
  Building2,
  X,
} from 'lucide-react'
import { TikTokIcon } from '@/components/icons/SocialIcons'
import { updatePaymentStatus, updateDraftStatus, batchUpdatePayments } from '@/app/actions/endorsements'
import { SerializedEndorsement, getLocalDateString, MONTH_NAMES } from './EndorsementList'
import { parseReceiptUrls } from '@/lib/opex-constants'
import { statusOutletMarcom, type MarcomOutletStatus } from '@/lib/outletAktif'

interface EndorsementFinanceViewProps {
  endorsements: SerializedEndorsement[]
  outlets: Array<{ id: string; name: string; status?: MarcomOutletStatus; isActive?: boolean }>
  userRole: string
  onEdit: (item: SerializedEndorsement) => void
}

export default function EndorsementFinanceView({
  endorsements,
  outlets,
  userRole,
  onEdit,
}: EndorsementFinanceViewProps) {
  const [search, setSearch] = useState('')
  const [outletFilter, setOutletFilter] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('ALL')
  const [draftFilter, setDraftFilter] = useState('ALL')

  // Date filters
  const [datePreset, setDatePreset] = useState<
    'ALL' | 'TODAY' | 'LAST_7_DAYS' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH' | 'SPECIFIC_MONTH' | 'CUSTOM'
  >('ALL')
  const [customDateFrom, setCustomDateFrom] = useState('')
  const [customDateTo, setCustomDateTo] = useState('')
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear())

  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [copiedBankId, setCopiedBankId] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [bannerMessage, setBannerMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [batchPaymentDate, setBatchPaymentDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  )

  // Label for active date filter
  const dateFilterLabel = useMemo(() => {
    switch (datePreset) {
      case 'TODAY':
        return 'Hari Ini'
      case 'LAST_7_DAYS':
        return '7 Hari Terakhir'
      case 'THIS_WEEK':
        return 'Minggu Ini'
      case 'THIS_MONTH': {
        const d = new Date()
        return `Bulan Ini (${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()})`
      }
      case 'LAST_MONTH': {
        const d = new Date()
        d.setMonth(d.getMonth() - 1)
        return `Bulan Lalu (${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()})`
      }
      case 'SPECIFIC_MONTH':
        return `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`
      case 'CUSTOM':
        if (customDateFrom && customDateTo) return `${customDateFrom} s/d ${customDateTo}`
        if (customDateFrom) return `Mulai ${customDateFrom}`
        if (customDateTo) return `Sampai ${customDateTo}`
        return 'Rentang Kustom'
      default:
        return 'Semua Waktu'
    }
  }, [datePreset, customDateFrom, customDateTo, selectedMonth, selectedYear])

  // Filtered List with Date Filtering
  const filteredList = useMemo(() => {
    const today = new Date()
    const todayStr = getLocalDateString(today)

    // Last 7 days
    const sevenDaysAgo = new Date(today)
    sevenDaysAgo.setDate(today.getDate() - 6)
    const sevenDaysAgoStr = getLocalDateString(sevenDaysAgo)

    // This Week (Monday to Sunday)
    const currentDay = today.getDay()
    const diffToMonday = (currentDay + 6) % 7
    const monday = new Date(today)
    monday.setDate(today.getDate() - diffToMonday)
    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)
    const mondayStr = getLocalDateString(monday)
    const sundayStr = getLocalDateString(sunday)

    // This Month
    const firstDayThisMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`
    const lastDayThisMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    const lastDayThisMonthStr = getLocalDateString(lastDayThisMonth)

    // Last Month
    const firstDayLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    const firstDayLastMonthStr = getLocalDateString(firstDayLastMonth)
    const lastDayLastMonth = new Date(today.getFullYear(), today.getMonth(), 0)
    const lastDayLastMonthStr = getLocalDateString(lastDayLastMonth)

    // Specific Month
    const firstDaySpecificMonthStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`
    const lastDaySpecificMonth = new Date(selectedYear, selectedMonth, 0)
    const lastDaySpecificMonthStr = getLocalDateString(lastDaySpecificMonth)

    return endorsements.filter((item) => {
      const q = search.toLowerCase().trim()
      const bankInfo = item.bankAccountCustom || item.kol.bankAccount || ''
      const matchesSearch =
        !q ||
        item.kol.name.toLowerCase().includes(q) ||
        item.outlet.name.toLowerCase().includes(q) ||
        bankInfo.toLowerCase().includes(q) ||
        (item.kol.phoneNumber && item.kol.phoneNumber.includes(q))

      const matchesOutlet = !outletFilter || item.outletId === outletFilter

      let matchesPayment = true
      if (paymentFilter === 'UNPAID') matchesPayment = item.paymentStatus === 'UNPAID' || item.paymentStatus === 'DOWN_PAYMENT'
      else if (paymentFilter === 'PAID') matchesPayment = item.paymentStatus === 'PAID'
      else if (paymentFilter === 'BARTER') matchesPayment = item.paymentStatus === 'BARTER'

      let matchesDraft = true
      if (draftFilter === 'APPROVED') matchesDraft = item.draftStatus === 'APPROVED'
      else if (draftFilter === 'PENDING') matchesDraft = item.draftStatus === 'PENDING'

      // Date filtering on scheduleDate
      let matchesDate = true
      const sched = item.scheduleDate
      if (sched) {
        if (datePreset === 'TODAY') {
          matchesDate = sched === todayStr
        } else if (datePreset === 'LAST_7_DAYS') {
          matchesDate = sched >= sevenDaysAgoStr && sched <= todayStr
        } else if (datePreset === 'THIS_WEEK') {
          matchesDate = sched >= mondayStr && sched <= sundayStr
        } else if (datePreset === 'THIS_MONTH') {
          matchesDate = sched >= firstDayThisMonthStr && sched <= lastDayThisMonthStr
        } else if (datePreset === 'LAST_MONTH') {
          matchesDate = sched >= firstDayLastMonthStr && sched <= lastDayLastMonthStr
        } else if (datePreset === 'SPECIFIC_MONTH') {
          matchesDate = sched >= firstDaySpecificMonthStr && sched <= lastDaySpecificMonthStr
        } else if (datePreset === 'CUSTOM') {
          if (customDateFrom && customDateTo) {
            matchesDate = sched >= customDateFrom && sched <= customDateTo
          } else if (customDateFrom) {
            matchesDate = sched >= customDateFrom
          } else if (customDateTo) {
            matchesDate = sched <= customDateTo
          }
        }
      }

      return matchesSearch && matchesOutlet && matchesPayment && matchesDraft && matchesDate
    })
  }, [
    endorsements,
    search,
    outletFilter,
    paymentFilter,
    draftFilter,
    datePreset,
    customDateFrom,
    customDateTo,
    selectedMonth,
    selectedYear,
  ])

  // Finance KPI Calculations (Dynamic based on filteredList)
  const metrics = useMemo(() => {
    let totalUnpaidCash = 0
    let unpaidCount = 0
    let totalPaidCash = 0
    let paidCount = 0
    let totalHpp = 0
    let barterCount = 0
    let totalCommitment = 0

    for (const item of filteredList) {
      const rate = item.rateCard || 0
      const hpp = item.hppMenu || 0
      const shipping = item.shippingCost || 0
      totalHpp += hpp
      totalCommitment += rate + hpp + shipping

      if (item.paymentStatus === 'PAID') {
        totalPaidCash += rate
        paidCount++
      } else if (item.paymentStatus === 'BARTER') {
        barterCount++
      } else {
        // UNPAID or DOWN_PAYMENT
        totalUnpaidCash += rate
        unpaidCount++
      }
    }

    return {
      totalUnpaidCash,
      unpaidCount,
      totalPaidCash,
      paidCount,
      totalHpp,
      barterCount,
      totalCommitment,
    }
  }, [filteredList])

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val)
  }

  // Copy to clipboard helper
  const handleCopyBank = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedBankId(id)
    setTimeout(() => setCopiedBankId(null), 2000)
  }

  // Toggle Draft Status
  const handleToggleDraft = (id: string, currentStatus: string) => {
    const nextStatus = currentStatus === 'APPROVED' ? 'PENDING' : 'APPROVED'
    startTransition(async () => {
      const res = await updateDraftStatus(id, nextStatus)
      if (res?.error) {
        setBannerMessage({ type: 'error', text: res.error })
      } else {
        setBannerMessage({
          type: 'success',
          text: `Status draft diperbarui ke ${nextStatus === 'APPROVED' ? 'Disetujui (Siap Bayar)' : 'Pending'}`,
        })
      }
    })
  }

  // Update Payment Status
  const handleUpdatePayment = (id: string, newStatus: string, customDate?: string | null) => {
    const today = new Date().toISOString().split('T')[0]
    const dateToUse = customDate !== undefined ? customDate : (newStatus === 'PAID' ? today : null)
    startTransition(async () => {
      const res = await updatePaymentStatus(id, newStatus, dateToUse)
      if (res?.error) {
        setBannerMessage({ type: 'error', text: res.error })
      } else {
        setBannerMessage({
          type: 'success',
          text: `Status pembayaran diperbarui ke ${newStatus}`,
        })
      }
    })
  }

  // Update Payment / Transfer Date (Tgl TF)
  const handleUpdatePaymentDate = (id: string, currentStatus: string, date: string) => {
    startTransition(async () => {
      const res = await updatePaymentStatus(id, currentStatus, date || null)
      if (res?.error) {
        setBannerMessage({ type: 'error', text: res.error })
      } else {
        setBannerMessage({
          type: 'success',
          text: `Tanggal transfer (TF) berhasil disimpan: ${date || 'Dikosongkan'}`,
        })
      }
    })
  }

  // Batch mark as paid
  const handleBatchMarkPaid = () => {
    if (selectedIds.length === 0) return
    const today = new Date().toISOString().split('T')[0]
    const dateToUse = batchPaymentDate || today
    startTransition(async () => {
      const res = await batchUpdatePayments(selectedIds, 'PAID', dateToUse)
      if (res?.error) {
        setBannerMessage({ type: 'error', text: res.error })
      } else {
        setBannerMessage({
          type: 'success',
          text: `${selectedIds.length} endorsement berhasil ditandai Lunas dengan tanggal TF ${dateToUse}!`,
        })
        setSelectedIds([])
      }
    })
  }

  // Export to CSV for bank bulk transfer
  const handleExportCSV = () => {
    const headers = [
      'No',
      'Tanggal Visit',
      'Nama KOL',
      'No Telepon',
      'Outlet',
      'Rate Card (Cash)',
      'Menu Gratis',
      'HPP Menu',
      'Total Biaya',
      'Status Draft',
      'Data Rekening Bank',
      'Status Pembayaran',
      'Tanggal Transfer (TF)',
      'Bukti Pembayaran',
      'Catatan Pembayaran',
    ]

    const rows = filteredList.map((item, idx) => {
      const bankInfo = (item.bankAccountCustom || item.kol.bankAccount || '').replace(/,/g, ' ')
      const menu = (item.menuGiven || '-').replace(/,/g, ' ')
      const notes = (item.paymentNotes || '-').replace(/,/g, ' ')
      const proofUrls = parseReceiptUrls(item.paymentReceiptUrl)
      const proofUrl = proofUrls.length > 0 ? proofUrls.join(' | ').replace(/,/g, ' ') : '-'

      return [
        idx + 1,
        item.scheduleDate,
        item.kol.name,
        item.kol.phoneNumber || '-',
        item.outlet.name,
        item.rateCard,
        menu,
        item.hppMenu,
        item.totalCost,
        item.draftStatus,
        bankInfo,
        item.paymentStatus,
        item.paymentDate || '-',
        proofUrl,
        notes,
      ].join(',')
    })

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `Rekap_Pembayaran_KOL_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Select all handler
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(filteredList.map((i) => i.id))
    } else {
      setSelectedIds([])
    }
  }

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Banner message */}
      {bannerMessage && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${
            bannerMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <span className="font-semibold">{bannerMessage.text}</span>
          </div>
          <button
            onClick={() => setBannerMessage(null)}
            className="text-stone-500 hover:text-stone-700 text-xs font-bold"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Finance KPI Cards Header & Active Period Badge */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
            Ringkasan Keuangan
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white border border-[#EFE8DE] text-xs font-bold text-stone-700 shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-[#D9480F]" />
            <span>
              Periode: <strong className="text-[#D9480F]">{dateFilterLabel}</strong>
            </span>
          </span>
          {outletFilter && (
            <span className="text-xs font-semibold text-stone-500">
              • Outlet: <strong className="text-stone-800">{outlets.find((o) => o.id === outletFilter)?.name || 'Outlet'}</strong>
            </span>
          )}
          {paymentFilter !== 'ALL' && (
            <span className="text-xs font-semibold text-stone-500">
              • Status:{' '}
              <strong className="text-stone-800">
                {paymentFilter === 'UNPAID' ? 'Belum Bayar' : paymentFilter === 'PAID' ? 'Lunas' : 'Barter'}
              </strong>
            </span>
          )}
        </div>

        {datePreset !== 'ALL' && (
          <button
            type="button"
            onClick={() => {
              setDatePreset('ALL')
              setCustomDateFrom('')
              setCustomDateTo('')
            }}
            className="text-xs font-bold text-[#D9480F] hover:underline cursor-pointer flex items-center gap-1 self-start sm:self-auto"
          >
            <X className="w-3.5 h-3.5" />
            <span>Tampilkan Semua Waktu</span>
          </button>
        )}
      </div>

      {/* Finance KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Belum Dibayar */}
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 shadow-2xs">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-bold uppercase tracking-wider">Belum Bayar (Pending)</span>
            <Clock className="w-4 h-4 text-amber-700" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-amber-950 mt-2">
            {formatRupiah(metrics.totalUnpaidCash)}
          </p>
          <div className="flex items-center gap-2 mt-2 text-xs font-medium text-amber-800">
            <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 font-bold">
              {metrics.unpaidCount} KOL
            </span>
            <span>Menunggu pembayaran</span>
          </div>
        </div>

        {/* Card 2: Sudah Terbayar (Cash) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs font-bold uppercase tracking-wider">Sudah Dibayar (Cash)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-emerald-950 mt-2">
            {formatRupiah(metrics.totalPaidCash)}
          </p>
          <div className="flex items-center gap-2 mt-2 text-xs font-medium text-emerald-800">
            <span className="px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 font-bold">
              {metrics.paidCount} KOL
            </span>
            <span>Transfer terselesaikan</span>
          </div>
        </div>

        {/* Card 3: Biaya HPP Menu Complimentary */}
        <div className="p-4 sm:p-5 rounded-2xl bg-stone-100 border border-stone-200 shadow-2xs">
          <div className="flex items-center justify-between text-stone-700">
            <span className="text-xs font-bold uppercase tracking-wider">Biaya HPP Menu</span>
            <Utensils className="w-4 h-4 text-[#D9480F]" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-[#1A1715] mt-2">
            {formatRupiah(metrics.totalHpp)}
          </p>
          <div className="flex items-center gap-2 mt-2 text-xs font-medium text-stone-600">
            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold">
              {metrics.barterCount} Barter
            </span>
            <span>Makanan complimentary</span>
          </div>
        </div>

        {/* Card 4: Total Beban Nyata (Ratecard + HPP) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#D9480F]/10 border border-[#D9480F]/20 shadow-2xs">
          <div className="flex items-center justify-between text-[#D9480F]">
            <span className="text-xs font-bold uppercase tracking-wider">Total Beban Endorsement</span>
            <DollarSign className="w-4 h-4 text-[#D9480F]" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-[#D9480F] mt-2">
            {formatRupiah(metrics.totalCommitment)}
          </p>
          <div className="flex items-center gap-2 mt-2 text-xs font-medium text-stone-600">
            <span>Rate Card Cash + HPP SS</span>
          </div>
        </div>
      </div>

      {/* Action Bar & Filters */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#EFE8DE] shadow-2xs space-y-3.5">
        {/* Quick Date Presets Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap pb-1 border-b border-[#EFE8DE]/70">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-stone-400 uppercase tracking-wider mr-1 flex items-center gap-1 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-[#D9480F]" />
              <span>Filter Waktu:</span>
            </span>
            {[
              { id: 'ALL', label: 'Semua Waktu' },
              { id: 'TODAY', label: 'Hari Ini' },
              { id: 'LAST_7_DAYS', label: '7 Hari Terakhir' },
              { id: 'THIS_WEEK', label: 'Minggu Ini' },
              { id: 'THIS_MONTH', label: 'Bulan Ini' },
              { id: 'LAST_MONTH', label: 'Bulan Lalu' },
              { id: 'SPECIFIC_MONTH', label: 'Pilih Bulan...' },
              { id: 'CUSTOM', label: 'Kustom Rentang...' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setDatePreset(p.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  datePreset === p.id
                    ? 'bg-[#1A1715] text-white shadow-xs'
                    : 'bg-[#FAF8F5] text-stone-600 hover:text-[#1A1715] hover:bg-stone-200/60 border border-[#EFE8DE]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Month/Year selector when SPECIFIC_MONTH */}
          {datePreset === 'SPECIFIC_MONTH' && (
            <div className="flex items-center gap-2 flex-wrap bg-[#FAF8F5] p-1.5 px-2.5 rounded-xl border border-[#EFE8DE] animate-in fade-in duration-150">
              <span className="text-xs font-bold text-stone-600">Bulan:</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
                className="px-2.5 py-1 text-xs font-bold rounded-lg border border-[#EFE8DE] bg-white focus:outline-none focus:ring-1 focus:ring-[#D9480F]"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value, 10))}
                className="px-2.5 py-1 text-xs font-bold rounded-lg border border-[#EFE8DE] bg-white focus:outline-none focus:ring-1 focus:ring-[#D9480F]"
              >
                {[2024, 2025, 2026, 2027].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Custom Date Range Inputs */}
          {datePreset === 'CUSTOM' && (
            <div className="flex items-center gap-2 flex-wrap bg-[#FAF8F5] p-1.5 px-2.5 rounded-xl border border-[#EFE8DE] animate-in fade-in duration-150">
              <span className="text-xs font-bold text-stone-600">Dari:</span>
              <input
                type="date"
                value={customDateFrom}
                onChange={(e) => setCustomDateFrom(e.target.value)}
                className="px-2.5 py-1 text-xs font-medium rounded-lg border border-[#EFE8DE] bg-white focus:outline-none focus:ring-1 focus:ring-[#D9480F]"
              />
              <span className="text-xs text-stone-400 font-bold">s/d</span>
              <input
                type="date"
                value={customDateTo}
                onChange={(e) => setCustomDateTo(e.target.value)}
                className="px-2.5 py-1 text-xs font-medium rounded-lg border border-[#EFE8DE] bg-white focus:outline-none focus:ring-1 focus:ring-[#D9480F]"
              />
              {(customDateFrom || customDateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomDateFrom('')
                    setCustomDateTo('')
                  }}
                  className="text-stone-400 hover:text-stone-700 p-0.5"
                  title="Hapus rentang tanggal"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Search, Filter Dropdowns, and Action Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Search & Select Filters */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari nama KOL, outlet, rekening..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF8F5] border border-[#EFE8DE] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#D9480F]"
              />
            </div>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-[#FAF8F5] border border-[#EFE8DE] rounded-xl focus:outline-none text-stone-700 font-medium"
            >
              <option value="ALL">Semua Status Bayar</option>
              <option value="UNPAID">Belum Bayar (Pending)</option>
              <option value="PAID">Sudah Lunas</option>
              <option value="BARTER">Barter Produk</option>
            </select>

            <select
              value={draftFilter}
              onChange={(e) => setDraftFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-[#FAF8F5] border border-[#EFE8DE] rounded-xl focus:outline-none text-stone-700 font-medium"
            >
              <option value="ALL">Semua Status Draft</option>
              <option value="APPROVED">Draft Disetujui (Siap Bayar)</option>
              <option value="PENDING">Menunggu Draft</option>
            </select>

            <select
              value={outletFilter}
              onChange={(e) => setOutletFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-[#FAF8F5] border border-[#EFE8DE] rounded-xl focus:outline-none text-stone-700 font-medium"
            >
              <option value="">Semua Outlet</option>
              {outlets.map((o) => {
                const st = statusOutletMarcom(o)
                return (
                  <option key={o.id} value={o.id}>
                    {o.name}{st === 'pending' ? ' (Pending)' : st === 'inactive' ? ' (Nonaktif)' : ''}
                  </option>
                )
              })}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            {selectedIds.length > 0 && (
              <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-xl">
                <span className="text-[11px] font-bold text-emerald-900 whitespace-nowrap">Tgl TF:</span>
                <input
                  type="date"
                  value={batchPaymentDate}
                  onChange={(e) => setBatchPaymentDate(e.target.value)}
                  className="px-2 py-1 text-xs border border-emerald-300 rounded-lg bg-white focus:outline-none font-mono"
                />
                <button
                  onClick={handleBatchMarkPaid}
                  disabled={isPending}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Bayar {selectedIds.length} Terpilih</span>
                </button>
              </div>
            )}

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF8F5] text-stone-700 border border-[#EFE8DE] text-xs font-bold shadow-2xs hover:border-[#D9480F]/40 transition-all cursor-pointer"
              title="Download CSV untuk input transfer bank"
            >
              <Download className="w-3.5 h-3.5 text-[#D9480F]" />
              <span>Export CSV Bank</span>
            </button>
          </div>
        </div>

        {/* Filter Summary & Reset Bar */}
        {(search || outletFilter || paymentFilter !== 'ALL' || draftFilter !== 'ALL' || datePreset !== 'ALL') && (
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium pt-2 border-t border-[#EFE8DE] flex-wrap gap-2">
            <span>
              Menampilkan <strong className="text-[#1A1715]">{filteredList.length}</strong> dari {endorsements.length} transaksi endorsement
            </span>
            <button
              onClick={() => {
                setSearch('')
                setOutletFilter('')
                setPaymentFilter('ALL')
                setDraftFilter('ALL')
                setDatePreset('ALL')
                setCustomDateFrom('')
                setCustomDateTo('')
              }}
              className="text-xs font-bold text-[#D9480F] hover:underline cursor-pointer flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        )}
      </div>

      {/* Finance Table */}
      <div className="bg-white rounded-2xl border border-[#EFE8DE] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-xs">
            <thead className="bg-[#FAF8F5] border-b border-[#EFE8DE] text-stone-600 font-bold uppercase tracking-wider text-[11px] sticky top-0 z-10 shadow-2xs">
              <tr>
                <th className="p-3.5 text-center w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.length > 0 && selectedIds.length === filteredList.length}
                    onChange={handleSelectAll}
                    className="rounded border-stone-300 text-[#D9480F] focus:ring-[#D9480F]"
                  />
                </th>
                <th className="p-3.5 whitespace-nowrap">Tanggal Visit</th>
                <th className="p-3.5 whitespace-nowrap">KOL & Telepon</th>
                <th className="p-3.5 whitespace-nowrap">Outlet</th>
                <th className="p-3.5 whitespace-nowrap">Menu & HPP</th>
                <th className="p-3.5 text-right whitespace-nowrap">Rate Card</th>
                <th className="p-3.5 text-right whitespace-nowrap">Total Biaya</th>
                <th className="p-3.5 text-center whitespace-nowrap">Draft Video</th>
                <th className="p-3.5 whitespace-nowrap">Nomor Rekening (Transfer)</th>
                <th className="p-3.5 text-center whitespace-nowrap">Status Pembayaran</th>
                <th className="p-3.5 text-center whitespace-nowrap">Tgl Transfer (TF)</th>
                <th className="p-3.5 text-center whitespace-nowrap sticky right-0 z-20 bg-[#FAF8F5] shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.08)]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DE]">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-8 text-center text-stone-400">
                    <p className="font-semibold text-stone-600">Tidak ada data endorsement yang cocok dengan filter pembayaran.</p>
                    {(search || outletFilter || paymentFilter !== 'ALL' || draftFilter !== 'ALL' || datePreset !== 'ALL') && (
                      <button
                        onClick={() => {
                          setSearch('')
                          setOutletFilter('')
                          setPaymentFilter('ALL')
                          setDraftFilter('ALL')
                          setDatePreset('ALL')
                          setCustomDateFrom('')
                          setCustomDateTo('')
                        }}
                        className="mt-2 text-xs font-bold text-[#D9480F] hover:underline cursor-pointer inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reset Semua Filter</span>
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredList.map((item) => {
                  const isSelected = selectedIds.includes(item.id)
                  const bankText = item.bankAccountCustom || item.kol.bankAccount || ''
                  const isPaid = item.paymentStatus === 'PAID'
                  const isBarter = item.paymentStatus === 'BARTER'
                  const isDraftApproved = item.draftStatus === 'APPROVED'

                  return (
                    <tr
                      key={item.id}
                      className={`group hover:bg-[#FAF8F5]/60 transition-colors ${
                        isSelected ? 'bg-amber-50/40' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="p-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(item.id)}
                          className="rounded border-stone-300 text-[#D9480F] focus:ring-[#D9480F]"
                        />
                      </td>

                      {/* Schedule Date */}
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="font-semibold text-stone-900">{item.scheduleDate}</div>
                        {item.paymentDate && (
                          <div className="text-[10px] text-emerald-700 flex items-center gap-1 mt-0.5 font-medium">
                            <Check className="w-3 h-3" />
                            <span>Paid: {item.paymentDate}</span>
                          </div>
                        )}
                      </td>

                      {/* KOL info */}
                      <td className="p-3.5">
                        <div className="font-bold text-[#1A1715]">{item.kol.name}</div>
                        {item.kol.phoneNumber && (
                          <div className="text-[11px] text-stone-500 font-mono mt-0.5">
                            {item.kol.phoneNumber}
                          </div>
                        )}
                      </td>

                      {/* Outlet */}
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-stone-100 text-stone-800 font-semibold">
                            <Store className="w-3 h-3 text-stone-500" />
                            {item.outlet.name}
                          </span>
                          {item.type === 'DELIVERY' && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                              <Truck className="w-2.5 h-2.5" />
                              Online
                            </span>
                          )}
                          {item.type === 'AGENCY' && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                              <Building2 className="w-2.5 h-2.5" />
                              Agency HDA
                            </span>
                          )}
                          {(item.type === 'TIKTOKGO' || item.type === 'TIKTOK_GO') && (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                              <TikTokIcon className="w-2.5 h-2.5" />
                              TiktokGO
                            </span>
                          )}
                        </div>
                        <span className="block text-[10px] text-stone-400 mt-0.5">
                          {item.outlet.type || 'INTERNAL'}
                        </span>
                      </td>

                      {/* Menu & HPP */}
                      <td className="p-3.5">
                        <div className="text-stone-800 font-medium line-clamp-1">
                          {item.menuGiven || '-'}
                        </div>
                        <div className="text-[11px] text-stone-500 font-mono mt-0.5 flex items-center gap-2">
                          <span>HPP: {formatRupiah(item.hppMenu || 0)}</span>
                          {item.shippingCost && item.shippingCost > 0 ? (
                            <span className="text-blue-600 font-semibold">
                              + Ongkir: {formatRupiah(item.shippingCost)}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* Rate Card (Cash) */}
                      <td className="p-3.5 text-right whitespace-nowrap font-mono font-bold text-stone-900">
                        {item.rateCard > 0 ? (
                          formatRupiah(item.rateCard)
                        ) : (
                          <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md text-[11px]">
                            Barter (Rp 0)
                          </span>
                        )}
                      </td>

                      {/* Total Biaya (Cash + HPP) */}
                      <td className="p-3.5 text-right whitespace-nowrap font-mono font-black text-[#D9480F]">
                        {formatRupiah(item.totalCost || 0)}
                      </td>

                      {/* Draft Status Toggle */}
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <button
                          onClick={() => handleToggleDraft(item.id, item.draftStatus || 'PENDING')}
                          disabled={isPending}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                            isDraftApproved
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                          }`}
                          title="Klik untuk ubah status approval draft"
                        >
                          {isDraftApproved ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Approved</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Pending</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Bank Account with Copy Button */}
                      <td className="p-3.5 min-w-[180px]">
                        {bankText ? (
                          <div className="flex items-center gap-1.5 group">
                            <span className="font-mono text-xs text-stone-800 break-words flex-1">
                              {bankText}
                            </span>
                            <button
                              onClick={() => handleCopyBank(item.id, bankText)}
                              className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 shrink-0 transition-colors cursor-pointer"
                              title="Salin nomor rekening"
                            >
                              {copiedBankId === item.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-stone-400 text-[11px] italic">Belum ada rekening</span>
                        )}
                        {item.paymentReceiptUrl && (() => {
                          const urls = parseReceiptUrls(item.paymentReceiptUrl)
                          if (urls.length === 0) return null
                          return (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {urls.map((url, idx) => (
                                <a
                                  key={idx}
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 hover:bg-emerald-100 transition-colors"
                                  title={`Lihat Bukti Transfer${urls.length > 1 ? ` #${idx + 1}` : ''}`}
                                >
                                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                  {urls.length > 1 ? `Bukti #${idx + 1}` : 'Bukti Transfer'}
                                </a>
                              ))}
                            </div>
                          )
                        })()}
                        {item.paymentNotes && (
                          <div className="text-[10px] text-amber-700 mt-1 italic">
                            Ket: {item.paymentNotes}
                          </div>
                        )}
                      </td>

                      {/* Payment Status Dropdown */}
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <select
                          value={item.paymentStatus}
                          onChange={(e) => handleUpdatePayment(item.id, e.target.value)}
                          disabled={isPending}
                          className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border cursor-pointer focus:outline-none ${
                            isPaid
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : isBarter
                              ? 'bg-blue-50 border-blue-300 text-blue-800'
                              : item.paymentStatus === 'DOWN_PAYMENT'
                              ? 'bg-purple-50 border-purple-300 text-purple-800'
                              : 'bg-red-50 border-red-300 text-red-800'
                          }`}
                        >
                          <option value="UNPAID">Belum Bayar</option>
                          <option value="PAID">Lunas (Done)</option>
                          <option value="BARTER">Barter</option>
                          <option value="DOWN_PAYMENT">DP Sebagian</option>
                        </select>
                      </td>

                      {/* Tgl Transfer (TF) Input */}
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <input
                          type="date"
                          value={item.paymentDate ? new Date(item.paymentDate).toISOString().split('T')[0] : ''}
                          onChange={(e) =>
                            handleUpdatePaymentDate(
                              item.id,
                              item.paymentStatus || 'PAID',
                              e.target.value
                            )
                          }
                          disabled={isPending}
                          title="Ubah Tanggal Transfer (TF)"
                          className="px-2 py-1 text-xs border border-[#EFE8DE] bg-white rounded-lg focus:outline-none focus:ring-1 focus:ring-[#D9480F] font-mono text-stone-800 cursor-pointer"
                        />
                      </td>

                      {/* Action */}
                      <td
                        className={`p-3.5 text-center whitespace-nowrap sticky right-0 z-10 group-hover:bg-[#FAF8F5]/60 shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.08)] ${
                          isSelected ? 'bg-amber-50/40' : 'bg-white'
                        }`}
                      >
                        <button
                          onClick={() => onEdit(item)}
                          className="px-2.5 py-1 text-[11px] font-bold text-stone-600 hover:text-[#D9480F] bg-stone-50 hover:bg-stone-100 rounded-lg border border-stone-200 transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
