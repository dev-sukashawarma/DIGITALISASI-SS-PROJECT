'use client'

import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  Flame,
  Loader2,
  PackageX,
  Upload,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import ChannelBadge from '@/components/ChannelBadge'
import { cleanItemName } from '@/lib/order-item-name'

export type CancelOrderSubmitPayload = {
  reason: string
  isAlreadyMade: boolean
  wastePhotoUrl: string | null
}

export type CancelModalOrder = {
  id: string
  order_number?: number | null
  customer_name?: string | null
  status: string
  source?: string | null
  channel?: string | null
  sales_source?: string | null
  order_items?: { menu_item_name: string; quantity: number }[]
}

const QUICK_REASONS_MADE = [
  'Cancel pelanggan FoodApps setelah dimasak',
  'Driver batal / tidak datang ambil pesanan',
  'Pelanggan membatalkan setelah makanan jadi',
]

const QUICK_REASONS_NOT_MADE = [
  'Salah input pesanan',
  'Double input order',
  'Pelanggan batal sebelum dimasak',
  'Stok bahan habis',
]

interface CancelOrderModalProps {
  order: CancelModalOrder | null
  outletId: string
  onClose: () => void
  onSubmit: (order: CancelModalOrder, payload: CancelOrderSubmitPayload) => Promise<void>
}

