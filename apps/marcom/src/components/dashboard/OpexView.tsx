'use client'

import React, { useState, useMemo } from 'react'
import {
  DollarSign,
  TrendingDown,
  TrendingUp,
  Store,
  Calendar,
  Search,
  Plus,
  Download,
  Edit2,
  Trash2,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Receipt,
  FileText,
  Layers,
  Sparkles,
  RotateCw,
  UtensilsCrossed,
  Camera,
  Loader2,
  X,
  Clock,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { unggahLangsung, type LinkUnggah, type PermintaanLink } from '@/lib/upload'
import { bisaDipakaiMarcom, statusOutletMarcom, type MarcomOutletStatus } from '@/lib/outletAktif'
import {
  type OpexSummary,
  type OpexItem,
  MARCOM_EXPENSE_CATEGORIES,
  SUMBER_DANA_RAB,
  isSumberDanaRab,
  labelSumberDana,
  parseReceiptUrls,
  serializeReceiptUrls,
} from '@/lib/opex-constants'
import { CustomSelect, type CustomSelectOption } from '@/components/ui/CustomSelect'
import { CustomDatePicker, getLocalTodayIso } from '@/components/ui/CustomDatePicker'

async function readJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T
  } catch {
    return null
  }
}

async function mintaLinkUnggahNotaViaApi(permintaan: PermintaanLink): Promise<LinkUnggah> {
  const res = await fetch('/api/opex/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(permintaan),
  })
  const data = await readJsonSafe<LinkUnggah>(res)
  if (!data) {
    if (res.status === 401) {
      return { ok: false, pesan: 'Sesi login berakhir. Silakan muat ulang halaman lalu login kembali.' }
    }
    return { ok: false, pesan: 'Gagal menyiapkan unggahan bukti nota. Coba lagi.' }
  }
  return data
}

interface OpexViewProps {
  initialSummary: OpexSummary
  outlets: Array<{ id: string; name: string; type?: string; status?: MarcomOutletStatus; isActive?: boolean }>
  userRole: string
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
]

