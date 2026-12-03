'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { approveWasteReport, rejectWasteReport } from '@/app/actions/waste'
import { PESAN_SUDAH_DIPUTUSKAN } from '@/lib/stok/keputusanWaste'
import { canApproveWaste as checkCanApproveWaste } from '@/lib/stok/navAccess'
import { toast } from 'sonner'
import { useStokBalance } from '@/hooks/useStokBalance'
import { useWasteApprovalList } from '@/hooks/useWaste'
import { useAuth } from '@suka/auth'
import { formatTriUnitSaldo, convertGramToBesar } from '@/lib/format/compositeUnit'
import { WastePhotoModal } from '@/components/waste/WastePhotoModal'
import { AppModal } from '@/components/common/AppModal'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Skeleton } from '@suka/design-system'
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Camera,
  Sparkles,
  Clock,
  Store,
} from 'lucide-react'

function formatRp(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`
}

export default function WasteApprovalPage() {
  const router = useRouter()
  const { outletStaff } = useAuth()
  const outletId = outletStaff?.outlet_id
  const role = outletStaff?.role

  const canApproveWaste = checkCanApproveWaste(role)

  React.useEffect(() => {
    if (outletStaff && !canApproveWaste) {
      router.replace('/stok/waste/history')
    }
  }, [outletStaff, canApproveWaste, router])

  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [busyAction, setBusyAction] = useState(false)
  const [pendingNegativeApprove, setPendingNegativeApprove] = useState<{
    id: string
    qty: number
    currentSaldoBesar: number
    satuan: string
  } | null>(null)
  const [activePhoto, setActivePhoto] = useState<{
    url: string
    title: string
    subtitle: string
  } | null>(null)

  const { balances } = useStokBalance(outletId || '')
  const { reports, loading, refresh: loadReports } = useWasteApprovalList()

  const executeApprove = async (id: string) => {
    setBusyAction(true)
    try {
      const hasil = await approveWasteReport(id)
      if (hasil.ok) {
        toast.success('Laporan waste berhasil disetujui dan stok telah dipotong')
      } else {
        toast.error(hasil.error || 'Gagal menyetujui laporan')
      }
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyetujui laporan')
    } finally {
      setBusyAction(false)
      setPendingNegativeApprove(null)
      loadReports()
    }
  }

  const handleApproveClick = (
    id: string,
    qty: number,
    bahanBakuId: string,
    reportOutletId?: string,
    satuan = ''
  ) => {
    const isSameOutlet = Boolean(outletId && reportOutletId && outletId === reportOutletId)
    const bal = isSameOutlet ? balances.find((b) => b.bahan_baku_id === bahanBakuId) : undefined
    const currentSaldoBesar = bal?.saldo_is_gram
      ? convertGramToBesar(
          bal.saldo,
          reports.find((r) => r.bahan_baku_id === bahanBakuId)?.bahan_baku ?? {}
        )
      : bal?.saldo || 0

    if (bal && qty > currentSaldoBesar) {
      setPendingNegativeApprove({
        id,
        qty,
        currentSaldoBesar: Math.round(currentSaldoBesar * 100) / 100,
        satuan,
      })
      return
    }

    executeApprove(id)
  }

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectingId || !rejectReason.trim()) return
    setBusyAction(true)
    try {
      const hasil = await rejectWasteReport(rejectingId, rejectReason.trim())
      if (hasil.ok) {
        toast.success('Laporan waste ditolak')
        setRejectingId(null)
        setRejectReason('')
      } else {
        toast.error(hasil.error || 'Gagal menolak laporan')
        if (hasil.error === PESAN_SUDAH_DIPUTUSKAN) {
          setRejectingId(null)
          setRejectReason('')
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Gagal menolak laporan')
    } finally {
      setBusyAction(false)
      loadReports()
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-72 w-full rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-suka-border-subtle">
        <div>
          <h2 className="text-lg font-extrabold text-suka-brown">Menunggu Persetujuan</h2>
          <p className="text-xs text-suka-text-muted font-medium mt-0.5">
            Tinjau bukti foto dan alasan kerusakan sebelum memotong saldo stok
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadReports()}
          className="min-h-11 inline-flex items-center gap-2 px-4 py-2 bg-suka-surface border border-suka-border text-suka-brown rounded-xl text-xs font-bold shadow-2xs hover:bg-suka-surface-muted active:scale-95 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className="size-4 text-suka-orange" aria-hidden="true" />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* Reports List */}
      {reports.length === 0 ? (
        <div className="flex flex-col items-center justify-center bg-suka-surface border border-suka-border/60 rounded-2xl p-12 text-center shadow-[var(--shadow-card)] min-h-[280px]">
          <div className="size-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-suka-success mb-3">
            <Sparkles className="size-7" aria-hidden="true" />
          </div>
          <h3 className="text-base font-extrabold text-suka-brown">Semua Laporan Selesai Ditinjau</h3>
          <p className="text-xs text-suka-text-muted font-medium max-w-sm mt-1">
            Tidak ada laporan waste yang sedang menunggu persetujuan saat ini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {reports.map((r: any) => {
            const isSameOutlet = Boolean(outletId && r.outlet_id && outletId === r.outlet_id)
            const bal = isSameOutlet
              ? balances.find((b) => b.bahan_baku_id === r.bahan_baku_id)
              : undefined
            const currentSaldoBesar = bal?.saldo_is_gram
              ? convertGramToBesar(bal.saldo, r.bahan_baku ?? {})
              : bal?.saldo || 0
            const isNegativeWarning = Boolean(bal && r.qty > currentSaldoBesar)

            const createdDate = r.created_at ? new Date(r.created_at) : null
            const formattedDate = createdDate
              ? createdDate.toLocaleString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '-'

            return (
              <article
                key={r.id}
                className="bg-suka-surface border border-suka-border/70 rounded-2xl p-5 shadow-[var(--shadow-card)] flex flex-col"
              >
                {/* Header Card */}
                <div className="flex justify-between items-start mb-3 gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-block text-xs font-bold bg-suka-surface-peach text-suka-amber-ink px-2.5 py-0.5 rounded-full">
                        Menunggu
                      </span>
                      <span className="text-xs font-medium text-suka-text-muted inline-flex items-center gap-1">
                        <Clock className="size-3.5" aria-hidden="true" />
                        <span>{formattedDate}</span>
                      </span>
                    </div>
                    <h3 className="font-extrabold text-suka-brown text-base leading-snug mt-1 truncate">
                      {r.bahan_baku?.nama}
                    </h3>
                    <p className="text-xs font-bold text-suka-text-muted uppercase tracking-wide inline-flex items-center gap-1 truncate">
                      <Store className="size-3.5 text-suka-orange shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {r.outlets?.name?.replace('SUKA SHAWARMA ', '') || 'Tidak diketahui'}
                      </span>
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-extrabold text-base text-suka-danger whitespace-pre-line tabular-nums">
                      {formatTriUnitSaldo(
                        r.qty,
                        r.bahan_baku?.satuan || '',
                        r.bahan_baku?.satuan_tengah,
                        r.bahan_baku?.faktor_tengah,
                        r.bahan_baku?.satuan_kecil,
                        r.bahan_baku?.faktor_tampilan,
                        true
                      )}
                    </p>
                    <p className="text-xs font-extrabold text-suka-brown mt-0.5 tabular-nums">
                      Est. {formatRp(r.nilai_waste || 0)}
                    </p>
                  </div>
                </div>

                {/* Reporter Info */}
                <div className="flex items-center gap-2.5 mb-3 p-2.5 bg-suka-surface-muted rounded-xl border border-suka-border-subtle">
                  <div className="size-8 rounded-full bg-suka-orange/20 text-suka-brown flex items-center justify-center text-xs font-extrabold shrink-0">
                    {r.reported_by_staff?.name?.charAt(0) || '?'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-suka-text-muted leading-none">
                      Dilaporkan oleh
                    </p>
                    <p className="text-xs font-bold text-suka-text truncate mt-0.5">
                      {r.reported_by_staff?.name || 'Staf'}
                    </p>
                  </div>
                </div>

                {/* Reason */}
                <div className="bg-suka-surface-warm border border-dashed border-suka-border p-3 rounded-xl text-xs mb-3">
                  <span className="font-bold text-suka-text-muted block mb-1">
                    Alasan Kerusakan / Limbah
                  </span>
                  <p className="text-suka-text font-medium italic">&quot;{r.reason}&quot;</p>
                </div>

                {/* Negative Warning */}
                {isNegativeWarning && (
                  <div className="bg-red-50 text-suka-danger text-xs font-bold p-3 rounded-xl border border-red-200 mb-3 flex gap-2 items-start">
                    <AlertTriangle className="size-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <p>
                      Saldo saat ini:{' '}
                      <span className="font-extrabold">
                        {Math.round(currentSaldoBesar * 100) / 100} {r.bahan_baku?.satuan || ''}
                      </span>
                      . Menyetujui ini akan membuat saldo menjadi negatif.
                    </p>
                  </div>
                )}

                {/* Photo Proof Action */}
                {r.photo_url ? (
                  <div className="mb-4">
                    <button
                      type="button"
                      onClick={() =>
                        setActivePhoto({
                          url: r.photo_url,
                          title: r.bahan_baku?.nama || 'Foto Bukti',
                          subtitle: `${r.outlets?.name || ''} · ${r.reported_by_staff?.name || ''}`,
                        })
                      }
                      className="min-h-11 flex items-center justify-center gap-2 w-full py-2 bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Camera className="size-4" aria-hidden="true" />
                      <span>Lihat Foto Bukti</span>
                    </button>
                  </div>
                ) : (
                  <div className="mb-4 text-center py-2 text-xs text-suka-text-muted italic">
                    Tanpa foto bukti
                  </div>
                )}

                <div className="flex-grow" />

                {/* Action Buttons */}
                <div className="flex gap-2.5 pt-3 border-t border-suka-border-subtle mt-1">
                  <button
                    type="button"
                    disabled={busyAction}
                    className="flex-1 min-h-11 bg-suka-success hover:bg-suka-success-deep text-white font-bold text-xs py-2.5 rounded-xl transition-colors shadow-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    onClick={() =>
                      handleApproveClick(
                        r.id,
                        r.qty,
                        r.bahan_baku_id,
                        r.outlet_id,
                        r.bahan_baku?.satuan || ''
                      )
                    }
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>Setujui</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    className="flex-1 min-h-11 bg-suka-surface border border-red-200 text-suka-danger hover:bg-red-50 font-bold text-xs py-2.5 rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    onClick={() => setRejectingId(r.id)}
                  >
                    <XCircle className="size-4" aria-hidden="true" />
                    <span>Tolak</span>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Accessible Confirm Dialog for Negative Balance Warning */}
      <ConfirmDialog
        open={!!pendingNegativeApprove}
        onClose={() => setPendingNegativeApprove(null)}
        onConfirm={() => {
          if (pendingNegativeApprove) executeApprove(pendingNegativeApprove.id)
        }}
        title="Saldo Akan Menjadi Negatif"
        description={
          pendingNegativeApprove
            ? `Kuantitas waste (${pendingNegativeApprove.qty} ${pendingNegativeApprove.satuan}) lebih besar dari saldo saat ini (${pendingNegativeApprove.currentSaldoBesar} ${pendingNegativeApprove.satuan}).\n\nSaldo stok akan menjadi negatif setelah disetujui. Tetap setujui laporan ini?`
            : ''
        }
        confirmLabel="Tetap Setujui"
        tone="warning"
        busy={busyAction}
      />

      {/* Accessible Reject Modal */}
      <AppModal
        open={!!rejectingId}
        onClose={() => {
          if (!busyAction) {
            setRejectingId(null)
            setRejectReason('')
          }
        }}
        size="sm"
        disableDismiss={busyAction}
        title={
          <span className="inline-flex items-center gap-2 text-suka-brown">
            <AlertTriangle className="size-5 text-suka-danger" aria-hidden="true" />
            <span>Tolak Laporan Waste</span>
          </span>
        }
        subtitle="Berikan alasan penolakan agar staf pelapor memahami perbaikannya."
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reject-waste-reason" className="text-xs font-bold text-suka-brown block">
              Alasan Penolakan
            </label>
            <textarea
              id="reject-waste-reason"
              autoFocus
              placeholder="Misal: Foto buram, salah hitung timbangan..."
              className="w-full p-3 bg-suka-surface-warm border border-suka-border rounded-xl text-sm font-medium resize-none h-24 focus:border-suka-orange"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              required
            />
          </div>
          <div className="flex gap-2.5 justify-end">
            <button
              type="button"
              disabled={busyAction}
              className="min-h-11 px-4 py-2 border border-suka-border text-suka-text-muted font-bold text-xs rounded-xl hover:bg-suka-surface-muted transition-colors cursor-pointer"
              onClick={() => {
                setRejectingId(null)
                setRejectReason('')
              }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={busyAction || !rejectReason.trim()}
              className="min-h-11 px-4 py-2 bg-suka-danger hover:bg-red-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {busyAction ? 'Memproses...' : 'Tolak Laporan'}
            </button>
          </div>
        </form>
      </AppModal>

      {/* Photo Modal */}
      {activePhoto && (
        <WastePhotoModal
          photoUrl={activePhoto.url}
          title={activePhoto.title}
          subtitle={activePhoto.subtitle}
          onClose={() => setActivePhoto(null)}
        />
      )}
    </div>
  )
}
