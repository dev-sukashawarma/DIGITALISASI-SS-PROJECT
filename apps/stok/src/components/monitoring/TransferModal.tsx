'use client'

import React, { useState, useMemo } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Select } from '@suka/design-system'
import { AppModal } from '@/components/common/AppModal'
import type { MonitoringItem } from '@/lib/types/monitoring'

interface TransferModalProps {
  item: MonitoringItem | null
  allInventory: MonitoringItem[]
  isOpen: boolean
  onClose: () => void
  onConfirm: (sourceOutletId: string, qty: number) => void
}

export function TransferModal({
  item,
  allInventory,
  isOpen,
  onClose,
  onConfirm,
}: TransferModalProps) {
  const [sourceOutletId, setSourceOutletId] = useState('')
  const [qty, setQty] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const otherOutletsStock = useMemo(() => {
    if (!item) return []
    return allInventory
      .filter((inv) => inv.bahan_baku_id === item.bahan_baku_id && inv.outlet_id !== item.outlet_id)
      .map((inv) => ({
        outlet_id: inv.outlet_id,
        outlet_name: inv.outlet_name,
        qty: inv.current_qty,
      }))
      .filter((inv) => inv.qty > 0)
  }, [item, allInventory])

  const selectedSource = otherOutletsStock.find((o) => o.outlet_id === sourceOutletId)
  const isValid = Boolean(
    sourceOutletId &&
      qty &&
      !isNaN(Number(qty)) &&
      Number(qty) > 0 &&
      (!selectedSource || Number(qty) <= selectedSource.qty)
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid) {
      if (selectedSource && Number(qty) > selectedSource.qty) {
        setErrorMsg(`Stok tidak mencukupi (Maksimal: ${selectedSource.qty})`)
      } else {
        setErrorMsg('Harap masukkan data transfer dengan benar')
      }
      return
    }
    setErrorMsg('')
    onConfirm(sourceOutletId, Number(qty))
    setSourceOutletId('')
    setQty('')
  }

  return (
    <AppModal
      open={Boolean(isOpen && item)}
      onClose={onClose}
      size="md"
      title="Transfer Stok Bahan Baku"
      subtitle="Akan diarahkan ke formulir mutasi antar outlet"
      panelClassName="bg-suka-surface-warm"
    >
      {item && (
        <div className="space-y-4">
          <div className="bg-suka-surface p-3.5 rounded-xl border border-suka-border/60 space-y-1">
            <p className="text-xs text-suka-text-muted uppercase font-bold tracking-wider">
              Tujuan Transfer
            </p>
            <p className="font-extrabold text-suka-text text-sm uppercase">{item.outlet_name}</p>
            <p className="text-xs text-suka-text-muted">
              Bahan: <span className="font-bold text-suka-amber-deep">{item.item_name}</span> (Stok Saat Ini:{' '}
              {item.current_qty} {item.satuan})
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-suka-brown">
                Pilih Outlet Asal (Sumber)
              </label>
              <Select
                value={sourceOutletId}
                onChange={(val) => {
                  setSourceOutletId(val)
                  setErrorMsg('')
                }}
                placeholder="Pilih Outlet Asal"
                searchPlaceholder="Cari outlet asal..."
                aria-label="Pilih Outlet Asal"
                required
                triggerClassName="border-suka-border text-suka-text shadow-xs"
                options={otherOutletsStock.map((o) => ({
                  value: o.outlet_id,
                  label: o.outlet_name.replace('SUKA SHAWARMA ', ''),
                  badge: `Tersedia: ${o.qty} ${item.satuan}`,
                }))}
              />
              {otherOutletsStock.length === 0 && (
                <p className="text-xs text-suka-danger font-semibold mt-1 flex items-center gap-1.5">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                  <span>Tidak ada outlet lain yang memiliki stok bahan ini.</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="transfer-qty" className="block text-xs font-bold text-suka-brown">
                Jumlah Transfer
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="transfer-qty"
                  type="number"
                  inputMode="decimal"
                  value={qty}
                  onChange={(e) => {
                    setQty(e.target.value)
                    setErrorMsg('')
                  }}
                  placeholder="0"
                  className="flex-1 min-h-11 border border-suka-border rounded-xl px-3.5 py-2 text-sm bg-suka-surface text-suka-text focus:border-suka-orange shadow-xs"
                  required
                />
                <span className="min-h-11 inline-flex items-center text-sm font-bold text-suka-text-muted bg-suka-surface-muted px-3.5 rounded-xl border border-suka-border/60 capitalize">
                  {item.satuan || 'kg'}
                </span>
              </div>
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="text-xs text-suka-danger bg-suka-danger-soft/50 p-3 rounded-xl border border-suka-danger/20 font-bold flex items-center gap-1.5"
              >
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </p>
            )}

            <div className="flex gap-2.5 justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 px-4 py-2 border border-suka-border rounded-xl text-xs font-bold text-suka-text-muted bg-suka-surface hover:bg-suka-surface-muted transition-colors cursor-pointer"
              >
                Batalkan
              </button>
              <button
                type="submit"
                disabled={!isValid}
                className={`min-h-11 px-4 py-2 rounded-xl text-xs font-bold transition-colors shadow-xs ${
                  isValid
                    ? 'bg-suka-brown hover:bg-suka-brown-dark text-white cursor-pointer'
                    : 'bg-suka-gray-200 text-suka-gray-500 cursor-not-allowed'
                }`}
              >
                Lanjutkan ke Form Mutasi
              </button>
            </div>
          </form>
        </div>
      )}
    </AppModal>
  )
}
