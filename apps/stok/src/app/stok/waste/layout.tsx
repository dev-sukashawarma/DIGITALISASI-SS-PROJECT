'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@suka/auth'
import { canApproveWaste as checkCanApproveWaste } from '@/lib/stok/navAccess'
import { usePendingWasteCount } from '@/hooks/useWaste'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { OutletSwitcher } from '@/components/common/OutletSwitcher'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { History, ClipboardCheck } from 'lucide-react'

export default function WasteLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const { outletStaff } = useAuth()
  const role = outletStaff?.role

  const canApproveWaste = checkCanApproveWaste(role)
  const pendingCount = usePendingWasteCount(canApproveWaste)

  const tabs = [
    ...(canApproveWaste
      ? [
          {
            href: '/stok/waste/approval',
            label: 'Persetujuan Waste',
            icon: ClipboardCheck,
            badge: pendingCount,
          },
        ]
      : []),
    {
      href: '/stok/waste/history',
      label: 'Riwayat Waste',
      icon: History,
    },
  ]

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-surface-muted/30 text-suka-brown flex flex-col">
        <PageHeader
          title="Pengelolaan Waste"
          subtitle="Pengawasan bahan rusak/basi, verifikasi bukti fisik, dan audit histori limbah"
          actions={
            <>
              <OutletSwitcher />
              <UserAvatarDropdown />
            </>
          }
        >
          <nav aria-label="Submenu Pengelolaan Waste" className="flex items-center gap-2 overflow-x-auto scrollbar-none">
            {tabs.map((tab) => {
              const active = pathname.startsWith(tab.href)
              const Icon = tab.icon

              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-11 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-suka-brown text-white shadow-xs'
                      : 'bg-suka-surface text-suka-text-muted hover:bg-suka-surface-muted hover:text-suka-brown border border-suka-border/60'
                  }`}
                >
                  <Icon
                    className={`size-4 shrink-0 ${active ? 'text-white' : 'text-suka-text-muted'}`}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`text-xs font-extrabold px-2 py-0.5 rounded-full leading-none ${
                        active ? 'bg-white text-suka-brown' : 'bg-suka-danger text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </Link>
              )
            })}
          </nav>
        </PageHeader>

        {/* Page Content (tanpa nested <main> karena AppLayout sudah memiliki <main>) */}
        <div className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </div>
      </div>
    </AppLayout>
  )
}
