'use client'

import { Fragment, useMemo, useState } from 'react'
import { AlertCircle, ChevronDown, Package, Search, TrendingDown, TrendingUp, Wallet, Repeat, Ruler } from 'lucide-react'
import { Spinner } from '@suka/design-system'
import { StatTile } from '@/components/ui'
import { rupiah } from '@/lib/format'
import { useRiwayatPembelian } from '@/hooks/useRiwayatPembelian'
import { AMBANG_PERUBAHAN, hitungPerubahanHarga, riwayatHargaBahan } from '@/lib/pembelian/perubahanHarga'
import { Chip, Panel, tanggalPendek, angka } from './bagian'
import { GrafikRiwayatHarga } from './GrafikRiwayatHarga'

const JENDELA = [30, 60, 90] as const
type Arah = 'semua' | 'naik' | 'turun'
type Urut = 'persen' | 'rupiah' | 'terbaru'

export function FluktuasiHargaTab() {
  const { data: baris = [], isLoading, error } = useRiwayatPembelian()
  const [jendela, setJendela] = useState<number>(30)
  const [arah, setArah] = useState<Arah>('semua')
  const [hanyaBedaVendor, setHanyaBedaVendor] = useState(false)
  const [urut, setUrut] = useState<Urut>('persen')
  const [cari, setCari] = useState('')
  const [dibuka, setDibuka] = useState<string | null>(null)

  const semua = useMemo(() => hitungPerubahanHarga(baris, new Date(), jendela), [baris, jendela])

  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase()
    const hasil = semua.filter(a =>
      (arah === 'semua' || (arah === 'naik' ? a.selisih_pct > 0 : a.selisih_pct < 0)) &&
      (!hanyaBedaVendor || a.beda_vendor) &&
      (!q || a.nama.toLowerCase().includes(q) || (a.supplier_nama ?? '').toLowerCase().includes(q)),
    )
    if (urut === 'rupiah') return [...hasil].sort((a, b) => Math.abs(b.dampak_rp) - Math.abs(a.dampak_rp))
    if (urut === 'terbaru') return [...hasil].sort((a, b) => b.tanggal_po.localeCompare(a.tanggal_po))
    return hasil
  }, [semua, arah, hanyaBedaVendor, urut, cari])

  const naik = semua.filter(a => a.selisih_pct > 0)
  const turun = semua.filter(a => a.selisih_pct < 0)
  const dampakBersih = semua.reduce((s, a) => s + a.dampak_rp, 0)
  const ambang = Math.round(AMBANG_PERUBAHAN * 100)

  if (isLoading) {
    return <div className="flex justify-center py-16"><Spinner /></div>
  }
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-2xl flex items-center gap-3">
        <AlertCircle size={18} /><span className="text-sm">Gagal memuat perubahan harga: {(error as Error).message}</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Filter */}
      <div className="bg-white rounded-2xl border border-suka-gray-200 shadow-sm p-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-suka-gray-500 mr-1">PO dalam</span>
        {JENDELA.map(h => <Chip key={h} aktif={jendela === h} onClick={() => setJendela(h)}>{h} hari</Chip>)}
        <span className="mx-1 h-5 w-px bg-suka-gray-200" />
        <Chip aktif={arah === 'semua'} onClick={() => setArah('semua')}>Semua</Chip>
        <Chip aktif={arah === 'naik'} onClick={() => setArah('naik')}>Naik</Chip>
        <Chip aktif={arah === 'turun'} onClick={() => setArah('turun')}>Turun</Chip>
        <span className="mx-1 h-5 w-px bg-suka-gray-200" />
        <Chip aktif={hanyaBedaVendor} onClick={() => setHanyaBedaVendor(v => !v)}>Ganti vendor saja</Chip>
        <label className="relative ml-auto">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-suka-gray-400" />
          <input value={cari} onChange={e => setCari(e.target.value)} placeholder="Cari bahan atau vendor"
            className="pl-8 pr-3 py-1.5 w-52 border border-suka-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-suka-brown/20" />
        </label>
      </div>

      {/* Angka utama */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label={`Berubah >${ambang}%`} value={angka(semua.length)} sub={`dari PO ${jendela} hari terakhir`} icon={AlertCircle} accent="orange" />
        <StatTile label="Naik" value={angka(naik.length)} sub={naik[0] ? `Terbesar: ${naik[0].nama}` : 'Tidak ada'} icon={TrendingUp} accent="red" />
        <StatTile label="Turun" value={angka(turun.length)} sub={turun[0] ? `Terbesar: ${turun[0].nama}` : 'Tidak ada'} icon={TrendingDown} accent="green" />
        <StatTile
          label="Dampak ke Belanja"
          value={`${dampakBersih > 0 ? '+' : ''}${rupiah(dampakBersih)}`}
          sub={dampakBersih > 0 ? 'Lebih mahal di PO terbaru' : dampakBersih < 0 ? 'Lebih hemat di PO terbaru' : 'Tidak ada selisih'}
          icon={Wallet}
          accent={dampakBersih > 0 ? 'red' : 'green'}
        />
      </div>

      <Panel
        judul="Bahan dengan Perubahan Harga"
        keterangan={`Harga PO terbaru dibanding PO sebelumnya untuk bahan yang sama, per satuan besar. Klik baris untuk lihat riwayat harganya.`}
        kanan={
          <select value={urut} onChange={e => setUrut(e.target.value as Urut)}
            className="border border-suka-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-suka-brown bg-white focus:outline-none focus:ring-2 focus:ring-suka-brown/20">
            <option value="persen">Urut: selisih %</option>
            <option value="rupiah">Urut: dampak Rp</option>
            <option value="terbaru">Urut: PO terbaru</option>
          </select>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[880px]">
            <thead>
              <tr className="bg-suka-gray-50 text-xs font-bold text-suka-gray-500 uppercase tracking-wide">
                <th className="text-left px-5 py-3">Bahan</th>
                <th className="text-right px-4 py-3">PO Sebelumnya</th>
                <th className="text-right px-4 py-3">PO Terbaru</th>
                <th className="text-right px-4 py-3">Selisih</th>
                <th className="text-right px-4 py-3">Dampak</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-suka-gray-100">
              {tampil.map(a => {
                const buka = dibuka === a.bahan_baku_id
                const n = a.selisih_pct > 0
                return (
                  <Fragment key={a.bahan_baku_id}>
                    <tr
                      onClick={() => setDibuka(buka ? null : a.bahan_baku_id)}
                      className={`cursor-pointer transition-colors ${buka ? 'bg-orange-50/60' : 'hover:bg-suka-gray-50'}`}
                    >
                      <td className="px-5 py-3">
                        <div className="font-bold text-suka-ink">{a.nama} <span className="text-xs font-medium text-suka-gray-400">/{a.satuan}</span></div>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {a.beda_vendor && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                              <Repeat size={10} /> Ganti vendor
                            </span>
                          )}
                          {a.satuan_diganti_di_antaranya && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold">
                              <Ruler size={10} /> Satuan diganti, cek ulang
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="text-suka-gray-600 tabular-nums">{rupiah(a.harga_sebelum)}</div>
                        <div className="text-xs text-suka-gray-400">{tanggalPendek(a.tanggal_po_sebelum)} · {a.supplier_nama_sebelum ?? '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-bold text-suka-brown tabular-nums">{rupiah(a.harga_terima)}</div>
                        <div className="text-xs text-suka-gray-400">{tanggalPendek(a.tanggal_po)} · {a.supplier_nama ?? '—'}</div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                          n ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}>
                          {n ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          {n ? 'Naik ' : 'Turun '}{Math.abs(a.selisih_pct * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                        <div className={`font-bold ${a.dampak_rp > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                          {a.dampak_rp > 0 ? '+' : a.dampak_rp < 0 ? '−' : ''}{rupiah(Math.abs(a.dampak_rp))}
                        </div>
                        <div className="text-xs text-suka-gray-400">di {a.nomor_po}</div>
                      </td>
                      <td className="pr-4 text-suka-gray-400">
                        <ChevronDown size={16} className={`transition-transform ${buka ? 'rotate-180' : ''}`} />
                      </td>
                    </tr>
                    {buka && (
                      <tr className="bg-orange-50/30">
                        <td colSpan={6} className="px-5 py-4">
                          <RincianBahan baris={riwayatHargaBahan(baris, a.bahan_baku_id)} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
              {tampil.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-suka-gray-400">
                    <Package className="w-10 h-10 mx-auto text-suka-gray-300 mb-2" />
                    <p className="font-bold text-suka-brown text-sm">Tidak ada perubahan harga yang cocok</p>
                    <p className="text-xs mt-1">
                      {semua.length === 0
                        ? `Harga PO ${jendela} hari terakhir tidak berubah lebih dari ${ambang}% dari PO sebelumnya.`
                        : 'Coba longgarkan filter di atas.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  )
}

function RincianBahan({ baris }: { baris: ReturnType<typeof riwayatHargaBahan> }) {
  const harga = baris.map(b => b.harga_terima)
  const min = Math.min(...harga)
  const maks = Math.max(...harga)
  const terbaru = [...baris].reverse()
  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
      <div className="xl:col-span-3 bg-white rounded-xl border border-suka-gray-200 p-4">
        <div className="flex flex-wrap gap-x-6 gap-y-1 mb-3 text-xs">
          <span className="text-suka-gray-500">Termurah <b className="text-suka-ink tabular-nums">{rupiah(min)}</b></span>
          <span className="text-suka-gray-500">Termahal <b className="text-suka-ink tabular-nums">{rupiah(maks)}</b></span>
          <span className="text-suka-gray-500">Jumlah pembelian <b className="text-suka-ink">{baris.length}</b></span>
        </div>
        <GrafikRiwayatHarga titik={baris} />
      </div>
      <div className="xl:col-span-2 bg-white rounded-xl border border-suka-gray-200 overflow-hidden">
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-suka-gray-50">
              <tr className="text-suka-gray-500 font-bold uppercase tracking-wide">
                <th className="text-left px-3 py-2">Tanggal PO</th>
                <th className="text-left px-3 py-2">Vendor</th>
                <th className="text-right px-3 py-2">Qty</th>
                <th className="text-right px-3 py-2">Harga</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-suka-gray-100">
              {terbaru.map((b, i) => (
                <tr key={`${b.po_id}-${i}`}>
                  <td className="px-3 py-2 whitespace-nowrap text-suka-gray-600">{tanggalPendek(b.tanggal_po)}</td>
                  <td className="px-3 py-2 text-suka-gray-600">{b.supplier_nama ?? '—'}</td>
                  <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{b.qty_terima != null ? angka(b.qty_terima) : '—'}</td>
                  <td className="px-3 py-2 text-right font-bold text-suka-brown tabular-nums whitespace-nowrap">{rupiah(b.harga_terima)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
