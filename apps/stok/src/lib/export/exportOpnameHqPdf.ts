import type {
  OpnameHqItemReport,
  OpnameHqRekapReport,
  OpnameHqSessionReport,
} from '@/app/actions/opnameHqReport'
import type { KemungkinanSelisihHq } from '@/lib/stok/diagnosaSelisihHq'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import { getMaterialType } from '@/lib/stok/selisih'

const KATEGORI_ORDER = ['FOOD & BEVERAGE', 'BUMBU', 'PACKAGING', 'OPERASIONAL']
const kategoriRank = (k: string | null | undefined) => {
  const i = KATEGORI_ORDER.indexOf((k || '').toUpperCase())
  return i === -1 ? KATEGORI_ORDER.length : i
}

const TIPE_OPNAME_LABEL: Record<string, string> = {
  harian: 'Harian',
  mingguan: 'Mingguan',
  ad_hoc: 'Ad Hoc',
}

const STATUS_LABEL: Record<string, string> = {
  all: 'Semua Status',
  finalized: 'Selesai',
  pending_approval: 'Menunggu Leader',
  rejected: 'Ditolak',
  draft: 'Draft',
}

function formatRp(val: number): string {
  const abs = Math.abs(Math.round(val)).toLocaleString('id-ID')
  if (val < 0) return `-Rp ${abs}`
  if (val > 0) return `+Rp ${abs}`
  return 'Rp 0'
}

function formatRpPlain(val: number): string {
  return `Rp ${Math.round(val).toLocaleString('id-ID')}`
}

