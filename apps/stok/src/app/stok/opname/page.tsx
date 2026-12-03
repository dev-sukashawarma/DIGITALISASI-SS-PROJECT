'use client'

import React, { useMemo, useState } from 'react'
import { useAuth } from '@suka/auth'
import { useOutletScope } from '@/hooks/useOutletScope'
import { useOpnameList } from '@/hooks/useOpname'
import { OpnameList } from '@/components/stok/OpnameList'
import { OutletSwitcher } from '@/components/common/OutletSwitcher'
import Link from 'next/link'
import { AppLayout } from '@/components/layout/AppLayout'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { Plus, Loader2 } from 'lucide-react'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'
import {
  hitungRentangPresetOpname,
  normalisasiRentangTanggal,
  type ModeFilterWaktuOpname,
  type RentangTanggalOpname,
} from '@/lib/stok/periodeOpname'

export default function OpnamePage() {
  const { outletStaff } = useAuth()
  const { selectedOutletId } = useOutletScope()

  const [timeMode, setTimeMode] = useState<ModeFilterWaktuOpname>('bulan_ini')
  const [customRange, setCustomRange] = useState<RentangTanggalOpname>(() =>
    hitungRentangPresetOpname('bulan_ini')
  )

  const activeRange = useMemo<RentangTanggalOpname>(() => {
    if (timeMode === 'custom') {
      return normalisasiRentangTanggal(customRange.startDate, customRange.endDate)
    }
    return hitungRentangPresetOpname(timeMode)
  }, [timeMode, customRange])

  const handleTimeModeChange = (mode: ModeFilterWaktuOpname) => {
    setTimeMode(mode)
    if (mode !== 'custom') {
      setCustomRange(hitungRentangPresetOpname(mode))
    }
  }

  const { opnameList, loading } = useOpnameList(selectedOutletId, activeRange)

  const isHq = selectedOutletId === GUDANG_PUSAT_ID
  const canExportPdf = isHq && canViewJurnalMutasi(outletStaff?.role)

  if (!outletStaff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-suka-canvas">
        <div className="text-center space-y-3">
          <Loader2 className="size-8 animate-spin text-suka-brown mx-auto" />
          <p className="text-suka-brown font-bold uppercase tracking-wider text-xs">
            Memuat Data Karyawan...
          </p>
        </div>
      </div>
    )
  }

  return (
    <AppLayout>
      <div className="min-h-full bg-suka-canvas text-suka-text">
        <PageHeader
          title="Stok Opname"
          subtitle="Pencatatan fisik & analisis selisih stok"
          actions={
            <>
              <Link
                href="/stok/opname/new"
                className="h-9 px-3 bg-suka-orange hover:bg-orange-600 active:scale-95 text-white rounded-lg font-bold text-xs transition-all inline-flex items-center gap-1.5 shadow-2xs"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <span>Opname Baru</span>
              </Link>
              <OutletSwitcher />
              <UserAvatarDropdown />
            </>
          }
        >
          <HubTabs hub="opname" />
        </PageHeader>

        <div className="max-w-5xl mx-auto px-4 sm:px-5 py-4 space-y-4">
          <OpnameList
            items={opnameList}
            loading={loading}
            timeMode={timeMode}
            dateRange={activeRange}
            onTimeModeChange={handleTimeModeChange}
            onCustomRangeChange={setCustomRange}
            isHq={isHq}
            canExportPdf={canExportPdf}
          />
        </div>
      </div>
    </AppLayout>
  )
}
