'use client'

import { useState } from 'react'
import { useAuth } from '@suka/auth'
import { toast } from 'sonner'
import { Skeleton } from '@suka/design-system'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { PromptDialog } from '@/components/common/ConfirmDialog'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { TerimaVendorForm } from '@/components/stok/TerimaVendorForm'
import { useDaftarTerimaVendorSaya, useKoreksiTerimaVendor } from '@/hooks/useTerimaVendor'
import { canCatatTerimaVendor } from '@/lib/stok/approver'

function tanggalWIB(offsetHari: number): string {
  return new Date(Date.now() + 7 * 3600 * 1000 - offsetHari * 86400000).toISOString().slice(0, 10)
}

const STATUS_LABEL: Record<string, string> = {
  dicatat: 'Menunggu nota',
  disahkan: 'Disahkan',
  ditolak: 'Ditolak',
}

const STATUS_WARNA: Record<string, string> = {
  dicatat: 'bg-amber-50 text-amber-800 border-amber-200',
  disahkan: 'bg-emerald-50 text-suka-success border-emerald-200',
  ditolak: 'bg-red-50 text-suka-danger border-red-200',
}

export default function TerimaVendorPage() {
  const { outletStaff } = useAuth()
  const [rentang] = useState(() => ({ dari: tanggalWIB(6), sampai: tanggalWIB(0) }))
  const { data: baris = [] } = useDaftarTerimaVendorSaya(rentang.dari, rentang.sampai)
  const koreksi = useKoreksiTerimaVendor()

  const [koreksiTarget, setKoreksiTarget] = useState<{
    id: string
    nama: string
    qtyLama: number
    satuan: string
  } | null>(null)

  const outletId = outletStaff?.outlet_id ?? null

  const handleKoreksiSubmit = async (rawValue: string) => {
    if (!koreksiTarget) return
    const n = Number(rawValue)
    if (!(n > 0)) {
      toast.error('Jumlah harus lebih dari 0')
      return
    }
    try {
      await koreksi.mutateAsync({ id: koreksiTarget.id, qty: n })
      toast.success('Dikoreksi — stok ikut menyesuaikan')
      setKoreksiTarget(null)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Vendor & Penerimaan"
          subtitle="Catat bahan drop-ship yang diantar langsung vendor ke outlet"
          actions={<UserAvatarDropdown />}
        >
          <HubTabs hub="vendor" />
        </PageHeader>

        <div className="max-w-2xl mx-auto px-4 sm:px-5 py-4 space-y-4">
          {!outletStaff ? (
            <div className="space-y-4">
              <Skeleton className="h-56 w-full rounded-2xl" />
              <Skeleton className="h-32 w-full rounded-2xl" />
            </div>
          ) : !canCatatTerimaVendor(outletId) ? (
            <div className="bg-suka-surface rounded-2xl border border-suka-border/60 p-8 text-center">
              <p className="text-sm font-bold text-suka-brown">
                Akun tidak terhubung ke outlet mana pun.
              </p>
              <p className="text-xs text-suka-text-muted mt-1">
                Halaman ini khusus untuk staf yang terikat pada satu outlet operasional.
              </p>
            </div>
          ) : (
            <>
              <TerimaVendorForm outletId={outletId!} />

              <section className="space-y-3">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-suka-text-muted">
                  Riwayat 7 Hari Terakhir
                </h2>
                <ul className="space-y-2.5">
                  {baris.map((b) => (
                    <li
                      key={b.id}
                      className="bg-suka-surface rounded-xl px-4 py-3 border border-suka-border/60 flex items-center justify-between gap-3 shadow-[var(--shadow-card)]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-suka-text truncate">
                          {b.qty.toLocaleString('id-ID', { maximumFractionDigits: 3 })} {b.satuan} ·{' '}
                          {b.bahan_nama}
                        </p>
                        <p className="text-xs text-suka-text-muted truncate mt-0.5">
                          {b.tanggal_terima.slice(8, 10)}/{b.tanggal_terima.slice(5, 7)} ·{' '}
                          {b.supplier_nama}
                        </p>
                      </div>
                      <span className="flex gap-2 items-center shrink-0">
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                            STATUS_WARNA[b.status] ?? 'bg-suka-gray-100 text-suka-gray-700 border-suka-gray-200'
                          }`}
                        >
                          {STATUS_LABEL[b.status] ?? b.status}
                        </span>
                        {b.status === 'dicatat' && (
                          <button
                            type="button"
                            className="min-h-10 px-3 py-1.5 rounded-xl bg-suka-surface-warm hover:bg-suka-surface-muted border border-suka-border/70 text-xs font-bold text-suka-amber-deep transition-colors cursor-pointer"
                            onClick={() =>
                              setKoreksiTarget({
                                id: b.id,
                                nama: b.bahan_nama,
                                qtyLama: b.qty,
                                satuan: b.satuan,
                              })
                            }
                          >
                            Koreksi
                          </button>
                        )}
                      </span>
                    </li>
                  ))}
                  {baris.length === 0 && (
                    <li className="text-xs text-suka-text-muted bg-suka-surface rounded-xl p-6 border border-dashed border-suka-border text-center">
                      Belum ada catatan penerimaan vendor dalam 7 hari terakhir.
                    </li>
                  )}
                </ul>
              </section>
            </>
          )}
        </div>

        <PromptDialog
          open={!!koreksiTarget}
          onClose={() => setKoreksiTarget(null)}
          onSubmit={handleKoreksiSubmit}
          title="Koreksi Jumlah Diterima"
          description={
            koreksiTarget
              ? `Ubah jumlah penerimaan untuk ${koreksiTarget.nama}. Saldo stok outlet akan disesuaikan otomatis.`
              : undefined
          }
          label={`Jumlah yang benar (${koreksiTarget?.satuan ?? ''})`}
          defaultValue={koreksiTarget ? String(koreksiTarget.qtyLama) : ''}
          inputType="number"
          inputMode="decimal"
          validate={(val) => {
            const n = Number(val)
            return Number.isFinite(n) && n > 0 ? null : 'Masukkan angka yang lebih besar dari 0.'
          }}
          confirmLabel="Simpan Koreksi"
          busy={koreksi.isPending}
        />
      </div>
    </AppLayout>
  )
}
