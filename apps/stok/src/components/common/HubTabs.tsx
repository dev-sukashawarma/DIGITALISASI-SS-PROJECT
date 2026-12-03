'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { useApprovalList } from '@/hooks/usePermintaan'
import { useMutasiBadge } from '@/hooks/useMutasi'
import { useInboundPoBadge } from '@/hooks/useInboundPoBadge'
import {
  canViewPermintaanQueue,
  canCatatTerimaVendor,
  canLihatNotaVendor,
  canApproveOpname,
} from '@/lib/stok/approver'
import { canLihatKirimanVendor } from '@/lib/stok/kirimanVendor'
import * as navAccess from '@/lib/stok/navAccess'
import {
  ClipboardList,
  ArrowLeftRight,
  Truck,
  PackagePlus,
  Receipt,
  PackageCheck,
  FileSpreadsheet,
  ClipboardCheck,
  BookOpen,
  ArrowDownUp,
  Repeat,
  Scale,
  Tag,
  Coins,
  Calculator,
  LayoutGrid,
  SlidersHorizontal,
} from 'lucide-react'

export type StokHubId =
  | 'permintaan-mutasi'
  | 'vendor'
  | 'opname'
  | 'audit'
  | 'harga-valuasi'
  | 'monitoring-settings'

interface HubTabItem {
  href: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
  matchExact?: boolean
}

function PermintaanMutasiHubTabs() {
  const { outletStaff } = useAuth()
  const { selectedOutletId } = useOutletScope()
  const isApprover = canViewPermintaanQueue(outletStaff?.role)
  const targetOutletId = selectedOutletId || outletStaff?.outlet_id || undefined

  const { permintaan } = useApprovalList(isApprover)
  const { badgeCount: mutasiCount } = useMutasiBadge(targetOutletId)

  const tabs: HubTabItem[] = [
    {
      href: '/stok/permintaan',
      label: 'Permintaan Bahan',
      icon: ClipboardList,
      badge: isApprover ? permintaan.length : 0,
    },
    {
      href: '/stok/mutasi',
      label: 'Mutasi Antar Outlet',
      icon: ArrowLeftRight,
      badge: mutasiCount,
    },
  ]

  return <HubTabBar tabs={tabs} ariaLabel="Navigasi Permintaan dan Mutasi" />
}

function VendorHubTabs() {
  const { outletStaff } = useAuth()
  const role = outletStaff?.role

  const canReceivePO = navAccess.canReceivePO(role)
  const canCatat = canCatatTerimaVendor(outletStaff?.outlet_id)
  const canNota = canLihatNotaVendor(role)
  const canKiriman = canLihatKirimanVendor(role)
  const inboundPosCount = useInboundPoBadge(canReceivePO)

  const tabs: HubTabItem[] = [
    ...(canReceivePO
      ? [{ href: '/stok/penerimaan-po', label: 'Penerimaan PO', icon: Truck, badge: inboundPosCount }]
      : []),
    ...(canCatat
      ? [{ href: '/stok/terima-vendor', label: 'Terima Drop-Ship', icon: PackagePlus }]
      : []),
    ...(canNota
      ? [{ href: '/stok/nota-vendor', label: 'Cocokkan Nota', icon: Receipt }]
      : []),
    ...(canKiriman
      ? [{ href: '/stok/kiriman-vendor', label: 'Kiriman per Vendor', icon: PackageCheck }]
      : []),
  ]

  return <HubTabBar tabs={tabs} ariaLabel="Navigasi Vendor dan Penerimaan" />
}

function OpnameHubTabs() {
  const { outletStaff } = useAuth()
  const canApprove = canApproveOpname(outletStaff?.role)

  const tabs: HubTabItem[] = [
    { href: '/stok/opname', label: 'Sesi Opname', icon: FileSpreadsheet, matchExact: true },
    ...(canApprove
      ? [{ href: '/stok/opname-approval', label: 'Persetujuan Opname', icon: ClipboardCheck }]
      : []),
  ]

  return <HubTabBar tabs={tabs} ariaLabel="Navigasi Stok Opname" />
}

