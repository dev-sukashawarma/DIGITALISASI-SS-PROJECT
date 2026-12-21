'use client';

import React, { useMemo } from 'react';
import { InboundOutbound, InboundOutboundSumber } from '@/types/stok';
import { format, isToday, isYesterday } from 'date-fns';
import { id } from 'date-fns/locale';
import { Calendar, ArrowDownCircle, ArrowUpCircle, PackageOpen, Store, FileCheck2, ArrowRightLeft, Truck } from 'lucide-react';
import { getDistribusiFactor } from '@/lib/format/compositeUnit';

/**
 * Badge per jenis arus barang: surat jalan gudang↔outlet, mutasi outlet↔outlet,
 * penerimaan PO vendor di Gudang Pusat, dan barang langsung dari vendor ke outlet.
 */
const SOURCE_BADGE: Record<InboundOutboundSumber, {
  label: string;
  className: string;
  Icon: typeof Store;
}> = {
  kirim_outlet: {
    label: 'Gudang → outlet',
    className: 'bg-red-50 text-red-600 border-red-200',
    Icon: Store,
  },
  terima_gudang: {
    label: 'Dari gudang',
    className: 'bg-green-50 text-green-700 border-green-200',
    Icon: FileCheck2,
  },
  mutasi_keluar: {
    label: 'Mutasi keluar',
    className: 'bg-orange-50 text-orange-700 border-orange-200',
    Icon: ArrowRightLeft,
  },
  mutasi_masuk: {
    label: 'Mutasi masuk',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: ArrowRightLeft,
  },
  vendor_po: {
    label: 'Dari vendor (PO)',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
    Icon: Truck,
  },
  vendor_langsung: {
    label: 'Langsung dari vendor',
    className: 'bg-sky-50 text-sky-700 border-sky-200',
    Icon: Truck,
  },
};

interface Props {
  items: InboundOutbound[];
}

function formatDateHeader(dateStr: string): string {
  const date = new Date(dateStr);
  if (isToday(date)) {
    return `Hari Ini — ${format(date, 'EEEE, dd MMMM yyyy', { locale: id })}`;
  }
  if (isYesterday(date)) {
    return `Kemarin — ${format(date, 'EEEE, dd MMMM yyyy', { locale: id })}`;
  }
  return format(date, 'EEEE, dd MMMM yyyy', { locale: id });
}

