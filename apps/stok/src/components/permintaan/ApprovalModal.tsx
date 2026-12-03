'use client'
import { useEffect, useRef, useState } from 'react'
import { usePermintaanActions } from '@/hooks/usePermintaan'
import { useBahanBaku } from '@/hooks/useBahanBaku'
import { useOutletBudgetStatus } from '@/hooks/useOutletBudget'
import { estimateCartValue } from '@/app/actions/budget'
import { totalRupiahEstimasi } from '@/lib/stok/estimasiKeranjang'
import { BudgetBadge } from './BudgetBadge'
import type { PermintaanWithItems, PermintaanItem } from '@/types/permintaan'
import { fetchCrosscheckStok, fetchSaldoVendorGudang, fetchHargaVendor } from '@/app/actions/permintaan'
import type { HargaVendorMap } from '@/lib/stok/hargaVendor'
import { calculateBahanBakuRequest } from '@/app/actions/permintaan_target'
import { convertToDistribusiUnit, convertToBaseUnit, convertGramToBesar, formatTriUnitSaldoAdaptive } from '@/lib/format/compositeUnit'
import { PilihVendorBahan } from './PilihVendorBahan'
import { alokasiAwal, validasiAlokasi, type Alokasi, type SaldoVendor } from '@/lib/stok/alokasiVendor'
import { usePendingReturForOutlet } from '@/hooks/useRetur'
import { verifikasiKitchenDanBuatSJ } from '@/app/actions/retur'
import { PackageCheck } from 'lucide-react'
import { toast } from 'sonner'

interface Props {
  permintaan: PermintaanWithItems
  onClose: () => void
  onDone: () => void
  /** Bila `false`, rincian tetap bisa dibaca tetapi Setujui/Tolak dikunci. */
  canApprove?: boolean
}

