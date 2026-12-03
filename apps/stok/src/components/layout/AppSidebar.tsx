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
  Tag,
  Truck,
  PackageCheck,
  PackagePlus,
  ClipboardList,
  FileSpreadsheet,
  FileCheck,
  Trash2,
  TrendingUp,
  BookOpen,
  ArrowLeftRight,
  ArrowDownUp,
  Calculator,
  LogOut,
  ExternalLink,
  ChefHat,
  Store,
  Wallet,
  Coins,
  Receipt,
  RotateCcw,
  Repeat,
  Scale,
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

interface NavChild {
  label: string
  href: string
  badge?: string
  badgeColor?: string
}

interface NavItem {
  label: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
  badgeColor?: string
  children?: NavChild[]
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
  const pendingApprovalsCount = permintaan.length
  const pendingWasteCount = usePendingWasteCount(canApproveWaste)
  const inboundPosCount = useInboundPoBadge(canReceivePO)
  const { badgeCount: pendingMutasiCount } = useMutasiBadge(targetOutletId)
  const { badgeCount: pendingReturCount } = usePendingReturBadge(
    role,
    outletStaff?.outlet_id ?? undefined
  )

  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL || 'https://app.sukashawarma.com'
  let resolvedPortalUrl = portalUrl
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    resolvedPortalUrl = 'http://localhost:3010'
  }

  const handleLogout = async () => {
    await signOut()
    window.location.href = resolvedPortalUrl
  }

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard'
    return pathname.startsWith(href)
  }

  const navGroups: NavGroup[] = [
    {
      id: 'utama',
      title: 'Utama',
      items: [
        {
          label: 'Monitoring Stok',
          href: '/dashboard',
          icon: LayoutDashboard,
        },
        ...(canViewVendorPrices
          ? [
              {
                label: 'Master Harga Bahan',
                href: '/stok/harga-bahan',
                icon: Tag,
              },
            ]
          : []),
        ...(canViewNilaiPersediaan
          ? [
              {
                label: 'Nilai Persediaan',
                href: '/stok/nilai-persediaan',
                icon: Coins,
              },
            ]
          : []),
        ...(canLihatKiriman
          ? [
              {
                label: 'Kiriman per Vendor',
                href: '/stok/kiriman-vendor',
                icon: PackageCheck,
              },
            ]
          : []),
      ],
    },
    {
      id: 'operasional',
      title: 'Operasional Dapur',
      items: [
        ...(canReceivePO
          ? [
              {
                label: 'Penerimaan PO',
                href: '/stok/penerimaan-po',
                icon: Truck,
                badge: inboundPosCount > 0 ? `${inboundPosCount}` : undefined,
                badgeColor: 'bg-amber-600 text-white',
              },
            ]
          : []),
        ...(canCatatVendor
          ? [
              {
                label: 'Terima dari Vendor',
                href: '/stok/terima-vendor',
                icon: PackagePlus,
              },
            ]
          : []),
        ...(canLihatNota
          ? [
              {
                label: 'Cocokkan Nota Vendor',
                href: '/stok/nota-vendor',
                icon: Receipt,
              },
            ]
          : []),
        {
          label: 'Permintaan Bahan',
          href: '/stok/permintaan',
          icon: ClipboardList,
          badge: isApprover && pendingApprovalsCount > 0 ? `${pendingApprovalsCount}` : undefined,
          badgeColor: 'bg-suka-danger text-white',
        },
        {
          label: 'Stok Opname',
          href: '/stok/opname',
          icon: FileSpreadsheet,
        },
        {
          label: 'Retur & Refund Bahan',
          href: '/stok/refund',
          icon: RotateCcw,
          badge: pendingReturCount > 0 ? `${pendingReturCount}` : undefined,
          badgeColor: 'bg-amber-600 text-white',
        },
        {
          label: 'Waste',
          icon: Trash2,
          badge: pendingWasteCount > 0 ? `${pendingWasteCount}` : undefined,
          badgeColor: 'bg-suka-orange text-white',
          children: [
            ...(canApproveWaste
              ? [
                  {
                    label: 'Persetujuan Waste',
                    href: '/stok/waste/approval',
                    badge: pendingWasteCount > 0 ? `${pendingWasteCount}` : undefined,
                    badgeColor: 'bg-suka-orange text-white',
                  },
                ]
              : []),
            {
              label: 'Riwayat Waste',
              href: '/stok/waste/history',
            },
          ],
        },
      ],
    },
    {
      id: 'laporan',
      title: 'Analisis & Laporan',
      items: [
        ...(outletStaff?.role?.toLowerCase() === 'developer'
          ? [
              {
                label: 'EOM Stock Opname',
                href: '/stok/eom-closing',
                icon: FileCheck,
              },
            ]
          : []),
        ...(canViewHPP
          ? [
              {
                label: 'HPP Setiap Menu',
                href: '/stok/hpp-menu',
                icon: Calculator,
              },
            ]
          : []),
        ...(canViewSales
          ? [
              {
                label: 'Laporan Penjualan',
                href: '/stok/laporan-penjualan',
                icon: TrendingUp,
              },
              {
                label: 'Plafon & Belanja Outlet',
                href: '/stok/budget-outlet',
                icon: Wallet,
              },
            ]
          : []),
        ...(canViewInboundOutbound
          ? [
              {
                label: 'Inbound / Outbound',
                href: '/stok/inbound-outbound',
                icon: ArrowDownUp,
              },
            ]
          : []),
        ...(canViewJurnalMutasi
          ? [
              {
                label: 'Siklus & Audit Bahan',
                href: '/stok/siklus-bahan',
                icon: Repeat,
              },
              {
                label: 'Jurnal & Rekonsiliasi',
                href: '/stok/jurnal-mutasi',
                icon: Scale,
              },
            ]
          : []),
        {
          label: 'Ledger Stok',
          href: '/stok/ledger',
          icon: BookOpen,
        },
        {
          label: 'Mutasi Stok',
          href: '/stok/mutasi',
          icon: ArrowLeftRight,
          badge: pendingMutasiCount > 0 ? `${pendingMutasiCount}` : undefined,
          badgeColor: 'bg-suka-danger text-white',
        },
      ],
    },
  ]

  const toggleGroup = (id: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <aside
      aria-label="Navigasi Utama"
      className="w-64 h-full flex flex-col justify-between bg-suka-surface border-r border-suka-border/50 select-none"
    >
      {/* Top Branding, Budget & Navigation */}
      <div className="flex flex-col flex-1 min-h-0">
        {/* Brand Logo & Name */}
        <div className="px-4 py-3.5 border-b border-suka-border-subtle flex items-center justify-between shrink-0">
          <Link
            href="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 group rounded-xl py-1"
          >
            <div className="size-9 rounded-xl bg-suka-orange flex items-center justify-center text-white shadow-xs group-hover:bg-suka-orange-dark transition-colors shrink-0">
              <ChefHat className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm text-suka-brown tracking-tight leading-tight">
                SUKA SHAWARMA
              </div>
              <div className="text-xs font-semibold text-suka-orange leading-tight">
                Stok &amp; Kitchen Hub
              </div>
            </div>
          </Link>
        </div>

        {/* Plafon Budget Saldo Card (ringkas, teks >= 12px) */}
        {budget?.hasConfig && (
          <div
            className={`p-3 mx-3 mt-3 rounded-xl border transition-colors shrink-0 ${
              isOver
                ? 'bg-red-50 border-red-200 text-red-950'
                : isNear
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-emerald-50 border-emerald-200 text-emerald-950'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Wallet
                  className={`size-4 shrink-0 ${
                    isOver ? 'text-suka-danger' : isNear ? 'text-amber-700' : 'text-suka-success'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-xs font-bold truncate">
                  Plafon {getPeriodLabel(budget.periodType ?? null, budget.customDays)}
                </span>
              </div>
              <span className="text-xs font-extrabold tabular-nums shrink-0">
                {Math.round(pct)}%
              </span>
            </div>

            <div className="w-full h-1.5 bg-black/10 rounded-full overflow-hidden my-1.5">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOver ? 'bg-suka-danger' : isNear ? 'bg-amber-500' : 'bg-suka-success'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-1 text-xs mt-1">
              <span className="text-suka-text-muted font-medium">Sisa</span>
              <span
                className={`font-extrabold tabular-nums inline-flex items-center gap-1 ${
                  isOver ? 'text-suka-danger' : isNear ? 'text-amber-800' : 'text-suka-success'
                }`}
              >
                {isOver && <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />}
                {isOver ? `Lebih ${formatRp(budget.terpakai - budget.nominal)}` : formatRp(budget.sisa)}
              </span>
            </div>
          </div>
        )}

        {/* Collapsible Navigation Menu List */}
        <nav className="p-3 space-y-4 overflow-y-auto flex-1 min-h-0 scrollbar-none">
          {navGroups.map((group) => {
            const hasActiveChild = group.items.some((it) =>
              it.href
                ? isActive(it.href)
                : it.children?.some((c) => pathname.startsWith(c.href))
            )
            const isCollapsed = Boolean(collapsedGroups[group.id]) && !hasActiveChild

            return (
              <div key={group.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={!isCollapsed}
                  className="w-full flex items-center justify-between px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider text-suka-text-muted/75 hover:text-suka-brown transition-colors cursor-pointer"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    className={`size-3.5 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                    aria-hidden="true"
                  />
                </button>

                {!isCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon

                      if (item.children && item.children.length > 0) {
                        const isParentActive = item.children.some((c) => pathname.startsWith(c.href))

                        return (
                          <div key={item.label} className="space-y-0.5">
                            <div
                              className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold ${
                                isParentActive ? 'text-suka-brown font-extrabold' : 'text-suka-text-muted'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 truncate">
                                <Icon
                                  className={`size-4 shrink-0 ${
                                    isParentActive ? 'text-suka-orange' : 'text-suka-text-muted/70'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{item.label}</span>
                              </div>

                              {item.badge && (
                                <span
                                  className={`text-xs font-bold px-2 py-0.5 rounded-full leading-none ${
                                    isParentActive ? 'bg-suka-orange text-white' : item.badgeColor
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </div>

                            <div className="pl-3 pr-1 space-y-0.5 ml-4 border-l-2 border-suka-orange/25">
                              {item.children.map((child) => {
                                const childActive = pathname.startsWith(child.href)
                                return (
                                  <Link
                                    key={child.href}
                                    href={child.href}
                                    onClick={onCloseMobile}
                                    aria-current={childActive ? 'page' : undefined}
                                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-bold transition-colors ${
                                      childActive
                                        ? 'bg-suka-orange text-white shadow-xs font-extrabold'
                                        : 'text-suka-text-muted hover:bg-suka-surface-muted hover:text-suka-brown'
                                    }`}
                                  >
                                    <span className="truncate">{child.label}</span>
                                    {child.badge && (
                                      <span
                                        className={`text-xs font-bold px-1.5 py-0.5 rounded-full leading-none ${
                                          childActive
                                            ? 'bg-white text-suka-orange'
                                            : child.badgeColor || 'bg-suka-danger text-white'
                                        }`}
                                      >
                                        {child.badge}
                                      </span>
                                    )}
                                  </Link>
                                )
                              })}
                            </div>
                          </div>
                        )
                      }

                      const active = item.href ? isActive(item.href) : false

                      return (
                        <Link
                          key={item.href}
                          href={item.href!}
                          onClick={onCloseMobile}
                          aria-current={active ? 'page' : undefined}
                          className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition-colors group ${
                            active
                              ? 'bg-suka-orange text-white shadow-xs font-extrabold'
                              : 'text-suka-brown/85 hover:bg-suka-surface-muted hover:text-suka-brown'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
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
                              className={`text-xs font-bold px-2 py-0.5 rounded-full leading-none ${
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
      <div className="p-3 border-t border-suka-border-subtle space-y-1.5 bg-suka-surface-warm/60 shrink-0">
        {outletStaff && (
          <div className="px-2.5 py-2 rounded-xl bg-suka-surface border border-suka-border-subtle flex items-center gap-2.5">
            <div className="size-8 rounded-full bg-suka-orange/15 text-suka-brown flex items-center justify-center font-extrabold text-xs shrink-0">
              {outletStaff.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-suka-brown truncate leading-tight">
                {outletStaff.name}
              </div>
              <div className="text-xs text-suka-text-muted truncate leading-tight">
                {getRoleLabel(outletStaff.role)}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <a
            href={resolvedPortalUrl}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold text-suka-text-muted hover:bg-suka-surface-muted hover:text-suka-brown transition-colors border border-suka-border-subtle bg-suka-surface"
          >
            <Store className="size-3.5 text-suka-orange shrink-0" aria-hidden="true" />
            <span className="truncate">Portal</span>
            <ExternalLink className="size-3 opacity-60 shrink-0" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold text-suka-danger hover:bg-red-50 transition-colors cursor-pointer border border-red-200/70 bg-suka-surface"
          >
            <LogOut className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    </aside>
  )
}