const DELIVERY_UNITS_FALLBACK: Record<string, { label: string; factorFromLarge: number }> = {
  'SAOS CABE': { label: 'kg', factorFromLarge: 16.5 },
  'SAOS TOMAT': { label: 'kg', factorFromLarge: 16.5 },
  'SAOS SAMYANG': { label: 'kg', factorFromLarge: 20 },
  'MAYONAISE': { label: 'kg', factorFromLarge: 12 },
  'MAYONES': { label: 'kg', factorFromLarge: 12 },
  'KULIT 25': { label: 'pack', factorFromLarge: 1 },
  'KULIT 28': { label: 'pack', factorFromLarge: 1 },
  'KULIT 32': { label: 'pack', factorFromLarge: 1 },
  'AYAM': { label: 'kg', factorFromLarge: 1 },
  'SAPI': { label: 'pcs', factorFromLarge: 1 },
  'KENTANG': { label: 'kg', factorFromLarge: 10 },
  'KEJU': { label: 'pack', factorFromLarge: 24 },
  'TUM': { label: 'kg', factorFromLarge: 1 },
  'BAWANG': { label: 'kg', factorFromLarge: 1 },
  'TEPUNG': { label: 'kg', factorFromLarge: 1 },
  'MINYAK SAYUR': { label: 'kompan', factorFromLarge: 1 },
  'MINYAK': { label: 'kompan', factorFromLarge: 1 },
  'FOIL': { label: 'roll', factorFromLarge: 48 },
  'FOIL 5M': { label: 'roll', factorFromLarge: 48 },
  'FOIL 7,6M': { label: 'roll', factorFromLarge: 24 },
  'FOIL (48)': { label: 'roll', factorFromLarge: 48 },
  'SARUNG TANGAN BENING': { label: 'pack', factorFromLarge: 1 },
  'HAND GLOVE': { label: 'box', factorFromLarge: 75 },
  'KERTAS STRUK': { label: 'roll', factorFromLarge: 1 },
  'THERMAL STRUK': { label: 'roll', factorFromLarge: 1 },
  'PLASTIK BENING': { label: 'pack', factorFromLarge: 5 },
  'PLASTIK BESAR': { label: 'pack', factorFromLarge: 5 },
  'PLASTIK KECIL': { label: 'pack', factorFromLarge: 5 },
  'POLYBAG': { label: 'pack', factorFromLarge: 5 },
  'PLASTIK MERAH': { label: 'pack', factorFromLarge: 5 },
  'PAPER WRAP': { label: 'pack', factorFromLarge: 1 },
  'POWDER TEH': { label: 'kg', factorFromLarge: 1 },
  'POWDER JERUK': { label: 'kg', factorFromLarge: 1 },
  'CUP': { label: 'pcs', factorFromLarge: 25 },
  'TUTUP': { label: 'pcs', factorFromLarge: 25 },
  'TUTUP PACK': { label: 'pcs', factorFromLarge: 25 },
  'SEDOTAN': { label: 'pack', factorFromLarge: 1 },
  'STIKER': { label: 'lembar', factorFromLarge: 100 },
  'MIE': { label: 'bungkus', factorFromLarge: 40 },
  'SAYUR': { label: 'kg', factorFromLarge: 1 },
  'ES BATU CRYSTAL': { label: 'bal', factorFromLarge: 1 },
  'ES BATU': { label: 'bal', factorFromLarge: 1 }
};

function getEffectivePrice(item: InboundOutbound): number | null {
  if (item.harga_satuan !== null && item.harga_satuan !== undefined) {
    return Number(item.harga_satuan);
  }
  const liveHarga = (item.bahan_baku as any)?.bahan_baku_harga;
  if (Array.isArray(liveHarga) && liveHarga.length > 0) {
    const p = liveHarga[0].harga_beli_display ?? liveHarga[0].harga_beli;
    return p ? Number(p) : null;
  }
  if (liveHarga && typeof liveHarga === 'object') {
    const p = liveHarga.harga_beli_display ?? liveHarga.harga_beli;
    return p ? Number(p) : null;
  }
  return null;
}

type BahanUnitInfo = NonNullable<InboundOutbound['bahan_baku']>;

/**
 * Pembulatan kuantitas agar rapi 2 desimal, namun jika bernilai sangat kecil
 * (mis. 0.005) tidak langsung terpotong menjadi 0.
 */
function roundQty(val: number): number {
  if (val === 0) return 0;
  const abs = Math.abs(val);
  if (abs >= 0.01) {
    return Math.round(val * 100) / 100;
  }
  if (abs >= 0.001) {
    return Math.round(val * 1000) / 1000;
  }
  return Math.round(val * 10000) / 10000;
}

/**
 * Konversi angka dari skala basis penyimpanan (gram / satuan kecil, sama dengan
 * skala qty di ledger_stok) ke satuan distribusi yang dibaca manusia.
 *
 * Dipakai bersama oleh kolom "Jumlah Satuan" dan "Sisa Stok" -- keduanya
 * bersumber dari skala yang sama, jadi rumusnya tidak boleh bercabang.
 */
