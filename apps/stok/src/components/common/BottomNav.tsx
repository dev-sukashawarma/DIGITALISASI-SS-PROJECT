'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@suka/auth'
import { useApprovalList } from '@/hooks/usePermintaan'
import { useMutasiBadge } from '@/hooks/useMutasi'
import {
  canViewPermintaanQueue,
  canCatatTerimaVendor,
  canLihatNotaVendor,
} from '@/lib/stok/approver'
import { canLihatKirimanVendor } from '@/lib/stok/kirimanVendor'
import * as navAccess from '@/lib/stok/navAccess'
import { usePendingWasteCount } from '@/hooks/useWaste'
import { useInboundPoBadge } from '@/hooks/useInboundPoBadge'
import { usePendingReturBadge } from '@/hooks/useRetur'
import { AppModal } from '@/components/common/AppModal'
import {
  LayoutDashboard,
  ClipboardList,
  FileSpreadsheet,
  Truck,
  MoreHorizontal,
  Wallet,
  Coins,
  Tag,
  Calculator,
  TrendingUp,
  BookOpen,
  ArrowLeftRight,
  ArrowDownUp,
  Trash2,
  ChevronRight,
  RotateCcw,
  Repeat,
  PackagePlus,
  PackageCheck,
  Receipt,
  Scale,
  FileCheck,
  Store,
  LogOut,
  ExternalLink,
} from 'lucide-react'

interface SecondaryMenuItem {
  href: string
  icon: React.ComponentType<{ className?: string }>
  label: string
  desc: string
  badge?: number
}

interface PrimaryTab {
  href?: string
  icon: React.ComponentType<{ className?: string }>
  label: string
  badge?: number
  isMore?: boolean
}

