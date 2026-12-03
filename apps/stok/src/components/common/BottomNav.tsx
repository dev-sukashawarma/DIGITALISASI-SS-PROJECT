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
  TrendingUp,
  BookOpen,
  Trash2,
  ChevronRight,
  RotateCcw,
  FileCheck,
  Store,
  LogOut,
  ExternalLink,
} from 'lucide-react'

interface SecondaryMenuItem {
  href: string
  matchPrefixes: string[]
  icon: React.ComponentType<{ className?: string }>
  label: string
  desc: string
  badge?: number
}

interface PrimaryTab {
  href?: string
  matchPrefixes?: string[]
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

  // Izin menu — sumber tunggal identik dengan AppSidebar
  const canReceivePO = navAccess.canReceivePO(role)
  const canViewVendorPrices = navAccess.canViewVendorPrices(role)
  const canApproveWaste = navAccess.canApproveWaste(role)
  const canViewSales = navAccess.canViewSales(role)
  const canViewBudgetOutlet = navAccess.canViewBudgetOutlet(role)
  const canViewInboundOutbound = navAccess.canViewInboundOutbound(role)
  const canViewHPP = navAccess.canViewHPP(role)
  const canViewNilaiPersediaan = navAccess.canViewNilaiPersediaan(role)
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

  const permintaanMutasiBadge = (isApprover ? pendingCount : 0) + pendingMutasiCount

  const vendorLandingHref = canReceivePO
    ? '/stok/penerimaan-po'
    : canCatatVendor
    ? '/stok/terima-vendor'
    : canLihatNota
    ? '/stok/nota-vendor'
    : canLihatKiriman
    ? '/stok/kiriman-vendor'
    : null

  const hargaValuasiLandingHref = canViewVendorPrices
    ? '/stok/harga-bahan'
    : canViewNilaiPersediaan
    ? '/stok/nilai-persediaan'
    : canViewHPP
    ? '/stok/hpp-menu'
    : null

  const hasMultiAudit = canViewInboundOutbound || canViewJurnalMutasi

  // Primary bottom tabs (Max 5 items, mudah dijangkau ibu jari)
  let primaryTabs: PrimaryTab[] = []

  if (isKitchenOrAdmin && vendorLandingHref) {
    primaryTabs = [
      {
        href: '/dashboard',
        matchPrefixes: ['/dashboard', '/stok/settings/threshold'],
        icon: LayoutDashboard,
        label: 'Stok',
      },
      {
        href: '/stok/permintaan',
        matchPrefixes: ['/stok/permintaan', '/stok/mutasi'],
        icon: ClipboardList,
        label: 'Permintaan',
        badge: permintaanMutasiBadge,
      },
      {
        href: '/stok/opname',
        matchPrefixes: ['/stok/opname', '/stok/opname-approval'],
        icon: FileSpreadsheet,
        label: 'Opname',
      },
      {
        href: vendorLandingHref,
        matchPrefixes: [
          '/stok/penerimaan-po',
          '/stok/terima-vendor',
          '/stok/nota-vendor',
          '/stok/kiriman-vendor',
        ],
        icon: Truck,
        label: 'Vendor',
        badge: canReceivePO ? inboundPosCount : 0,
      },
      {
        icon: MoreHorizontal,
        label: 'Lainnya',
        isMore: true,
        badge: (canApproveWaste ? pendingWasteCount : 0) + pendingReturCount,
      },
    ]
  } else if (isLeaderOrSPV || isKitchenOrAdmin) {
    primaryTabs = [
      {
        href: '/dashboard',
        matchPrefixes: ['/dashboard', '/stok/settings/threshold'],
        icon: LayoutDashboard,
        label: 'Stok',
      },
      {
        href: '/stok/permintaan',
        matchPrefixes: ['/stok/permintaan', '/stok/mutasi'],
        icon: ClipboardList,
        label: 'Permintaan',
        badge: permintaanMutasiBadge,
      },
      {
        href: '/stok/opname',
        matchPrefixes: ['/stok/opname', '/stok/opname-approval'],
        icon: FileSpreadsheet,
        label: 'Opname',
      },
      {
        href: canApproveWaste ? '/stok/waste/approval' : '/stok/waste/history',
        matchPrefixes: ['/stok/waste'],
        icon: Trash2,
        label: 'Waste',
        badge: canApproveWaste && pendingWasteCount > 0 ? pendingWasteCount : undefined,
      },
      {
        icon: MoreHorizontal,
        label: 'Lainnya',
        isMore: true,
        badge: pendingReturCount,
      },
    ]
  } else {
    primaryTabs = [
      {
        href: '/dashboard',
        matchPrefixes: ['/dashboard', '/stok/settings/threshold'],
        icon: LayoutDashboard,
        label: 'Stok',
      },
      {
        href: '/stok/permintaan',
        matchPrefixes: ['/stok/permintaan', '/stok/mutasi'],
        icon: ClipboardList,
        label: 'Permintaan',
        badge: pendingMutasiCount,
      },
      {
        href: '/stok/opname',
        matchPrefixes: ['/stok/opname', '/stok/opname-approval'],
        icon: FileSpreadsheet,
        label: 'Opname',
      },
      {
        href: '/stok/waste/history',
        matchPrefixes: ['/stok/waste'],
        icon: Trash2,
        label: 'Waste',
      },
      {
        icon: MoreHorizontal,
        label: 'Lainnya',
        isMore: true,
        badge: pendingReturCount,
      },
    ]
  }

