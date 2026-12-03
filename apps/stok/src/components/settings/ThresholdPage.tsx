'use client'

import { useState, useEffect, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { fetchOutletsList } from '@/lib/queries/monitoring'
import {
  fetchThresholds,
  upsertThreshold,
  resetThreshold,
  type ThresholdItem,
} from '@/lib/queries/threshold'
import { ThresholdTable } from './ThresholdTable'
import { useAuth } from '@suka/auth'
import { Select, Skeleton } from '@suka/design-system'
import { PageHeader } from '@/components/common/PageHeader'
import { HubTabs } from '@/components/common/HubTabs'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { AlertTriangle } from 'lucide-react'

export function ThresholdPage() {
  const { outletStaff } = useAuth()
  const [selectedOutletId, setSelectedOutletId] = useState<string>('')
  const [items, setItems] = useState<ThresholdItem[]>([])
  const [loading, setLoading] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  const { data: outlets } = useQuery({
    queryKey: ['outlets-list', 'termasuk-persiapan'],
    queryFn: () => fetchOutletsList({ termasukPersiapan: true }),
  })

  useEffect(() => {
    if (!selectedOutletId) return
    setLoading(true)
    setFetchError(null)
    fetchThresholds(selectedOutletId)
      .then(setItems)
      .catch(() => setFetchError('Gagal memuat data batas minimum stok'))
      .finally(() => setLoading(false))
  }, [selectedOutletId, retryCount])

  const handleSave = useCallback(
    async (bahanBakuId: string, value: number) => {
      if (!outletStaff) return
      await upsertThreshold(selectedOutletId, bahanBakuId, value, outletStaff.id)
      setItems((prev) =>
        prev.map((i) =>
          i.bahan_baku_id === bahanBakuId ? { ...i, outlet_threshold: value } : i
        )
      )
      toast.success('Batas minimum berhasil disimpan')
    },
    [selectedOutletId, outletStaff]
  )

  const handleReset = useCallback(
    async (bahanBakuId: string) => {
      await resetThreshold(selectedOutletId, bahanBakuId)
      setItems((prev) =>
        prev.map((i) =>
          i.bahan_baku_id === bahanBakuId ? { ...i, outlet_threshold: null } : i
        )
      )
      toast.success('Batas minimum dikembalikan ke default')
    },
    [selectedOutletId]
  )

  return (
    <div className="min-h-full bg-suka-canvas text-suka-text">
      <PageHeader
        title="Monitoring Stok"
        subtitle="Pengaturan ambang batas kritis & menipis per outlet"
        actions={<UserAvatarDropdown />}
      >
        <HubTabs hub="monitoring-settings" />
      </PageHeader>

      <div className="max-w-5xl mx-auto px-4 sm:px-5 py-4 space-y-4">
        <div className="bg-suka-surface border border-suka-border/60 rounded-2xl p-4 sm:p-5 shadow-[var(--shadow-card)]">
          <label className="block text-xs font-bold text-suka-brown mb-2">Pilih Outlet</label>
          <Select
            value={selectedOutletId}
            onChange={setSelectedOutletId}
            placeholder="Pilih outlet..."
            searchPlaceholder="Cari outlet..."
            aria-label="Pilih Outlet Threshold"
            className="w-full sm:w-80"
            options={[
              { value: '', label: 'Pilih outlet...' },
              ...(outlets || []).map((o: any) => ({ value: o.id, label: o.nama })),
            ]}
          />
        </div>

        {!selectedOutletId && (
          <div className="bg-suka-surface border border-dashed border-suka-border rounded-2xl p-8 text-center">
            <p className="text-sm font-bold text-suka-brown">Belum ada outlet dipilih</p>
            <p className="text-xs text-suka-text-muted mt-1">
              Pilih outlet di atas untuk melihat dan mengubah batas minimum stok.
            </p>
          </div>
        )}

        {selectedOutletId && loading && (
          <div className="space-y-3">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        )}

        {fetchError && (
          <div className="text-suka-danger text-sm bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
              <span>{fetchError}</span>
            </div>
            <button
              type="button"
              onClick={() => setRetryCount((c) => c + 1)}
              className="min-h-10 px-4 py-2 bg-suka-danger hover:bg-red-800 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {selectedOutletId && !loading && !fetchError && (
          <ThresholdTable items={items} onSave={handleSave} onReset={handleReset} />
        )}
      </div>
    </div>
  )
}
