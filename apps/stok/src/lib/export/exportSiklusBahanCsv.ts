import type { SiklusBahanReport } from '@/app/actions/siklusBahan'
import { hitungRekomendasiPo, type SiklusBahanItem } from '@/lib/stok/siklusBahan'
import { DEFAULT_BUFFER_PER_KATEGORI, getTargetBufferHari } from '@/lib/stok/siklusHqInsights'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { STATUS_PO_LABEL_PDF, type SiklusBufferConfig } from './exportSiklusBahanPdf'

function csvEscape(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return ''
  const s = String(val)
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function toSatuanBesar(qtyKecil: number, it: SiklusBahanItem): number {
  const f = it.faktor_tampilan || 1
  return Math.round((qtyKecil / f) * 1000) / 1000
}

export function buildFilenameSiklusCsv(
  report: Pick<SiklusBahanReport, 'start_date' | 'end_date' | 'scope_outlet_id'>,
): string {
  const scope =
    report.scope_outlet_id === 'ALL'
      ? 'Perusahaan'
      : report.scope_outlet_id === GUDANG_PUSAT_ID
        ? 'Gudang_HQ'
        : report.scope_outlet_id.slice(0, 8)
  return `Siklus_Audit_Bahan_${scope}_${report.start_date}_sd_${report.end_date}.csv`
}

/**
 * Bangun string CSV dengan UTF-8 BOM agar angka & kolom langsung rapi saat dibuka di Microsoft Excel.
 */
export function buildSiklusBahanCsvString(
  report: SiklusBahanReport,
  targetHariBuffer: number = report.target_hari_buffer,
  bufferConfig?: SiklusBufferConfig,
): string {
  const isHqOnly = report.scope_outlet_id === GUDANG_PUSAT_ID
  const modeBuffer = bufferConfig?.mode ?? 'seragam'
  const bufferMap = bufferConfig?.bufferPerKategori ?? DEFAULT_BUFFER_PER_KATEGORI
  const saranPoHeader = modeBuffer === 'per_kategori' ? 'Saran PO (Per Kategori)' : `Saran PO (${targetHariBuffer}h)`

  const headers = [
    'No',
    'Bahan Baku',
    'Kategori',
    'Satuan Besar',
    'Saldo Awal HQ',
    'Saldo Awal Outlet',
    'Saldo Awal Total',
    'Saldo Awal (Rp)',
    'Belanja PO Qty',
    'Belanja PO Faktur (Rp)',
    'Drop-ship Qty',
    'Belanja Drop-ship (Rp)',
    'Total Belanja Faktur (Rp)',
    'Varian Harga vs Master (Rp)',
    'Kirim SJ Qty',
    'Terima SJ Qty',
    'SJ In-Transit Qty',
    isHqOnly ? 'Keluar HQ Qty' : 'Pakai POS Qty',
    isHqOnly ? 'Keluar HQ (Rp)' : 'Pakai POS (Rp)',
    'Waste Total Qty',
    'Waste Total (Rp)',
    'Selisih HQ Qty',
    'Selisih HQ (Rp)',
    'Selisih Pengiriman SJ Qty',
    'Selisih Pengiriman SJ (Rp)',
    'Selisih Outlet Qty',
    'Selisih Outlet (Rp)',
    'Total Selisih 3 Titik (Rp)',
    'Sisa Akhir HQ',
    'Sisa Akhir Outlet',
    'Stok Siap Pakai Total',
    'Nilai Sisa Stok (Rp)',
    isHqOnly ? 'Rata Keluar HQ / Hari' : 'Rata Pakai / Hari',
    'PO Terbuka',
    'Ketahanan (Hari)',
    saranPoHeader,
    'Estimasi Nilai Saran PO (Rp)',
    'Status Re-Order',
  ]

  const rows = report.items.map((it, idx) => {
    const itemTarget = getTargetBufferHari(it.kategori, modeBuffer, targetHariBuffer, bufferMap)
    const rek = hitungRekomendasiPo(it, itemTarget)
    return [
      idx + 1,
      it.nama,
      it.kategori,
      it.satuan,
      toSatuanBesar(it.saldo_awal_hq_qty, it),
      toSatuanBesar(it.saldo_awal_outlet_qty, it),
      toSatuanBesar(it.saldo_awal_total_qty, it),
      it.saldo_awal_rp,
      toSatuanBesar(it.masuk_po_qty, it),
      it.belanja_po_faktur_rp,
      toSatuanBesar(it.masuk_dropship_qty, it),
      it.belanja_dropship_rp,
      it.total_belanja_faktur_rp,
      it.varian_harga_rp,
      toSatuanBesar(it.kirim_sj_qty, it),
      toSatuanBesar(it.terima_sj_qty, it),
      toSatuanBesar(it.sj_in_transit_qty, it),
      toSatuanBesar(isHqOnly ? it.keluar_hq_qty : it.pakai_pos_qty, it),
      isHqOnly ? it.keluar_hq_rp : it.pakai_pos_rp,
      toSatuanBesar(it.total_waste_qty, it),
      it.total_waste_rp,
      toSatuanBesar(it.selisih_hq_qty, it),
      it.selisih_hq_rp,
      toSatuanBesar(it.selisih_sj_qty, it),
      it.selisih_sj_rp,
      toSatuanBesar(it.selisih_outlet_qty, it),
      it.selisih_outlet_rp,
      it.total_selisih_rp,
      toSatuanBesar(it.stok_akhir_hq_qty, it),
      toSatuanBesar(it.stok_akhir_outlet_qty, it),
      toSatuanBesar(it.stok_siap_pakai_qty, it),
      it.stok_akhir_total_rp,
      toSatuanBesar(it.rata_pakai_harian_qty, it),
      toSatuanBesar(it.po_terbuka_qty, it),
      rek.ketahanan_hari ?? '',
      toSatuanBesar(rek.saran_po_qty, it),
      rek.saran_po_rp,
      STATUS_PO_LABEL_PDF[rek.status_stok],
    ]
      .map(csvEscape)
      .join(',')
  })

  return '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\r\n')
}

export function exportSiklusBahanToCsv(
  report: SiklusBahanReport,
  targetHariBuffer: number = report.target_hari_buffer,
  bufferConfig?: SiklusBufferConfig,
): void {
  const csv = buildSiklusBahanCsvString(report, targetHariBuffer, bufferConfig)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = buildFilenameSiklusCsv(report)
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