  const primaryPrefixes = new Set(primaryTabs.flatMap((t) => t.matchPrefixes ?? []))

  // Secondary drawer items — ringkas sesuai 10 hub utama (5–6 kartu saja)
  const moreItems: SecondaryMenuItem[] = [
    ...(vendorLandingHref && !primaryPrefixes.has('/stok/penerimaan-po')
      ? [
          {
            href: vendorLandingHref,
            matchPrefixes: [
              '/stok/penerimaan-po',
              '/stok/terima-vendor',
              '/stok/nota-vendor',
              '/stok/kiriman-vendor',
            ],
            icon: Truck,
            label: 'Vendor & Penerimaan',
            desc: 'PO masuk, terima drop-ship, nota & kiriman vendor',
            badge: canReceivePO ? inboundPosCount : 0,
          },
        ]
      : []),
    ...(!primaryPrefixes.has('/stok/waste')
      ? [
          {
            href: canApproveWaste ? '/stok/waste/approval' : '/stok/waste/history',
            matchPrefixes: ['/stok/waste'],
            icon: Trash2,
            label: 'Waste',
            desc: 'Persetujuan & riwayat bahan rusak/terbuang',
            badge: canApproveWaste ? pendingWasteCount : 0,
          },
        ]
      : []),
    {
      href: '/stok/refund',
      matchPrefixes: ['/stok/refund'],
      icon: RotateCcw,
      label: 'Retur & Refund',
      desc: 'Pengajuan, persetujuan, dan verifikasi retur bahan',
      badge: pendingReturCount,
    },
    {
      href: '/stok/ledger',
      matchPrefixes: [
        '/stok/ledger',
        '/stok/inbound-outbound',
        '/stok/siklus-bahan',
        '/stok/jurnal-mutasi',
      ],
      icon: BookOpen,
      label: hasMultiAudit ? 'Audit & Pergerakan' : 'Ledger Stok',
      desc: hasMultiAudit
        ? 'Ledger, inbound/outbound, siklus & jurnal rekonsiliasi'
        : 'Kartu stok masuk, keluar & saldo berjalan',
    },
    ...(hargaValuasiLandingHref
      ? [
          {
            href: hargaValuasiLandingHref,
            matchPrefixes: ['/stok/harga-bahan', '/stok/nilai-persediaan', '/stok/hpp-menu'],
            icon: Coins,
            label: 'Harga & Valuasi',
            desc: 'Master harga beli, nilai persediaan & HPP menu',
          },
        ]
      : []),
    ...(canViewBudgetOutlet
      ? [
          {
            href: '/stok/budget-outlet',
            matchPrefixes: ['/stok/budget-outlet'],
            icon: Wallet,
            label: 'Plafon & Belanja',
            desc: 'Monitoring limit & riwayat belanja outlet',
          },
        ]
      : []),
    ...(canViewSales
      ? [
          {
            href: '/stok/laporan-penjualan',
            matchPrefixes: ['/stok/laporan-penjualan'],
            icon: TrendingUp,
            label: 'Laporan Penjualan',
            desc: 'Analisis omzet & utilisasi menu POS',
          },
        ]
      : []),
    ...(role?.toLowerCase() === 'developer'
      ? [
          {
            href: '/stok/eom-closing',
            matchPrefixes: ['/stok/eom-closing'],
            icon: FileCheck,
            label: 'EOM Stock Opname',
            desc: 'Penutupan opname akhir bulan (Developer)',
          },
        ]
      : []),
  ]

