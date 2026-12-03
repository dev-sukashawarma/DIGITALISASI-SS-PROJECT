'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { useAuth } from '@suka/auth'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'
import { approveOpname, rejectOpname, fetchPendingOpnameApprovals } from '@/app/actions/opname'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { AppModal } from '@/components/common/AppModal'
import { Skeleton } from '@suka/design-system'
import {
  RefreshCw,
  CheckCircle2,
  Clock,
  User,
  Scale,
  ArrowRight,
  Check,
  X,
} from 'lucide-react'

type PendingOpname = Awaited<ReturnType<typeof fetchPendingOpnameApprovals>>[number]

export default function OpnameApprovalPage() {
  const { outletStaff } = useAuth()

  const [list, setList] = useState<PendingOpname[]>([])
  const [loading, setLoading] = useState(true)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchPendingOpnameApprovals(outletStaff?.outlet_id ?? undefined)
      setList(data ?? [])
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat daftar persetujuan opname')
    } finally {
      setLoading(false)
    }
  }, [outletStaff?.outlet_id])

  useEffect(() => {
    load()
  }, [load])

  const handleApprove = async (opnameId: string) => {
    setBusy(true)
    try {
      await approveOpname(opnameId)
      toast.success('Opname berhasil disetujui dan difinalisasi.')
      load()
    } catch (err: any) {
      toast.error(`Gagal menyetujui opname: ${err?.message || err}`)
    } finally {
      setBusy(false)
    }
  }

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectingId || !rejectReason.trim()) return
    setBusy(true)
    try {
      await rejectOpname(rejectingId, rejectReason.trim())
      toast.warning('Opname ditolak. Kru akan diminta menghitung ulang.')
      setRejectingId(null)
      setRejectReason('')
      load()
    } catch (err: any) {
      toast.error(`Gagal menolak opname: ${err?.message || err}`)
    } finally {
      setBusy(false)
    }
  }

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Stok Opname"
          subtitle={outletStaff ? `Persetujuan · Pemeriksa: ${outletStaff.name}` : 'Persetujuan Opname'}
          actions={
            <>
              <button
                type="button"
                onClick={load}
                disabled={loading}
                className="h-9 px-3 bg-suka-surface border border-suka-border/70 rounded-lg text-xs font-bold text-suka-brown hover:bg-suka-surface-muted active:scale-95 transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`size-3.5 text-suka-orange ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Segarkan</span>
              </button>
              <UserAvatarDropdown />
            </>
          }
        >
          <HubTabs hub="opname" />
        </PageHeader>

        <div className="max-w-4xl mx-auto px-4 sm:px-5 py-4 space-y-3">
          {!outletStaff || loading ? (
            <div className="space-y-4">
              <Skeleton className="h-44 w-full rounded-2xl" />
              <Skeleton className="h-44 w-full rounded-2xl" />
            </div>
          ) : list.length === 0 ? (
            <div className="text-center py-14 px-6 bg-suka-surface rounded-2xl border border-suka-border/60 shadow-[var(--shadow-card)] space-y-2">
              <div className="size-12 rounded-2xl bg-emerald-50 text-suka-success flex items-center justify-center mx-auto">
                <CheckCircle2 className="size-6" aria-hidden="true" />
              </div>
              <p className="font-extrabold text-base text-suka-brown">Tidak Ada yang Perlu Disetujui</p>
              <p className="text-xs text-suka-text-muted">Semua opname sudah diproses.</p>
            </div>
          ) : (
            list.map((opname) => {
              const flaggedItems = opname.opname_item?.filter((i: any) => i.flagged) ?? []
              const totalItems = opname.opname_item?.length ?? 0

              return (
                <article
                  key={opname.id}
                  className="bg-suka-surface rounded-2xl border border-amber-200 shadow-[var(--shadow-card)] overflow-hidden"
                >
                  {/* Card Header */}
                  <div className="bg-amber-50 border-b border-amber-200/70 px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                        <Clock className="size-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-extrabold text-sm text-amber-950 truncate">
                          {formatDate(opname.tanggal)}
                        </p>
                        <p className="text-xs text-amber-800 font-semibold flex items-center gap-1 mt-0.5 truncate">
                          <User className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{opname.outlet_staff?.name ?? 'Tidak diketahui'}</span>
                        </p>
                      </div>
                    </div>
                    <span className="bg-amber-100 text-amber-900 border border-amber-300/70 px-2.5 py-1 rounded-full text-xs font-bold shrink-0">
                      Menunggu
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-suka-surface-muted rounded-xl px-3 py-2.5 text-center">
                        <p className="text-xs font-bold text-suka-text-muted">Total Item</p>
                        <p className="text-xl font-extrabold text-suka-brown tabular-nums">{totalItems}</p>
                      </div>
                      <div className="bg-red-50 rounded-xl px-3 py-2.5 text-center border border-red-100">
                        <p className="text-xs font-bold text-suka-danger">Selisih Kritis</p>
                        <p className="text-xl font-extrabold text-suka-danger tabular-nums">{flaggedItems.length}</p>
                      </div>
                    </div>

                    {flaggedItems.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-suka-text-muted">
                          Item Bermasalah
                        </p>
                        {flaggedItems.slice(0, 3).map((item: any) => (
                          <div
                            key={item.bahan_baku_id}
                            className="flex justify-between items-center bg-red-50 border border-red-100 rounded-xl px-3 py-2"
                          >
                            <span className="text-xs font-bold text-red-900 font-mono truncate">
                              {item.bahan_baku_id?.slice(0, 8)}...
                            </span>
                            <span
                              className={`text-xs font-extrabold px-2 py-0.5 rounded-lg tabular-nums ${
                                (item.selisih ?? 0) < 0
                                  ? 'text-suka-danger bg-red-100'
                                  : 'text-suka-success bg-emerald-100'
                              }`}
                            >
                              {(item.selisih ?? 0) > 0 ? '+' : ''}
                              {item.selisih}
                            </span>
                          </div>
                        ))}
                        {flaggedItems.length > 3 && (
                          <p className="text-xs text-suka-text-muted font-medium text-center pt-0.5">
                            +{flaggedItems.length - 3} item lainnya
                          </p>
                        )}
                      </div>
                    )}

                    {opname.notes && (
                      <div className="bg-suka-surface-warm border border-suka-border-subtle rounded-xl px-3.5 py-2.5">
                        <p className="text-xs font-bold text-suka-text-muted mb-0.5">Catatan Kru</p>
                        <p className="text-sm text-suka-text leading-relaxed">{opname.notes}</p>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      {canViewJurnalMutasi(outletStaff?.role) && (
                        <Link
                          href={`/stok/jurnal-mutasi?outletId=${opname.outlet_id}&opnameId=${opname.id}`}
                          className="flex-1 min-h-11 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Scale className="size-4 shrink-0" aria-hidden="true" />
                          <span>Audit Jurnal &amp; Rekonsiliasi</span>
                        </Link>
                      )}

                      <Link
                        href={`/stok/opname/${opname.id}`}
                        className="flex-1 min-h-11 px-3.5 py-2 bg-suka-surface-warm hover:bg-suka-surface-muted text-suka-brown border border-suka-border/60 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>Lihat Detail Lengkap</span>
                        <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>

                    <div className="flex gap-2.5 pt-1 border-t border-suka-border-subtle">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApprove(opname.id)}
                        className="flex-1 min-h-11 py-2.5 px-4 bg-suka-success hover:bg-suka-success-deep text-white rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.99] disabled:opacity-50 cursor-pointer shadow-xs"
                      >
                        <Check className="size-4" aria-hidden="true" />
                        <span>Setujui</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRejectingId(opname.id)}
                        className="flex-1 min-h-11 py-2.5 px-4 bg-suka-surface hover:bg-red-50 text-suka-danger border border-red-200 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.99] disabled:opacity-50 cursor-pointer"
                      >
                        <X className="size-4" aria-hidden="true" />
                        <span>Tolak</span>
                      </button>
                    </div>
                  </div>
                </article>
              )
            })
          )}
        </div>

        {/* Accessible Reject Modal */}
        <AppModal
          open={!!rejectingId}
          onClose={() => {
            if (!busy) {
              setRejectingId(null)
              setRejectReason('')
            }
          }}
          size="sm"
          disableDismiss={busy}
          title="Tolak Opname"
          subtitle="Berikan alasan penolakan agar kru dapat memperbaiki hitungan."
        >
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reject-opname-reason" className="block text-xs font-bold text-suka-brown">
                Alasan Penolakan
              </label>
              <textarea
                id="reject-opname-reason"
                autoFocus
                placeholder="Contoh: Ada item yang tidak dihitung, foto timbangan tidak sesuai..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 border border-suka-border rounded-xl text-sm text-suka-text focus:border-suka-orange min-h-[96px] resize-none"
              />
            </div>
            <div className="flex gap-2.5 justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setRejectingId(null)
                  setRejectReason('')
                }}
                className="min-h-11 px-4 py-2 bg-suka-surface border border-suka-border rounded-xl text-xs font-bold text-suka-text-muted hover:bg-suka-surface-muted transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy || !rejectReason.trim()}
                className="min-h-11 px-4 py-2 bg-suka-danger hover:bg-red-800 text-white rounded-xl font-bold text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Memproses...' : 'Tolak Opname'}
              </button>
            </div>
          </form>
        </AppModal>
      </div>
    </AppLayout>
  )
}
