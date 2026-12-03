'use client'
import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { Scale, FileDown, Loader2, SearchCheck, Search, X, ArrowUpDown } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { useAuth } from '@suka/auth'
import { toast } from 'sonner'
import type { Opname, OpnameItem } from '@/types/stok'
import { useBahanBaku } from '@/hooks/useBahanBaku'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import {
  getThresholdPersen,
  computeSelisihPersen,
  getMaterialType,
  isSelisihFlagged,
  nilaiToleransiSelisih,
  hitungSusutAktualPersen,
  THRESHOLD_BULK_PERSEN,
  SUSUT_POS_AYAM_SAPI_PERSEN,
  SUSUT_POS_KENTANG_PERSEN,
  SUSUT_POS_SAOS_PERSEN,
} from '@/lib/stok/selisih'
import { fetchPemakaianPosOpnameAction } from '@/app/actions/opname'
import { fetchAnalisaOpnameHqAction, type OpnameHqSessionReport } from '@/app/actions/opnameHqReport'
import { exportOpnameHqDetailToPdf } from '@/lib/export/exportOpnameHqPdf'
import type { KemungkinanSelisihHq } from '@/lib/stok/diagnosaSelisihHq'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { isBahanOpname } from '@/lib/stok/opnameScope'
import { ringkasWasteOpname, type WasteReportRow, type WasteOpnameRingkas } from '@/lib/stok/wasteOpname'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'

const TIPE_LABEL: Record<string, string> = {
  harian: 'Harian',
  mingguan: 'Mingguan',
  ad_hoc: 'Ad Hoc',
}

type StatusFilter = 'all' | 'flagged' | 'within' | 'pas'
type SortMode = 'priority' | 'name'

