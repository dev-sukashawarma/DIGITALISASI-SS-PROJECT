'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import {
  Loader2,
  PackageCheck,
  Truck,
  Warehouse,
  ExternalLink,
  Calculator,
} from 'lucide-react'
import { fetchDetailSiklusBahanAction } from '@/app/actions/siklusBahan'
import { hitungRekomendasiPo, type SiklusBahanItem } from '@/lib/stok/siklusBahan'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'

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
  targetHariBuffer: number
}

export function SiklusBahanDrillDown({
  item,
  startDate,
  endDate,
  targetHariBuffer,
}: SiklusBahanDrillDownProps) {
  const [tab, setTab] = useState<'hq' | 'po' | 'sj'>('hq')

  const { data, isLoading, error } = useQuery({
    queryKey: ['siklus_bahan_detail_hq', item.bahan_baku_id, startDate, endDate],
    queryFn: async () => {
      const res = await fetchDetailSiklusBahanAction({
        bahanBakuId: item.bahan_baku_id,
        startDate,
        endDate,
        scopeOutletId: GUDANG_PUSAT_ID,
      })
      if (res.error || !res.data) throw new Error(res.error || 'Gagal memuat detail siklus gudang')
      return res.data
    },
    staleTime: 60_000,
  })

  const rek = hitungRekomendasiPo(item, targetHariBuffer)
  const kebutuhanTarget = Math.round(item.rata_pakai_harian_qty * targetHariBuffer * 100) / 100

  return (
    <div className="space-y-2.5">
      {/* Sub-tab 3 blok khusus Gudang HQ */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { key: 'hq', label: 'Posisi Gudang HQ & Kalkulator PO', icon: Warehouse },
          { key: 'po', label: `Purchase Order (${data ? data.po_list.length : '...'})`, icon: PackageCheck },
          { key: 'sj', label: `Pengiriman SJ ke Outlet (${data ? data.sj_list.length : '...'})`, icon: Truck },
        ].map(({ key, label, icon: Icon }) => {
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key as 'hq' | 'po' | 'sj')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                active
                  ? 'bg-suka-brown border-suka-brown text-white'
                  : 'bg-suka-surface border-suka-border/60 text-suka-text-muted hover:text-suka-brown hover:bg-suka-surface-muted'
              }`}
            >
              <Icon className="size-3.5" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-5 justify-center text-xs font-bold text-suka-text-muted">
          <Loader2 className="size-4 animate-spin text-suka-orange" />
          <span>Memuat rincian gudang {item.nama}...</span>
        </div>
      ) : error ? (
        <p className="text-xs font-bold text-suka-danger bg-red-50 border border-red-200 p-2.5 rounded-xl">
          {(error as Error).message}
        </p>
      ) : data ? (
        <>
          {/* BLOK 1: Posisi Gudang HQ + Kalkulator Saran PO */}
          {tab === 'hq' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
              <div className="lg:col-span-2 bg-suka-surface rounded-xl border border-suka-border/60 overflow-hidden">
                <div className="px-3 py-1.5 bg-suka-surface-warm border-b border-suka-border/40 text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                  Ringkasan Mutasi &amp; Opname Gudang Pusat (HQ)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-suka-surface border-b border-suka-border/40 text-[10px] font-bold uppercase text-suka-text-muted">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left">Lokasi</th>
                        <th className="py-1.5 px-2 text-right">Awal</th>
                        <th className="py-1.5 px-2 text-right">Masuk</th>
                        <th className="py-1.5 px-2 text-right">Keluar / SJ</th>
                        <th className="py-1.5 px-2 text-right">Waste</th>
                        <th className="py-1.5 px-2 text-right">Teoritis</th>
                        <th className="py-1.5 px-2 text-right">Fisik</th>
                        <th className="py-1.5 px-2.5 text-right">Selisih</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-suka-border/30">
                      {data.posisi_outlet.map((p) => (
                        <tr key={p.outlet_id} className="bg-amber-50/30 font-semibold">
                          <td className="py-2 px-2.5">
                            <div className="font-bold text-suka-text flex items-center gap-1">
                              <span>{p.outlet_nama}</span>
                              {p.opname_id_terakhir && (
                                <Link
                                  href={`/stok/opname/${p.opname_id_terakhir}`}
                                  title={`Opname terakhir: ${fmtTgl(p.tanggal_opname_terakhir)}`}
                                  className="text-suka-orange hover:text-suka-brown"
                                >
                                  <ExternalLink className="size-3" />
                                </Link>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">{fmtQty(p.saldo_awal_qty, item)}</td>
                          <td className="py-2 px-2 text-right text-emerald-700 tabular-nums">{fmtQty(p.masuk_qty, item)}</td>
                          <td className="py-2 px-2 text-right text-suka-brown tabular-nums">{fmtQty(p.keluar_pakai_qty, item)}</td>
                          <td className="py-2 px-2 text-right tabular-nums">{fmtQty(p.waste_qty, item)}</td>
                          <td className="py-2 px-2 text-right font-bold tabular-nums">{fmtQty(p.stok_teoritis_qty, item)}</td>
                          <td className="py-2 px-2 text-right font-bold tabular-nums">{fmtQty(p.stok_fisik_qty, item)}</td>
                          <td
                            className={`py-2 px-2.5 text-right font-extrabold tabular-nums ${
                              p.selisih_qty < -0.01
                                ? 'text-suka-danger'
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
                                  <div className="text-[10px] font-semibold opacity-80">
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

              {/* Kalkulator Saran PO Khusus Gudang HQ */}
              <div className="bg-suka-surface rounded-xl border border-suka-orange/40 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                  <Calculator className="size-3.5 text-suka-orange" />
                  <span>Kalkulator PO Gudang ({targetHariBuffer} Hari)</span>
                </div>
                <div className="space-y-1 text-[11px] text-suka-text-muted">
                  <div className="flex justify-between">
                    <span>Rata-rata Keluar HQ / Hari</span>
                    <strong className="text-suka-text tabular-nums">{fmtQty(item.rata_pakai_harian_qty, item)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Kebutuhan Target ({targetHariBuffer} hr)</span>
                    <strong className="text-suka-text tabular-nums">{fmtQty(kebutuhanTarget, item)}</strong>
                  </div>
                  <div className="border-t border-suka-border/40 my-1" />
                  <div className="flex justify-between">
                    <span>− Sisa Stok Gudang HQ</span>
                    <span className="tabular-nums">{fmtQty(Math.max(0, item.stok_akhir_hq_qty), item)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>− PO Terbuka (Belum Masuk)</span>
                    <span className="text-blue-700 font-semibold tabular-nums">{fmtQty(item.po_terbuka_qty, item)}</span>
                  </div>
                  <div className="border-t border-suka-border/50 pt-1.5 flex justify-between items-center">
                    <span className="font-extrabold text-suka-brown uppercase text-[10px]">Saran PO Baru</span>
                    <div className="text-right">
                      <div className="font-extrabold text-xs text-suka-brown tabular-nums">
                        {rek.saran_po_qty > 0 ? `+${fmtQty(rek.saran_po_qty, item)}` : 'Belum Perlu PO'}
                      </div>
                      {rek.saran_po_rp > 0 && (
                        <div className="text-[10px] font-bold text-suka-text-muted tabular-nums">
                          Est. {fmtRpPlain(rek.saran_po_rp)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* BLOK 2: Purchase Order Masuk & Terbuka */}
          {tab === 'po' && (
            <div className="bg-suka-surface rounded-xl border border-suka-border/60 overflow-hidden">
              <div className="px-3 py-1.5 bg-suka-surface-warm border-b border-suka-border/40 text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                Purchase Order Masuk &amp; Terbuka ({data.po_list.length})
              </div>
              {data.po_list.length === 0 ? (
                <p className="p-3.5 text-xs text-suka-text-muted italic">Tidak ada PO pada periode ini.</p>
              ) : (
                <div className="overflow-x-auto max-h-56 overflow-y-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-suka-surface border-b border-suka-border/40 text-[10px] font-bold uppercase text-suka-text-muted">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left">Nomor PO / Supplier</th>
                        <th className="py-1.5 px-2 text-center">Status</th>
                        <th className="py-1.5 px-2 text-right">Pesan / Terima</th>
                        <th className="py-1.5 px-2.5 text-right">Faktur (Rp)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-suka-border/30">
                      {data.po_list.map((po) => (
                        <tr key={po.id}>
                          <td className="py-1.5 px-2.5">
                            <div className="font-bold text-suka-text">{po.nomor_po}</div>
                            <div className="text-[10px] text-suka-text-muted">
                              {po.supplier_nama} · {fmtTgl(po.tanggal_po)}
                            </div>
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <span className="px-1.5 py-0.5 rounded bg-suka-surface-muted text-[10px] font-bold uppercase">
                              {po.status.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-right tabular-nums">
                            <div>{fmtQty(po.qty_terima_kecil, item)}</div>
                            <div className="text-[10px] text-suka-text-muted">dr {fmtQty(po.qty_pesan_kecil, item)}</div>
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-bold text-emerald-700 tabular-nums">
                            {fmtRpPlain(po.nilai_faktur_rp)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* BLOK 3: Surat Jalan HQ -> Outlet */}
          {tab === 'sj' && (
            <div className="bg-suka-surface rounded-xl border border-suka-border/60 overflow-hidden">
              <div className="px-3 py-1.5 bg-suka-surface-warm border-b border-suka-border/40 text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                Daftar Pengiriman Surat Jalan HQ → Outlet ({data.sj_list.length})
              </div>
              {data.sj_list.length === 0 ? (
                <p className="p-3.5 text-xs text-suka-text-muted italic">Tidak ada Surat Jalan pada periode ini.</p>
              ) : (
                <div className="overflow-x-auto max-h-60 overflow-y-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-suka-surface border-b border-suka-border/40 text-[10px] font-bold uppercase text-suka-text-muted">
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
                    <tbody className="divide-y divide-suka-border/30">
                      {data.sj_list.map((sj) => (
                        <tr key={sj.id}>
                          <td className="py-1.5 px-2.5 font-bold text-suka-text">{sj.document_number}</td>
                          <td className="py-1.5 px-2">{sj.outlet_tujuan}</td>
                          <td className="py-1.5 px-2 text-center text-suka-text-muted">{fmtTgl(sj.created_at)}</td>
                          <td className="py-1.5 px-2 text-center">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                ['dikirim', 'in_transit', 'menunggu_verifikasi'].includes(sj.status.toLowerCase())
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {sj.status}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-right font-semibold tabular-nums">{fmtQty(sj.qty_dikirim_kecil, item)}</td>
                          <td className="py-1.5 px-2 text-right tabular-nums">{fmtQty(sj.qty_terima_kecil, item)}</td>
                          <td
                            className={`py-1.5 px-2.5 text-right font-extrabold tabular-nums ${
                              sj.selisih_kecil < -0.01
                                ? 'text-suka-danger'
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
        </>
      ) : null}
    </div>
  )
}
