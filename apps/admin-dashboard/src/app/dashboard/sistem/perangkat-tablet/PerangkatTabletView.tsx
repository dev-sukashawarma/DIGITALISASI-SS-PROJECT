'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  BatteryCharging,
  BatteryMedium,
  Check,
  ClipboardCopy,
  Download,
  HardDrive,
  History,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Send,
  Tablet,
  Wifi,
  X,
  Zap,
} from 'lucide-react'
import {
  useDetailPerangkat,
  useKelolaPerangkat,
  useKirimPerintah,
  usePerangkatTablet,
} from '@/hooks/usePerangkatTablet'
import {
  LABEL_PERINTAH,
  LABEL_STATUS_PERINTAH,
  alasanTingkat,
  hitungTingkat,
  instruksiIzinInstal,
  kelompokkanPerOutlet,
  labelUpdateState,
  namaTampilan,
  ringkasVersi,
  tertinggalVersi,
  waktuRelatif,
  type JenisPerintah,
  type Perangkat,
  type StatusPerangkat,
  type Tingkat,
} from '@/lib/perangkatTablet/perangkatTablet'

const GAYA_TINGKAT: Record<Tingkat, { titik: string; teks: string; latar: string; label: string }> = {
  merah: { titik: 'bg-red-500', teks: 'text-red-700', latar: 'bg-red-50 border-red-200', label: 'Bermasalah' },
  kuning: { titik: 'bg-amber-400', teks: 'text-amber-700', latar: 'bg-amber-50 border-amber-200', label: 'Perlu perhatian' },
  hijau: { titik: 'bg-emerald-500', teks: 'text-emerald-700', latar: 'bg-emerald-50 border-emerald-200', label: 'Sehat' },
  abu: { titik: 'bg-gray-300', teks: 'text-gray-500', latar: 'bg-gray-50 border-gray-200', label: 'Pensiun / hilang' },
}

const AKSI: JenisPerintah[] = ['cek_update', 'ulangi_unduh', 'pasang_sekarang', 'minta_lapor']

const KETERANGAN_AKSI: Record<JenisPerintah, string> = {
  cek_update: 'Tablet mengecek update ke server sekarang juga.',
  ulangi_unduh: 'Hapus unduhan gagal lalu unduh ulang APK penuh (bukan patch).',
  pasang_sekarang: 'Pasang update yang sudah terunduh. Tetap menunggu kasir tidak memegang pesanan.',
  minta_lapor: 'Tablet mengirim kondisi terbarunya sekarang.',
}

function TitikTingkat({ tingkat }: { tingkat: Tingkat }) {
  return <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${GAYA_TINGKAT[tingkat].titik}`} />
}

function formatMb(mb: number | null): string {
  if (mb == null) return '—'
  return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`
}