function convertToDistribusiUnit(
  bahan: BahanUnitInfo,
  numQty: number
): { qtyNumber: number; unitLabel: string } {
  const rawDistUnit = bahan.satuan_distribusi?.trim() || DELIVERY_UNITS_FALLBACK[bahan.nama.toUpperCase()]?.label || bahan.satuan || 'satuan';
  const satuanKecil = bahan.satuan_kecil?.toLowerCase();
  const satuanTengah = bahan.satuan_tengah?.toLowerCase();
  const satuanBesar = bahan.satuan?.toLowerCase();
  const targetDist = rawDistUnit.toLowerCase();

  let convertedQty = numQty;

  // Konversi kuantitas dari skala basis (small unit / gram) ke satuan distribusi
  if (bahan.faktor_tampilan && bahan.faktor_tampilan > 1) {
    if (targetDist === 'kg' && (satuanKecil === 'gram' || satuanKecil === 'gr')) {
      convertedQty = numQty / 1000;
    } else if (satuanTengah && targetDist === satuanTengah && bahan.faktor_tengah) {
      const perTengah = bahan.faktor_tampilan / bahan.faktor_tengah;
      convertedQty = numQty / perTengah;
    } else if (targetDist === satuanBesar) {
      convertedQty = numQty / bahan.faktor_tampilan;
    } else if (targetDist === satuanKecil) {
      convertedQty = numQty;
    } else if (DELIVERY_UNITS_FALLBACK[bahan.nama.toUpperCase()]) {
      const fallback = DELIVERY_UNITS_FALLBACK[bahan.nama.toUpperCase()];
      const largeQty = numQty / bahan.faktor_tampilan;
      convertedQty = largeQty * fallback.factorFromLarge;
    } else {
      convertedQty = numQty / bahan.faktor_tampilan;
    }
  }

  return {
    qtyNumber: roundQty(convertedQty),
    unitLabel: rawDistUnit,
  };
}

export interface DistribusiCalculationResult {
  qtyNumber: number;
  unitLabel: string;
  displayText: string;
  hargaPerDistUnit: number | null;
  totalNilai: number | null;
  distFactor: number;
  /** Sisa stok gudang setelah transaksi ini, dalam satuan yang sesuai arus. */
  saldoText: string | null;
}

export function getDistribusiFactorForBahan(bahan: BahanUnitInfo): number {
  const fallback = DELIVERY_UNITS_FALLBACK[bahan.nama?.toUpperCase() || ''];
  const rawDistUnit = bahan.satuan_distribusi?.trim() || fallback?.label || bahan.satuan || 'satuan';

  // 1. Coba getDistribusiFactor kanonik dengan satuan_distribusi yang sudah ter-resolve
  const canonicalFactor = getDistribusiFactor({
    ...bahan,
    satuan_distribusi: rawDistUnit,
  });
  if (canonicalFactor && canonicalFactor !== 1) {
    return canonicalFactor;
  }

  // 2. Jika 1 satuan besar memiliki konversi ke satuan distribusi lewat convertToDistribusiUnit
  if (bahan.faktor_tampilan && bahan.faktor_tampilan > 1) {
    const fromOneBesar = convertToDistribusiUnit(bahan, bahan.faktor_tampilan);
    if (fromOneBesar.qtyNumber > 0) {
      return fromOneBesar.qtyNumber;
    }
  }

  // 3. Fallback tabel jika tersedia
  if (fallback?.factorFromLarge && fallback.factorFromLarge > 0) {
    return fallback.factorFromLarge;
  }

  return 1;
}

