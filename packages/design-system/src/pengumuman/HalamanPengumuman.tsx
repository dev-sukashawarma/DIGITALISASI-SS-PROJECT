'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Megaphone, RefreshCw } from 'lucide-react'
import { bolehBuatPengumuman, pesanGalat } from './aturan'
import { FormPengumuman } from './FormPengumuman'
import { KartuPengumuman } from './KartuPengumuman'
import type { KlienPengumuman, Pengumuman } from './klien'

const PER_HALAMAN = 20

type Saring = 'semua' | 'tampil' | 'mati'

/**
 * Halaman Pengumuman untuk dashboard web: buat pengumuman, lihat daftarnya, dan
 * pantau siapa yang sudah membaca. Dipakai app HR dan admin-dashboard.
 *
 * `role` boleh `undefined` selagi profil dimuat. Pembatasan sungguhan ada di
 * database (RPC menolak selain HR/Admin/Developer); ini hanya tampilannya.
 */
export function HalamanPengumuman({ supabase, role }: { supabase: KlienPengumuman; role: string | null | undefined }) {
  const boleh = bolehBuatPengumuman(role)
  const [daftar, setDaftar] = useState<Pengumuman[] | null>(null)
  const [adaLagi, setAdaLagi] = useState(false)
  const [memuat, setMemuat] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [saring, setSaring] = useState<Saring>('semua')
  // Muat ulang setelah kirim tidak boleh ditimpa jawaban permintaan yang lebih lama.
  const urutan = useRef(0)

  const muat = useCallback(
    async (mulai: number) => {
      const nomor = ++urutan.current
      setMemuat(true)
      setGalat(null)
      const { data, error } = await supabase.rpc('pengumuman_daftar', { p_batas: PER_HALAMAN, p_mulai: mulai })
      if (nomor !== urutan.current) return
      setMemuat(false)
      if (error) {
        setGalat(pesanGalat(error, 'Daftar pengumuman gagal dimuat.'))
        return
      }
      let baris = (data ?? []) as Pengumuman[]

      // Status kartu Beranda diambil terpisah: RPC daftar dipakai juga oleh app.
      if (baris.length) {
        const { data: status } = await supabase
          .from('pengumuman')
          .select('id, tampil_beranda, tampil_sampai')
          .in('id', baris.map((p) => p.id))
        if (nomor !== urutan.current) return
        const peta = new Map(
          ((status ?? []) as { id: string; tampil_beranda: boolean; tampil_sampai: string | null }[]).map((s) => [
            s.id,
            s,
          ]),
        )
        baris = baris.map((p) => ({
          ...p,
          tampil_beranda: peta.get(p.id)?.tampil_beranda,
          tampil_sampai: peta.get(p.id)?.tampil_sampai ?? null,
        }))
      }

      setAdaLagi(baris.length === PER_HALAMAN)
      setDaftar((lama) => {
        if (mulai === 0 || !lama) return baris
        const ada = new Set(lama.map((p) => p.id))
        return [...lama, ...baris.filter((p) => !ada.has(p.id))]
      })
    },
    [supabase],
  )

  useEffect(() => {
    if (boleh) void muat(0)
  }, [boleh, muat])

  if (role === undefined) return <p className="text-sm text-suka-gray-500">Memuat…</p>

  if (!boleh) {
    return (
      <p className="rounded-2xl border border-suka-gray-200 bg-white p-6 text-sm text-suka-gray-500">
        Halaman ini hanya untuk HR, Admin, dan Developer.
      </p>
    )
  }

  const sekarang = Date.now()
  const statusBeranda = (p: Pengumuman): Saring =>
    p.tampil_beranda === false
      ? 'mati'
      : p.tampil_sampai && new Date(p.tampil_sampai).getTime() <= sekarang
        ? 'mati'
        : 'tampil'
  const jumlah = {
    semua: daftar?.length ?? 0,
    tampil: daftar?.filter((p) => statusBeranda(p) === 'tampil').length ?? 0,
    mati: daftar?.filter((p) => statusBeranda(p) === 'mati').length ?? 0,
  }
  const tampil = (daftar ?? []).filter((p) => saring === 'semua' || statusBeranda(p) === saring)

  return (
    <div className="w-full space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-suka-brown">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-suka-orange text-suka-ink">
              <Megaphone className="h-5 w-5" />
            </span>
            Pengumuman
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm font-medium text-suka-gray-500">
            Kirim pengumuman ke karyawan lewat Suka SuperApp dan pantau siapa yang sudah membaca.
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-2 sm:gap-3">
          <Angka label="Terbit" nilai={daftar ? jumlah.semua : '–'} />
          <Angka label="Tampil di Beranda" nilai={daftar ? jumlah.tampil : '–'} />
          <Angka label="Tersembunyi" nilai={daftar ? jumlah.mati : '–'} />
        </dl>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="xl:sticky xl:top-6">
          <FormPengumuman supabase={supabase} onSelesai={() => void muat(0)} />
        </div>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-full border border-suka-gray-200 bg-white p-1" role="group" aria-label="Saring pengumuman">
              {(
                [
                  ['semua', 'Semua'],
                  ['tampil', 'Tampil di Beranda'],
                  ['mati', 'Tersembunyi'],
                ] as const
              ).map(([nilai, label]) => (
                <button
                  key={nilai}
                  type="button"
                  aria-pressed={saring === nilai}
                  onClick={() => setSaring(nilai)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    saring === nilai ? 'bg-suka-ink text-suka-cream' : 'text-suka-gray-500 hover:text-suka-ink'
                  }`}
                >
                  {label} <span className="opacity-70">{jumlah[nilai]}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={memuat}
              onClick={() => void muat(0)}
              className="flex items-center gap-1.5 rounded-full border border-suka-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-suka-gray-500 hover:text-suka-ink disabled:opacity-50"
            >
              <RefreshCw size={13} className={memuat ? 'animate-spin' : ''} /> Muat ulang
            </button>
          </div>

          {galat && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
              {galat}
            </p>
          )}

          {daftar === null ? (
            !galat && (
              <div className="space-y-3" aria-label="Memuat pengumuman…">
                {[0, 1].map((n) => (
                  <div key={n} className="h-28 animate-pulse rounded-3xl bg-white/70" />
                ))}
              </div>
            )
          ) : tampil.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-suka-gray-300 bg-white p-10 text-center">
              <Megaphone className="mx-auto h-8 w-8 text-suka-gray-300" />
              <p className="mt-2 text-sm font-semibold text-suka-gray-500">
                {daftar.length === 0 ? 'Belum ada pengumuman.' : 'Tidak ada pengumuman di saringan ini.'}
              </p>
            </div>
          ) : (
            tampil.map((p) => (
              <KartuPengumuman
                key={p.id}
                supabase={supabase}
                data={p}
                onUbah={(perubahan) =>
                  setDaftar((lama) => lama?.map((x) => (x.id === p.id ? { ...x, ...perubahan } : x)) ?? lama)
                }
              />
            ))
          )}

          {adaLagi && daftar && (
            <button
              type="button"
              disabled={memuat}
              onClick={() => void muat(daftar.length)}
              className="w-full rounded-2xl border border-suka-gray-200 bg-white py-2.5 text-sm font-bold text-suka-brown disabled:opacity-50"
            >
              {memuat ? 'Memuat…' : 'Muat lebih banyak'}
            </button>
          )}
        </section>
      </div>
    </div>
  )
}

function Angka({ label, nilai }: { label: string; nilai: number | string }) {
  return (
    <div className="min-w-[96px] rounded-2xl border border-suka-gray-200 bg-white px-4 py-2.5">
      <dt className="text-[11px] font-bold text-suka-gray-500">{label}</dt>
      <dd className="text-xl font-extrabold tabular-nums text-suka-ink">{nilai}</dd>
    </div>
  )
}
