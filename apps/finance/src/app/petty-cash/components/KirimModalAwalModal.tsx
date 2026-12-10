'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Camera, Loader2, Send, Store, Trash2, X } from 'lucide-react'
import type { DisbursementMethod } from '@/lib/types'
import { useCashOverview } from '@/hooks/useCashData'
import { useKirimModalAwalPettyCash } from '@/hooks/usePettyCash'
import { lokasiGrup } from '@/lib/kas/grupKas'
import type { OutletModalAwal } from '@/lib/pettyCash/modalAwal'

const formatRupiah = (val: number) => `Rp ${val.toLocaleString('id-ID')}`

interface Props {
  isOpen: boolean
  onClose: () => void
  outlets: OutletModalAwal[]
}

/**
 * Kirim modal awal petty cash ke outlet baru. Hanya untuk outlet yang belum pernah
 * menerima top-up; selebihnya wajib lewat pengajuan leader.
 */
export function KirimModalAwalModal({ isOpen, onClose, outlets }: Props) {
  const [outletId, setOutletId] = useState('')
  const [nominal, setNominal] = useState('')
  const [method, setMethod] = useState<DisbursementMethod>('transfer')
  const [cashLocationId, setCashLocationId] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [proofPreview, setProofPreview] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const kirim = useKirimModalAwalPettyCash()
  const { locations, isLoading: isCashLoading, error: cashError } = useCashOverview(undefined, undefined, { enabled: isOpen })
  const rekening = useMemo(
    () => lokasiGrup(locations, 'petty_cash', method === 'transfer' ? 'bank' : 'cash'),
    [locations, method],
  )
  const rekeningDipilih = rekening.find((r) => r.id === cashLocationId) ?? rekening[0]

  useEffect(() => {
    if (!isOpen) return
    setOutletId('')
    setNominal('')
    setMethod('transfer')
    setCashLocationId('')
    setKeterangan('')
    setProofFile(null)
    setProofPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
  }, [isOpen])

  useEffect(() => () => {
    if (proofPreview) URL.revokeObjectURL(proofPreview)
  }, [proofPreview])

  if (!isOpen) return null

  const angka = Number(nominal.replace(/\D/g, ''))
  const nominalValid = Number.isFinite(angka) && angka > 0
  const saldoCukup = !!rekeningDipilih && rekeningDipilih.saldo >= angka
  const bisaKirim = !!outletId && nominalValid && !!rekeningDipilih && saldoCukup && !!proofFile && !isCashLoading && !cashError && !kirim.isPending

  const pilihFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran file foto maksimal 5MB')
      e.target.value = ''
      return
    }
    if (proofPreview) URL.revokeObjectURL(proofPreview)
    setProofFile(file)
    setProofPreview(URL.createObjectURL(file))
  }

  const hapusFoto = () => {
    if (proofPreview) URL.revokeObjectURL(proofPreview)
    setProofFile(null)
    setProofPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleKirim = async () => {
    if (!bisaKirim || !rekeningDipilih || !proofFile) return
    try {
      await kirim.mutateAsync({
        outletId,
        amount: angka,
        method,
        cashLocationId: rekeningDipilih.id,
        proofFile,
        description: keterangan.trim() || undefined,
      })
      const nama = outlets.find((o) => o.id === outletId)?.name || 'outlet'
      toast.success(`Modal awal ${formatRupiah(angka)} dikirim ke ${nama}. Menunggu konfirmasi leader.`)
      onClose()
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim modal awal petty cash')
    }
  }

  const kelasInput =
    'w-full px-3 py-2 bg-suka-cream/50 border border-suka-brown/20 focus:border-suka-orange focus:ring-1 focus:ring-suka-orange text-suka-brown text-sm font-semibold rounded-xl outline-none transition-all'

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-suka-ink/70 backdrop-blur-sm font-sans">
      <div className="relative bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[92vh] flex flex-col border border-suka-gray-200">
        <div className="p-5 border-b border-suka-gray-100 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-suka-brown text-lg">Kirim Modal Awal Petty Cash</h3>
            <p className="text-xs text-suka-gray-500 mt-1 leading-relaxed">
              Khusus outlet baru yang belum pernah menerima top-up. Dana tercatat sebagai pencairan petty cash
              (bukan pengeluaran) dan masuk saldo outlet setelah leader mengonfirmasi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 shrink-0 rounded-full bg-suka-gray-100 hover:bg-suka-gray-200 text-suka-gray-500 flex items-center justify-center"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {outlets.length === 0 ? (
            <div className="p-4 rounded-2xl bg-suka-gray-50 border border-suka-gray-200 text-sm text-suka-gray-600">
              Tidak ada outlet baru. Semua outlet sudah pernah menerima top-up; top-up berikutnya lewat pengajuan leader.
            </div>
          ) : (
            <>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">Outlet tujuan</span>
                <div className="relative">
                  <Store className="w-4 h-4 absolute left-3 top-2.5 text-suka-gray-400" />
                  <select value={outletId} onChange={(e) => setOutletId(e.target.value)} className={`${kelasInput} pl-9`}>
                    <option value="">Pilih outlet baru…</option>
                    {outlets.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}{o.status === 'pending' ? ' (persiapan)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">Nominal</span>
                <input
                  inputMode="numeric"
                  value={nominal ? Number(nominal.replace(/\D/g, '') || 0).toLocaleString('id-ID') : ''}
                  onChange={(e) => setNominal(e.target.value.replace(/\D/g, ''))}
                  placeholder="contoh: 500.000"
                  className={kelasInput}
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">Metode</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['transfer', 'tunai'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => { setMethod(m); setCashLocationId('') }}
                      className={`px-3 py-2 rounded-xl text-sm font-bold border transition-all ${
                        method === m
                          ? 'bg-suka-brown text-white border-suka-brown'
                          : 'bg-white text-suka-brown/70 border-suka-brown/20 hover:border-suka-brown'
                      }`}
                    >
                      {m === 'transfer' ? 'Transfer Bank' : 'Tunai'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">Sumber dana</span>
                {isCashLoading ? (
                  <div className="text-xs text-suka-gray-400 flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat rekening…</div>
                ) : rekening.length === 0 ? (
                  <div className="text-xs text-red-600 font-semibold">Tidak ada Rekening Petty Cash {method === 'transfer' ? 'bank' : 'tunai'} yang aktif.</div>
                ) : (
                  <select value={rekeningDipilih?.id ?? ''} onChange={(e) => setCashLocationId(e.target.value)} className={kelasInput}>
                    {rekening.map((r) => (
                      <option key={r.id} value={r.id}>{r.label} — saldo {formatRupiah(r.saldo)}</option>
                    ))}
                  </select>
                )}
                {nominalValid && rekeningDipilih && !saldoCukup && (
                  <span className="text-xs text-red-600 font-semibold">Saldo rekening tidak mencukupi.</span>
                )}
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">Keterangan (opsional)</span>
                <input
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Modal awal petty cash <nama outlet>"
                  className={kelasInput}
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-bold text-suka-gray-500 uppercase tracking-wider">
                  {method === 'transfer' ? 'Bukti transfer (wajib)' : 'Foto bukti serah uang (wajib)'}
                </span>
                {proofPreview ? (
                  <div className="relative rounded-2xl overflow-hidden border border-suka-gray-200">
                    <img src={proofPreview} alt="Bukti" className="max-h-48 w-full object-contain bg-suka-gray-50" />
                    <button
                      type="button"
                      onClick={hapusFoto}
                      className="absolute top-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 bg-white/90 text-red-600 text-xs font-bold rounded-lg border border-red-200"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 px-3 py-4 rounded-2xl border-2 border-dashed border-suka-brown/20 text-suka-brown/70 text-sm font-bold hover:border-suka-orange hover:text-suka-orange transition-colors"
                  >
                    <Camera className="w-4 h-4" /> Unggah foto bukti
                  </button>
                )}
                <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={pilihFoto} />
              </div>
            </>
          )}
        </div>

        <div className="p-5 border-t border-suka-gray-100 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-bold text-suka-brown/70 hover:bg-suka-gray-100"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleKirim}
            disabled={!bisaKirim}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-suka-orange text-white hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {kirim.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Kirim{nominalValid ? ` ${formatRupiah(angka)}` : ''}
          </button>
        </div>
      </div>
    </div>
  )
}
