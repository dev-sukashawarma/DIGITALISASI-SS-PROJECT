'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Megaphone, RefreshCw } from 'lucide-react'
import { bolehBuatPengumuman, pesanGalat } from './aturan'
import { FormPengumuman } from './FormPengumuman'
import { KartuPengumuman } from './KartuPengumuman'
import type { KlienPengumuman, Pengumuman } from './klien'

const PER_HALAMAN = 20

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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl sm:text-3xl font-extrabold tracking-tight text-suka-brown">
          <Megaphone className="h-7 w-7 shrink-0 text-suka-orange" /> Pengumuman
        </h1>
        <p className="mt-1 text-xs sm:text-sm font-medium text-suka-gray-500">
          Kirim pengumuman ke karyawan lewat Suka SuperApp dan pantau siapa yang sudah membaca.
        </p>
      </div>

      <FormPengumuman supabase={supabase} onSelesai={() => void muat(0)} />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-suka-brown">Sudah terbit</h2>
          <button
            type="button"
            disabled={memuat}
            onClick={() => void muat(0)}
            className="flex items-center gap-1.5 text-xs font-bold text-suka-gray-500 disabled:opacity-50"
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
          !galat && <p className="text-sm text-suka-gray-500">Memuat pengumuman…</p>
        ) : daftar.length === 0 ? (
          <p className="rounded-2xl border border-suka-gray-200 bg-white p-6 text-center text-sm text-suka-gray-500">
            Belum ada pengumuman.
          </p>
        ) : (
          daftar.map((p) => (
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
            className="w-full rounded-xl border border-suka-gray-200 bg-white py-2.5 text-sm font-bold text-suka-brown disabled:opacity-50"
          >
            {memuat ? 'Memuat…' : 'Muat lebih banyak'}
          </button>
        )}
      </section>
    </div>
  )
}
