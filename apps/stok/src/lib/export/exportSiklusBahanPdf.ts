import type { SiklusBahanReport } from '@/app/actions/siklusBahan'
import { hitungRekomendasiPo, type SiklusBahanItem, type StatusRekomendasiPo } from '@/lib/stok/siklusBahan'
import { DEFAULT_BUFFER_PER_KATEGORI, getTargetBufferHari } from '@/lib/stok/siklusHqInsights'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'

export interface SiklusBufferConfig {
  mode: 'seragam' | 'per_kategori'
  bufferPerKategori?: Record<string, number>
}

const KATEGORI_ORDER = ['FOOD & BEVERAGE', 'BUMBU', 'PACKAGING', 'OPERASIONAL']
const kategoriRank = (k: string | null | undefined) => {
  const i = KATEGORI_ORDER.indexOf((k || '').toUpperCase())
  return i === -1 ? KATEGORI_ORDER.length : i
}

export const STATUS_PO_LABEL_PDF: Record<StatusRekomendasiPo, string> = {
  KRITIS_PO: 'PO Segera!',
  RENCANA_PO: 'Rencana PO',
  AMAN: 'Aman',
  TIDAK_BERGERAK: 'Non-Aktif',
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

function fmtQty(qty: number, it: SiklusBahanItem): string {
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

export function buildFilenameSiklusPdf(
  report: Pick<SiklusBahanReport, 'start_date' | 'end_date' | 'scope_outlet_id'>,
): string {
  const scope =
    report.scope_outlet_id === 'ALL'
      ? 'Perusahaan'
      : report.scope_outlet_id === GUDANG_PUSAT_ID
        ? 'Gudang_HQ'
        : report.scope_outlet_id.slice(0, 8)
  return `Siklus_Audit_Bahan_${scope}_${report.start_date}_sd_${report.end_date}.pdf`
}

export async function exportSiklusBahanToPdf(
  report: SiklusBahanReport,
  targetHariBuffer: number = report.target_hari_buffer,
  bufferConfig?: SiklusBufferConfig,
): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 10

  const isHqOnly = report.scope_outlet_id === GUDANG_PUSAT_ID
  const modeBuffer = bufferConfig?.mode ?? 'seragam'
  const bufferMap = bufferConfig?.bufferPerKategori ?? DEFAULT_BUFFER_PER_KATEGORI
  const isPerKategori = modeBuffer === 'per_kategori'
  const bufferSubtitle = isPerKategori
    ? `Per Kategori (F&B ${bufferMap['FOOD & BEVERAGE'] ?? 5}h / Bumbu ${bufferMap.BUMBU ?? 7}h / Pack ${bufferMap.PACKAGING ?? 14}h / Ops ${bufferMap.OPERASIONAL ?? 10}h)`
    : `${targetHariBuffer} Hari`

  // Hitung ulang rekomendasi PO sesuai mode buffer & target hari aktif di layar
  const enrichedItems = report.items.map((it) => {
    const itemTarget = getTargetBufferHari(it.kategori, modeBuffer, targetHariBuffer, bufferMap)
    const rek = hitungRekomendasiPo(it, itemTarget)
    return {
      ...it,
      ketahanan_hari: rek.ketahanan_hari,
      saran_po_qty: rek.saran_po_qty,
      saran_po_rp: rek.saran_po_rp,
      status_stok: rek.status_stok,
    }
  })

  const totalSaranPoRp = enrichedItems.reduce((acc, it) => acc + it.saran_po_rp, 0)
  const countKritis = enrichedItems.filter((it) => it.status_stok === 'KRITIS_PO').length
  const printDate =
    new Date().toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' WIB'

  // ── Kop Resmi ──
  const headY = 10
  doc.setFillColor(242, 102, 34)
  doc.rect(margin, headY, 4, 16, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13.5)
  doc.setTextColor(30, 41, 59)
  doc.text('SUKA SHAWARMA', margin + 7, headY + 5)

  doc.setFontSize(9.5)
  doc.setTextColor(112, 22, 4)
  doc.text(
    isHqOnly
      ? 'LAPORAN SIKLUS & AUDIT GUDANG PUSAT (HQ: PO -> GUDANG -> KIRIM SJ -> SARAN PO)'
      : 'LAPORAN SIKLUS & AUDIT BAHAN BAKU (END-TO-END: PO -> HQ -> OUTLET -> STOK)',
    margin + 7,
    headY + 10.5,
  )

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.2)
  doc.setTextColor(100, 116, 139)
  doc.text(
    `Cakupan: ${report.scope_label}  |  Target Buffer Re-Order: ${bufferSubtitle}  |  Valuasi: Hybrid (Faktur PO & Harga Master)`,
    margin + 7,
    headY + 15.3,
  )

  const rightX = pageWidth - margin
  doc.setFontSize(7.6)
  doc.setTextColor(51, 65, 85)
  doc.setFont('helvetica', 'bold')
  doc.text(`Periode: ${report.periode_label}`, rightX, headY + 4, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.text(`${report.start_date} s/d ${report.end_date} (${report.jumlah_hari} hari)`, rightX, headY + 8.5, {
    align: 'right',
  })
  doc.text(`Dicetak: ${printDate}`, rightX, headY + 13, { align: 'right' })

  let currentY = headY + 20

  // ── 6 KPI Alur End-to-End ──
  const t = report.totals
  const totalSelisihHqSj = t.selisih_hq_rp + t.selisih_sj_rp
  const selisihKpiVal = isHqOnly ? totalSelisihHqSj : t.total_selisih_rp
  const kpis: Array<{ label: string; value: string; sub: string; fill: [number, number, number]; text: [number, number, number] }> = [
    {
      label: '1. Saldo Awal',
      value: fmtRpPlain(t.saldo_awal_rp),
      sub: isHqOnly ? 'Gudang HQ' : 'HQ + Outlet',
      fill: [248, 250, 252],
      text: [30, 41, 59],
    },
    {
      label: '2. Belanja PO (Faktur)',
      value: fmtRpPlain(t.total_belanja_faktur_rp),
      sub: `Varian: ${fmtRpSigned(t.varian_harga_rp)}`,
      fill: [240, 253, 244],
      text: [16, 149, 106],
    },
    {
      label: isHqOnly ? '3. Keluar HQ (SJ)' : '3. Pakai POS',
      value: fmtRpPlain(isHqOnly ? t.keluar_hq_rp : t.pakai_pos_rp),
      sub: `Waste: ${fmtRpPlain(t.total_waste_rp)}`,
      fill: [255, 248, 241],
      text: [112, 22, 4],
    },
    {
      label: isHqOnly ? '4. Selisih HQ & SJ' : '4. Selisih 3 Titik',
      value: fmtRpSigned(selisihKpiVal),
      sub: isHqOnly
        ? `HQ ${fmtRpSigned(t.selisih_hq_rp)} | SJ ${fmtRpSigned(t.selisih_sj_rp)}`
        : `HQ ${fmtRpSigned(t.selisih_hq_rp)} | Out ${fmtRpSigned(t.selisih_outlet_rp)}`,
      fill: selisihKpiVal < 0 ? [254, 242, 242] : [248, 250, 252],
      text: selisihKpiVal < 0 ? [185, 28, 28] : [16, 149, 106],
    },
    {
      label: isHqOnly ? '5. Sisa Stok HQ' : '5. Sisa Stok Akhir',
      value: fmtRpPlain(t.stok_akhir_total_rp),
      sub: `In-Transit: ${fmtRpPlain(t.sj_in_transit_rp)}`,
      fill: [239, 246, 255],
      text: [29, 78, 216],
    },
    {
      label: '6. Estimasi Saran PO',
      value: fmtRpPlain(totalSaranPoRp),
      sub: `${countKritis} bahan kritis (<3h)`,
      fill: countKritis > 0 ? [254, 242, 242] : [255, 251, 235],
      text: countKritis > 0 ? [185, 28, 28] : [146, 64, 14],
    },
  ]

  const gap = 2.5
  const boxW = (pageWidth - margin * 2 - gap * 5) / 6
  const boxH = 14
  kpis.forEach((k, idx) => {
    const x = margin + idx * (boxW + gap)
    doc.setFillColor(k.fill[0], k.fill[1], k.fill[2])
    doc.setDrawColor(217, 194, 178)
    doc.roundedRect(x, currentY, boxW, boxH, 1.5, 1.5, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(5.8)
    doc.setTextColor(100, 116, 139)
    doc.text(k.label.toUpperCase(), x + 2.2, currentY + 3.8)
    doc.setFontSize(8.5)
    doc.setTextColor(k.text[0], k.text[1], k.text[2])
    doc.text(k.value, x + 2.2, currentY + 9)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(5.6)
    doc.setTextColor(100, 116, 139)
    doc.text(k.sub, x + 2.2, currentY + 12.6)
  })
  currentY += boxH + 4.5

  // ── 1. Tabel Siklus Lengkap Semua Bahan ──
  const sorted = [...enrichedItems].sort(
    (a, b) =>
      kategoriRank(a.kategori) - kategoriRank(b.kategori) ||
      a.kategori.localeCompare(b.kategori) ||
      a.nama.localeCompare(b.nama),
  )

  type RowMeta = { jenis: 'kategori' } | { jenis: 'item'; item: (typeof sorted)[number] }
  const rowMeta: RowMeta[] = []
  const body: any[] = []
  const COLS = 13
  let no = 0
  let katAktif: string | null = null

  for (const it of sorted) {
    const kat = (it.kategori || 'LAINNYA').toUpperCase()
    if (kat !== katAktif) {
      katAktif = kat
      rowMeta.push({ jenis: 'kategori' })
      body.push([{ content: kat, colSpan: COLS }])
    }

    const selisih3Titik = [
      it.ada_opname_hq && Math.abs(it.selisih_hq_qty) > 0.01 ? `HQ: ${fmtSignedQty(it.selisih_hq_qty, it)}` : null,
      Math.abs(it.selisih_sj_qty) > 0.01 ? `SJ: ${fmtSignedQty(it.selisih_sj_qty, it)}` : null,
      !isHqOnly && it.outlet_opname_count > 0 && Math.abs(it.selisih_outlet_qty) > 0.01
        ? `Out: ${fmtSignedQty(it.selisih_outlet_qty, it)}`
        : null,
    ]
      .filter(Boolean)
      .join('\n') || '0'

    rowMeta.push({ jenis: 'item', item: it })
    body.push([
      ++no,
      it.nama,
      fmtQty(isHqOnly ? it.saldo_awal_hq_qty : it.saldo_awal_total_qty, it),
      it.total_belanja_qty > 0
        ? `${fmtQty(it.total_belanja_qty, it)}\n(${fmtRpPlain(it.total_belanja_faktur_rp)})`
        : '0',
      it.kirim_sj_qty > 0
        ? `${fmtQty(it.kirim_sj_qty, it)}${it.sj_in_transit_qty > 0 ? `\n(Jalan: ${fmtQty(it.sj_in_transit_qty, it)})` : ''}`
        : '0',
      fmtQty(isHqOnly ? it.keluar_hq_qty : it.pakai_pos_qty, it),
      fmtQty(it.total_waste_qty, it),
      selisih3Titik,
      fmtRpSigned(isHqOnly ? it.selisih_hq_rp + it.selisih_sj_rp : it.total_selisih_rp),
      isHqOnly
        ? fmtQty(it.stok_akhir_hq_qty, it)
        : `${fmtQty(it.stok_siap_pakai_qty, it)}\n(HQ: ${fmtQty(it.stok_akhir_hq_qty, it)})`,
      it.ketahanan_hari !== null ? `${it.ketahanan_hari.toFixed(1)} hr` : '-',
      it.saran_po_qty > 0 ? `+${fmtQty(it.saran_po_qty, it)}` : '-',
      STATUS_PO_LABEL_PDF[it.status_stok],
    ])
  }

  autoTable(doc, {
    head: [
      [
        'No',
        'Bahan Baku',
        isHqOnly ? 'Awal HQ' : 'Awal Total',
        isHqOnly ? 'Masuk PO' : 'Belanja PO / DS',
        'Kirim SJ',
        isHqOnly ? 'Keluar HQ' : 'Pakai POS',
        'Waste',
        isHqOnly ? 'Selisih (HQ/SJ)' : 'Selisih (HQ/SJ/Out)',
        'Selisih (Rp)',
        isHqOnly ? 'Sisa HQ' : 'Sisa Akhir',
        'Tahan',
        isPerKategori ? 'Saran PO (Kat)' : `Saran PO (${targetHariBuffer}h)`,
        'Status',
      ],
    ],
    body,
    foot: [
      [
        '',
        'TOTAL NOMINAL',
        fmtRpPlain(t.saldo_awal_rp),
        fmtRpPlain(t.total_belanja_faktur_rp),
        `Jalan: ${fmtRpPlain(t.sj_in_transit_rp)}`,
        fmtRpPlain(isHqOnly ? t.keluar_hq_rp : t.pakai_pos_rp),
        fmtRpPlain(t.total_waste_rp),
        '',
        fmtRpSigned(selisihKpiVal),
        fmtRpPlain(t.stok_akhir_total_rp),
        '',
        fmtRpPlain(totalSaranPoRp),
        `${countKritis} Kritis`,
      ],
    ],
    startY: currentY,
    margin: { left: margin, right: margin },
    rowPageBreak: 'avoid',
    styles: {
      fontSize: 6.2,
      cellPadding: 1.4,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: [30, 41, 59],
      overflow: 'linebreak',
      valign: 'top',
    },
    headStyles: {
      fillColor: [112, 22, 4],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 6.1,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 7 },
      1: { fontStyle: 'bold', cellWidth: 33 },
      2: { halign: 'right', cellWidth: 19 },
      3: { halign: 'right', cellWidth: 24 },
      4: { halign: 'right', cellWidth: 22 },
      5: { halign: 'right', cellWidth: 19 },
      6: { halign: 'right', cellWidth: 15 },
      7: { halign: 'right', cellWidth: 26 },
      8: { halign: 'right', fontStyle: 'bold', cellWidth: 22 },
      9: { halign: 'right', cellWidth: 26 },
      10: { halign: 'center', cellWidth: 13 },
      11: { halign: 'right', fontStyle: 'bold', cellWidth: 22 },
      12: { halign: 'center', cellWidth: 17 },
    },
    didParseCell: (hookData: any) => {
      const meta = hookData.section === 'body' ? rowMeta[hookData.row.index] : undefined
      if (meta?.jenis === 'kategori') {
        hookData.cell.styles.fillColor = [241, 245, 249]
        hookData.cell.styles.textColor = [71, 85, 105]
        hookData.cell.styles.fontStyle = 'bold'
        hookData.cell.styles.halign = 'left'
        return
      }
      const it = meta?.jenis === 'item' ? meta.item : undefined
      if (!it) return
      if (hookData.column.index === 8 && it.total_selisih_rp !== 0) {
        hookData.cell.styles.textColor = it.total_selisih_rp < 0 ? [185, 28, 28] : [16, 149, 106]
      }
      if (hookData.column.index === 12) {
        if (it.status_stok === 'KRITIS_PO') {
          hookData.cell.styles.textColor = [185, 28, 28]
          hookData.cell.styles.fontStyle = 'bold'
        } else if (it.status_stok === 'RENCANA_PO') {
          hookData.cell.styles.textColor = [180, 83, 9]
          hookData.cell.styles.fontStyle = 'bold'
        }
      }
    },
  })

  // ── 2. Daftar Prioritas Re-Order PO (Siap Serahkan ke Purchasing) ──
  const needPo = enrichedItems
    .filter((it) => it.saran_po_qty > 0.01)
    .sort((a, b) => (a.ketahanan_hari ?? 999) - (b.ketahanan_hari ?? 999))

  let lastY = (doc as any).lastAutoTable?.finalY ?? currentY

  if (needPo.length > 0) {
    doc.addPage()
    let y = 12
    doc.setFillColor(242, 102, 34)
    doc.rect(margin, y, 4, 10, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(112, 22, 4)
    doc.text(
      `DAFTAR PRIORITAS RE-ORDER PO (TARGET BUFFER ${isPerKategori ? 'PER KATEGORI' : `${targetHariBuffer} HARI`})`,
      margin + 7,
      y + 4.5,
    )
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Total ${needPo.length} bahan membutuhkan pengadaan baru (estimasi ${fmtRpPlain(totalSaranPoRp)}). Sudah dikurangi sisa PO yang masih terbuka.`,
      margin + 7,
      y + 9,
    )

    autoTable(doc, {
      head: [
        [
          'No',
          'Bahan Baku',
          isHqOnly ? 'Rata Keluar HQ / Hari' : 'Rata Pakai / Hari',
          isHqOnly ? 'Stok Gudang HQ' : 'Stok Siap Pakai (HQ+Out)',
          'PO Terbuka',
          'Ketahanan',
          'Saran Qty PO Baru',
          'Estimasi Nilai PO',
          'Prioritas',
        ],
      ],
      body: needPo.map((it, idx) => [
        idx + 1,
        `${it.nama} (${it.kategori})`,
        fmtQty(it.rata_pakai_harian_qty, it),
        fmtQty(it.stok_siap_pakai_qty, it),
        it.po_terbuka_qty > 0 ? fmtQty(it.po_terbuka_qty, it) : '-',
        it.ketahanan_hari !== null ? `${it.ketahanan_hari.toFixed(1)} hari` : '-',
        `+${fmtQty(it.saran_po_qty, it)}`,
        fmtRpPlain(it.saran_po_rp),
        STATUS_PO_LABEL_PDF[it.status_stok],
      ]),
      startY: y + 13,
      margin: { left: margin, right: margin },
      rowPageBreak: 'avoid',
      styles: { fontSize: 7.2, cellPadding: 2, lineColor: [226, 232, 240], lineWidth: 0.2 },
      headStyles: { fillColor: [112, 22, 4], textColor: 255, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        1: { fontStyle: 'bold' },
        2: { halign: 'right', cellWidth: 28 },
        3: { halign: 'right', cellWidth: 34 },
        4: { halign: 'right', cellWidth: 26 },
        5: { halign: 'center', cellWidth: 22 },
        6: { halign: 'right', fontStyle: 'bold', cellWidth: 32 },
        7: { halign: 'right', fontStyle: 'bold', cellWidth: 30 },
        8: { halign: 'center', cellWidth: 22 },
      },
      alternateRowStyles: { fillColor: [255, 250, 245] },
    })

    lastY = (doc as any).lastAutoTable?.finalY ?? y
  }

  // ── 3. Blok Tanda Tangan ──
  let signY = lastY + 10
  if (signY + 32 > pageHeight - 10) {
    doc.addPage()
    signY = 18
  }

  const signW = 58
  const col1 = margin + 8
  const col2 = (pageWidth - signW) / 2
  const col3 = pageWidth - margin - signW - 8

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(71, 85, 105)
  doc.text('Disiapkan (Purchasing / Kitchen HQ):', col1, signY + 2)
  doc.line(col1, signY + 20, col1 + signW, signY + 20)
  doc.text('Nama: .........................................', col1, signY + 24)

  doc.text('Diperiksa (Finance / SPV):', col2, signY + 2)
  doc.line(col2, signY + 20, col2 + signW, signY + 20)
  doc.text('Nama: .........................................', col2, signY + 24)

  doc.text('Disetujui (Owner / Management):', col3, signY + 2)
  doc.line(col3, signY + 20, col3 + signW, signY + 20)
  doc.text('Nama: .........................................', col3, signY + 24)

  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(148, 163, 184)
    doc.text('Siklus & Audit Bahan End-to-End — Suka Shawarma', margin, pageHeight - 6)
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' })
  }

  doc.save(buildFilenameSiklusPdf(report))
}
