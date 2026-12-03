'use client'

import React from 'react'
import { NilaiPersediaanBoard } from '@/components/nilai-persediaan/NilaiPersediaanBoard'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'

export default function NilaiPersediaanPage() {
  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Harga & Valuasi"
          subtitle="Valuasi rupiah stok bahan baku di gudang & outlet"
          actions={<UserAvatarDropdown />}
        >
          <HubTabs hub="harga-valuasi" />
        </PageHeader>

        <div className="px-4 sm:px-5 py-4 max-w-7xl mx-auto">
          <NilaiPersediaanBoard compactHeader />
        </div>
      </div>
    </AppLayout>
  )
}