function formatQty(qty: number | null, item: OpnameHqItemReport): string {
  if (qty === null || qty === undefined) return '-'
  if (qty === 0) return '0'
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

function formatSelisihQty(item: OpnameHqItemReport): string {
  if (item.qty_fisik === null) return '-'
  if (Math.abs(item.selisih) <= 0.01) return '0'
  const sign = item.selisih > 0 ? '+' : '-'
  return `${sign}${formatQty(Math.abs(item.selisih), item)}`
}

function formatTanggalId(isoDate: string): string {
  const d = String(isoDate || '').slice(0, 10)
  const [y, m, day] = d.split('-').map(Number)
  if (!y || !m || !day) return isoDate || '-'
  return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('id-ID', {
    weekday: 'short',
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

/** Ringkasan 1 baris indikasi utama untuk kolom tabel ringkas. */
export function formatRingkasIndikasiPdf(kemungkinan: KemungkinanSelisihHq[]): string {
  if (!kemungkinan || kemungkinan.length === 0) return '-'
  const top = kemungkinan[0]
  const extra = kemungkinan.length > 1 ? ` (+${kemungkinan.length - 1} lainnya)` : ''
  return `${top.judul}${extra}`
}

/**
 * Format blok analisa detail untuk PDF secara rapi & bebas duplikasi:
 * - Tampilkan maksimal 3 kemungkinan terkuat (urut skor).
 * - Sembunyikan sinyal [RENDAH] bila sudah ada sinyal [TINGGI]/[SEDANG].
 * - Pisahkan antar poin dengan baris kosong agar nyaman dibaca.
 * - Baris "Dokumen:" hanya dicetak bila memang ada bukti dokumen spesifik.
 */
export function formatAnalisaDetailPdf(kemungkinan: KemungkinanSelisihHq[], maxItems = 3): string {
  if (!kemungkinan || kemungkinan.length === 0) return '-'
  const adaKuat = kemungkinan.some((k) => k.tingkat === 'tinggi' || k.tingkat === 'sedang')
  const relevan = adaKuat ? kemungkinan.filter((k) => k.tingkat !== 'rendah') : kemungkinan
  const tampil = relevan.slice(0, maxItems)

  const blok = tampil.map((k, idx) => {
    const level = k.tingkat.toUpperCase()
    const lines = [`${idx + 1}. [${level}] ${k.judul}`, `   ${k.detail}`]
    if (k.bukti && k.bukti.length > 0) {
      lines.push(`   Dokumen: ${k.bukti.join('  |  ')}`)
    }
    return lines.join('\n')
  })

  if (relevan.length > maxItems) {
    blok.push(`(+${relevan.length - maxItems} indikasi tambahan lainnya)`)
  }

  return blok.join('\n\n')
}

export function buildFilenameDetailPdf(session: Pick<OpnameHqSessionReport, 'tanggal' | 'id'>): string {
  const tgl = String(session.tanggal || '').slice(0, 10) || 'opname'
  return `Laporan_Opname_HQ_${tgl}_${session.id.slice(0, 8)}.pdf`
}

export function buildFilenameRekapPdf(rekap: Pick<OpnameHqRekapReport, 'start_date' | 'end_date'>): string {
  return `Rekap_Opname_HQ_${rekap.start_date}_sd_${rekap.end_date}.pdf`
}

function drawKopResmi(
  doc: any,
  opts: {
    judul: string
    subjudul: string
    rightLines: string[]
    margin: number
    pageWidth: number
  },
): number {
  const { margin, pageWidth } = opts
  const startY = 12

  doc.setFillColor(242, 102, 34) // Suka Orange
  doc.rect(margin, startY, 4, 16, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13.5)
  doc.setTextColor(30, 41, 59)
  doc.text('SUKA SHAWARMA', margin + 7.5, startY + 5)

  doc.setFontSize(9.5)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(112, 22, 4) // Suka Maroon
  doc.text(opts.judul, margin + 7.5, startY + 10.5)

  doc.setFontSize(7.5)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 116, 139)
  doc.text(opts.subjudul, margin + 7.5, startY + 15.5)

  const rightX = pageWidth - margin
  doc.setFontSize(7.8)
  doc.setTextColor(51, 65, 85)
  opts.rightLines.forEach((line, idx) => {
    doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal')
    doc.text(line, rightX, startY + 3.5 + idx * 4.2, { align: 'right' })
  })

  return startY + 21
}

function drawKpiBoxes(
  doc: any,
  startY: number,
  margin: number,
  pageWidth: number,
  boxes: Array<{ label: string; value: string; sub?: string; fill: [number, number, number]; text: [number, number, number] }>,
): number {
  const gap = 3.5
  const totalWidth = pageWidth - margin * 2
  const boxW = (totalWidth - gap * (boxes.length - 1)) / boxes.length
  const boxH = 15

  boxes.forEach((b, idx) => {
    const x = margin + idx * (boxW + gap)
    doc.setFillColor(b.fill[0], b.fill[1], b.fill[2])
    doc.setDrawColor(217, 194, 178)
    doc.roundedRect(x, startY, boxW, boxH, 1.5, 1.5, 'FD')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(6.5)
    doc.setTextColor(100, 116, 139)
    doc.text(b.label.toUpperCase(), x + 3, startY + 4.2)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(b.text[0], b.text[1], b.text[2])
    doc.text(b.value, x + 3, startY + 10)

    if (b.sub) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.5)
      doc.setTextColor(100, 116, 139)
      doc.text(b.sub, x + 3, startY + 13.5)
    }
  })

  return startY + boxH + 5
}

function drawSignatureBlock(doc: any, startY: number, margin: number, pageWidth: number, pageHeight: number) {
  let y = startY + 8
  if (y + 34 > pageHeight - 10) {
    doc.addPage()
    y = 18
  }

  // Catatan valuasi
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7)
  doc.setTextColor(120, 90, 60)
  doc.text(
    '* Estimasi Nilai Selisih (Rp) dihitung dari harga beli master bahan baku. Analisa kemungkinan selisih disusun otomatis dari jejak transaksi HQ & pola input opname.',
    margin,
    y - 3,
  )

  const signBoxWidth = 58
  const col1X = margin + 8
  const col2X = (pageWidth - signBoxWidth) / 2
  const col3X = pageWidth - margin - signBoxWidth - 8

  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(71, 85, 105)

  doc.text('Dibuat Oleh (Staff / Kitchen HQ):', col1X, y + 3)
  doc.line(col1X, y + 22, col1X + signBoxWidth, y + 22)
  doc.text('Nama: .........................................', col1X, y + 26)

  doc.text('Diperiksa (SPV / Leader):', col2X, y + 3)
  doc.line(col2X, y + 22, col2X + signBoxWidth, y + 22)
  doc.text('Nama: .........................................', col2X, y + 26)

  doc.text('Mengetahui (Owner / Management):', col3X, y + 3)
  doc.line(col3X, y + 22, col3X + signBoxWidth, y + 22)
  doc.text('Nama: .........................................', col3X, y + 26)
}

