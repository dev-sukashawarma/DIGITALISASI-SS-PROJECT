'use client'

import { useState } from 'react'
import { ChevronDown, Users } from 'lucide-react'
import { BUCKET_PENGUMUMAN, labelRole, pesanGalat, ringkasTarget, waktuLengkap } from './aturan'
import type { KlienPengumuman, Pembaca, Pengumuman } from './klien'

type Saring = 'semua' | 'sudah' | 'belum'

export function KartuPengumuman({
  supabase,
  data,
  onTampilBeranda,
}: {
  supabase: KlienPengumuman
  data: Pengumuman
  onTampilBeranda: (tampil: boolean) => void
}) {
  const [buka, setBuka] = useState(false)
  const [mengatur, setMengatur] = useState(false)
  const [galatAtur, setGalatAtur] = useState<string | null>(null)
  const [urlGambar, setUrlGambar] = useState<string | null>(null)
  const [galatGambar, setGalatGambar] = useState(false)
  const [pembaca, setPembaca] = useState<Pembaca[] | null>(null)
  const [galatPembaca, setGalatPembaca] = useState<string | null>(null)
  const [saring, setSaring] = useState<Saring>('semua')

  // Daftar pembaca diambil ulang tiap kali kartu dibuka: angkanya terus berubah.
  const muatPembaca = async () => {
    setGalatPembaca(null)
    const { data: baris, error } = await supabase.rpc('pengumuman_pembaca', { p_id: data.id })
    if (error) setGalatPembaca(pesanGalat(error, 'Daftar pembaca gagal dimuat.'))
    else setPembaca((baris ?? []) as Pembaca[])
  }

  const muatGambar = async () => {
    if (!data.gambar_path) return
    setGalatGambar(false)
    const objek = data.gambar_path.replace(`${BUCKET_PENGUMUMAN}/`, '')
    const { data: hasil, error } = await supabase.storage.from(BUCKET_PENGUMUMAN).createSignedUrl(objek, 3600)
    if (error || !hasil?.signedUrl) setGalatGambar(true)
    else setUrlGambar(hasil.signedUrl)
  }

  const balik = () => {
    if (!buka) {
      void muatPembaca()
      void muatGambar()
    }
    setBuka(!buka)
  }

  const aturBeranda = async () => {
    const tampil = !data.tampil_beranda
    setMengatur(true)
    setGalatAtur(null)
    const { error } = await supabase.rpc('atur_pengumuman_beranda', { p_id: data.id, p_tampil: tampil })
    setMengatur(false)
    if (error) setGalatAtur(pesanGalat(error, 'Pengaturan kartu gagal disimpan.'))
    else onTampilBeranda(tampil)
  }

  const sudah = (pembaca ?? []).filter((p) => p.sudah_dibaca).length
  const tampil = (pembaca ?? []).filter((p) =>
    saring === 'semua' ? true : saring === 'sudah' ? p.sudah_dibaca : !p.sudah_dibaca,
  )

  return (
    <article className="rounded-2xl border border-suka-gray-200 bg-white shadow-sm">
      <button type="button" onClick={balik} aria-expanded={buka} className="flex w-full items-start gap-3 p-4 text-left">
        <div className="min-w-0 flex-1">
          <h3 className="font-extrabold text-suka-brown break-words">{data.judul}</h3>
          <p className="mt-0.5 text-xs text-suka-gray-500">
            {[data.pembuat_nama, waktuLengkap(data.diterbitkan_at)].filter(Boolean).join(' · ')}
          </p>
          <p className="mt-1 text-xs font-bold text-suka-gray-500">
            Untuk: {ringkasTarget(data.target_jenis, data.target_nilai ?? [], data.target_label ?? [])}
          </p>
        </div>
        <ChevronDown size={18} className={`shrink-0 text-suka-gray-400 transition-transform ${buka ? 'rotate-180' : ''}`} />
      </button>

      {data.tampil_beranda !== undefined && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-suka-gray-100 px-4 py-2.5">
          <span id={`beranda-${data.id}`} className="text-xs font-bold text-suka-gray-500">
            Tampil di Beranda SuperApp
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={data.tampil_beranda}
            aria-labelledby={`beranda-${data.id}`}
            disabled={mengatur}
            onClick={() => void aturBeranda()}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
              data.tampil_beranda ? 'bg-suka-orange' : 'bg-suka-gray-200'
            }`}
          >
            <span
              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                data.tampil_beranda ? 'translate-x-5' : ''
              }`}
            />
          </button>
          {galatAtur && (
            <p role="alert" className="w-full text-xs font-semibold text-red-700">
              {galatAtur}
            </p>
          )}
        </div>
      )}

      {buka && (
        <div className="space-y-4 border-t border-suka-gray-100 p-4">
          <p className="whitespace-pre-wrap break-words text-sm">{data.isi}</p>

          {data.gambar_path &&
            (urlGambar ? (
              <img src={urlGambar} alt="Lampiran pengumuman" className="max-h-96 rounded-xl border border-suka-gray-200" />
            ) : (
              <p className="text-xs text-suka-gray-500">{galatGambar ? 'Gambar gagal dimuat.' : 'Memuat gambar…'}</p>
            ))}

          <div className="space-y-2 rounded-xl bg-suka-gray-50 p-3">
            <p className="flex items-center gap-2 text-sm font-bold text-suka-brown">
              <Users size={15} />
              {pembaca ? `Dibaca ${sudah} dari ${pembaca.length} penerima` : 'Pembaca'}
            </p>

            {galatPembaca ? (
              <p className="text-sm text-red-700">
                {galatPembaca}{' '}
                <button type="button" onClick={() => void muatPembaca()} className="font-bold underline">
                  Coba lagi
                </button>
              </p>
            ) : !pembaca ? (
              <p className="text-sm text-suka-gray-500">Memuat daftar pembaca…</p>
            ) : (
              <>
                <div className="flex gap-2">
                  {(
                    [
                      ['semua', 'Semua'],
                      ['sudah', 'Sudah baca'],
                      ['belum', 'Belum baca'],
                    ] as const
                  ).map(([nilai, label]) => (
                    <button
                      key={nilai}
                      type="button"
                      aria-pressed={saring === nilai}
                      onClick={() => setSaring(nilai)}
                      className={`rounded-full border px-3 py-1 text-xs font-bold ${
                        saring === nilai
                          ? 'border-suka-orange bg-suka-orange text-white'
                          : 'border-suka-gray-200 bg-white text-suka-gray-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <ul className="max-h-72 divide-y divide-suka-gray-100 overflow-y-auto rounded-lg bg-white">
                  {tampil.map((p) => (
                    <li key={p.staff_id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{p.nama || 'Tanpa nama'}</p>
                        <p className="truncate text-xs text-suka-gray-500">
                          {[labelRole(p.role), p.outlet_nama].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <p className={`shrink-0 text-right text-xs font-bold ${p.sudah_dibaca ? 'text-emerald-700' : 'text-suka-gray-400'}`}>
                        {p.sudah_dibaca ? waktuLengkap(p.dibaca_at) || 'Sudah baca' : 'Belum baca'}
                      </p>
                    </li>
                  ))}
                  {!tampil.length && <li className="px-3 py-3 text-sm text-suka-gray-500">Tidak ada.</li>}
                </ul>
              </>
            )}
          </div>
        </div>
      )}
    </article>
  )
}
