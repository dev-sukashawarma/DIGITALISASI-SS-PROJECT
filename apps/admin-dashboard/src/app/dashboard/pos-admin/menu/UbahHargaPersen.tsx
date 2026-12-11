'use client'

import React from 'react'
import { Percent, X } from 'lucide-react'
import { formatRupiah } from '@/lib/validations'

/** Harga hasil persentase dibulatkan ke kelipatan ini (Rp). */
export const PEMBULATAN_HARGA = 500

const PILIHAN_CEPAT = [-10, -5, 5, 10]

/**
 * Hitung harga baru dari persentase, dibulatkan ke kelipatan PEMBULATAN_HARGA.
 * Mengembalikan null bila basis tidak valid.
 */
export function hitungHargaPersen(basis: number, persen: number): number | null {
  if (!Number.isFinite(basis) || basis <= 0 || !Number.isFinite(persen)) return null
  const mentah = basis * (1 + persen / 100)
  const dibulatkan = Math.round(mentah / PEMBULATAN_HARGA) * PEMBULATAN_HARGA
  return Math.max(0, dibulatkan)
}

/**
 * Panel kecil "naik/turun %" di bawah kolom harga.
 * Tertutup secara default; dibuka lewat tombol `UbahHargaPersenToggle`.
 * Pilih/ketik persen → lihat pratinjau → "Terapkan" baru mengubah harga.
 */
export function UbahHargaPersen({
  basis,
  onApply,
  onClose,
}: {
  /** Harga saat ini (basis perhitungan). */
  basis: number
  /** Dipanggil dengan harga baru (string angka) saat "Terapkan". */
  onApply: (hargaBaru: string) => void
  onClose: () => void
}) {
  const [persenText, setPersenText] = React.useState('')

  const persen = persenText.trim() === '' ? NaN : parseFloat(persenText.replace(',', '.'))
  const hasil = Number.isNaN(persen) ? null : hitungHargaPersen(basis, persen)
  const basisValid = Number.isFinite(basis) && basis > 0

  const terapkan = () => {
    if (hasil == null) return
    onApply(String(hasil))
    setPersenText('')
    onClose()
  }

  return (
    <div className="mt-2 p-2.5 rounded-xl border border-slate-200 bg-white space-y-2 animate-in fade-in duration-150">
      <div className="flex flex-wrap items-center gap-1.5">
        {PILIHAN_CEPAT.map(p => {
          const aktif = persen === p
          return (
            <button
              key={p}
              type="button"
              disabled={!basisValid}
              onClick={() => setPersenText(String(p))}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                aktif
                  ? p < 0
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : 'bg-emerald-600 border-emerald-600 text-white'
                  : p < 0
                    ? 'bg-white border-rose-200 text-rose-700 hover:bg-rose-50'
                    : 'bg-white border-emerald-200 text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              {p > 0 ? `+${p}` : p}%
            </button>
          )
        })}

        <div className="relative w-24">
          <input
            type="text"
            inputMode="decimal"
            aria-label="Persentase perubahan harga"
            placeholder="cth. 7,5"
            disabled={!basisValid}
            value={persenText}
            onChange={e => setPersenText(e.target.value.replace(/[^0-9.,-]/g, ''))}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault()
                terapkan()
              }
            }}
            className="w-full bg-white border border-slate-200 rounded-lg pl-2 pr-6 py-1 text-[11px] font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 disabled:opacity-40"
          />
          <Percent className="w-3 h-3 absolute right-2 top-1/2 -translate-y-1/2 text-slate-500" />
        </div>

        <button
          type="button"
          onClick={terapkan}
          disabled={hasil == null}
          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Terapkan
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup ubah persen"
          className="ml-auto p-1 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <p className="text-[11px] text-slate-600">
        {!basisValid
          ? 'Isi harga dulu untuk mengubah dengan persentase.'
          : hasil == null
            ? `Pilih atau ketik persen (minus untuk turun). Dibulatkan ke Rp ${PEMBULATAN_HARGA}.`
            : (
              <>
                {formatRupiah(basis)} → <span className="font-bold text-slate-900">{formatRupiah(hasil)}</span>
                {' '}({persen > 0 ? '+' : ''}{persen}%, dibulatkan ke Rp {PEMBULATAN_HARGA})
              </>
            )}
      </p>
    </div>
  )
}

/** Tombol kecil "± %" di samping label harga untuk membuka panel. */
export function UbahHargaPersenToggle({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-[11px] font-bold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-0.5 cursor-pointer"
    >
      ± Ubah %
    </button>
  )
}
