import type { MutasiBulananHqReport } from '@/app/actions/mutasiBulananHq'
import type { MutasiBulananItemHq, StatusPolaBulananHq } from '@/lib/stok/mutasiBulananHq'
import { formatAnalisaDetailPdf } from '@/lib/export/exportOpnameHqPdf'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import { getMaterialType } from '@/lib/stok/selisih'

const KATEGORI_ORDER = ['FOOD & BEVERAGE', 'BUMBU', 'PACKAGING', 'OPERASIONAL']
const kategoriRank = (k: string | null | undefined) => {
  const i = KATEGORI_ORDER.indexOf((k || '').toUpperCase())
  return i === -1 ? KATEGORI_ORDER.length : i
}

export const POLA_LABEL_PDF: Record<StatusPolaBulananHq, string> = {
  PAS: 'Pas',
  PANTUL_NOISE: 'Pantul (Noise)',
  BOCOR_PERMANEN: 'Bocor Permanen',
  SURPLUS_PERMANEN: 'Surplus Permanen',
  BELUM_OPNAME_PENUTUP: 'Tanpa Penutup',
}

function formatRpSigned(val: number): string {
  const abs = Math.abs(Math.round(val)).toLocaleString('id-ID')
  if (val < 0) return `-Rp ${abs}`
  if (val > 0) return `+Rp ${abs}`
  return 'Rp 0'
}

function formatRpPlain(val: number): string {
  return `Rp ${Math.round(val).toLocaleString('id-ID')}`
}

function formatQty(qty: number | null, item: MutasiBulananItemHq): string {
  if (qty === null || qty === undefined) return '-'
  if (Math.abs(qty) <= 0.001) return '0'
  return formatTriUnitSaldoFromGram(
    qty,
    item.satuan,
    item.satuan_tengah,
    item.faktor_tengah,
    item.satuan_kecil,
    item.faktor_tampilan,
    false,
  )
}

function formatSignedQty(qty: number, item: MutasiBulananItemHq): string {
  if (Math.abs(qty) <= 0.01) return '0'
  const sign = qty > 0 ? '+' : '-'
  return `${sign}${formatQty(Math.abs(qty), item)}`
}

function formatTanggalSingkat(ymd: string): string {
  const d = String(ymd || '').slice(0, 10)
  const [y, m, day] = d.split('-').map(Number)
  if (!y || !m || !day) return d || '-'
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function formatWaktuWib(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return (
    d.toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }) + ' WIB'
  )
}

export function buildFilenameMutasiBulananPdf(
  cutoff: Pick<MutasiBulananHqReport['cutoff'], 'start_date' | 'end_date'>,
): string {
  return `Mutasi_Opname_Bulanan_HQ_${cutoff.start_date}_sd_${cutoff.end_date}.pdf`
}

export function formatSesiPenyumbangPdf(item: MutasiBulananItemHq): string {
  if (!item.sesi_penyumbang || item.sesi_penyumbang.length === 0) {
    return item.frekuensi_opname > 0
      ? `Tidak ada selisih di sesi tengah bulan (${item.frekuensi_opname} sesi)`
      : 'Belum ada sesi opname'
  }
  const lines = item.sesi_penyumbang.map(
    (s) => `• ${formatTanggalSingkat(s.tanggal)}: ${formatSignedQty(s.selisih, item)}`,
  )
  if (item.frekuensi_selisih > item.sesi_penyumbang.length) {
    lines.push(`(+${item.frekuensi_selisih - item.sesi_penyumbang.length} sesi berselisih lain)`)
  }
  if (item.status_pola === 'PANTUL_NOISE') {
    lines.push(`Akumulasi absolut: ${formatQty(item.total_absolut_sesi_qty, item)} (saling meniadakan)`)
  }
  return lines.join('\n')
}