function addPageNumbers(doc: any, margin: number) {
  const totalPages = doc.getNumberOfPages()
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(148, 163, 184)
    doc.text(`Dokumen Internal Gudang Pusat (HQ) — Suka Shawarma`, margin, pageHeight - 6)
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' })
  }
}

function sortItemsForPdf(items: OpnameHqItemReport[]): OpnameHqItemReport[] {
  const tipeOf = (it: OpnameHqItemReport) => getMaterialType(it.satuan, it.satuan_kecil, it.nama)
  return [...items].sort(
    (a, b) =>
      (tipeOf(a) === tipeOf(b) ? 0 : tipeOf(a) === 'bulk' ? -1 : 1) ||
      kategoriRank(a.kategori) - kategoriRank(b.kategori) ||
      (a.kategori || '').localeCompare(b.kategori || '') ||
      a.nama.localeCompare(b.nama),
  )
}

/**
 * Ekspor PDF Satuan 1 Sesi Opname Gudang Pusat (HQ).
 * - Halaman 1+: Tabel seluruh bahan di-opname + estimasi nilai selisih (Rp)
 * - Bagian Analisa Detail: Penjabaran lengkap kemungkinan penyebab & bukti untuk bahan berselisih
 * - Blok Tanda Tangan Audit
 */
