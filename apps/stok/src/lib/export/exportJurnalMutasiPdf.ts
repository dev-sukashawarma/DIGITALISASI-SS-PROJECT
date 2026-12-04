import { ReconciliationSnapshotResponse } from '@/app/actions/jurnalMutasi'
import { formatTriUnitSaldoFromGram } from '@/lib/format/compositeUnit'
import {
  getAturanSusutPos,
  getMaterialType,
  getThresholdPersen,
  isSelisihFlagged,
  THRESHOLD_BULK_PERSEN,
  SUSUT_POS_AYAM_SAPI_PERSEN,
  SUSUT_POS_KENTANG_PERSEN,
  SUSUT_POS_SAOS_PERSEN,
} from '@/lib/stok/selisih'

// Urutan kategori sama dengan tabel Rekonsiliasi & papan monitoring; kategori lain di akhir.
const KATEGORI_ORDER = ['FOOD & BEVERAGE', 'BUMBU', 'PACKAGING', 'OPERASIONAL']
const kategoriRank = (k: string | null | undefined) => {
  const i = KATEGORI_ORDER.indexOf((k || '').toUpperCase())
  return i === -1 ? KATEGORI_ORDER.length : i
}
const TIPE_LABEL = {
  bulk: `BULK MATERIAL (ditimbang / diukur) -- susut POS: Ayam & Sapi ${SUSUT_POS_AYAM_SAPI_PERSEN}% (2x), Kentang ${SUSUT_POS_KENTANG_PERSEN}%, Saos ${SUSUT_POS_SAOS_PERSEN}%; bulk lain ${THRESHOLD_BULK_PERSEN}% stok sistem`,
  count: 'COUNT MATERIAL (dihitung per satuan) -- toleransi 0%',
} as const

function formatRp(val: number): string {
  return `Rp ${Math.round(val).toLocaleString('id-ID')}`
}

function formatQty(qty: number, item: any): string {
  if (qty === 0) return '0'
  return formatTriUnitSaldoFromGram(
    qty,
    item.satuan,
    item.satuan_tengah,
    item.faktor_tengah,
    item.satuan_kecil,
    item.faktor_tampilan,
    false
  )
}

/**
 * Ekspor Laporan Rekonsiliasi & Jurnal Mutasi Bahan Baku ke PDF
 * Halaman 1: Tabel Utama Mutasi (Saldo Awal, Masuk, Pakai, Waste, Sistem, Fisik, Selisih) + Tanda Tangan
 * Halaman 2+: Lampiran Rincian Pemakaian Bahan Baku per Menu POS yang terjual
 */
/** Nama bahan di PDF; tanda * = sebagian nilainya harga perkiraan (tanpa harga surat jalan). */
export function namaItemPdf(item: { nama: string; harga_perkiraan_qty?: number }): string {
  return (item.harga_perkiraan_qty ?? 0) > 0 ? `${item.nama} *` : item.nama
}