export function ApprovalModal({ permintaan, onClose, onDone, canApprove = true }: Props) {
  const { approve, tolak } = usePermintaanActions()
  const { bahanBaku } = useBahanBaku()
  const dialogRef = useRef<HTMLDivElement>(null)

  // Ambil tiket retur tertunda untuk outlet ini (status: diterima_kitchen)
  const { data: pendingReturs = [] } = usePendingReturForOutlet(permintaan.outlet_id)
  const [selectedRetursToInclude, setSelectedRetursToInclude] = useState<string[]>([])

  useEffect(() => {
    if (pendingReturs && pendingReturs.length > 0) {
      setSelectedRetursToInclude(pendingReturs.map((r: any) => r.id))
    }
  }, [pendingReturs])

  // qty_disetujui state keyed by bahan_baku_id (in distribusi unit)
  const [qtys, setQtys] = useState<Record<string, number>>({})
  
  useEffect(() => {
    if (bahanBaku.length > 0 && Object.keys(qtys).length === 0) {
      setQtys(Object.fromEntries(permintaan.items.map(it => {
        const b = bahanBaku.find(x => x.id === it.bahan_baku_id)
        return [it.bahan_baku_id, b ? Math.ceil(convertToDistribusiUnit(it.qty_diminta, b)) : it.qty_diminta]
      })))
    }
  }, [permintaan.items, bahanBaku])
  const [crosscheckData, setCrosscheckData] = useState<Record<string, { outletStok: number; outletSaldoIsGram: boolean; gudangStok: number; gudangSaldoIsGram: boolean }> | null>(null)
  const [isFetchingCrosscheck, setIsFetchingCrosscheck] = useState(true)
  const [calculatedMap, setCalculatedMap] = useState<Record<string, number>>({})

  // Saldo per vendor di Gudang Pusat (satuan BESAR, dari RPC) + alokasi yang
  // dipilih kitchen per bahan (satuan DISTRIBUSI, sama dengan kolom qty).
  const [saldoVendor, setSaldoVendor] = useState<Record<string, SaldoVendor[]>>({})
  const [alokasi, setAlokasi] = useState<Record<string, Alokasi[]>>({})
  // Harga katalog per vendor (satuan BESAR). Hanya untuk tampilan & estimasi —
  // gagal muat tidak memblokir approval (surat jalan tetap dihargai trigger DB).
  const [hargaVendor, setHargaVendor] = useState<HargaVendorMap>({})

  useEffect(() => {
    const ids = permintaan.items.map(it => it.bahan_baku_id)
    fetchHargaVendor(ids).then(setHargaVendor).catch(err => console.error('Gagal memuat harga vendor', err))
  }, [permintaan.items])

  useEffect(() => {
    const fetchCrosscheck = async () => {
      try {
        const bahanBakuIds = permintaan.items.map(it => it.bahan_baku_id)
        const [data, vendorData] = await Promise.all([
          fetchCrosscheckStok(permintaan.outlet_id, bahanBakuIds),
          fetchSaldoVendorGudang(bahanBakuIds),
        ])
        setCrosscheckData(data)
        setSaldoVendor(vendorData)
      } catch (err) {
        console.error('Failed to fetch crosscheck data', err)
      } finally {
        setIsFetchingCrosscheck(false)
      }
    }
    const fetchKebutuhan = async () => {
      if (Array.isArray(permintaan.target_metadata) && permintaan.target_metadata.length > 0) {
        try {
          const targets = permintaan.target_metadata.map((tm: any) => ({
            resep_id: tm.id,
            qty_target: tm.qty
          }))
          const calcResult = await calculateBahanBakuRequest(permintaan.outlet_id, targets)
          const map: Record<string, number> = {}
          calcResult.forEach((c) => {
            map[c.bahan_baku_id] = c.kebutuhan
          })
          setCalculatedMap(map)
        } catch (err) {
          console.error('Failed to calculate kebutuhan', err)
        }
      }
    }
    
    fetchCrosscheck()
    fetchKebutuhan()
  }, [permintaan.outlet_id, permintaan.items, permintaan.target_metadata])

  // Saldo vendor (satuan besar dari RPC) dikonversi ke satuan DISTRIBUSI —
  // sama dengan skala kolom qty & alokasi di modal ini.
  const vendorsDist = (it: PermintaanItem): SaldoVendor[] => {
    const b = bahanBaku.find(x => x.id === it.bahan_baku_id)
    const raw = saldoVendor[it.bahan_baku_id] ?? []
    if (!b) return raw
    return raw.map(v => ({
      ...v,
      sisa: Math.floor(convertToDistribusiUnit(v.sisa, b) * 1000) / 1000,
    }))
  }

  // Harga vendor per satuan DISTRIBUSI (katalog per satuan besar).
  const hargaVendorDist = (it: PermintaanItem): Record<string, number> | undefined => {
    const hv = hargaVendor[it.bahan_baku_id]
    if (!hv) return undefined
    const b = bahanBaku.find(x => x.id === it.bahan_baku_id)
    const perDist = b ? convertToBaseUnit(1, b) : 1
    return Object.fromEntries(Object.entries(hv).map(([v, h]) => [v, h * perDist]))
  }

  // Isi alokasi awal begitu vendor & qty diketahui; kalau alokasi tunggal
  // (belum dipecah), samakan qty-nya ketika kitchen mengubah qty bahan.
  useEffect(() => {
    setAlokasi(prev => {
      let changed = false
      const next = { ...prev }
      for (const it of permintaan.items) {
        const id = it.bahan_baku_id
        const vendors = vendorsDist(it)
        const qty = qtys[id] ?? 0
        const current = next[id]
        if (!current) {
          if (vendors.length >= 2) {
            next[id] = alokasiAwal(qty, vendors)
            changed = true
          }
        } else if (current.length === 1 && current[0].qty !== qty) {
          next[id] = [{ ...current[0], qty }]
          changed = true
        }
      }
      return changed ? next : prev
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qtys, saldoVendor, bahanBaku, permintaan.items])

  const galatVendor = (it: PermintaanItem): string | null => {
    const qty = qtys[it.bahan_baku_id] ?? 0
    if (qty <= 0) return null
    return validasiAlokasi(qty, alokasi[it.bahan_baku_id] ?? [], vendorsDist(it))
  }
  const adaGalatVendor = permintaan.items.some(it => !!galatVendor(it))

  const { status: budgetStatus } = useOutletBudgetStatus(permintaan.outlet_id)
  const [liveEstimate, setLiveEstimate] = useState<{ totalNilai: number; itemTanpaHarga: string[] }>({ totalNilai: 0, itemTanpaHarga: [] })

  useEffect(() => {
    const items = permintaan.items
      .map(it => {
        const qtyDisetujuiDist = qtys[it.bahan_baku_id] ?? 0
        // Kirim vendor pilihan kitchen supaya total ikut harga vendor itu —
        // sama dengan aturan handleApprove (alokasi hanya untuk bahan ≥2 vendor).
        const pilihan = (saldoVendor[it.bahan_baku_id]?.length ?? 0) >= 2
          ? (alokasi[it.bahan_baku_id] ?? []).filter(a => a.qty > 0)
          : undefined
        return { bahan_baku_id: it.bahan_baku_id, qty: qtyDisetujuiDist, alokasi: pilihan }
      })
      .filter(it => it.qty > 0)

    if (items.length === 0) {
      setLiveEstimate(prev => {
        if (prev.totalNilai === 0 && prev.itemTanpaHarga.length === 0) return prev
        return { totalNilai: 0, itemTanpaHarga: [] }
      })
      return
    }

    const timer = setTimeout(() => {
      // Layar ini hanya terbuka untuk role antrean (seluruhnya pembaca harga),
      // jadi server mengirim mode 'rupiah'. totalRupiahEstimasi = 0 bila tidak.
      estimateCartValue(items, permintaan.outlet_id)
        .then(r => setLiveEstimate({ totalNilai: totalRupiahEstimasi(r), itemTanpaHarga: r.itemTanpaHarga }))
        .catch(console.error)
    }, 400)
    return () => clearTimeout(timer)
  }, [qtys, alokasi, saldoVendor, permintaan.items])

  const hasOverStock = permintaan.items.some(
    it => {
      if (!crosscheckData || !crosscheckData[it.bahan_baku_id]) return false
      const b = bahanBaku.find(x => x.id === it.bahan_baku_id)
      const qtyDisetujuiBase = b ? convertToBaseUnit(qtys[it.bahan_baku_id] ?? 0, b) : (qtys[it.bahan_baku_id] ?? 0)
      const cc = crosscheckData[it.bahan_baku_id]
      const gudangStokBase = (b && cc.gudangSaldoIsGram) ? convertGramToBesar(cc.gudangStok, b) : cc.gudangStok
      return qtyDisetujuiBase > gudangStokBase
    }
  )
  const [alasan, setAlasan] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Handle Escape key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [loading, onClose])

  const handleApprove = async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const items = permintaan.items.map(it => {
        const id = it.bahan_baku_id
        const b = bahanBaku.find(x => x.id === id)
        const qtyDisetujuiBase = b ? convertToBaseUnit(qtys[id] ?? 0, b) : (qtys[id] ?? 0)
        return {
          bahan_baku_id: id,
          qty_disetujui: qtyDisetujuiBase,
          alokasi: (saldoVendor[id]?.length ?? 0) >= 2
            ? (alokasi[id] ?? []).map(a => ({ vendor_id: a.vendor_id, qty: b ? convertToBaseUnit(a.qty, b) : a.qty }))
            : undefined,
        }
      })
      await approve(permintaan.id, items)

      // Terbitkan Surat Jalan Pengganti untuk tiket retur yang dipilih secara otomatis
      if (selectedRetursToInclude.length > 0) {
        for (const returId of selectedRetursToInclude) {
          const rItem = pendingReturs.find((r: any) => r.id === returId)
          if (rItem) {
            const verifiedItems = (rItem.items ?? []).map((it: any) => ({
              id: it.id,
              qty_diterima_kitchen: it.qty_diterima_kitchen ?? it.qty_klaim,
            }))
            const resRetur = await verifikasiKitchenDanBuatSJ(
              returId,
              verifiedItems,
              `Digabung bersama pengiriman reguler #${permintaan.id.slice(0, 6).toUpperCase()}`,
              true
            )
            if (!resRetur.success) {
              throw new Error(resRetur.error || 'Gagal menerbitkan Surat Jalan Pengganti Retur')
            }
          }
        }
        toast.success(
          `Permintaan disetujui & ${selectedRetursToInclude.length} Surat Jalan Pengganti Retur berhasil diterbitkan!`
        )
      }

      onDone()
    } catch (err: any) {
      setErrorMsg(err.message || String(err))
    } finally {
      setLoading(false)
    }
  }

  const handleTolak = async () => {
    if (!alasan.trim()) {
      setErrorMsg('Alasan wajib diisi untuk menolak.')
      return
    }
    setLoading(true)
    setErrorMsg(null)
    try {
      await tolak(permintaan.id, alasan.trim())
      onDone()
    } catch (err: any) {
      setErrorMsg(err.message || String(err))
    } finally {
      setLoading(false)
    }
  }

  const handleMinus = (id: string) => {
    setQtys(prev => ({
      ...prev,
      [id]: Math.max(0, (prev[id] ?? 0) - 1),
    }))
    setErrorMsg(null)
  }

  const handlePlus = (id: string) => {
    setQtys(prev => ({
      ...prev,
      [id]: (prev[id] ?? 0) + 1,
    }))
    setErrorMsg(null)
  }

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6 border border-suka-border/40 space-y-5 max-h-[95vh] overflow-y-auto flex flex-col"
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
        aria-modal="true"
        aria-labelledby="approval-modal-title"
        role="dialog"
      >
        {/* Header */}
        <div>
          <h2 id="approval-modal-title" className="text-lg font-bold text-suka-brown">
            Persetujuan Permintaan
          </h2>
          <p className="text-xs font-semibold text-suka-text mt-1">
            Outlet: {permintaan.outlet_name ?? permintaan.outlet_id}
          </p>
          <p className="text-xs text-suka-text-muted/60 mt-0.5">
            Dibuat: {new Date(permintaan.created_at).toLocaleString('id-ID')}
          </p>
        </div>

        {/* Target Menu Summary */}
        {Array.isArray(permintaan.target_metadata) && permintaan.target_metadata.length > 0 && (
          <div className="bg-suka-surface-muted p-3 rounded-xl border border-suka-border/30 text-sm space-y-2">
            <p className="font-bold text-suka-brown text-xs uppercase tracking-wide">Target Penjualan</p>
            <div className="space-y-1">
              {permintaan.target_metadata.map((tm: any, i: number) => (
                <div key={i} className="flex justify-between items-center text-xs text-suka-text-muted">
                  <span>{tm.qty}x {tm.nama}</span>
                  <span className="font-semibold text-suka-text">Rp {(tm.qty * (tm.harga_jual || 0)).toLocaleString('id-ID')}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-suka-border/30 flex justify-between items-center text-xs">
              <span className="font-bold text-suka-text-muted">Estimasi Omzet</span>
              <span className="font-bold text-[#2b5914] bg-[#e3f5d5] px-2 py-0.5 rounded border border-[#c3e3af]">
                Rp {permintaan.target_metadata.reduce((acc: number, tm: any) => acc + (tm.qty * (tm.harga_jual || 0)), 0).toLocaleString('id-ID')}
              </span>
            </div>
          </div>
        )}

        {/* Items */}
        <div className="space-y-3">
          <div className="space-y-3 max-h-[35vh] overflow-y-auto pr-2">
            {permintaan.items.map(it => {
              const b = bahanBaku.find(x => x.id === it.bahan_baku_id)
              const distUnit = b?.satuan_distribusi || it.satuan || ''
              const qtyDiminta = b ? Math.ceil(convertToDistribusiUnit(it.qty_diminta, b)) : it.qty_diminta
              const qtyDisetujuiBase = b ? convertToBaseUnit(qtys[it.bahan_baku_id] ?? 0, b) : (qtys[it.bahan_baku_id] ?? 0)
              const gudangCc = crosscheckData?.[it.bahan_baku_id]
              const gudangStokBase = gudangCc ? ((b && gudangCc.gudangSaldoIsGram) ? convertGramToBesar(gudangCc.gudangStok, b) : gudangCc.gudangStok) : 0
              const isOverStock = crosscheckData && crosscheckData[it.bahan_baku_id] && qtyDisetujuiBase > gudangStokBase

              return (
              <div key={it.bahan_baku_id} className="border-b border-suka-border/10 pb-2">
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-suka-text truncate">{it.nama ?? it.bahan_baku_id}</p>
                  {calculatedMap[it.bahan_baku_id] !== undefined && (
                    <p className="text-xs font-medium text-suka-text-muted mt-0.5">
                      HPP Penggunaan: <span className="font-bold">{Number(calculatedMap[it.bahan_baku_id]).toFixed(2)}</span> {it.satuan ?? ''} | 
                      Pembulatan: <span className="font-bold">{Math.ceil(calculatedMap[it.bahan_baku_id])}</span> {it.satuan ?? ''}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-suka-text-muted mt-0.5">Diminta: <span className="font-bold text-suka-brown">{qtyDiminta} {distUnit}</span></p>
                  {isFetchingCrosscheck ? (
                    <p className="text-xs text-suka-text-muted/60 mt-0.5 animate-pulse">Memuat stok...</p>
                  ) : crosscheckData && crosscheckData[it.bahan_baku_id] ? (
                    <p className="text-xs text-suka-text-muted mt-0.5 font-medium">
                      Stok Outlet: {b ? formatTriUnitSaldoAdaptive(crosscheckData[it.bahan_baku_id].outletStok, crosscheckData[it.bahan_baku_id].outletSaldoIsGram, b.satuan, b.satuan_tengah, b.faktor_tengah, b.satuan_kecil, b.faktor_tampilan) : `${Math.round(crosscheckData[it.bahan_baku_id].outletStok * 100) / 100} ${it.satuan ?? ''}`} | Stok Gudang: {b ? formatTriUnitSaldoAdaptive(crosscheckData[it.bahan_baku_id].gudangStok, crosscheckData[it.bahan_baku_id].gudangSaldoIsGram, b.satuan, b.satuan_tengah, b.faktor_tengah, b.satuan_kecil, b.faktor_tampilan) : `${Math.round(crosscheckData[it.bahan_baku_id].gudangStok * 100) / 100} ${it.satuan ?? ''}`}
                    </p>
                  ) : (
                    <p className="text-xs text-suka-text-muted/60 mt-0.5">(Stok tidak dapat dimuat)</p>
                  )}
                </div>
                
                {/* Qty Stepper */}
                <div className="flex items-center flex-shrink-0">
                  {isOverStock && (
                    <span className="text-xs mr-2" title="Melebihi stok gudang">⚠️</span>
                  )}
                  <div className={`flex items-center border rounded-xl px-1 py-0.5 ${
                    isOverStock
                      ? 'bg-orange-50 border-orange-200'
                      : 'bg-suka-surface-muted border-suka-border/30'
                  }`}>
                    <button
                      type="button"
                      onClick={() => handleMinus(it.bahan_baku_id)}
                      disabled={loading}
                      className="w-8 h-8 flex items-center justify-center text-suka-amber-deep hover:bg-[#efe7dd] rounded-lg transition-colors font-bold text-lg disabled:opacity-40"
                      aria-label={`Kurangi ${it.nama ?? it.bahan_baku_id}`}
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={0}
                      value={qtys[it.bahan_baku_id] ?? 0}
                      onChange={e => {
                        setQtys(prev => ({ ...prev, [it.bahan_baku_id]: Number(e.target.value) }))
                        setErrorMsg(null)
                      }}
                      className={`w-12 bg-transparent border-none text-center font-bold focus:ring-0 p-0 text-sm ${
                        isOverStock
                          ? 'text-orange-600'
                          : 'text-suka-text'
                      }`}
                      disabled={loading}
                      aria-label={`Jumlah disetujui ${it.nama ?? it.bahan_baku_id}`}
                    />
                    <span className="text-xs font-bold text-suka-amber-deep mr-1">{distUnit}</span>
                    <button
                      type="button"
                      onClick={() => handlePlus(it.bahan_baku_id)}
                      disabled={loading}
                      className="w-8 h-8 flex items-center justify-center text-suka-amber-deep hover:bg-[#efe7dd] rounded-lg transition-colors font-bold text-lg disabled:opacity-40"
                      aria-label={`Tambah ${it.nama ?? it.bahan_baku_id}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <PilihVendorBahan
                vendors={vendorsDist(it)}
                satuan={distUnit}
                targetQty={qtys[it.bahan_baku_id] ?? 0}
                alokasi={alokasi[it.bahan_baku_id] ?? []}
                onChange={(a) => setAlokasi(prev => ({ ...prev, [it.bahan_baku_id]: a }))}
                galat={galatVendor(it)}
                disabled={!canApprove}
                hargaPerSatuan={hargaVendorDist(it)}
              />
              </div>
              )
            })}
          </div>
          <p className="text-xs text-suka-text-muted/50">Set qty 0 untuk menolak item tertentu</p>
        </div>

        {/* Nilai & Budget */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs font-bold text-suka-text-muted bg-suka-surface-muted p-2.5 rounded-xl">
            <div className="flex items-center gap-2">
              <span>Total Nilai Permintaan</span>
              <span className="text-xs font-extrabold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-200">
                Tahap Developer (Bisa Diabaikan)
              </span>
            </div>
            <span className="text-suka-brown font-black">Rp {liveEstimate.totalNilai.toLocaleString('id-ID')}</span>
          </div>
          <BudgetBadge status={budgetStatus} projectedAdd={liveEstimate.totalNilai} />
        </div>

        {/* Banner Penggantian Retur yang Disertakan */}
        {pendingReturs && pendingReturs.length > 0 && (
          <div className="p-3.5 bg-purple-50 rounded-2xl border border-purple-200 text-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-purple-700 shrink-0" />
                <span className="font-bold text-purple-950">
                  Ada {pendingReturs.length} Penggantian Retur untuk Outlet Ini!
                </span>
              </div>
              <span className="text-xs font-bold bg-purple-200/80 text-purple-900 px-2 py-0.5 rounded-full">
                Gabung Rute
              </span>
            </div>
            <p className="text-xs text-purple-900/85 leading-relaxed">
              Fisik retur telah ditimbang di Kitchen. Centang di bawah untuk otomatis menerbitkan Surat Jalan Pengganti (Rp 0) bersamaan dengan pengiriman ini:
            </p>
            <div className="space-y-2">
              {pendingReturs.map((r: any) => {
                const isSelected = selectedRetursToInclude.includes(r.id)
                return (
                  <label
                    key={r.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-purple-300 ring-1 ring-purple-400/40 shadow-2xs'
                        : 'bg-white/60 border-purple-100 hover:border-purple-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedRetursToInclude((prev) => [...prev, r.id])
                        } else {
                          setSelectedRetursToInclude((prev) => prev.filter((id) => id !== r.id))
                        }
                      }}
                      className="mt-0.5 text-purple-700 rounded focus:ring-purple-600 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-purple-900">{r.nomor_retur}</span>
                        <span className="text-xs text-gray-500">
                          {new Date(r.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <div className="font-semibold text-gray-800 mt-0.5">
                        {r.items?.map((it: any) => `${it.bahan_baku?.nama ?? 'Bahan'}: ${it.qty_diterima_kitchen ?? it.qty_klaim} ${it.bahan_baku?.satuan ?? ''}`).join(', ')}
                      </div>
                      {r.catatan_kitchen && (
                        <p className="text-xs text-gray-500 italic mt-0.5">
                          &ldquo;{r.catatan_kitchen}&rdquo;
                        </p>
                      )}
                    </div>
                  </label>
                )
              })}
            </div>
          </div>
        )}

        {/* Alasan */}
        <div>
          <label className="block text-xs font-semibold text-suka-text-muted mb-1">
            Alasan Penolakan (wajib jika menolak seluruh permintaan)
          </label>
          <textarea
            rows={2}
            value={alasan}
            onChange={e => {
              setAlasan(e.target.value)
              setErrorMsg(null)
            }}
            placeholder="Tulis alasan jika menolak permintaan ini…"
            className="w-full border border-suka-border rounded-xl px-3 py-2 text-xs bg-suka-surface-muted/40 resize-none focus:outline-none focus:ring-2 focus:ring-suka-orange/50 focus:border-suka-orange text-suka-text"
            disabled={loading}
          />
        </div>

        {/* Error */}
        {errorMsg && (
          <p className="text-xs font-bold text-suka-danger bg-suka-danger-soft border border-suka-danger/20 p-2.5 rounded-xl" role="alert">
            {errorMsg}
          </p>
        )}

        {/* Warning Melebihi Gudang */}
        {hasOverStock && (
          <p className="text-xs font-bold text-orange-600 bg-orange-50 border border-orange-200 p-2.5 rounded-xl mb-4 flex items-center gap-2" role="alert">
            <span>⚠️</span> Beberapa item melebihi stok gudang. Mohon periksa kembali.
          </p>
        )}

        {!canApprove && (
          <p
            className="text-xs font-semibold text-suka-text-muted bg-[#f5ede3] border border-suka-border/60 p-2.5 rounded-xl mb-4 flex items-start gap-2"
            role="status"
          >
            <span>👁️</span>
            <span>
              Anda hanya memantau. Keputusan setujui/tolak permintaan ini ada di Gudang Pusat
              (kitchen), admin, atau owner — sebab persetujuan langsung menerbitkan surat jalan.
            </span>
          </p>
        )}

        {/* Actions */}
        <div className="flex gap-2 justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-3 text-xs uppercase font-bold tracking-wider rounded-xl text-suka-text-muted border border-suka-border hover:bg-[#f7f0ea] transition active:scale-95 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleTolak}
            disabled={loading || !canApprove}
            title={canApprove ? undefined : 'Hanya Gudang Pusat, admin, atau owner yang boleh menolak'}
            className="px-4 py-3 text-xs uppercase font-bold tracking-wider rounded-xl text-red-600 border border-red-300 hover:bg-red-50 transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            Tolak
          </button>
          <button
            type="button"
            onClick={handleApprove}
            disabled={loading || !canApprove || adaGalatVendor}
            title={canApprove ? undefined : 'Hanya Gudang Pusat, admin, atau owner yang boleh menyetujui'}
            className="px-5 py-3 text-xs uppercase font-bold tracking-wider rounded-xl bg-suka-orange text-white hover:bg-[#e0873a] transition active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-suka-orange"
          >
            Setujui
          </button>
        </div>
      </div>
    </div>
  )
}
