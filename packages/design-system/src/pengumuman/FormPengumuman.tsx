'use client'

import React, { useEffect, useRef, useState } from 'react'
import { ImagePlus, Megaphone, Send, X } from 'lucide-react'
import { compressImageToWebP } from '../utils/imageCompressor'
import {
  BATAS_ISI,
  BATAS_JUDUL,
  BUCKET_PENGUMUMAN,
  ROLE_TARGET,
  galatGambar,
  galatIsian,
  galatJadwal,
  galatJaringan,
  isoDariWib,
  nilaiTarget,
  pathGambar,
  pesanGalat,
  ringkasTarget,
  waktuLengkap,
  wibDariIso,
  type Isian,
  type JenisTarget,
} from './aturan'
import type { KlienPengumuman } from './klien'

const ISIAN_KOSONG: Isian = { judul: '', isi: '', jenis: 'semua', outlet: [], role: [] }
const ID_OUTLET_PLACEHOLDER = '00000000-0000-0000-0000-000000000000'
const PESAN_PUTUS =
  'Koneksi terputus. Cek daftar pengumuman dulu sebelum mengirim ulang, supaya tidak terkirim dua kali.'

const KELAS_INPUT =
  'w-full rounded-xl border border-suka-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-suka-orange focus:ring-2 focus:ring-suka-orange/20 disabled:bg-suka-gray-50'

interface Outlet {
  id: string
  name: string
}

