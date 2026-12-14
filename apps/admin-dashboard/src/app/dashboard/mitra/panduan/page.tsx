'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { BookOpen, ChevronDown, Search } from 'lucide-react'
import { PageHeader } from '@/components/ui'
import { FAQ, ISTILAH, URUTAN_KELOMPOK, type ItemFaq } from '@/lib/mitra/panduanMitra'

const normal = (s: string) => s.toLowerCase().normalize('NFKD')
const slug = (s: string) => normal(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function ItemAkordion({ f, terbuka, onToggle }: { f: ItemFaq; terbuka: boolean; onToggle: () => void }) {
  const idJawab = `jawab-${f.id}`
  return (
    <div id={f.id} className="scroll-mt-24 border-b border-amber-100 last:border-b-0">
      <h3>
        <button
          type="button"
          aria-expanded={terbuka}
          aria-controls={idJawab}
          onClick={onToggle}
          className="w-full min-h-[52px] flex items-center justify-between gap-3 py-3 text-left text-sm font-semibold text-[#2A1D16] hover:text-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-lg"
        >
          {f.tanya}
          <ChevronDown aria-hidden className={`w-4 h-4 shrink-0 text-amber-600 transition-transform ${terbuka ? 'rotate-180' : ''}`} />
        </button>
      </h3>
      <div id={idJawab} hidden={!terbuka} className="pb-4 pr-2 space-y-2.5">
        <p className="text-sm leading-relaxed text-[#4A3A30]">{f.jawab}</p>
        {(f.istilahTerkait?.length || f.tautan) && (
          <div className="flex flex-wrap items-center gap-2">
            {f.istilahTerkait?.map(id => (
              <a key={id} href={`#${id}`} className="inline-flex min-h-[32px] items-center rounded-full bg-amber-50 border border-amber-200 px-3 text-xs font-medium text-amber-900 hover:bg-amber-100">
                {ISTILAH[id].nama}
              </a>
            ))}
            {f.tautan && (
              <Link href={f.tautan.href} className="inline-flex min-h-[32px] items-center rounded-full bg-[#2A1D16] px-3 text-xs font-semibold text-white hover:bg-[#3d2b20]">
                {f.tautan.label} →
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default function PanduanMitraPage() {
  const [cari, setCari] = useState('')
  const [terbuka, setTerbuka] = useState<Set<string>>(new Set())
  // Saat mencari, hasil terbuka semua; yang ditutup pengguna dicatat di sini.
  const [ditutupSaatCari, setDitutupSaatCari] = useState<Set<string>>(new Set())
  const [sorot, setSorot] = useState<string | null>(null)

  // Datang dari tombol "?" (#istilah) atau tautan FAQ (#id-faq): buka & sorot tujuannya.
  useEffect(() => {
    const ikutiHash = () => {
      const id = decodeURIComponent(window.location.hash.replace(/^#/, ''))
      if (!id) return
      if (FAQ.some(f => f.id === id)) setTerbuka(prev => new Set(prev).add(id))
      setSorot(id)
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))
    }
    ikutiHash()
    window.addEventListener('hashchange', ikutiHash)
    return () => window.removeEventListener('hashchange', ikutiHash)
  }, [])

  const hasil = useMemo(() => {
    const q = normal(cari.trim())
    return q ? FAQ.filter(f => normal(`${f.tanya} ${f.jawab}`).includes(q)) : FAQ
  }, [cari])

  const sedangCari = !!cari.trim()
  const apakahTerbuka = (id: string) => (sedangCari ? !ditutupSaatCari.has(id) : terbuka.has(id))
  const toggle = (id: string) =>
    (sedangCari ? setDitutupSaatCari : setTerbuka)(prev => {
      const s = new Set(prev)
      if (s.has(id)) s.delete(id)
      else s.add(id)
      return s
    })

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <PageHeader
        title="Panduan & FAQ"
        description="Penjelasan setiap angka di laporan laba rugi dan bagi hasil Anda, dengan bahasa sehari-hari."
      />

      <div className="relative">
        <Search aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7566]" />
        <input
          type="search"
          aria-label="Cari pertanyaan"
          placeholder="Cari pertanyaan, mis. admin fee, BEP, transfer…"
          value={cari}
          onChange={e => { setCari(e.target.value); setDitutupSaatCari(new Set()) }}
          className="w-full min-h-[48px] rounded-2xl border border-amber-200 bg-white pl-11 pr-4 text-sm text-[#2A1D16] placeholder:text-[#B09A8B] focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>

      {hasil.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-[#FAF7F2] p-6 text-center text-sm text-[#6E5A4E]">
          Tidak ketemu. Kirim pertanyaan Anda lewat{' '}
          <Link href="/dashboard/mitra/saran" className="font-semibold text-amber-700 underline">Saran & Kritik</Link>.
        </div>
      ) : (
        URUTAN_KELOMPOK.map(kelompok => {
          const items = hasil.filter(f => f.kelompok === kelompok)
          if (items.length === 0) return null
          return (
            <section key={kelompok} aria-labelledby={`kelompok-${slug(kelompok)}`} className="rounded-3xl border border-amber-200/70 bg-white px-5 sm:px-6 py-3">
              <h2 id={`kelompok-${slug(kelompok)}`} className="pt-2 pb-1 text-xs font-semibold uppercase tracking-wider text-[#8C7566]">
                {kelompok}
              </h2>
              {items.map(f => (
                <ItemAkordion key={f.id} f={f} terbuka={apakahTerbuka(f.id)} onToggle={() => toggle(f.id)} />
              ))}
            </section>
          )
        })
      )}

      <section aria-labelledby="kamus-istilah" className="rounded-3xl border border-amber-200/70 bg-[#FAF7F2] px-5 sm:px-6 py-5">
        <h2 id="kamus-istilah" className="flex items-center gap-2 text-base font-bold text-[#2A1D16] mb-1">
          <BookOpen aria-hidden className="w-4 h-4 text-amber-600" /> Kamus Istilah
        </h2>
        <p className="text-xs text-[#8C7566] mb-4">Urut sesuai alur laporan: dari uang masuk sampai bagian Anda.</p>
        <dl className="space-y-3">
          {Object.values(ISTILAH).map(i => (
            <div
              key={i.id}
              id={i.id}
              className={`scroll-mt-24 rounded-2xl border bg-white p-4 transition-colors ${sorot === i.id ? 'border-amber-500 ring-2 ring-amber-300' : 'border-amber-200/70'}`}
            >
              <dt className="text-sm font-bold text-[#2A1D16]">
                {i.nama}
                {i.namaLain && <span className="ml-2 text-xs font-normal italic text-[#8C7566]">{i.namaLain}</span>}
              </dt>
              <dd className="mt-1 space-y-1.5 text-sm leading-relaxed text-[#4A3A30]">
                <p className="font-medium">{i.artiSingkat}</p>
                <p>{i.penjelasan}</p>
                {i.contoh && <p className="text-xs text-[#6E5A4E] bg-amber-50 rounded-lg px-3 py-2">Contoh: {i.contoh}</p>}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
