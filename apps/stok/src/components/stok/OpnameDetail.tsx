'use client'
import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { Scale, FileDown, Loader2, SearchCheck } from 'lucide-react'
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
  harian: 'Harian 📅',
  mingguan: 'Mingguan 📆',
  ad_hoc: 'Ad Hoc ⚡',
};

export function OpnameDetail({ opnameId }: { opnameId: string }) {
  const { outletStaff } = useAuth()
  const role = outletStaff?.role
  const canViewThresholdAndLoss = ['kitchen', 'admin', 'admin_finance', 'owner', 'developer', 'purchasing'].includes((role as string) ?? '')
  const [opname, setOpname] = useState<Opname | null>(null)
  const [items, setItems] = useState<OpnameItem[]>([])
  const [bomUsage, setBomUsage] = useState<Record<string, number>>({})
  const [bomUsageLoaded, setBomUsageLoaded] = useState(false)
  const [wasteRaw, setWasteRaw] = useState<{
    reports: WasteReportRow[]; approvedAt: Record<string, string>; start: string; cutoff: string
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hqReport, setHqReport] = useState<OpnameHqSessionReport | null>(null)
  const [hqLoading, setHqLoading] = useState(false)
  const [exportingPdf, setExportingPdf] = useState(false)
  const { bahanBaku, loading: bahanLoading } = useBahanBaku()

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
    const map: Record<string, {
      nama: string; satuan: string; kategori: string
      satuan_tengah: string | null; faktor_tengah: number | null
      satuan_kecil: string | null; faktor_tampilan: number | null
    }> = {}
    for (const b of bahanBaku) {
      map[b.id] = {
        nama: b.nama, satuan: b.satuan, kategori: b.kategori,
        satuan_tengah: b.satuan_tengah, faktor_tengah: b.faktor_tengah,
        satuan_kecil: b.satuan_kecil, faktor_tampilan: b.faktor_tampilan,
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
          supabase.from('opname_item').select('id, opname_id, bahan_baku_id, qty_fisik, qty_system, selisih, flagged, catatan').eq('opname_id', opnameId)
        ])
        
        if (opnameRes.error) throw opnameRes.error
        if (itemsRes.error) throw itemsRes.error

        const opData = opnameRes.data as Opname
        setOpname(opData)
        setItems((itemsRes.data as OpnameItem[]) ?? [])

        // Pemakaian POS bersih periode opname (jendela tutup opname lalu -> opname ini,
        // sudah gram-scale, order batal dibalik) agar 100% sinkron dengan Jurnal Rekonsiliasi.
        // Fallback ke RPC `pemakaian_resep_harian` bila server action gagal.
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

        // Waste sejak opname sebelumnya: mana yang sudah memotong Sistem,
        // mana yang belum (lihat lib/stok/wasteOpname.ts). Gagal di sini tak
        // boleh menjatuhkan halaman -- kartu cukup tampil tanpa info waste.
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
            // Dilaporkan sebelum opname lalu tapi baru disetujui dalam periode ini
            const known = new Set(reports.map((r) => r.id))
            const extraIds = [...new Set((ledRes.data ?? []).map((l) => l.ref_waste_id as string))].filter((id) => !known.has(id))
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
                .in('ref_waste_id', reports.map((r) => r.id))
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

  const [activeTab, setActiveTab] = useState<'opnamed' | 'skipped'>('opnamed');

  const roleLabel = useMemo(() => {
    switch (role) {
      case 'kitchen': return 'Kitchen'
      case 'purchasing': return 'Purchasing'
      case 'admin_finance': return 'Finance'
      case 'admin': return 'Admin'
      case 'owner': return 'Owner'
      case 'developer': return 'Developer'
      default: return (role as string) || 'Staff'
    }
  }, [role])

  const stats = useMemo(() => {
    let pas = 0;
    let withinTol = 0;
    let flagged = 0;

    for (const it of items) {
      if (it.qty_fisik === null) continue;
      const b = bahanMap[it.bahan_baku_id];
      const pakaiPos = bomUsageLoaded ? (bomUsage[it.bahan_baku_id] ?? 0) : undefined;
      const isFlagged = b
        ? isSelisihFlagged(it.selisih, it.qty_system, b.satuan, b.satuan_kecil, b.nama, pakaiPos)
        : it.flagged;
      if (it.selisih === 0) {
        pas++;
      } else if (isFlagged) {
        flagged++;
      } else {
        withinTol++;
      }
    }

    return { pas, withinTol, flagged };
  }, [items, bahanMap, bomUsage, bomUsageLoaded]);

  const opnamedBahanIds = useMemo(() => new Set(items.map(it => it.bahan_baku_id)), [items]);
  const skippedBahan = useMemo(() => {
    return bahanBaku.filter(b => isBahanOpname(b) && !opnamedBahanIds.has(b.id));
  }, [bahanBaku, opnamedBahanIds]);

  if (error) return <p className="text-xs font-bold text-suka-danger bg-suka-danger-soft border border-suka-danger/20 p-4 rounded-xl">{error}</p>
  if (!opname || bahanLoading) return <div className="text-center py-12 text-xs font-bold text-suka-text-muted/50 animate-pulse">Memuat Detail Opname...</div>

  const isFinalized = opname.status === 'finalized';
  const isPending = opname.status === 'pending_approval';
  const isRejected = opname.status === 'rejected';
  const formattedDate = new Date(opname.tanggal).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  // Tabel opname tak punya kolom finalized_at; updated_at = saat finalisasi
  // (dipakai juga sebagai cutoff waste di atas).
  const waktuFinalisasi = isFinalized && opname.updated_at
    ? new Date(opname.updated_at).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB'
    : null;

  return (
    <div className="space-y-6">
      {/* Pending Approval Banner */}
      {isPending && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex items-start gap-3">
          <span className="text-xl flex-shrink-0">⏳</span>
          <div>
            <p className="font-bold text-amber-800 text-xs uppercase tracking-wide">Menunggu Persetujuan Leader</p>
            <p className="text-xs text-amber-700/80 mt-0.5">
              Opname ini memiliki selisih kritis dan sedang menunggu keputusan dari Leader.
            </p>
          </div>
        </div>
      )}

      {/* Rejected Banner */}
      {isRejected && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
          <span className="text-xl flex-shrink-0">❌</span>
          <div>
            <p className="font-bold text-suka-danger text-xs uppercase tracking-wide">Opname Ditolak</p>
            {opname.approval_notes && (
              <p className="text-xs text-red-700 mt-1 font-medium">
                Alasan: {opname.approval_notes}
              </p>
            )}
            <p className="text-xs text-red-600/70 mt-1">Silakan lakukan opname ulang.</p>
          </div>
        </div>
      )}

      {/* Overview Metadata Card */}
      <div className="bg-white border border-suka-border/45 rounded-2xl shadow-[0px_4px_12px_rgba(144,77,0,0.03)] p-5 space-y-4">
        <div className="flex justify-between items-center border-b border-suka-border/20 pb-4">
          <div>
            <span className="text-xs font-black text-suka-text-muted/50 uppercase tracking-widest leading-none">ID OPNAME</span>
            <p className="text-xs font-mono font-bold text-gray-500 mt-1.5 leading-none truncate max-w-[150px] lg:max-w-xs">{opname.id}</p>
          </div>
          {isFinalized ? (
            <span className="bg-[#93f997]/15 text-suka-success-deep border border-[#93f997]/25 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider">
              Selesai
            </span>
          ) : (
            <span className="bg-suka-surface-peach text-suka-amber-deep border border-suka-surface-peach/10 px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider">
              Draft
            </span>
          )}
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center border-b border-suka-border/10 pb-2.5">
            <span className="text-xs font-bold text-suka-text-muted/70">Tanggal Opname</span>
            <span className="text-xs font-bold text-suka-text">{formattedDate}</span>
          </div>

          {waktuFinalisasi && (
            <div className="flex justify-between items-center border-b border-suka-border/10 pb-2.5">
              <span className="text-xs font-bold text-suka-text-muted/70">Waktu Finalisasi</span>
              <span className="text-xs font-bold text-suka-text text-right">{waktuFinalisasi}</span>
            </div>
          )}

          <div className="flex justify-between items-center border-b border-suka-border/10 pb-2.5">
            <span className="text-xs font-bold text-suka-text-muted/70">Tipe Opname</span>
            <span className="text-xs font-bold uppercase tracking-wider text-suka-brown/60 bg-suka-surface-muted px-2.5 py-0.5 rounded border border-suka-border/30">
              {TIPE_LABEL[opname.tipe] || opname.tipe}
            </span>
          </div>

          {opname.outlet_staff?.name && (
            <div className="flex justify-between items-center border-b border-suka-border/10 pb-2.5">
              <span className="text-xs font-bold text-suka-text-muted/70">Petugas Pencatat</span>
              <span className="text-xs font-bold text-suka-brown uppercase">{opname.outlet_staff.name}</span>
            </div>
          )}

          {opname.notes && (
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-xs font-bold text-suka-text-muted/70">Catatan</span>
              <span className="text-xs font-medium text-gray-600 bg-suka-surface-warm/50 p-2.5 rounded-lg border border-suka-border/20">
                {opname.notes}
              </span>
            </div>
          )}

          {canViewJurnalMutasi(role) && (
            <div className="pt-2 border-t border-suka-border/10 flex flex-col sm:flex-row gap-2">
              {canViewHqAnalysis && (
                <button
                  type="button"
                  onClick={handleExportPdfHq}
                  disabled={exportingPdf}
                  className="flex-1 py-2.5 px-4 bg-suka-brown hover:bg-[#581002] disabled:opacity-50 text-white rounded-xl font-black text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                >
                  {exportingPdf ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyiapkan PDF HQ...</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-4 h-4" />
                      <span>Export PDF Opname HQ</span>
                    </>
                  )}
                </button>
              )}
              <Link
                href={`/stok/jurnal-mutasi?outletId=${opname.outlet_id}&opnameId=${opname.id}`}
                className="flex-1 py-2.5 px-4 bg-suka-orange hover:bg-orange-600 active:bg-orange-700 text-white rounded-xl font-black text-xs transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer active:scale-98"
              >
                <Scale className="w-4 h-4" />
                <span>🔍 Audit Jurnal & Rekonsiliasi Bahan</span>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Stat Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-suka-border/45 rounded-xl p-3.5 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-suka-text-muted/60">Total Master Bahan</span>
          <p className="text-base font-black text-suka-text mt-0.5">{items.length + skippedBahan.length} Bahan</p>
        </div>
        <div className="bg-suka-success-soft/60 border border-suka-success/20 rounded-xl p-3.5 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-suka-success">Di-opname (Dihitung)</span>
          <p className="text-base font-black text-suka-success mt-0.5">{items.length} Bahan</p>
        </div>
        <div className="bg-gray-50/80 border border-gray-200/80 rounded-xl p-3.5 shadow-xs col-span-2 sm:col-span-1">
          <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Dilewati (Skip)</span>
          <p className="text-base font-black text-gray-600 mt-0.5">{skippedBahan.length} Bahan</p>
        </div>
      </div>

      {/* Threshold & Loss Analysis Summary for Kitchen, Admin, and Finance */}
      {canViewThresholdAndLoss && items.length > 0 && (
        <div className="bg-suka-surface-tint/70 border border-suka-orange/35 rounded-2xl p-4 space-y-3 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📊</span>
              <div>
                <h4 className="text-xs font-black text-suka-brown uppercase tracking-wide">
                  Analisis Threshold & Loss ({roleLabel})
                </h4>
                <p className="text-xs text-suka-text-muted/75 font-medium">
                  Susut POS: <strong className="text-suka-brown">{SUSUT_POS_AYAM_SAPI_PERSEN}%</strong> (Ayam, Sapi · 2×) • <strong className="text-suka-brown">{SUSUT_POS_KENTANG_PERSEN}%</strong> (Kentang) • <strong className="text-suka-brown">{SUSUT_POS_SAOS_PERSEN}%</strong> (Saos) • Bulk lain <strong className="text-suka-brown">±{THRESHOLD_BULK_PERSEN}%</strong> (Sistem) • Count <strong className="text-suka-brown">0%</strong>
                </p>
              </div>
            </div>
            <span className="self-start sm:self-auto text-xs font-extrabold uppercase tracking-wider bg-suka-orange/20 text-suka-brown border border-suka-orange/40 px-2.5 py-1 rounded-lg">
              Mode Analisis Aktif
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-0.5">
            <div className="bg-white border border-suka-border/30 rounded-xl p-2.5 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Pas (0 Selisih)</span>
              <p className="text-base font-black text-gray-700 mt-0.5">{stats.pas} Bahan</p>
            </div>
            <div className="bg-suka-success-soft/80 border border-suka-success/20 rounded-xl p-2.5 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-suka-success">Dalam Toleransi</span>
              <p className="text-base font-black text-suka-success mt-0.5">{stats.withinTol} Bahan</p>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 text-center">
              <span className="text-xs font-bold uppercase tracking-wider text-suka-danger">Melebihi Toleransi</span>
              <p className="text-base font-black text-suka-danger mt-0.5">{stats.flagged} Bahan</p>
            </div>
          </div>
        </div>
      )}

      {/* Opname Items Log List */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-suka-border/30 pb-2">
          <h3 className="text-xs font-black text-suka-text-muted/50 uppercase tracking-widest pl-1">Daftar Item Opname</h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('opnamed')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                activeTab === 'opnamed'
                  ? 'bg-suka-brown text-white shadow-xs'
                  : 'bg-white text-suka-text-muted/70 hover:bg-suka-surface-muted border border-suka-border/40'
              }`}
            >
              Di-opname ({items.length})
            </button>
            {skippedBahan.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('skipped')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  activeTab === 'skipped'
                    ? 'bg-gray-700 text-white shadow-xs'
                    : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-300'
                }`}
              >
                Dilewati ({skippedBahan.length})
              </button>
            )}
          </div>
        </div>

        {activeTab === 'opnamed' ? (
          <div className="space-y-5">
            {(['bulk', 'count'] as const).map((tipe) => {
              const rows = items.filter((it) => {
                const b = bahanMap[it.bahan_baku_id]
                return getMaterialType(b?.satuan, b?.satuan_kecil, b?.nama) === tipe
              })
              if (rows.length === 0) return null
              const meta = TIPE_META[tipe]
              const jmlFlag = rows.filter((it) => {
                if (it.qty_fisik === null) return false
                const b = bahanMap[it.bahan_baku_id]
                const pakaiPos = bomUsageLoaded ? (bomUsage[it.bahan_baku_id] ?? 0) : undefined
                return b
                  ? isSelisihFlagged(it.selisih, it.qty_system, b.satuan, b.satuan_kecil, b.nama, pakaiPos)
                  : it.flagged
              }).length
              return (
                <section key={tipe} className="space-y-2.5 pt-2">
                  <div className={`flex items-center justify-between gap-3 rounded-xl border border-l-[6px] px-4 py-3 ${meta.header}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-lg ${meta.iconBg}`} aria-hidden>
                        {meta.icon}
                      </span>
                      <div className="min-w-0">
                        <h4 className={`text-sm font-black uppercase tracking-wider leading-tight ${meta.title}`}>
                          {meta.judul}
                        </h4>
                        <p className="text-xs font-medium text-suka-text-muted/75 mt-0.5">
                          {meta.sub}
                          {canViewThresholdAndLoss && <> · Toleransi {meta.toleransi}</>}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-shrink-0 flex-col items-end gap-1">
                      <span className={`text-xs font-black px-2 py-0.5 rounded-md ${meta.countChip}`}>
                        {rows.length} bahan
                      </span>
                      {canViewThresholdAndLoss && jmlFlag > 0 && (
                        <span className="text-xs font-black uppercase tracking-wider text-suka-danger bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
                          ⚠️ {jmlFlag} melebihi
                        </span>
                      )}
                    </div>
                  </div>
                  {rows.map(it => {
                    const bahan = bahanMap[it.bahan_baku_id];
                    const name = bahan ? bahan.nama : `Bahan ${it.bahan_baku_id.slice(0, 8)}`;
                    const unit = bahan ? bahan.satuan : '';
                    const category = bahan ? bahan.kategori : '';

                    const pakaiPos = bomUsageLoaded ? (bomUsage[it.bahan_baku_id] ?? 0) : undefined;
                    const thresholdPersen = getThresholdPersen(bahan?.satuan, bahan?.satuan_kecil, bahan?.nama);
                    const selisihPersenInfo = computeSelisihPersen(it.selisih, it.qty_system);
                    const toleransi = nilaiToleransiSelisih(
                      it.selisih,
                      it.qty_system,
                      bahan?.satuan,
                      bahan?.satuan_kecil,
                      bahan?.nama,
                      pakaiPos
                    );
                    const susutPersen = toleransi.basis === 'pos' && pakaiPos !== undefined
                      ? hitungSusutAktualPersen(it.selisih, pakaiPos)
                      : null;
                    const isFlagged = it.qty_fisik !== null && (bahan
                      ? isSelisihFlagged(it.selisih, it.qty_system, bahan.satuan, bahan.satuan_kecil, bahan.nama, pakaiPos)
                      : it.flagged);

                    // qty_fisik/qty_system/selisih SELALU dalam satuan kecil (gram) --
                    // OpnameForm.calculateTotalFisik menghitungnya begitu, tanpa
                    // pengecualian (beda dari stok_balance.saldo yang campur besar/gram).
                    // Jangan tempel `unit` (satuan besar) langsung ke angka mentahnya --
                    // itu bug yang sama dengan SPVTable/CrewList sebelum diperbaiki
                    // (mis. 11278 gram tampil "11278 Kg" alih-alih "11 Kg + 278 Gram").
                    const formatGram = (qty: number) =>
                      bahan
                        ? formatTriUnitSaldoFromGram(qty, bahan.satuan, bahan.satuan_tengah, bahan.faktor_tengah, bahan.satuan_kecil, bahan.faktor_tampilan)
                        : `${qty} ${unit}`

                    let qtyFisikText = it.qty_fisik !== null ? formatGram(it.qty_fisik) : '-';

                    // Cek apakah ada data target kitchen di field catatan
                    let targetKitchenText: string | null = null;
                    try {
                      const parsed = JSON.parse(String(it.catatan || '').replace(/^\[RAW\]\s*/, ''));
                      if (parsed?.t) targetKitchenText = parsed.t as string;
                    } catch {
                      // catatan bukan format JSON — lewati
                    }

                    return (
                      <div
                        key={it.id}
                        className={`p-4 rounded-xl border flex justify-between items-center transition-all duration-200 ${
                          isFlagged
                            ? 'bg-suka-danger-soft/10 border-suka-danger/30 shadow-[0_2px_8px_rgba(186,26,26,0.03)]'
                            : 'bg-white border-suka-border/45 shadow-[0_2px_8px_rgba(144,77,0,0.015)] hover:border-suka-orange/30'
                        }`}
                      >
                        {/* Left: Material Name and Category Badge */}
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold uppercase tracking-wider text-suka-brown/60 bg-suka-surface-muted px-1.5 py-0.5 rounded border border-suka-border/25">
                              {category || 'Bahan'}
                            </span>
                            {isFlagged && (
                              <span className="text-xs font-bold uppercase bg-suka-danger-soft text-suka-danger px-1.5 py-0.5 rounded border border-suka-danger/10">
                                ⚠️ Selisih Kritis
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-suka-text text-xs uppercase tracking-wide truncate">
                            {name}
                          </h4>
                          <p className="text-xs text-suka-text-muted/65">
                            Fisik Crew: <span className="font-bold text-suka-text">{qtyFisikText}</span> • Sistem: <span className="font-semibold">{formatGram(it.qty_system)}</span>
                          </p>
                          {bomUsage[it.bahan_baku_id] !== undefined && bomUsage[it.bahan_baku_id] > 0 && (
                            <p className="text-xs font-semibold text-suka-warning bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md inline-flex items-center gap-1 mt-0.5">
                              <span>🍽️</span> Terpakai Penjualan (BOM): <span className="font-bold">{formatGram(bomUsage[it.bahan_baku_id])}</span>
                            </p>
                          )}
                          {wasteByBahan[it.bahan_baku_id]?.masuk > 0 && (
                            <p className="text-xs font-semibold text-suka-text-muted bg-gray-500/10 border border-gray-400/25 px-2 py-0.5 rounded-md flex w-fit flex-wrap items-center gap-1 mt-0.5">
                              <span>🗑️</span> Waste disetujui (sudah memotong Sistem): <span className="font-bold">{formatGram(wasteByBahan[it.bahan_baku_id].masuk)}</span>
                            </p>
                          )}
                          {wasteByBahan[it.bahan_baku_id]?.belum > 0 && (
                            <p className="text-xs font-semibold text-suka-danger bg-suka-danger-soft/60 border border-suka-danger/20 px-2 py-0.5 rounded-md flex w-fit flex-wrap items-center gap-1 mt-0.5">
                              <span>⏳</span> Waste belum disetujui saat opname: <span className="font-bold">{formatGram(wasteByBahan[it.bahan_baku_id].belum)}</span>
                              <span className="font-medium text-suka-danger/80">({wasteByBahan[it.bahan_baku_id].jmlBelum} laporan · ikut terbaca sebagai loss)</span>
                            </p>
                          )}
                          {targetKitchenText && (
                            <p className="text-xs font-bold text-suka-success mt-0.5">
                              🎯 Target Kitchen: <span>{targetKitchenText}</span>
                            </p>
                          )}
                          {it.catatan && !it.catatan.startsWith('[RAW]') && (
                            <p className="text-xs text-gray-500 font-medium italic mt-0.5">
                              * {it.catatan}
                            </p>
                          )}

                          {/* Keterangan Threshold & Persentase Loss Khusus Kitchen, Admin, Finance */}
                          {canViewThresholdAndLoss && it.qty_fisik !== null && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                              {/* Persentase Loss / Susut / Surplus */}
                              <span className={`text-xs font-black px-2 py-0.5 rounded border inline-flex items-center gap-1 ${
                                selisihPersenInfo.isLoss
                                  ? isFlagged
                                    ? 'bg-suka-danger-soft text-suka-danger border-suka-danger/25'
                                    : 'bg-orange-100 text-orange-800 border-orange-200'
                                  : selisihPersenInfo.isSurplus
                                    ? isFlagged
                                      ? 'bg-suka-danger-soft text-suka-danger border-suka-danger/25'
                                      : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                    : 'bg-gray-100 text-gray-700 border-gray-200'
                              }`}>
                                <span>{selisihPersenInfo.isLoss ? '📉' : selisihPersenInfo.isSurplus ? '📈' : '⚖️'}</span>
                                <span>
                                  {toleransi.basis === 'pos' && susutPersen !== null
                                    ? `Susut: ${susutPersen.toFixed(1)}%`
                                    : selisihPersenInfo.isLoss
                                      ? `Loss: ${selisihPersenInfo.formatted}`
                                      : selisihPersenInfo.isSurplus
                                        ? `Surplus: ${selisihPersenInfo.formatted}`
                                        : '0.0% (Pas)'}
                                </span>
                              </span>

                              {/* Nilai Toleransi Threshold */}
                              <span className="text-xs font-medium text-suka-text-muted/80 bg-suka-surface-muted border border-suka-border/40 px-2 py-0.5 rounded">
                                {toleransi.basis === 'pos' ? (
                                  <>
                                    Batas Susut: <strong className="text-suka-brown font-bold">{thresholdPersen}% POS</strong>
                                    {toleransi.batasLossQty !== null && (
                                      <span className="text-xs text-suka-text-muted/70 ml-1">
                                        (maks -{formatGram(Math.round(toleransi.batasLossQty))} · surplus 0%)
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    Threshold: <strong className="text-suka-brown font-bold">±{thresholdPersen}%</strong>
                                    <span className="text-xs text-suka-text-muted/60 ml-0.5">({thresholdPersen === 0 ? 'Hitung' : 'Timbang'})</span>
                                  </>
                                )}
                              </span>

                              {/* Status Terhadap Threshold */}
                              {it.selisih !== 0 && (
                                <span className={`text-xs font-black uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                                  isFlagged
                                    ? 'bg-red-50 text-suka-danger border-red-200 animate-pulse-subtle'
                                    : 'bg-emerald-50 text-suka-success border-emerald-200'
                                }`}>
                                  {toleransi.lewatKarenaSurplus
                                    ? '⚠️ Surplus (Batas 0%)'
                                    : isFlagged
                                      ? '⚠️ Melebihi Toleransi'
                                      : '✅ Dalam Batas'}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Analisa Kemungkinan Penyebab Selisih — Khusus Gudang Pusat (HQ) */}
                          {canViewHqAnalysis && it.qty_fisik !== null && Math.abs(it.selisih) > 0.01 && (
                            <div className="mt-2 pt-2 border-t border-suka-border/30 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-suka-brown">
                                <SearchCheck className="w-3 h-3 text-suka-orange" />
                                <span>Kemungkinan Penyebab Selisih (HQ)</span>
                              </div>
                              {hqLoading && !kemungkinanByBahan[it.bahan_baku_id] ? (
                                <p className="text-xs text-suka-text-muted/60 italic animate-pulse">
                                  Menganalisa jejak transaksi & pola input...
                                </p>
                              ) : (kemungkinanByBahan[it.bahan_baku_id] ?? []).length > 0 ? (
                                <div className="space-y-1">
                                  {(kemungkinanByBahan[it.bahan_baku_id] ?? []).slice(0, 3).map((k, kIdx) => (
                                    <div
                                      key={`${k.kategori}-${kIdx}`}
                                      className={`rounded-lg px-2 py-1.5 border text-xs leading-snug ${
                                        k.tingkat === 'tinggi'
                                          ? 'bg-red-50/75 border-red-200/80 text-suka-brown'
                                          : k.tingkat === 'sedang'
                                            ? 'bg-amber-50/80 border-amber-200/80 text-[#7c3f00]'
                                            : 'bg-slate-50 border-slate-200/80 text-slate-700'
                                      }`}
                                    >
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span
                                          className={`px-1.5 py-0.5 rounded text-[7.5px] font-black uppercase tracking-wider ${
                                            k.tingkat === 'tinggi'
                                              ? 'bg-suka-danger text-white'
                                              : k.tingkat === 'sedang'
                                                ? 'bg-amber-600 text-white'
                                                : 'bg-slate-500 text-white'
                                          }`}
                                        >
                                          {k.tingkat}
                                        </span>
                                        <span className="font-extrabold">{k.judul}</span>
                                      </div>
                                      <p className="mt-0.5 text-xs font-medium opacity-90">{k.ringkas}</p>
                                    </div>
                                  ))}
                                  <p className="text-xs text-suka-text-muted/55 italic">
                                    {(kemungkinanByBahan[it.bahan_baku_id] ?? []).length > 3
                                      ? `+${(kemungkinanByBahan[it.bahan_baku_id] ?? []).length - 3} kemungkinan lainnya & rincian nomor dokumen tersedia di Export PDF HQ.`
                                      : 'Rincian bukti dokumen & analisa lengkap tersedia di Export PDF HQ.'}
                                  </p>
                                </div>
                              ) : null}
                            </div>
                          )}
                        </div>

                        {/* Right: Discrepancy indicator */}
                        <div className="text-right flex-shrink-0 pl-3">
                          {it.qty_fisik === null ? (
                            <span className="text-xs text-gray-400 font-bold italic">Belum terhitung</span>
                          ) : it.selisih === 0 ? (
                            <div className="flex flex-col items-end">
                              <span className="text-xs text-gray-500 font-bold bg-suka-surface-muted/50 border border-suka-border/20 px-2.5 py-0.5 rounded">
                                Pas (0)
                              </span>
                              {canViewThresholdAndLoss && (
                                <span className="text-xs font-semibold text-gray-400 mt-0.5">0.0%</span>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-col items-end">
                              <span className={`text-xs font-black px-2.5 py-0.5 rounded border ${
                                isFlagged
                                  ? 'bg-suka-danger-soft text-suka-danger border-suka-danger/15 font-black animate-pulse-subtle'
                                  : it.selisih < 0
                                    ? 'bg-orange-50 text-orange-700 border-orange-100'
                                    : 'bg-green-50 text-green-700 border-green-100'
                              }`}>
                                {it.selisih > 0 ? '+' : ''}{formatGram(it.selisih)}
                              </span>
                              {canViewThresholdAndLoss && (
                                <span className={`text-xs font-black mt-0.5 ${
                                  isFlagged ? 'text-suka-danger' : it.selisih < 0 ? 'text-orange-700' : 'text-green-700'
                                }`}>
                                  {toleransi.basis === 'pos' && susutPersen !== null
                                    ? `Susut ${susutPersen.toFixed(1)}%`
                                    : selisihPersenInfo.formatted}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </section>
              )
            })}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 text-xs text-amber-900">
              💡 Bahan di bawah ini <strong>tidak diisi angkanya</strong> saat formulir opname disimpan, sehingga stok sistem untuk bahan ini tetap aman dan tidak mengalami penyesuaian.
            </div>
            {skippedBahan.map(b => (
              <div
                key={b.id}
                className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/70 flex justify-between items-center shadow-2xs"
              >
                <div className="min-w-0 space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500 bg-gray-200/70 px-1.5 py-0.5 rounded border border-gray-300/40">
                    {b.kategori || 'Bahan'}
                  </span>
                  <h4 className="font-bold text-gray-700 text-xs uppercase tracking-wide truncate">
                    {b.nama}
                  </h4>
                  <p className="text-xs text-gray-400">Satuan: {b.satuan}</p>
                </div>
                <span className="text-xs font-bold text-gray-500 bg-white border border-gray-300/70 px-2.5 py-1 rounded-lg flex-shrink-0">
                  ⚪ Dilewati (Tidak Di-opname)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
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
