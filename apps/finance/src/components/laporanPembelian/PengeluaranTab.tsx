'use client'

import { useMemo, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { AlertCircle, BarChart2, Search, Wallet, FileText, Truck, Package } from 'lucide-react'
import { Spinner } from '@suka/design-system'
import { StatTile } from '@/components/ui'
import { rupiah, rupiahCompact } from '@/lib/format'
import { useRiwayatPembelian } from '@/hooks/useRiwayatPembelian'
import { presetRentang, ringkasPengeluaran, type PresetRentang } from '@/lib/pembelian/ringkasanPembelian'
import { Panel, Chip, FilterAktif, DaftarPeringkat, tanggalPendek, namaBulan, angka } from './bagian'

const PRESET: { id: PresetRentang; label: string }[] = [
  { id: 'bulan_ini', label: 'Bulan ini' },
  { id: 'bulan_lalu', label: 'Bulan lalu' },
  { id: '3_bulan', label: '3 bulan' },
  { id: '6_bulan', label: '6 bulan' },
]

const PER_HALAMAN = 25

function akhirBulan(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)
}

export function PengeluaranTab() {
  const { data: baris = [], isLoading, error } = useRiwayatPembelian()

  const [rentang, setRentang] = useState(() => presetRentang('3_bulan'))
  const [preset, setPreset] = useState<PresetRentang | null>('3_bulan')
  const [bahanId, setBahanId] = useState<string | null>(null)
  const [vendorId, setVendorId] = useState<string | null>(null)
  const [cari, setCari] = useState('')
  const [halaman, setHalaman] = useState(0)

  const r = useMemo(
    () => ringkasPengeluaran(baris, { ...rentang, bahanBakuId: bahanId, supplierId: vendorId }),
    [baris, rentang, bahanId, vendorId],
  )
  // Daftar peringkat dihitung tanpa filter dimensinya sendiri, supaya pilihan lain tetap terlihat.
  const tanpaBahan = useMemo(() => ringkasPengeluaran(baris, { ...rentang, supplierId: vendorId }), [baris, rentang, vendorId])
  const tanpaVendor = useMemo(() => ringkasPengeluaran(baris, { ...rentang, bahanBakuId: bahanId }), [baris, rentang, bahanId])

  const rincian = useMemo(() => {
    const q = cari.trim().toLowerCase()
    if (!q) return r.rincian
    return r.rincian.filter(b =>
      b.nama.toLowerCase().includes(q) ||
      (b.supplier_nama ?? '').toLowerCase().includes(q) ||
      b.nomor_po.toLowerCase().includes(q),
    )
  }, [r.rincian, cari])

  const jumlahHalaman = Math.max(1, Math.ceil(rincian.length / PER_HALAMAN))
  const hal = Math.min(halaman, jumlahHalaman - 1)
  const rincianTampil = rincian.slice(hal * PER_HALAMAN, (hal + 1) * PER_HALAMAN)

  const bulanTerisi = r.perBulan.filter(b => b.total > 0).length
  const rataBulanan = bulanTerisi > 0 ? r.total / bulanTerisi : 0
  const namaBahan = bahanId ? tanpaBahan.perBahan.find(x => x.id === bahanId)?.nama ?? 'Bahan' : null
  const namaVendor = vendorId ? tanpaVendor.perVendor.find(x => x.id === vendorId)?.nama ?? 'Vendor' : null
  const bulanTunggal = rentang.dari.slice(0, 7) === rentang.sampai.slice(0, 7) ? rentang.dari.slice(0, 7) : null

  function pakaiPreset(p: PresetRentang) {
    setPreset(p)
    setRentang(presetRentang(p))
    setHalaman(0)
  }
  function ubahTanggal(kunci: 'dari' | 'sampai', nilai: string) {
    if (!nilai) return
    setPreset(null)
    setRentang(x => ({ ...x, [kunci]: nilai }))
    setHalaman(0)
  }
  function pilihBulan(ym: string) {
    setPreset(null)
    setRentang({ dari: `${ym}-01`, sampai: akhirBulan(ym) })
    setHalaman(0)
  }

  if (isLoading) {
    return <div className="flex justify-center py-16"><Spinner /></div>
  }
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-2xl flex items-center gap-3">
        <AlertCircle size={18} /><span className="text-sm">Gagal memuat data pembelian: {(error as Error).message}</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Filter */}
      <div className="bg-white rounded-2xl border border-suka-gray-200 shadow-sm p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {PRESET.map(p => (
            <Chip key={p.id} aktif={preset === p.id} onClick={() => pakaiPreset(p.id)}>{p.label}</Chip>
          ))}
          <span className="mx-1 h-5 w-px bg-suka-gray-200" />
          <input type="date" value={rentang.dari} max={rentang.sampai} onChange={e => ubahTanggal('dari', e.target.value)}
            className="border border-suka-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-suka-brown/20" />
          <span className="text-suka-gray-400 text-sm">—</span>
          <input type="date" value={rentang.sampai} min={rentang.dari} onChange={e => ubahTanggal('sampai', e.target.value)}
            className="border border-suka-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-suka-brown/20" />
        </div>
        {(namaBahan || namaVendor) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-suka-gray-500">Disaring:</span>
            {namaBahan && <FilterAktif label={namaBahan} onHapus={() => setBahanId(null)} />}
            {namaVendor && <FilterAktif label={namaVendor} onHapus={() => setVendorId(null)} />}
            <button type="button" onClick={() => { setBahanId(null); setVendorId(null) }} className="text-xs font-bold text-suka-gray-400 hover:text-suka-brown">
              Hapus semua
            </button>
          </div>
        )}
      </div>

      {/* Angka utama */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="Total Belanja" value={rupiah(r.total)} sub={bulanTerisi > 1 ? `Rata-rata ${rupiahCompact(rataBulanan)}/bulan` : 'Nilai barang diterima'} icon={Wallet} accent="orange" />
        <StatTile label="Jumlah PO" value={angka(r.jumlahPo)} sub="PO yang diterima" icon={FileText} accent="brown" />
        <StatTile label="Vendor" value={angka(r.jumlahVendor)} sub={r.perVendor[0] ? `Terbesar: ${r.perVendor[0].nama}` : '—'} icon={Truck} accent="green" />
        <StatTile label="Jenis Bahan" value={angka(r.jumlahBahan)} sub={r.perBahan[0] ? `Terbesar: ${r.perBahan[0].nama}` : '—'} icon={Package} accent="blue" />
      </div>

      {r.total === 0 && rincian.length === 0 ? (
        <div className="text-center py-16 text-suka-gray-400 bg-white rounded-2xl border border-suka-gray-200">
          <BarChart2 size={40} className="mx-auto mb-3 opacity-40" />
          <p className="font-medium">Tidak ada pembelian di periode ini</p>
          <p className="text-sm mt-1">Data muncul setelah penerimaan PO diverifikasi. Coba perlebar rentang tanggal.</p>
        </div>
      ) : (
        <>
          {/* Grafik per bulan */}
          <Panel
            judul="Belanja per Bulan"
            keterangan="Klik batang untuk melihat satu bulan saja."
          >
            <div className="h-64 px-2 pt-4 pb-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={r.perBulan} margin={{ top: 8, right: 12, left: 4, bottom: 0 }} barCategoryGap="28%">
                  <CartesianGrid vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="bulan" tickFormatter={v => namaBulan(String(v))} fontSize={11} tickLine={false} axisLine={{ stroke: '#e5e7eb' }} />
                  <YAxis tickFormatter={v => rupiahCompact(Number(v))} fontSize={11} tickLine={false} axisLine={false} width={72} />
                  <Tooltip
                    cursor={{ fill: 'rgba(112,22,4,0.05)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const p = payload[0].payload as { bulan: string; total: number }
                      return (
                        <div className="bg-white border border-suka-gray-200 rounded-xl shadow-lg px-3 py-2 text-xs">
                          <div className="font-bold text-suka-brown">{namaBulan(p.bulan, true)}</div>
                          <div className="text-suka-ink tabular-nums">{rupiah(p.total)}</div>
                          <div className="text-suka-gray-400 mt-0.5">Klik untuk lihat bulan ini</div>
                        </div>
                      )
                    }}
                  />
                  <Bar dataKey="total" radius={[4, 4, 0, 0]} onClick={(d: any) => d?.bulan && pilihBulan(d.bulan)} className="cursor-pointer">
                    {r.perBulan.map(b => (
                      <Cell key={b.bulan} fill={!bulanTunggal || bulanTunggal === b.bulan ? '#f29744' : '#f8d3b0'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          {/* Peringkat */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Panel judul="Per Bahan" keterangan="Klik bahan untuk menyaring seluruh halaman.">
              <DaftarPeringkat
                items={tanpaBahan.perBahan.map(x => ({ id: x.id, nama: x.nama, sub: `${angka(x.qty)} ${x.satuan} · rata-rata ${rupiah(x.hargaRata)}/${x.satuan}`, total: x.total, porsi: x.porsi }))}
                terpilih={bahanId}
                onPilih={id => { setBahanId(id); setHalaman(0) }}
                kosong="Tidak ada bahan di periode ini"
              />
            </Panel>
            <Panel judul="Per Vendor" keterangan="Klik vendor untuk menyaring seluruh halaman.">
              <DaftarPeringkat
                items={tanpaVendor.perVendor.map(x => ({ id: x.id, nama: x.nama, sub: `${x.jumlahPo} PO`, total: x.total, porsi: x.porsi }))}
                terpilih={vendorId}
                onPilih={id => { setVendorId(id); setHalaman(0) }}
                kosong="Tidak ada vendor di periode ini"
              />
            </Panel>
          </div>

          {/* Rincian */}
          <Panel
            judul="Rincian Barang Diterima"
            keterangan={`${angka(rincian.length)} baris · ${rupiah(rincian.reduce((s, b) => s + b.nilai, 0))}`}
            kanan={
              <label className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-suka-gray-400" />
                <input
                  value={cari}
                  onChange={e => { setCari(e.target.value); setHalaman(0) }}
                  placeholder="Cari bahan, vendor, no. PO"
                  className="pl-8 pr-3 py-1.5 w-56 border border-suka-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-suka-brown/20"
                />
              </label>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead>
                  <tr className="bg-suka-gray-50 text-xs font-bold text-suka-gray-500 uppercase tracking-wide">
                    <th className="text-left px-5 py-3">Diterima</th>
                    <th className="text-left px-4 py-3">Bahan</th>
                    <th className="text-left px-4 py-3">Vendor</th>
                    <th className="text-left px-4 py-3">No. PO</th>
                    <th className="text-right px-4 py-3">Qty</th>
                    <th className="text-right px-4 py-3">Harga</th>
                    <th className="text-right px-5 py-3">Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-suka-gray-100">
                  {rincianTampil.map(b => (
                    <tr key={b.id} className="hover:bg-suka-gray-50">
                      <td className="px-5 py-2.5 text-suka-gray-500 whitespace-nowrap">{tanggalPendek(b.tanggal_terima)}</td>
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={() => { setBahanId(b.bahan_baku_id); setHalaman(0) }} className="font-bold text-suka-ink hover:text-suka-orange text-left">
                          {b.nama}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-suka-gray-600">{b.supplier_nama ?? '—'}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-suka-gray-500">{b.nomor_po}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{angka(b.qty_terima)} <span className="text-suka-gray-400">{b.satuan}</span></td>
                      <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{rupiah(b.harga_terima)}</td>
                      <td className="px-5 py-2.5 text-right font-bold text-suka-brown tabular-nums whitespace-nowrap">{rupiah(b.nilai)}</td>
                    </tr>
                  ))}
                  {rincianTampil.length === 0 && (
                    <tr><td colSpan={7} className="px-5 py-10 text-center text-suka-gray-400">Tidak ada baris yang cocok.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {jumlahHalaman > 1 && (
              <div className="px-5 py-3 border-t border-suka-gray-100 flex items-center justify-between text-xs text-suka-gray-500">
                <span>Halaman {hal + 1} dari {jumlahHalaman}</span>
                <div className="flex gap-2">
                  <button type="button" disabled={hal === 0} onClick={() => setHalaman(hal - 1)}
                    className="px-3 py-1.5 rounded-lg border border-suka-gray-200 font-bold disabled:opacity-40 hover:border-suka-brown/40">Sebelumnya</button>
                  <button type="button" disabled={hal >= jumlahHalaman - 1} onClick={() => setHalaman(hal + 1)}
                    className="px-3 py-1.5 rounded-lg border border-suka-gray-200 font-bold disabled:opacity-40 hover:border-suka-brown/40">Berikutnya</button>
                </div>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  )
}