export function OpnameDetail({ opnameId }: { opnameId: string }) {
  const { outletStaff } = useAuth()
  const role = outletStaff?.role
  const canViewThresholdAndLoss = [
    'kitchen',
    'admin',
    'admin_finance',
    'owner',
    'developer',
    'purchasing',
  ].includes((role as string) ?? '')

  const [opname, setOpname] = useState<Opname | null>(null)
  const [items, setItems] = useState<OpnameItem[]>([])
  const [bomUsage, setBomUsage] = useState<Record<string, number>>({})
  const [bomUsageLoaded, setBomUsageLoaded] = useState(false)
  const [wasteRaw, setWasteRaw] = useState<{
    reports: WasteReportRow[]
    approvedAt: Record<string, string>
    start: string
    cutoff: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hqReport, setHqReport] = useState<OpnameHqSessionReport | null>(null)
  const [hqLoading, setHqLoading] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const { bahanBaku, loading: bahanLoading } = useBahanBaku()

  // Filter & view state
  const [activeTab, setActiveTab] = useState<'opnamed' | 'skipped'>('opnamed')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [tipeFilter, setTipeFilter] = useState<'all' | 'bulk' | 'count'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [sortMode, setSortMode] = useState<SortMode>('priority')

  const isHq = opname?.outlet_id === GUDANG_PUSAT_ID
  const canViewHqAnalysis = isHq && canViewJurnalMutasi(role)

  const kemungkinanByBahan = useMemo(() => {
    const map: Record<string, KemungkinanSelisihHq[]> = {}
    if (!hqReport) return map
    for (const it of hqReport.items) {
      if (it.kemungkinan && it.kemungkinan.length > 0) {
        map[it.bahan_baku_id] = it.kemungkinan
      }
    }
    return map
  }, [hqReport])

  useEffect(() => {
    if (!canViewHqAnalysis || !opname?.id) {
      setHqReport(null)
      return
    }
    let cancelled = false
    setHqLoading(true)
    fetchAnalisaOpnameHqAction(opname.id)
      .then((res) => {
        if (cancelled) return
        if (!res.error && res.data) {
          setHqReport(res.data)
        }
      })
      .catch((e) => {
        console.warn('[OpnameDetail] fetchAnalisaOpnameHqAction:', e)
      })
      .finally(() => {
        if (!cancelled) setHqLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [canViewHqAnalysis, opname?.id])

  const handleExportPdfHq = async () => {
    if (!opname?.id || exportingPdf) return
    setExportingPdf(true)
    try {
      let report = hqReport
      if (!report) {
        const res = await fetchAnalisaOpnameHqAction(opname.id)
        if (res.error || !res.data) {
          toast.error(res.error || 'Gagal menyiapkan data laporan PDF HQ')
          return
        }
        report = res.data
        setHqReport(report)
      }
      await exportOpnameHqDetailToPdf(report)
      toast.success('Laporan PDF Opname HQ berhasil diunduh.')
    } catch (e: any) {
      toast.error(e?.message || 'Gagal membuat PDF Opname HQ')
    } finally {
      setExportingPdf(false)
    }
  }

  const bahanMap = useMemo(() => {
    const map: Record<
      string,
      {
        nama: string
        satuan: string
        kategori: string
        satuan_tengah: string | null
        faktor_tengah: number | null
        satuan_kecil: string | null
        faktor_tampilan: number | null
      }
    > = {}
    for (const b of bahanBaku) {
      map[b.id] = {
        nama: b.nama,
        satuan: b.satuan,
        kategori: b.kategori,
        satuan_tengah: b.satuan_tengah,
        faktor_tengah: b.faktor_tengah,
        satuan_kecil: b.satuan_kecil,
        faktor_tampilan: b.faktor_tampilan,
      }
    }
    return map
  }, [bahanBaku])

  const wasteByBahan = useMemo(() => {
    if (!wasteRaw) return {} as Record<string, WasteOpnameRingkas>
    const faktor: Record<string, number | null> = {}
    for (const b of bahanBaku) faktor[b.id] = b.faktor_tampilan
    return ringkasWasteOpname({ ...wasteRaw, faktor })
  }, [wasteRaw, bahanBaku])

  useEffect(() => {
    setError(null)
    const supabase = createClient()
    const load = async () => {
      try {
        const [opnameRes, itemsRes] = await Promise.all([
          supabase.from('opname').select('*, outlet_staff!opname_created_by_fkey(name)').eq('id', opnameId).single(),
          supabase
            .from('opname_item')
            .select('id, opname_id, bahan_baku_id, qty_fisik, qty_system, selisih, flagged, catatan')
            .eq('opname_id', opnameId),
        ])

        if (opnameRes.error) throw opnameRes.error
        if (itemsRes.error) throw itemsRes.error

        const opData = opnameRes.data as Opname
        setOpname(opData)
        setItems((itemsRes.data as OpnameItem[]) ?? [])

        if (opData?.outlet_id) {
          let loaded = false
          try {
            const posRes = await fetchPemakaianPosOpnameAction(opData.outlet_id, opData.id)
            if (!posRes.error && posRes.data) {
              setBomUsage(posRes.data)
              setBomUsageLoaded(true)
              loaded = true
            }
          } catch (posErr) {
            console.warn('[OpnameDetail] fetchPemakaianPosOpnameAction:', posErr)
          }

          if (!loaded && opData?.tanggal) {
            const { data: usageData, error: usageError } = await supabase.rpc('pemakaian_resep_harian', {
              p_outlet_id: opData.outlet_id,
              p_tanggal: String(opData.tanggal).slice(0, 10),
            })
            if (usageError) {
              console.error('[OpnameDetail] pemakaian_resep_harian:', usageError)
            } else {
              const usageMap: Record<string, number> = {}
              for (const row of (usageData as { bahan_baku_id: string; qty: number | string }[] | null) ?? []) {
                usageMap[row.bahan_baku_id] = Number(row.qty) || 0
              }
              setBomUsage(usageMap)
              setBomUsageLoaded(true)
            }
          }
        }

        if (opData?.outlet_id) {
          try {
            const cutoff = opData.updated_at || opData.created_at
            const { data: prevOp } = await supabase
              .from('opname')
              .select('updated_at')
              .eq('outlet_id', opData.outlet_id)
              .eq('status', 'finalized')
              .neq('id', opData.id)
              .lt('updated_at', cutoff)
              .order('updated_at', { ascending: false })
              .limit(1)
              .maybeSingle()
            const start = prevOp?.updated_at ?? `${opData.tanggal}T00:00:00+07:00`

            const [repRes, ledRes] = await Promise.all([
              supabase
                .from('stok_waste_reports')
                .select('id, bahan_baku_id, qty, status, created_at')
                .eq('outlet_id', opData.outlet_id)
                .gt('created_at', start)
                .lte('created_at', cutoff),
              supabase
                .from('ledger_stok')
                .select('ref_waste_id')
                .eq('outlet_id', opData.outlet_id)
                .eq('tipe', 'waste')
                .gt('created_at', start)
                .lte('created_at', cutoff)
                .not('ref_waste_id', 'is', null),
            ])
            if (repRes.error) throw repRes.error
            if (ledRes.error) throw ledRes.error

            const reports = (repRes.data ?? []) as WasteReportRow[]
            const known = new Set(reports.map((r) => r.id))
            const extraIds = [...new Set((ledRes.data ?? []).map((l) => l.ref_waste_id as string))].filter(
              (id) => !known.has(id)
            )
            if (extraIds.length) {
              const { data: extra, error: extraErr } = await supabase
                .from('stok_waste_reports')
                .select('id, bahan_baku_id, qty, status, created_at')
                .in('id', extraIds)
              if (extraErr) throw extraErr
              reports.push(...((extra ?? []) as WasteReportRow[]))
            }

            const approvedAt: Record<string, string> = {}
            if (reports.length) {
              const { data: appr, error: apprErr } = await supabase
                .from('ledger_stok')
                .select('ref_waste_id, created_at')
                .eq('tipe', 'waste')
                .in(
                  'ref_waste_id',
                  reports.map((r) => r.id)
                )
              if (apprErr) throw apprErr
              for (const a of appr ?? []) {
                const id = a.ref_waste_id as string
                if (!approvedAt[id] || a.created_at < approvedAt[id]) approvedAt[id] = a.created_at
              }
            }
            setWasteRaw({ reports, approvedAt, start, cutoff })
          } catch (wErr) {
            console.warn('Info waste opname gagal dimuat', wErr)
          }
        }
      } catch (err: any) {
        setError(`Gagal memuat detail opname: ${err.message || err}`)
      }
    }
    load()
  }, [opnameId])

  const roleLabel = useMemo(() => {
    switch (role) {
      case 'kitchen':
        return 'Kitchen'
      case 'purchasing':
        return 'Purchasing'
      case 'admin_finance':
        return 'Finance'
      case 'admin':
        return 'Admin'
      case 'owner':
        return 'Owner'
      case 'developer':
        return 'Developer'
      default:
        return (role as string) || 'Staff'
    }
  }, [role])

  // Pre-compute status per item untuk stats, filter, dan sorting prioritas
  const enrichedItems = useMemo(() => {
    return items.map((it) => {
      const b = bahanMap[it.bahan_baku_id]
      const name = b ? b.nama : `Bahan ${it.bahan_baku_id.slice(0, 8)}`
      const category = b ? b.kategori : ''
      const tipe = getMaterialType(b?.satuan, b?.satuan_kecil, b?.nama)
      const pakaiPos = bomUsageLoaded ? (bomUsage[it.bahan_baku_id] ?? 0) : undefined
      const isFlagged =
        it.qty_fisik !== null &&
        (b
          ? isSelisihFlagged(it.selisih, it.qty_system, b.satuan, b.satuan_kecil, b.nama, pakaiPos)
          : it.flagged)
      const status: 'flagged' | 'within' | 'pas' | 'uncounted' =
        it.qty_fisik === null
          ? 'uncounted'
          : it.selisih === 0
            ? 'pas'
            : isFlagged
              ? 'flagged'
              : 'within'
      return { it, bahan: b, name, category, tipe, pakaiPos, isFlagged, status }
    })
  }, [items, bahanMap, bomUsage, bomUsageLoaded])

  const stats = useMemo(() => {
    let pas = 0
    let withinTol = 0
    let flagged = 0
    for (const row of enrichedItems) {
      if (row.status === 'pas') pas++
      else if (row.status === 'flagged') flagged++
      else if (row.status === 'within') withinTol++
    }
    return { pas, withinTol, flagged }
  }, [enrichedItems])

  const opnamedBahanIds = useMemo(() => new Set(items.map((it) => it.bahan_baku_id)), [items])
  const skippedBahan = useMemo(() => {
    return bahanBaku.filter((b) => isBahanOpname(b) && !opnamedBahanIds.has(b.id))
  }, [bahanBaku, opnamedBahanIds])

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    const priorityRank = { flagged: 0, within: 1, uncounted: 2, pas: 3 } as const

    return enrichedItems
      .filter((row) => {
        if (statusFilter !== 'all' && row.status !== statusFilter) return false
        if (tipeFilter !== 'all' && row.tipe !== tipeFilter) return false
        if (q && !row.name.toLowerCase().includes(q) && !row.category.toLowerCase().includes(q)) return false
        return true
      })
      .sort((a, b) => {
        if (sortMode === 'priority') {
          const diff = priorityRank[a.status] - priorityRank[b.status]
          if (diff !== 0) return diff
        }
        return a.name.localeCompare(b.name)
      })
  }, [enrichedItems, statusFilter, tipeFilter, searchTerm, sortMode])

  const filteredSkipped = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q) return skippedBahan
    return skippedBahan.filter(
      (b) => b.nama.toLowerCase().includes(q) || (b.kategori || '').toLowerCase().includes(q)
    )
  }, [skippedBahan, searchTerm])

  if (error) {
    return (
      <p className="text-xs font-bold text-suka-danger bg-suka-danger-soft border border-suka-danger/20 p-4 rounded-xl">
        {error}
      </p>
    )
  }
  if (!opname || bahanLoading) {
    return (
      <div className="text-center py-12 text-xs font-bold text-suka-text-muted/60 animate-pulse">
        Memuat Detail Opname...
      </div>
    )
  }

  const isFinalized = opname.status === 'finalized'
  const isPending = opname.status === 'pending_approval'
  const isRejected = opname.status === 'rejected'
  const formattedDate = new Date(opname.tanggal).toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const waktuFinalisasi =
    isFinalized && opname.updated_at
      ? new Date(opname.updated_at).toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }) + ' WIB'
      : null

  const toggleStatusFilter = (next: StatusFilter) => {
    setActiveTab('opnamed')
    setStatusFilter((prev) => (prev === next ? 'all' : next))
  }

  const tipeSections: readonly ('bulk' | 'count')[] =
    tipeFilter === 'all' ? (['bulk', 'count'] as const) : [tipeFilter]

  return (
    <div className="space-y-4">
      {/* Status Banners (Pending / Rejected) */}
      {isPending && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
          <span className="text-base shrink-0">⏳</span>
          <p className="text-xs text-amber-900">
            <strong className="uppercase tracking-wide">Menunggu Persetujuan Leader:</strong> Opname ini memiliki selisih kritis dan sedang menunggu keputusan.
          </p>
        </div>
      )}

      {isRejected && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
          <span className="text-base shrink-0">❌</span>
          <p className="text-xs text-red-800">
            <strong className="uppercase tracking-wide">Opname Ditolak</strong>
            {opname.approval_notes ? ` — Alasan: ${opname.approval_notes}.` : '.'} Silakan lakukan opname ulang.
          </p>
        </div>
      )}

      {/* TOP OVERVIEW: Grid 2 Kolom Full-Width (Metadata Kiri + KPI & Analisis Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* KIRI (5 kolom): Info Sesi Opname & Aksi */}
        <div className="lg:col-span-5 bg-suka-surface border border-suka-border/60 rounded-xl p-3.5 shadow-2xs flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 border-b border-suka-border/40 pb-2">
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-suka-text-muted uppercase tracking-wider block">
                  ID Opname
                </span>
                <p className="text-[11px] font-mono font-bold text-suka-text-muted truncate" title={opname.id}>
                  {opname.id}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-suka-brown bg-suka-surface-muted px-2 py-0.5 rounded-md border border-suka-border/50">
                  {TIPE_LABEL[opname.tipe] || opname.tipe}
                </span>
                {isFinalized ? (
                  <span className="bg-emerald-50 text-suka-success border border-emerald-200 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider">
                    Selesai
                  </span>
                ) : (
                  <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider">
                    Draft
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div>
                <span className="text-[10px] font-bold text-suka-text-muted uppercase block">Tanggal Opname</span>
                <span className="font-bold text-suka-text">{formattedDate}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-suka-text-muted uppercase block">Waktu Finalisasi</span>
                <span className="font-bold text-suka-text">{waktuFinalisasi || '—'}</span>
              </div>
              {opname.outlet_staff?.name && (
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-[10px] font-bold text-suka-text-muted uppercase block">Petugas Pencatat</span>
                  <span className="font-bold text-suka-brown uppercase">{opname.outlet_staff.name}</span>
                </div>
              )}
              {opname.notes && (
                <div className="col-span-2">
                  <span className="text-[10px] font-bold text-suka-text-muted uppercase block">Catatan</span>
                  <p className="text-xs text-suka-text-muted bg-suka-surface-warm px-2.5 py-1.5 rounded-lg border border-suka-border/40 mt-0.5">
                    {opname.notes}
                  </p>
                </div>
              )}
            </div>
          </div>

          {canViewJurnalMutasi(role) && (
            <div className="pt-2 border-t border-suka-border/40 flex flex-wrap gap-2">
              {canViewHqAnalysis && (
                <button
                  type="button"
                  onClick={handleExportPdfHq}
                  disabled={exportingPdf}
                  className="flex-1 min-w-[160px] py-2 px-3 bg-suka-brown hover:bg-[#581002] disabled:opacity-50 text-white rounded-lg font-bold text-xs transition-colors shadow-2xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {exportingPdf ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>Menyiapkan PDF...</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="size-3.5" />
                      <span>Export PDF HQ</span>
                    </>
                  )}
                </button>
              )}
              <Link
                href={`/stok/jurnal-mutasi?outletId=${opname.outlet_id}&opnameId=${opname.id}`}
                className="flex-1 min-w-[160px] py-2 px-3 bg-suka-orange hover:bg-orange-600 text-white rounded-lg font-bold text-xs transition-colors shadow-2xs inline-flex items-center justify-center gap-1.5"
              >
                <Scale className="size-3.5" />
                <span>Audit Jurnal &amp; Rekonsiliasi</span>
              </Link>
            </div>
          )}
        </div>

        {/* KANAN (7 kolom): KPI Master & Analisis Threshold (Clickable Filter!) */}
        <div className="lg:col-span-7 bg-suka-surface border border-suka-border/60 rounded-xl p-3.5 shadow-2xs flex flex-col justify-between gap-2.5">
          {/* Baris 1: 3 Stat Master */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-suka-surface-warm border border-suka-border/50 rounded-lg px-3 py-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-suka-text-muted block">
                Total Master
              </span>
              <p className="text-base font-extrabold text-suka-text tabular-nums leading-tight mt-0.5">
                {items.length + skippedBahan.length}{' '}
                <span className="text-[11px] font-semibold text-suka-text-muted">Bahan</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('opnamed')
                setStatusFilter('all')
              }}
              className={`text-left rounded-lg px-3 py-2 border transition-colors cursor-pointer ${
                activeTab === 'opnamed' && statusFilter === 'all'
                  ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-400/40'
                  : 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-400'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-suka-success block">
                Di-opname
              </span>
              <p className="text-base font-extrabold text-suka-success tabular-nums leading-tight mt-0.5">
                {items.length}{' '}
                <span className="text-[11px] font-semibold opacity-80">Bahan</span>
              </p>
            </button>
            <button
              type="button"
              disabled={skippedBahan.length === 0}
              onClick={() => setActiveTab('skipped')}
              className={`text-left rounded-lg px-3 py-2 border transition-colors ${
                skippedBahan.length === 0
                  ? 'bg-suka-surface-warm/60 border-suka-border/40 opacity-70 cursor-default'
                  : activeTab === 'skipped'
                    ? 'bg-gray-100 border-gray-500 ring-1 ring-gray-400/40 cursor-pointer'
                    : 'bg-gray-50 border-gray-200 hover:border-gray-400 cursor-pointer'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                Dilewati (Skip)
              </span>
              <p className="text-base font-extrabold text-gray-700 tabular-nums leading-tight mt-0.5">
                {skippedBahan.length}{' '}
                <span className="text-[11px] font-semibold text-gray-500">Bahan</span>
              </p>
            </button>
          </div>

          {/* Baris 2: Analisis Threshold & Loss (Clickable untuk Filter Item) */}
          {canViewThresholdAndLoss && items.length > 0 && (
            <div className="bg-suka-surface-tint/60 border border-suka-orange/30 rounded-lg p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-[11px] font-extrabold text-suka-brown uppercase tracking-wide">
                  Analisis Threshold &amp; Loss ({roleLabel}) — klik kartu untuk filter
                </span>
                <span className="text-[10px] font-bold text-suka-text-muted">
                  Susut POS: <strong className="text-suka-brown">{SUSUT_POS_AYAM_SAPI_PERSEN}%</strong> Ayam/Sapi ·{' '}
                  <strong className="text-suka-brown">{SUSUT_POS_KENTANG_PERSEN}%</strong> Kentang ·{' '}
                  <strong className="text-suka-brown">{SUSUT_POS_SAOS_PERSEN}%</strong> Saos · Bulk{' '}
                  <strong className="text-suka-brown">±{THRESHOLD_BULK_PERSEN}%</strong> · Count{' '}
                  <strong className="text-suka-brown">0%</strong>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => toggleStatusFilter('flagged')}
                  className={`rounded-lg px-3 py-2 border text-left transition-all cursor-pointer ${
                    statusFilter === 'flagged'
                      ? 'bg-red-600 text-white border-red-600 shadow-xs'
                      : 'bg-red-50 border-red-200 hover:border-red-400'
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider block ${
                      statusFilter === 'flagged' ? 'text-red-100' : 'text-suka-danger'
                    }`}
                  >
                    Melebihi Toleransi
                  </span>
                  <p
                    className={`text-base font-extrabold tabular-nums leading-tight mt-0.5 ${
                      statusFilter === 'flagged' ? 'text-white' : 'text-suka-danger'
                    }`}
                  >
                    {stats.flagged} <span className="text-[11px] font-semibold opacity-85">Bahan</span>
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => toggleStatusFilter('within')}
                  className={`rounded-lg px-3 py-2 border text-left transition-all cursor-pointer ${
                    statusFilter === 'within'
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-emerald-50 border-emerald-200 hover:border-emerald-400'
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider block ${
                      statusFilter === 'within' ? 'text-emerald-100' : 'text-suka-success'
                    }`}
                  >
                    Dalam Toleransi
                  </span>
                  <p
                    className={`text-base font-extrabold tabular-nums leading-tight mt-0.5 ${
                      statusFilter === 'within' ? 'text-white' : 'text-suka-success'
                    }`}
                  >
                    {stats.withinTol} <span className="text-[11px] font-semibold opacity-85">Bahan</span>
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => toggleStatusFilter('pas')}
                  className={`rounded-lg px-3 py-2 border text-left transition-all cursor-pointer ${
                    statusFilter === 'pas'
                      ? 'bg-suka-brown text-white border-suka-brown shadow-xs'
                      : 'bg-suka-surface border-suka-border/60 hover:border-suka-brown/40'
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider block ${
                      statusFilter === 'pas' ? 'text-white/80' : 'text-suka-text-muted'
                    }`}
                  >
                    Pas (0 Selisih)
                  </span>
                  <p
                    className={`text-base font-extrabold tabular-nums leading-tight mt-0.5 ${
                      statusFilter === 'pas' ? 'text-white' : 'text-suka-text'
                    }`}
                  >
                    {stats.pas} <span className="text-[11px] font-semibold opacity-80">Bahan</span>
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TOOLBAR FILTER & PENCARIAN FULL-WIDTH */}
      <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex bg-suka-surface-warm p-0.5 rounded-lg border border-suka-border/50">
            <button
              type="button"
              onClick={() => setActiveTab('opnamed')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'opnamed' ? 'bg-suka-brown text-white' : 'text-suka-text-muted hover:text-suka-brown'
              }`}
            >
              Di-opname ({items.length})
            </button>
            {skippedBahan.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('skipped')}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'skipped' ? 'bg-gray-700 text-white' : 'text-suka-text-muted hover:text-suka-brown'
                }`}
              >
                Dilewati ({skippedBahan.length})
              </button>
            )}
          </div>

          {activeTab === 'opnamed' && (
            <>
              <div className="inline-flex bg-suka-surface-warm p-0.5 rounded-lg border border-suka-border/50">
                {(
                  [
                    { k: 'all', l: 'Semua Tipe' },
                    { k: 'bulk', l: 'Bulk' },
                    { k: 'count', l: 'Count' },
                  ] as const
                ).map(({ k, l }) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTipeFilter(k)}
                    className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      tipeFilter === k ? 'bg-suka-orange text-white' : 'text-suka-text-muted hover:text-suka-brown'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>

              {statusFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold cursor-pointer hover:bg-amber-100"
                >
                  <span>
                    Filter:{' '}
                    {statusFilter === 'flagged'
                      ? 'Melebihi Toleransi'
                      : statusFilter === 'within'
                        ? 'Dalam Toleransi'
                        : 'Pas (0)'}
                  </span>
                  <X className="size-3" />
                </button>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-none justify-end">
          {activeTab === 'opnamed' && (
            <button
              type="button"
              onClick={() => setSortMode((m) => (m === 'priority' ? 'name' : 'priority'))}
              className="h-8 px-2.5 rounded-lg border border-suka-border/60 bg-suka-surface-warm hover:bg-suka-surface-muted text-xs font-bold text-suka-brown inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              title="Ubah urutan tampilan item"
            >
              <ArrowUpDown className="size-3.5 text-suka-orange" />
              <span>{sortMode === 'priority' ? 'Kritis di Atas' : 'Urut A–Z'}</span>
            </button>
          )}

          <div className="relative w-full sm:w-56">
            <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-suka-text-muted/60" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari nama bahan..."
              className="w-full h-8 pl-8 pr-7 bg-suka-surface-warm border border-suka-border/60 rounded-lg text-xs font-medium text-suka-text focus:outline-none focus:border-suka-orange"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-suka-text-muted hover:text-suka-brown cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* DAFTAR ITEM OPNAME — MULTI-COLUMN GRID */}
      {activeTab === 'opnamed' ? (
        <div className="space-y-5">
          {filteredRows.length === 0 ? (
            <div className="bg-suka-surface border border-dashed border-suka-border rounded-xl p-8 text-center">
              <p className="text-xs font-bold text-suka-text-muted">
                Tidak ada bahan yang cocok dengan filter atau pencarian saat ini.
              </p>
            </div>
          ) : (
            tipeSections.map((tipe) => {
              const rows = filteredRows.filter((r) => r.tipe === tipe)
              if (rows.length === 0) return null
              const meta = TIPE_META[tipe]
              const jmlFlag = rows.filter((r) => r.isFlagged).length

              return (
                <section key={tipe} className="space-y-2.5">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-l-[5px] px-3.5 py-2 ${meta.header}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex size-7 shrink-0 items-center justify-center rounded-lg text-sm ${meta.iconBg}`}
                        aria-hidden
                      >
                        {meta.icon}
                      </span>
                      <div className="flex flex-wrap items-baseline gap-x-2 min-w-0">
                        <h4 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wider ${meta.title}`}>
                          {meta.judul}
                        </h4>
                        <p className="text-[11px] font-medium text-suka-text-muted">
                          {meta.sub}
                          {canViewThresholdAndLoss && <> · Toleransi {meta.toleransi}</>}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md tabular-nums ${meta.countChip}`}>
                        {rows.length} bahan
                      </span>
                      {canViewThresholdAndLoss && jmlFlag > 0 && (
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-suka-danger bg-red-50 border border-red-200 px-2 py-0.5 rounded-md tabular-nums">
                          ⚠️ {jmlFlag} melebihi
                        </span>
                      )}
                      {canViewHqAnalysis && (
                        <span className="hidden md:inline text-[10px] font-semibold text-suka-text-muted">
                          · Bukti dokumen lengkap di Export PDF HQ
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Responsive 3-Column Card Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 items-start">
                    {rows.map(({ it, bahan, name, category, pakaiPos, isFlagged }) => {
                      const unit = bahan ? bahan.satuan : ''
                      const thresholdPersen = getThresholdPersen(bahan?.satuan, bahan?.satuan_kecil, bahan?.nama)
                      const selisihPersenInfo = computeSelisihPersen(it.selisih, it.qty_system)
                      const toleransi = nilaiToleransiSelisih(
                        it.selisih,
                        it.qty_system,
                        bahan?.satuan,
                        bahan?.satuan_kecil,
                        bahan?.nama,
                        pakaiPos
                      )
                      const susutPersen =
                        toleransi.basis === 'pos' && pakaiPos !== undefined
                          ? hitungSusutAktualPersen(it.selisih, pakaiPos)
                          : null

                      const formatGram = (qty: number) =>
                        bahan
                          ? formatTriUnitSaldoFromGram(
                              qty,
                              bahan.satuan,
                              bahan.satuan_tengah,
                              bahan.faktor_tengah,
                              bahan.satuan_kecil,
                              bahan.faktor_tampilan
                            )
                          : `${qty} ${unit}`

                      const qtyFisikText = it.qty_fisik !== null ? formatGram(it.qty_fisik) : '-'

                      let targetKitchenText: string | null = null
                      try {
                        const parsed = JSON.parse(String(it.catatan || '').replace(/^\[RAW\]\s*/, ''))
                        if (parsed?.t) targetKitchenText = parsed.t as string
                      } catch {
                        // bukan JSON
                      }

                      const hqCauses = kemungkinanByBahan[it.bahan_baku_id] ?? []

                      return (
                        <div
                          key={it.id}
                          className={`p-3 rounded-xl border flex flex-col gap-2 transition-colors ${
                            isFlagged
                              ? 'bg-red-50/40 border-suka-danger/40 shadow-2xs'
                              : it.selisih !== 0
                                ? 'bg-suka-surface border-amber-300/70 shadow-2xs'
                                : 'bg-suka-surface border-suka-border/55 hover:border-suka-orange/40'
                          }`}
                        >
                          {/* Header Kartu: Nama + Kategori (Kiri) & Selisih (Kanan) */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1 flex-wrap">
                                <span className="text-[10px] font-bold uppercase tracking-wide text-suka-brown/70 bg-suka-surface-muted px-1.5 py-0.5 rounded border border-suka-border/40">
                                  {category || 'Bahan'}
                                </span>
                                {isFlagged && (
                                  <span className="text-[10px] font-extrabold uppercase bg-red-100 text-suka-danger px-1.5 py-0.5 rounded border border-red-200">
                                    Kritis
                                  </span>
                                )}
                              </div>
                              <h4 className="font-extrabold text-suka-text text-xs uppercase tracking-tight leading-snug">
                                {name}
                              </h4>
                            </div>

                            <div className="text-right shrink-0">
                              {it.qty_fisik === null ? (
                                <span className="text-[11px] text-gray-400 font-bold italic">Belum hitung</span>
                              ) : it.selisih === 0 ? (
                                <span className="inline-block text-[11px] text-gray-500 font-bold bg-suka-surface-muted border border-suka-border/40 px-2 py-0.5 rounded-md">
                                  Pas (0)
                                </span>
                              ) : (
                                <div className="flex flex-col items-end">
                                  <span
                                    className={`text-xs font-extrabold px-2 py-0.5 rounded-md border tabular-nums ${
                                      isFlagged
                                        ? 'bg-red-100 text-suka-danger border-red-200'
                                        : it.selisih < 0
                                          ? 'bg-orange-50 text-orange-700 border-orange-200'
                                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    }`}
                                  >
                                    {it.selisih > 0 ? '+' : ''}
                                    {formatGram(it.selisih)}
                                  </span>
                                  {canViewThresholdAndLoss && (
                                    <span
                                      className={`text-[10px] font-extrabold mt-0.5 tabular-nums ${
                                        isFlagged
                                          ? 'text-suka-danger'
                                          : it.selisih < 0
                                            ? 'text-orange-700'
                                            : 'text-emerald-700'
                                      }`}
                                    >
                                      {toleransi.basis === 'pos' && susutPersen !== null
                                        ? `Susut ${susutPersen.toFixed(1)}%`
                                        : selisihPersenInfo.formatted}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Baris Fisik vs Sistem */}
                          <div className="flex items-center justify-between gap-2 text-[11px] bg-suka-surface-warm/70 rounded-lg px-2.5 py-1.5 border border-suka-border/35 tabular-nums">
                            <span className="text-suka-text-muted">
                              Fisik: <strong className="text-suka-text">{qtyFisikText}</strong>
                            </span>
                            <span className="text-suka-text-muted">
                              Sistem: <strong className="text-suka-text">{formatGram(it.qty_system)}</strong>
                            </span>
                          </div>

                          {/* Info Tambahan (BOM / Waste / Target / Catatan) */}
                          {(bomUsage[it.bahan_baku_id] > 0 ||
                            wasteByBahan[it.bahan_baku_id]?.masuk > 0 ||
                            wasteByBahan[it.bahan_baku_id]?.belum > 0 ||
                            targetKitchenText ||
                            (it.catatan && !it.catatan.startsWith('[RAW]'))) && (
                            <div className="flex flex-wrap gap-1 text-[11px]">
                              {bomUsage[it.bahan_baku_id] !== undefined && bomUsage[it.bahan_baku_id] > 0 && (
                                <span className="font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                                  🍽️ BOM: <strong>{formatGram(bomUsage[it.bahan_baku_id])}</strong>
                                </span>
                              )}
                              {wasteByBahan[it.bahan_baku_id]?.masuk > 0 && (
                                <span className="font-semibold text-suka-text-muted bg-gray-100 border border-gray-200 px-2 py-0.5 rounded-md">
                                  🗑️ Waste disetujui: <strong>{formatGram(wasteByBahan[it.bahan_baku_id].masuk)}</strong>
                                </span>
                              )}
                              {wasteByBahan[it.bahan_baku_id]?.belum > 0 && (
                                <span className="font-semibold text-suka-danger bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
                                  ⏳ Waste pending: <strong>{formatGram(wasteByBahan[it.bahan_baku_id].belum)}</strong> (
                                  {wasteByBahan[it.bahan_baku_id].jmlBelum})
                                </span>
                              )}
                              {targetKitchenText && (
                                <span className="font-bold text-suka-success bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                  🎯 Target: {targetKitchenText}
                                </span>
                              )}
                              {it.catatan && !it.catatan.startsWith('[RAW]') && (
                                <p className="w-full text-[11px] text-suka-text-muted italic">* {it.catatan}</p>
                              )}
                            </div>
                          )}

                          {/* Threshold & Loss Chips (Compact) */}
                          {canViewThresholdAndLoss && it.qty_fisik !== null && (
                            <div className="flex flex-wrap items-center gap-1 text-[10px]">
                              <span className="font-medium text-suka-text-muted bg-suka-surface-muted border border-suka-border/40 px-1.5 py-0.5 rounded">
                                {toleransi.basis === 'pos' ? (
                                  <>
                                    Batas: <strong className="text-suka-brown">{thresholdPersen}% POS</strong>
                                    {toleransi.batasLossQty !== null && (
                                      <span className="ml-1 opacity-75">(-{formatGram(Math.round(toleransi.batasLossQty))})</span>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    Batas: <strong className="text-suka-brown">±{thresholdPersen}%</strong>
                                  </>
                                )}
                              </span>
                              {it.selisih !== 0 && (
                                <span
                                  className={`font-extrabold uppercase tracking-wide px-1.5 py-0.5 rounded border ${
                                    isFlagged
                                      ? 'bg-red-50 text-suka-danger border-red-200'
                                      : 'bg-emerald-50 text-suka-success border-emerald-200'
                                  }`}
                                >
                                  {toleransi.lewatKarenaSurplus
                                    ? 'Surplus (Batas 0%)'
                                    : isFlagged
                                      ? 'Melebihi Toleransi'
                                      : 'Dalam Batas'}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Analisa Penyebab Selisih (Khusus HQ) */}
                          {canViewHqAnalysis && it.qty_fisik !== null && Math.abs(it.selisih) > 0.01 && (
                            <div className="pt-1.5 border-t border-suka-border/35 space-y-1">
                              <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                                <SearchCheck className="size-3 text-suka-orange shrink-0" />
                                <span>Penyebab Selisih (HQ)</span>
                              </div>
                              {hqLoading && hqCauses.length === 0 ? (
                                <p className="text-[11px] text-suka-text-muted italic animate-pulse">
                                  Menganalisa jejak transaksi...
                                </p>
                              ) : hqCauses.length > 0 ? (
                                <div className="space-y-1">
                                  {hqCauses.slice(0, 2).map((k, kIdx) => (
                                    <div
                                      key={`${k.kategori}-${kIdx}`}
                                      className={`rounded-lg px-2 py-1 border text-[11px] leading-snug ${
                                        k.tingkat === 'tinggi'
                                          ? 'bg-red-50/75 border-red-200 text-suka-brown'
                                          : k.tingkat === 'sedang'
                                            ? 'bg-amber-50/80 border-amber-200 text-[#7c3f00]'
                                            : 'bg-slate-50 border-slate-200 text-slate-700'
                                      }`}
                                    >
                                      <div className="flex items-center gap-1 flex-wrap">
                                        <span
                                          className={`px-1 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                                            k.tingkat === 'tinggi'
                                              ? 'bg-suka-danger text-white'
                                              : k.tingkat === 'sedang'
                                                ? 'bg-amber-600 text-white'
                                                : 'bg-slate-500 text-white'
                                          }`}
                                        >
                                          {k.tingkat}
                                        </span>
                                        <span className="font-bold">{k.judul}</span>
                                      </div>
                                      <p className="mt-0.5 text-[11px] opacity-90">{k.ringkas}</p>
                                    </div>
                                  ))}
                                  {hqCauses.length > 2 && (
                                    <p className="text-[10px] text-suka-text-muted italic">
                                      +{hqCauses.length - 2} analisa lainnya di Export PDF HQ
                                    </p>
                                  )}
                                </div>
                              ) : null}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              )
            })
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl px-3.5 py-2 text-xs text-amber-900">
            💡 Bahan di bawah ini <strong>tidak diisi angkanya</strong> saat opname disimpan, sehingga stok sistem tetap aman tanpa penyesuaian.
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
            {filteredSkipped.map((b) => (
              <div
                key={b.id}
                className="p-3 rounded-xl border border-gray-200 bg-gray-50/70 flex justify-between items-center gap-2 shadow-2xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-gray-500 bg-gray-200/70 px-1.5 py-0.5 rounded">
                    {b.kategori || 'Bahan'}
                  </span>
                  <h4 className="font-bold text-gray-700 text-xs uppercase truncate">{b.nama}</h4>
                  <p className="text-[11px] text-gray-400">Satuan: {b.satuan}</p>
                </div>
                <span className="text-[10px] font-bold text-gray-500 bg-white border border-gray-300/70 px-2 py-0.5 rounded-md shrink-0">
                  Dilewati
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const TIPE_META = {
  bulk: {
    judul: 'Bulk Material',
    sub: 'Ditimbang / diukur',
    toleransi: `Susut POS (Ayam & Sapi ${SUSUT_POS_AYAM_SAPI_PERSEN}%, Kentang ${SUSUT_POS_KENTANG_PERSEN}%, Saos ${SUSUT_POS_SAOS_PERSEN}%) · Bulk lain ±${THRESHOLD_BULK_PERSEN}%`,
    icon: '⚖️',
    header: 'bg-suka-surface-tint border-suka-orange/40 border-l-[#f29744]',
    iconBg: 'bg-suka-orange/20',
    title: 'text-suka-amber-deep',
    countChip: 'bg-suka-orange/20 text-suka-amber-deep',
  },
  count: {
    judul: 'Count Material',
    sub: 'Dihitung per satuan',
    toleransi: '0%',
    icon: '🔢',
    header: 'bg-[#eef2ff] border-[#6366f1]/30 border-l-[#6366f1]',
    iconBg: 'bg-[#6366f1]/15',
    title: 'text-[#3730a3]',
    countChip: 'bg-[#6366f1]/15 text-[#3730a3]',
  },
} as const