function formatTanggal(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function PerangkatTabletView() {
  const { data, isLoading, error, refetch, isFetching } = usePerangkatTablet()
  const kirim = useKirimPerintah()
  const [cari, setCari] = useState('')
  const [filter, setFilter] = useState<Tingkat | 'semua'>('semua')
  const [dipilih, setDipilih] = useState<string | null>(null)
  const [konfirmasiMassal, setKonfirmasiMassal] = useState<JenisPerintah | null>(null)

  const perangkat = useMemo(() => data?.perangkat ?? [], [data])
  const terbaru = data?.versi_terbaru?.version_code ?? null
  const jumlah = useMemo(() => hitungTingkat(perangkat), [perangkat])
  const versi = useMemo(() => ringkasVersi(perangkat), [perangkat])

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase()
    return perangkat.filter((p) => {
      if (filter !== 'semua' && p.tingkat !== filter) return false
      if (!q) return true
      return [p.outlet_nama, p.nama_tablet, p.model, p.device_id, p.staff_nama, p.staff_username, p.versi_name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [perangkat, cari, filter])

  const kelompok = useMemo(() => kelompokkanPerOutlet(tersaring), [tersaring])
  const perangkatDipilih = perangkat.find((p) => p.device_id === dipilih) ?? null

  const tertinggal = perangkat.filter(
    (p) => p.status === 'aktif' && terbaru != null && p.versi_code != null && p.versi_code < terbaru,
  )
  const aktif = perangkat.filter((p) => p.status === 'aktif')

  const kirimPerintah = async (deviceIds: string[], jenis: JenisPerintah) => {
    if (deviceIds.length === 0) {
      toast.info('Tidak ada tablet yang dituju')
      return
    }
    try {
      const n = await kirim.mutateAsync({ deviceIds, jenis })
      toast.success(`${LABEL_PERINTAH[jenis]} dikirim ke ${n} tablet`, {
        description: 'Tablet yang offline menjalankannya saat online lagi (berlaku 24 jam).',
      })
    } catch (e) {
      toast.error('Gagal mengirim perintah', { description: e instanceof Error ? e.message : String(e) })
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-gray-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-xl rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        Gagal memuat data perangkat: {error instanceof Error ? error.message : String(error)}
      </div>
    )
  }

  return (
    <div className="w-full space-y-5 pb-10">
      {/* Kepala */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 pb-5">
        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-gray-200 bg-white p-2.5 shadow-sm">
            <Tablet className="h-6 w-6 text-[#4A1713]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Perangkat Tablet</h1>
            <p className="text-sm text-gray-500">Versi & kondisi tablet POS di setiap outlet</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
            <span className="text-gray-500">Versi terbaru </span>
            <span className="font-bold text-gray-900">
              {data?.versi_terbaru?.version_name ? `v${data.versi_terbaru.version_name}` : '—'}
            </span>
            {terbaru != null && <span className="text-gray-400"> ({terbaru})</span>}
            {data?.versi_terbaru?.updated_at && (
              <span className="text-gray-400"> · dirilis {waktuRelatif(data.versi_terbaru.updated_at)}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-lg border border-gray-200 bg-white p-2 text-gray-500 transition hover:bg-gray-50 active:scale-95"
            aria-label="Muat ulang"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {perangkat.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <Tablet className="mx-auto h-10 w-10 text-gray-300" />
          <p className="mt-3 font-semibold text-gray-700">Belum ada tablet yang melapor</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
            Tablet mulai muncul di sini satu per satu setelah memasang versi aplikasi POS yang memuat laporan perangkat dan
            dibuka oleh akun yang login.
          </p>
        </div>
      ) : (
        <>
          {/* Ringkasan + sebaran versi dalam satu baris */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.6fr)]">
            {(['merah', 'kuning', 'hijau', 'abu'] as Tingkat[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilter(filter === t ? 'semua' : t)}
                className={`rounded-xl border px-4 py-3 text-left transition active:scale-[0.98] ${
                  filter === t ? `${GAYA_TINGKAT[t].latar} ring-2 ring-offset-1 ring-gray-300` : 'border-gray-200 bg-white hover:bg-gray-50'
                }`}
              >
                <div
                  className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wide ${
                    filter === t ? GAYA_TINGKAT[t].teks : 'text-gray-500'
                  }`}
                >
                  <TitikTingkat tingkat={t} />
                  {GAYA_TINGKAT[t].label}
                </div>
                <div className={`mt-1 text-2xl font-bold tabular-nums ${jumlah[t] > 0 ? GAYA_TINGKAT[t].teks : 'text-gray-300'}`}>
                  {jumlah[t]}
                </div>
              </button>
            ))}

          <div className="col-span-2 rounded-xl border border-gray-200 bg-white px-4 py-3 md:col-span-4 xl:col-span-1">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Sebaran versi (tablet aktif)</div>
            <div className="flex flex-wrap gap-2">
              {versi.map((v) => {
                const selisih = tertinggalVersi(v.code, terbaru)
                const gaya =
                  selisih == null ? 'border-gray-200 text-gray-600' : selisih === 0 ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : selisih === 1 ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-red-200 bg-red-50 text-red-800'
                return (
                  <span key={`${v.code}`} className={`rounded-lg border px-2.5 py-1 text-sm ${gaya}`}>
                    <span className="font-bold">v{v.versi}</span>
                    <span className="opacity-70"> · {v.jumlah} tablet</span>
                  </span>
                )
              })}
            </div>
          </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari outlet, nama tablet, model, akun…"
                className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-gray-400"
              />
            </div>
            {konfirmasiMassal ? (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm text-amber-900">
                <span>
                  {LABEL_PERINTAH[konfirmasiMassal]} ke{' '}
                  {konfirmasiMassal === 'cek_update' ? `${tertinggal.length} tablet tertinggal` : `${aktif.length} tablet aktif`}?
                </span>
                <button
                  type="button"
                  disabled={kirim.isPending}
                  onClick={async () => {
                    const ids = (konfirmasiMassal === 'cek_update' ? tertinggal : aktif).map((p) => p.device_id)
                    await kirimPerintah(ids, konfirmasiMassal)
                    setKonfirmasiMassal(null)
                  }}
                  className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  Kirim
                </button>
                <button type="button" onClick={() => setKonfirmasiMassal(null)} className="px-1 text-amber-700 hover:text-amber-900">
                  Batal
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setKonfirmasiMassal('cek_update')}
                  disabled={tertinggal.length === 0}
                  className="flex items-center gap-2 rounded-lg bg-[#4A1713] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#5c1f1a] active:scale-95 disabled:opacity-40"
                >
                  <Download className="h-4 w-4" />
                  Cek update semua yang tertinggal ({tertinggal.length})
                </button>
                <button
                  type="button"
                  onClick={() => setKonfirmasiMassal('minta_lapor')}
                  className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 active:scale-95"
                >
                  <Send className="h-4 w-4" />
                  Minta semua lapor
                </button>
              </>
            )}
          </div>

          {/* Per outlet */}
          {kelompok.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-500">Tidak ada tablet yang cocok dengan filter.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 text-sm">
                <span className="font-semibold text-gray-900">
                  {kelompok.length} outlet · {tersaring.length} tablet
                </span>
                <span className="text-xs text-gray-500">Klik baris untuk detail & perintah</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1080px] table-fixed text-sm">
                  <colgroup>
                    <col className="w-[19%]" />
                    <col className="w-[15%]" />
                    <col className="w-[8%]" />
                    <col className="w-[13%]" />
                    <col className="w-[14%]" />
                    <col className="w-[7%]" />
                    <col className="w-[9%]" />
                    <col className="w-[7%]" />
                    <col className="w-[8%]" />
                  </colgroup>
                  <thead className="bg-gray-50/80">
                    <tr className="text-left text-[11px] uppercase tracking-wide text-gray-500">
                      <th className="px-4 py-2.5 font-semibold">Outlet</th>
                      <th className="px-3 py-2.5 font-semibold">Tablet</th>
                      <th className="px-3 py-2.5 font-semibold">Versi</th>
                      <th className="px-3 py-2.5 font-semibold">Update</th>
                      <th className="px-3 py-2.5 font-semibold">Akun</th>
                      <th className="px-3 py-2.5 font-semibold">Baterai</th>
                      <th className="px-3 py-2.5 font-semibold">Printer</th>
                      <th className="px-3 py-2.5 text-right font-semibold">Offline</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Lapor</th>
                    </tr>
                  </thead>
                  {kelompok.map((k) => (
                    <tbody key={k.outletId ?? 'tanpa'} className="group/outlet border-t border-gray-200">
                      {k.perangkat.map((p, i) => (
                        <BarisPerangkat
                          key={p.device_id}
                          p={p}
                          terbaru={terbaru}
                          onPilih={() => setDipilih(p.device_id)}
                          aktif={dipilih === p.device_id}
                          outlet={
                            i === 0
                              ? {
                                  nama: k.outletNama,
                                  tingkat: k.tingkat,
                                  jumlah: k.perangkat.length,
                                  sedangKirim: kirim.isPending,
                                  onCekUpdate: () =>
                                    kirimPerintah(
                                      k.perangkat.filter((x) => x.status === 'aktif').map((x) => x.device_id),
                                      'cek_update',
                                    ),
                                }
                              : undefined
                          }
                        />
                      ))}
                    </tbody>
                  ))}
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {perangkatDipilih && (
        <PanelDetail
          p={perangkatDipilih}
          terbaru={terbaru}
          onTutup={() => setDipilih(null)}
          onKirim={(jenis) => kirimPerintah([perangkatDipilih.device_id], jenis)}
          sedangKirim={kirim.isPending}
        />
      )}
    </div>
  )
}

function BarisPerangkat({
  p,
  terbaru,
  onPilih,
  aktif,
  outlet,
}: {
  p: Perangkat
  terbaru: number | null
  onPilih: () => void
  aktif: boolean
  /** Diisi hanya pada baris pertama tiap outlet: sel outlet memakai rowSpan. */
  outlet?: { nama: string; tingkat: Tingkat; jumlah: number; sedangKirim: boolean; onCekUpdate: () => void }
}) {
  const selisih = tertinggalVersi(p.versi_code, terbaru)
  const stateBuruk = p.update_state === 'FAILED' || p.update_state === 'AWAITING_USER_ACTION'
  const akun = p.sedang_login ? (p.staff_nama ?? p.staff_username ?? '—') : null
  return (
    <tr
      onClick={onPilih}
      className={`cursor-pointer border-t border-gray-100 transition first:border-t-0 ${aktif ? 'bg-amber-50/60' : 'hover:bg-gray-50'} ${p.status !== 'aktif' ? 'opacity-60' : ''}`}
    >
      {outlet && (
        <td
          rowSpan={outlet.jumlah}
          onClick={(e) => e.stopPropagation()}
          className="cursor-default border-r border-gray-100 bg-white px-4 py-2.5 align-top"
        >
          <div className="flex items-start gap-2">
            <span className="mt-1.5">
              <TitikTingkat tingkat={outlet.tingkat} />
            </span>
            <div className="min-w-0">
              <div className="truncate font-semibold text-gray-900" title={outlet.nama}>
                {outlet.nama}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-gray-500">
                <span>{outlet.jumlah} tablet</span>
                <button
                  type="button"
                  disabled={outlet.sedangKirim}
                  onClick={outlet.onCekUpdate}
                  className="inline-flex items-center gap-1 rounded px-1 font-semibold text-gray-400 transition hover:bg-gray-100 hover:text-gray-900 disabled:opacity-40"
                  title="Kirim perintah cek update ke semua tablet aktif di outlet ini"
                >
                  <Download className="h-3 w-3" />
                  Cek update
                </button>
              </div>
            </div>
          </div>
        </td>
      )}
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          <TitikTingkat tingkat={p.tingkat} />
          <div className="min-w-0">
            <div className="truncate font-semibold text-gray-900">{namaTampilan(p)}</div>
            <div className="truncate text-xs text-gray-500">
              {p.mode === 'kiosk' ? 'Kiosk' : 'Kasir'} · Android {p.android_versi ?? '?'}
              {p.status !== 'aktif' && <span className="ml-1 font-semibold uppercase">· {p.status}</span>}
            </div>
          </div>
        </div>
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        <span className="font-semibold text-gray-900">v{p.versi_name ?? '?'}</span>
        {selisih != null && selisih > 0 && (
          <span className={`ml-1.5 text-xs font-semibold ${selisih >= 2 ? 'text-red-600' : 'text-amber-600'}`}>−{selisih}</span>
        )}
      </td>
      <td className={`px-3 py-2.5 text-xs ${stateBuruk ? 'font-semibold text-red-600' : 'text-gray-600'}`}>
        {labelUpdateState(p)}
        {p.perintah_tertunda > 0 && <div className="text-[11px] font-normal text-blue-600">{p.perintah_tertunda} perintah menunggu</div>}
      </td>
      <td className="px-3 py-2.5 text-xs text-gray-600">
        {akun != null ? (
          <div className="truncate" title={akun}>
            {akun}
          </div>
        ) : (
          <span className="text-gray-400">Logout {waktuRelatif(p.logout_pada)}</span>
        )}
      </td>
      <td className="px-3 py-2.5 text-xs whitespace-nowrap">
        {p.baterai_persen == null ? (
          '—'
        ) : (
          <span className={`flex items-center gap-1 ${p.baterai_persen <= 20 && !p.sedang_dicas ? 'font-semibold text-red-600' : 'text-gray-600'}`}>
            {p.sedang_dicas ? <BatteryCharging className="h-3.5 w-3.5" /> : <BatteryMedium className="h-3.5 w-3.5" />}
            {p.baterai_persen}%
          </span>
        )}
      </td>
      <td className="px-3 py-2.5 text-xs">
        {p.printer_nama ? (
          <div
            className={`truncate ${p.printer_terhubung ? 'text-gray-600' : 'font-semibold text-red-600'}`}
            title={p.printer_nama}
          >
            {p.printer_terhubung ? '' : 'Putus · '}
            {p.printer_nama}
          </div>
        ) : (
          <span className="text-gray-400">—</span>
        )}
      </td>
      <td
        className={`px-3 py-2.5 text-right text-xs tabular-nums ${p.order_offline_tertunda ? 'font-semibold text-amber-700' : 'text-gray-400'}`}
      >
        {p.order_offline_tertunda ?? 0}
      </td>
      <td className="px-4 py-2.5 text-right text-xs whitespace-nowrap text-gray-500">{waktuRelatif(p.terakhir_lapor)}</td>
    </tr>
  )
}

function Info({ label, nilai, buruk }: { label: string; nilai: React.ReactNode; buruk?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className={`text-right ${buruk ? 'font-semibold text-red-600' : 'text-gray-900'}`}>{nilai ?? '—'}</span>
    </div>
  )
}

function Bagian({ judul, ikon, children }: { judul: string; ikon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-gray-100 px-5 py-4">
      <h3 className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
        {ikon}
        {judul}
      </h3>
      {children}
    </section>
  )
}

function PanelDetail({
  p,
  terbaru,
  onTutup,
  onKirim,
  sedangKirim,
}: {
  p: Perangkat
  terbaru: number | null
  onTutup: () => void
  onKirim: (jenis: JenisPerintah) => void
  sedangKirim: boolean
}) {
  const { data: detail, isLoading } = useDetailPerangkat(p.device_id)
  const kelola = useKelolaPerangkat()
  const [nama, setNama] = useState(p.nama_tablet ?? '')
  const [status, setStatus] = useState<StatusPerangkat>(p.status)
  const [catatan, setCatatan] = useState(p.catatan ?? '')
  const [tersalin, setTersalin] = useState(false)
  const alasan = alasanTingkat(p, terbaru)
  const selisihJam = p.selisih_jam_detik
  const jamMelenceng = selisihJam != null && Math.abs(selisihJam) > 120
  const berubah = nama !== (p.nama_tablet ?? '') || status !== p.status || catatan !== (p.catatan ?? '')

  const simpan = async () => {
    try {
      await kelola.mutateAsync({ deviceId: p.device_id, namaTablet: nama, status, catatan })
      toast.success('Data tablet disimpan')
    } catch (e) {
      toast.error('Gagal menyimpan', { description: e instanceof Error ? e.message : String(e) })
    }
  }

  const salinInstruksi = async () => {
    await navigator.clipboard.writeText(instruksiIzinInstal(p))
    setTersalin(true)
    setTimeout(() => setTersalin(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/20" onClick={onTutup}>
      <aside
        className="h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Detail ${namaTampilan(p)}`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-gray-100 bg-white px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <TitikTingkat tingkat={p.tingkat} />
              <h2 className="text-lg font-bold text-gray-900">{namaTampilan(p)}</h2>
            </div>
            <p className="text-sm text-gray-500">{p.outlet_nama ?? 'Tanpa outlet'}</p>
          </div>
          <button type="button" onClick={onTutup} className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100" aria-label="Tutup">
            <X className="h-5 w-5" />
          </button>
        </div>

        {alasan.length > 0 && (
          <div className={`mx-5 mt-4 rounded-lg border px-3 py-2 text-sm ${GAYA_TINGKAT[p.tingkat].latar} ${GAYA_TINGKAT[p.tingkat].teks}`}>
            {alasan.map((a) => (
              <div key={a} className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {a}
              </div>
            ))}
          </div>
        )}

        {/* Aksi */}
        <div className="px-5 py-4">
          <div className="grid grid-cols-2 gap-2">
            {AKSI.map((jenis) => (
              <button
                key={jenis}
                type="button"
                title={KETERANGAN_AKSI[jenis]}
                disabled={sedangKirim || p.status !== 'aktif'}
                onClick={() => onKirim(jenis)}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 active:scale-95 disabled:opacity-40"
              >
                {jenis === 'pasang_sekarang' ? <Zap className="h-4 w-4" /> : jenis === 'minta_lapor' ? <Send className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                {LABEL_PERINTAH[jenis]}
              </button>
            ))}
          </div>
          {p.status !== 'aktif' && <p className="mt-2 text-xs text-gray-500">Perintah nonaktif: tablet ditandai {p.status}.</p>}
          {(p.order_offline_tertunda ?? 0) > 0 && (
            <p className="mt-2 text-xs text-amber-700">
              Ada {p.order_offline_tertunda} order offline belum terkirim. Order tetap aman di tablet, tapi sebaiknya tunggu
              internet pulih sebelum &quot;Pasang sekarang&quot;.
            </p>
          )}
          {p.update_state === 'AWAITING_USER_ACTION' && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-semibold">Izin instal tidak bisa diberikan dari jauh.</p>
              <pre className="mt-1 whitespace-pre-wrap font-sans">{instruksiIzinInstal(p)}</pre>
              <button
                type="button"
                onClick={salinInstruksi}
                className="mt-2 flex items-center gap-1.5 rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
              >
                {tersalin ? <Check className="h-3.5 w-3.5" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
                {tersalin ? 'Tersalin' : 'Salin untuk leader'}
              </button>
            </div>
          )}
        </div>

        <Bagian judul="Aplikasi" ikon={<Download className="h-3.5 w-3.5" />}>
          <Info label="Versi" nilai={`v${p.versi_name ?? '?'} (${p.versi_code ?? '?'})`} buruk={(tertinggalVersi(p.versi_code, terbaru) ?? 0) >= 2} />
          <Info label="State update" nilai={labelUpdateState(p)} buruk={p.update_state === 'FAILED' || p.update_state === 'AWAITING_USER_ACTION'} />
          <Info label="Sejak" nilai={formatTanggal(p.update_state_sejak)} />
          {p.update_target_code != null && <Info label="Target" nilai={p.update_target_code} />}
          {p.update_error && <Info label="Error terakhir" nilai={p.update_error} buruk />}
          <Info label="Izin instal" nilai={p.izin_instal == null ? '—' : p.izin_instal ? 'Sudah' : 'Belum'} buruk={p.izin_instal === false} />
        </Bagian>

        <Bagian judul="Sesi" ikon={<Tablet className="h-3.5 w-3.5" />}>
          <Info label="Mode" nilai={p.mode === 'kiosk' ? 'Kiosk' : p.mode === 'kasir' ? 'Kasir' : '—'} />
          <Info label="Akun" nilai={p.staff_nama ? `${p.staff_nama}${p.staff_username ? ` (@${p.staff_username})` : ''}` : '—'} />
          <Info label="Status login" nilai={p.sedang_login ? 'Sedang login' : `Logout ${formatTanggal(p.logout_pada)}`} />
          <Info label="Terakhir lapor" nilai={`${formatTanggal(p.terakhir_lapor)} (${waktuRelatif(p.terakhir_lapor)})`} />
          <Info label="Pertama terlihat" nilai={formatTanggal(p.pertama_lapor)} />
        </Bagian>

        <Bagian judul="Kesehatan tablet" ikon={<HardDrive className="h-3.5 w-3.5" />}>
          <Info
            label="Baterai"
            nilai={p.baterai_persen == null ? '—' : `${p.baterai_persen}%${p.sedang_dicas ? ' · dicas' : ''}`}
            buruk={p.baterai_persen != null && p.baterai_persen <= 20 && !p.sedang_dicas}
          />
          <Info
            label="Penyimpanan sisa"
            nilai={`${formatMb(p.penyimpanan_sisa_mb)} dari ${formatMb(p.penyimpanan_total_mb)}`}
            buruk={p.penyimpanan_sisa_mb != null && p.penyimpanan_sisa_mb < 500}
          />
          <Info
            label="Printer"
            nilai={p.printer_nama ? `${p.printer_nama} · ${p.printer_terhubung ? 'terhubung' : 'terputus'}` : 'Tidak ada'}
            buruk={Boolean(p.printer_nama) && !p.printer_terhubung}
          />
          <Info label="Jaringan" nilai={p.jaringan ? `${p.jaringan}${p.wifi_nama ? ` · ${p.wifi_nama}` : ''}` : '—'} />
          <Info
            label="Jam tablet"
            nilai={selisihJam == null ? '—' : jamMelenceng ? `Melenceng ${Math.round(selisihJam / 60)} menit` : 'Sesuai'}
            buruk={jamMelenceng}
          />
          <Info label="Order offline tertunda" nilai={p.order_offline_tertunda ?? 0} buruk={(p.order_offline_tertunda ?? 0) > 0} />
        </Bagian>

        <Bagian judul="Perangkat" ikon={<Printer className="h-3.5 w-3.5" />}>
          <Info label="Model" nilai={[p.pabrikan, p.model].filter(Boolean).join(' ') || '—'} />
          <Info label="Android" nilai={p.android_versi ? `${p.android_versi} (SDK ${p.android_sdk ?? '?'})` : '—'} />
          <Info label="ID perangkat" nilai={<code className="text-xs">{p.device_id}</code>} />
        </Bagian>

        <Bagian judul="Kelola" ikon={<Wifi className="h-3.5 w-3.5" />}>
          <div className="space-y-2 pt-1">
            <input
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama tablet, mis. Tablet Kasir 1"
              maxLength={60}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusPerangkat)}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
            >
              <option value="aktif">Aktif</option>
              <option value="pensiun">Pensiun (tidak dipakai lagi)</option>
              <option value="hilang">Hilang</option>
            </select>
            <textarea
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan (opsional)"
              maxLength={500}
              rows={2}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-gray-400"
            />
            <button
              type="button"
              disabled={!berubah || kelola.isPending}
              onClick={simpan}
              className="w-full rounded-lg bg-[#4A1713] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#5c1f1a] disabled:opacity-40"
            >
              {kelola.isPending ? 'Menyimpan…' : 'Simpan'}
            </button>
            <p className="text-xs text-gray-400">Tablet pensiun/hilang yang dibuka atau di-login lagi otomatis kembali aktif.</p>
          </div>
        </Bagian>

        <Bagian judul="Log perintah" ikon={<Send className="h-3.5 w-3.5" />}>
          {isLoading ? (
            <Loader2 className="my-2 h-4 w-4 animate-spin text-gray-400" />
          ) : (detail?.perintah ?? []).length === 0 ? (
            <p className="py-1 text-sm text-gray-400">Belum ada perintah.</p>
          ) : (
            <ul className="space-y-2 pt-1">
              {detail!.perintah.map((c) => (
                <li key={c.id} className="rounded-lg border border-gray-100 px-3 py-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-gray-900">{LABEL_PERINTAH[c.jenis]}</span>
                    <span
                      className={`text-xs font-semibold ${
                        c.status === 'selesai' ? 'text-emerald-600' : c.status === 'gagal' ? 'text-red-600' : c.status === 'menunggu' || c.status === 'diterima' ? 'text-blue-600' : 'text-gray-400'
                      }`}
                    >
                      {LABEL_STATUS_PERINTAH[c.status]}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500">
                    {c.dibuat_oleh_nama ?? '—'} · {formatTanggal(c.dibuat_pada)}
                    {c.selesai_pada && ` → ${formatTanggal(c.selesai_pada)}`}
                  </div>
                  {c.keterangan && <div className="mt-0.5 text-xs text-gray-600">{c.keterangan}</div>}
                </li>
              ))}
            </ul>
          )}
        </Bagian>

        <Bagian judul="Riwayat" ikon={<History className="h-3.5 w-3.5" />}>
          {(detail?.riwayat ?? []).length === 0 ? (
            <p className="py-1 text-sm text-gray-400">{isLoading ? 'Memuat…' : 'Belum ada riwayat.'}</p>
          ) : (
            <ul className="space-y-1.5 pt-1 text-sm">
              {detail!.riwayat.map((r) => (
                <li key={r.id} className="flex gap-3">
                  <span className="w-24 shrink-0 text-xs text-gray-400">{formatTanggal(r.pada)}</span>
                  <span className="text-gray-700">
                    {r.jenis === 'terdaftar' && <>Pertama melapor (v{r.ke})</>}
                    {r.jenis === 'outlet' && <>Pindah outlet: {r.dari ?? '—'} → {r.ke ?? '—'}</>}
                    {r.jenis === 'versi' && <>Versi: v{r.dari ?? '?'} → v{r.ke ?? '?'}</>}
                    {r.jenis === 'kelola' && <>Diubah: {r.dari ?? '—'} → {r.ke ?? '—'}</>}
                    {r.pelaku_nama && <span className="text-xs text-gray-400"> · {r.pelaku_nama}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Bagian>
      </aside>
    </div>
  )
}