  const matchesPrefix = (prefixes?: string[]) =>
    Boolean(
      prefixes?.some((p) =>
        p === '/dashboard' ? pathname === '/dashboard' : pathname === p || pathname.startsWith(`${p}/`)
      )
    )

  const isMoreActive = moreItems.some((item) => matchesPrefix(item.matchPrefixes))

  const isTabActive = (tab: PrimaryTab) => {
    if (tab.isMore) return isMoreActive
    return matchesPrefix(tab.matchPrefixes)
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
        <div className="max-w-lg mx-auto grid grid-cols-5 items-center min-h-14 px-1">
          {primaryTabs.map((tab, idx) => {
            const active = isTabActive(tab)
            const Icon = tab.icon
            const badge = tab.badge ?? 0

            const commonClasses = `flex flex-col items-center justify-center min-h-13 w-full relative transition-colors active:scale-95 cursor-pointer rounded-xl ${
              active ? 'text-suka-orange' : 'text-suka-text-muted hover:text-suka-brown'
            }`

            const innerContent = (
              <>
                <div className="relative flex items-center justify-center">
                  <div
                    className={`p-1 rounded-lg transition-colors ${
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
                  className={`text-[10px] tracking-tight leading-tight mt-0.5 truncate max-w-full px-0.5 ${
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

      {/* Menu Lainnya Compact Bottom Sheet */}
      <AppModal
        open={isMoreOpen}
        onClose={() => setIsMoreOpen(false)}
        variant="sheet"
        size="md"
        title="Menu & Fitur Lainnya"
        subtitle="Akses modul stok & analisis"
        footer={
          <div className="w-full grid grid-cols-2 gap-2">
            <a
              href={resolvedPortalUrl}
              className="min-h-10 px-3 py-2 rounded-xl border border-suka-border bg-suka-surface hover:bg-suka-surface-muted text-suka-brown text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Store className="size-4 text-suka-orange shrink-0" aria-hidden="true" />
              <span>Portal</span>
              <ExternalLink className="size-3.5 opacity-60 shrink-0" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-10 px-3 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-suka-danger text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="size-4 shrink-0" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-1.5">
          {moreItems.map((item) => {
            const ItemIcon = item.icon
            const active = matchesPrefix(item.matchPrefixes)
            const badge = item.badge ?? 0

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setIsMoreOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`p-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2.5 group ${
                  active
                    ? 'bg-suka-surface-tint border-suka-orange ring-1 ring-suka-orange/30'
                    : 'bg-suka-surface hover:bg-suka-surface-warm border-suka-border-subtle'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`size-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-suka-orange text-white'
                        : 'bg-suka-surface-muted text-suka-brown group-hover:bg-suka-orange group-hover:text-white'
                    }`}
                  >
                    <ItemIcon className="size-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p
                        className={`text-xs font-bold tracking-tight truncate ${
                          active ? 'text-suka-brown' : 'text-suka-text group-hover:text-suka-brown'
                        }`}
                      >
                        {item.label}
                      </p>
                      {badge > 0 && (
                        <span className="bg-suka-danger text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                          {badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-suka-text-muted truncate">{item.desc}</p>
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