export async function exportReconciliationToPdf(data: ReconciliationSnapshotResponse) {
  const { jsPDF } = await import('jspdf')
  const autoTable = (await import('jspdf-autotable')).default

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 12
  let currentY = 14
  const isAll = data.outlet.id === 'ALL'

  // ── Header / Kop Resmi Suka Shawarma ──
  doc.setFillColor(242, 102, 34) // Suka Orange
  doc.rect(margin, currentY, 4, 16, 'F')

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(30, 41, 59)
  doc.text('SUKA SHAWARMA', margin + 8, currentY + 5)

  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(242, 102, 34)
  doc.text('LAPORAN REKONSILIASI & MUTASI BAHAN BAKU', margin + 8, currentY + 11)

  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 116, 139)
  doc.text(
    isAll
      ? 'Rekapitulasi Konsolidasi Semua Outlet: Masuk (Inbound), Pemakaian POS, dan Waste'
      : 'Audit Alur Persediaan: Awal + Masuk - Pemakaian POS - Waste +/- Mutasi Lain = Sistem vs Hasil Fisik',
    margin + 8,
    currentY + 16
  )

  // Right Metadata
  const rightX = pageWidth - margin
  doc.setFontSize(8)
  doc.setTextColor(51, 65, 85)
  doc.text(`Cabang: ${data.outlet.name}`, rightX, currentY + 4, { align: 'right' })

  // Mode rentang: pakai tanggal yang dipilih pengguna. start_date/end_date kini = batas
  // jendela sebenarnya (waktu tutup opname, UTC), jadi slice(0,10)-nya bisa sehari meleset.
  const tglMulai = data.period.tanggal_mulai ?? data.period.start_date.slice(0, 10)
  const tglAkhir = data.period.tanggal_akhir ?? data.period.end_date.slice(0, 10)
  let periodeLabel = `${tglMulai} s/d ${tglAkhir}`
  if (data.period.mode === 'opname_session' && data.period.opname_terpilih) {
    periodeLabel = `Sesi Opname: ${data.period.opname_terpilih.tanggal} (${data.period.opname_terpilih.tipe})`
  } else if (data.period.opname_terpilih) {
    periodeLabel = `${tglMulai} s/d ${tglAkhir} (Opname: ${data.period.opname_terpilih.tanggal})`
  }
  doc.text(periodeLabel, rightX, currentY + 9, { align: 'right' })

  const printDate = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  doc.text(`Dicetak: ${printDate}`, rightX, currentY + 14, { align: 'right' })

  currentY += 22

  // ── 1. Tabel Utama Rekonsiliasi Mutasi ──
  const tableHeaders = isAll
    ? [
        'No',
        'Bahan Baku',
        'Satuan',
        'Masuk (Inbound)',
        'Nilai Masuk (Rp)',
        'Pemakaian POS',
        'Nilai Pakai (Rp)',
        'Waste',
        'Nilai Waste (Rp)',
      ]
    : [
        'No',
        'Bahan Baku',
        'Satuan',
        'Saldo Awal',
        'Masuk',
        'Pemakaian',
        'Waste',
        'Stok Sistem',
        'Stok Fisik',
        'Selisih (Qty)',
        'Threshold',
        'Selisih (Rp)',
      ]

  // Urutkan: Bulk dulu lalu Count (sama dengan detail opname), di dalamnya per kategori, lalu nama.
  const tipeOf = (item: (typeof data.items)[number]) => getMaterialType(item.satuan, item.satuan_kecil, item.nama)
  const sortedItems = [...data.items].sort(
    (a, b) =>
      (tipeOf(a) === tipeOf(b) ? 0 : tipeOf(a) === 'bulk' ? -1 : 1) ||
      kategoriRank(a.kategori) - kategoriRank(b.kategori) ||
      (a.kategori || '').localeCompare(b.kategori || '') ||
      a.nama.localeCompare(b.nama)
  )

  // Toleransi selisih opname -- aturan yang sama dengan form opname & approval.
  // Hanya dinilai bila ada hitung fisik; tanpa itu selisih tidak bermakna.
  const lewat = (item: (typeof data.items)[number]) =>
    item.stok_fisik_qty !== null &&
    isSelisihFlagged(item.selisih_qty, item.stok_sistem_qty, item.satuan, item.satuan_kecil, item.nama, item.pakai_qty)
  const jumlahLewat = sortedItems.filter(lewat).length

  // Tiap baris body membawa jenisnya: judul tipe, judul kategori, atau bahan.
  type RowMeta = { jenis: 'tipe' | 'kategori' } | { jenis: 'item'; item: (typeof data.items)[number] }
  const rowMeta: RowMeta[] = []
  const tableBody: any[] = []
  const COLS = tableHeaders.length
  let no = 0
  let tipeAktif: string | null = null
  let kategoriAktif: string | null = null
  for (const item of sortedItems) {
    const tipe = tipeOf(item)
    if (tipe !== tipeAktif) {
      tipeAktif = tipe
      kategoriAktif = null
      rowMeta.push({ jenis: 'tipe' })
      tableBody.push([{ content: TIPE_LABEL[tipe], colSpan: COLS }])
    }
    const kat = (item.kategori || 'LAINNYA').toUpperCase()
    if (kat !== kategoriAktif) {
      kategoriAktif = kat
      rowMeta.push({ jenis: 'kategori' })
      tableBody.push([{ content: kat, colSpan: COLS }])
    }

    rowMeta.push({ jenis: 'item', item })
    if (isAll) {
      tableBody.push([
        ++no,
        namaItemPdf(item),
        item.satuan,
        formatQty(item.masuk_qty, item),
        formatRp(item.masuk_rp),
        formatQty(item.pakai_qty, item),
        formatRp(item.pakai_rp),
        formatQty(item.waste_qty, item),
        formatRp(item.waste_rp),
      ])
    } else {
      const selisihQtyStr =
        item.stok_fisik_qty === null
          ? '-'
          : item.selisih_qty === 0
          ? '0'
          : item.selisih_qty > 0
          ? `+${formatQty(item.selisih_qty, item)}`
          : formatQty(item.selisih_qty, item)

      const selisihRpStr =
        item.stok_fisik_qty === null
          ? '-'
          : item.selisih_rp === 0
          ? 'Rp 0'
          : `${item.selisih_rp > 0 ? '+' : ''}${formatRp(item.selisih_rp)}`

      const thresholdPct = getThresholdPersen(item.satuan, item.satuan_kecil, item.nama)
      const isBasisPos = getAturanSusutPos(item.nama) !== null
      const thresholdLabel = `${thresholdPct}%${isBasisPos ? ' POS' : ''}${lewat(item) ? ' !' : ''}`
      const stokSistemCell =
        Math.abs(item.mutasi_lain_qty) > 0.01
          ? `${formatQty(item.stok_sistem_qty, item)}\n(Lain: ${item.mutasi_lain_qty > 0 ? '+' : ''}${formatQty(item.mutasi_lain_qty, item)})`
          : formatQty(item.stok_sistem_qty, item)

      tableBody.push([
        ++no,
        namaItemPdf(item),
        item.satuan,
        formatQty(item.saldo_awal_qty, item),
        formatQty(item.masuk_qty, item),
        formatQty(item.pakai_qty, item),
        formatQty(item.waste_qty, item),
        stokSistemCell,
        item.stok_fisik_qty !== null ? formatQty(item.stok_fisik_qty, item) : '-',
        selisihQtyStr,
        thresholdLabel,
        selisihRpStr,
      ])
    }
  }

  // Tambahkan baris total
  const totalSelisihStr = `${data.totals.total_selisih_rp > 0 ? '+' : ''}${formatRp(data.totals.total_selisih_rp)}`
  const totalMutasiLainRp = data.totals.total_mutasi_lain_rp ?? 0
  const totalSistemCell =
    Math.abs(totalMutasiLainRp) >= 1
      ? `${formatRp(data.totals.total_sistem_rp)}\n(Lain: ${totalMutasiLainRp > 0 ? '+' : '-'}${formatRp(Math.abs(totalMutasiLainRp))})`
      : formatRp(data.totals.total_sistem_rp)

  autoTable(doc, {
    head: [tableHeaders],
    body: tableBody,
    foot: [
      isAll
        ? [
            '',
            'TOTAL NOMINAL',
            '',
            '',
            formatRp(data.totals.total_masuk_rp),
            '',
            formatRp(data.totals.total_pakai_rp),
            '',
            formatRp(data.totals.total_waste_rp),
          ]
        : [
            '',
            'TOTAL NOMINAL',
            '',
            formatRp(data.totals.total_awal_rp),
            formatRp(data.totals.total_masuk_rp),
            formatRp(data.totals.total_pakai_rp),
            formatRp(data.totals.total_waste_rp),
            totalSistemCell,
            formatRp(data.totals.total_fisik_rp),
            `${data.totals.bahan_berselisih_count} Bahan`,
            `${jumlahLewat} lewat`,
            totalSelisihStr,
          ],
    ],
    startY: currentY,
    tableWidth: 'auto',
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
      fillColor: [112, 22, 4], // Suka Brown Maroon
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    columnStyles: isAll
      ? {
          0: { halign: 'center', cellWidth: 10 },
          1: { fontStyle: 'bold' },
          2: { halign: 'center', cellWidth: 18 },
          3: { halign: 'right', cellWidth: 32 },
          4: { halign: 'right', cellWidth: 32 },
          5: { halign: 'right', cellWidth: 32 },
          6: { halign: 'right', cellWidth: 32 },
          7: { halign: 'right', cellWidth: 32 },
          8: { halign: 'right', cellWidth: 32 },
        }
      : {
          0: { halign: 'center', cellWidth: 8 },
          1: { fontStyle: 'bold' },
          2: { halign: 'center', cellWidth: 14 },
          3: { halign: 'right', cellWidth: 22 },
          4: { halign: 'right', cellWidth: 22 },
          5: { halign: 'right', cellWidth: 22 },
          6: { halign: 'right', cellWidth: 22 },
          7: { halign: 'right', cellWidth: 24 },
          8: { halign: 'right', cellWidth: 24 },
          9: { halign: 'right', cellWidth: 24 },
          10: { halign: 'center', cellWidth: 16 },
          11: { halign: 'right', fontStyle: 'bold', cellWidth: 30 },
        },
    didParseCell: (hookData) => {
      const meta = hookData.section === 'body' ? rowMeta[hookData.row.index] : undefined
      if (meta?.jenis === 'tipe') {
        hookData.cell.styles.fillColor = [254, 243, 199]
        hookData.cell.styles.textColor = [146, 64, 14]
        hookData.cell.styles.fontStyle = 'bold'
        hookData.cell.styles.halign = 'left'
        hookData.cell.styles.fontSize = 7.5
        return
      }
      if (meta?.jenis === 'kategori') {
        hookData.cell.styles.fillColor = [241, 245, 249]
        hookData.cell.styles.textColor = [71, 85, 105]
        hookData.cell.styles.fontStyle = 'bold'
        hookData.cell.styles.halign = 'left'
        return
      }
      if (isAll) return
      const rowItem = meta?.jenis === 'item' ? meta.item : undefined
      // Threshold: merah tebal bila selisih melewati toleransi
      if (hookData.column.index === 10 && rowItem && lewat(rowItem)) {
        hookData.cell.styles.textColor = [185, 28, 28]
        hookData.cell.styles.fontStyle = 'bold'
      }
      // Pewarnaan selisih pada baris data dan foot
      if (hookData.column.index === 11 && rowItem) {
        const item = rowItem
        if (item && item.selisih_rp < 0) {
          hookData.cell.styles.textColor = [185, 28, 28] // Merah
        } else if (item && item.selisih_rp > 0) {
          hookData.cell.styles.textColor = [16, 149, 106] // Hijau
        }
      }
      if (hookData.section === 'foot' && hookData.column.index === 11) {
        if (data.totals.total_selisih_rp < 0) {
          hookData.cell.styles.textColor = [185, 28, 28]
        } else if (data.totals.total_selisih_rp > 0) {
          hookData.cell.styles.textColor = [16, 149, 106]
        }
      }
    },
  })

  // ── Efisiensi Bahan: omzet vs biaya bahan ──
  {
    const t = data.totals
    const pct = (v: number) => (t.omzet_rp > 0 ? `${((v / t.omzet_rp) * 100).toFixed(1)}%` : '-')
    const sisaPakai = t.total_pakai_rp
    const selisihResep = sisaPakai - t.teoritis_pakai_rp
    let yE = (doc as any).lastAutoTable.finalY + 6
    if (yE + 48 > pageHeight) {
      doc.addPage()
      yE = 16
    }
    // Nilai Rupiah = harga surat jalan (FIFO), terkunci; * = sebagian tanpa harga surat jalan.
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(7.5)
    doc.setTextColor(120, 90, 60)
    doc.text(
      t.perkiraan_bahan_count > 0
        ? `Nilai Rupiah memakai harga surat jalan (FIFO). * ${t.perkiraan_bahan_count} bahan sebagian dinilai harga kiriman terakhir (harga perkiraan).`
        : 'Nilai Rupiah memakai harga surat jalan (FIFO).',
      margin,
      yE
    )
    yE += 5
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(64, 10, 7)
    doc.text('EFISIENSI BAHAN: OMZET vs BIAYA BAHAN', margin, yE)
    const efisiensiBody: any[] = [
      ['Omzet kotor periode', formatRp(t.omzet_rp), '100%', `${t.order_count} order selesai${t.potongan_rp > 0 ? `, diskon/promo ${formatRp(t.potongan_rp)}` : ''}`],
      ['Pemakaian bahan aktual (ledger)', formatRp(t.total_pakai_rp), pct(t.total_pakai_rp), 'Food cost aktual'],
      [
        'Pemakaian menurut resep (teoritis)',
        formatRp(t.teoritis_pakai_rp),
        pct(t.teoritis_pakai_rp),
        t.teoritis_tidak_terhitung > 0
          ? `Food cost seharusnya (${t.teoritis_tidak_terhitung} baris resep tanpa harga master tak dihitung)`
          : 'Food cost seharusnya',
      ],
      [
        'Selisih aktual - resep',
        `${selisihResep > 0 ? '+' : ''}${formatRp(selisihResep)}`,
        pct(Math.abs(selisihResep)),
        selisihResep > 0 ? 'Aktual lebih boros dari resep' : 'Aktual di bawah resep',
      ],
      ['Waste tercatat', formatRp(t.total_waste_rp), pct(t.total_waste_rp), 'Bahan terbuang'],
    ]
    if (!isAll) {
      const adaOpname = data.items.some((i) => i.has_opname)
      const takDihitung = data.items.filter((i) => !i.has_opname)
      const takDihitungRp = takDihitung.reduce((acc, i) => acc + (i.stok_sistem_rp || 0), 0)
      const sisaStokRp = adaOpname ? t.total_fisik_rp + takDihitungRp : t.total_sistem_rp
      const sisaStokKet = !adaOpname
        ? 'Berdasarkan stok sistem (belum ada opname)'
        : takDihitung.length > 0
        ? `Hitung fisik + ${takDihitung.length} bahan tak dihitung (${formatRp(takDihitungRp)} sistem)`
        : 'Berdasarkan hitung fisik opname'
      efisiensiBody.push([
        'Sisa stok akhir (belum terpakai)',
        formatRp(sisaStokRp),
        pct(sisaStokRp),
        sisaStokKet,
      ])
    }
    autoTable(doc, {
      startY: yE + 2,
      theme: 'grid',
      head: [['Komponen', 'Nilai (Rp)', '% Omzet', 'Keterangan']],
      body: efisiensiBody,
      styles: { fontSize: 8, cellPadding: 1.8 },
      headStyles: { fillColor: [112, 22, 4], textColor: 255 },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
      margin: { left: margin, right: margin },
    })
  }

  // ── Kolom Tanda Tangan Audit ──
  let finalY = (doc as any).lastAutoTable.finalY + 8

  // Jika ruang di bawah tabel kurang dari 35mm, tambahkan halaman baru untuk tanda tangan
  if (finalY + 32 > pageHeight) {
    doc.addPage()
    finalY = 16
  }

  const signBoxWidth = 55
  const signY = finalY
  const col1X = margin + 10
  const col2X = (pageWidth - signBoxWidth) / 2
  const col3X = pageWidth - margin - signBoxWidth - 10

  doc.setFontSize(8)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(71, 85, 105)

  // 1. Dibuat Oleh
  doc.text('Dibuat Oleh (Kitchen / Crew):', col1X, signY)
  doc.line(col1X, signY + 20, col1X + signBoxWidth, signY + 20)
  doc.text('Nama: .......................................', col1X, signY + 24)

  // 2. Diperiksa Oleh
  doc.text('Diperiksa (SPV / Leader):', col2X, signY)
  doc.line(col2X, signY + 20, col2X + signBoxWidth, signY + 20)
  doc.text('Nama: .......................................', col2X, signY + 24)

  // 3. Mengetahui
  doc.text('Mengetahui (Owner / Management):', col3X, signY)
  doc.line(col3X, signY + 20, col3X + signBoxWidth, signY + 20)
  doc.text('Nama: .......................................', col3X, signY + 24)

  // ── 2. Halaman Lampiran: Breakdown Menu Terjual & Perhitungan BOM ──
  const itemsWithUsage = data.items
    .filter((i) => i.menu_usages && i.menu_usages.length > 0)
    .map((i) => ({ id: i.bahan_baku_id, nama: i.nama, menu_usages: i.menu_usages }))
  const menuBreakdown =
    data.menu_breakdown && data.menu_breakdown.length > 0
      ? data.menu_breakdown
      : (() => {
          // Fallback dari itemsWithUsage jika payload menu_breakdown belum terisi
          const fallbackMap = new Map<string, any>()
          for (const it of itemsWithUsage) {
            for (const u of it.menu_usages) {
              let m = fallbackMap.get(u.menu_item_name)
              if (!m) {
                m = {
                  menu_item_id: u.menu_item_name,
                  menu_item_name: u.menu_item_name,
                  total_porsi: u.porsi_terjual,
                  has_recipe: true,
                  ingredients: [],
                }
                fallbackMap.set(u.menu_item_name, m)
              }
              m.ingredients.push({
                bahan_baku_id: it.id,
                nama_bahan: it.nama,
                qty_per_porsi: u.qty_per_porsi,
                satuan: u.satuan,
                total_kebutuhan: u.total_pemakaian,
              })
            }
          }
          return Array.from(fallbackMap.values())
        })()

  if (menuBreakdown.length > 0) {
    doc.addPage()
    let lampiranY = 14

    // Header Lampiran
    doc.setFillColor(242, 102, 34) // Suka Orange
    doc.rect(margin, lampiranY, 4, 14, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(30, 41, 59)
    doc.text('LAMPIRAN: BREAKDOWN PENJUALAN MENU & PERHITUNGAN BOM (BILL OF MATERIALS)', margin + 8, lampiranY + 5)

    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Rincian menu POS terjual dan konsumsi standar resep (BOM) x Qty Porsi untuk outlet ${data.outlet.name}.`,
      margin + 8,
      lampiranY + 11
    )

    lampiranY += 18

    // BAGIAN 1: Rincian per Menu Terjual
    for (let mIdx = 0; mIdx < menuBreakdown.length; mIdx++) {
      const menu = menuBreakdown[mIdx]

      // Cek apakah sisa halaman cukup untuk judul menu + minimal 2 baris tabel (~30mm)
      if (lampiranY + 28 > pageHeight - margin) {
        doc.addPage()
        lampiranY = 14
      }

      // Title Bar Menu Item
      doc.setFillColor(254, 243, 199) // Soft amber / cream
      doc.roundedRect(margin, lampiranY, pageWidth - margin * 2, 7, 1.5, 1.5, 'F')
      doc.setDrawColor(245, 158, 11)
      doc.roundedRect(margin, lampiranY, pageWidth - margin * 2, 7, 1.5, 1.5, 'S')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(146, 64, 14) // Amber 800
      doc.text(
        `${mIdx + 1}. ${menu.menu_item_name.toUpperCase()}`,
        margin + 4,
        lampiranY + 4.8
      )

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(180, 83, 9)
      const porsiBadgeText = `Total Terjual: ${menu.total_porsi.toLocaleString('id-ID')} Porsi`
      doc.text(
        porsiBadgeText,
        pageWidth - margin - 4,
        lampiranY + 4.8,
        { align: 'right' }
      )

      lampiranY += 9

      if (!menu.has_recipe || menu.ingredients.length === 0) {
        // Warning jika menu belum ada resepnya
        doc.setFillColor(254, 242, 242) // Rose 50
        doc.roundedRect(margin, lampiranY, pageWidth - margin * 2, 6.5, 1, 1, 'F')
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(7.5)
        doc.setTextColor(185, 28, 28) // Rose 700
        doc.text(
          `* Resep (BOM) belum dikonfigurasi di sistem untuk menu ini (terjual ${menu.total_porsi} porsi). Konsumsi bahan baku belum dapat dihitung otomatis.`,
          margin + 4,
          lampiranY + 4.2
        )
        lampiranY += 9
      } else {
        const subHeaders = [
          'No',
          'Nama Bahan Baku',
          'Standar BOM / Porsi',
          'Rumus Perhitungan (BOM x Qty Terjual)',
          'Total Kebutuhan Bahan',
        ]

        const subBody = menu.ingredients.map((ing: any, ingIdx: number) => {
          const rumus = `${ing.qty_per_porsi.toLocaleString('id-ID')} ${ing.satuan} x ${menu.total_porsi.toLocaleString('id-ID')} porsi`
          const totalStr = `${ing.total_kebutuhan.toLocaleString('id-ID')} ${ing.satuan}`
          return [
            ingIdx + 1,
            ing.nama_bahan,
            `${ing.qty_per_porsi.toLocaleString('id-ID')} ${ing.satuan}`,
            rumus,
            totalStr,
          ]
        })

        autoTable(doc, {
          head: [subHeaders],
          body: subBody,
          startY: lampiranY,
          margin: { left: margin, right: margin },
          theme: 'grid',
          styles: {
            fontSize: 7.5,
            cellPadding: 1.8,
            lineColor: [226, 232, 240],
            lineWidth: 0.2,
            textColor: [30, 41, 59],
          },
          headStyles: {
            fillColor: [112, 22, 4], // Suka Maroon
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            halign: 'center',
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { fontStyle: 'bold', cellWidth: 55 },
            2: { halign: 'right', cellWidth: 40 },
            3: { halign: 'center' },
            4: { halign: 'right', fontStyle: 'bold', cellWidth: 45 },
          },

          alternateRowStyles: {
            fillColor: [255, 250, 245],
          },
        })

        lampiranY = (doc as any).lastAutoTable.finalY + 5
      }
    }

    // ── BAGIAN 2: Ringkasan Akumulasi Kebutuhan Bahan (Validasi Opname) ──
    if (lampiranY + 40 > pageHeight - margin) {
      doc.addPage()
      lampiranY = 14
    } else {
      lampiranY += 4
    }

    doc.setFillColor(16, 149, 106) // Emerald 600
    doc.rect(margin, lampiranY, 4, 12, 'F')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(30, 41, 59)
    doc.text('RINGKASAN AKUMULASI KEBUTUHAN BAHAN BAKU (ACUAN VALIDASI OPNAME)', margin + 8, lampiranY + 5)

    doc.setFontSize(7.5)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(100, 116, 139)
    doc.text(
      'Total kebutuhan teoritis resep POS dari seluruh menu terjual. Angka ini menjadi acuan validasi kolom Pemakaian POS di Halaman 1.',
      margin + 8,
      lampiranY + 10
    )

    lampiranY += 15

    // Hitung akumulasi per bahan baku dari ingredients
    const summaryMap = new Map<string, { nama: string; satuan: string; total: number }>()
    for (const menu of menuBreakdown) {
      for (const ing of menu.ingredients) {
        const existing = summaryMap.get(ing.bahan_baku_id)
        if (existing) {
          existing.total += ing.total_kebutuhan
        } else {
          summaryMap.set(ing.bahan_baku_id, {
            nama: ing.nama_bahan,
            satuan: ing.satuan,
            total: ing.total_kebutuhan,
          })
        }
      }
    }

    const summaryList = Array.from(summaryMap.values()).sort((a, b) => a.nama.localeCompare(b.nama))

    const summaryHeaders = [
      'No',
      'Nama Bahan Baku',
      'Satuan',
      'Total Kebutuhan Teoritis (BOM POS)',
      'Acuan Status di Laporan Rekonsiliasi (Halaman 1)',
    ]

    const summaryBody = summaryList.map((s, idx) => [
      idx + 1,
      s.nama,
      s.satuan,
      `${s.total.toLocaleString('id-ID')} ${s.satuan}`,
      'Sesuai dengan kolom Pemakaian POS',
    ])

    autoTable(doc, {
      head: [summaryHeaders],
      body: summaryBody,
      startY: lampiranY,
      margin: { left: margin, right: margin },
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        cellPadding: 2,
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
        textColor: [30, 41, 59],
      },
      headStyles: {
        fillColor: [16, 149, 106], // Emerald 600
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { fontStyle: 'bold', cellWidth: 60 },
        2: { halign: 'center', cellWidth: 25 },
        3: { halign: 'right', fontStyle: 'bold', cellWidth: 55 },
        4: { halign: 'left', fontStyle: 'italic', textColor: [71, 85, 105] },
      },
      alternateRowStyles: {
        fillColor: [240, 253, 244], // Emerald 50
      },
    })
  }

  // Simpan / Unduh Dokumen PDF
  const sanitizedOutlet = data.outlet.name.replace(/[^a-zA-Z0-9]/g, '_')
  const dateStamp = data.period.tanggal_akhir ?? data.period.opname_terpilih?.tanggal ?? data.period.end_date.slice(0, 10)
  const filename = `Laporan_Rekonsiliasi_Mutasi_${sanitizedOutlet}_${dateStamp}.pdf`

  doc.save(filename)
}
