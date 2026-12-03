'use client'

import React, { useState, useMemo, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { SPVTable } from './SPVTable'
import { MonitoringDetailModal } from './MonitoringDetailModal'
import { TransferModal } from './TransferModal'
import { SPVTabs, type SPVTabId } from './SPVTabs'
import {
  useSPVMonitoringData,
  useLeaderMonitoringData,
  useWasteToday,
  useMonitoringRealtime,
} from '@/hooks/useMonitoringData'
import type { MonitoringItem } from '@/lib/types/monitoring'
import { formatCompositeSaldoAdaptive } from '@/lib/format/compositeUnit'
import { useAuth } from '@suka/auth'
import { useApprovalList } from '@/hooks/usePermintaan'
import { Select, Skeleton } from '@suka/design-system'
import {
  RefreshCw,
  Search,
  X,
  Bell,
  CheckCircle2,
  Trash2,
  Store,
  RotateCcw,
  AlertOctagon,
  AlertTriangle,
  ClipboardList,
} from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { UserAvatarDropdown } from '@/components/common/UserAvatarDropdown'
import { usePendingWasteCount } from '@/hooks/useWaste'
import { updateThresholdAction } from '@/app/actions/threshold'
import { useOutletScope } from '@/hooks/useOutletScope'
import { useDaftarRetur } from '@/hooks/useRetur'
import { canViewPermintaanQueue } from '@/lib/stok/approver'
import * as navAccess from '@/lib/stok/navAccess'
import { fetchOutletsList } from '@/lib/queries/monitoring'
import { terapkanOverrideThreshold, buangOverrideTersimpan } from '@/lib/stok/thresholdOverride'

const getOutletRegion = (
  outletName: string
): 'Central Kitchen' | 'Bogor' | 'Jakarta' | 'Depok' | 'Bekasi' | 'Tangerang' | 'Developer' => {
  const name = outletName.toUpperCase()

  if (
    name.includes('GLOBAL OUTLET') ||
    name.includes('GLOBAL SYSTEM') ||
    name.includes('OUTLET TES') ||
    name.includes('OUTLET TEST') ||
    name.includes('SHOOPE') ||
    name.includes('SHOPEE') ||
    name.includes('TITKOSHOP') ||
    name.includes('TIKTOK') ||
    name.includes('TIKTOKSHOP') ||
    name.includes('TIKTOK SHOP')
  ) {
    return 'Developer'
  }

  if (name.includes('BNR')) return 'Bogor'
  if (name.includes('GUDANG PUSAT') || name.includes('KANTOR PUSAT')) return 'Central Kitchen'
  if (name.includes('KITCHEN (PUSAT)')) return 'Bogor'
  if (name.includes('KITCHEN')) return 'Central Kitchen'

  if (
    name.includes('PEKAYON') ||
    name.includes('JATIASIH') ||
    name.includes('JATIWARINGIN') ||
    name.includes('JATIWANGIN')
  ) {
    return 'Bekasi'
  }
  if (name.includes('CIRENDEU')) return 'Tangerang'
  if (
    name.includes('CIBINONG') ||
    name.includes('CISEENG') ||
    name.includes('CITAYAM') ||
    name.includes('DRAMAGA') ||
    name.includes('EMPANG') ||
    name.includes('CIMANGGU') ||
    name.includes('CIBUBUR') ||
    name.includes('PAJAJARAN') ||
    name.includes('PAJA JARAN') ||
    name.includes('PALEDANG') ||
    name.includes('CICURUG') ||
    name.includes('SENTUL') ||
    name.includes('CILEUNGSI')
  ) {
    return 'Bogor'
  }
  if (
    name.includes('DEPOK') ||
    name.includes('SUKMAJAYA') ||
    name.includes('BEJI') ||
    name.includes('SAWANGAN') ||
    name.includes('WANGAN')
  ) {
    return 'Depok'
  }
  if (name.includes('TEBET') || name.includes('KALISARI') || name.includes('JAGAKARSA')) {
    return 'Jakarta'
  }

  return 'Jakarta'
}

export function SPVDashboard({ allowedOutletIds }: { allowedOutletIds?: string[] } = {}) {
  const router = useRouter()
  useMonitoringRealtime()
  const { boundOutlets } = useOutletScope()
  const [activeTab, setActiveTab] = useState<SPVTabId>('overview')
  const [selectedItem, setSelectedItem] = useState<MonitoringItem | null>(null)
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null)
  const [transferItem, setTransferItem] = useState<MonitoringItem | null>(null)
  const [isNotificationOpen, setIsNotificationOpen] = useState(false)
  const notificationRef = useRef<HTMLDivElement>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'below' | 'warning' | 'ok'>('all')

  // Close notification dropdown on outside click or Escape
  useEffect(() => {
    if (!isNotificationOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(e.target as Node)) {
        setIsNotificationOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsNotificationOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [isNotificationOpen])

  const { outletStaff } = useAuth()
  const isOwner = outletStaff?.role === 'owner'
  const role = outletStaff?.role
  const canSeeApproval = canViewPermintaanQueue(role)
  const canSeeWasteApproval = navAccess.canApproveWaste(role)

  const isLeaderScoped = !!allowedOutletIds
  const spvQuery = useSPVMonitoringData(!isLeaderScoped)
  const leaderQuery = useLeaderMonitoringData(isLeaderScoped)
  const activeQuery = isLeaderScoped ? leaderQuery : spvQuery
  const { data, isLoading, isError } = activeQuery
  const [isRefreshing, setIsRefreshing] = useState(false)
  const handleRefresh = async () => {
    setIsRefreshing(true)
    try {
      await activeQuery.refetch()
    } finally {
      setIsRefreshing(false)
    }
  }

  const wasteTodayQuery = useWasteToday()
  const { permintaan: pendingApprovals } = useApprovalList(canSeeApproval)
  const pendingWasteCount = usePendingWasteCount(canSeeWasteApproval, { refetchInterval: 30000 })

  const isManagerRole = [
    'area_manager',
    'regional_manager',
    'spv',
    'admin',
    'owner',
    'developer',
  ].includes(outletStaff?.role ?? '')

  const { returs: allReturs = [] } = useDaftarRetur(
    isManagerRole ? { status: 'diajukan' } : undefined
  )
  const pendingReturList = useMemo(() => {
    if (!isManagerRole) return []
    return allReturs.filter((r) => {
      if (r.status !== 'diajukan') return false
      if (allowedOutletIds && !allowedOutletIds.includes(r.outlet_id)) return false
      return true
    })
  }, [allReturs, isManagerRole, allowedOutletIds])
  const pendingReturCount = pendingReturList.length

  const wasteToday = useMemo(() => {
    const raw = wasteTodayQuery.data?.entries || []
    if (!allowedOutletIds) return raw
    return raw.filter((entry) => allowedOutletIds.includes(entry.outlet_id))
  }, [wasteTodayQuery.data?.entries, allowedOutletIds])

  const outletWasteCount = useMemo(() => {
    if (!selectedOutletId) return 0
    return wasteToday.filter((w) => w.outlet_id === selectedOutletId).length
  }, [wasteToday, selectedOutletId])

  const [localThresholdOverrides, setLocalThresholdOverrides] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!data?.items) return
    setLocalThresholdOverrides((prev) => buangOverrideTersimpan(prev, data.items))
  }, [data?.items])

  const { data: outletPapan } = useQuery({
    queryKey: ['monitoring', 'outletsList'],
    queryFn: () => fetchOutletsList(),
    staleTime: 10 * 60_000,
  })
  const idOutletPapan = useMemo(
    () => (outletPapan ? new Set(outletPapan.map((o) => o.id)) : null),
    [outletPapan]
  )

  const items = useMemo(() => {
    const originalItems = (data?.items || []).filter((item) => {
      if (item.outlet_name.toUpperCase().includes('KANTOR PUSAT')) return false
      return !allowedOutletIds || allowedOutletIds.includes(item.outlet_id)
    })
    return terapkanOverrideThreshold(originalItems, localThresholdOverrides)
  }, [data?.items, localThresholdOverrides, allowedOutletIds])

  const criticalAlertItems = useMemo(() => items.filter((it) => it.status === 'below'), [items])

  const totalNotificationCount =
    criticalAlertItems.length + pendingApprovals.length + pendingWasteCount + pendingReturCount

  const currentOutletItems = useMemo(() => {
    if (!selectedOutletId) return []
    return items.filter((item) => item.outlet_id === selectedOutletId)
  }, [items, selectedOutletId])

  const criticalCount = useMemo(
    () => currentOutletItems.filter((item) => item.status === 'below').length,
    [currentOutletItems]
  )
  const warningCount = useMemo(
    () => currentOutletItems.filter((item) => item.status === 'warning').length,
    [currentOutletItems]
  )
  const okCount = useMemo(
    () => currentOutletItems.filter((item) => item.status === 'ok').length,
    [currentOutletItems]
  )

  const healthScore = useMemo(() => {
    const total = currentOutletItems.length
    if (total === 0) return 100
    return Math.round((okCount / total) * 100)
  }, [currentOutletItems, okCount])

  const outlets = useMemo(() => {
    const outletMap: Record<
      string,
      {
        outlet_id: string
        outlet_name: string
        region: string
        items: typeof items
        kritisCount: number
        menipisCount: number
        status: 'below' | 'warning' | 'ok'
      }
    > = {}

    for (const outlet of boundOutlets) {
      if (!idOutletPapan || !idOutletPapan.has(outlet.id)) continue
      if (outlet.name.toUpperCase().includes('KANTOR PUSAT')) continue
      if (allowedOutletIds && !allowedOutletIds.includes(outlet.id)) continue

      outletMap[outlet.id] = {
        outlet_id: outlet.id,
        outlet_name: outlet.name,
        region: getOutletRegion(outlet.name),
        items: [],
        kritisCount: 0,
        menipisCount: 0,
        status: 'ok',
      }
    }

    for (const item of items) {
      if (item.outlet_name.toUpperCase().includes('KANTOR PUSAT')) continue
      if (allowedOutletIds && !allowedOutletIds.includes(item.outlet_id)) continue

      if (!outletMap[item.outlet_id]) {
        outletMap[item.outlet_id] = {
          outlet_id: item.outlet_id,
          outlet_name: item.outlet_name,
          region: getOutletRegion(item.outlet_name),
          items: [],
          kritisCount: 0,
          menipisCount: 0,
          status: 'ok',
        }
      }
      const o = outletMap[item.outlet_id]
      o.items.push(item)
      if (item.status === 'below') {
        o.kritisCount++
        o.status = 'below'
      } else if (item.status === 'warning') {
        o.menipisCount++
        if (o.status !== 'below') {
          o.status = 'warning'
        }
      }
    }

    const outletList = Object.values(outletMap).sort((a, b) =>
      a.outlet_name.localeCompare(b.outlet_name)
    )

    const regionMap: Record<string, typeof outletList> = {}
    for (const outlet of outletList) {
      if (!regionMap[outlet.region]) {
        regionMap[outlet.region] = []
      }
      regionMap[outlet.region].push(outlet)
    }

    return { byOutlet: outletList, byRegion: regionMap }
  }, [items, boundOutlets, allowedOutletIds, idOutletPapan])

  const visibleOutlets = outlets.byOutlet

  useEffect(() => {
    if (visibleOutlets.length > 0 && !selectedOutletId) {
      let defaultOutletId = visibleOutlets[0].outlet_id
      const isKitchenRole =
        outletStaff?.role === 'kitchen' ||
        outletStaff?.role === 'purchasing' ||
        outletStaff?.role === 'admin' ||
        outletStaff?.role === 'admin_hr' ||
        outletStaff?.role === 'admin_finance' ||
        outletStaff?.role === 'developer'
      if (isKitchenRole) {
        const gudang = visibleOutlets.find((o) => o.outlet_name.toUpperCase().includes('GUDANG'))
        if (gudang) defaultOutletId = gudang.outlet_id
      }
      setSelectedOutletId(defaultOutletId)
    }
  }, [visibleOutlets, selectedOutletId, outletStaff?.role])

  // Arahkan langsung ke alur resmi agar tidak ada feedback palsu tanpa simpan DB
  const handleRestockRequest = (item: MonitoringItem) => {
    toast.info(`Membuka form permintaan untuk ${item.item_name} (${item.outlet_name})`)
    router.push('/stok/permintaan')
  }

  const handleTransferConfirm = (sourceOutletId: string, qty: number) => {
    if (!transferItem) return
    const sourceOutletName =
      visibleOutlets.find((o) => o.outlet_id === sourceOutletId)?.outlet_name || 'Outlet Asal'
    toast.info(
      `Lanjutkan pengajuan mutasi resmi: ${qty} ${transferItem.satuan} ${transferItem.item_name} dari ${sourceOutletName}.`
    )
    setTransferItem(null)
    router.push('/stok/mutasi/new')
  }

  const handleThresholdChange = async (
    outletId: string,
    bahanBakuId: string,
    value: number
  ) => {
    const overrideKey = `${outletId}-${bahanBakuId}`
    setLocalThresholdOverrides((prev) => ({
      ...prev,
      [overrideKey]: value,
    }))

    try {
      await updateThresholdAction(outletId, bahanBakuId, value)
      toast.success(`Batas minimum diperbarui menjadi ${value}`)
      activeQuery.refetch()
    } catch (error) {
      console.error('Failed to update threshold:', error)
      toast.error('Gagal menyimpan batas minimum. Silakan coba lagi.')
      setLocalThresholdOverrides((prev) => {
        const next = { ...prev }
        delete next[overrideKey]
        return next
      })
    }
  }

  const renderNotificationBell = () => (
    <div className="relative" ref={notificationRef}>
      <button
        type="button"
        onClick={() => setIsNotificationOpen((v) => !v)}
        aria-expanded={isNotificationOpen}
        aria-haspopup="true"
        aria-label={`Notifikasi (${totalNotificationCount})`}
        title="Notifikasi"
        className="size-11 text-suka-text-muted hover:text-suka-orange rounded-xl transition-colors relative flex items-center justify-center hover:bg-suka-surface-muted cursor-pointer"
      >
        <Bell className="size-5" aria-hidden="true" />
        {totalNotificationCount > 0 && (
          <span className="absolute top-1 right-1 bg-suka-danger text-white text-[10px] min-w-5 h-5 px-1 rounded-full flex items-center justify-center font-extrabold border-2 border-suka-surface leading-none tabular-nums">
            {totalNotificationCount > 99 ? '99+' : totalNotificationCount}
          </span>
        )}
      </button>

      {isNotificationOpen && (
        <div
          role="region"
          aria-label="Daftar Notifikasi"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-suka-surface border border-suka-border/70 rounded-2xl shadow-[var(--shadow-elevated)] z-50 p-4 space-y-3 animate-scale-in"
        >
          <div className="flex items-center justify-between border-b border-suka-border-subtle pb-2.5">
            <h4 className="font-extrabold text-xs text-suka-brown tracking-wider uppercase">
              Notifikasi ({totalNotificationCount})
            </h4>
            <button
              type="button"
              onClick={() => setIsNotificationOpen(false)}
              aria-label="Tutup notifikasi"
              className="size-8 rounded-lg flex items-center justify-center text-suka-text-muted hover:bg-suka-surface-muted cursor-pointer"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="max-h-80 overflow-y-auto space-y-2 pr-0.5">
            {totalNotificationCount === 0 ? (
              <p className="text-xs text-suka-text-muted text-center py-6 font-medium">
                Tidak ada notifikasi yang memerlukan tindakan.
              </p>
            ) : (
              <>
                {pendingWasteCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotificationOpen(false)
                      router.push('/stok/waste/approval')
                    }}
                    className="w-full text-left p-3 bg-suka-surface-tint hover:bg-amber-100/70 border border-suka-orange/40 rounded-xl flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="size-4 text-suka-orange shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-extrabold text-suka-brown">
                        Persetujuan Waste ({pendingWasteCount})
                      </p>
                      <p className="text-xs text-suka-text-muted mt-0.5">
                        Ada {pendingWasteCount} laporan waste menunggu verifikasi.
                      </p>
                    </div>
                  </button>
                )}

                {pendingReturList.map((retur) => (
                  <button
                    key={retur.id}
                    type="button"
                    onClick={() => {
                      setIsNotificationOpen(false)
                      router.push('/stok/refund?tab=manager')
                    }}
                    className="w-full text-left p-3 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 rounded-xl flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="size-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-extrabold text-amber-950 truncate">
                          Persetujuan Retur
                        </p>
                        <span className="text-[11px] bg-amber-200 text-amber-950 font-bold px-2 py-0.5 rounded-full shrink-0">
                          AM/RM
                        </span>
                      </div>
                      <p className="text-xs text-amber-900 mt-0.5 truncate">
                        {retur.nomor_retur} · {retur.outlets?.name ?? 'Outlet'} (
                        {retur.items?.length || 0} item)
                      </p>
                    </div>
                  </button>
                ))}

                {pendingApprovals.map((req) => (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => {
                      setIsNotificationOpen(false)
                      router.push('/stok/permintaan')
                    }}
                    className="w-full text-left p-3 bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200 rounded-xl flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <ClipboardList
                      className="size-4 text-amber-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-extrabold text-amber-950 truncate">
                        Persetujuan Permintaan Bahan
                      </p>
                      <p className="text-xs text-amber-900 mt-0.5 truncate">
                        {req.outlet_name ?? req.outlet_id} ({req.items.length} item)
                      </p>
                    </div>
                  </button>
                ))}

                {criticalAlertItems.slice(0, 15).map((alert) => (
                  <button
                    key={`${alert.outlet_id}-${alert.bahan_baku_id}`}
                    type="button"
                    onClick={() => {
                      setSelectedOutletId(alert.outlet_id)
                      setFilterStatus('below')
                      setActiveTab('alerts')
                      setIsNotificationOpen(false)
                    }}
                    className="w-full text-left p-3 bg-red-50/80 hover:bg-red-100/80 border border-red-200 rounded-xl flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <AlertOctagon
                      className="size-4 text-suka-danger shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-extrabold text-red-950 truncate">
                        {alert.item_name}
                      </p>
                      <p className="text-xs text-red-900 mt-0.5">
                        Kritis di {alert.outlet_name.replace('SUKA SHAWARMA ', '')} (
                        {formatCompositeSaldoAdaptive(
                          alert.current_qty,
                          alert.saldo_is_gram,
                          alert.satuan,
                          alert.satuan_kecil,
                          alert.faktor_tampilan
                        )}
                        )
                      </p>
                    </div>
                  </button>
                ))}
                {criticalAlertItems.length > 15 && (
                  <p className="text-xs text-suka-text-muted text-center py-1 font-semibold">
                    +{criticalAlertItems.length - 15} bahan kritis lainnya
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="flex flex-col text-suka-brown w-full">
      <PageHeader
        title="Monitoring Stok Bahan Baku"
        subtitle="Pantauan saldo real-time & kontrol batas minimum outlet"
        actions={
          <>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="min-h-11 inline-flex items-center gap-1.5 px-3.5 py-2 bg-suka-surface-warm hover:bg-suka-surface-muted text-suka-brown border border-suka-border/60 rounded-xl text-xs font-bold transition-colors cursor-pointer active:scale-95 disabled:opacity-60"
              title="Segarkan Data"
            >
              <RefreshCw
                className={`size-4 text-suka-orange ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
            {renderNotificationBell()}
            <UserAvatarDropdown />
          </>
        }
      />

      <SPVTabs
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab)
          if (tab === 'alerts') {
            setFilterStatus('below')
          } else {
            setFilterStatus('all')
          }
        }}
        alertCount={criticalCount}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {isError && (
          <div className="mx-4 sm:mx-6 mt-4 p-4 bg-red-50 border border-red-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-suka-danger">
              <AlertTriangle className="size-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-extrabold">Gagal memuat data monitoring terbaru</p>
                <p className="text-xs text-red-900 mt-0.5">
                  Periksa koneksi jaringan lalu coba segarkan halaman.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => activeQuery.refetch()}
              className="min-h-11 px-4 py-2 bg-suka-danger hover:bg-red-800 text-white rounded-xl text-xs font-bold cursor-pointer shrink-0"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Manager Retur Approval Alert Banner */}
        {isManagerRole && pendingReturCount > 0 && (
          <div className="mx-4 sm:mx-6 mt-4 p-4 bg-amber-50 border border-amber-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[var(--shadow-card)]">
            <div className="flex items-start sm:items-center gap-3">
              <div className="size-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                <RotateCcw className="size-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-sm font-extrabold text-amber-950 flex flex-wrap items-center gap-2">
                  <span>Persetujuan Retur Bahan Baku ({pendingReturCount} Tiket)</span>
                  <span className="bg-amber-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    Menunggu AM/RM
                  </span>
                </div>
                <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                  Terdapat pengajuan retur barang core dari outlet yang menunggu verifikasi bukti timbangan.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => router.push('/stok/refund?tab=manager')}
              className="min-h-11 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <span>Tinjau &amp; Setujui</span>
              <span className="bg-white/25 text-white text-xs px-2 py-0.5 rounded-full font-extrabold leading-none">
                {pendingReturCount}
              </span>
            </button>
          </div>
        )}

        {isLoading && !data ? (
          <div className="flex-1 p-4 sm:p-6 space-y-5">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-12 w-72 rounded-xl" />
            <Skeleton className="h-96 w-full rounded-2xl" />
          </div>
        ) : (
          <div className="flex-1 flex flex-col">
            {/* Workspace Toolbar: Outlet Filter + Search + Status Filter Pills */}
            <div className="p-4 sm:p-6 bg-suka-surface border-b border-suka-border-subtle flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <Select
                    value={selectedOutletId || ''}
                    onChange={(val) => setSelectedOutletId(val)}
                    aria-label="Pilih Outlet Monitoring"
                    searchPlaceholder="Cari outlet atau wilayah..."
                    leadingIcon={<Store className="size-4 text-suka-orange" />}
                    className="w-full"
                    triggerClassName="bg-suka-surface-warm border-suka-border/70 rounded-xl font-bold hover:border-suka-orange shadow-none"
                    groups={[
                      'Central Kitchen',
                      'Bogor',
                      'Jakarta',
                      'Depok',
                      'Bekasi',
                      'Tangerang',
                      'Developer',
                    ]
                      .map((region) => {
                        const regionOutlets = outlets.byRegion[region] || []
                        return {
                          label: region.toUpperCase(),
                          options: regionOutlets.map((o) => {
                            const cleanName = o.outlet_name
                              .replace('SUKA SHAWARMA ', '')
                              .toUpperCase()
                            return {
                              value: o.outlet_id,
                              label: cleanName,
                              badge:
                                o.status === 'below'
                                  ? `${o.kritisCount} Kritis`
                                  : o.status === 'warning'
                                  ? `${o.menipisCount} Menipis`
                                  : undefined,
                              badgeTone:
                                o.status === 'below'
                                  ? ('danger' as const)
                                  : o.status === 'warning'
                                  ? ('warning' as const)
                                  : undefined,
                            }
                          }),
                        }
                      })
                      .filter((g) => g.options.length > 0)}
                  />
                </div>

                {/* Search Bar */}
                <div className="relative w-full sm:w-72">
                  <Search
                    className="size-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-suka-text-muted/60"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    aria-label="Cari nama bahan baku"
                    placeholder="Cari nama bahan baku..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full min-h-11 pl-10 pr-10 py-2 bg-suka-surface-warm border border-suka-border/60 rounded-xl text-sm font-medium text-suka-text focus:border-suka-orange placeholder:text-suka-text-muted/60"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      aria-label="Hapus pencarian"
                      className="size-9 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-lg text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted cursor-pointer"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Status Filter Pills + Proactive Stats */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-suka-border-subtle">
                <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
                  {[
                    { id: 'all', label: 'Semua Bahan', icon: null, count: currentOutletItems.length },
                    { id: 'below', label: 'Kritis', icon: AlertOctagon, count: criticalCount },
                    { id: 'warning', label: 'Menipis', icon: AlertTriangle, count: warningCount },
                    { id: 'ok', label: 'Aman', icon: CheckCircle2, count: okCount },
                  ].map((btn) => {
                    const isActive = filterStatus === btn.id
                    const Icon = btn.icon
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setFilterStatus(btn.id as 'all' | 'below' | 'warning' | 'ok')}
                        className={`min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-suka-brown text-white shadow-xs'
                            : 'bg-suka-surface-warm text-suka-text-muted hover:bg-suka-surface-muted hover:text-suka-brown border border-suka-border-subtle'
                        }`}
                      >
                        {Icon && (
                          <Icon
                            className={`size-3.5 shrink-0 ${
                              isActive
                                ? 'text-white'
                                : btn.id === 'below'
                                ? 'text-suka-danger'
                                : btn.id === 'warning'
                                ? 'text-amber-700'
                                : 'text-suka-success'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <span>{btn.label}</span>
                        <span
                          className={`text-xs px-1.5 py-0.5 rounded-full leading-none tabular-nums ${
                            isActive ? 'bg-white/20 text-white' : 'bg-black/5 text-suka-brown'
                          }`}
                        >
                          {btn.count}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center gap-2.5 text-xs font-bold">
                  {outletWasteCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-suka-brown bg-suka-surface-warm px-2.5 py-1.5 rounded-xl border border-suka-border-subtle">
                      <Trash2 className="size-3.5 text-suka-orange" aria-hidden="true" />
                      <span>{outletWasteCount} waste hari ini</span>
                    </span>
                  )}
                  <span className="text-suka-success inline-flex items-center gap-1.5 bg-emerald-50 px-2.5 py-1.5 rounded-xl border border-emerald-200 tabular-nums">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>Kesehatan Stok: {healthScore}%</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Table View */}
            <div className="flex-1 p-4 sm:p-6">
              <SPVTable
                items={items}
                tab="overview"
                selectedOutletId={selectedOutletId || undefined}
                searchTerm={searchTerm}
                filterStatus={filterStatus}
                hideFilters={true}
                onRowClick={setSelectedItem}
                onThresholdChange={isOwner ? undefined : handleThresholdChange}
                onRestockRequest={isOwner ? undefined : handleRestockRequest}
                onTransferRequest={isOwner ? undefined : setTransferItem}
                loading={isLoading && !data}
              />
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedItem && (
        <MonitoringDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          isOpen={!!selectedItem}
        />
      )}

      {/* Transfer Stock Modal */}
      {!isOwner && (
        <TransferModal
          item={transferItem}
          allInventory={items}
          isOpen={!!transferItem}
          onClose={() => setTransferItem(null)}
          onConfirm={handleTransferConfirm}
        />
      )}
    </div>
  )
}
