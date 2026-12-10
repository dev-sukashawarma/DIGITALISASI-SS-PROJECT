'use client'

import React, { useState } from 'react'
import { Wallet, Clock, History, Filter, Store, CheckCircle2, XCircle, ArrowRight, Loader2, Camera, X, Download, Search, FileSpreadsheet, FileText, RotateCcw, Send } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { usePettyCashRequests } from '@/hooks/usePettyCash'
import { bukaKembaliTopupDaruratAction } from '@/app/actions/pettyCash'
import { tanggalWaktu } from '@/lib/format'
import type { PettyCashTopup } from '@/lib/types'
import { labelStatusPettyCash, sedangBerjalan } from '@/lib/pettyCash/tahap'
import { bisaProsesDaruratTopup } from '@/lib/pettyCash/jamBatas'
import { exportPettyCashCSV, exportPettyCashPDF } from '@/lib/exportPettyCash'
import { outletBisaModalAwal, type OutletModalAwal } from '@/lib/pettyCash/modalAwal'
import { KirimModalAwalModal } from './KirimModalAwalModal'

const formatRupiah = (val: number) => `Rp ${val.toLocaleString('id-ID')}`

function parseFinanceNote(description?: string | null) {
  if (!description) return { mainReason: '', financeNote: null }

  const splitMarker = '📌 ['
  if (description.includes(splitMarker)) {
    const parts = description.split(splitMarker)
    const mainReason = parts[0].trim()
    const financeNote = parts[1].replace(/\]$/, '').trim()
    return { mainReason, financeNote }
  }

  if (description.includes('(Catatan Finance:')) {
    const parts = description.split('(Catatan Finance:')
    const mainReason = parts[0].trim()
    const financeNote = 'Catatan Finance:' + parts[1].replace(/\)$/, '').trim()
    return { mainReason, financeNote }
  }

  return { mainReason: description, financeNote: null }
}

function ProofImageLightbox({ imageUrl, onClose }: { imageUrl: string | null; onClose: () => void }) {
  const [imgError, setImgError] = useState(false)

  if (!imageUrl) return null
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-suka-ink/80 backdrop-blur-sm animate-in fade-in duration-200 font-sans">
      <div className="relative bg-white rounded-3xl overflow-hidden shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col border border-suka-gray-200">
        <div className="p-4 border-b border-suka-gray-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-suka-orange/10 text-suka-orange flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <h3 className="font-extrabold text-suka-brown text-sm">Foto Bukti Transfer Finance</h3>
          </div>
          <button
            type="button"
            onClick={() => { setImgError(false); onClose(); }}
            className="w-8 h-8 rounded-full bg-suka-gray-100 hover:bg-suka-gray-200 text-suka-gray-500 hover:text-suka-brown flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto flex-1 flex items-center justify-center bg-suka-gray-50 min-h-[250px]">
          {imgError ? (
            <div className="text-center p-6 text-suka-gray-500">
              <Camera className="w-10 h-10 mx-auto text-suka-gray-300 mb-2" />
              <p className="font-bold text-sm text-suka-brown">Gambar tidak dapat ditampilkan langsung</p>
              <p className="text-xs text-suka-gray-400 mt-1 mb-3">Klik tombol di bawah untuk membuka gambar secara utuh di tab baru.</p>
              <a
                href={imageUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-suka-orange text-white rounded-xl font-bold text-xs hover:bg-orange-600 transition-colors shadow-sm"
              >
                Buka Foto Utuh
              </a>
            </div>
          ) : (
            <img 
              src={imageUrl} 
              alt="Bukti Transfer" 
              onError={() => setImgError(true)}
              className="max-h-[65vh] w-auto object-contain rounded-2xl shadow-md border border-suka-gray-200" 
            />
          )}
        </div>
        <div className="p-4 bg-suka-gray-50 border-t border-suka-gray-100 flex items-center justify-between shrink-0 text-xs">
          <span className="text-suka-gray-500 font-semibold">Lampiran Bukti Transfer Resmi</span>
          <a
            href={imageUrl}
            target="_blank"
            rel="noreferrer"
            download="Bukti_Transfer_Petty_Cash.jpg"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-suka-orange text-white rounded-xl font-bold hover:bg-orange-600 transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" /> Unduh / Foto Utuh
          </a>
        </div>
      </div>
    </div>
  )
}