function AuditHubTabs() {
  const { outletStaff } = useAuth()
  const role = outletStaff?.role

  const tabs: HubTabItem[] = [
    { href: '/stok/ledger', label: 'Ledger Stok', icon: BookOpen },
    ...(navAccess.canViewInboundOutbound(role)
      ? [{ href: '/stok/inbound-outbound', label: 'Inbound / Outbound', icon: ArrowDownUp }]
      : []),
    ...(navAccess.canViewJurnalMutasi(role)
      ? [
          { href: '/stok/siklus-bahan', label: 'Siklus Gudang (HQ)', icon: Repeat },
          { href: '/stok/jurnal-mutasi', label: 'Jurnal & Rekonsiliasi', icon: Scale },
        ]
      : []),
  ]

  return <HubTabBar tabs={tabs} ariaLabel="Navigasi Audit dan Pergerakan Stok" />
}

function HargaValuasiHubTabs() {
  const { outletStaff } = useAuth()
  const role = outletStaff?.role

  const tabs: HubTabItem[] = [
    ...(navAccess.canViewVendorPrices(role)
      ? [{ href: '/stok/harga-bahan', label: 'Master Harga Bahan', icon: Tag }]
      : []),
    ...(navAccess.canViewNilaiPersediaan(role)
      ? [{ href: '/stok/nilai-persediaan', label: 'Nilai Persediaan', icon: Coins }]
      : []),
    ...(navAccess.canViewHPP(role)
      ? [{ href: '/stok/hpp-menu', label: 'HPP Menu', icon: Calculator }]
      : []),
  ]

  return <HubTabBar tabs={tabs} ariaLabel="Navigasi Harga dan Valuasi" />
}

function MonitoringSettingsHubTabs() {
  const { outletStaff } = useAuth()
  const tabs: HubTabItem[] = [
    { href: '/dashboard', label: 'Monitoring Stok', icon: LayoutGrid, matchExact: true },
    ...(navAccess.canManageThreshold(outletStaff?.role)
      ? [{ href: '/stok/settings/threshold', label: 'Atur Threshold', icon: SlidersHorizontal }]
      : []),
  ]

  return <HubTabBar tabs={tabs} ariaLabel="Navigasi Monitoring dan Threshold" />
}

function HubTabBar({ tabs, ariaLabel }: { tabs: HubTabItem[]; ariaLabel: string }) {
  const pathname = usePathname()

  // Auto-hide jika user hanya berhak melihat 1 tab di hub ini
  if (tabs.length <= 1) return null

  return (
    <nav
      aria-label={ariaLabel}
      className="flex items-center gap-1 overflow-x-auto scrollbar-none -mb-px"
    >
      {tabs.map((tab) => {
        const active = tab.matchExact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`)
        const Icon = tab.icon
        const badge = tab.badge ?? 0

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              active
                ? 'bg-suka-brown text-white shadow-2xs'
                : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
            }`}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{tab.label}</span>
            {badge > 0 && (
              <span
                className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full leading-none tabular-nums ${
                  active ? 'bg-white text-suka-brown' : 'bg-suka-danger text-white'
                }`}
              >
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

export function HubTabs({ hub }: { hub: StokHubId }) {
  switch (hub) {
    case 'permintaan-mutasi':
      return <PermintaanMutasiHubTabs />
    case 'vendor':
      return <VendorHubTabs />
    case 'opname':
      return <OpnameHubTabs />
    case 'audit':
      return <AuditHubTabs />
    case 'harga-valuasi':
      return <HargaValuasiHubTabs />
    case 'monitoring-settings':
      return <MonitoringSettingsHubTabs />
    default:
      return null
  }
}
