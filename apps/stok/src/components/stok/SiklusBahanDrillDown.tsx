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
  Building2,
} from 'lucide-react'
import { fetchDetailSiklusBahanAction } from '@/app/actions/siklusBahan'
import { hitungRekomendasiPo, type SiklusBahanItem } from '@/lib/stok/siklusBahan'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { getStatusSjDistribusi, getSuratJalanDistribusiUrl } from '@/lib/stok/statusSjDistribusi'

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

function fmtTglJamWib(iso: string | null | undefined): string | null {
  if (!iso) return null
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return null
  const d = new Date(ms + 7 * 3600000)
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const day = String(d.getUTCDate()).padStart(2, '0')
  const mon = bulan[d.getUTCMonth()]
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${day} ${mon} · ${hh}:${mm} WIB`
}

const RESOLUSI_LABEL: Record<string, { label: string; cls: string }> = {
  kembali_gudang: { label: 'Kembali ke HQ', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  loss_perjalanan: { label: 'Loss Perjalanan', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  salah_input_outlet: { label: 'Koreksi Outlet', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
}

export interface SiklusBahanDrillDownProps {
  item: SiklusBahanItem
  startDate: string
  endDate: string
  targetHariBuffer: number
  jumlahHariPeriode?: number
}

export function SiklusBahanDrillDown({
  item,
  startDate,
  endDate,
  targetHariBuffer,
  jumlahHariPeriode,
}: SiklusBahanDrillDownProps) {
  const [tab, setTab] = useState<'hq' | 'vendor' | 'po' | 'sj'>('hq')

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
      {/* Sub-tab 4 blok khusus Gudang HQ */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { key: 'hq', label: 'Posisi Gudang HQ & Kalkulator PO', icon: Warehouse },
          { key: 'vendor', label: `Per Vendor (${data ? data.vendor_breakdown.length : '...'})`, icon: Building2 },
          { key: 'po', label: `Purchase Order (${data ? data.po_list.length : '...'})`, icon: PackageCheck },
          { key: 'sj', label: `Pengiriman SJ ke Outlet (${data ? data.sj_list.length : '...'})`, icon: Truck },
        ].map(({ key, label, icon: Icon }) => {
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key as 'hq' | 'vendor' | 'po' | 'sj')}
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
                        <th className="py-1.5 px-2 text-right">Stok Kini</th>
                        <th className="py-1.5 px-2 text-right">Fisik Opname</th>
                        <th className="py-1.5 px-2.5 text-right">Selisih Opname</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-suka-border/30">
                      {data.posisi_outlet.map((p) => {
                        const stokKini = p.stok_akhir_qty ?? p.stok_teoritis_qty
                        const pasca = p.mutasi_pasca_opname_qty ?? 0
                        return (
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
                          <td className="py-2 px-2 text-right tabular-nums align-top">
                            <div>{fmtQty(p.saldo_awal_qty, item)}</div>
                            {p.sumber_awal_label && (
                              <div className="text-[10px] font-medium text-suka-text-muted whitespace-nowrap">
                                {p.sumber_awal_label}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right text-emerald-700 tabular-nums align-top">
                            <div>{fmtQty(p.masuk_qty, item)}</div>
                            {p.rentang_masuk_label && (
                              <div className="text-[10px] font-medium text-suka-text-muted whitespace-nowrap">
                                {p.rentang_masuk_label}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right text-suka-brown tabular-nums align-top">
                            <div>{fmtQty(p.keluar_pakai_qty, item)}</div>
                            {p.rentang_keluar_label && (
                              <div className="text-[10px] font-medium text-suka-text-muted whitespace-nowrap">
                                {p.rentang_keluar_label}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums align-top">{fmtQty(p.waste_qty, item)}</td>
                          <td className="py-2 px-2 text-right font-bold tabular-nums align-top">
                            <div>{fmtQty(stokKini, item)}</div>
                            {Math.abs(pasca) > 0.01 && (
                              <div className="text-[10px] font-medium text-suka-text-muted whitespace-nowrap">
                                {fmtSignedQty(pasca, item)} pasca opname
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right font-bold tabular-nums align-top">
                            <div>{fmtQty(p.stok_fisik_qty, item)}</div>
                            {(p.waktu_opname_terakhir || p.tanggal_opname_terakhir) && (
                              <div className="text-[10px] font-medium text-suka-text-muted whitespace-nowrap">
                                {fmtTglJamWib(p.waktu_opname_terakhir) ?? fmtTgl(p.tanggal_opname_terakhir)}
                              </div>
                            )}
                            {p.stok_fisik_qty !== null && Math.abs(pasca) > 0.01 && (
                              <span className="inline-block mt-0.5 px-1.5 py-px rounded-full bg-amber-50 border border-amber-200 text-[9px] font-semibold text-amber-800 whitespace-nowrap">
                                Belum opname pasca mutasi
                              </span>
                            )}
                          </td>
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
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {(() => {
                  const hqRow = data.posisi_outlet[0]
                  if (!hqRow || hqRow.stok_fisik_qty === null) return null
                  const pascaHq = hqRow.mutasi_pasca_opname_qty ?? 0
                  if (Math.abs(pascaHq) <= 0.01) return null
                  const stokKiniHq = hqRow.stok_akhir_qty ?? hqRow.stok_teoritis_qty
                  return (
                    <div className="px-3 py-1.5 bg-amber-50/70 border-t border-amber-200/70 text-[11px] text-amber-900 leading-snug">
                      <strong>Catatan:</strong> Fisik <strong>{fmtQty(hqRow.stok_fisik_qty, item)}</strong> adalah posisi opname{' '}
                      <strong>{fmtTgl(hqRow.tanggal_opname_terakhir)}</strong> sebelum mutasi pasca opname (
                      <strong>{fmtSignedQty(pascaHq, item)}</strong>). Stok Kini{' '}
                      <strong>{fmtQty(stokKiniHq, item)}</strong> sudah mencakup transaksi setelah opname tersebut.
                    </div>
                  )
                })()}
              </div>

              {/* Kalkulator Saran PO Khusus Gudang HQ */}
              <div className="bg-suka-surface rounded-xl border border-suka-orange/40 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                  <Calculator className="size-3.5 text-suka-orange" />
                  <span>Kalkulator PO Gudang ({targetHariBuffer} Hari)</span>
                </div>
                <div className="space-y-1 text-[11px] text-suka-text-muted">
                  <div className="flex justify-between gap-2">
                    <span>
                      Rata-rata Keluar HQ / Hari
                      {jumlahHariPeriode ? (
                        <span className="text-[10px] opacity-75"> (÷ {jumlahHariPeriode} hr)</span>
                      ) : null}
                    </span>
                    <strong className="text-suka-text tabular-nums">{fmtQty(item.rata_pakai_harian_qty, item)}</strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Kebutuhan Target ({targetHariBuffer} hr)</span>
                    <strong className="text-suka-text tabular-nums">{fmtQty(kebutuhanTarget, item)}</strong>
                  </div>
                  <div className="border-t border-suka-border/40 my-1" />
                  <div className="flex justify-between gap-2">
                    <span>− Sisa Stok Gudang HQ</span>
                    <span className="tabular-nums">{fmtQty(Math.max(0, item.stok_akhir_hq_qty), item)}</span>
                  </div>
                  <div className="flex justify-between gap-2">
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
                <div className="pt-1.5 border-t border-suka-border/40 text-[10px] text-suka-text-muted leading-snug space-y-0.5">
                  <div>
                    <strong className="text-suka-text">Alasan Status:</strong>{' '}
                    {rek.ketahanan_hari === null
                      ? 'Belum ada keluar HQ di periode ini.'
                      : rek.status_stok === 'KRITIS_PO'
                        ? `Tahan ${rek.ketahanan_hari.toFixed(1)} hr (< 3 hr) → Segera PO.`
                        : rek.status_stok === 'RENCANA_PO'
                          ? rek.saran_po_qty > 0.01
                            ? `Tahan ${rek.ketahanan_hari.toFixed(1)} hr (≤ ${targetHariBuffer} hr) → Rencana PO.`
                            : `Tahan ${rek.ketahanan_hari.toFixed(1)} hr (≤ ${targetHariBuffer} hr) → Rencana PO, kebutuhan sudah tertutup PO terbuka.`
                          : `Tahan ${rek.ketahanan_hari.toFixed(1)} hr (> ${targetHariBuffer} hr) → Stok Aman.`}
                  </div>
                  <div className="opacity-75">
                    *Sisa Gudang HQ tidak memasukkan barang In-Transit yang sudah dikirim ke outlet.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* BLOK 2: Pecahan Stok & Perbandingan Harga per Vendor */}
          {tab === 'vendor' && (
            <div className="bg-suka-surface rounded-xl border border-suka-border/60 overflow-hidden">
              <div className="px-3 py-1.5 bg-suka-surface-warm border-b border-suka-border/40 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                  Pecahan Stok Saat Ini &amp; Harga Beli per Vendor ({data.vendor_breakdown.length})
                </span>
                {item.harga_beli_master > 0 && (
                  <span className="text-[10px] font-semibold text-suka-text-muted tabular-nums">
                    Harga Master: <strong className="text-suka-text">{fmtRpPlain(item.harga_beli_master)}</strong> / {item.satuan}
                  </span>
                )}
              </div>
              {data.vendor_breakdown.length === 0 ? (
                <p className="p-3.5 text-xs text-suka-text-muted italic">
                  Belum ada catatan saldo per vendor atau PO pada periode ini.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead className="bg-suka-surface border-b border-suka-border/40 text-[10px] font-bold uppercase text-suka-text-muted">
                      <tr>
                        <th className="py-1.5 px-2.5 text-left">Vendor / Supplier</th>
                        <th className="py-1.5 px-2 text-right">Sisa Stok HQ</th>
                        <th className="py-1.5 px-2 text-right">Masuk PO</th>
                        <th className="py-1.5 px-2 text-right">Harga Terakhir</th>
                        <th className="py-1.5 px-2 text-right">Rata-Rata Beli</th>
                        <th className="py-1.5 px-2.5 text-right">vs Master</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-suka-border/30">
                      {data.vendor_breakdown.map((v) => {
                        const selisihMaster =
                          v.harga_terakhir_besar && item.harga_beli_master > 0
                            ? v.harga_terakhir_besar - item.harga_beli_master
                            : null
                        return (
                          <tr key={`${v.vendor_id || 'x'}-${v.vendor_nama}`}>
                            <td className="py-2 px-2.5">
                              <div className="font-bold text-suka-text">{v.vendor_nama}</div>
                              <div className="text-[10px] text-suka-text-muted">
                                {v.jumlah_po > 0
                                  ? `${v.jumlah_po} PO · terakhir ${fmtTgl(v.tanggal_po_terakhir)}`
                                  : 'Saldo gudang aktif'}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right font-bold text-suka-brown tabular-nums">
                              {v.saldo_saat_ini_kecil !== null ? fmtQty(v.saldo_saat_ini_kecil, item) : '—'}
                            </td>
                            <td className="py-2 px-2 text-right text-emerald-700 font-semibold tabular-nums">
                              {v.total_terima_kecil > 0 ? fmtQty(v.total_terima_kecil, item) : '—'}
                            </td>
                            <td className="py-2 px-2 text-right font-semibold text-suka-text tabular-nums">
                              {v.harga_terakhir_besar ? fmtRpPlain(v.harga_terakhir_besar) : '—'}
                            </td>
                            <td className="py-2 px-2 text-right text-suka-text-muted tabular-nums">
                              {v.rata_harga_besar ? fmtRpPlain(v.rata_harga_besar) : '—'}
                            </td>
                            <td
                              className={`py-2 px-2.5 text-right font-bold tabular-nums ${
                                selisihMaster === null || selisihMaster === 0
                                  ? 'text-gray-400'
                                  : selisihMaster > 0
                                    ? 'text-suka-danger'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {selisihMaster === null ? '—' : selisihMaster === 0 ? 'Sama' : fmtRpSigned(selisihMaster)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* BLOK 3: Purchase Order Masuk & Terbuka */}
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

          {/* BLOK 4: Surat Jalan dari Gudang -> Outlet */}
          {tab === 'sj' && (() => {
            const aktifSj = data.sj_list.filter((s) => s.status.toLowerCase() !== 'dibatalkan')
            const totalKirim = aktifSj.reduce((acc, s) => acc + s.qty_dikirim_kecil, 0)
            const totalTerima = aktifSj.reduce((acc, s) => acc + (s.qty_terima_kecil ?? 0), 0)
            const totalSelisih = aktifSj.reduce((acc, s) => acc + s.selisih_kecil, 0)
            const adaTerima = aktifSj.some((s) => s.qty_terima_kecil !== null)

            return (
              <div className="bg-suka-surface rounded-xl border border-suka-border/60 overflow-hidden">
                <div className="px-3 py-1.5 bg-suka-surface-warm border-b border-suka-border/40 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-suka-brown">
                    Daftar Pengiriman Surat Jalan dari Gudang → Outlet ({data.sj_list.length})
                  </span>
                  {aktifSj.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums">
                      <span className="text-suka-text-muted">
                        Total Kirim:{' '}
                        <strong className="text-suka-brown">{fmtQty(totalKirim, item)}</strong>
                      </span>
                      {adaTerima && (
                        <span className="text-suka-text-muted">
                          Total Terima:{' '}
                          <strong className="text-emerald-700">{fmtQty(totalTerima, item)}</strong>
                        </span>
                      )}
                      {Math.abs(totalSelisih) > 0.01 && (
                        <span className="text-suka-text-muted">
                          Selisih:{' '}
                          <strong className={totalSelisih < 0 ? 'text-suka-danger' : 'text-emerald-700'}>
                            {fmtSignedQty(totalSelisih, item)}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {data.sj_list.length === 0 ? (
                  <p className="p-3.5 text-xs text-suka-text-muted italic">Tidak ada Surat Jalan pada periode ini.</p>
                ) : (
                  <div className="overflow-x-auto max-h-64 overflow-y-auto">
                    <table className="w-full text-[11px] border-collapse">
                      <thead className="bg-suka-surface border-b border-suka-border/40 text-[10px] font-bold uppercase text-suka-text-muted sticky top-0 z-10">
                        <tr>
                          <th className="py-1.5 px-2.5 text-left">Nomor SJ</th>
                          <th className="py-1.5 px-2 text-left">Outlet Tujuan</th>
                          <th className="py-1.5 px-2 text-center">Tanggal</th>
                          <th className="py-1.5 px-2 text-center">Status</th>
                          <th className="py-1.5 px-2 text-right whitespace-nowrap">Kirim dari Gudang</th>
                          <th className="py-1.5 px-2 text-right whitespace-nowrap">Terima Outlet</th>
                          <th className="py-1.5 px-2.5 text-right whitespace-nowrap">Selisih / Resolusi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-suka-border/30">
                        {data.sj_list.map((sj) => {
                          const statusInfo = getStatusSjDistribusi(sj.status, sj.selisih_kecil < -0.01)
                          const resBadge = sj.resolusi_selisih ? RESOLUSI_LABEL[sj.resolusi_selisih] : null
                          return (
                            <tr key={sj.id}>
                              <td className="py-1.5 px-2.5 font-bold">
                                <a
                                  href={getSuratJalanDistribusiUrl({ id: sj.id, document_number: sj.document_number })}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-suka-brown hover:text-suka-orange font-mono"
                                >
                                  <span>{sj.document_number}</span>
                                  <ExternalLink className="size-3 opacity-70" />
                                </a>
                              </td>
                              <td className="py-1.5 px-2">{sj.outlet_tujuan}</td>
                              <td className="py-1.5 px-2 text-center text-suka-text-muted">{fmtTgl(sj.created_at)}</td>
                              <td className="py-1.5 px-2 text-center">
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap ${statusInfo.pillClass}`}
                                >
                                  <span className={`size-1.5 rounded-full ${statusInfo.dotClass}`} />
                                  <span>{statusInfo.label}</span>
                                </span>
                              </td>
                              <td className="py-1.5 px-2 text-right font-semibold tabular-nums">{fmtQty(sj.qty_dikirim_kecil, item)}</td>
                              <td className="py-1.5 px-2 text-right tabular-nums">{fmtQty(sj.qty_terima_kecil, item)}</td>
                              <td className="py-1.5 px-2.5 text-right tabular-nums">
                                <div
                                  className={`font-extrabold ${
                                    sj.selisih_kecil < -0.01
                                      ? 'text-suka-danger'
                                      : sj.selisih_kecil > 0.01
                                        ? 'text-emerald-700'
                                        : 'text-gray-400'
                                  }`}
                                >
                                  {sj.qty_terima_kecil === null ? 'In-Transit' : fmtSignedQty(sj.selisih_kecil, item)}
                                </div>
                                {resBadge && (
                                  <span
                                    className={`inline-block mt-0.5 px-1.5 py-px rounded border text-[9px] font-bold ${resBadge.cls}`}
                                  >
                                    {resBadge.label}
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot className="bg-suka-surface-warm/90 border-t border-suka-border/60 font-extrabold text-[11px] sticky bottom-0">
                        <tr>
                          <td colSpan={4} className="py-2 px-2.5 text-suka-brown">
                            Total ({aktifSj.length} SJ aktif)
                          </td>
                          <td className="py-2 px-2 text-right text-suka-brown tabular-nums">
                            {fmtQty(totalKirim, item)}
                          </td>
                          <td className="py-2 px-2 text-right text-emerald-700 tabular-nums">
                            {adaTerima ? fmtQty(totalTerima, item) : '-'}
                          </td>
                          <td
                            className={`py-2 px-2.5 text-right tabular-nums ${
                              totalSelisih < -0.01
                                ? 'text-suka-danger'
                                : totalSelisih > 0.01
                                  ? 'text-emerald-700'
                                  : 'text-gray-400'
                            }`}
                          >
                            {adaTerima ? fmtSignedQty(totalSelisih, item) : '-'}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            )
          })()}
        </>
      ) : null}
    </div>
  )
}