export default function OpexView({ initialSummary, outlets, userRole }: OpexViewProps) {
  const [summary, setSummary] = useState<OpexSummary>(initialSummary)
  const [selectedMonth, setSelectedMonth] = useState<number>(initialSummary.periodMonth)
  const [selectedYear, setSelectedYear] = useState<number>(initialSummary.periodYear)
  const [outletFilter, setOutletFilter] = useState<string>('ALL')
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'ENDORSEMENT' | 'HPP_MENU' | 'ADS' | 'MANUAL'>('ALL')
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoadingData, setIsLoadingData] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [bannerMessage, setBannerMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const isPending = isLoadingData || isSubmitting

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<OpexItem | null>(null)
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<OpexItem | null>(null)

  // Form States
  const [formDate, setFormDate] = useState<string>('')
  const [formOutletId, setFormOutletId] = useState<string>('GLOBAL')
  const [formCategory, setFormCategory] = useState<string>('CETAK_BRANDING')
  const [formAmount, setFormAmount] = useState<string>('')
  const [formDescription, setFormDescription] = useState<string>('')
  const [formPaymentSource, setFormPaymentSource] = useState<string>('transfer_pusat')
  const [formReceiptUrls, setFormReceiptUrls] = useState<string[]>([])
  const [manualUrlInput, setManualUrlInput] = useState<string>('')
  const [formError, setFormError] = useState<string>('')
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const [uploadProgressText, setUploadProgressText] = useState('')
  const [showManualUrlInput, setShowManualUrlInput] = useState(false)
  const [previewReceiptsModal, setPreviewReceiptsModal] = useState<{ title: string; urls: string[] } | null>(null)

  const monthOptions = useMemo<CustomSelectOption[]>(
    () => MONTH_NAMES.map((name, idx) => ({ value: String(idx + 1), label: name })),
    []
  )

  const yearOptions = useMemo<CustomSelectOption[]>(
    () => [2025, 2026, 2027].map((yr) => ({ value: String(yr), label: String(yr) })),
    []
  )

  const outletStatusById = useMemo(
    () =>
      new Map<string, MarcomOutletStatus>(
        outlets.map((o) => [o.id, statusOutletMarcom(o)])
      ),
    [outlets]
  )

  const outletFilterOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: 'ALL', label: 'Semua Alokasi' },
      { value: 'GLOBAL', label: 'Kantor Pusat / Global' },
      ...outlets.map((o) => {
        const st = statusOutletMarcom(o)
        const suffix = st === 'pending' ? ' (Pending)' : st === 'inactive' ? ' (Nonaktif)' : ''
        return {
          value: o.id,
          label: `${o.name}${suffix}`,
        }
      }),
    ],
    [outlets]
  )

  const modalOutletOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: 'GLOBAL', label: 'Kantor Pusat / Pengeluaran Global' },
      ...outlets
        .filter((o) => bisaDipakaiMarcom(o) || o.id === formOutletId)
        .sort((a, b) => a.name.localeCompare(b.name, 'id'))
        .map((o) => {
          const st = statusOutletMarcom(o)
          const suffix = st === 'pending' ? ' (Pending)' : st === 'inactive' ? ' (Nonaktif)' : ''
          return {
            value: o.id,
            label: `${o.name}${suffix}`,
            sublabel: st === 'pending' ? 'Persiapan pembukaan outlet' : undefined,
          }
        }),
    ],
    [outlets, formOutletId]
  )

  const categoryOptions = useMemo<CustomSelectOption[]>(
    () =>
      Object.entries(MARCOM_EXPENSE_CATEGORIES).map(([val, label]) => ({
        value: val,
        label,
      })),
    []
  )

  const paymentSourceOptions = useMemo<CustomSelectOption[]>(
    () => [
      { value: 'transfer_pusat', label: 'Transfer Kantor Pusat' },
      { value: 'petty_cash', label: 'Kas Operasional / Petty Cash' },
      { value: 'reimburse', label: 'Reimburse Karyawan' },
      { value: SUMBER_DANA_RAB, label: labelSumberDana(SUMBER_DANA_RAB) },
    ],
    []
  )

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    setIsUploadingPhoto(true)
    setFormError('')
    setUploadProgressText(
      files.length > 1
        ? `Mengompresi & mengunggah ${files.length} nota...`
        : 'Mengompresi & mengunggah foto nota...'
    )

    try {
      const supabase = createClient()
      const newUrls: string[] = []
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        if (files.length > 1) {
          setUploadProgressText(`Mengunggah nota ${i + 1} dari ${files.length}...`)
        }
        // Unggah langsung ke Supabase Storage via signed URL dari API stabil (kebal redeploy)
        const hasil = await unggahLangsung({
          supabase,
          file,
          mintaLink: mintaLinkUnggahNotaViaApi,
        })
        newUrls.push(hasil.url)
      }
      if (newUrls.length > 0) {
        setFormReceiptUrls((prev) => [...prev, ...newUrls])
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto nota'
      setFormError(msg)
    } finally {
      setIsUploadingPhoto(false)
      setUploadProgressText('')
      e.target.value = ''
    }
  }

  const handleAddManualUrl = () => {
    const trimmed = manualUrlInput.trim()
    if (!trimmed) return
    setFormReceiptUrls((prev) => [...prev, trimmed])
    setManualUrlInput('')
  }

  const handleRemoveReceipt = (idxToRemove: number) => {
    setFormReceiptUrls((prev) => prev.filter((_, idx) => idx !== idxToRemove))
  }

  const formatRupiah = (val: number) => {
    const rounded = Math.round(Number(val) || 0)
    const sign = rounded < 0 ? '-' : ''
    const formatted = Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    return `${sign}Rp ${formatted}`
  }

  const loadData = async (m: number, y: number, out: string) => {
    setIsLoadingData(true)
    try {
      const params = new URLSearchParams({
        month: String(m),
        year: String(y),
        outlet: out,
      })
      const response = await fetch(`/api/opex?${params.toString()}`, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
      })
      const data = await readJsonSafe<OpexSummary & { error?: string }>(response)
      if (!response.ok || !data || data.error) {
        const msg =
          response.status === 401
            ? 'Sesi login berakhir. Silakan muat ulang halaman untuk masuk kembali.'
            : data?.error || 'Gagal memuat data OPEX'
        setBannerMessage({ type: 'error', text: msg })
        return
      }
      setSummary(data)
    } catch {
      setBannerMessage({ type: 'error', text: 'Gagal terhubung ke server untuk memuat data OPEX.' })
    } finally {
      setIsLoadingData(false)
    }
  }

  const handlePeriodChange = (m: number, y: number) => {
    setSelectedMonth(m)
    setSelectedYear(y)
    void loadData(m, y, outletFilter)
  }

  const handleOutletFilterChange = (out: string) => {
    setOutletFilter(out)
    void loadData(selectedMonth, selectedYear, out)
  }

  const handleOpenAdd = () => {
    setEditingItem(null)
    setFormDate(getLocalTodayIso())
    setFormOutletId('GLOBAL')
    setFormCategory('CETAK_BRANDING')
    setFormAmount('')
    setFormDescription('')
    setFormPaymentSource('transfer_pusat')
    setFormReceiptUrls([])
    setManualUrlInput('')
    setIsUploadingPhoto(false)
    setUploadProgressText('')
    setShowManualUrlInput(false)
    setFormError('')
    setIsModalOpen(true)
  }

  const handleOpenEdit = (item: OpexItem) => {
    setEditingItem(item)
    setFormDate(item.date)
    setFormOutletId(item.outletId || 'GLOBAL')
    setFormCategory(item.category)
    setFormAmount(item.amount.toString())
    setFormDescription(item.description)
    setFormPaymentSource(item.paymentSource)
    const urls = parseReceiptUrls(item.receiptUrl)
    setFormReceiptUrls(urls)
    setManualUrlInput('')
    setIsUploadingPhoto(false)
    setUploadProgressText('')
    setShowManualUrlInput(urls.some((u: string) => !u.includes('supabase.co')))
    setFormError('')
    setIsModalOpen(true)
  }

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')

    if (!formDate) {
      setFormError('Tanggal pengeluaran wajib dipilih.')
      return
    }

    const serializedReceiptUrl = serializeReceiptUrls(formReceiptUrls)

    const payload: Record<string, string | null> = editingItem
      ? {
          id: editingItem.sourceId,
          source: editingItem.source,
          sourceId: editingItem.sourceId,
          category: formCategory,
          date: formDate,
          expenseDate: formDate,
          outletId: formOutletId,
          amount: formAmount,
          description: formDescription,
          paymentSource: formPaymentSource,
          receiptUrl: serializedReceiptUrl,
        }
      : {
          expenseDate: formDate,
          outletId: formOutletId,
          category: formCategory,
          amount: formAmount,
          description: formDescription,
          paymentSource: formPaymentSource,
          receiptUrl: serializedReceiptUrl,
        }

    setIsSubmitting(true)
    try {
      const response = await fetch('/api/opex', {
        method: editingItem ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      })

      const res = await readJsonSafe<{ success?: boolean; error?: string }>(response)
      if (!response.ok || res?.error) {
        const msg =
          response.status === 401
            ? 'Sesi login berakhir. Silakan muat ulang halaman lalu login kembali.'
            : res?.error || 'Gagal menyimpan pengeluaran. Coba lagi.'
        setFormError(msg)
        return
      }

      setIsModalOpen(false)
      setBannerMessage({
        type: 'success',
        text: editingItem
          ? 'Perubahan pengeluaran berhasil disimpan dan disinkronkan ke Finance!'
          : 'Pengeluaran baru berhasil dicatat dan disinkronkan ke Finance!',
      })
      void loadData(selectedMonth, selectedYear, outletFilter)
    } catch {
      setFormError('Gagal terhubung ke server saat menyimpan pengeluaran. Periksa koneksi lalu coba lagi.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteExpense = async () => {
    if (!deleteConfirmItem) return
    setIsSubmitting(true)
    try {
      const params = new URLSearchParams({ id: deleteConfirmItem.sourceId })
      const response = await fetch(`/api/opex?${params.toString()}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      })
      const res = await readJsonSafe<{ success?: boolean; error?: string }>(response)
      if (!response.ok || res?.error) {
        const msg =
          response.status === 401
            ? 'Sesi login berakhir. Silakan muat ulang halaman lalu login kembali.'
            : res?.error || 'Gagal menghapus pengeluaran.'
        setBannerMessage({ type: 'error', text: msg })
        return
      }

      setBannerMessage({
        type: 'success',
        text: 'Pengeluaran berhasil dihapus dari Marcom dan Finance.',
      })
      setDeleteConfirmItem(null)
      void loadData(selectedMonth, selectedYear, outletFilter)
    } catch {
      setBannerMessage({ type: 'error', text: 'Gagal terhubung ke server saat menghapus pengeluaran.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Filter items based on source and search query
  const filteredItems = useMemo(() => {
    return summary.items.filter((item) => {
      let matchSource = true
      if (sourceFilter === 'HPP_MENU') {
        matchSource = item.category === 'HPP_MENU'
      } else if (sourceFilter === 'ENDORSEMENT') {
        matchSource = item.source === 'ENDORSEMENT' && item.category !== 'HPP_MENU'
      } else if (sourceFilter !== 'ALL') {
        matchSource = item.source === sourceFilter
      }

      const query = searchTerm.toLowerCase().trim()
      const matchSearch =
        !query ||
        item.description.toLowerCase().includes(query) ||
        item.outletName.toLowerCase().includes(query) ||
        item.categoryLabel.toLowerCase().includes(query)
      return matchSource && matchSearch
    })
  }, [summary.items, sourceFilter, searchTerm])

  const exportCSV = () => {
    const headers = ['Tanggal', 'Sumber', 'Kategori', 'Alokasi Outlet', 'Keterangan', 'Sumber Dana', 'Nominal (Rp)']
    const rows = filteredItems.map((item) => [
      `"${item.date}"`,
      `"${item.category === 'HPP_MENU' ? 'HPP KOL' : item.source}"`,
      `"${item.categoryLabel}"`,
      `"${item.outletName}"`,
      `"${item.description.replace(/"/g, '""')}"`,
      `"${isSumberDanaRab(item.paymentSource) ? 'Dana RAB (informasi, tidak dihitung)' : item.paymentSource === 'cogs_internal' ? 'Bahan Baku (Non-Tunai)' : item.paymentSource}"`,
      item.amount,
    ])
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    link.setAttribute('download', `OPEX_Marcom_${selectedMonth}_${selectedYear}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="space-y-6">
      {/* Banner Notifikasi */}
      {bannerMessage && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-sm ${
            bannerMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <span>{bannerMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="text-stone-400 hover:text-stone-600 text-xs font-semibold ml-4"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Header Filter & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white p-4 rounded-2xl border border-[#EFE8DE] shadow-xs">
        {/* Periode Selector */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <CustomSelect
              value={String(selectedMonth)}
              options={monthOptions}
              onChange={(val) => handlePeriodChange(Number.parseInt(val, 10), selectedYear)}
              size="sm"
              icon={<Calendar className="w-3.5 h-3.5 text-[#D9480F]" />}
              className="min-w-[126px]"
              ariaLabel="Pilih bulan periode"
            />
            <CustomSelect
              value={String(selectedYear)}
              options={yearOptions}
              onChange={(val) => handlePeriodChange(selectedMonth, Number.parseInt(val, 10))}
              size="sm"
              className="min-w-[82px]"
              ariaLabel="Pilih tahun periode"
            />
          </div>

          {/* Filter Cabang Outlet */}
          <CustomSelect
            value={outletFilter}
            options={outletFilterOptions}
            onChange={(val) => handleOutletFilterChange(val)}
            size="sm"
            searchable
            searchPlaceholder="Cari outlet..."
            icon={<Store className="w-3.5 h-3.5 text-stone-500" />}
            className="min-w-[180px] max-w-[220px]"
            menuMinWidth={220}
            ariaLabel="Filter cabang outlet"
          />

          <button
            type="button"
            onClick={() => void loadData(selectedMonth, selectedYear, outletFilter)}
            disabled={isPending}
            title="Refresh Data"
            className="p-2 rounded-xl bg-[#FAF8F5] hover:bg-stone-100 text-stone-600 border border-[#EFE8DE] transition-colors cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin text-[#D9480F]' : ''}`} />
          </button>
        </div>

        {/* Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={exportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-50 text-stone-700 border border-[#EFE8DE] rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-stone-500" />
            <span>Ekspor CSV</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D9480F] hover:bg-[#B83808] text-white rounded-xl text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Catat Pengeluaran OPEX</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {/* Total OPEX */}
        <div className="bg-white p-4 rounded-2xl border border-[#EFE8DE] shadow-xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium mb-1">
            <span>Total Realisasi OPEX</span>
            <span className="p-1.5 bg-stone-100 rounded-lg text-stone-700">
              <DollarSign className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-xl font-bold font-mono text-stone-900 truncate">
            {formatRupiah(summary.totalOpex)}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            {summary.totalBudget > 0
              ? `${Math.round((summary.totalOpex / summary.totalBudget) * 100)}% dari target budget`
              : 'Target budget belum diisi'}
          </p>
        </div>

        {/* Endorsement Cash & Ongkir */}
        <div className="bg-white p-4 rounded-2xl border border-[#EFE8DE] shadow-xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium mb-1">
            <span>Endorsement Cash</span>
            <span className="p-1.5 bg-purple-50 text-purple-700 rounded-lg">
              <Receipt className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-xl font-bold font-mono text-purple-900 truncate">
            {formatRupiah(summary.totalEndorsement)}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">Rate card paid & ongkir</p>
        </div>

        {/* HPP Menu Jatah KOL */}
        <div className="bg-white p-4 rounded-2xl border border-[#EFE8DE] shadow-xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium mb-1">
            <span>HPP Menu KOL</span>
            <span className="p-1.5 bg-rose-50 text-rose-700 rounded-lg">
              <UtensilsCrossed className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-xl font-bold font-mono text-rose-900 truncate">
            {formatRupiah(summary.totalHppMenu || 0)}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">Jatah menu complimentary</p>
        </div>

        {/* Ads Spent */}
        <div className="bg-white p-4 rounded-2xl border border-[#EFE8DE] shadow-xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium mb-1">
            <span>Ads & Paid Traffic</span>
            <span className="p-1.5 bg-blue-50 text-blue-700 rounded-lg">
              <Layers className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-xl font-bold font-mono text-blue-900 truncate">
            {formatRupiah(summary.totalAds)}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">Realisasi spent TikTok/IG Ads</p>
        </div>

        {/* Manual Operasional */}
        <div className="bg-white p-4 rounded-2xl border border-[#EFE8DE] shadow-xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium mb-1">
            <span>Operasional Manual</span>
            <span className="p-1.5 bg-amber-50 text-amber-700 rounded-lg">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-xl font-bold font-mono text-amber-900 truncate">
            {formatRupiah(summary.totalManual)}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">Cetak, tools, transport, event</p>
          {summary.totalRab > 0 && (
            <p
              className="text-[11px] text-sky-800 bg-sky-50 border border-sky-200/80 rounded-md px-1.5 py-0.5 mt-1.5"
              title="Biaya yang ditanggung Dana RAB pembukaan outlet. Hanya informasi: tidak masuk Total OPEX maupun pemakaian budget."
            >
              Ditanggung RAB: <b className="font-mono">{formatRupiah(summary.totalRab)}</b> (tidak dihitung)
            </p>
          )}
        </div>

        {/* Sisa Budget */}
        <div className="bg-white p-4 rounded-2xl border border-[#EFE8DE] shadow-xs">
          <div className="flex items-center justify-between text-stone-500 text-xs font-medium mb-1">
            <span>Sisa Budget Marcom</span>
            <span
              className={`p-1.5 rounded-lg ${
                summary.remainingBudget >= 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {summary.remainingBudget >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5" />
              )}
            </span>
          </div>
          <div
            className={`text-xl font-bold font-mono truncate ${
              summary.remainingBudget >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatRupiah(summary.remainingBudget)}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            Target: {formatRupiah(summary.totalBudget)}
          </p>
        </div>
      </div>

      {/* Filter Sumber Biaya & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-[#EFE8DE] shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Source Tabs */}
          <div className="flex items-center gap-1.5 bg-[#FAF8F5] p-1 rounded-xl border border-[#EFE8DE] w-full sm:w-auto overflow-x-auto">
            <button
              type="button"
              onClick={() => setSourceFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                sourceFilter === 'ALL'
                  ? 'bg-[#1C1917] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Semua ({summary.items.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('ENDORSEMENT')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                sourceFilter === 'ENDORSEMENT'
                  ? 'bg-[#1C1917] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Endorsement Cash
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('HPP_MENU')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                sourceFilter === 'HPP_MENU'
                  ? 'bg-[#1C1917] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              HPP Menu KOL
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('ADS')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                sourceFilter === 'ADS'
                  ? 'bg-[#1C1917] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Ads
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('MANUAL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                sourceFilter === 'MANUAL'
                  ? 'bg-[#1C1917] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Manual
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari deskripsi, kategori, outlet..."
              className="w-full pl-9 pr-8 py-1.5 text-xs border border-[#EFE8DE] rounded-xl bg-white focus:outline-none focus:border-[#D9480F]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 cursor-pointer"
                aria-label="Hapus pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Tabel Pengeluaran OPEX */}
        <div className="overflow-x-auto rounded-xl border border-[#EFE8DE]">
          <table className="w-full text-left text-xs text-stone-700">
            <thead className="bg-[#FAF8F5] text-stone-600 uppercase text-[10px] tracking-wider border-b border-[#EFE8DE]">
              <tr>
                <th className="py-3 px-3.5 font-bold">Tanggal</th>
                <th className="py-3 px-3.5 font-bold">Sumber & Kategori</th>
                <th className="py-3 px-3.5 font-bold">Alokasi Outlet</th>
                <th className="py-3 px-3.5 font-bold">Keterangan</th>
                <th className="py-3 px-3.5 font-bold">Metode / Dana</th>
                <th className="py-3 px-3.5 font-bold text-right">Nominal (Rp)</th>
                <th className="py-3 px-3.5 font-bold text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DE] bg-white font-medium">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-stone-400">
                    <FileText className="w-7 h-7 mx-auto mb-1.5 opacity-40 text-stone-400" />
                    <span>Belum ada data pengeluaran untuk filter periode ini.</span>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-stone-50/80 transition-colors">
                    {/* Tanggal */}
                    <td className="py-3 px-3.5 whitespace-nowrap text-stone-600 font-mono">
                      {item.date}
                    </td>

                    {/* Sumber & Kategori */}
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                            item.category === 'HPP_MENU'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : item.source === 'ENDORSEMENT'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : item.source === 'ADS'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {item.category === 'HPP_MENU' ? 'HPP KOL' : item.source}
                        </span>
                        <span className="text-stone-800 font-semibold">{item.categoryLabel}</span>
                        {isSumberDanaRab(item.paymentSource) && (
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-sky-50 text-sky-700 border-sky-200"
                            title="Ditanggung Dana RAB pembukaan outlet. Hanya informasi, tidak masuk total OPEX."
                          >
                            RAB · tidak dihitung
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Alokasi Outlet */}
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-stone-700">
                        <Store className="w-3 h-3 text-stone-400" />
                        <span>{item.outletName}</span>
                        {item.outletId && outletStatusById.get(item.outletId) === 'pending' && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-2.5 h-2.5" />
                            <span>Pending</span>
                          </span>
                        )}
                      </span>
                    </td>

                    {/* Keterangan */}
                    <td className="py-3 px-3.5 max-w-xs text-stone-800" title={item.description}>
                      <span className="truncate inline-block max-w-[200px] align-middle">{item.description}</span>
                      {item.receiptUrl && (() => {
                        const urls = parseReceiptUrls(item.receiptUrl)
                        if (urls.length === 0) return null
                        if (urls.length === 1) {
                          return (
                            <a
                              href={urls[0]}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 text-[#D9480F] hover:underline ml-1.5 align-middle"
                            >
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D9480F] bg-orange-50 px-1.5 py-0.5 rounded-md border border-orange-200/80 hover:bg-orange-100 transition-colors">
                                <Camera className="w-2.5 h-2.5 shrink-0" />
                                <span>Foto Nota</span>
                                <ExternalLink className="w-2 h-2 shrink-0" />
                              </span>
                            </a>
                          )
                        }
                        return (
                          <button
                            type="button"
                            onClick={() => setPreviewReceiptsModal({ title: item.description, urls })}
                            className="inline-flex items-center gap-0.5 text-[#D9480F] hover:underline ml-1.5 align-middle cursor-pointer"
                            title="Klik untuk melihat semua foto nota"
                          >
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D9480F] bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200/80 hover:bg-orange-100 transition-colors">
                              <Camera className="w-2.5 h-2.5 shrink-0" />
                              <span>{urls.length} Foto Nota</span>
                              <ExternalLink className="w-2 h-2 shrink-0" />
                            </span>
                          </button>
                        )
                      })()}
                    </td>

                    {/* Metode Pembayaran */}
                    <td className="py-3 px-3.5 whitespace-nowrap text-stone-600">
                      {item.paymentSource === 'cogs_internal' ? (
                        <span className="text-[11px] font-semibold text-rose-800 bg-rose-50 border border-rose-200/80 px-2 py-0.5 rounded-md">
                          Bahan Baku / Non-Tunai
                        </span>
                      ) : isSumberDanaRab(item.paymentSource) ? (
                        <span className="text-[11px] font-semibold text-sky-800 bg-sky-50 border border-sky-200/80 px-2 py-0.5 rounded-md">
                          {labelSumberDana(item.paymentSource)}
                        </span>
                      ) : (
                        <span className="capitalize">{item.paymentSource.replace('_', ' ')}</span>
                      )}
                    </td>

                    {/* Nominal */}
                    <td
                      className={`py-3 px-3.5 whitespace-nowrap text-right font-mono font-bold ${
                        isSumberDanaRab(item.paymentSource) ? 'text-stone-400 line-through decoration-stone-300' : 'text-stone-900'
                      }`}
                      title={isSumberDanaRab(item.paymentSource) ? 'Ditanggung RAB: tidak masuk total OPEX' : undefined}
                    >
                      {formatRupiah(item.amount)}
                    </td>

                    {/* Aksi */}
                    <td className="py-3 px-3.5 whitespace-nowrap text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                          title="Edit Pengeluaran"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {item.source === 'MANUAL' && (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmItem(item)}
                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Pengeluaran"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: TAMBAH / EDIT PENGELUARAN MANUAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-[#EFE8DE] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#EFE8DE] pb-3">
              <h3 className="text-base font-bold text-stone-900">
                {editingItem
                  ? editingItem.category === 'HPP_MENU'
                    ? 'Edit HPP Menu Jatah KOL'
                    : editingItem.category === 'transport'
                    ? 'Edit Ongkir Sample Delivery'
                    : editingItem.category === 'endorsement'
                    ? 'Edit Fee Rate Card Endorsement'
                    : editingItem.source === 'ADS'
                    ? 'Edit Realisasi Biaya Ads'
                    : 'Edit Pengeluaran Manual'
                  : 'Catat Pengeluaran OPEX Marcom'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 hover:bg-stone-100 p-1.5 rounded-lg cursor-pointer transition-colors"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Context Info Box for Endorsement / Ads */}
            {editingItem && editingItem.source === 'ENDORSEMENT' && (
              <div className="p-3 bg-purple-50/70 border border-purple-200/80 rounded-xl text-stone-800 text-xs space-y-1">
                <div className="flex items-center justify-between font-bold text-purple-900">
                  <span>Sumber: Endorsement ({editingItem.outletName})</span>
                  <a
                    href="/dashboard/endorsements"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#D9480F] hover:underline inline-flex items-center gap-1 font-semibold"
                  >
                    Buka Endorsements <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-[11px] text-stone-600">
                  {editingItem.category === 'HPP_MENU'
                    ? 'Perubahan nominal HPP di sini akan otomatis memperbarui nilai HPP menu pada endorsement KOL dan pagu budget outlet, serta disinkronkan ke Finance.'
                    : 'Perubahan nominal di sini akan otomatis memperbarui data biaya endorsement KOL dan disinkronkan ke Finance.'}
                </p>
              </div>
            )}

            {editingItem && editingItem.source === 'ADS' && (
              <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl text-stone-800 text-xs space-y-1">
                <div className="flex items-center justify-between font-bold text-blue-900">
                  <span>Sumber: Ads / Paid Traffic ({editingItem.outletName})</span>
                  <a
                    href="/dashboard/ads"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#D9480F] hover:underline inline-flex items-center gap-1 font-semibold"
                  >
                    Buka Ads <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-[11px] text-stone-600">
                  Perubahan nominal spent di sini akan memperbarui realisasi biaya kampanye iklan dan disinkronkan ke Finance.
                </p>
              </div>
            )}

            {formError && (
              <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveExpense} className="space-y-3.5 text-xs">
              {/* Tanggal & Alokasi Outlet */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Tanggal Pengeluaran *
                  </label>
                  <CustomDatePicker
                    value={formDate}
                    onChange={setFormDate}
                    ariaLabel="Tanggal Pengeluaran"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Alokasi Outlet / Pusat *
                  </label>
                  {editingItem && editingItem.source !== 'MANUAL' ? (
                    <input
                      type="text"
                      disabled
                      value={editingItem.outletName}
                      className="w-full px-3 py-2 border border-[#EFE8DE] rounded-xl bg-stone-100 text-stone-600 cursor-not-allowed font-medium"
                    />
                  ) : (
                    <CustomSelect
                      value={formOutletId}
                      options={modalOutletOptions}
                      onChange={setFormOutletId}
                      searchable
                      searchPlaceholder="Cari outlet..."
                      ariaLabel="Alokasi Outlet atau Pusat"
                    />
                  )}
                </div>
              </div>

              {/* Kategori & Sumber Dana */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Kategori Pengeluaran *
                  </label>
                  {editingItem && editingItem.source !== 'MANUAL' ? (
                    <input
                      type="text"
                      disabled
                      value={editingItem.categoryLabel}
                      className="w-full px-3 py-2 border border-[#EFE8DE] rounded-xl bg-stone-100 text-stone-600 cursor-not-allowed font-medium"
                    />
                  ) : (
                    <CustomSelect
                      value={formCategory}
                      options={categoryOptions}
                      onChange={setFormCategory}
                      ariaLabel="Kategori Pengeluaran"
                    />
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Sumber Dana / Pembayaran *
                  </label>
                  {editingItem && editingItem.source !== 'MANUAL' ? (
                    <input
                      type="text"
                      disabled
                      value={
                        editingItem.paymentSource === 'cogs_internal'
                          ? 'Bahan Baku / Non-Tunai'
                          : editingItem.paymentSource.replace('_', ' ')
                      }
                      className="w-full px-3 py-2 border border-[#EFE8DE] rounded-xl bg-stone-100 text-stone-600 cursor-not-allowed font-medium capitalize"
                    />
                  ) : (
                    <CustomSelect
                      value={formPaymentSource}
                      options={paymentSourceOptions}
                      onChange={setFormPaymentSource}
                      ariaLabel="Sumber Dana atau Pembayaran"
                    />
                  )}
                  {isSumberDanaRab(formPaymentSource) && (!editingItem || editingItem.source === 'MANUAL') && (
                    <p className="mt-1 text-[11px] text-sky-800 bg-sky-50 border border-sky-200/80 rounded-lg px-2 py-1">
                      Sudah ditanggung RAB pembukaan outlet: dicatat sebagai <b>informasi saja</b>, tidak masuk
                      OPEX, budget, maupun laba.
                    </p>
                  )}
                </div>
              </div>

              {/* Nominal Biaya */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  {editingItem?.category === 'HPP_MENU'
                    ? 'Nominal HPP Menu (Rp) *'
                    : editingItem?.category === 'endorsement'
                    ? 'Nominal Fee Rate Card (Rp) *'
                    : editingItem?.category === 'transport'
                    ? 'Nominal Ongkir (Rp) *'
                    : editingItem?.source === 'ADS'
                    ? 'Nominal Spent Iklan (Rp) *'
                    : 'Nominal Biaya (Rp) *'}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-stone-400 font-bold">
                    Rp
                  </span>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="Contoh: 150000"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-[#EFE8DE] rounded-xl bg-white focus:outline-none focus:border-[#D9480F] font-mono font-bold"
                  />
                </div>
              </div>

              {/* Deskripsi */}
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  {editingItem?.category === 'HPP_MENU'
                    ? 'Rincian Menu Complimentary (Jatah KOL)'
                    : editingItem?.category === 'endorsement'
                    ? 'Catatan Pembayaran Fee'
                    : editingItem?.category === 'transport'
                    ? 'Keterangan / Nomor Resi'
                    : editingItem?.source === 'ADS'
                    ? 'Nama Akun / Kampanye Iklan'
                    : 'Keterangan / Deskripsi *'}
                </label>
                <textarea
                  required={!editingItem || editingItem.source === 'MANUAL'}
                  rows={2}
                  placeholder={
                    editingItem?.category === 'HPP_MENU'
                      ? 'Contoh: 1x Shawarma Beef Large, 1x Ice Tea'
                      : 'Contoh: Cetak x-banner promo bundling 2 pcs cabang Pajajaran'
                  }
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-[#EFE8DE] rounded-xl bg-white focus:outline-none focus:border-[#D9480F]"
                />
              </div>

              {/* Foto Bukti / Nota Struk */}
              {(!editingItem || editingItem.source === 'MANUAL' || editingItem.source === 'ADS') && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold text-stone-700">
                      Foto Bukti / Nota Struk {formReceiptUrls.length > 0 && `(${formReceiptUrls.length} Nota)`}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowManualUrlInput(!showManualUrlInput)}
                      className="text-[11px] text-stone-400 hover:text-[#D9480F] transition-colors underline cursor-pointer"
                    >
                      {showManualUrlInput ? 'Sembunyikan Link Manual' : '+ Input Link Manual'}
                    </button>
                  </div>

                  {/* Daftar Nota yang Sudah Terlampir */}
                  {formReceiptUrls.length > 0 && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                        {formReceiptUrls.map((url, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 border border-[#EFE8DE] bg-[#FAF8F5] rounded-xl flex items-center justify-between gap-2.5 shadow-2xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {url.toLowerCase().includes('.pdf') ? (
                                <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-red-600 shrink-0">
                                  <FileText className="w-5 h-5" />
                                </div>
                              ) : (
                                <img
                                  src={url}
                                  alt={`Nota ${idx + 1}`}
                                  className="w-10 h-10 rounded-lg object-cover border border-[#EFE8DE] bg-white shrink-0"
                                  onError={(e) => {
                                    (e.currentTarget as any).style.display = 'none'
                                  }}
                                />
                              )}
                              <div className="min-w-0">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200">
                                  <CheckCircle2 className="w-2.5 h-2.5" /> Nota #{idx + 1}
                                </span>
                                <div>
                                  <a
                                    href={url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[11px] text-[#D9480F] hover:underline inline-flex items-center gap-1 font-semibold mt-0.5 truncate max-w-[130px]"
                                  >
                                    Lihat Bukti <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                  </a>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveReceipt(idx)}
                              className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
                              title={`Hapus Nota #${idx + 1}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Tombol Tambah Nota Lainnya */}
                      <label
                        className={`w-full py-2.5 px-3 border border-dashed rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all ${
                          isUploadingPhoto
                            ? 'border-[#D9480F] bg-orange-50/40 cursor-wait text-[#D9480F]'
                            : 'border-orange-300 bg-orange-50/30 hover:bg-orange-50 text-[#D9480F] font-semibold text-xs'
                        }`}
                      >
                        <input
                          type="file"
                          multiple
                          accept="image/*,application/pdf"
                          className="hidden"
                          disabled={isUploadingPhoto}
                          onChange={handleReceiptFileChange}
                        />
                        {isUploadingPhoto ? (
                          <div className="flex items-center gap-2 text-xs font-semibold">
                            <Loader2 className="w-4 h-4 animate-spin text-[#D9480F]" />
                            <span>{uploadProgressText || 'Mengunggah nota...'}</span>
                          </div>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>+ Tambah Nota Lainnya (Bisa pilih multiple)</span>
                          </>
                        )}
                      </label>
                    </div>
                  )}

                  {/* Dropzone Utama bila belum ada nota sama sekali */}
                  {formReceiptUrls.length === 0 && (
                    <label
                      className={`relative border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                        isUploadingPhoto
                          ? 'border-[#D9480F] bg-orange-50/40 cursor-wait'
                          : 'border-[#EFE8DE] hover:border-[#D9480F] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      <input
                        type="file"
                        multiple
                        accept="image/*,application/pdf"
                        className="hidden"
                        disabled={isUploadingPhoto}
                        onChange={handleReceiptFileChange}
                      />
                      {isUploadingPhoto ? (
                        <div className="flex flex-col items-center gap-1.5 py-2">
                          <Loader2 className="w-6 h-6 text-[#D9480F] animate-spin" />
                          <p className="text-xs font-bold text-stone-700">{uploadProgressText || 'Mengompresi & mengunggah foto bukti...'}</p>
                          <p className="text-[11px] text-stone-400">Menyimpan ke cloud storage...</p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1 py-1">
                          <div className="w-10 h-10 rounded-full bg-orange-100/70 flex items-center justify-center text-[#D9480F] mb-1">
                            <Camera className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-bold text-stone-800">
                            Upload Bukti Nota (Bisa pilih lebih dari 1 file)
                          </p>
                          <p className="text-[11px] text-stone-400">
                            Format JPG, PNG, WEBP, atau PDF (otomatis dikompres)
                          </p>
                        </div>
                      )}
                    </label>
                  )}

                  {/* Form Input Manual URL */}
                  {showManualUrlInput && (
                    <div className="p-3 border border-[#EFE8DE] bg-[#FAF8F5] rounded-xl space-y-2 animate-in fade-in duration-150">
                      <p className="text-[11px] font-semibold text-stone-600">Tambah Tautan Nota Manual (Google Drive / Link Cloud):</p>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          placeholder="https://drive.google.com/... atau link nota"
                          value={manualUrlInput}
                          onChange={(e) => setManualUrlInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              handleAddManualUrl()
                            }
                          }}
                          className="flex-1 px-3 py-1.5 border border-[#EFE8DE] rounded-lg bg-white focus:outline-none focus:border-[#D9480F] text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleAddManualUrl}
                          disabled={!manualUrlInput.trim()}
                          className="px-3 py-1.5 bg-[#D9480F] hover:bg-[#B83808] disabled:opacity-50 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                        >
                          Tambah
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#EFE8DE]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-xl font-semibold transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isPending || isUploadingPhoto}
                  className="px-5 py-2 bg-[#D9480F] hover:bg-[#B83808] text-white rounded-xl font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {isPending ? 'Menyimpan...' : isUploadingPhoto ? 'Mengunggah Nota...' : editingItem ? 'Simpan Perubahan' : 'Catat Pengeluaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Preview Semua Bukti Nota */}
      {previewReceiptsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col p-5 sm:p-6 shadow-xl border border-stone-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3 shrink-0">
              <div>
                <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#D9480F]" />
                  Bukti Nota Struk ({previewReceiptsModal.urls.length} Nota)
                </h3>
                <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">
                  {previewReceiptsModal.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReceiptsModal(null)}
                className="p-1 rounded-lg hover:bg-stone-100 text-stone-400 hover:text-stone-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 my-3 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {previewReceiptsModal.urls.map((url, idx) => (
                  <div key={idx} className="border border-stone-200 rounded-xl overflow-hidden bg-stone-50 flex flex-col">
                    <div className="p-2 bg-white border-b border-stone-100 flex items-center justify-between text-xs font-bold text-stone-700">
                      <span>Nota #{idx + 1}</span>
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#D9480F] hover:underline inline-flex items-center gap-1 font-semibold text-[11px]"
                      >
                        Buka Tab Baru <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="p-2 flex items-center justify-center min-h-[160px] max-h-[260px] overflow-hidden">
                      {url.toLowerCase().includes('.pdf') ? (
                        <div className="flex flex-col items-center gap-2 py-6 text-stone-600">
                          <FileText className="w-10 h-10 text-red-500" />
                          <span className="text-xs font-semibold">Dokumen PDF</span>
                        </div>
                      ) : (
                        <img
                          src={url}
                          alt={`Nota ${idx + 1}`}
                          className="max-h-[240px] w-full object-contain rounded-lg"
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-stone-100 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewReceiptsModal(null)}
                className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs rounded-xl cursor-pointer transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-[#EFE8DE] space-y-3">
            <h4 className="text-sm font-bold text-stone-900">Hapus Pengeluaran Ini?</h4>
            <p className="text-xs text-stone-600">
              Pengeluaran &quot;{deleteConfirmItem.description}&quot; sebesar{' '}
              <strong className="text-stone-900">{formatRupiah(deleteConfirmItem.amount)}</strong> akan
              dihapus dari Marcom dan catatan Finance Supabase.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                className="px-3.5 py-1.5 text-xs text-stone-600 hover:bg-stone-100 rounded-xl font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteExpense}
                disabled={isPending}
                className="px-4 py-1.5 text-xs bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold transition-colors shadow-xs"
              >
                {isPending ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
