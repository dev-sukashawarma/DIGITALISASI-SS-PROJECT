'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import {
  Loader2,
  PackageCheck,
  Truck,
  Utensils,
  Store,
  ExternalLink,
  Calculator,
} from 'lucide-react'
import { fetchDetailSiklusBahanAction } from '@/app/actions/siklusBahan'
import { hitungRekomendasiPo, type SiklusBahanItem } from '@/lib/stok/siklusBahan'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'

function fmtQty(qty: number | null, it: SiklusBahanItem): string {
  if (qty === null || qty === undefined) return '-'
  if (Math.abs(qty) <= 0.001) return '0'
  return formatTriUnitSaldoFromGram(
    qty,
    it.satuan,
    it.satuan_tengah,
    it.faktor_tengah,
    it.satuan_kecil,
    it.faktor_tampilan,
    false,
  )
}

function fmtSignedQty(qty: number, it: SiklusBahanItem): string {
  if (Math.abs(qty) <= 0.01) return '0'
  return `${qty > 0 ? '+' : '-'}${fmtQty(Math.abs(qty), it)}`
}

function fmtRpPlain(v: number): string {
  return `Rp ${Math.round(v).toLocaleString('id-ID')}`
}

function fmtRpSigned(v: number): string {
  const abs = Math.abs(Math.round(v)).toLocaleString('id-ID')
  if (v < 0) return `-Rp ${abs}`
  if (v > 0) return `+Rp ${abs}`
  return 'Rp 0'
}

