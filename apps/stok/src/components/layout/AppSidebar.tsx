'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { useOutletBudgetStatus } from '@/hooks/useOutletBudget'
import { useApprovalList } from '@/hooks/usePermintaan'
import { useMutasiBadge } from '@/hooks/useMutasi'
import { canViewPermintaanQueue, canCatatTerimaVendor, canLihatNotaVendor } from '@/lib/stok/approver'
import { canLihatKirimanVendor } from '@/lib/stok/kirimanVendor'
import * as navAccess from '@/lib/stok/navAccess'
import { usePendingWasteCount } from '@/hooks/useWaste'
import { useInboundPoBadge } from '@/hooks/useInboundPoBadge'
import { usePendingReturBadge } from '@/hooks/useRetur'
import {
  LayoutDashboard,
  Truck,
  ClipboardList,
  FileSpreadsheet,
  FileCheck,
  Trash2,
  TrendingUp,
  BookOpen,
  LogOut,
  ExternalLink,
  ChefHat,
  Store,
  Wallet,
  Coins,
  RotateCcw,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react'

function formatRp(n: number) {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`
}

function getPeriodLabel(periodType: string | null, customDays?: number | null): string {
  if (!periodType) return ''
  if (periodType === 'custom' && customDays) return `${customDays} Hari`
  const labels: Record<string, string> = { harian: 'Harian', mingguan: 'Mingguan', bulanan: 'Bulanan' }
  return labels[periodType] ?? periodType
}

function getRoleLabel(role?: string): string {
  switch (role) {
    case 'kitchen':
      return 'Central Kitchen'
    case 'purchasing':
      return 'Purchasing'
    case 'spv':
      return 'Supervisor'
    case 'admin':
      return 'Admin Pusat'
    case 'owner':
      return 'Owner'
    case 'regional_manager':
      return 'Regional Manager'
    case 'admin_finance':
      return 'Finance'
    case 'area_manager':
    case 'leader':
      return 'Area Leader'
    case 'developer':
      return 'Developer'
    default:
      return 'Outlet Staff'
  }
}

interface NavItem {
  label: string
  href: string
  matchPrefixes: string[]
  icon: React.ComponentType<{ className?: string }>
  badge?: string
  badgeColor?: string
}

interface NavGroup {
  id: string
  title: string
  items: NavItem[]
}

interface AppSidebarProps {
  onCloseMobile?: () => void
}

export function AppSidebar({ onCloseMobile }: AppSidebarProps) {
  const pathname = usePathname()
  const { outletStaff, signOut } = useAuth()
  const { selectedOutletId } = useOutletScope()
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({})

  const targetOutletId = selectedOutletId || outletStaff?.outlet_id || undefined
  const { status: budget } = useOutletBudgetStatus(targetOutletId)

  const pct =
    budget?.hasConfig && budget.nominal > 0
      ? Math.min(100, (budget.terpakai / budget.nominal) * 100)
      : 0
  const isOver = Boolean(budget?.hasConfig && budget.terpakai > budget.nominal)
  const isNear = !isOver && pct >= 80

  const role = outletStaff?.role

  // Role permissions (sumber tunggal dari navAccess & approver)
  const isApprover = canViewPermintaanQueue(role)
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
  const pendingApprovalsCount = permintaan.length
  const pendingWasteCount = usePendingWasteCount(canApproveWaste)
  const inboundPosCount = useInboundPoBadge(canReceivePO)
  const { badgeCount: pendingMutasiCount } = useMutasiBadge(targetOutletId)
  const { badgeCount: pendingReturCount } = usePendingReturBadge(
    role,
    outletStaff?.outlet_id ?? undefined
  )

  const permintaanMutasiBadge = (isApprover ? pendingApprovalsCount : 0) + pendingMutasiCount

  // Smart landing URL untuk hub multi-role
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

  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://app.sukashawarma.com'
  let resolvedPortalUrl = portalUrl
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    resolvedPortalUrl = 'http://localhost:3010'
  }

  const handleLogout = async () => {
    await signOut()
    window.location.href = resolvedPortalUrl
  }

  const isItemActive = (item: NavItem) =>
    item.matchPrefixes.some((prefix) =>
      prefix === '/dashboard'
        ? pathname === '/dashboard'
        : pathname === prefix || pathname.startsWith(`${prefix}/`)
    )

  const navGroups: NavGroup[] = [
    {
      id: 'utama',
      title: 'Utama',
      items: [
        {
          label: 'Monitoring Stok',
          href: '/dashboard',
          matchPrefixes: ['/dashboard', '/stok/settings/threshold'],
          icon: LayoutDashboard,
        },
      ],
    },
    {
      id: 'operasional',
      title: 'Operasional',
      items: [
        {
          label: 'Permintaan & Mutasi',
          href: '/stok/permintaan',
          matchPrefixes: ['/stok/permintaan', '/stok/mutasi'],
          icon: ClipboardList,
          badge: permintaanMutasiBadge > 0 ? `${permintaanMutasiBadge}` : undefined,
          badgeColor: 'bg-suka-danger text-white',
        },
        ...(vendorLandingHref
          ? [
              {
                label: 'Vendor & Penerimaan',
                href: vendorLandingHref,
                matchPrefixes: [
                  '/stok/penerimaan-po',
                  '/stok/terima-vendor',
                  '/stok/nota-vendor',
                  '/stok/kiriman-vendor',
                ],
                icon: Truck,
                badge: canReceivePO && inboundPosCount > 0 ? `${inboundPosCount}` : undefined,
                badgeColor: 'bg-amber-600 text-white',
              },
            ]
          : []),
        {
          label: 'Stok Opname',
          href: '/stok/opname',
          matchPrefixes: ['/stok/opname', '/stok/opname-approval'],
          icon: FileSpreadsheet,
        },
        {
          label: 'Waste',
          href: canApproveWaste ? '/stok/waste/approval' : '/stok/waste/history',
          matchPrefixes: ['/stok/waste'],
          icon: Trash2,
          badge: canApproveWaste && pendingWasteCount > 0 ? `${pendingWasteCount}` : undefined,
          badgeColor: 'bg-suka-orange text-white',
        },
        {
          label: 'Retur & Refund',
          href: '/stok/refund',
          matchPrefixes: ['/stok/refund'],
          icon: RotateCcw,
          badge: pendingReturCount > 0 ? `${pendingReturCount}` : undefined,
          badgeColor: 'bg-amber-600 text-white',
        },
      ],
    },
    {
      id: 'laporan',
      title: 'Analisis & Laporan',
      items: [
        {
          label: hasMultiAudit ? 'Audit & Pergerakan' : 'Ledger Stok',
          href: '/stok/ledger',
          matchPrefixes: [
            '/stok/ledger',
            '/stok/inbound-outbound',
            '/stok/siklus-bahan',
            '/stok/jurnal-mutasi',
          ],
          icon: BookOpen,
        },
        ...(hargaValuasiLandingHref
          ? [
              {
                label: 'Harga & Valuasi',
                href: hargaValuasiLandingHref,
                matchPrefixes: ['/stok/harga-bahan', '/stok/nilai-persediaan', '/stok/hpp-menu'],
                icon: Coins,
              },
            ]
          : []),
        ...(canViewBudgetOutlet
          ? [
              {
                label: 'Plafon & Belanja',
                href: '/stok/budget-outlet',
                matchPrefixes: ['/stok/budget-outlet'],
                icon: Wallet,
              },
            ]
          : []),
        ...(canViewSales
          ? [
              {
                label: 'Laporan Penjualan',
                href: '/stok/laporan-penjualan',
                matchPrefixes: ['/stok/laporan-penjualan'],
                icon: TrendingUp,
              },
            ]
          : []),
        ...(outletStaff?.role?.toLowerCase() === 'developer'
          ? [
              {
                label: 'EOM Stock Opname',
                href: '/stok/eom-closing',
                matchPrefixes: ['/stok/eom-closing'],
                icon: FileCheck,
              },
            ]
          : []),
      ],
    },
  ]

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <aside
      aria-label="Navigasi Utama"
      className="w-60 h-full flex flex-col justify-between bg-suka-surface border-r border-suka-border/50 select-none"
    >
      {/* Top Branding, Budget & Navigation */}
      <div className="flex flex-col flex-1 min-h-0">
        {/* Compact Brand Header */}
        <div className="px-3.5 py-2.5 border-b border-suka-border-subtle flex items-center justify-between shrink-0">
          <Link
            href="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-2 group rounded-xl py-0.5"
          >
            <div className="size-8 rounded-lg bg-suka-orange flex items-center justify-center text-white shadow-xs group-hover:bg-suka-orange-dark transition-colors shrink-0">
              <ChefHat className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-xs text-suka-brown tracking-tight leading-tight">
                SUKA SHAWARMA
              </div>
              <div className="text-[11px] font-semibold text-suka-orange leading-tight">
                Stok &amp; Kitchen Hub
              </div>
            </div>
          </Link>
        </div>

        {/* Plafon Budget Saldo Card (compact) */}
        {budget?.hasConfig && (
          <div
            className={`px-2.5 py-2 mx-2.5 mt-2.5 rounded-xl border transition-colors shrink-0 ${
              isOver
                ? 'bg-red-50 border-red-200 text-red-950'
                : isNear
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Wallet
                  className={`size-3.5 shrink-0 ${
                    isOver ? 'text-suka-danger' : isNear ? 'text-amber-700' : 'text-suka-success'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-bold truncate">
                  Plafon {getPeriodLabel(budget.periodType ?? null, budget.customDays)}
                </span>
              </div>
              <span className="text-[11px] font-extrabold tabular-nums shrink-0">
                {Math.round(pct)}%
              </span>
            </div>

            <div className="w-full h-1 bg-black/10 rounded-full overflow-hidden my-1.5">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOver ? 'bg-suka-danger' : isNear ? 'bg-amber-500' : 'bg-suka-success'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="text-suka-text-muted font-medium">Sisa</span>
              <span
                className={`font-extrabold tabular-nums inline-flex items-center gap-1 ${
                  isOver ? 'text-suka-danger' : isNear ? 'text-amber-800' : 'text-suka-success'
                }`}
              >
                {isOver && <AlertTriangle className="size-3 shrink-0" aria-hidden="true" />}
                {isOver ? `Lebih ${formatRp(budget.terpakai - budget.nominal)}` : formatRp(budget.sisa)}
              </span>
            </div>
          </div>
        )}

        {/* Compact Hub Navigation */}
        <nav className="p-2.5 space-y-2.5 overflow-y-auto flex-1 min-h-0 scrollbar-none">
          {navGroups.map((group) => {
            const hasActiveChild = group.items.some((it) => isItemActive(it))
            const isCollapsed = Boolean(collapsedGroups[group.id]) && !hasActiveChild

            return (
              <div key={group.id} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={!isCollapsed}
                  className="w-full flex items-center justify-between px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider text-suka-text-muted/75 hover:text-suka-brown transition-colors cursor-pointer"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    className={`size-3 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {!isCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon
                      const active = isItemActive(item)

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={onCloseMobile}
                          aria-current={active ? 'page' : undefined}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors group ${
                            active
                              ? 'bg-suka-orange text-white shadow-2xs font-extrabold'
                              : 'text-suka-brown/85 hover:bg-suka-surface-muted hover:text-suka-brown'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Icon
                              className={`size-4 shrink-0 transition-colors ${
                                active
                                  ? 'text-white'
                                  : 'text-suka-text-muted/70 group-hover:text-suka-orange'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.label}</span>
                          </div>

                          {item.badge && (
                            <span
                              className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none tabular-nums ${
                                active ? 'bg-white text-suka-orange' : item.badgeColor
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
      </div>

      {/* Compact User Profile + Footer Actions */}
      <div className="p-2.5 border-t border-suka-border-subtle space-y-1.5 bg-suka-surface-warm/60 shrink-0">
        {outletStaff && (
          <div className="px-2 py-1.5 rounded-lg bg-suka-surface border border-suka-border-subtle flex items-center gap-2">
            <div className="size-7 rounded-full bg-suka-orange/15 text-suka-brown flex items-center justify-center font-extrabold text-xs shrink-0">
              {outletStaff.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-suka-brown truncate leading-tight">
                {outletStaff.name}
              </div>
              <div className="text-[11px] text-suka-text-muted truncate leading-tight">
                {getRoleLabel(outletStaff.role)}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <a
            href={resolvedPortalUrl}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold text-suka-text-muted hover:bg-suka-surface-muted hover:text-suka-brown transition-colors border border-suka-border-subtle bg-suka-surface"
          >
            <Store className="size-3.5 text-suka-orange shrink-0" aria-hidden="true" />
            <span className="truncate">Portal</span>
            <ExternalLink className="size-3 opacity-60 shrink-0" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-bold text-suka-danger hover:bg-red-50 transition-colors cursor-pointer border border-red-200/70 bg-suka-surface"
          >
            <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </aside>
  )
}
