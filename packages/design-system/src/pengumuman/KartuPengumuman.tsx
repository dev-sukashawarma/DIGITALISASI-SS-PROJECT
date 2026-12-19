'use client'

import { useState } from 'react'
import { ChevronDown, Users } from 'lucide-react'
import {
  BUCKET_PENGUMUMAN,
  galatJadwal,
  isoDariWib,
  labelRole,
  pesanGalat,
  ringkasTarget,
  waktuLengkap,
  wibDariIso,
} from './aturan'
import type { KlienPengumuman, Pembaca, Pengumuman } from './klien'

type Saring = 'semua' | 'sudah' | 'belum'

export function KartuPengumuman({
  supabase,
  data,
  onUbah,
}: {
  supabase: KlienPengumuman
  data: Pengumuman
  onUbah: (perubahan: Partial<Pengumuman>) => void
}) {
  const [draftSampai, setDraftSampai] = useState(wibDariIso(data.tampil_sampai))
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
    else onUbah({ tampil_beranda: tampil })
  }

  const simpanJadwal = async (nilai: string) => {
    const salah = galatJadwal(nilai)
    if (salah) {
      setGalatAtur(salah)
      return
    }
    const sampai = nilai ? isoDariWib(nilai) : null
    setMengatur(true)
    setGalatAtur(null)
    const { error } = await supabase.rpc('atur_jadwal_beranda', { p_id: data.id, p_sampai: sampai })
    setMengatur(false)
    if (error) {
      setGalatAtur(pesanGalat(error, 'Jadwal tampil gagal disimpan.'))
      return
    }
    setDraftSampai(nilai)
    onUbah({ tampil_sampai: sampai })
  }

  const sampaiLewat = !!data.tampil_sampai && new Date(data.tampil_sampai).getTime() <= Date.now()
  const draftBerubah = draftSampai !== wibDariIso(data.tampil_sampai)

  const sudah = (pembaca ?? []).filter((p) => p.sudah_dibaca).length
  const tampil = (pembaca ?? []).filter((p) =>
    saring === 'semua' ? true : saring === 'sudah' ? p.sudah_dibaca : !p.sudah_dibaca,
  )

  const status =
    data.tampil_beranda === undefined
      ? null
      : !data.tampil_beranda
        ? { label: 'Disembunyikan', kelas: 'bg-suka-gray-100 text-suka-gray-600' }
        : sampaiLewat
          ? { label: 'Berakhir', kelas: 'bg-suka-gray-100 text-suka-gray-600' }
          : data.tampil_sampai
            ? { label: 'Berjadwal', kelas: 'bg-amber-50 text-amber-800' }
            : { label: 'Tampil di Beranda', kelas: 'bg-emerald-50 text-emerald-800' }

  return (
    <article className="overflow-hidden rounded-3xl border border-suka-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <button type="button" onClick={balik} aria-expanded={buka} className="flex w-full items-start gap-4 p-5 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {status && <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${status.kelas}`}>{status.label}</span>}
            <span className="rounded-full bg-suka-cream px-2.5 py-0.5 text-[11px] font-bold text-suka-brown">
              Untuk: {ringkasTarget(data.target_jenis, data.target_nilai ?? [], data.target_label ?? [])}
            </span>
          </div>
          <h3 className="mt-2 text-lg font-extrabold leading-snug text-suka-ink break-words">{data.judul}</h3>
          {!buka && <p className="mt-1 line-clamp-2 break-words text-sm text-suka-gray-500">{data.isi}</p>}
          <p className="mt-2 text-xs text-suka-gray-400">
            {[data.pembuat_nama, waktuLengkap(data.diterbitkan_at)].filter(Boolean).join(' · ')}
          </p>
        </div>
        <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-suka-gray-50">
          <ChevronDown size={18} className={`text-suka-gray-500 transition-transform ${buka ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {data.tampil_beranda !== undefined && (
        <div className="grid gap-3 border-t border-suka-gray-100 bg-suka-gray-50/60 px-5 py-3.5 md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={data.tampil_beranda}
              aria-labelledby={`beranda-${data.id}`}
              disabled={mengatur}
              onClick={() => void aturBeranda()}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
                data.tampil_beranda ? 'bg-suka-orange' : 'bg-suka-gray-300'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  data.tampil_beranda ? 'translate-x-5' : ''
                }`}
              />
            </button>
            <span id={`beranda-${data.id}`} className="text-xs font-bold text-suka-ink">
              Tampil di Beranda SuperApp
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 md:justify-end">
            <label htmlFor={`sampai-${data.id}`} className="text-xs font-bold text-suka-gray-500">
              Tampil sampai (WIB)
            </label>
            <input
              id={`sampai-${data.id}`}
              type="datetime-local"
              value={draftSampai}
              disabled={mengatur}
              onChange={(e) => {
                setDraftSampai(e.target.value)
                setGalatAtur(null)
              }}
              className="rounded-xl border border-suka-gray-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-suka-orange"
            />
            {draftBerubah && (
              <button
                type="button"
                disabled={mengatur}
                onClick={() => void simpanJadwal(draftSampai)}
                className="rounded-xl bg-suka-ink px-3 py-1.5 text-xs font-bold text-suka-cream disabled:opacity-50"
              >
                Simpan
              </button>
            )}
            {data.tampil_sampai && !draftBerubah && (
              <button
                type="button"
                disabled={mengatur}
                onClick={() => void simpanJadwal('')}
                className="rounded-xl border border-suka-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-suka-gray-600 disabled:opacity-50"
              >
                Hapus batas waktu
              </button>
            )}
          </div>

          <p className="text-xs text-suka-gray-500 md:col-span-2">
            {!data.tampil_sampai
              ? 'Tampil terus sampai dimatikan.'
              : sampaiLewat
                ? `Sudah berakhir ${waktuLengkap(data.tampil_sampai)} WIB, tidak tampil lagi di Beranda.`
                : `Hilang otomatis dari Beranda ${waktuLengkap(data.tampil_sampai)} WIB.`}
          </p>
          {galatAtur && (
            <p role="alert" className="text-xs font-semibold text-red-700 md:col-span-2">
              {galatAtur}
            </p>
          )}
        </div>
      )}

      {buka && (
        <div className="grid gap-5 border-t border-suka-gray-100 p-5 lg:grid-cols-2">
          <div className="space-y-4">
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-suka-gray-800">{data.isi}</p>
            {data.gambar_path &&
              (urlGambar ? (
                <img src={urlGambar} alt="Lampiran pengumuman" className="max-h-96 rounded-2xl border border-suka-gray-200" />
              ) : (
                <p className="text-xs text-suka-gray-500">{galatGambar ? 'Gambar gagal dimuat.' : 'Memuat gambar…'}</p>
              ))}
          </div>

          <div className="space-y-3 rounded-2xl bg-suka-gray-50 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-suka-brown">
              <Users size={15} />
              {pembaca ? `Dibaca ${sudah} dari ${pembaca.length} penerima` : 'Pembaca'}
            </p>
            {pembaca && pembaca.length > 0 && (
              <div className="h-2 overflow-hidden rounded-full bg-suka-gray-200" aria-hidden="true">
                <div className="h-full rounded-full bg-emerald-600" style={{ width: `${Math.round((sudah * 100) / pembaca.length)}%` }} />
              </div>
            )}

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
                          ? 'border-suka-ink bg-suka-ink text-suka-cream'
                          : 'border-suka-gray-200 bg-white text-suka-gray-500'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <ul className="max-h-72 divide-y divide-suka-gray-100 overflow-y-auto rounded-xl bg-white">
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