export function getDistribusiCalculation(item: InboundOutbound): DistribusiCalculationResult {
  const bahan = item.bahan_baku;
  const numQty = Number(item.qty);
  const effectivePrice = getEffectivePrice(item);

  if (!bahan) {
    return {
      qtyNumber: numQty,
      unitLabel: 'satuan',
      displayText: numQty.toLocaleString('id-ID'),
      hargaPerDistUnit: effectivePrice,
      totalNilai: effectivePrice ? Math.round(numQty * effectivePrice) : null,
      distFactor: 1,
      saldoText: null,
    };
  }

  // Seluruh arus (IN & OUT) konsisten mengikuti Satuan Distribusi (satuan_distribusi)
  const { qtyNumber, unitLabel } = convertToDistribusiUnit(bahan, numQty);
  const distFactor = getDistribusiFactorForBahan(bahan);
  const hargaPerDistUnit =
    effectivePrice !== null && distFactor > 0
      ? effectivePrice / distFactor
      : effectivePrice;
  const totalNilai =
    hargaPerDistUnit !== null ? Math.round(qtyNumber * hargaPerDistUnit) : null;

  // Saldo dari ledger_stok berada di skala basis yang sama dengan qty, jadi
  // lewat konversi yang sama persis -- bukan rumus terpisah.
  const saldoText =
    item.saldo_sesudah === null || item.saldo_sesudah === undefined
      ? null
      : `${convertToDistribusiUnit(bahan, Number(item.saldo_sesudah)).qtyNumber.toLocaleString('id-ID')} ${unitLabel}`;

  return {
    qtyNumber,
    unitLabel,
    displayText: `${qtyNumber.toLocaleString('id-ID')} ${unitLabel}`,
    hargaPerDistUnit,
    totalNilai,
    distFactor,
    saldoText,
  };
}

interface BatchGroup {
  batchKey: string;
  catatan: string | null;
  /** Label tujuan pengiriman, mis. "MITRA PEKAYON · SJ-0012". */
  tujuanLabel: string | null;
  isShipment: boolean;
  totalNominal: number;
  items: InboundOutbound[];
}

/** Satu surat jalan = satu batch. Sisanya berdiri sendiri per baris. */
function buildShipmentLabel(item: InboundOutbound): string {
  const outlet = item.tujuan_outlet_nama || 'Outlet tidak diketahui';
  return item.nomor_sj ? `${outlet} · ${item.nomor_sj}` : outlet;
}

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/**
 * Catatan mutasi ditulis RPC sebagai "Transfer keluar ke outlet <uuid>". Ganti UUID
 * itu dengan nama outlet lawan transaksi (view sudah menyediakannya di
 * `tujuan_outlet_nama`), termasuk untuk baris lama yang catatannya sudah tersimpan.
 */
export function catatanDenganNamaOutlet(item: Pick<InboundOutbound, 'catatan' | 'tujuan_outlet_nama'>): string | null {
  const { catatan, tujuan_outlet_nama: nama } = item;
  if (!catatan) return null;
  return nama ? catatan.replace(UUID_RE, nama) : catatan;
}

interface DateGroup {
  dateStr: string;
  inCount: number;
  outCount: number;
  inTotalNominal: number;
  outTotalNominal: number;
  batches: BatchGroup[];
}