export async function exportOpnameHqDetailToPdf(session: OpnameHqSessionReport): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 12

  const printDate = formatWaktuWib(new Date().toISOString())
  const statusLabel = STATUS_LABEL[session.status] || session.status
  const tipeLabel = TIPE_OPNAME_LABEL[session.tipe] || session.tipe

  let currentY = drawKopResmi(doc, {
    judul: 'LAPORAN HASIL OPNAME STOK & ANALISA SELISIH — GUDANG PUSAT (HQ)',
    subjudul: `Tanggal: ${formatTanggalId(session.tanggal)} • Tipe: ${tipeLabel} • Status: ${statusLabel} • Petugas: ${session.petugas_nama || '-'}`,
    rightLines: [
      `Lokasi: ${session.outlet_name}`,
      `ID Sesi: ${session.id.slice(0, 8).toUpperCase()}`,
      `Waktu Finalisasi: ${session.status === 'finalized' ? formatWaktuWib(session.updated_at) : '-'}`,
      `Dicetak: ${printDate}`,
    ],
    margin,
    pageWidth,
  })

  if (session.notes) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(7.5)
    doc.setTextColor(84, 68, 55)
    doc.text(`Catatan Sesi: ${session.notes}`, margin, currentY)
    currentY += 4.5
  }

  currentY = drawKpiBoxes(doc, currentY, margin, pageWidth, [
    {
      label: 'Bahan Di-opname',
      value: `${session.total_counted} Bahan`,
      sub: `${session.total_pas} pas (0 selisih)`,
      fill: [255, 248, 241],
      text: [30, 41, 59],
    },
    {
      label: 'Bahan Berselisih',
      value: `${session.total_selisih} Bahan`,
      sub: session.total_kritis > 0 ? `${session.total_kritis} melebihi toleransi (kritis)` : 'Semua dalam batas',
      fill: session.total_kritis > 0 ? [254, 242, 242] : [255, 251, 235],
      text: session.total_kritis > 0 ? [185, 28, 28] : [146, 64, 14],
    },
    {
      label: 'Estimasi Loss / Surplus',
      value: formatRpPlain(Math.abs(session.total_loss_rp)),
      sub: `Loss: ${formatRp(session.total_loss_rp)} | Surplus: ${formatRp(session.total_surplus_rp)}`,
      fill: [255, 247, 237],
      text: [185, 28, 28],
    },
    {
      label: 'Estimasi Selisih Netto',
      value: formatRp(session.total_selisih_rp),
      sub: session.total_selisih_rp < 0 ? 'Netto kurang dari sistem' : session.total_selisih_rp > 0 ? 'Netto lebih dari sistem' : 'Seimbang',
      fill: [248, 250, 252],
      text: session.total_selisih_rp < 0 ? [185, 28, 28] : session.total_selisih_rp > 0 ? [16, 149, 106] : [51, 65, 85],
    },
  ])

  // ── 1. Tabel Semua Bahan Di-opname ──
  const sorted = sortItemsForPdf(session.items)
  type RowMeta = { jenis: 'tipe' | 'kategori' } | { jenis: 'item'; item: OpnameHqItemReport }
  const rowMeta: RowMeta[] = []
  const body: any[] = []
  const COLS = 9
  let no = 0
  let tipeAktif: string | null = null
  let katAktif: string | null = null

  for (const item of sorted) {
    const tipe = getMaterialType(item.satuan, item.satuan_kecil, item.nama)
    if (tipe !== tipeAktif) {
      tipeAktif = tipe
      katAktif = null
      rowMeta.push({ jenis: 'tipe' })
      body.push([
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
      body.push([{ content: kat, colSpan: COLS }])
    }

    const statusItem =
      item.qty_fisik === null
        ? 'Belum dihitung'
        : Math.abs(item.selisih) <= 0.01
          ? 'Pas'
          : item.flagged
            ? 'Kritis !'
            : 'Dalam Batas'

    rowMeta.push({ jenis: 'item', item })
    body.push([
      ++no,
      item.nama,
      item.satuan,
      formatQty(item.qty_system, item),
      formatQty(item.qty_fisik, item),
      formatSelisihQty(item),
      statusItem,
      item.qty_fisik !== null ? formatRp(item.selisih_rp) : '-',
      formatRingkasIndikasiPdf(item.kemungkinan),
    ])
  }

  autoTable(doc, {
    head: [
      [
        'No',
        'Bahan Baku',
        'Satuan',
        'Stok Sistem',
        'Stok Fisik',
        'Selisih (Qty)',
        'Status',
        'Estimasi (Rp)',
        'Indikasi Penyebab Utama',
      ],
    ],
    body,
    foot: [
      [
        '',
        'TOTAL',
        '',
        '',
        `${session.total_counted} Bahan`,
        `${session.total_selisih} Berselisih`,
        `${session.total_kritis} Kritis`,
        formatRp(session.total_selisih_rp),
        '',
      ],
    ],
    startY: currentY,
    margin: { left: margin, right: margin },
    styles: {
      fontSize: 7,
      cellPadding: 1.5,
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
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { fontStyle: 'bold', cellWidth: 44 },
      2: { halign: 'center', cellWidth: 14 },
      3: { halign: 'right', cellWidth: 26 },
      4: { halign: 'right', cellWidth: 26 },
      5: { halign: 'right', cellWidth: 26 },
      6: { halign: 'center', cellWidth: 18 },
      7: { halign: 'right', fontStyle: 'bold', cellWidth: 26 },
      8: { halign: 'left' },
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
      const rowItem = meta?.jenis === 'item' ? meta.item : undefined
      if (!rowItem) return
      if (hookData.column.index === 6 && rowItem.flagged) {
        hookData.cell.styles.textColor = [185, 28, 28]
        hookData.cell.styles.fontStyle = 'bold'
      }
      if ((hookData.column.index === 5 || hookData.column.index === 7) && Math.abs(rowItem.selisih) > 0.01) {
        hookData.cell.styles.textColor = rowItem.selisih < 0 ? [185, 28, 28] : [16, 149, 106]
      }
    },
  })

  // ── 2. Bagian Analisa Detail Kemungkinan Penyebab Selisih ──
  const itemsBerselisih = session.items
    .filter((it) => it.qty_fisik !== null && Math.abs(it.selisih) > 0.01)
    .sort((a, b) => Number(b.flagged) - Number(a.flagged) || Math.abs(b.selisih_rp) - Math.abs(a.selisih_rp))

  let lastY = (doc as any).lastAutoTable?.finalY ?? currentY

  if (itemsBerselisih.length > 0) {
    if (lastY + 35 > pageHeight - 15) {
      doc.addPage()
      lastY = 14
    } else {
      lastY += 8
    }

    doc.setFillColor(242, 102, 34)
    doc.rect(margin, lastY, 3.5, 10, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(112, 22, 4)
    doc.text('ANALISA DETAIL KEMUNGKINAN PENYEBAB SELISIH (GUDANG HQ)', margin + 6.5, lastY + 4.5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Jendela audit transaksi: ${formatWaktuWib(session.periode_awal_iso)} s/d ${formatWaktuWib(session.periode_akhir_iso)} • Diurutkan berdasarkan prioritas & dampak nominal.`,
      margin + 6.5,
      lastY + 9,
    )

    const detailBody = itemsBerselisih.map((it, idx) => [
      idx + 1,
      `${it.nama}\n(${it.kategori}${it.flagged ? ' • KRITIS' : ''})`,
      `Sistem: ${formatQty(it.qty_system, it)}\nFisik: ${formatQty(it.qty_fisik, it)}\nSelisih: ${formatSelisihQty(it)}`,
      formatRp(it.selisih_rp),
      formatAnalisaDetailPdf(it.kemungkinan),
    ])

    autoTable(doc, {
      head: [['No', 'Bahan Baku', 'Perbandingan Qty', 'Estimasi (Rp)', 'Kemungkinan Penyebab & Bukti Detail']],
      body: detailBody,
      startY: lastY + 13,
      margin: { left: margin, right: margin },
      rowPageBreak: 'avoid',
      styles: {
        fontSize: 7.2,
        cellPadding: 2.4,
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
        0: { halign: 'center', cellWidth: 9 },
        1: { fontStyle: 'bold', cellWidth: 42 },
        2: { halign: 'left', cellWidth: 44 },
        3: { halign: 'right', fontStyle: 'bold', cellWidth: 28 },
        4: { halign: 'left' },
      },
      alternateRowStyles: {
        fillColor: [255, 250, 245],
      },
      didParseCell: (hookData: any) => {
        if (hookData.section === 'body' && hookData.column.index === 3) {
          const it = itemsBerselisih[hookData.row.index]
          if (it) {
            hookData.cell.styles.textColor = it.selisih_rp < 0 ? [185, 28, 28] : [16, 149, 106]
          }
        }
      },
    })

    lastY = (doc as any).lastAutoTable?.finalY ?? lastY
  }

  drawSignatureBlock(doc, lastY, margin, pageWidth, pageHeight)
  addPageNumbers(doc, margin)
  doc.save(buildFilenameDetailPdf(session))
}

/**
 * Ekspor PDF Rekap Periode Riwayat Opname Gudang Pusat (HQ).
 * - Halaman 1: Ringkasan eksekutif & tabel seluruh sesi opname dalam periode filter aktif
 * - Bagian 2+: Detail selisih & analisa kemungkinan penyebab per sesi (khusus bahan berselisih)
 * - Blok Tanda Tangan Audit
 */
export async function exportOpnameHqRekapToPdf(rekap: OpnameHqRekapReport): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 12

  const printDate = formatWaktuWib(new Date().toISOString())
  const statusLabel = STATUS_LABEL[rekap.status_filter] || rekap.status_filter

  let currentY = drawKopResmi(doc, {
    judul: 'REKAPITULASI RIWAYAT OPNAME & ANALISA SELISIH — GUDANG PUSAT (HQ)',
    subjudul: `Periode: ${rekap.periode_label} (${rekap.start_date} s/d ${rekap.end_date}) • Filter Status: ${statusLabel}`,
    rightLines: [
      `Lokasi: ${rekap.outlet_name}`,
      `Total Sesi: ${rekap.totals.total_sesi} Opname`,
      `Dicetak: ${printDate}`,
    ],
    margin,
    pageWidth,
  })

  currentY = drawKpiBoxes(doc, currentY, margin, pageWidth, [
    {
      label: 'Total Sesi Opname',
      value: `${rekap.totals.total_sesi} Sesi`,
      sub: `${rekap.totals.total_item_dihitung} total hitungan bahan`,
      fill: [255, 248, 241],
      text: [30, 41, 59],
    },
    {
      label: 'Temuan Berselisih',
      value: `${rekap.totals.total_item_berselisih} Item`,
      sub: `${rekap.totals.total_item_kritis} melebihi toleransi (kritis)`,
      fill: rekap.totals.total_item_kritis > 0 ? [254, 242, 242] : [255, 251, 235],
      text: rekap.totals.total_item_kritis > 0 ? [185, 28, 28] : [146, 64, 14],
    },
    {
      label: 'Akumulasi Loss / Surplus',
      value: formatRpPlain(Math.abs(rekap.totals.total_loss_rp)),
      sub: `Loss: ${formatRp(rekap.totals.total_loss_rp)} | Surplus: ${formatRp(rekap.totals.total_surplus_rp)}`,
      fill: [255, 247, 237],
      text: [185, 28, 28],
    },
    {
      label: 'Estimasi Selisih Netto',
      value: formatRp(rekap.totals.total_selisih_rp),
      sub: 'Akumulasi periode terpilih',
      fill: [248, 250, 252],
      text:
        rekap.totals.total_selisih_rp < 0
          ? [185, 28, 28]
          : rekap.totals.total_selisih_rp > 0
            ? [16, 149, 106]
            : [51, 65, 85],
    },
  ])

  // ── 1. Tabel Ringkasan Semua Sesi Opname ──
  const summaryBody = rekap.sessions.map((s, idx) => [
    idx + 1,
    formatTanggalId(s.tanggal),
    TIPE_OPNAME_LABEL[s.tipe] || s.tipe,
    s.petugas_nama || '-',
    STATUS_LABEL[s.status] || s.status,
    `${s.total_counted}`,
    `${s.total_pas}`,
    `${s.total_selisih}`,
    `${s.total_kritis}`,
    formatRp(s.total_selisih_rp),
  ])

  autoTable(doc, {
    head: [
      ['No', 'Tanggal Opname', 'Tipe', 'Petugas', 'Status', 'Dihitung', 'Pas', 'Selisih', 'Kritis', 'Estimasi Selisih (Rp)'],
    ],
    body: summaryBody,
    foot: [
      [
        '',
        'TOTAL PERIODE',
        '',
        '',
        `${rekap.totals.total_sesi} Sesi`,
        `${rekap.totals.total_item_dihitung}`,
        '',
        `${rekap.totals.total_item_berselisih}`,
        `${rekap.totals.total_item_kritis}`,
        formatRp(rekap.totals.total_selisih_rp),
      ],
    ],
    startY: currentY,
    margin: { left: margin, right: margin },
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      textColor: [30, 41, 59],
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
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { fontStyle: 'bold', cellWidth: 38 },
      2: { halign: 'center', cellWidth: 20 },
      3: { halign: 'left' },
      4: { halign: 'center', cellWidth: 28 },
      5: { halign: 'center', cellWidth: 16 },
      6: { halign: 'center', cellWidth: 14 },
      7: { halign: 'center', cellWidth: 16 },
      8: { halign: 'center', cellWidth: 16 },
      9: { halign: 'right', fontStyle: 'bold', cellWidth: 34 },
    },
    didParseCell: (hookData: any) => {
      if (hookData.section === 'body') {
        const s = rekap.sessions[hookData.row.index]
        if (!s) return
        if (hookData.column.index === 8 && s.total_kritis > 0) {
          hookData.cell.styles.textColor = [185, 28, 28]
          hookData.cell.styles.fontStyle = 'bold'
        }
        if (hookData.column.index === 9 && s.total_selisih_rp !== 0) {
          hookData.cell.styles.textColor = s.total_selisih_rp < 0 ? [185, 28, 28] : [16, 149, 106]
        }
      }
    },
  })

  // ── 2. Bagian Detail Selisih & Analisa Kemungkinan Penyebab per Sesi ──
  const sessionsWithDiff = rekap.sessions.filter((s) => s.total_selisih > 0)
  let lastY = (doc as any).lastAutoTable?.finalY ?? currentY

  if (sessionsWithDiff.length > 0) {
    doc.addPage()
    let sectionY = 14

    doc.setFillColor(242, 102, 34)
    doc.rect(margin, sectionY, 4, 12, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(112, 22, 4)
    doc.text('DETAIL SELISIH & ANALISA KEMUNGKINAN PENYEBAB PER SESI (GUDANG HQ)', margin + 7.5, sectionY + 5)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Menampilkan khusus bahan yang berselisih dari ${sessionsWithDiff.length} sesi opname pada periode ${rekap.periode_label}.`,
      margin + 7.5,
      sectionY + 10,
    )
    sectionY += 16

    for (const s of sessionsWithDiff) {
      if (sectionY + 32 > pageHeight - 14) {
        doc.addPage()
        sectionY = 14
      }

      // Header bar per sesi
      doc.setFillColor(254, 243, 199)
      doc.setDrawColor(245, 158, 11)
      doc.roundedRect(margin, sectionY, pageWidth - margin * 2, 7.5, 1.5, 1.5, 'FD')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.2)
      doc.setTextColor(146, 64, 14)
      doc.text(
        `${formatTanggalId(s.tanggal).toUpperCase()} • ${TIPE_OPNAME_LABEL[s.tipe] || s.tipe} • Petugas: ${s.petugas_nama || '-'} • Status: ${STATUS_LABEL[s.status] || s.status}`,
        margin + 3.5,
        sectionY + 5,
      )

      doc.setTextColor(s.total_selisih_rp < 0 ? 185 : 16, s.total_selisih_rp < 0 ? 28 : 149, s.total_selisih_rp < 0 ? 28 : 106)
      doc.text(
        `${s.total_selisih} Bahan Berselisih (${s.total_kritis} Kritis) • Netto: ${formatRp(s.total_selisih_rp)}`,
        pageWidth - margin - 3.5,
        sectionY + 5,
        { align: 'right' },
      )

      sectionY += 9.5

      const diffItems = s.items
        .filter((it) => it.qty_fisik !== null && Math.abs(it.selisih) > 0.01)
        .sort((a, b) => Number(b.flagged) - Number(a.flagged) || Math.abs(b.selisih_rp) - Math.abs(a.selisih_rp))

      const sessionBody = diffItems.map((it, idx) => [
        idx + 1,
        `${it.nama}\n(${it.kategori})`,
        formatQty(it.qty_system, it),
        formatQty(it.qty_fisik, it),
        formatSelisihQty(it),
        it.flagged ? 'Kritis !' : 'Toleransi',
        formatRp(it.selisih_rp),
        formatAnalisaDetailPdf(it.kemungkinan),
      ])

      autoTable(doc, {
        head: [['No', 'Bahan Baku', 'Sistem', 'Fisik', 'Selisih', 'Status', 'Estimasi (Rp)', 'Analisa Detail Kemungkinan Penyebab & Bukti']],
        body: sessionBody,
        startY: sectionY,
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
          1: { fontStyle: 'bold', cellWidth: 35 },
          2: { halign: 'right', cellWidth: 20 },
          3: { halign: 'right', cellWidth: 20 },
          4: { halign: 'right', fontStyle: 'bold', cellWidth: 22 },
          5: { halign: 'center', cellWidth: 16 },
          6: { halign: 'right', fontStyle: 'bold', cellWidth: 27 },
          7: { halign: 'left' },
        },
        alternateRowStyles: {
          fillColor: [255, 250, 245],
        },
        didParseCell: (hookData: any) => {
          if (hookData.section !== 'body') return
          const it = diffItems[hookData.row.index]
          if (!it) return
          if (hookData.column.index === 5 && it.flagged) {
            hookData.cell.styles.textColor = [185, 28, 28]
            hookData.cell.styles.fontStyle = 'bold'
          }
          if (hookData.column.index === 4 || hookData.column.index === 6) {
            hookData.cell.styles.textColor = it.selisih < 0 ? [185, 28, 28] : [16, 149, 106]
          }
        },
      })

      sectionY = ((doc as any).lastAutoTable?.finalY ?? sectionY) + 6
    }

    lastY = sectionY
  }

  drawSignatureBlock(doc, lastY, margin, pageWidth, pageHeight)
  addPageNumbers(doc, margin)
  doc.save(buildFilenameRekapPdf(rekap))
}