export default function CancelOrderModal({
  order,
  outletId,
  onClose,
  onSubmit,
}: CancelOrderModalProps) {
  const [isAlreadyMade, setIsAlreadyMade] = useState<boolean | null>(null)
  const [reason, setReason] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!order) return
    // Untuk pending, default "Belum dimasak"; untuk preparing/completed wajib pilih eksplisit.
    setIsAlreadyMade(order.status === 'pending' ? false : null)
    setReason('')
    setPhotoFile(null)
    setPhotoPreviewUrl(null)
    setErrorMsg(null)
    setSubmitting(false)
  }, [order])

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
    }
  }, [photoPreviewUrl])

  if (!order) return null

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null
    setErrorMsg(null)
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
    setPhotoFile(file)
    setPhotoPreviewUrl(file ? URL.createObjectURL(file) : null)
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    if (isAlreadyMade === null) {
      setErrorMsg('Pilih kondisi makanan terlebih dahulu (belum dimasak / sudah selesai dimasak).')
      return
    }
    if (!reason.trim()) {
      setErrorMsg('Alasan pembatalan wajib diisi.')
      return
    }
    if (isAlreadyMade && !photoFile) {
      setErrorMsg('Foto bukti (makanan jadi atau screenshot cancel aplikasi) wajib diunggah.')
      return
    }

    setSubmitting(true)
    try {
      let uploadedUrl: string | null = null
      if (isAlreadyMade && photoFile) {
        const supabase = createClient()
        const ext = (photoFile.name.split('.').pop() || 'jpg').toLowerCase()
        const filePath = `order-cancel/${outletId}/${order.id}-${Date.now()}.${ext}`
        const { data: uploadData, error: uploadErr } = await supabase.storage
          .from('waste_evidence')
          .upload(filePath, photoFile, { upsert: false })

        if (uploadErr || !uploadData) {
          throw new Error('Gagal mengunggah foto bukti: ' + (uploadErr?.message || 'Unknown error'))
        }

        uploadedUrl = supabase.storage.from('waste_evidence').getPublicUrl(uploadData.path).data.publicUrl
      }

      await onSubmit(order, {
        reason: reason.trim(),
        isAlreadyMade,
        wastePhotoUrl: uploadedUrl,
      })
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mengirim pengajuan pembatalan.')
      setSubmitting(false)
    }
  }

  const quickReasons = isAlreadyMade ? QUICK_REASONS_MADE : QUICK_REASONS_NOT_MADE
  const canSubmit =
    isAlreadyMade !== null &&
    reason.trim().length > 0 &&
    (!isAlreadyMade || Boolean(photoFile)) &&
    !submitting

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Batalkan pesanan #${order.order_number ?? '-'}`}
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto border border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-start justify-between gap-3 bg-red-50/60 sticky top-0 z-10 backdrop-blur-md">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-100 text-red-700 text-[11px] font-black uppercase tracking-wider">
                Ajukan Pembatalan
              </span>
              <ChannelBadge
                channel={order.channel || order.sales_source || order.source}
              />
            </div>
            <h3 className="font-black text-lg text-slate-900 mt-1">
              Pesanan #{order.order_number ?? '-'} · {order.customer_name || 'Pelanggan'}
            </h3>
            {order.order_items && order.order_items.length > 0 && (
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {order.order_items.map((it) => `${it.quantity}x ${cleanItemName(it.menu_item_name)}`).join(', ')}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="p-5 space-y-5">
          {/* Pilihan 2 kondisi */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-2">
              1. Apakah pesanan ini sudah selesai dimasak? <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsAlreadyMade(false)
                  setErrorMsg(null)
                }}
                className={`p-3.5 rounded-xl border-2 text-left transition-all ${
                  isAlreadyMade === false
                    ? 'border-emerald-600 bg-emerald-50 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <PackageX
                    className={`w-4 h-4 shrink-0 ${
                      isAlreadyMade === false ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="font-extrabold text-sm text-slate-900">Belum dimasak</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Batal normal, makanan belum dibuat (tidak dicatat sebagai waste).
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsAlreadyMade(true)
                  setErrorMsg(null)
                }}
                className={`p-3.5 rounded-xl border-2 text-left transition-all ${
                  isAlreadyMade === true
                    ? 'border-rose-600 bg-rose-50 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Flame
                    className={`w-4 h-4 shrink-0 ${
                      isAlreadyMade === true ? 'text-rose-600' : 'text-slate-400'
                    }`}
                  />
                  <span className="font-extrabold text-sm text-slate-900">Sudah selesai dimasak</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                  Otomatis dicatat sebagai waste pesanan dibatalkan saat AM menyetujui.
                </p>
              </button>
            </div>
          </div>

          {/* Upload Foto Bukti (Wajib jika sudah selesai dimasak — tanpa tampilkan gramasi/resep) */}
          {isAlreadyMade === true && (
            <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/80">
              <label className="block text-xs font-black text-rose-950 uppercase tracking-wider mb-1.5">
                Foto Bukti Fisik / Screenshot Cancel <span className="text-red-600">*</span>
              </label>
              <label className="flex flex-col items-center justify-center w-full border-2 border-dashed border-rose-300 bg-white hover:bg-rose-50/40 rounded-xl p-3 cursor-pointer transition-colors">
                {photoPreviewUrl ? (
                  <div className="w-full space-y-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoPreviewUrl}
                      alt="Pratinjau foto bukti waste"
                      className="w-full max-h-44 object-contain rounded-lg"
                    />
                    <p className="text-[11px] text-center font-bold text-rose-700 flex items-center justify-center gap-1">
                      <Upload className="w-3 h-3" /> Ketuk untuk ganti foto
                    </p>
                  </div>
                ) : (
                  <div className="py-3 flex flex-col items-center text-center gap-1.5">
                    <Camera className="w-6 h-6 text-rose-500" />
                    <span className="text-xs font-bold text-rose-900">
                      Ambil Foto Makanan Jadi atau Screenshot Cancel
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Wajib dilampirkan untuk verifikasi Area Manager
                    </span>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Alasan pembatalan */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
              2. Alasan Pembatalan <span className="text-red-500">*</span>
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {quickReasons.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  onClick={() => setReason(qr)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                    reason === qr
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {qr}
                </button>
              ))}
            </div>
            <textarea
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
                setErrorMsg(null)
              }}
              rows={2}
              placeholder="Tulis alasan pembatalan pesanan..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-400"
              required
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50 disabled:opacity-50"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`flex-[2] py-3 rounded-xl text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 transition-all ${
                isAlreadyMade
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengirim...</span>
                </>
              ) : isAlreadyMade ? (
                'Ajukan Batal + Catat Waste'
              ) : (
                'Ajukan Pembatalan'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
