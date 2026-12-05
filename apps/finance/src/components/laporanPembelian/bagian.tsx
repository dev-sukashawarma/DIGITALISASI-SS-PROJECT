'use client'

import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { rupiah } from '@/lib/format'

export function Panel({ judul, keterangan, kanan, children, className = '' }: {
  judul: string
  keterangan?: string
  kanan?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`bg-white rounded-2xl border border-suka-gray-200 shadow-sm overflow-hidden ${className}`}>
      <header className="px-5 py-4 border-b border-suka-gray-100 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold text-suka-brown text-sm uppercase tracking-wide">{judul}</h2>
          {keterangan && <p className="text-xs text-suka-gray-500 mt-0.5">{keterangan}</p>}
        </div>
        {kanan}
      </header>
      {children}
    </section>
  )
}

export function Chip({ aktif, onClick, children }: { aktif: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
        aktif
          ? 'bg-suka-brown text-white border-suka-brown'
          : 'bg-white text-suka-gray-500 border-suka-gray-200 hover:border-suka-brown/40 hover:text-suka-brown'
      }`}
    >
      {children}
    </button>
  )
}

export function FilterAktif({ label, onHapus }: { label: string; onHapus: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-xs font-bold text-suka-brown">
      {label}
      <button type="button" onClick={onHapus} aria-label={`Hapus filter ${label}`} className="p-0.5 rounded-full hover:bg-orange-100">
        <X size={12} />
      </button>
    </span>
  )
}

export type ItemPeringkat = { id: string; nama: string; sub?: string; total: number; porsi: number }

/** Daftar peringkat dengan batang porsi. Klik baris = pilih sebagai filter. */
export function DaftarPeringkat({ items, terpilih, onPilih, batas = 8, kosong }: {
  items: ItemPeringkat[]
  terpilih: string | null
  onPilih: (id: string | null) => void
  batas?: number
  kosong: string
}) {
  if (items.length === 0) return <p className="px-5 py-10 text-center text-sm text-suka-gray-400">{kosong}</p>
  const tampil = items.slice(0, batas)
  const sisa = items.length - tampil.length
  const maks = tampil[0]?.total || 1
  return (
    <ul className="divide-y divide-suka-gray-100">
      {tampil.map((it, i) => {
        const aktif = terpilih === it.id
        return (
          <li key={it.id}>
            <button
              type="button"
              onClick={() => onPilih(aktif ? null : it.id)}
              aria-pressed={aktif}
              className={`w-full text-left px-5 py-3 transition-colors ${aktif ? 'bg-orange-50' : 'hover:bg-suka-gray-50'}`}
            >
              <div className="flex items-baseline gap-3">
                <span className="w-5 text-right text-xs font-bold text-suka-gray-400 tabular-nums">{i + 1}</span>
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-sm text-suka-ink truncate">{it.nama}</span>
                  {it.sub && <span className="block text-xs text-suka-gray-500 truncate">{it.sub}</span>}
                </span>
                <span className="text-right">
                  <span className="block font-extrabold text-sm text-suka-brown tabular-nums">{rupiah(it.total)}</span>
                  <span className="block text-xs text-suka-gray-500 tabular-nums">{(it.porsi * 100).toFixed(1)}%</span>
                </span>
              </div>
              <div className="ml-8 mt-2 h-1.5 rounded-full bg-suka-gray-100 overflow-hidden">
                <div
                  className={`h-full rounded-full ${aktif ? 'bg-suka-brown' : 'bg-suka-orange'}`}
                  style={{ width: `${Math.max(2, (it.total / maks) * 100)}%` }}
                />
              </div>
            </button>
          </li>
        )
      })}
      {sisa > 0 && (
        <li className="px-5 py-2.5 text-xs text-suka-gray-400">+{sisa} lainnya (lihat tabel rincian)</li>
      )}
    </ul>
  )
}

export function tanggalPendek(ymd: string) {
  return new Date(`${ymd}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: '2-digit' })
}

export function namaBulan(ym: string, panjang = false) {
  return new Date(`${ym}-01T00:00:00`).toLocaleDateString('id-ID', { month: panjang ? 'long' : 'short', year: panjang ? 'numeric' : '2-digit' })
}

export function angka(n: number) {
  return n.toLocaleString('id-ID', { maximumFractionDigits: 2 })
}