function fmtTgl(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = String(iso).slice(0, 10)
  const [y, m, day] = d.split('-').map(Number)
  if (!y || !m || !day) return d
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export interface SiklusBahanDrillDownProps {
  item: SiklusBahanItem
  startDate: string
  endDate: string
  scopeOutletId: string
  targetHariBuffer: number
}

export function SiklusBahanDrillDown({
  item,
  startDate,
  endDate,
  scopeOutletId,
  targetHariBuffer,
}: SiklusBahanDrillDownProps) {
  const [tab, setTab] = useState<'po' | 'sj' | 'menu' | 'outlet'>('outlet')

  const { data, isLoading, error } = useQuery({
    queryKey: ['siklus_bahan_detail', item.bahan_baku_id, startDate, endDate, scopeOutletId],
    queryFn: async () => {
      const res = await fetchDetailSiklusBahanAction({
        bahanBakuId: item.bahan_baku_id,
        startDate,
        endDate,
        scopeOutletId,
      })
      if (res.error || !res.data) throw new Error(res.error || 'Gagal memuat detail siklus bahan')
      return res.data
    },
    staleTime: 60_000,
  })

  const rek = hitungRekomendasiPo(item, targetHariBuffer)
  const kebutuhanTarget = Math.round(item.rata_pakai_harian_qty * targetHariBuffer * 100) / 100

  return (
    <div className="space-y-3">
      {/* Sub-tab 4 blok */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { key: 'outlet', label: 'Posisi Stok & Kalkulator PO', icon: Store },
          { key: 'po', label: `PO & Drop-ship (${data ? data.po_list.length + data.dropship_list.length : '...'})`, icon: PackageCheck },
          { key: 'sj', label: `Pengiriman SJ (${data ? data.sj_list.length : '...'})`, icon: Truck },
          { key: 'menu', label: `Pemakaian Menu POS (${data ? data.menu_pos_list.length : '...'})`, icon: Utensils },
        ].map(({ key, label, icon: Icon }) => {
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key as any)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer ${
                active
                  ? 'bg-[#701604] border-[#701604] text-white'
                  : 'bg-white border-[#d9c2b2]/50 text-[#544437] hover:bg-[#faf2e9]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-6 justify-center text-xs font-bold text-[#544437]/70">
          <Loader2 className="w-4 h-4 animate-spin text-suka-orange" />
          <span>Memuat rincian perjalanan {item.nama}...</span>
        </div>
      ) : error ? (
        <p className="text-xs font-bold text-[#ba1a1a] bg-red-50 border border-red-200 p-3 rounded-xl">
          {(error as Error).message}
        </p>
      ) : data ? (
        <>
          {/* BLOK 4: Posisi per Outlet + Kalkulator Saran PO */}
          {tab === 'outlet' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <div className="lg:col-span-2 bg-white rounded-xl border border-[#d9c2b2]/45 overflow-hidden">
                <div className="px-3 py-2 bg-[#faf2e9] border-b border-[#d9c2b2]/30 text-[10px] font-black uppercase tracking-wider text-[#701604]">
                  Sebaran Stok & Selisih per Lokasi (HQ + Outlet)
                </div>
                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="sticky top-0 bg-white border-b border-[#d9c2b2]/30 text-[9px] font-black uppercase text-[#544437]/70">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left">Lokasi</th>
                        <th className="py-1.5 px-2 text-right">Awal</th>
                        <th className="py-1.5 px-2 text-right">Masuk</th>
                        <th className="py-1.5 px-2 text-right">Keluar/Pakai</th>
                        <th className="py-1.5 px-2 text-right">Waste</th>
                        <th className="py-1.5 px-2 text-right">Teoritis</th>
                        <th className="py-1.5 px-2 text-right">Fisik</th>
                        <th className="py-1.5 px-2.5 text-right">Selisih</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d9c2b2]/20">
                      {data.posisi_outlet.map((p) => (
                        <tr key={p.outlet_id} className={p.is_hq ? 'bg-[#fff4e5]/50 font-semibold' : ''}>
                          <td className="py-1.5 px-2.5">
                            <div className="font-bold text-[#1e1b15] flex items-center gap-1">
                              <span>{p.outlet_nama}</span>
                              {p.opname_id_terakhir && (
                                <Link
                                  href={`/stok/opname/${p.opname_id_terakhir}`}
                                  title={`Opname terakhir: ${fmtTgl(p.tanggal_opname_terakhir)}`}
                                  className="text-[#f29744] hover:text-[#701604]"
                                >
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </Link>
                              )}
                            </div>
                          </td>
                          <td className="py-1.5 px-2 text-right">{fmtQty(p.saldo_awal_qty, item)}</td>
                          <td className="py-1.5 px-2 text-right text-emerald-700">{fmtQty(p.masuk_qty, item)}</td>
                          <td className="py-1.5 px-2 text-right text-[#701604]">{fmtQty(p.keluar_pakai_qty, item)}</td>
                          <td className="py-1.5 px-2 text-right">{fmtQty(p.waste_qty, item)}</td>
                          <td className="py-1.5 px-2 text-right font-semibold">{fmtQty(p.stok_teoritis_qty, item)}</td>
                          <td className="py-1.5 px-2 text-right font-bold">{fmtQty(p.stok_fisik_qty, item)}</td>
                          <td
                            className={`py-1.5 px-2.5 text-right font-black ${
                              p.selisih_qty < -0.01
                                ? 'text-[#ba1a1a]'
                                : p.selisih_qty > 0.01
                                  ? 'text-emerald-700'
                                  : 'text-gray-400'
                            }`}
                          >
                            {p.stok_fisik_qty === null ? (
                              '-'
                            ) : (
                              <div>
                                <div>{fmtSignedQty(p.selisih_qty, item)}</div>
                                {p.selisih_rp !== 0 && (
                                  <div className="text-[9px] font-semibold opacity-80">
                                    {fmtRpSigned(p.selisih_rp)}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Kalkulator Saran PO */}
              <div className="bg-white rounded-xl border border-[#f29744]/40 p-3 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#701604]">
                  <Calculator className="w-3.5 h-3.5 text-[#f29744]" />
                  <span>Kalkulator Saran PO ({targetHariBuffer} Hari)</span>
                </div>
                <div className="space-y-1.5 text-[11px] text-[#544437]">
                  <div className="flex justify-between">
                    <span>Rata-rata Pakai / Hari</span>
                    <strong>{fmtQty(item.rata_pakai_harian_qty, item)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Kebutuhan Target ({targetHariBuffer} hari)</span>
                    <strong>{fmtQty(kebutuhanTarget, item)}</strong>
                  </div>
                  <div className="border-t border-[#d9c2b2]/30 my-1" />
                  <div className="flex justify-between">
                    <span>− Sisa HQ</span>
                    <span>{fmtQty(Math.max(0, item.stok_akhir_hq_qty), item)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>− Sisa Semua Outlet</span>
                    <span>{fmtQty(Math.max(0, item.stok_akhir_outlet_qty), item)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>− SJ In-Transit</span>
                    <span>{fmtQty(item.sj_in_transit_qty, item)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>− PO Terbuka (Belum Masuk)</span>
                    <span className="text-blue-700 font-semibold">{fmtQty(item.po_terbuka_qty, item)}</span>
                  </div>
                  <div className="border-t border-[#d9c2b2]/40 pt-2 flex justify-between items-center">
                    <span className="font-black text-[#701604] uppercase text-[10px]">Saran PO Baru</span>
                    <div className="text-right">
                      <div className="font-black text-sm text-[#701604]">
                        {rek.saran_po_qty > 0 ? `+${fmtQty(rek.saran_po_qty, item)}` : 'Belum Perlu PO'}
                      </div>
                      {rek.saran_po_rp > 0 && (
                        <div className="text-[10px] font-bold text-[#544437]/70">
                          Est. {fmtRpPlain(rek.saran_po_rp)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* BLOK 1: PO & Drop-ship Masuk */}
          {tab === 'po' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="bg-white rounded-xl border border-[#d9c2b2]/45 overflow-hidden">
                <div className="px-3 py-2 bg-[#faf2e9] border-b border-[#d9c2b2]/30 text-[10px] font-black uppercase tracking-wider text-[#701604]">
                  Purchase Order Masuk & Terbuka ({data.po_list.length})
                </div>
                {data.po_list.length === 0 ? (
                  <p className="p-4 text-[11px] text-gray-400 italic">Tidak ada PO pada periode ini.</p>
                ) : (
                  <div className="overflow-x-auto max-h-56 overflow-y-auto">
                    <table className="w-full text-[11px] border-collapse">
                      <thead className="bg-white border-b border-[#d9c2b2]/30 text-[9px] font-black uppercase text-[#544437]/70">
                        <tr>
                          <th className="py-1.5 px-2.5 text-left">Nomor PO / Supplier</th>
                          <th className="py-1.5 px-2 text-center">Status</th>
                          <th className="py-1.5 px-2 text-right">Pesan / Terima</th>
                          <th className="py-1.5 px-2.5 text-right">Faktur (Rp)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d9c2b2]/20">
                        {data.po_list.map((po) => (
                          <tr key={po.id}>
                            <td className="py-1.5 px-2.5">
                              <div className="font-bold text-[#1e1b15]">{po.nomor_po}</div>
                              <div className="text-[9px] text-[#544437]/70">
                                {po.supplier_nama} • {fmtTgl(po.tanggal_po)}
                              </div>
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[9px] font-bold uppercase">
                                {po.status.replace(/_/g, ' ')}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 text-right">
                              <div>{fmtQty(po.qty_terima_kecil, item)}</div>
                              <div className="text-[9px] text-gray-400">dr {fmtQty(po.qty_pesan_kecil, item)}</div>
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-bold text-emerald-700">
                              {fmtRpPlain(po.nilai_faktur_rp)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-[#d9c2b2]/45 overflow-hidden">
                <div className="px-3 py-2 bg-[#faf2e9] border-b border-[#d9c2b2]/30 text-[10px] font-black uppercase tracking-wider text-[#701604]">
                  Terima Drop-ship Langsung di Outlet ({data.dropship_list.length})
                </div>
                {data.dropship_list.length === 0 ? (
                  <p className="p-4 text-[11px] text-gray-400 italic">Tidak ada penerimaan drop-ship pada periode ini.</p>
                ) : (
                  <div className="overflow-x-auto max-h-56 overflow-y-auto">
                    <table className="w-full text-[11px] border-collapse">
                      <thead className="bg-white border-b border-[#d9c2b2]/30 text-[9px] font-black uppercase text-[#544437]/70">
                        <tr>
                          <th className="py-1.5 px-2.5 text-left">Tanggal / Outlet</th>
                          <th className="py-1.5 px-2 text-left">Vendor</th>
                          <th className="py-1.5 px-2.5 text-right">Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#d9c2b2]/20">
                        {data.dropship_list.map((d) => (
                          <tr key={d.id}>
                            <td className="py-1.5 px-2.5">
                              <div className="font-bold text-[#1e1b15]">{d.outlet_nama}</div>
                              <div className="text-[9px] text-gray-500">{fmtTgl(d.tanggal_terima)}</div>
                            </td>
                            <td className="py-1.5 px-2">{d.supplier_nama}</td>
                            <td className="py-1.5 px-2.5 text-right font-bold text-emerald-700">
                              {fmtQty(d.qty_kecil, item)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BLOK 2: Surat Jalan & In-Transit */}
          {tab === 'sj' && (
            <div className="bg-white rounded-xl border border-[#d9c2b2]/45 overflow-hidden">
              <div className="px-3 py-2 bg-[#faf2e9] border-b border-[#d9c2b2]/30 text-[10px] font-black uppercase tracking-wider text-[#701604]">
                Daftar Pengiriman Surat Jalan HQ → Outlet ({data.sj_list.length})
              </div>
              {data.sj_list.length === 0 ? (
                <p className="p-4 text-[11px] text-gray-400 italic">Tidak ada Surat Jalan pada periode ini.</p>
              ) : (
                <div className="overflow-x-auto max-h-60 overflow-y-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-white border-b border-[#d9c2b2]/30 text-[9px] font-black uppercase text-[#544437]/70">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left">Nomor SJ</th>
                        <th className="py-1.5 px-2 text-left">Outlet Tujuan</th>
                        <th className="py-1.5 px-2 text-center">Tanggal</th>
                        <th className="py-1.5 px-2 text-center">Status</th>
                        <th className="py-1.5 px-2 text-right">Kirim HQ</th>
                        <th className="py-1.5 px-2 text-right">Terima Outlet</th>
                        <th className="py-1.5 px-2.5 text-right">Selisih SJ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d9c2b2]/20">
                      {data.sj_list.map((sj) => (
                        <tr key={sj.id}>
                          <td className="py-1.5 px-2.5 font-bold text-[#1e1b15]">{sj.document_number}</td>
                          <td className="py-1.5 px-2">{sj.outlet_tujuan}</td>
                          <td className="py-1.5 px-2 text-center text-gray-500">{fmtTgl(sj.created_at)}</td>
                          <td className="py-1.5 px-2 text-center">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                ['dikirim', 'in_transit', 'menunggu_verifikasi'].includes(sj.status.toLowerCase())
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {sj.status}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-right font-semibold">{fmtQty(sj.qty_dikirim_kecil, item)}</td>
                          <td className="py-1.5 px-2 text-right">{fmtQty(sj.qty_terima_kecil, item)}</td>
                          <td
                            className={`py-1.5 px-2.5 text-right font-black ${
                              sj.selisih_kecil < -0.01
                                ? 'text-[#ba1a1a]'
                                : sj.selisih_kecil > 0.01
                                  ? 'text-emerald-700'
                                  : 'text-gray-400'
                            }`}
                          >
                            {sj.qty_terima_kecil === null ? 'In-Transit' : fmtSignedQty(sj.selisih_kecil, item)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* BLOK 3: Pemakaian POS per Menu */}
          {tab === 'menu' && (
            <div className="bg-white rounded-xl border border-[#d9c2b2]/45 overflow-hidden">
              <div className="px-3 py-2 bg-[#faf2e9] border-b border-[#d9c2b2]/30 text-[10px] font-black uppercase tracking-wider text-[#701604]">
                Top Menu POS yang Mengonsumsi {item.nama} ({data.menu_pos_list.length} Menu)
              </div>
              {data.menu_pos_list.length === 0 ? (
                <p className="p-4 text-[11px] text-gray-400 italic">
                  Belum ada pemakaian resep POS tercatat untuk bahan ini pada periode terpilih.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-60 overflow-y-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-white border-b border-[#d9c2b2]/30 text-[9px] font-black uppercase text-[#544437]/70">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left">Nama Menu POS</th>
                        <th className="py-1.5 px-2 text-right">Porsi Terjual</th>
                        <th className="py-1.5 px-2 text-right">Standar BOM / Porsi</th>
                        <th className="py-1.5 px-2.5 text-right">Total Pemakaian</th>
                        <th className="py-1.5 px-2.5 text-right">Est. Biaya Bahan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#d9c2b2]/20">
                      {data.menu_pos_list.map((m) => (
                        <tr key={m.menu_item_name}>
                          <td className="py-1.5 px-2.5 font-bold text-[#1e1b15]">{m.menu_item_name}</td>
                          <td className="py-1.5 px-2 text-right font-semibold">
                            {m.total_porsi.toLocaleString('id-ID')} porsi
                          </td>
                          <td className="py-1.5 px-2 text-right text-gray-500">
                            {fmtQty(m.qty_per_porsi_kecil, item)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-bold text-[#701604]">
                            {fmtQty(m.total_pemakaian_kecil, item)}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-semibold text-[#544437]">
                            {fmtRpPlain(m.total_pemakaian_kecil * item.unit_price_kecil)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}