export function BottomNav() {
  const pathname = usePathname()
  const { outletStaff, signOut } = useAuth()
  const [isMoreOpen, setIsMoreOpen] = useState(false)

  const role = outletStaff?.role
  const isApprover = canViewPermintaanQueue(role)
  const isKitchenOrAdmin = [
    'kitchen',
    'purchasing',
    'admin',
    'admin_finance',
    'owner',
    'developer',
  ].includes(role ?? '')
  const isLeaderOrSPV = ['spv', 'regional_manager', 'leader', 'area_manager'].includes(role ?? '')

  // Izin menu — sumber tunggal identik dengan AppSidebar (100% parity mobile <-> desktop)
  const canReceivePO = navAccess.canReceivePO(role)
  const canViewVendorPrices = navAccess.canViewVendorPrices(role)
  const canApproveWaste = navAccess.canApproveWaste(role)
  const canViewSales = navAccess.canViewSales(role)
  const canViewBudgetOutlet = navAccess.canViewBudgetOutlet(role)
  const canViewInboundOutbound = ['kitchen', 'admin', 'purchasing', 'developer'].includes(role ?? '')
  const canViewHPP = [
    'kitchen',
    'purchasing',
    'admin_finance',
    'admin',
    'owner',
    'spv',
    'regional_manager',
    'developer',
  ].includes(role ?? '')
  const canViewNilaiPersediaan = [
    'admin',
    'owner',
    'kitchen',
    'purchasing',
    'admin_finance',
    'developer',
  ].includes(role ?? '')
  const canViewJurnalMutasi = navAccess.canViewJurnalMutasi(role)
  const canCatatVendor = canCatatTerimaVendor(outletStaff?.outlet_id)
  const canLihatNota = canLihatNotaVendor(role)
  const canLihatKiriman = canLihatKirimanVendor(role)

  // Live badges
  const { permintaan } = useApprovalList(isApprover)
  const pendingCount = permintaan.length
  const pendingWasteCount = usePendingWasteCount(canApproveWaste)
  const inboundPosCount = useInboundPoBadge(canReceivePO)
  const { badgeCount: pendingMutasiCount } = useMutasiBadge(outletStaff?.outlet_id)
  const { badgeCount: pendingReturCount } = usePendingReturBadge(
    role,
    outletStaff?.outlet_id ?? undefined
  )

  // Primary bottom tabs (Max 5 items, mudah dijangkau ibu jari)
  let primaryTabs: PrimaryTab[] = []

  if (isKitchenOrAdmin && canReceivePO) {
    primaryTabs = [
      { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { href: '/stok/permintaan', icon: ClipboardList, label: 'Permintaan', badge: pendingCount },
      { href: '/stok/opname', icon: FileSpreadsheet, label: 'Opname' },
      { href: '/stok/penerimaan-po', icon: Truck, label: 'Terima PO', badge: inboundPosCount },
      {
        icon: MoreHorizontal,
        label: 'Lainnya',
        isMore: true,
        badge: pendingWasteCount + pendingMutasiCount + pendingReturCount,
      },
    ]
  } else if (isLeaderOrSPV || isKitchenOrAdmin) {
    primaryTabs = [
      { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { href: '/stok/permintaan', icon: ClipboardList, label: 'Permintaan', badge: pendingCount },
      { href: '/stok/opname', icon: FileSpreadsheet, label: 'Opname' },
      {
        href: canApproveWaste ? '/stok/waste/approval' : '/stok/waste/history',
        icon: Trash2,
        label: 'Waste',
        badge: canApproveWaste && pendingWasteCount > 0 ? pendingWasteCount : undefined,
      },
      {
        icon: MoreHorizontal,
        label: 'Lainnya',
        isMore: true,
        badge: pendingMutasiCount + pendingReturCount,
      },
    ]
  } else {
    primaryTabs = [
      { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { href: '/stok/permintaan', icon: ClipboardList, label: 'Permintaan' },
      { href: '/stok/opname', icon: FileSpreadsheet, label: 'Opname' },
      { href: '/stok/waste/history', icon: Trash2, label: 'Waste' },
      {
        icon: MoreHorizontal,
        label: 'Lainnya',
        isMore: true,
        badge: pendingMutasiCount + pendingReturCount,
      },
    ]
  }

  const primaryHrefs = new Set(primaryTabs.map((t) => t.href).filter(Boolean))

  // Secondary drawer items — seluruh rute di AppSidebar yang belum tampil di 4 tab utama
  const moreItems: SecondaryMenuItem[] = [
    ...(canCatatVendor
      ? [
          {
            href: '/stok/terima-vendor',
            icon: PackagePlus,
            label: 'Terima dari Vendor',
            desc: 'Catat penerimaan barang drop-ship langsung dari vendor',
          },
        ]
      : []),
    ...(canLihatNota
      ? [
          {
            href: '/stok/nota-vendor',
            icon: Receipt,
            label: 'Cocokkan Nota Vendor',
            desc: 'Verifikasi nota & catatan terima vendor outlet',
          },
        ]
      : []),
    ...(canLihatKiriman
      ? [
          {
            href: '/stok/kiriman-vendor',
            icon: PackageCheck,
            label: 'Kiriman per Vendor',
            desc: 'Rekap kiriman bahan baku per supplier',
          },
        ]
      : []),
    {
      href: '/stok/refund',
      icon: RotateCcw,
      label: 'Retur & Refund Bahan',
      desc: 'Pengajuan, persetujuan, dan verifikasi retur bahan',
      badge: pendingReturCount,
    },
    ...(canReceivePO && !primaryHrefs.has('/stok/penerimaan-po')
      ? [
          {
            href: '/stok/penerimaan-po',
            icon: Truck,
            label: 'Penerimaan PO',
            desc: 'Konfirmasi barang masuk PO gudang pusat',
            badge: inboundPosCount,
          },
        ]
      : []),
    ...(canViewBudgetOutlet || canViewSales
      ? [
          {
            href: '/stok/budget-outlet',
            icon: Wallet,
            label: 'Plafon & Belanja Outlet',
            desc: 'Monitoring limit & riwayat belanja outlet',
          },
        ]
      : []),
    ...(canViewVendorPrices
      ? [
          {
            href: '/stok/harga-bahan',
            icon: Tag,
            label: 'Master Harga Bahan',
            desc: 'Pantau fluktuasi harga beli & supplier bahan baku',
          },
        ]
      : []),
    ...(canViewNilaiPersediaan
      ? [
          {
            href: '/stok/nilai-persediaan',
            icon: Coins,
            label: 'Nilai Persediaan',
            desc: 'Valuasi stok bahan baku lintas gudang & outlet',
          },
        ]
      : []),
    ...(canViewHPP
      ? [
          {
            href: '/stok/hpp-menu',
            icon: Calculator,
            label: 'HPP Setiap Menu',
            desc: 'Simulasi HPP, margin & harga jual menu',
          },
        ]
      : []),
    ...(canViewSales
      ? [
          {
            href: '/stok/laporan-penjualan',
            icon: TrendingUp,
            label: 'Laporan Penjualan',
            desc: 'Analisis omzet & utilisasi menu POS',
          },
        ]
      : []),
    ...(canViewInboundOutbound
      ? [
          {
            href: '/stok/inbound-outbound',
            icon: ArrowDownUp,
            label: 'Inbound / Outbound',
            desc: 'Barang masuk vendor & keluar ke outlet',
          },
        ]
      : []),
    ...(canViewJurnalMutasi
      ? [
          {
            href: '/stok/siklus-bahan',
            icon: Repeat,
            label: 'Siklus & Audit Bahan',
            desc: 'Audit siklus keluar-masuk & selisih bahan',
          },
          {
            href: '/stok/jurnal-mutasi',
            icon: Scale,
            label: 'Jurnal & Rekonsiliasi',
            desc: 'Rekonsiliasi opname, mutasi, dan pemakaian POS',
          },
        ]
      : []),
    {
      href: '/stok/ledger',
      icon: BookOpen,
      label: 'Ledger Stok',
      desc: 'Kartu stok masuk, keluar & saldo berjalan',
    },
    {
      href: '/stok/mutasi',
      icon: ArrowLeftRight,
      label: 'Mutasi Stok',
      desc: 'Kirim & terima transfer stok antar outlet',
      badge: pendingMutasiCount,
    },
    ...(!primaryHrefs.has('/stok/waste/approval') && !primaryHrefs.has('/stok/waste/history')
      ? [
          {
            href: canApproveWaste ? '/stok/waste/approval' : '/stok/waste/history',
            icon: Trash2,
            label: canApproveWaste ? 'Persetujuan & Riwayat Waste' : 'Riwayat Waste',
            desc: 'Laporan dan audit bahan rusak/terbuang',
            badge: canApproveWaste ? pendingWasteCount : 0,
          },
        ]
      : []),
    ...(role?.toLowerCase() === 'developer'
      ? [
          {
            href: '/stok/eom-closing',
            icon: FileCheck,
            label: 'EOM Stock Opname HUB',
            desc: 'Penutupan opname akhir bulan (Developer)',
          },
        ]
      : []),
  ]

  const isMoreActive = moreItems.some((item) => pathname.startsWith(item.href))

  const isTabActive = (tab: PrimaryTab) => {
    if (tab.isMore) return isMoreActive
    if (!tab.href) return false
    if (tab.href.startsWith('/stok/waste')) {
      return pathname.startsWith('/stok/waste')
    }
    return tab.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(tab.href)
  }

  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://app.sukashawarma.com'
  let resolvedPortalUrl = portalUrl
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    resolvedPortalUrl = 'http://localhost:3010'
  }

  const handleLogout = async () => {
    setIsMoreOpen(false)
    await signOut()
    window.location.href = resolvedPortalUrl
  }

  return (
    <>
      {/* Main Fixed Bottom Nav (< lg) */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="fixed bottom-0 left-0 right-0 z-40 bg-suka-canvas/95 backdrop-blur-md border-t border-suka-border/60 shadow-[0_-4px_20px_rgba(64,10,7,0.06)] pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 items-center min-h-16 px-1">
          {primaryTabs.map((tab, idx) => {
            const active = isTabActive(tab)
            const Icon = tab.icon
            const badge = tab.badge ?? 0

            const commonClasses = `flex flex-col items-center justify-center min-h-14 w-full relative transition-colors active:scale-95 cursor-pointer rounded-xl ${
              active ? 'text-suka-orange' : 'text-suka-text-muted hover:text-suka-brown'
            }`

            const innerContent = (
              <>
                <div className="relative flex items-center justify-center">
                  <div
                    className={`p-1.5 rounded-xl transition-colors ${
                      active ? 'bg-suka-orange/15 text-suka-orange' : ''
                    }`}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </div>
                  {badge > 0 && (
                    <span className="absolute -top-1 -right-1.5 bg-suka-danger text-white text-[10px] min-w-4 h-4 px-1 flex items-center justify-center rounded-full font-extrabold border-2 border-suka-canvas leading-none">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11px] tracking-tight leading-tight mt-0.5 truncate max-w-full px-0.5 ${
                    active ? 'text-suka-orange font-extrabold' : 'text-suka-text-muted font-semibold'
                  }`}
                >
                  {tab.label}
                </span>
              </>
            )

            if (tab.isMore) {
              return (
                <button
                  key={`tab-more-${idx}`}
                  type="button"
                  onClick={() => setIsMoreOpen(true)}
                  aria-expanded={isMoreOpen}
                  aria-haspopup="dialog"
                  className={commonClasses}
                >
                  {innerContent}
                </button>
              )
            }

            return (
              <Link
                key={tab.href}
                href={tab.href!}
                aria-current={active ? 'page' : undefined}
                className={commonClasses}
              >
                {innerContent}
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Menu Lainnya Accessible Bottom Sheet */}
      <AppModal
        open={isMoreOpen}
        onClose={() => setIsMoreOpen(false)}
        variant="sheet"
        size="md"
        title="Menu & Fitur Lainnya"
        subtitle="Akses lengkap seluruh modul dan laporan stok"
        footer={
          <div className="w-full grid grid-cols-2 gap-2.5">
            <a
              href={resolvedPortalUrl}
              className="min-h-11 px-3 py-2 rounded-xl border border-suka-border bg-suka-surface hover:bg-suka-surface-muted text-suka-brown text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Store className="size-4 text-suka-orange shrink-0" aria-hidden="true" />
              <span>Portal Aplikasi</span>
              <ExternalLink className="size-3.5 opacity-60 shrink-0" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-11 px-3 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-suka-danger text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-2">
          {moreItems.map((item) => {
            const ItemIcon = item.icon
            const active = pathname.startsWith(item.href)
            const badge = item.badge ?? 0

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMoreOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`p-3 rounded-xl border transition-colors flex items-center justify-between gap-3 group min-h-14 ${
                  active
                    ? 'bg-suka-surface-tint border-suka-orange ring-1 ring-suka-orange/30'
                    : 'bg-suka-surface hover:bg-suka-surface-warm border-suka-border-subtle'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`size-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-suka-orange text-white'
                        : 'bg-suka-surface-muted text-suka-brown group-hover:bg-suka-orange group-hover:text-white'
                    }`}
                  >
                    <ItemIcon className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p
                        className={`text-sm font-bold tracking-tight truncate ${
                          active ? 'text-suka-brown' : 'text-suka-text group-hover:text-suka-brown'
                        }`}
                      >
                        {item.label}
                      </p>
                      {badge > 0 && (
                        <span className="bg-suka-danger text-white text-xs font-bold px-2 py-0.5 rounded-full leading-none">
                          {badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-suka-text-muted truncate mt-0.5">{item.desc}</p>
                  </div>
                </div>
                <ChevronRight
                  className={`size-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                    active ? 'text-suka-orange' : 'text-suka-text-muted/50'
                  }`}
                  aria-hidden="true"
                />
              </Link>
            )
          })}
        </div>
      </AppModal>
    </>
  )
}
