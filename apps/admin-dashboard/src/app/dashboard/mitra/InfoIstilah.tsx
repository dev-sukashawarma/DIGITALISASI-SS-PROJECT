'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { HelpCircle } from 'lucide-react'
import { ISTILAH, type IdIstilah } from '@/lib/mitra/panduanMitra'

const LEBAR = 280

/**
 * Tombol "?" di samping istilah laporan. Ketuk → penjelasan singkat + tautan ke
 * halaman Panduan. Popover di-portal ke <body> supaya tidak terpotong kartu yang
 * ber-overflow-hidden / backdrop-blur.
 */
export function InfoIstilah({ id, gelap = false }: { id: IdIstilah; gelap?: boolean }) {
  const istilah = ISTILAH[id]
  const tombol = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [posisi, setPosisi] = useState<{ top: number; left: number } | null>(null)

  const hitungPosisi = () => {
    const r = tombol.current?.getBoundingClientRect()
    const lebarLayar = typeof window !== 'undefined' ? window.innerWidth : 1024
    const left = Math.max(8, Math.min((r?.left ?? 0) - LEBAR / 2 + (r?.width ?? 0) / 2, lebarLayar - LEBAR - 8))
    return { top: (r?.bottom ?? 0) + 6, left }
  }
  const buka = posisi !== null

  useEffect(() => {
    if (!buka) return
    panel.current?.focus()
    const tutup = (e: Event) => {
      const t = e.target as Node
      if (panel.current?.contains(t) || tombol.current?.contains(t)) return
      setPosisi(null)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setPosisi(null)
      tombol.current?.focus()
    }
    // Menggulir tidak menutup popover (di HP mudah tergulir sedikit) — cukup ikut bergeser.
    const geser = () => setPosisi(hitungPosisi())
    document.addEventListener('mousedown', tutup)
    document.addEventListener('keydown', esc)
    window.addEventListener('scroll', geser, true)
    window.addEventListener('resize', geser)
    return () => {
      document.removeEventListener('mousedown', tutup)
      document.removeEventListener('keydown', esc)
      window.removeEventListener('scroll', geser, true)
      window.removeEventListener('resize', geser)
    }
  }, [buka])

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    setPosisi(buka ? null : hitungPosisi())
  }

  return (
    <>
      <button
        ref={tombol}
        type="button"
        onClick={toggle}
        aria-label={`Apa itu ${istilah.nama}?`}
        aria-expanded={!!posisi}
        className={`relative z-10 pointer-events-auto inline-flex items-center justify-center w-11 h-11 -m-3 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
          gelap ? 'text-white/60 hover:text-white' : 'text-[#B09A8B] hover:text-amber-700'
        }`}
      >
        <HelpCircle className="w-4 h-4" aria-hidden />
      </button>
      {posisi && typeof document !== 'undefined' && createPortal(
        <div
          ref={panel}
          role="dialog"
          aria-label={istilah.nama}
          tabIndex={-1}
          style={{ position: 'fixed', top: posisi.top, left: posisi.left, width: LEBAR }}
          className="z-[60] rounded-2xl border border-amber-200 bg-white p-4 shadow-xl text-left animate-fade-in focus:outline-none"
          onClick={e => e.stopPropagation()}
          onKeyDown={e => {
            // Jangan sampai ke kartu/modal induk (React meneruskan event lewat portal).
            e.stopPropagation()
            if (e.key === 'Escape') { setPosisi(null); tombol.current?.focus() }
          }}
        >
          <p className="text-sm font-bold text-[#2A1D16]">{istilah.nama}</p>
          {istilah.namaLain && <p className="text-xs text-[#8C7566] italic">{istilah.namaLain}</p>}
          <p className="mt-1.5 text-xs leading-relaxed text-[#4A3A30] normal-case tracking-normal font-normal">{istilah.artiSingkat}</p>
          <Link
            href={`/dashboard/mitra/panduan#${istilah.id}`}
            className="mt-2.5 inline-flex min-h-[44px] items-center text-xs font-semibold text-amber-700 hover:text-amber-900"
          >
            Baca selengkapnya →
          </Link>
        </div>,
        document.body,
      )}
    </>
  )
}
