'use client'

import React, { useMemo, useState } from 'react'
import { X, ShoppingCart, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import type { SiklusBahanItem } from '@/lib/stok/siklusBahan'
import {
  buatDraftPoDariSiklusAction,
  type SupplierOptionSiklus,
} from '@/app/actions/siklusBahan'
import { tanggalHariIniWIB } from '@/lib/stok/periodeOpname'

export interface BuatPoDariSiklusModalProps {
  items: SiklusBahanItem[]
  suppliers: SupplierOptionSiklus[]
  onClose: () => void
  onSuccess: (nomorPo: string) => void
}

interface DraftPoRow {
  bahan_baku_id: string
  nama: string
  satuan: string
  qty_pesan: number
  harga_pesan: number
}

export function BuatPoDariSiklusModal({
  items,
  suppliers,
  onClose,
  onSuccess,
}: BuatPoDariSiklusModalProps) {
  const [rows, setRows] = useState<DraftPoRow[]>(() =>
    items.map((it) => {
      const f = it.faktor_tampilan && it.faktor_tampilan > 0 ? it.faktor_tampilan : 1
      const qtyBesar = Math.max(1, Math.ceil(it.saran_po_qty / f))
      return {
        bahan_baku_id: it.bahan_baku_id,
        nama: it.nama,
        satuan: it.satuan,
        qty_pesan: qtyBesar,
        harga_pesan: Math.round(it.harga_beli_master || 0),
      }
    }),
  )
  const [supplierId, setSupplierId] = useState<string>('')
  const [supplierNamaManual, setSupplierNamaManual] = useState<string>('')
  const [tanggalPo, setTanggalPo] = useState<string>(() => tanggalHariIniWIB())
  const [catatan, setCatatan] = useState<string>('Dibuat dari rekomendasi Siklus Gudang (HQ)')
  const [submitting, setSubmitting] = useState(false)

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === supplierId) || null,
    [suppliers, supplierId],
  )
  const effectiveSupplierNama = selectedSupplier ? selectedSupplier.nama : supplierNamaManual.trim()

  const totalEstimasi = useMemo(
    () => rows.reduce((acc, r) => acc + Math.max(0, r.qty_pesan) * Math.max(0, r.harga_pesan), 0),
    [rows],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!effectiveSupplierNama) {
      toast.warning('Pilih supplier dari daftar atau ketik nama supplier terlebih dahulu.')
      return
    }
    const validRows = rows.filter((r) => r.qty_pesan > 0)
    if (validRows.length === 0) {
      toast.warning('Minimal 1 bahan harus memiliki qty lebih dari 0.')
      return
    }

    setSubmitting(true)
    try {
      const res = await buatDraftPoDariSiklusAction({
        supplierId: selectedSupplier?.id ?? null,
        supplierNama: effectiveSupplierNama,
        tanggalPo,
        catatan,
        items: validRows.map((r) => ({
          bahan_baku_id: r.bahan_baku_id,
          qty_pesan: r.qty_pesan,
          harga_pesan: r.harga_pesan,
        })),
      })

      if (res.error || !res.data) {
        toast.error(res.error || 'Gagal membuat Draft PO')
        return
      }

      toast.success(`Draft PO ${res.data.nomor_po} berhasil dibuat!`)
      onSuccess(res.data.nomor_po)
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membuat Draft PO')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-suka-border/60 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-suka-border/40 bg-suka-surface-warm/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="size-4 text-suka-orange" />
            <div>
              <h3 className="text-sm font-extrabold text-suka-brown">Buat Draft PO dari Rekomendasi HQ</h3>
              <p className="text-[11px] text-suka-text-muted">
                PO tersimpan sebagai <strong>Draft</strong> dan siap ditinjau / dikirim ke supplier.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-suka-text-muted hover:bg-suka-surface-muted cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Header Supplier & Tanggal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-suka-brown">Supplier *</label>
              <select
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value)
                  if (e.target.value) setSupplierNamaManual('')
                }}
                className="w-full px-3 py-2 rounded-lg border border-suka-border/60 bg-white text-xs font-semibold text-suka-text focus:outline-none focus:border-suka-orange"
              >
                <option value="">— Pilih supplier aktif (atau ketik manual) —</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama}
                  </option>
                ))}
              </select>
              {!supplierId && (
                <input
                  type="text"
                  value={supplierNamaManual}
                  onChange={(e) => setSupplierNamaManual(e.target.value)}
                  placeholder="Atau ketik nama supplier..."
                  className="w-full px-3 py-1.5 rounded-lg border border-suka-border/60 bg-suka-surface-warm/60 text-xs text-suka-text focus:outline-none focus:bg-white focus:border-suka-orange"
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-suka-brown">Tanggal PO</label>
              <input
                type="date"
                value={tanggalPo}
                onChange={(e) => setTanggalPo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-suka-border/60 bg-white text-xs font-semibold text-suka-text focus:outline-none focus:border-suka-orange"
              />
            </div>
          </div>

          {/* Tabel Item PO */}
          <div className="border border-suka-border/50 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-suka-surface-warm/80 border-b border-suka-border/40 text-[10px] font-bold uppercase text-suka-text-muted">
                  <th className="py-2 px-3">Bahan Baku</th>
                  <th className="py-2 px-2 text-right w-28">Qty Pesan</th>
                  <th className="py-2 px-2 text-right w-32">Harga Satuan (Rp)</th>
                  <th className="py-2 px-3 text-right w-32">Subtotal</th>
                  <th className="py-2 px-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-suka-border/30">
                {rows.map((r, idx) => {
                  const subtotal = Math.max(0, r.qty_pesan) * Math.max(0, r.harga_pesan)
                  return (
                    <tr key={r.bahan_baku_id}>
                      <td className="py-2 px-3 font-semibold text-suka-text">
                        {r.nama}
                        <span className="ml-1 text-[10px] text-suka-text-muted">({r.satuan})</span>
                      </td>
                      <td className="py-2 px-2 text-right">
                        <input
                          type="number"
                          min={0.1}
                          step="any"
                          value={r.qty_pesan}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0
                            setRows((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, qty_pesan: val } : row)),
                            )
                          }}
                          className="w-20 px-2 py-1 text-right rounded border border-suka-border/60 bg-white text-xs font-bold tabular-nums focus:outline-none focus:border-suka-orange"
                        />
                      </td>
                      <td className="py-2 px-2 text-right">
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={r.harga_pesan}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0
                            setRows((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, harga_pesan: val } : row)),
                            )
                          }}
                          className="w-28 px-2 py-1 text-right rounded border border-suka-border/60 bg-white text-xs tabular-nums focus:outline-none focus:border-suka-orange"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-suka-brown tabular-nums">
                        Rp {Math.round(subtotal).toLocaleString('id-ID')}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                          disabled={rows.length <= 1}
                          title="Hapus baris"
                          className="p-1 text-suka-text-muted hover:text-suka-danger disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-suka-brown">Catatan PO (Opsional)</label>
            <input
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-suka-border/60 bg-white text-xs text-suka-text focus:outline-none focus:border-suka-orange"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-suka-border/40">
            <div>
              <p className="text-[10px] font-bold uppercase text-suka-text-muted">Total Estimasi Draft PO</p>
              <p className="text-base font-extrabold text-suka-brown tabular-nums">
                Rp {Math.round(totalEstimasi).toLocaleString('id-ID')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="px-3.5 py-2 rounded-lg border border-suka-border/60 text-xs font-bold text-suka-text-muted hover:bg-suka-surface-warm cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting || !effectiveSupplierNama || rows.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-suka-brown hover:bg-[#581002] disabled:opacity-50 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                {submitting ? <Loader2 className="size-3.5 animate-spin" /> : <ShoppingCart className="size-3.5" />}
                <span>{submitting ? 'Menyimpan...' : `Simpan Draft PO (${rows.length} item)`}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