export function FinancePettyCashList({
  initialRequests,
  outlets = [],
}: {
  initialRequests?: PettyCashTopup[]
  outlets?: OutletModalAwal[]
}) {
  const { data: allRequests, isLoading } = usePettyCashRequests(undefined, initialRequests)
  const [modalAwalOpen, setModalAwalOpen] = useState(false)
  const outletModalAwal = React.useMemo(
    () => outletBisaModalAwal(outlets, allRequests ?? []),
    [outlets, allRequests],
  )
  const queryClient = useQueryClient()
  const router = useRouter()
  const [processingDaruratId, setProcessingDaruratId] = useState<string | null>(null)

  const handleProsesDarurat = async (req: PettyCashTopup) => {
    const alasan = window.prompt(
      `Buka kembali pengajuan ${req.outlet?.name || 'Outlet'} (${formatRupiah(req.amount)}) lewat jalur DARURAT?\n\nMasukkan alasan darurat:`,
      'Finance baru sempat buka dashboard lewat batas jam',
    )
    if (alasan === null) return
    if (alasan.trim().length < 3) {
      toast.error('Alasan darurat wajib diisi (minimal 3 karakter)')
      return
    }
    setProcessingDaruratId(req.id)
    try {
      const res = await bukaKembaliTopupDaruratAction(req.id, alasan.trim())
      if (!res.success) {
        toast.error(res.error || 'Gagal membuka kembali pengajuan darurat')
        return
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['petty_cash_topups'] }),
        queryClient.invalidateQueries({ queryKey: ['approval_log'] }),
      ])
      toast.success('Pengajuan dibuka kembali (DARURAT). Mengarahkan ke Hub Approval…')
      router.push('/approval')
    } finally {
      setProcessingDaruratId(null)
    }
  }
  
  const [activeTab, setActiveTab] = useState<'review' | 'history'>('review')
  const [reviewFilter, setReviewFilter] = useState<'all' | 'unprocessed' | 'ready_handover'>('all')
  const [selectedProofUrl, setSelectedProofUrl] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedOutletFilter, setSelectedOutletFilter] = useState('all')

  const [currentPage, setCurrentPage] = useState(1)
  const ITEMS_PER_PAGE = 50

  // Reset pagination when filters change
  React.useEffect(() => {
    setCurrentPage(1)
  }, [activeTab, reviewFilter, selectedOutletFilter, searchQuery])

  const allReviewRequests = React.useMemo(() => {
    return allRequests?.filter(r => sedangBerjalan(r.status)) || []
  }, [allRequests])

  const allHistoryRequests = React.useMemo(() => {
    return allRequests?.filter(r => !sedangBerjalan(r.status)) || []
  }, [allRequests])
  
  const uniqueOutlets = React.useMemo(() => {
    const outlets = new Map<string, { id: string, name: string }>()
    allRequests?.forEach(r => {
      if (r.outlet_id && r.outlet) {
        outlets.set(r.outlet_id, { id: r.outlet_id, name: r.outlet.name })
      }
    })
    return Array.from(outlets.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [allRequests])

  const filteredRequests = React.useMemo(() => {
    let source = activeTab === 'review' ? allReviewRequests : allHistoryRequests

    // Filter by Review Status
    if (activeTab === 'review') {
      if (reviewFilter === 'unprocessed') source = source.filter(r => r.status === 'forwarded_to_finance')
      if (reviewFilter === 'ready_handover') source = source.filter(r => r.status === 'approved_by_finance')
    }

    // Filter by Outlet
    if (selectedOutletFilter !== 'all') {
      source = source.filter(r => r.outlet_id === selectedOutletFilter)
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      source = source.filter(r => {
        const matchOutlet = r.outlet?.name?.toLowerCase().includes(q)
        const reasonStr = (r.reason || '') + ' ' + (r.description || '')
        const matchReason = reasonStr.toLowerCase().includes(q)
        const matchBank = r.bank_name?.toLowerCase().includes(q) || r.bank_account_name?.toLowerCase().includes(q)
        return matchOutlet || matchReason || matchBank
      })
    }

    return source
  }, [activeTab, allReviewRequests, allHistoryRequests, reviewFilter, selectedOutletFilter, searchQuery])

  const totalPages = Math.ceil(filteredRequests.length / ITEMS_PER_PAGE)
  const paginatedRequests = React.useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return filteredRequests.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [filteredRequests, currentPage])

  const requests = paginatedRequests


  if (isLoading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center text-slate-400 font-medium">
        <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
        <span className="mt-2 text-xs font-semibold">Memuat data petty cash...</span>
      </div>
    )
  }

  const unprocessedCount = allReviewRequests.filter(r => r.status === 'forwarded_to_finance').length
  const readyHandoverCount = allReviewRequests.filter(r => r.status === 'approved_by_finance').length

  return (
    <div className="space-y-6 font-sans">
      
      {/* TABS NAVIGATION */}
      <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex bg-white/60 backdrop-blur-xl rounded-2xl border border-suka-brown/5 p-1.5 shadow-sm">
        <button
          onClick={() => setActiveTab('review')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'review'
              ? 'bg-suka-orange/10 text-suka-orange shadow-sm'
              : 'text-suka-gray-500 hover:text-suka-brown hover:bg-white/50'
          }`}
        >
          <Clock className="w-4 h-4 text-amber-500" />
          Butuh Review & Pencairan
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
            activeTab === 'review' ? 'bg-orange-100 text-suka-orange' : 'bg-suka-brown/10 text-suka-brown'
          }`}>
            {allReviewRequests.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'history'
              ? 'bg-suka-orange/10 text-suka-orange shadow-sm'
              : 'text-suka-gray-500 hover:text-suka-brown hover:bg-white/50'
          }`}
        >
          <History className="w-4 h-4 text-blue-500" />
          Riwayat Pencairan
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
            activeTab === 'history' ? 'bg-blue-100 text-blue-800' : 'bg-suka-brown/10 text-suka-brown'
          }`}>
            {allHistoryRequests.length}
          </span>
        </button>
      </div>
      {outletModalAwal.length > 0 && (
        <button
          type="button"
          onClick={() => setModalAwalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-suka-orange text-white hover:bg-orange-600 rounded-xl font-bold text-sm shadow-sm transition-all cursor-pointer"
          title="Khusus outlet baru yang belum pernah menerima top-up petty cash"
        >
          <Send className="w-4 h-4" />
          Kirim Modal Awal
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white/20">{outletModalAwal.length} outlet baru</span>
        </button>
      )}
      </div>

      <KirimModalAwalModal
        isOpen={modalAwalOpen}
        onClose={() => setModalAwalOpen(false)}
        outlets={outletModalAwal}
      />

      {/* MAIN CONTENT CONTAINER */}
      <div className="bg-white/80 backdrop-blur-xl rounded-3xl border border-suka-brown/10 shadow-sm overflow-hidden flex flex-col">
        
        {/* FILTER & SEARCH BAR */}
        <div className="p-4 sm:px-6 border-b border-suka-brown/5 flex flex-col sm:flex-row flex-wrap items-center justify-between gap-4 bg-white/40">
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {activeTab === 'review' && (
            <>
              <span className="text-xs font-semibold text-suka-gray-400 uppercase tracking-wider flex items-center gap-1.5 px-2">
                <Filter className="w-3.5 h-3.5 text-amber-500" /> Filter:
              </span>
              <button
                onClick={() => setReviewFilter('all')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all border cursor-pointer ${
                  reviewFilter === 'all'
                    ? 'bg-suka-brown text-white border-suka-brown shadow-sm'
                    : 'bg-white text-suka-brown/70 border-suka-brown/20 hover:border-suka-brown hover:text-suka-brown'
                }`}
              >
                Semua ({allReviewRequests.length})
              </button>
              <button
                onClick={() => setReviewFilter('unprocessed')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all border cursor-pointer ${
                  reviewFilter === 'unprocessed'
                    ? 'bg-amber-500 text-white border-amber-500 shadow-2xs'
                    : 'bg-amber-50 text-amber-800 border-amber-200/80 hover:bg-amber-100'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                Menunggu Acc Finance ({unprocessedCount})
              </button>
              <button
                onClick={() => setReviewFilter('ready_handover')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all border cursor-pointer ${
                  reviewFilter === 'ready_handover'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200/80 hover:bg-emerald-100'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Menunggu Konfirmasi Leader ({readyHandoverCount})
              </button>
              <div className="w-px h-6 bg-suka-brown/10 mx-1 hidden sm:block"></div>
            </>
          )}

          {/* OUTLET FILTER */}
          <div className="relative">
            <Store className="w-3.5 h-3.5 absolute left-3 top-2.5 text-suka-gray-400" />
            <select
              value={selectedOutletFilter}
              onChange={(e) => setSelectedOutletFilter(e.target.value)}
              className="pl-8 pr-8 py-1.5 bg-suka-cream/50 border border-suka-brown/20 focus:border-suka-orange focus:ring-1 focus:ring-suka-orange text-suka-brown text-xs font-bold rounded-xl outline-none appearance-none cursor-pointer transition-all"
            >
              <option value="all">Semua Outlet</option>
              {uniqueOutlets.map(o => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
            {/* Custom select arrow */}
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-suka-gray-400">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
              </svg>
            </div>
          </div>
        </div>

        {/* SEARCH BAR & EXPORT BUTTONS */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-suka-gray-400" />
            <input
              type="text"
              placeholder="Cari outlet, alasan, bank..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-suka-cream/50 border border-suka-brown/20 text-suka-brown text-xs font-bold rounded-xl focus:outline-none focus:border-suka-orange focus:ring-1 focus:ring-suka-orange placeholder-suka-gray-400 transition-all"
            />
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportPettyCashCSV(filteredRequests, `Riwayat_PettyCash_${new Date().toISOString().split('T')[0]}.csv`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold text-xs rounded-xl border border-emerald-200/80 transition-all shadow-2xs active:scale-95 cursor-pointer"
              title="Unduh data riwayat ke format CSV/Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">Download</span> CSV
            </button>
            <button
              type="button"
              onClick={() => exportPettyCashPDF(filteredRequests, `Riwayat_PettyCash_${new Date().toISOString().split('T')[0]}.pdf`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 font-bold text-xs rounded-xl border border-red-200/80 transition-all shadow-2xs active:scale-95 cursor-pointer"
              title="Unduh dokumen laporan ke format PDF"
            >
              <FileText className="w-3.5 h-3.5 text-red-600" />
              <span className="hidden sm:inline">Download</span> PDF
            </button>
          </div>
        </div>
      </div>

      {/* CONTENT LIST */}
      {!requests || requests.length === 0 ? (
        <div className="p-16 text-center space-y-3 bg-white/40 w-full flex flex-col items-center justify-center min-h-[300px]">
          <div className="w-16 h-16 rounded-3xl bg-orange-50/80 border border-orange-100 text-suka-orange flex items-center justify-center shadow-sm">
            <Wallet className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-bold text-suka-brown text-base">
              {activeTab === 'review' ? 'Tidak Ada Pengajuan Butuh Tindakan' : 'Belum Ada Riwayat'}
            </h3>
            <p className="text-xs text-suka-gray-400 font-medium mt-1 leading-relaxed">
              {activeTab === 'review' 
                ? 'Belum ada pengajuan petty cash baru dari leader.' 
                : 'Seluruh riwayat pencairan petty cash akan tercatat di sini.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="w-full flex flex-col">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-sm border-collapse min-w-[800px] xl:min-w-full">
            <thead>
              <tr className="bg-suka-cream/20 text-suka-gray-500 border-b border-suka-brown/5">
                  <th className="py-4 px-5 font-semibold w-[12%] whitespace-nowrap">Tanggal</th>
                  <th className="py-4 px-5 font-semibold w-[15%]">Outlet</th>
                  <th className="py-4 px-5 font-semibold w-[15%]">Rekening Tujuan</th>
                  <th className="py-4 px-5 font-semibold w-[12%] whitespace-nowrap">Nominal</th>
                  <th className="py-4 px-5 font-semibold w-[20%]">Alasan / Keperluan</th>
                  <th className="py-4 px-5 font-semibold w-[16%]">Status / Bukti</th>
                  <th className="py-4 px-5 font-semibold text-right w-[10%]">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-suka-brown/5">
                {requests.map((req) => (
                  <tr 
                    key={req.id} 
                    className="hover:bg-orange-50/30 transition-colors group"
                  >
                    <td className="py-4 px-5 whitespace-nowrap text-suka-gray-500" title={tanggalWaktu(req.created_at)}>
                      {tanggalWaktu(req.created_at)}
                    </td>
                    <td className="py-4 px-5 font-semibold text-suka-ink whitespace-normal">
                      {req.outlet?.name || '-'}
                    </td>
                    <td className="py-4 px-5 whitespace-normal">
                      {req.bank_name ? (
                        <div className="flex flex-col">
                          <span className="font-semibold text-suka-ink break-words">{req.bank_name} - {req.bank_account_number}</span>
                          <span className="text-xs text-suka-gray-500 break-words">a.n {req.bank_account_name || '-'}</span>
                        </div>
                      ) : (
                        <span className="text-suka-gray-400 italic">Belum ada</span>
                      )}
                    </td>
                    <td className="py-4 px-5 font-bold text-suka-ink whitespace-nowrap">
                      {formatRupiah(req.amount)}
                    </td>
                    <td className="py-4 px-5 text-suka-gray-600 whitespace-pre-wrap break-words leading-relaxed">
                      {(() => {
                        const { mainReason, financeNote } = parseFinanceNote(req.reason || req.description)
                        return (
                          <div className="space-y-1">
                            <div>{mainReason}</div>
                            {financeNote && (
                              <div className="bg-amber-50 border border-amber-200/80 text-amber-900 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold mt-1 shadow-2xs">
                                📌 {financeNote}
                              </div>
                            )}
                          </div>
                        )
                      })()}
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex flex-wrap items-start gap-1.5">
                        {req.status === 'forwarded_to_finance' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 text-amber-800 font-medium text-xs rounded-lg border border-amber-200/80">
                            <Clock className="w-3.5 h-3.5 text-amber-600" /> Menunggu Acc Finance
                          </span>
                        )}
                        {req.status === 'approved_by_finance' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-800 font-medium text-xs rounded-lg border border-emerald-200/80">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Dicairkan, menunggu konfirmasi leader
                          </span>
                        )}
                        {(req.status === 'forwarded_by_finance' || req.status === 'forwarded_by_area_manager') && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-800 font-medium text-xs rounded-lg border border-blue-200/80">
                            <ArrowRight className="w-3.5 h-3.5 text-blue-600" /> {labelStatusPettyCash(req.status)}
                          </span>
                        )}
                        {req.status === 'forwarded_by_leader' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 text-purple-800 font-medium text-xs rounded-lg border border-purple-200/80">
                            <CheckCircle2 className="w-3.5 h-3.5 text-purple-600" /> Dana diterima leader
                          </span>
                        )}
                        {req.status === 'completed' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 text-white font-medium text-xs rounded-lg shadow-2xs">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Selesai
                          </span>
                        )}
                        {req.status === 'rejected' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-50 text-red-700 font-medium text-xs rounded-lg border border-red-200/80">
                            <XCircle className="w-3.5 h-3.5 text-red-500" /> Ditolak
                          </span>
                        )}

                        {req.proof_of_transfer_url && (
                          <button
                            type="button"
                            onClick={() => setSelectedProofUrl(req.proof_of_transfer_url || null)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-medium text-xs rounded-lg border border-emerald-200/80 transition-colors shadow-2xs cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5 text-emerald-600" /> Lihat Bukti Transfer
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      {req.status === 'forwarded_to_finance' && activeTab === 'review' && (
                        <Link
                          href="/approval"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-suka-brown to-suka-ink hover:from-suka-ink hover:to-black text-white rounded-lg font-medium text-[13px] transition-all shadow-sm"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                          Putuskan di Hub Approval
                        </Link>
                      )}
                      {activeTab === 'history' && bisaProsesDaruratTopup(req) && (
                        <button
                          type="button"
                          onClick={() => handleProsesDarurat(req)}
                          disabled={processingDaruratId === req.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold text-xs transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                        >
                          {processingDaruratId === req.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5" />
                          )}
                          Proses Darurat
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="p-4 border-t border-suka-brown/5 bg-white/40 flex items-center justify-between">
              <span className="text-xs font-semibold text-suka-gray-500">
                Menampilkan {((currentPage - 1) * ITEMS_PER_PAGE) + 1} - {Math.min(currentPage * ITEMS_PER_PAGE, filteredRequests.length)} dari {filteredRequests.length} data
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border border-suka-brown/20 text-suka-brown disabled:opacity-30 disabled:cursor-not-allowed hover:bg-suka-brown/5 transition-colors cursor-pointer"
                >
                  Prev
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum = i + 1;
                    if (totalPages > 5) {
                      if (currentPage > 3) {
                        pageNum = currentPage - 2 + i;
                        if (pageNum > totalPages) return null;
                      }
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        className={`w-8 h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                          currentPage === pageNum
                            ? 'bg-suka-orange text-white shadow-sm'
                            : 'text-suka-brown hover:bg-suka-brown/10'
                        }`}
                      >
                        {pageNum}
                      </button>
                    )
                  })}
                </div>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border border-suka-brown/20 text-suka-brown disabled:opacity-30 disabled:cursor-not-allowed hover:bg-suka-brown/5 transition-colors cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </div>

      <ProofImageLightbox
        imageUrl={selectedProofUrl}
        onClose={() => setSelectedProofUrl(null)}
      />
    </div>
  )
}