export function FormPengumuman({
  supabase,
  onSelesai,
}: {
  supabase: KlienPengumuman
  /** Dipanggil setelah percobaan kirim yang mungkin mengubah daftar. */
  onSelesai: (terbit: boolean) => void
}) {
  const [isian, setIsian] = useState<Isian>(ISIAN_KOSONG)
  const [gambar, setGambar] = useState<File | null>(null)
  const [pratinjau, setPratinjau] = useState<string | null>(null)
  const [memproses, setMemproses] = useState(false)
  const [outlets, setOutlets] = useState<Outlet[] | null>(null)
  const [galatOutlet, setGalatOutlet] = useState(false)
  const [cariOutlet, setCariOutlet] = useState('')
  const [konfirmasi, setKonfirmasi] = useState(false)
  const [mengirim, setMengirim] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const [berhasil, setBerhasil] = useState(false)
  /** "Tampil di Beranda sampai", nilai input datetime-local (WIB); kosong = tampil terus. */
  const [sampai, setSampai] = useState('')
  const [galatTerbit, setGalatTerbit] = useState<string | null>(null)
  // Penjaga klik ganda: state React baru berubah setelah render berikutnya.
  const sedangKirim = useRef(false)
  const inputBerkas = useRef<HTMLInputElement>(null)

  const ubah = (perubahan: Partial<Isian>) => {
    setIsian((lama) => ({ ...lama, ...perubahan }))
    setGalat(null)
    setBerhasil(false)
    setGalatTerbit(null)
  }

  useEffect(() => {
    if (!gambar) {
      setPratinjau(null)
      return
    }
    const url = URL.createObjectURL(gambar)
    setPratinjau(url)
    return () => URL.revokeObjectURL(url)
  }, [gambar])

  // Jangan sampai tab ditutup di tengah pengiriman.
  useEffect(() => {
    if (!mengirim) return
    const tahan = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', tahan)
    return () => window.removeEventListener('beforeunload', tahan)
  }, [mengirim])

  const muatOutlet = async () => {
    setGalatOutlet(false)
    const { data, error } = await supabase
      .from('outlets')
      .select('id, name')
      .eq('is_active', true)
      .order('name')
    if (error) {
      setGalatOutlet(true)
      return
    }
    setOutlets(((data ?? []) as Outlet[]).filter((o) => o.id !== ID_OUTLET_PLACEHOLDER))
  }

  const pilihJenis = (jenis: JenisTarget) => {
    ubah({ jenis })
    if (jenis === 'outlet' && outlets === null) void muatOutlet()
  }

  const balik = (daftar: string[], nilai: string) =>
    daftar.includes(nilai) ? daftar.filter((v) => v !== nilai) : [...daftar, nilai]

  const pilihGambar = async (berkas: File | undefined) => {
    if (inputBerkas.current) inputBerkas.current.value = ''
    if (!berkas) return
    setGalat(null)
    setBerhasil(false)
    setMemproses(true)
    try {
      const kecil = await compressImageToWebP(berkas, 1600, 1600, 0.8)
      const salah = galatGambar(kecil)
      if (salah) setGalat(salah)
      else setGambar(kecil)
    } finally {
      setMemproses(false)
    }
  }

  const labelTarget = ringkasTarget(
    isian.jenis,
    nilaiTarget(isian),
    isian.jenis === 'outlet'
      ? (outlets ?? []).filter((o) => isian.outlet.includes(o.id)).map((o) => o.name)
      : [],
  )

  const tinjau = (e: React.FormEvent) => {
    e.preventDefault()
    const salah = galatIsian(isian) ?? galatJadwal(sampai)
    if (salah) {
      setGalat(salah)
      return
    }
    setGalat(null)
    setKonfirmasi(true)
  }

  const kirim = async () => {
    if (sedangKirim.current) return
    sedangKirim.current = true
    setKonfirmasi(false)
    setMengirim(true)
    setGalat(null)
    try {
      let gambarPath: string | null = null
      if (gambar) {
        const { data: sesi } = await supabase.auth.getUser()
        const uid: string | undefined = sesi?.user?.id
        if (!uid) {
          setGalat('Sesi berakhir. Muat ulang halaman lalu login lagi.')
          return
        }
        const path = pathGambar(uid, gambar.type, crypto.randomUUID())
        const { error } = await supabase.storage
          .from(BUCKET_PENGUMUMAN)
          .upload(path, gambar, { contentType: gambar.type, upsert: false })
        if (error) {
          setGalat('Gagal mengunggah gambar. Periksa koneksi lalu coba lagi.')
          return
        }
        gambarPath = `${BUCKET_PENGUMUMAN}/${path}`
      }

      const { data: idBaru, error } = await supabase.rpc('buat_pengumuman', {
        p_judul: isian.judul.trim(),
        p_isi: isian.isi.trim(),
        p_gambar_path: gambarPath,
        p_target_jenis: isian.jenis,
        p_target_nilai: nilaiTarget(isian),
      })
      if (error) {
        if (galatJaringan(error)) {
          setGalat(PESAN_PUTUS)
          onSelesai(false)
        } else {
          setGalat(pesanGalat(error, 'Gagal menerbitkan pengumuman. Coba lagi.'))
        }
        return
      }

      // Jadwal disimpan terpisah: RPC buat_pengumuman juga dipakai app Android.
      let jadwalGagal = false
      if (sampai && idBaru) {
        const { error: galatSimpan } = await supabase.rpc('atur_jadwal_beranda', {
          p_id: idBaru,
          p_sampai: isoDariWib(sampai),
        })
        jadwalGagal = !!galatSimpan
      }

      setIsian(ISIAN_KOSONG)
      setGambar(null)
      setSampai('')
      setBerhasil(true)
      setGalatTerbit(
        jadwalGagal ? 'Batas tampil di Beranda gagal disimpan. Atur ulang dari daftar di bawah.' : null,
      )
      onSelesai(true)
    } catch {
      setGalat(PESAN_PUTUS)
      onSelesai(false)
    } finally {
      sedangKirim.current = false
      setMengirim(false)
    }
  }

  const outletTampil = (outlets ?? []).filter((o) =>
    o.name.toLowerCase().includes(cariOutlet.trim().toLowerCase()),
  )

  const chip = (aktif: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed ${
      aktif
        ? 'bg-suka-ink text-suka-cream border-suka-ink'
        : 'bg-white text-suka-gray-600 border-suka-gray-200 hover:border-suka-gray-300'
    }`

  /** Akhir hari ke-n dari sekarang, dalam WIB, sebagai nilai input datetime-local. */
  const akhirHari = (n: number) => `${wibDariIso(new Date(Date.now() + n * 86_400_000).toISOString()).slice(0, 10)}T23:59`

  const PRESET: ReadonlyArray<[string, string]> = [
    ['Tanpa batas', ''],
    ['Hari ini', akhirHari(0)],
    ['Besok', akhirHari(1)],
    ['3 hari', akhirHari(3)],
    ['7 hari', akhirHari(7)],
  ]

  return (
    <form onSubmit={tinjau} className="overflow-hidden rounded-3xl border border-suka-gray-200 bg-white shadow-sm">
      <div className="border-b border-suka-gray-100 px-5 py-4 sm:px-6">
        <h2 className="text-base font-extrabold text-suka-brown">Buat pengumuman</h2>
        <p className="mt-0.5 text-xs text-suka-gray-500">Langsung terbit di SuperApp penerima begitu dikirim.</p>
      </div>

      <div className="space-y-6 px-5 py-5 sm:px-6">
        {berhasil && (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
            Pengumuman sudah terbit.
          </p>
        )}
        {galatTerbit && (
          <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
            {galatTerbit}
          </p>
        )}

        <section className="space-y-3">
          <Langkah nomor={1} judul="Isi" />
          <label className="block space-y-1.5">
            <span className="flex justify-between text-xs font-bold text-suka-ink">
              Judul <span className="font-medium text-suka-gray-400">{[...isian.judul].length}/{BATAS_JUDUL}</span>
            </span>
            <input
              value={isian.judul}
              onChange={(e) => ubah({ judul: e.target.value })}
              disabled={mengirim}
              placeholder="Mis. Jadwal libur akhir tahun"
              className={KELAS_INPUT}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="flex justify-between text-xs font-bold text-suka-ink">
              Isi pengumuman <span className="font-medium text-suka-gray-400">{[...isian.isi].length}/{BATAS_ISI}</span>
            </span>
            <textarea
              value={isian.isi}
              onChange={(e) => ubah({ isi: e.target.value })}
              disabled={mengirim}
              rows={5}
              placeholder="Tulis informasi yang perlu diketahui karyawan."
              className={`${KELAS_INPUT} resize-y`}
            />
          </label>

          <input ref={inputBerkas} type="file" accept="image/*" hidden onChange={(e) => void pilihGambar(e.target.files?.[0])} />
          {pratinjau ? (
            <div className="flex items-center gap-3 rounded-2xl border border-suka-gray-200 p-2.5">
              <img src={pratinjau} alt="Pratinjau gambar" className="h-16 w-16 rounded-xl object-cover" />
              <p className="min-w-0 flex-1 truncate text-sm font-semibold text-suka-gray-700">{gambar?.name || 'Gambar terpilih'}</p>
              <button
                type="button"
                disabled={mengirim}
                onClick={() => setGambar(null)}
                aria-label="Hapus gambar"
                className="rounded-full p-2 text-suka-gray-500 hover:bg-suka-gray-100"
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={mengirim || memproses}
              onClick={() => inputBerkas.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-suka-gray-300 px-4 py-3 text-sm font-bold text-suka-gray-500 hover:border-suka-orange hover:bg-suka-cream disabled:opacity-50"
            >
              <ImagePlus size={16} /> {memproses ? 'Memproses gambar…' : 'Pilih gambar (opsional)'}
            </button>
          )}
        </section>

        <fieldset className="space-y-3" disabled={mengirim}>
          <legend className="contents">
            <Langkah nomor={2} judul="Dikirim ke" />
          </legend>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['semua', 'Semua karyawan'],
                ['outlet', 'Outlet tertentu'],
                ['role', 'Role tertentu'],
              ] as const
            ).map(([nilai, label]) => (
              <button
                key={nilai}
                type="button"
                aria-pressed={isian.jenis === nilai}
                onClick={() => pilihJenis(nilai)}
                className={chip(isian.jenis === nilai)}
              >
                {label}
              </button>
            ))}
          </div>

          {isian.jenis === 'role' && (
            <div className="flex flex-wrap gap-2 rounded-2xl bg-suka-gray-50 p-3">
              {ROLE_TARGET.map((r) => (
                <button
                  key={r.nilai}
                  type="button"
                  aria-pressed={isian.role.includes(r.nilai)}
                  onClick={() => ubah({ role: balik(isian.role, r.nilai) })}
                  className={chip(isian.role.includes(r.nilai))}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}

          {isian.jenis === 'outlet' && (
            <div className="space-y-2 rounded-2xl bg-suka-gray-50 p-3">
              {galatOutlet ? (
                <p className="text-sm text-red-700">
                  Daftar outlet gagal dimuat.{' '}
                  <button type="button" onClick={() => void muatOutlet()} className="font-bold underline">
                    Coba lagi
                  </button>
                </p>
              ) : outlets === null ? (
                <p className="text-sm text-suka-gray-500">Memuat outlet…</p>
              ) : (
                <>
                  <div className="flex items-center gap-3">
                    <input
                      value={cariOutlet}
                      onChange={(e) => setCariOutlet(e.target.value)}
                      placeholder="Cari outlet"
                      aria-label="Cari outlet"
                      className={KELAS_INPUT}
                    />
                    <p className="shrink-0 text-xs font-bold text-suka-gray-500">{isian.outlet.length} dipilih</p>
                  </div>
                  <div className="grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
                    {outletTampil.map((o) => (
                      <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-sm">
                        <input
                          type="checkbox"
                          checked={isian.outlet.includes(o.id)}
                          onChange={() => ubah({ outlet: balik(isian.outlet, o.id) })}
                          className="accent-suka-orange"
                        />
                        {o.name}
                      </label>
                    ))}
                    {!outletTampil.length && <p className="text-sm text-suka-gray-500">Tidak ada outlet yang cocok.</p>}
                  </div>
                </>
              )}
            </div>
          )}
        </fieldset>

        <section className="space-y-3">
          <Langkah nomor={3} judul="Kartu di Beranda" />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Pilihan cepat lama tampil">
            {PRESET.map(([label, nilai]) => (
              <button
                key={label}
                type="button"
                disabled={mengirim}
                aria-pressed={sampai === nilai}
                onClick={() => {
                  setSampai(nilai)
                  setGalat(null)
                  setBerhasil(false)
                }}
                className={chip(sampai === nilai)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="block space-y-1.5">
            <span className="block text-xs font-bold text-suka-ink">Tampil di Beranda sampai (WIB)</span>
            <input
              type="datetime-local"
              value={sampai}
              onChange={(e) => {
                setSampai(e.target.value)
                setGalat(null)
                setBerhasil(false)
              }}
              disabled={mengirim}
              className={`${KELAS_INPUT} sm:max-w-xs`}
            />
          </label>
          <p className="text-xs text-suka-gray-500">
            {sampai
              ? `Kartu hilang dari Beranda ${waktuLengkap(isoDariWib(sampai))} WIB. Pengumuman tetap ada di daftar.`
              : 'Kartu tampil terus sampai dimatikan dari daftar di samping.'}
          </p>
        </section>

        <section className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wide text-suka-gray-400">Pratinjau di SuperApp</p>
          <PratinjauBeranda judul={isian.judul} isi={isian.isi} />
        </section>

        {galat && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            {galat}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-suka-gray-100 bg-suka-gray-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-xs text-suka-gray-500">
          Dikirim ke <strong className="text-suka-ink">{labelTarget}</strong>
        </p>
        <button
          type="submit"
          disabled={mengirim || memproses}
          className="flex items-center justify-center gap-2 rounded-2xl bg-suka-orange px-6 py-3 text-sm font-bold text-suka-ink shadow-sm transition hover:brightness-95 disabled:opacity-50"
        >
          <Send size={15} /> {mengirim ? 'Mengirim…' : 'Kirim Pengumuman'}
        </button>
      </div>

      {konfirmasi && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal="true" aria-label="Kirim pengumuman?" className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-suka-brown">Kirim pengumuman?</h3>
            <p className="text-sm text-suka-gray-500">
              Pengumuman akan dikirim ke: <strong className="text-suka-brown">{labelTarget}</strong>.{' '}
              {sampai ? (
                <>
                  Tampil di Beranda sampai <strong className="text-suka-brown">{waktuLengkap(isoDariWib(sampai))} WIB</strong>.{' '}
                </>
              ) : null}
              Pengumuman langsung terbit di SuperApp penerima dan isinya tidak bisa diubah.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setKonfirmasi(false)}
                className="flex-1 rounded-2xl bg-suka-gray-100 py-2.5 text-sm font-bold text-suka-gray-600"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void kirim()}
                className="flex-1 rounded-2xl bg-suka-orange py-2.5 text-sm font-bold text-suka-ink"
              >
                Ya, Kirim
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  )
}

function Langkah({ nomor, judul }: { nomor: number; judul: string }) {
  return (
    <p className="flex items-center gap-2 text-sm font-extrabold text-suka-brown">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-suka-cream text-xs text-suka-brown ring-1 ring-suka-orange/40">
        {nomor}
      </span>
      {judul}
    </p>
  )
}

/** Tiruan banner Beranda SuperApp (varian redesign), supaya pembuat tahu tampilannya. */
function PratinjauBeranda({ judul, isi }: { judul: string; isi: string }) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-suka-brown to-suka-ink p-5 text-suka-cream" aria-hidden="true">
      <div className="absolute -right-10 -top-14 h-40 w-40 rounded-full bg-suka-orange/30" />
      <div className="absolute -bottom-10 right-2 h-24 w-24 rounded-full bg-suka-orange/20" />
      <Megaphone className="absolute right-6 top-1/2 h-16 w-16 -translate-y-1/2 -rotate-12 text-suka-orange" />
      <div className="relative max-w-[70%] space-y-1.5">
        <span className="inline-block rounded-full bg-suka-orange px-2 py-0.5 text-[10px] font-bold tracking-wider text-suka-ink">PENGUMUMAN</span>
        <p className="line-clamp-2 break-words text-xl font-black leading-tight">{judul.trim() || 'Judul pengumuman'}</p>
        <p className="line-clamp-2 break-words text-xs opacity-85">{isi.trim() || 'Cuplikan isi pengumuman tampil di sini.'}</p>
        <span className="mt-2 inline-block rounded-full bg-suka-cream px-3 py-1 text-xs font-bold text-suka-ink">Baca selengkapnya</span>
      </div>
    </div>
  )
}
