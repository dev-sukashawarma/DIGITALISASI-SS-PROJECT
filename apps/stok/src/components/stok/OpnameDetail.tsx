'use client'
import { opnameTidakDiterapkan, LABEL_TIDAK_DITERAPKAN } from '@/lib/stok/opnameTidakDiterapkan'
import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { Scale, FileDown, Loader2, Search, X, ArrowUpDown } from 'lucide-react'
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
import { SuratJalanDistribusiChips } from '@/components/stok/SuratJalanDistribusiChips'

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
      <p className="text-xs font-bold text-suka-danger bg-red-50 border border-red-200 p-4 rounded-xl">
        {error}
      </p>
    )
  }
  if (!opname || bahanLoading) {
    return (
      <div className="text-center py-12 text-xs font-medium text-suka-text-muted animate-pulse">
        Memuat Detail Opname...
      </div>
    )
  }

  const isFinalized = opname.status === 'finalized'
  const isPending = opname.status === 'pending_approval'
  const isRejected = opname.status === 'rejected'
  const tidakDiterapkan = opnameTidakDiterapkan(opname)
  const formattedDate = new Date(opname.tanggal).toLocaleDateString('id-ID', {
    weekday: 'long',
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
      {/* Status Banners */}
      {isPending && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs text-amber-900">
          <strong>Menunggu Persetujuan Leader:</strong> Opname ini memiliki selisih kritis dan menunggu verifikasi.
        </div>
      )}

      {tidakDiterapkan && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-700">
          <strong>Hitungan fisik tidak diterapkan ke stok.</strong> Draf opname ini terlambat difinalisasi,
          sehingga selisihnya tidak dipakai untuk menyesuaikan saldo. Angka di bawah adalah hitungan fisik crew
          pada tanggal opname, hanya untuk arsip.
        </div>
      )}

      {isRejected && !tidakDiterapkan && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-xs text-red-800">
          <strong>Opname Ditolak</strong>
          {opname.approval_notes ? ` — Alasan: ${opname.approval_notes}.` : '.'} Silakan lakukan opname ulang.
        </div>
      )}

      {/* Calm Full-Width Summary Header Card */}
      <div className="bg-white border border-suka-border/50 rounded-xl p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isFinalized
                    ? 'bg-emerald-50 text-emerald-700'
                    : isPending
                      ? 'bg-blue-50 text-blue-700'
                      : tidakDiterapkan
                        ? 'bg-slate-100 text-slate-700'
                        : isRejected
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-800'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    isFinalized
                      ? 'bg-emerald-500'
                      : isPending
                        ? 'bg-blue-500'
                        : tidakDiterapkan
                          ? 'bg-slate-400'
                          : isRejected
                          ? 'bg-red-500'
                          : 'bg-amber-500'
                  }`}
                />
                {isFinalized
                  ? 'Selesai'
                  : isPending
                    ? 'Menunggu Persetujuan'
                    : tidakDiterapkan
                      ? LABEL_TIDAK_DITERAPKAN
                      : isRejected
                      ? 'Ditolak'
                      : 'Draft'}
              </span>
              <span className="text-suka-text-muted font-semibold">
                {TIPE_LABEL[opname.tipe] || opname.tipe}
              </span>
            </div>

            <div>
              <span className="text-suka-text-muted">Tanggal: </span>
              <span className="font-semibold text-suka-text">{formattedDate}</span>
            </div>

            {waktuFinalisasi && (
              <div>
                <span className="text-suka-text-muted">Finalisasi: </span>
                <span className="font-semibold text-suka-text tabular-nums">{waktuFinalisasi}</span>
              </div>
            )}

            {opname.outlet_staff?.name && (
              <div>
                <span className="text-suka-text-muted">Petugas: </span>
                <span className="font-semibold text-suka-text">{opname.outlet_staff.name}</span>
              </div>
            )}
          </div>

          {canViewJurnalMutasi(role) && (
            <div className="flex items-center gap-2 shrink-0">
              {canViewHqAnalysis && (
                <button
                  type="button"
                  onClick={handleExportPdfHq}
                  disabled={exportingPdf}
                  className="h-8 px-3 bg-suka-brown hover:bg-[#581002] disabled:opacity-50 text-white rounded-lg font-semibold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {exportingPdf ? <Loader2 className="size-3.5 animate-spin" /> : <FileDown className="size-3.5" />}
                  <span>Export PDF HQ</span>
                </button>
              )}
              <Link
                href={`/stok/jurnal-mutasi?outletId=${opname.outlet_id}&opnameId=${opname.id}`}
                className="h-8 px-3 bg-suka-surface-warm hover:bg-suka-surface-muted border border-suka-border/60 text-suka-brown rounded-lg font-semibold text-xs transition-colors inline-flex items-center gap-1.5"
              >
                <Scale className="size-3.5 text-suka-orange" />
                <span>Audit Jurnal</span>
              </Link>
            </div>
          )}
        </div>

        {opname.notes && (
          <p className="text-xs text-suka-text-muted bg-suka-surface-warm/60 px-3 py-2 rounded-lg">
            <strong className="text-suka-text">Catatan:</strong> {opname.notes}
          </p>
        )}

        {/* Calm Inline Metrics + Clickable Filters */}
        <div className="pt-3 border-t border-suka-border/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-suka-text-muted">
              Total <strong className="text-suka-text tabular-nums">{items.length + skippedBahan.length}</strong>
            </span>
            <span className="text-suka-border">·</span>
            <button
              type="button"
              onClick={() => {
                setActiveTab('opnamed')
                setStatusFilter('all')
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                activeTab === 'opnamed' && statusFilter === 'all'
                  ? 'bg-suka-brown text-white'
                  : 'bg-suka-surface-warm text-suka-text hover:bg-suka-surface-muted'
              }`}
            >
              Di-opname ({items.length})
            </button>
            {skippedBahan.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('skipped')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                  activeTab === 'skipped'
                    ? 'bg-gray-700 text-white'
                    : 'bg-suka-surface-warm text-suka-text-muted hover:text-suka-text'
                }`}
              >
                Dilewati ({skippedBahan.length})
              </button>
            )}

            {canViewThresholdAndLoss && items.length > 0 && (
              <>
                <span className="text-suka-border mx-1 hidden sm:inline">|</span>
                <button
                  type="button"
                  onClick={() => toggleStatusFilter('flagged')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    statusFilter === 'flagged'
                      ? 'bg-red-600 text-white'
                      : 'bg-red-50 text-red-700 hover:bg-red-100'
                  }`}
                >
                  <span className={`size-1.5 rounded-full ${statusFilter === 'flagged' ? 'bg-white' : 'bg-red-500'}`} />
                  <span>Melebihi ({stats.flagged})</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleStatusFilter('within')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    statusFilter === 'within'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  <span className={`size-1.5 rounded-full ${statusFilter === 'within' ? 'bg-white' : 'bg-emerald-500'}`} />
                  <span>Dalam Batas ({stats.withinTol})</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleStatusFilter('pas')}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                    statusFilter === 'pas'
                      ? 'bg-suka-brown text-white'
                      : 'bg-suka-surface-warm text-suka-text-muted hover:text-suka-text'
                  }`}
                >
                  Pas ({stats.pas})
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {activeTab === 'opnamed' && (
              <>
                <div className="inline-flex bg-suka-surface-warm p-0.5 rounded-lg border border-suka-border/40 text-xs">
                  {(
                    [
                      { k: 'all', l: 'Semua' },
                      { k: 'bulk', l: 'Bulk' },
                      { k: 'count', l: 'Count' },
                    ] as const
                  ).map(({ k, l }) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setTipeFilter(k)}
                      className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                        tipeFilter === k ? 'bg-white text-suka-brown shadow-2xs' : 'text-suka-text-muted hover:text-suka-text'
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setSortMode((m) => (m === 'priority' ? 'name' : 'priority'))}
                  className="h-8 px-2.5 rounded-lg border border-suka-border/50 bg-white hover:bg-suka-surface-warm text-xs font-semibold text-suka-text-muted hover:text-suka-text inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <ArrowUpDown className="size-3.5" />
                  <span>{sortMode === 'priority' ? 'Kritis dulu' : 'A–Z'}</span>
                </button>
              </>
            )}

            <div className="relative flex-1 sm:w-56">
              <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-suka-text-muted/60" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari bahan..."
                className="w-full h-8 pl-8 pr-7 bg-suka-surface-warm/70 border border-suka-border/50 rounded-lg text-xs text-suka-text focus:outline-none focus:bg-white focus:border-suka-orange"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-suka-text-muted hover:text-suka-text cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* DAFTAR ITEM OPNAME — CALM FULL-WIDTH TABLE */}
      {activeTab === 'opnamed' ? (
        <div className="space-y-5">
          {filteredRows.length === 0 ? (
            <div className="bg-white border border-suka-border/50 rounded-xl p-10 text-center">
              <p className="text-xs font-medium text-suka-text-muted">
                Tidak ada bahan yang cocok dengan filter atau pencarian.
              </p>
            </div>
          ) : (
            tipeSections.map((tipe) => {
              const rows = filteredRows.filter((r) => r.tipe === tipe)
              if (rows.length === 0) return null
              const meta = TIPE_META[tipe]
              const jmlFlag = rows.filter((r) => r.isFlagged).length

              return (
                <section key={tipe} className="space-y-2">
                  {/* Quiet Section Title Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-sm font-bold text-suka-brown">{meta.judul}</h3>
                      <span className="text-xs text-suka-text-muted">
                        {rows.length} bahan
                        {canViewThresholdAndLoss && ` · Toleransi ${meta.toleransi}`}
                      </span>
                    </div>
                    {canViewThresholdAndLoss && jmlFlag > 0 && (
                      <span className="text-xs font-semibold text-red-700">
                        {jmlFlag} melebihi toleransi
                      </span>
                    )}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block bg-white border border-suka-border/50 rounded-xl overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-suka-surface-warm/80 border-b border-suka-border/40 text-[11px] font-bold uppercase tracking-wider text-suka-text-muted">
                            <th className="py-2.5 px-4">Bahan Baku</th>
                            <th className="py-2.5 px-3 text-right whitespace-nowrap">Fisik</th>
                            <th className="py-2.5 px-3 text-right whitespace-nowrap">Sistem</th>
                            <th className="py-2.5 px-3 text-right whitespace-nowrap">Selisih</th>
                            {canViewThresholdAndLoss && (
                              <th className="py-2.5 px-3 whitespace-nowrap">Status Toleransi</th>
                            )}
                            <th className="py-2.5 px-4">Keterangan / Analisa</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-suka-border/30 text-xs">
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
                            const bomQty = bomUsage[it.bahan_baku_id] ?? 0
                            const wasteInfo = wasteByBahan[it.bahan_baku_id]

                            return (
                              <tr
                                key={it.id}
                                className={
                                  isFlagged
                                    ? 'bg-red-50/40 hover:bg-red-50/70 transition-colors'
                                    : 'hover:bg-suka-surface-warm/40 transition-colors'
                                }
                              >
                                {/* Nama Bahan */}
                                <td className="py-2.5 px-4 align-top">
                                  <div className="font-semibold text-suka-text">{name}</div>
                                  <div className="text-[11px] text-suka-text-muted mt-0.5">{category || 'Bahan'}</div>
                                </td>

                                {/* Fisik */}
                                <td className="py-2.5 px-3 text-right font-semibold text-suka-text whitespace-nowrap tabular-nums align-top">
                                  {qtyFisikText}
                                </td>

                                {/* Sistem */}
                                <td className="py-2.5 px-3 text-right text-suka-text-muted whitespace-nowrap tabular-nums align-top">
                                  {formatGram(it.qty_system)}
                                </td>

                                {/* Selisih */}
                                <td className="py-2.5 px-3 text-right whitespace-nowrap tabular-nums align-top">
                                  {it.qty_fisik === null ? (
                                    <span className="text-suka-text-muted">—</span>
                                  ) : it.selisih === 0 ? (
                                    <span className="text-suka-text-muted">0</span>
                                  ) : (
                                    <div>
                                      <span
                                        className={`font-bold ${
                                          isFlagged
                                            ? 'text-red-700'
                                            : it.selisih < 0
                                              ? 'text-amber-700'
                                              : 'text-emerald-700'
                                        }`}
                                      >
                                        {it.selisih > 0 ? '+' : ''}
                                        {formatGram(it.selisih)}
                                      </span>
                                      {canViewThresholdAndLoss && (
                                        <div className="text-[11px] text-suka-text-muted mt-0.5">
                                          {toleransi.basis === 'pos' && susutPersen !== null
                                            ? `Susut ${susutPersen.toFixed(1)}%`
                                            : selisihPersenInfo.formatted}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>

                                {/* Status Toleransi */}
                                {canViewThresholdAndLoss && (
                                  <td className="py-2.5 px-3 whitespace-nowrap align-top">
                                    {it.qty_fisik === null ? (
                                      <span className="text-suka-text-muted">Belum hitung</span>
                                    ) : it.selisih === 0 ? (
                                      <span className="inline-flex items-center gap-1.5 text-suka-text-muted">
                                        <span className="size-1.5 rounded-full bg-gray-300" />
                                        Pas
                                      </span>
                                    ) : isFlagged ? (
                                      <div>
                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-100/80 text-red-700 text-[11px] font-semibold">
                                          <span className="size-1.5 rounded-full bg-red-600" />
                                          {toleransi.lewatKarenaSurplus ? 'Surplus (0%)' : 'Melebihi'}
                                        </span>
                                        <div className="text-[10px] text-suka-text-muted mt-0.5">
                                          Batas {toleransi.basis === 'pos' ? `${thresholdPersen}% POS` : `±${thresholdPersen}%`}
                                        </div>
                                      </div>
                                    ) : (
                                      <div>
                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                                          <span className="size-1.5 rounded-full bg-emerald-500" />
                                          Dalam Batas
                                        </span>
                                        <div className="text-[10px] text-suka-text-muted mt-0.5">
                                          Batas {toleransi.basis === 'pos' ? `${thresholdPersen}% POS` : `±${thresholdPersen}%`}
                                        </div>
                                      </div>
                                    )}
                                  </td>
                                )}

                                {/* Keterangan / Analisa (Tenang, Tanpa Box Warna-Warni) */}
                                <td className="py-2.5 px-4 align-top text-suka-text-muted max-w-md">
                                  <div className="space-y-1">
                                    {bomQty > 0 && (
                                      <div className="text-[11px]">
                                        BOM POS: <strong className="text-suka-text">{formatGram(bomQty)}</strong>
                                      </div>
                                    )}
                                    {wasteInfo?.masuk > 0 && (
                                      <div className="text-[11px]">
                                        Waste disetujui: <strong className="text-suka-text">{formatGram(wasteInfo.masuk)}</strong>
                                      </div>
                                    )}
                                    {wasteInfo?.belum > 0 && (
                                      <div className="text-[11px] text-red-700">
                                        Waste pending: <strong>{formatGram(wasteInfo.belum)}</strong> ({wasteInfo.jmlBelum} laporan)
                                      </div>
                                    )}
                                    {targetKitchenText && (
                                      <div className="text-[11px] text-emerald-700">
                                        Target Kitchen: <strong>{targetKitchenText}</strong>
                                      </div>
                                    )}
                                    {it.catatan && !it.catatan.startsWith('[RAW]') && (
                                      <div className="text-[11px] italic">{it.catatan}</div>
                                    )}
                                    {canViewHqAnalysis && it.qty_fisik !== null && Math.abs(it.selisih) > 0.01 && (
                                      hqLoading && hqCauses.length === 0 ? (
                                        <span className="text-[11px] italic animate-pulse">Menganalisa HQ...</span>
                                      ) : hqCauses.length > 0 ? (
                                        <div className="space-y-1">
                                          {hqCauses.slice(0, 2).map((k, idx) => (
                                            <div key={`${k.kategori}-${idx}`} className="text-[11px] leading-snug">
                                              <div>
                                                <span
                                                  className={`font-bold ${
                                                    k.tingkat === 'tinggi'
                                                      ? 'text-red-700'
                                                      : k.tingkat === 'sedang'
                                                        ? 'text-amber-700'
                                                        : 'text-suka-text'
                                                  }`}
                                                >
                                                  {k.judul}:
                                                </span>{' '}
                                                <span>{k.ringkas}</span>
                                              </div>
                                              <SuratJalanDistribusiChips list={k.surat_jalan_terkait} />
                                            </div>
                                          ))}
                                        </div>
                                      ) : null
                                    )}
                                    {!(
                                      bomQty > 0 ||
                                      wasteInfo?.masuk > 0 ||
                                      wasteInfo?.belum > 0 ||
                                      targetKitchenText ||
                                      (it.catatan && !it.catatan.startsWith('[RAW]')) ||
                                      (canViewHqAnalysis && Math.abs(it.selisih) > 0.01 && (hqLoading || hqCauses.length > 0))
                                    ) && <span className="text-suka-text-muted/40">—</span>}
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile Compact List */}
                  <div className="md:hidden bg-white border border-suka-border/50 rounded-xl divide-y divide-suka-border/35 overflow-hidden">
                    {rows.map(({ it, bahan, name, isFlagged }) => {
                      const unit = bahan ? bahan.satuan : ''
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

                      const wasteInfo = wasteByBahan[it.bahan_baku_id]
                      const hqCauses =
                        canViewHqAnalysis && it.qty_fisik !== null && Math.abs(it.selisih) > 0.01
                          ? (kemungkinanByBahan[it.bahan_baku_id] ?? []).slice(0, 2)
                          : []
                      const hqSjSeen = new Set<string>()
                      const hqSjList = hqCauses
                        .flatMap((k) => k.surat_jalan_terkait ?? [])
                        .filter((sj) => {
                          if (hqSjSeen.has(sj.id)) return false
                          hqSjSeen.add(sj.id)
                          return true
                        })
                        .slice(0, 2)

                      return (
                        <div
                          key={it.id}
                          className={`p-3 space-y-1.5 ${isFlagged ? 'bg-red-50/40' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-suka-text truncate">{name}</div>
                              <div className="text-[11px] text-suka-text-muted mt-0.5 tabular-nums">
                                Fisik {it.qty_fisik !== null ? formatGram(it.qty_fisik) : '-'} · Sistem {formatGram(it.qty_system)}
                              </div>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              {it.qty_fisik === null ? (
                                <span className="text-[11px] text-suka-text-muted">Belum hitung</span>
                              ) : it.selisih === 0 ? (
                                <span className="text-xs text-suka-text-muted">Pas</span>
                              ) : (
                                <span
                                  className={`text-xs font-bold ${
                                    isFlagged
                                      ? 'text-red-700'
                                      : it.selisih < 0
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                  }`}
                                >
                                  {it.selisih > 0 ? '+' : ''}
                                  {formatGram(it.selisih)}
                                </span>
                              )}
                            </div>
                          </div>

                          {wasteInfo?.belum > 0 && (
                            <div className="text-[11px] text-red-700">
                              Waste pending: <strong>{formatGram(wasteInfo.belum)}</strong> ({wasteInfo.jmlBelum} laporan)
                            </div>
                          )}

                          {it.catatan && !it.catatan.startsWith('[RAW]') && (
                            <div className="text-[11px] text-suka-text-muted italic">{it.catatan}</div>
                          )}

                          {hqCauses.length > 0 && (
                            <div className="space-y-0.5">
                              {hqCauses.map((k, idx) => (
                                <div key={`${k.kategori}-${idx}`} className="text-[11px] leading-snug text-suka-text-muted">
                                  <span
                                    className={`font-bold ${
                                      k.tingkat === 'tinggi'
                                        ? 'text-red-700'
                                        : k.tingkat === 'sedang'
                                          ? 'text-amber-700'
                                          : 'text-suka-text'
                                    }`}
                                  >
                                    {k.judul}:
                                  </span>{' '}
                                  <span>{k.ringkas}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {hqSjList.length > 0 && <SuratJalanDistribusiChips list={hqSjList} compact />}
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
        <div className="bg-white border border-suka-border/50 rounded-xl overflow-hidden shadow-2xs">
          <div className="px-4 py-2.5 bg-suka-surface-warm/70 border-b border-suka-border/40 text-xs text-suka-text-muted">
            Bahan di bawah ini tidak diisi saat opname sehingga stok sistem tidak diubah.
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <tbody className="divide-y divide-suka-border/30">
              {filteredSkipped.map((b) => (
                <tr key={b.id}>
                  <td className="py-2.5 px-4 font-semibold text-suka-text">{b.nama}</td>
                  <td className="py-2.5 px-4 text-suka-text-muted">{b.kategori || 'Bahan'}</td>
                  <td className="py-2.5 px-4 text-right text-suka-text-muted">{b.satuan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

const TIPE_META = {
  bulk: {
    judul: 'Bulk Material (Timbang / Ukur)',
    toleransi: `Susut POS ${SUSUT_POS_AYAM_SAPI_PERSEN}% / ${SUSUT_POS_KENTANG_PERSEN}% / ${SUSUT_POS_SAOS_PERSEN}% · Bulk lain ±${THRESHOLD_BULK_PERSEN}%`,
  },
  count: {
    judul: 'Count Material (Hitung Satuan)',
    toleransi: '0%',
  },
} as const