export async function exportMutasiBulananHqToPdf(report: MutasiBulananHqReport): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 10

  const { cutoff, totals } = report
  const printDate = formatWaktuWib(new Date().toISOString())

  // ── Kop Resmi Suka Shawarma ──
  const headerY = 11
  doc.setFillColor(242, 102, 34)
  doc.rect(margin, headerY, 4, 17, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13.5)
  doc.setTextColor(30, 41, 59)
  doc.text('SUKA SHAWARMA', margin + 7, headerY + 5)

  doc.setFontSize(9.5)
  doc.setTextColor(112, 22, 4)
  doc.text('LAPORAN MUTASI OPNAME BULANAN — GUDANG PUSAT (HQ)', margin + 7, headerY + 10.5)

  const awalDesc =
    cutoff.sumber_awal === 'opname_h1' && cutoff.opname_awal
      ? `Awal: Opname ${formatTanggalSingkat(cutoff.opname_awal.tanggal)} (${formatWaktuWib(cutoff.opname_awal.waktu_tutup)})`
      : `Awal: Saldo Sistem ${formatWaktuWib(cutoff.start_iso)}`
  const akhirDesc = cutoff.opname_penutup
    ? `Penutup: Opname ${formatTanggalSingkat(cutoff.opname_penutup.tanggal)} (${formatWaktuWib(cutoff.opname_penutup.waktu_tutup)})`
    : `Penutup: Belum ada opname final (s/d ${formatTanggalSingkat(cutoff.end_date)})`

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.2)
  doc.setTextColor(100, 116, 139)
  doc.text(`${awalDesc}  |  ${akhirDesc}`, margin + 7, headerY + 15.8)

  const rightX = pageWidth - margin
  doc.setFontSize(7.8)
  doc.setTextColor(51, 65, 85)
  doc.setFont('helvetica', 'bold')
  doc.text(`Lokasi: ${report.outlet_name}`, rightX, headerY + 4, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.text(`Periode: ${cutoff.periode_label} (${cutoff.jumlah_sesi_final} sesi final)`, rightX, headerY + 8.5, {
    align: 'right',
  })
  doc.text(`Dicetak: ${printDate}`, rightX, headerY + 13, { align: 'right' })

  let currentY = headerY + 21

  // ── 4 KPI Ringkasan ──
  const kpiBoxes: Array<{
    label: string
    value: string
    sub: string
    fill: [number, number, number]
    text: [number, number, number]
  }> = [
    {
      label: 'Total Masuk HQ (PO & Retur)',
      value: formatRpPlain(totals.total_masuk_rp),
      sub: `Saldo Awal: ${formatRpPlain(totals.saldo_awal_rp)}`,
      fill: [240, 253, 244],
      text: [16, 149, 106],
    },
    {
      label: 'Total Keluar HQ (SJ & Lain)',
      value: formatRpPlain(totals.total_keluar_rp),
      sub: `Waste Tercatat: ${formatRpPlain(totals.waste_rp)}`,
      fill: [255, 248, 241],
      text: [112, 22, 4],
    },
    {
      label: 'Selisih Netto 1 Bulan',
      value: formatRpSigned(totals.selisih_netto_rp),
      sub: `Loss: ${formatRpSigned(totals.total_loss_rp)} | Surplus: ${formatRpSigned(totals.total_surplus_rp)}`,
      fill: totals.selisih_netto_rp < 0 ? [254, 242, 242] : [248, 250, 252],
      text:
        totals.selisih_netto_rp < 0
          ? [185, 28, 28]
          : totals.selisih_netto_rp > 0
            ? [16, 149, 106]
            : [51, 65, 85],
    },
    {
      label: 'Klasifikasi Pola Bahan',
      value: `${totals.total_bocor_permanen} Bocor • ${totals.total_surplus_permanen} Surplus`,
      sub: `${totals.total_pantul_noise} Pantul (Noise) • ${totals.total_pas} Pas • ${totals.total_belum_penutup} Tanpa Penutup`,
      fill: [255, 251, 235],
      text: [146, 64, 14],
    },
  ]

  const gap = 3
  const totalW = pageWidth - margin * 2
  const boxW = (totalW - gap * 3) / 4
  const boxH = 14.5
  kpiBoxes.forEach((b, idx) => {
    const x = margin + idx * (boxW + gap)
    doc.setFillColor(b.fill[0], b.fill[1], b.fill[2])
    doc.setDrawColor(217, 194, 178)
    doc.roundedRect(x, currentY, boxW, boxH, 1.5, 1.5, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.3)
    doc.setTextColor(100, 116, 139)
    doc.text(b.label.toUpperCase(), x + 2.8, currentY + 4)
    doc.setFontSize(9.5)
    doc.setTextColor(b.text[0], b.text[1], b.text[2])
    doc.text(b.value, x + 2.8, currentY + 9.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.2)
    doc.setTextColor(100, 116, 139)
    doc.text(b.sub, x + 2.8, currentY + 13)
  })
  currentY += boxH + 4.5

  // ── 1. Tabel Mutasi 1 Bulan Penuh ──
  const tipeOf = (it: MutasiBulananItemHq) => getMaterialType(it.satuan, it.satuan_kecil, it.nama)
  const sortedItems = [...report.items].sort(
    (a, b) =>
      (tipeOf(a) === tipeOf(b) ? 0 : tipeOf(a) === 'bulk' ? -1 : 1) ||
      kategoriRank(a.kategori) - kategoriRank(b.kategori) ||
      a.kategori.localeCompare(b.kategori) ||
      a.nama.localeCompare(b.nama),
  )

  type RowMeta = { jenis: 'tipe' | 'kategori' } | { jenis: 'item'; item: MutasiBulananItemHq }
  const rowMeta: RowMeta[] = []
  const tableBody: any[] = []
  const COLS = 13
  let no = 0
  let tipeAktif: string | null = null
  let katAktif: string | null = null

  for (const item of sortedItems) {
    const tipe = tipeOf(item)
    if (tipe !== tipeAktif) {
      tipeAktif = tipe
      katAktif = null
      rowMeta.push({ jenis: 'tipe' })
      tableBody.push([
        {
          content: tipe === 'bulk' ? 'BULK MATERIAL (Ditimbang / Diukur)' : 'COUNT MATERIAL (Dihitung per Satuan)',
          colSpan: COLS,
        },
      ])
    }
    const kat = (item.kategori || 'LAINNYA').toUpperCase()
    if (kat !== katAktif) {
      katAktif = kat
      rowMeta.push({ jenis: 'kategori' })
      tableBody.push([{ content: kat, colSpan: COLS }])
    }

    rowMeta.push({ jenis: 'item', item })
    tableBody.push([
      ++no,
      item.nama,
      item.satuan,
      formatQty(item.saldo_awal_qty, item),
      formatQty(item.total_masuk_qty, item),
      formatQty(item.total_keluar_qty, item),
      formatQty(item.waste_qty, item),
      formatSignedQty(item.adjustment_lain_qty, item),
      formatQty(item.stok_teoritis_qty, item),
      item.stok_fisik_akhir_qty !== null ? formatQty(item.stok_fisik_akhir_qty, item) : '-',
      item.stok_fisik_akhir_qty !== null ? formatSignedQty(item.selisih_netto_qty, item) : '-',
      item.stok_fisik_akhir_qty !== null ? formatRpSigned(item.selisih_netto_rp) : '-',
      POLA_LABEL_PDF[item.status_pola],
    ])
  }

  autoTable(doc, {
    head: [
      [
        'No',
        'Bahan Baku',
        'Sat.',
        'Saldo Awal',
        'Masuk',
        'Keluar (SJ)',
        'Waste',
        'Adj.',
        'Teoritis',
        'Fisik Akhir',
        'Selisih Netto',
        'Selisih (Rp)',
        'Pola',
      ],
    ],
    body: tableBody,
    foot: [
      [
        '',
        'TOTAL NOMINAL (MASTER)',
        '',
        formatRpPlain(totals.saldo_awal_rp),
        formatRpPlain(totals.total_masuk_rp),
        formatRpPlain(totals.total_keluar_rp),
        formatRpPlain(totals.waste_rp),
        '',
        formatRpPlain(totals.stok_teoritis_rp),
        formatRpPlain(totals.stok_fisik_akhir_rp),
        `${totals.total_bocor_permanen + totals.total_surplus_permanen} Perm.`,
        formatRpSigned(totals.selisih_netto_rp),
        `${totals.total_pantul_noise} Pantul`,
      ],
    ],
    startY: currentY,
    margin: { left: margin, right: margin },
    styles: {
      fontSize: 6.4,
      cellPadding: 1.3,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: [30, 41, 59],
      overflow: 'linebreak',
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
      fontSize: 6.3,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 7 },
      1: { fontStyle: 'bold', cellWidth: 37 },
      2: { halign: 'center', cellWidth: 11 },
      3: { halign: 'right', cellWidth: 20 },
      4: { halign: 'right', cellWidth: 20 },
      5: { halign: 'right', cellWidth: 20 },
      6: { halign: 'right', cellWidth: 16 },
      7: { halign: 'right', cellWidth: 16 },
      8: { halign: 'right', cellWidth: 21 },
      9: { halign: 'right', cellWidth: 21 },
      10: { halign: 'right', fontStyle: 'bold', cellWidth: 22 },
      11: { halign: 'right', fontStyle: 'bold', cellWidth: 24 },
      12: { halign: 'center', cellWidth: 22 },
    },
    didParseCell: (hookData: any) => {
      const meta = hookData.section === 'body' ? rowMeta[hookData.row.index] : undefined
      if (meta?.jenis === 'tipe') {
        hookData.cell.styles.fillColor = [254, 243, 199]
        hookData.cell.styles.textColor = [146, 64, 14]
        hookData.cell.styles.fontStyle = 'bold'
        hookData.cell.styles.halign = 'left'
        return
      }
      if (meta?.jenis === 'kategori') {
        hookData.cell.styles.fillColor = [241, 245, 249]
        hookData.cell.styles.textColor = [71, 85, 105]
        hookData.cell.styles.fontStyle = 'bold'
        hookData.cell.styles.halign = 'left'
        return
      }
      const it = meta?.jenis === 'item' ? meta.item : undefined
      if (!it) return
      if ((hookData.column.index === 10 || hookData.column.index === 11) && Math.abs(it.selisih_netto_qty) > 0.01) {
        hookData.cell.styles.textColor = it.selisih_netto_qty < 0 ? [185, 28, 28] : [16, 149, 106]
      }
      if (hookData.column.index === 12) {
        if (it.status_pola === 'BOCOR_PERMANEN') {
          hookData.cell.styles.textColor = [185, 28, 28]
          hookData.cell.styles.fontStyle = 'bold'
        } else if (it.status_pola === 'PANTUL_NOISE') {
          hookData.cell.styles.textColor = [180, 83, 9]
          hookData.cell.styles.fontStyle = 'bold'
        } else if (it.status_pola === 'SURPLUS_PERMANEN') {
          hookData.cell.styles.textColor = [16, 149, 106]
          hookData.cell.styles.fontStyle = 'bold'
        }
      }
    },
  })

  // ── 2. Lampiran Analisa: Bocor/Surplus Permanen & Pantul (Noise) ──
  const fokusAudit = report.items
    .filter(
      (it) =>
        it.status_pola === 'BOCOR_PERMANEN' ||
        it.status_pola === 'SURPLUS_PERMANEN' ||
        it.status_pola === 'PANTUL_NOISE',
    )
    .sort((a, b) => {
      const rank = (p: StatusPolaBulananHq) => (p === 'BOCOR_PERMANEN' ? 0 : p === 'SURPLUS_PERMANEN' ? 1 : 2)
      return rank(a.status_pola) - rank(b.status_pola) || Math.abs(b.selisih_netto_rp) - Math.abs(a.selisih_netto_rp)
    })

  let lastY = (doc as any).lastAutoTable?.finalY ?? currentY

  if (fokusAudit.length > 0) {
    doc.addPage()
    let y = 13
    doc.setFillColor(242, 102, 34)
    doc.rect(margin, y, 4, 11, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(112, 22, 4)
    doc.text('LAMPIRAN AUDIT: BAHAN BOCOR/SURPLUS PERMANEN & POLA PANTUL (GUDANG HQ)', margin + 7, y + 4.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.3)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Merinci ${fokusAudit.length} bahan yang memerlukan tindak lanjut audit pada periode ${cutoff.periode_label}, termasuk tanggal sesi penyumbang & bukti dokumen.`,
      margin + 7,
      y + 9.5,
    )

    const auditBody = fokusAudit.map((it, idx) => [
      idx + 1,
      `${it.nama}\n[${POLA_LABEL_PDF[it.status_pola].toUpperCase()}]\n(${it.kategori})`,
      `Netto: ${formatSignedQty(it.selisih_netto_qty, it)}\nNilai: ${formatRpSigned(it.selisih_netto_rp)}\nFrekuensi: ${it.frekuensi_selisih}/${it.frekuensi_opname} sesi`,
      formatSesiPenyumbangPdf(it),
      it.status_pola === 'PANTUL_NOISE' && it.kemungkinan.length === 0
        ? 'Pola Pantul (Noise): selisih berulang di tengah bulan saling meniadakan. Fokus perbaikan pada disiplin hitung & input opname kru HQ.'
        : formatAnalisaDetailPdf(it.kemungkinan),
    ])

    autoTable(doc, {
      head: [
        [
          'No',
          'Bahan Baku & Pola',
          'Ringkasan Selisih 1 Bulan',
          'Sesi Penyumbang Terbesar',
          'Kemungkinan Penyebab & Bukti Detail',
        ],
      ],
      body: auditBody,
      startY: y + 14,
      margin: { left: margin, right: margin },
      rowPageBreak: 'avoid',
      styles: {
        fontSize: 7,
        cellPadding: 2.3,
        lineColor: [226, 232, 240],
        lineWidth: 0.25,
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
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { fontStyle: 'bold', cellWidth: 38 },
        2: { halign: 'left', cellWidth: 40 },
        3: { halign: 'left', cellWidth: 48 },
        4: { halign: 'left' },
      },
      alternateRowStyles: {
        fillColor: [255, 250, 245],
      },
    })

    lastY = (doc as any).lastAutoTable?.finalY ?? y
  }

  // ── Tanda Tangan Audit ──
  let signY = lastY + 10
  if (signY + 32 > pageHeight - 10) {
    doc.addPage()
    signY = 18
  }

  doc.setFont('helvetica', 'italic')
  doc.setFontSize(6.8)
  doc.setTextColor(120, 90, 60)
  doc.text(
    '* Rumus: Teoritis Akhir = Saldo Awal + Masuk (PO & Retur) - Keluar (SJ & Lain) - Waste ± Adj. Baris opname_selisih tengah bulan diabaikan agar selisih riil 1 bulan penuh terbaca utuh. Valuasi memakai Harga Beli Master.',
    margin,
    signY - 3,
  )

  const signW = 58
  const col1 = margin + 8
  const col2 = (pageWidth - signW) / 2
  const col3 = pageWidth - margin - signW - 8

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(71, 85, 105)

  doc.text('Dibuat Oleh (Staff / Kitchen HQ):', col1, signY + 3)
  doc.line(col1, signY + 21, col1 + signW, signY + 21)
  doc.text('Nama: .........................................', col1, signY + 25)

  doc.text('Diperiksa (SPV / Leader):', col2, signY + 3)
  doc.line(col2, signY + 21, col2 + signW, signY + 21)
  doc.text('Nama: .........................................', col2, signY + 25)

  doc.text('Mengetahui (Owner / Management):', col3, signY + 3)
  doc.line(col3, signY + 21, col3 + signW, signY + 21)
  doc.text('Nama: .........................................', col3, signY + 25)

  // Nomor halaman
  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(148, 163, 184)
    doc.text('Mutasi Opname Bulanan Gudang Pusat (HQ) — Suka Shawarma', margin, pageHeight - 6)
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' })
  }

  doc.save(buildFilenameMutasiBulananPdf(cutoff))
}
