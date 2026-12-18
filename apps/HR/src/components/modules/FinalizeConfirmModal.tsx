'use client'

import { useEffect } from 'react'
import { AlertCircle, Lock, ShieldCheck, X } from 'lucide-react'
import { Button } from '@suka/design-system'
import { formatRupiah } from '@/lib/format'

/**
 * Konfirmasi finalisasi payroll dua termin (gaji tgl 1, bonus tgl 3).
 * - `gaji`      : kunci gaji; bonus masih bisa diubah.
 * - `gajiBonus` : tombol pintas — gaji + bonus dikunci sekaligus.
 * - `bonus`     : kunci bonus slip yang gajinya sudah final.
 */
export type ModeFinalisasi = 'gaji' | 'gajiBonus' | 'bonus'

interface FinalizeConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  isPending: boolean
  mode: ModeFinalisasi
  periodText: string
  /** Jumlah slip yang akan dikunci. */
  totalSlips: number
  /** Termin gaji (cair tgl 1) slip yang dikunci — mode gaji/gajiBonus. */
  totalGaji: number
  /** Termin bonus (cair tgl 3) slip yang ikut dikunci / masih draft. */
  totalBonus: number
  /** Jumlah slip bonus yang ikut dikunci (mode gajiBonus); default = totalSlips. */
  slipBonus?: number
  totalKasbonDeduction: number
  /** Mode bonus: slip yang dilewati karena gajinya belum final. */
  slipDilewati?: number
  /** Diisi untuk finalisasi satu slip (tombol di baris tabel). */
  namaStaf?: string
}

const JUDUL: Record<ModeFinalisasi, string> = {
  gaji: 'Finalisasi Gaji',
  gajiBonus: 'Finalisasi Gaji + Bonus Sekaligus',
  bonus: 'Finalisasi Bonus',
}

const TOMBOL: Record<ModeFinalisasi, string> = {
  gaji: 'Ya, Kunci Gaji',
  gajiBonus: 'Ya, Kunci Gaji + Bonus',
  bonus: 'Ya, Kunci Bonus',
}

function Angka({ label, nilai, sub, warna = 'text-suka-ink' }: { label: string; nilai: string; sub?: string; warna?: string }) {
  return (
    <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
      <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">{label}</span>
      <span className={`text-lg font-black font-mono mt-0.5 block ${warna}`}>{nilai}</span>
      {sub && <span className="text-[11px] text-stone-500 block">{sub}</span>}
    </div>
  )
}

