'use client'

import { ComposedChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { rupiah, rupiahCompact } from '@/lib/format'
import type { BarisTerimaPo } from '@/lib/pembelian/perubahanHarga'
import { tanggalPendek, angka } from './bagian'

// Warna vendor: 3 slot kategorikal pertama (lolos uji buta warna untuk semua
// pasangan). Vendor ke-4 dst digabung abu-abu "Lainnya". Warna mengikuti
// urutan kemunculan vendor, bukan peringkat.
const WARNA_VENDOR = ['#257de0', '#f47230', '#00b894']
const WARNA_LAINNYA = '#9ca3af'

type Titik = BarisTerimaPo & { i: number; warna: string }

export function GrafikRiwayatHarga({ titik }: { titik: BarisTerimaPo[] }) {
  const urutVendor: string[] = []
  for (const t of titik) {
    const v = t.supplier_nama ?? 'Tanpa vendor'
    if (!urutVendor.includes(v)) urutVendor.push(v)
  }
  const warnaVendor = (v: string) => {
    const i = urutVendor.indexOf(v)
    return i >= 0 && i < WARNA_VENDOR.length ? WARNA_VENDOR[i] : WARNA_LAINNYA
  }
  const data: Titik[] = titik.map((t, i) => ({ ...t, i, warna: warnaVendor(t.supplier_nama ?? 'Tanpa vendor') }))
  const legenda = urutVendor.slice(0, WARNA_VENDOR.length)
  const adaLainnya = urutVendor.length > WARNA_VENDOR.length

  return (
    <div>
      {urutVendor.length > 1 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 mb-2 text-xs text-suka-gray-600">
          {legenda.map(v => (
            <span key={v} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: warnaVendor(v) }} />{v}
            </span>
          ))}
          {adaLainnya && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: WARNA_LAINNYA }} />Vendor lain
            </span>
          )}
        </div>
      )}
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#f3f4f6" />
            <XAxis dataKey="i" type="number" domain={[-0.3, Math.max(0.3, data.length - 0.7)]} allowDecimals={false}
              ticks={data.map(d => d.i)} tickFormatter={i => (data[i] ? tanggalPendek(data[i].tanggal_po) : '')}
              fontSize={10} tickLine={false} axisLine={{ stroke: '#e5e7eb' }} interval="preserveStartEnd" />
            <YAxis tickFormatter={v => rupiahCompact(Number(v))} fontSize={10} tickLine={false} axisLine={false} width={64} domain={['auto', 'auto']} />
            <Tooltip
              cursor={{ stroke: '#d1d5db', strokeWidth: 1 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const p = payload[0].payload as Titik
                return (
                  <div className="bg-white border border-suka-gray-200 rounded-xl shadow-lg px-3 py-2 text-xs space-y-0.5">
                    <div className="font-bold text-suka-brown">{tanggalPendek(p.tanggal_po)} · <span className="font-mono">{p.nomor_po}</span></div>
                    <div className="flex items-center gap-1.5 text-suka-gray-600">
                      <span className="w-2 h-2 rounded-full" style={{ background: p.warna }} />{p.supplier_nama ?? 'Tanpa vendor'}
                    </div>
                    <div className="text-suka-ink font-bold tabular-nums">{rupiah(p.harga_terima)} / {p.satuan}</div>
                    {p.qty_terima != null && <div className="text-suka-gray-500 tabular-nums">Diterima {angka(p.qty_terima)} {p.satuan}</div>}
                  </div>
                )
              }}
            />
            <Line
              type="linear"
              dataKey="harga_terima"
              stroke="#d1d5db"
              strokeWidth={2}
              isAnimationActive={false}
              dot={(props: any) => (
                <circle key={props.index} cx={props.cx} cy={props.cy} r={5} fill={props.payload.warna} stroke="#fff" strokeWidth={2} />
              )}
              activeDot={(props: any) => (
                <circle cx={props.cx} cy={props.cy} r={7} fill={props.payload.warna} stroke="#fff" strokeWidth={2} />
              )}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
