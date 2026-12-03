'use client'

import React, { useState } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { HPPMenuBoard } from '@/components/hpp/HPPMenuBoard'
import { HPPDinamisPanel } from '@/components/hpp/HPPDinamisPanel'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { Calculator, Activity } from 'lucide-react'

export default function HPPMenuPage() {
  const [subTab, setSubTab] = useState<'standar' | 'dinamis'>('standar')

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas flex flex-col">
        <PageHeader
          title="Harga & Valuasi"
          subtitle="Analisis HPP, margin & komposisi resep (BOM)"
          actions={<UserAvatarDropdown />}
        >
          <HubTabs hub="harga-valuasi" />
        </PageHeader>

        <div className="flex-1 px-4 sm:px-5 py-4 max-w-7xl mx-auto w-full space-y-4">
          <div className="inline-flex bg-suka-surface p-1 rounded-xl border border-suka-border/60 shadow-2xs">
            <button
              type="button"
              onClick={() => setSubTab('standar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                subTab === 'standar'
                  ? 'bg-suka-orange text-white shadow-2xs'
                  : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <Calculator className="size-3.5" aria-hidden="true" />
              <span>HPP Standar (BOM)</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('dinamis')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                subTab === 'dinamis'
                  ? 'bg-suka-orange text-white shadow-2xs'
                  : 'text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <Activity className="size-3.5" aria-hidden="true" />
              <span>HPP Dinamis (Pembanding)</span>
            </button>
          </div>

          {subTab === 'standar' ? <HPPMenuBoard /> : <HPPDinamisPanel />}
        </div>
      </div>
    </AppLayout>
  )
}
