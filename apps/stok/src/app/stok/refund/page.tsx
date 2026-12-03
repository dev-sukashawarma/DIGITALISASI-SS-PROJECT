'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useAuth } from '@suka/auth'
import {
  Plus,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Building2,
  Loader2,
  PackageX,
} from 'lucide-react'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { useDaftarRetur } from '@/hooks/useRetur'
import { CardReturItem } from '@/components/refund/CardReturItem'

type TabType = 'aktif' | 'riwayat' | 'manager' | 'kitchen'

export default function ReturRefundPage() {
  const { outletStaff } = useAuth()
  const role = outletStaff?.role
  const outletId = outletStaff?.outlet_id ?? null

  const isManager = ['area_manager', 'regional_manager', 'spv', 'admin', 'owner', 'developer'].includes(
    role ?? ''
  )
  const isKitchen = ['kitchen', 'admin', 'owner', 'purchasing', 'developer'].includes(role ?? '')

  // Default tab based on role
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (isManager) return 'manager'
    if (isKitchen) return 'kitchen'
    return 'aktif'
  })

  // Sync tab from URL query params (e.g. ?tab=manager or ?tab=approval)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const tabParam = params.get('tab')
      if (tabParam === 'manager' || tabParam === 'approval') {
        setActiveTab('manager')
      } else if (tabParam === 'kitchen') {
        setActiveTab('kitchen')
      } else if (tabParam === 'aktif') {
        setActiveTab('aktif')
      } else if (tabParam === 'riwayat') {
        setActiveTab('riwayat')
      }
    }
  }, [])

  // Fetch all accessible returns
  const { returs, loading } = useDaftarRetur({
    outletId: isManager || isKitchen ? null : outletId,
  })

  // Filter items per tab
  const listAktif = returs.filter((r) => r.status !== 'selesai' && r.status !== 'ditolak')
  const listRiwayat = returs.filter((r) => r.status === 'selesai' || r.status === 'ditolak')
  const listManager = returs.filter((r) => r.status === 'diajukan')
  const listKitchen = returs.filter(
    (r) => r.status === 'dalam_pengiriman' || r.status === 'diterima_kitchen'
  )

  const displayedList =
    activeTab === 'aktif'
      ? listAktif
      : activeTab === 'riwayat'
      ? listRiwayat
      : activeTab === 'manager'
      ? listManager
      : listKitchen

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Retur & Refund Bahan"
          subtitle="Kompensasi ganti fisik 100% · Sapi, Ayam & Kulit"
          actions={
            <>
              <Link
                href="/stok/refund/new"
                className="h-9 px-3 rounded-lg text-xs font-bold text-white bg-suka-orange hover:bg-orange-600 shadow-2xs inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Ajukan Retur</span>
              </Link>
              <UserAvatarDropdown />
            </>
          }
        />

        <div className="max-w-4xl mx-auto px-4 sm:px-5 py-4 space-y-4">
          {/* Tab Navigation */}
          <div className="inline-flex items-center gap-1 p-1 bg-suka-surface rounded-xl border border-suka-border/60 shadow-2xs overflow-x-auto max-w-full text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveTab('aktif')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeTab === 'aktif'
                  ? 'bg-suka-brown text-white shadow-2xs'
                  : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <Clock className="size-3.5" />
              <span>Klaim Berjalan</span>
              {listAktif.length > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    activeTab === 'aktif' ? 'bg-white/20 text-white' : 'bg-suka-brown/10 text-suka-brown'
                  }`}
                >
                  {listAktif.length}
                </span>
              )}
            </button>

            {isManager && (
              <button
                type="button"
                onClick={() => setActiveTab('manager')}
                className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'manager'
                    ? 'bg-suka-brown text-white shadow-2xs'
                    : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
                }`}
              >
                <ShieldCheck className="size-3.5" />
                <span>Persetujuan AM/RM</span>
                {listManager.length > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                      activeTab === 'manager'
                        ? 'bg-red-500 text-white'
                        : 'bg-red-100 text-red-700 font-extrabold'
                    }`}
                  >
                    {listManager.length}
                  </span>
                )}
              </button>
            )}

            {isKitchen && (
              <button
                type="button"
                onClick={() => setActiveTab('kitchen')}
                className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === 'kitchen'
                    ? 'bg-suka-brown text-white shadow-2xs'
                    : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
                }`}
              >
                <Building2 className="size-3.5" />
                <span>Antrean Kitchen</span>
                {listKitchen.length > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                      activeTab === 'kitchen'
                        ? 'bg-purple-500 text-white'
                        : 'bg-purple-100 text-purple-700 font-extrabold'
                    }`}
                  >
                    {listKitchen.length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('riwayat')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                activeTab === 'riwayat'
                  ? 'bg-suka-brown text-white shadow-2xs'
                  : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <CheckCircle2 className="size-3.5" />
              <span>Riwayat Selesai</span>
              {listRiwayat.length > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                    activeTab === 'riwayat' ? 'bg-white/20 text-white' : 'bg-suka-brown/10 text-suka-brown'
                  }`}
                >
                  {listRiwayat.length}
                </span>
              )}
            </button>
          </div>

          {/* List of Cards */}
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-amber-800 mx-auto" />
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Memuat data retur...
              </p>
            </div>
          ) : displayedList.length === 0 ? (
            <div className="bg-white rounded-2xl border border-suka-border/40 p-12 text-center space-y-3 shadow-2xs">
              <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-800 flex items-center justify-center mx-auto">
                <PackageX className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-sm text-suka-text">Belum Ada Data Retur</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto font-medium">
                {activeTab === 'manager'
                  ? 'Tidak ada pengajuan retur yang menunggu persetujuan Area Manager saat ini.'
                  : activeTab === 'kitchen'
                  ? 'Tidak ada kiriman retur yang sedang menuju Central Kitchen.'
                  : activeTab === 'riwayat'
                  ? 'Belum ada arsip retur yang selesai atau ditolak.'
                  : 'Saat ini tidak ada tiket pengembalian bahan yang sedang berjalan.'}
              </p>
              {activeTab === 'aktif' && (
                <Link
                  href="/stok/refund/new"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-800 hover:bg-amber-900 transition-colors shadow-2xs mt-2"
                >
                  <Plus className="w-4 h-4" /> Buat Pengajuan Retur
                </Link>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {displayedList.map((item) => (
                <CardReturItem
                  key={item.id}
                  retur={item}
                  userRole={role}
                  userOutletId={outletId}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