export function FinalizeConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  isPending,
  mode,
  periodText,
  totalSlips,
  totalGaji,
  totalBonus,
  slipBonus,
  totalKasbonDeduction,
  slipDilewati = 0,
  namaStaf,
}: FinalizeConfirmModalProps) {
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, isPending, onClose])

  if (!isOpen) return null

  const kunciGaji = mode !== 'bonus'
  const kunciBonus = mode !== 'gaji'
  const jumlahSlipBonus = slipBonus ?? totalSlips

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-finalisasi"
    >
      <div className="w-full max-w-lg rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl space-y-5 animate-in zoom-in-95 my-6">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-stone-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 shadow-2xs">
              <Lock size={20} />
            </div>
            <div>
              <h3 id="judul-finalisasi" className="text-base font-extrabold text-suka-ink">
                {JUDUL[mode]}
                {namaStaf && <span className="text-suka-brown"> · {namaStaf}</span>}
              </h3>
              <p className="text-xs text-suka-gray-500 font-medium mt-0.5">
                Periode {periodText}
                {!namaStaf && ` · ${totalSlips} slip`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isPending}
            aria-label="Tutup"
            className="p-1 rounded-lg text-suka-gray-400 hover:text-suka-ink hover:bg-stone-100 transition-colors disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Ringkasan nominal per termin */}
        <div className="grid grid-cols-2 gap-3">
          {kunciGaji ? (
            <Angka
              label="Termin gaji · cair tgl 1"
              nilai={formatRupiah(totalGaji)}
              sub={namaStaf ? 'Gaji slip ini dikunci' : `${totalSlips} karyawan dikunci`}
              warna="text-emerald-700"
            />
          ) : (
            <Angka
              label="Termin gaji · cair tgl 1"
              nilai={namaStaf ? formatRupiah(totalGaji) : 'Sudah final'}
              sub={namaStaf ? 'Sudah final' : `${totalSlips} slip`}
              warna="text-stone-400"
            />
          )}
          <Angka
            label="Termin bonus · cair tgl 3"
            nilai={formatRupiah(totalBonus)}
            sub={
              kunciBonus
                ? namaStaf
                  ? 'Bonus slip ini dikunci'
                  : `${jumlahSlipBonus} slip ikut dikunci`
                : 'Belum dikunci — masih bisa diubah'
            }
            warna={kunciBonus ? 'text-emerald-700' : 'text-stone-400'}
          />
        </div>
        <p className="-mt-2 text-[11px] text-stone-500">
          Angka di atas yang akan ditransfer finance per termin. Potongan memotong gaji lebih dulu; kekurangannya
          memotong bonus.
        </p>

        {/* Kasbon: hanya relevan saat gaji dikunci */}
        {kunciGaji && (
          <div className="p-3.5 bg-emerald-50/80 rounded-2xl border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900 font-medium">
            <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
            <p>
              Potongan cicilan kasbon <strong>{formatRupiah(totalKasbonDeduction)}</strong> otomatis dicatat sebagai
              pembayaran di Modul Kasbon.
            </p>
          </div>
        )}

        {mode === 'bonus' && slipDilewati > 0 && (
          <div className="p-3.5 bg-rose-50 rounded-2xl border border-rose-200 flex items-center gap-2.5 text-xs text-rose-900 font-medium">
            <AlertCircle size={18} className="text-rose-600 shrink-0" />
            <p>
              <strong>{slipDilewati} slip dilewati</strong> karena gajinya belum final. Finalisasi gajinya dulu, lalu
              kunci bonusnya.
            </p>
          </div>
        )}

        {/* Dampak */}
        <div className="p-3.5 bg-amber-50/60 rounded-2xl border border-amber-200 space-y-1.5 text-xs text-amber-950">
          <div className="flex items-center gap-1.5 font-bold text-amber-900">
            <AlertCircle size={15} className="text-amber-600 shrink-0" />
            <span>Setelah dikunci:</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-stone-700 text-[11px] pl-1">
            {kunciGaji && (
              <li>
                Komponen gaji &amp; potongan <strong>tidak bisa diedit lagi</strong>; finance bisa mencairkan termin
                gaji (tgl 1).
              </li>
            )}
            {kunciBonus ? (
              <li>
                Bonus (bonus penjualan, reward absensi, lembur) <strong>tidak bisa diubah lagi</strong>; finance bisa
                mencairkan termin bonus (tgl 3). Pastikan sinkron bonus &amp; reward sudah terbaru.
              </li>
            ) : (
              <li>
                Bonus <strong>belum</strong> dikunci — masih bisa diubah sampai tombol Finalisasi Bonus.
              </li>
            )}
            {kunciGaji && <li>Slip resmi bisa dikirim ke staf lewat tombol Kirim Massal WhatsApp — tidak terkirim otomatis.</li>}
          </ul>
        </div>

        {/* Aksi */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-stone-100">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={isPending}
            autoFocus
            className="text-stone-600 hover:text-stone-900 text-xs font-bold"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            disabled={isPending || totalSlips === 0}
            className="bg-suka-brown hover:bg-suka-brown/90 text-white font-bold rounded-xl text-xs px-5 shadow-sm"
          >
            {isPending ? 'Memproses…' : TOMBOL[mode]}
          </Button>
        </div>
      </div>
    </div>
  )
}