export function InboundOutboundList({ items }: Props) {
  const groupedByDate = useMemo<DateGroup[]>(() => {
    const groups: Record<string, {
      dateStr: string;
      inCount: number;
      outCount: number;
      inTotalNominal: number;
      outTotalNominal: number;
      batchesMap: Record<string, BatchGroup>;
      batchOrder: string[];
    }> = {};

    items.forEach((item) => {
      const dateKey = format(new Date(item.created_at), 'yyyy-MM-dd');
      if (!groups[dateKey]) {
        groups[dateKey] = {
          dateStr: item.created_at,
          inCount: 0,
          outCount: 0,
          inTotalNominal: 0,
          outTotalNominal: 0,
          batchesMap: {},
          batchOrder: [],
        };
      }

      const calc = getDistribusiCalculation(item);
      if (item.tipe === 'IN') {
        groups[dateKey].inCount += 1;
        if (calc.totalNilai) groups[dateKey].inTotalNominal += calc.totalNilai;
      }
      if (item.tipe === 'OUT') {
        groups[dateKey].outCount += 1;
        if (calc.totalNilai) groups[dateKey].outTotalNominal += calc.totalNilai;
      }

      const isShipment = Boolean(item.ref_shipment_id);
      const batchKey = isShipment ? `sj_${item.ref_shipment_id}` : `item_${item.id}`;

      if (!groups[dateKey].batchesMap[batchKey]) {
        groups[dateKey].batchesMap[batchKey] = {
          batchKey,
          catatan: item.catatan || null,
          tujuanLabel: isShipment ? buildShipmentLabel(item) : null,
          isShipment,
          totalNominal: 0,
          items: [],
        };
        groups[dateKey].batchOrder.push(batchKey);
      }

      groups[dateKey].batchesMap[batchKey].items.push(item);
      if (calc.totalNilai) {
        groups[dateKey].batchesMap[batchKey].totalNominal += calc.totalNilai;
      }
    });

    return Object.entries(groups)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([, group]) => ({
        dateStr: group.dateStr,
        inCount: group.inCount,
        outCount: group.outCount,
        inTotalNominal: group.inTotalNominal,
        outTotalNominal: group.outTotalNominal,
        batches: group.batchOrder.map((key) => group.batchesMap[key]),
      }));
  }, [items]);

  if (items.length === 0) {
    return (
      <div className="bg-white border border-suka-brown/10 rounded-2xl p-12 text-center shadow-xs flex flex-col items-center justify-center">
        <div className="w-14 h-14 bg-suka-cream/50 rounded-2xl flex items-center justify-center mb-3">
          <PackageOpen className="w-7 h-7 text-suka-brown/40" />
        </div>
        <p className="text-suka-brown font-bold text-sm">Belum ada riwayat pergerakan stok</p>
        <p className="text-suka-brown/50 text-xs mt-1">Tidak ada transaksi yang cocok dengan filter atau pencarian saat ini.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {groupedByDate.map((group, gIdx) => {
        return (
          <div key={gIdx} className="space-y-2.5">
            {/* Date Group Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-suka-brown/10 flex items-center justify-center text-suka-brown">
                  <Calendar className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold text-suka-brown tracking-tight">
                  {formatDateHeader(group.dateStr)}
                </h3>
              </div>

              <div className="flex items-center gap-2 text-xs font-black uppercase flex-wrap">
                {group.inCount > 0 && (
                  <span className="bg-green-50 text-green-700 border border-green-200 px-2.5 py-1 rounded-lg flex items-center gap-1">
                    <ArrowDownCircle className="w-3.5 h-3.5" /> {group.inCount} Masuk {group.inTotalNominal > 0 && `(Rp ${group.inTotalNominal.toLocaleString('id-ID')})`}
                  </span>
                )}
                {group.outCount > 0 && (
                  <span className="bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 rounded-lg flex items-center gap-1">
                    <ArrowUpCircle className="w-3.5 h-3.5" /> {group.outCount} Keluar {group.outTotalNominal > 0 && `(Rp ${group.outTotalNominal.toLocaleString('id-ID')})`}
                  </span>
                )}
              </div>
            </div>

            {/* Table Container for the Date Group */}
            <div className="bg-white border border-suka-brown/10 rounded-2xl shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                {/* Satu <table> per tanggal: tanpa lebar tetap, kolom mengikuti isi grup masing-masing
                    sehingga header antar-tanggal tidak sejajar. Kunci lebar lewat colgroup. */}
                <table className="w-full min-w-[1640px] table-fixed text-left text-sm whitespace-nowrap border-collapse [&_td]:overflow-hidden [&_td]:text-ellipsis">
                  <colgroup>
                    <col className="w-20" />
                    <col className="w-[190px]" />
                    <col className="w-[220px]" />
                    <col className="w-[140px]" />
                    <col className="w-[130px]" />
                    <col className="w-[150px]" />
                    <col className="w-[150px]" />
                    <col className="w-[170px]" />
                    <col className="w-[320px]" />
                    <col className="w-[170px]" />
                  </colgroup>
                  <thead className="bg-[#fcfaf8] border-b border-suka-brown/10 text-suka-brown/70 font-bold tracking-wider uppercase text-xs">
                    <tr>
                      <th className="px-5 py-3 w-20">Waktu</th>
                      <th className="px-5 py-3">Bahan Baku</th>
                      <th className="px-5 py-3">Tipe & Kategori</th>
                      <th className="px-5 py-3 text-right">Jumlah Satuan</th>
                      <th className="px-5 py-3 text-right">Sisa Stok</th>
                      <th className="px-5 py-3 text-right">Harga Satuan</th>
                      <th className="px-5 py-3 text-right">Total Harga (Rp)</th>
                      <th className="px-5 py-3 text-right">Total Pengiriman (Rp)</th>
                      <th className="px-5 py-3">Catatan / Tujuan</th>
                      <th className="px-5 py-3">Pencatat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-suka-brown/5 text-suka-brown/80 font-medium">
                    {group.batches.map((batch, bIdx) => {
                      return batch.items.map((item, itemIdx) => {
                        const isOut = item.tipe === 'OUT';
                        const sign = isOut ? '-' : '+';
                        const colorClass = isOut ? 'text-red-600 bg-red-50 border-red-200' : 'text-green-700 bg-green-50 border-green-200';
                        const calc = getDistribusiCalculation(item);
                        const effectivePrice = getEffectivePrice(item);
                        const badge = SOURCE_BADGE[item.sumber] ?? (isOut ? SOURCE_BADGE.kirim_outlet : SOURCE_BADGE.terima_gudang);
                        const isFirstInBatch = itemIdx === 0;
                        const isNewBatch = isFirstInBatch && bIdx > 0;
                        const batchBorderClass = isNewBatch ? 'border-t-2 border-suka-brown/30' : 'border-t border-suka-brown/5';
                        const rowSpan = batch.items.length;

                        return (
                          <tr key={item.id} className={`hover:bg-[#fcfaf8] transition-colors ${batchBorderClass}`}>
                            <td className="px-5 py-3.5 text-xs font-bold text-suka-brown/60">
                              {format(new Date(item.created_at), 'HH:mm')}
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="font-bold text-suka-brown text-sm">
                                {item.bahan_baku?.nama || 'Unknown'}
                              </span>
                              {item.outlet_nama && (
                                <span className="text-xs font-semibold text-suka-brown/60 flex items-center gap-1 mt-0.5">
                                  <Store className="w-3 h-3 text-suka-orange/70" />
                                  {item.outlet_nama}
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2">
                                <span className={`px-2.5 py-0.5 rounded border uppercase text-xs font-black ${colorClass}`}>
                                  {item.tipe}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-lg border text-xs font-black inline-flex items-center gap-1 ${badge.className}`}
                                  title={item.kategori}
                                >
                                  <badge.Icon className="w-3 h-3" /> {badge.label}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <span className={`font-black text-sm ${isOut ? 'text-red-600' : 'text-green-700'}`}>
                                {sign} {calc.displayText}
                              </span>
                            </td>
                            {/* Posisi stok gudang tepat setelah transaksi ini
                                (saldo_sesudah dari ledger_stok). */}
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              {calc.saldoText ? (
                                <span className="text-xs font-bold text-suka-brown/80 bg-[#fcfaf8] border border-suka-brown/10 px-2 py-1 rounded-lg">
                                  {calc.saldoText}
                                </span>
                              ) : (
                                <span className="text-xs text-suka-brown/30">-</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              {calc.hargaPerDistUnit !== null ? (
                                <div className="flex flex-col items-end">
                                  <span className="text-xs font-bold text-suka-brown">
                                    Rp {Math.round(calc.hargaPerDistUnit).toLocaleString('id-ID')}{' '}
                                    <span className="text-xs font-medium text-suka-brown/60">
                                      / {calc.unitLabel.toLowerCase()}
                                    </span>
                                  </span>
                                  {effectivePrice !== null && calc.distFactor > 1 && (
                                    <span
                                      className="text-xs text-suka-brown/40"
                                      title={`Harga master: Rp ${effectivePrice.toLocaleString('id-ID')} / ${item.bahan_baku?.satuan || 'satuan'}`}
                                    >
                                      (Master: Rp {effectivePrice.toLocaleString('id-ID')}/{item.bahan_baku?.satuan || 'satuan'})
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-suka-brown/30">-</span>
                              )}
                            </td>

                            {/* TOTAL HARGA PER BARIS -- selalu tampil, termasuk untuk
                                baris yang tergabung dalam satu surat jalan, supaya
                                nilai tiap barang tetap terbaca. */}
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              {calc.totalNilai !== null ? (
                                <span className={`text-xs font-extrabold ${isOut ? 'text-red-700' : 'text-green-800'}`}>
                                  Rp {calc.totalNilai.toLocaleString('id-ID')}
                                </span>
                              ) : (
                                <span className="text-xs text-suka-brown/30">-</span>
                              )}
                            </td>

                            {/* MERGED TOTAL NILAI (DIJUMLAHKAN LANGSUNG PER PENGIRIMAN) */}
                            {batch.isShipment ? (
                              isFirstInBatch && (
                                <td 
                                  rowSpan={rowSpan} 
                                  className="px-5 py-3.5 text-right whitespace-nowrap align-middle border-l border-r border-suka-brown/10 bg-red-50/20"
                                >
                                  <div className="flex flex-col items-end gap-1">
                                    <span className="text-sm font-black text-red-700 bg-red-100/80 border border-red-200 px-3 py-1.5 rounded-xl shadow-2xs">
                                      Rp {batch.totalNominal.toLocaleString('id-ID')}
                                    </span>
                                    <span className="text-xs font-bold text-suka-brown/60 pr-1">
                                      ({batch.items.length} item kirim)
                                    </span>
                                  </div>
                                </td>
                              )
                            ) : (
                              <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                <span className="text-xs text-suka-brown/30">-</span>
                              </td>
                            )}

                            {/* MERGED CATATAN / TUJUAN */}
                            {batch.isShipment ? (
                              isFirstInBatch && (
                                <td 
                                  rowSpan={rowSpan} 
                                  className="px-5 py-3.5 text-xs align-middle border-r border-suka-brown/10 bg-[#fffaf5]"
                                >
                                  <div className="flex items-center gap-1.5 font-extrabold text-suka-brown" title={batch.tujuanLabel || batch.catatan || ''}>
                                    <Store className="w-4 h-4 text-suka-orange shrink-0" />
                                    <span className="text-xs">{batch.tujuanLabel || batch.catatan}</span>
                                  </div>
                                </td>
                              )
                            ) : (
                              <td className="px-5 py-3.5 text-xs">
                                {item.supplier_nama ? (
                                  <span className="text-suka-brown/80 block font-bold" title={item.nomor_po || ''}>
                                    {item.supplier_nama}
                                    {item.nomor_po && (
                                      <span className="block text-xs font-medium text-suka-brown/50">
                                        {item.nomor_po}
                                      </span>
                                    )}
                                  </span>
                                ) : item.catatan ? (
                                  <span className="text-suka-brown/70 block" title={catatanDenganNamaOutlet(item) ?? ''}>
                                    {catatanDenganNamaOutlet(item)}
                                  </span>
                                ) : (
                                  <span className="text-suka-brown/30">-</span>
                                )}
                              </td>
                            )}

                            {/* MERGED PENCATAT */}
                            {batch.isShipment ? (
                              isFirstInBatch && (
                                <td 
                                  rowSpan={rowSpan} 
                                  className="px-5 py-3.5 text-xs font-bold text-suka-brown/80 align-middle bg-[#fcfaf8]"
                                >
                                  {item.outlet_staff?.name || 'Sistem'}
                                </td>
                              )
                            ) : (
                              <td className="px-5 py-3.5 text-xs font-medium text-suka-brown/70">
                                {item.outlet_staff?.name || 'Sistem'}
                              </td>
                            )}
                          </tr>
                        );
                      });
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
