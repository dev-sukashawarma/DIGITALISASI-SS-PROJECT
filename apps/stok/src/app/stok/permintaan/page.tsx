'use client'
import { useState } from 'react'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { PermintaanForm } from '@/components/permintaan/PermintaanForm'
import { PermintaanList } from '@/components/permintaan/PermintaanList'
import { ApprovalList } from '@/components/permintaan/ApprovalList'
import { OutletSwitcher } from '@/components/common/OutletSwitcher'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { canApprovePermintaan, canViewPermintaanQueue } from '@/lib/stok/approver'
import { useApprovalList } from '@/hooks/usePermintaan'
import { Plus, History, CheckCircle2, X, ClipboardList } from 'lucide-react'

export default function PermintaanPage() {
  const { outletStaff, loading } = useAuth()
  const { selectedOutletId } = useOutletScope()
  const [refreshKey, setRefreshKey] = useState(0)
  const [isCartView, setIsCartView] = useState(false)
  const [justSubmittedMessage, setJustSubmittedMessage] = useState<string | null>(null)

  const canViewApprovalQueue = canViewPermintaanQueue(outletStaff?.role)
  const canApprove = canApprovePermintaan(outletStaff?.role)
  const isPureKitchen = outletStaff?.role === 'kitchen'

  const [mainTab, setMainTab] = useState<'buat' | 'riwayat' | 'antrean'>(
    isPureKitchen ? 'antrean' : 'buat'
  )

  const { permintaan: pendingApprovals } = useApprovalList(canViewApprovalQueue)
  const pendingCount = pendingApprovals.length

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-suka-brown/60 text-xs font-bold">Memuat…</p>
      </div>
    )
  }
  if (!outletStaff) return null

  const handleSubmitSuccess = () => {
    setRefreshKey((k) => k + 1)
    setMainTab('riwayat')
    setJustSubmittedMessage('Permintaan berhasil dikirim dan masuk antrean persetujuan kitchen!')
  }

  return (
    <AppLayout>
      <div className="bg-suka-canvas min-h-full">
        {!isCartView && (
          <PageHeader
            title="Permintaan & Mutasi"
            subtitle="Alur distribusi bahan kitchen & outlet"
            actions={
              <>
                <OutletSwitcher />
                <UserAvatarDropdown />
              </>
            }
          >
            <HubTabs hub="permintaan-mutasi" />
          </PageHeader>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-5 py-4 space-y-4">
          {!isCartView && (
            <div className="inline-flex bg-suka-surface p-1 rounded-xl shadow-2xs border border-suka-border/60 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setMainTab('buat')}
                className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  mainTab === 'buat'
                    ? 'bg-suka-orange text-white shadow-2xs'
                    : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
                }`}
              >
                <Plus className="size-3.5" />
                <span>Buat Baru</span>
              </button>
              <button
                type="button"
                onClick={() => setMainTab('riwayat')}
                className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  mainTab === 'riwayat'
                    ? 'bg-suka-orange text-white shadow-2xs'
                    : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
                }`}
              >
                <History className="size-3.5" />
                <span>Riwayat</span>
              </button>
              {canViewApprovalQueue && (
                <button
                  type="button"
                  onClick={() => setMainTab('antrean')}
                  className={`flex-1 sm:flex-none py-1.5 px-3 text-xs font-bold rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    mainTab === 'antrean'
                      ? 'bg-suka-orange text-white shadow-2xs'
                      : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
                  }`}
                >
                  <ClipboardList className="size-3.5" />
                  <span className="truncate">Antrean</span>
                  {pendingCount > 0 && (
                    <span
                      className={`text-[10px] font-extrabold min-w-4 h-4 px-1 inline-flex items-center justify-center rounded-full tabular-nums ${
                        mainTab === 'antrean'
                          ? 'bg-white text-suka-orange'
                          : 'bg-suka-danger text-white'
                      }`}
                    >
                      {pendingCount > 99 ? '99+' : pendingCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}

          {mainTab === 'buat' &&
            (selectedOutletId ? (
              <PermintaanForm
                outletId={selectedOutletId}
                onSubmitSuccess={handleSubmitSuccess}
                onCartViewChange={setIsCartView}
              />
            ) : (
              <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-5 text-center">
                <p className="text-xs text-suka-text-muted">
                  Pilih outlet terlebih dahulu untuk membuat permintaan bahan baku.
                </p>
              </div>
            ))}

          {mainTab === 'riwayat' &&
            (selectedOutletId ? (
              <section className="space-y-3 animate-fade-in max-w-4xl">
                {justSubmittedMessage && (
                  <div className="text-xs font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                      <span>{justSubmittedMessage}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setJustSubmittedMessage(null)}
                      className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                )}
                <PermintaanList key={`${selectedOutletId}-${refreshKey}`} outletId={selectedOutletId} />
              </section>
            ) : (
              <div className="bg-suka-surface border border-suka-border/60 rounded-xl p-5 text-center">
                <p className="text-xs text-suka-text-muted">
                  Pilih outlet terlebih dahulu untuk melihat riwayat permintaan.
                </p>
              </div>
            ))}

          {mainTab === 'antrean' && canViewApprovalQueue && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-suka-orange">
                  Antrean Persetujuan
                </h2>
                {pendingCount > 0 && (
                  <span className="text-xs font-bold text-suka-text-muted">
                    {pendingCount} permintaan menunggu
                  </span>
                )}
              </div>
              <ApprovalList canApprove={canApprove} />
            </section>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
