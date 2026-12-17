import { getPayrollBreakdown } from './payrollBreakdown'
import { kelompokkanPerEntitas, labelEntitas, type Entitas } from './entitas'
import { isRendyOrDeveloperStaff } from './staffFilters'
import type { PayrollRecord } from './types'

type Baris = Record<string, string | number>

export interface SheetLengkap {
  sheet: string
  rows: Baris[]
  /** Kolom yang diformat angka ribuan (#,##0). */
  kolomAngka: string[]
}

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

const STATUS_BAYAR: Record<string, string> = {
  unpaid: 'Belum dibayar',
  pending: 'Diajukan ke Finance',
  paid: 'Sudah dibayar',
}

const KOLOM_UANG = [
  'Gaji Pokok',
  'Tunjangan Makan',
  'Tunjangan Transportasi',
  'Tunjangan Telekomunikasi',
  'Tunjangan Jabatan',
  'Sales Bonus',
  'Lembur',
  'Total Penerimaan',
  'Potongan Kasbon',
  'Potongan BPJS',
  'Denda Telat',
  'Potongan Lain',
  'Total Potongan',
  'THP (Take Home Pay)',
]

function namaOutlet(r: PayrollRecord): string {
  return isRendyOrDeveloperStaff(r.outlet_staff as never)
    ? 'Kantor Pusat'
    : r.outlet_staff?.outlets?.name || 'Pusat'
}

function jumlahkan(rows: Baris[], kolom: string[]): Baris {
  const hasil: Baris = {}
  for (const k of kolom) hasil[k] = rows.reduce((s, b) => s + (Number(b[k]) || 0), 0)
  return hasil
}

/**
 * Data ekspor Excel payroll lengkap: Detail per karyawan (semua komponen, bank, status),
 * Ringkasan per PT, Ringkasan per Outlet. Memakai getPayrollBreakdown agar angkanya
 * identik dengan tabel & slip.
 */
export function sheetEksporLengkap(
  records: PayrollRecord[],
  daftar: Entitas[],
  bulan: number,
  tahun: number,
): SheetLengkap[] {
  const periode = `${BULAN[bulan - 1] ?? bulan} ${tahun}`

  const detail: Baris[] = records.map((r, i) => {
    const b = getPayrollBreakdown(r)
    const fin = r.outlet_staff?.financials
    return {
      No: i + 1,
      Periode: periode,
      Nama: r.outlet_staff?.name || '-',
      Jabatan: r.outlet_staff?.role || '-',
      'Sub Role': r.outlet_staff?.sub_role || '',
      Outlet: namaOutlet(r),
      PT: r.entitas?.nama || labelEntitas(r.entitas_id, daftar),
      'No HP': r.outlet_staff?.phone || '',
      'Gaji Pokok': b.basicSalary,
      'Tunjangan Makan': b.mealAllowance,
      'Tunjangan Transportasi': b.transportAllowance,
      'Tunjangan Telekomunikasi': b.communicationAllowance,
      'Tunjangan Jabatan': b.positionAllowance,
      'Sales Bonus': b.salesBonus,
      Lembur: b.overtime,
      'Total Penerimaan': b.totalEarnings,
      'Potongan Kasbon': b.cashAdvanceDeduction,
      'Potongan BPJS': b.bpjsDeduction,
      'Menit Telat': b.lateMinutes,
      'Denda Telat': b.lateDeduction,
      'Potongan Lain': b.otherDeduction,
      'Total Potongan': b.totalDeductions,
      'THP (Take Home Pay)': b.takeHomePay,
      Bank: fin?.bank_name || '',
      'No Rekening': fin?.bank_account_number || '',
      'Atas Nama Rekening': fin?.bank_account_name || '',
      'Status Slip': r.status,
      'Status Pembayaran': STATUS_BAYAR[r.payment_status ?? 'unpaid'] ?? r.payment_status ?? '',
      'Tanggal Dibayar': r.paid_at ? r.paid_at.slice(0, 10) : '',
      'Catatan Bonus': r.bonus_note && !r.bonus_note.startsWith('{') ? r.bonus_note : '',
      'Catatan Potongan': r.deduction_note && !r.deduction_note.startsWith('{') ? r.deduction_note : '',
    }
  })
  if (detail.length) {
    detail.push({
      No: '',
      Nama: 'TOTAL',
      ...jumlahkan(detail, [...KOLOM_UANG, 'Menit Telat']),
    })
  }

  const perPt: Baris[] = kelompokkanPerEntitas(records, daftar).map(({ entitas, rows }) => {
    const bs = rows.map((r) => getPayrollBreakdown(r))
    const sum = (f: (x: ReturnType<typeof getPayrollBreakdown>) => number) =>
      bs.reduce((s, x) => s + f(x), 0)
    return {
      PT: entitas.nama,
      'Jumlah Karyawan': rows.length,
      'Gaji Pokok': sum((x) => x.basicSalary),
      'Total Penerimaan': sum((x) => x.totalEarnings),
      'Total Potongan': sum((x) => x.totalDeductions),
      'THP (Take Home Pay)': sum((x) => x.takeHomePay),
    }
  })

  const outletMap = new Map<string, Baris>()
  for (const r of records) {
    const b = getPayrollBreakdown(r)
    const nama = namaOutlet(r)
    const cur = outletMap.get(nama) ?? {
      Outlet: nama,
      'Jumlah Karyawan': 0,
      'Gaji Pokok': 0,
      'Total Penerimaan': 0,
      'Total Potongan': 0,
      'THP (Take Home Pay)': 0,
    }
    cur['Jumlah Karyawan'] = (cur['Jumlah Karyawan'] as number) + 1
    cur['Gaji Pokok'] = (cur['Gaji Pokok'] as number) + b.basicSalary
    cur['Total Penerimaan'] = (cur['Total Penerimaan'] as number) + b.totalEarnings
    cur['Total Potongan'] = (cur['Total Potongan'] as number) + b.totalDeductions
    cur['THP (Take Home Pay)'] = (cur['THP (Take Home Pay)'] as number) + b.takeHomePay
    outletMap.set(nama, cur)
  }
  const perOutlet = [...outletMap.values()].sort((a, b) => String(a.Outlet).localeCompare(String(b.Outlet)))

  const kolomRingkasan = ['Jumlah Karyawan', 'Gaji Pokok', 'Total Penerimaan', 'Total Potongan', 'THP (Take Home Pay)']
  const tambahTotal = (rows: Baris[], labelKey: string) => {
    if (rows.length) rows.push({ [labelKey]: 'TOTAL', ...jumlahkan(rows, kolomRingkasan) })
  }
  tambahTotal(perPt, 'PT')
  tambahTotal(perOutlet, 'Outlet')

  return [
    { sheet: 'Detail Payroll', rows: detail, kolomAngka: [...KOLOM_UANG, 'Menit Telat'] },
    { sheet: 'Ringkasan per PT', rows: perPt, kolomAngka: kolomRingkasan },
    { sheet: 'Ringkasan per Outlet', rows: perOutlet, kolomAngka: kolomRingkasan },
  ]
}

// ───────────────────────── Workbook berstyling (ExcelJS) ─────────────────────────

const BRAND_BROWN = 'FF701604'
const BRAND_SOFT = 'FFFDF3E7'
const ZEBRA = 'FFFAFAF9'
const TEXT_DARK = 'FF292524'
const TEXT_MUTED = 'FF78716C'
const GREEN_DARK = 'FF15803D'
const GREEN_BG = 'FFDCFCE7'
const AMBER_DARK = 'FF92400E'
const AMBER_BG = 'FFFEF3C7'
const GRAY_BG = 'FFF3F4F6'
const BORDER = { style: 'thin' as const, color: { argb: 'FFE7DDD3' } }
const FMT_RUPIAH = '#,##0;[Red]-#,##0;"-"'

const JUDUL_SHEET: Record<string, string> = {
  'Detail Payroll': 'DETAIL PAYROLL PER KARYAWAN',
  'Ringkasan per PT': 'RINGKASAN PAYROLL PER PT',
  'Ringkasan per Outlet': 'RINGKASAN PAYROLL PER OUTLET',
}

/** Kolom teks panjang → lebar minimum agar tidak terpotong. */
const LEBAR_MIN: Record<string, number> = {
  No: 5,
  Nama: 26,
  Outlet: 24,
  PT: 24,
  Periode: 16,
  'Catatan Bonus': 30,
  'Catatan Potongan': 30,
}

function warnaStatus(kolom: string, nilai: string): { fg: string; bg: string } | null {
  if (kolom === 'Status Pembayaran') {
    if (nilai === 'Sudah dibayar') return { fg: GREEN_DARK, bg: GREEN_BG }
    if (nilai === 'Diajukan ke Finance') return { fg: AMBER_DARK, bg: AMBER_BG }
    return { fg: TEXT_MUTED, bg: GRAY_BG }
  }
  if (kolom === 'Status Slip') {
    if (nilai === 'final') return { fg: GREEN_DARK, bg: GREEN_BG }
    return { fg: TEXT_MUTED, bg: GRAY_BG }
  }
  return null
}

/**
 * Workbook payroll lengkap yang rapi: banner judul, header berwarna, zebra, border,
 * format Rupiah, kolom bank sebagai teks, baris TOTAL tebal, freeze pane & filter.
 */
export async function buatWorkbookLengkap(
  sheets: SheetLengkap[],
  info: { periode: string; ptLabel?: string; outletLabel?: string },
) {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'SukaHR People & Operations'
  wb.created = new Date()

  const diekspor = new Date().toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  })
  const filterTeks = [info.outletLabel, info.ptLabel].filter(Boolean).join(' • ')

  for (const { sheet, rows, kolomAngka } of sheets) {
    if (!rows.length) continue
    const kolom = Object.keys(rows[0])
    const nKol = kolom.length
    const isDetail = sheet === 'Detail Payroll'
    const HEADER_ROW = 5

    const ws = wb.addWorksheet(sheet, {
      views: [{ state: 'frozen', xSplit: isDetail ? 3 : 1, ySplit: HEADER_ROW, showGridLines: false }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    })

    ws.columns = kolom.map((k) => {
      const isi = rows.reduce((m, r) => Math.max(m, String(r[k] ?? '').length), 0)
      const angka = kolomAngka.includes(k)
      const lebar = Math.max(LEBAR_MIN[k] ?? 0, k.length + 2, angka ? 14 : isi + 2)
      return { key: k, width: Math.min(angka ? 20 : 42, lebar) }
    })

    const banner = (r: number, teks: string, opt: { bold?: boolean; size: number; fg: string; bg: string; h: number; italic?: boolean }) => {
      ws.mergeCells(r, 1, r, nKol)
      const c = ws.getCell(r, 1)
      c.value = teks
      c.font = { bold: opt.bold, italic: opt.italic, size: opt.size, color: { argb: opt.fg } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: opt.bg } }
      c.alignment = { vertical: 'middle', indent: 1 }
      ws.getRow(r).height = opt.h
    }
    banner(1, `${JUDUL_SHEET[sheet] ?? sheet.toUpperCase()} — ${info.periode.toUpperCase()}`, { bold: true, size: 13, fg: 'FFFFFFFF', bg: BRAND_BROWN, h: 28 })
    banner(2, 'SUKA SHAWARMA INDONESIA — DIVISI PEOPLE & OPERATIONS (HR)', { bold: true, size: 10, fg: TEXT_DARK, bg: BRAND_SOFT, h: 20 })
    banner(3, `${filterTeks ? `Filter: ${filterTeks}   •   ` : ''}Diekspor: ${diekspor} WIB`, { italic: true, size: 9, fg: TEXT_MUTED, bg: BRAND_SOFT, h: 18 })
    ws.getRow(4).height = 8

    // Header
    const hdr = ws.getRow(HEADER_ROW)
    kolom.forEach((k, i) => {
      const c = hdr.getCell(i + 1)
      c.value = k
      c.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC2410C' } }
      c.alignment = { vertical: 'middle', horizontal: kolomAngka.includes(k) ? 'right' : 'left', wrapText: true }
      c.border = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER }
    })
    hdr.height = 32

    // Data
    rows.forEach((data, idx) => {
      const row = ws.getRow(HEADER_ROW + 1 + idx)
      const isTotal = String(data[kolom[0]]) === 'TOTAL' || String(data.Nama) === 'TOTAL'
      kolom.forEach((k, i) => {
        const c = row.getCell(i + 1)
        const v = data[k]
        const angka = kolomAngka.includes(k)
        c.value = v === '' ? null : v
        c.font = { size: 10, bold: isTotal, color: { argb: TEXT_DARK } }
        c.alignment = { vertical: 'middle', horizontal: angka ? 'right' : k === 'No' ? 'center' : 'left', wrapText: k.startsWith('Catatan') }
        if (angka && typeof v === 'number') c.numFmt = k === 'Menit Telat' || k === 'Jumlah Karyawan' ? '#,##0;-#,##0;"-"' : FMT_RUPIAH
        if (k === 'No Rekening' || k === 'No HP') c.numFmt = '@' // jangan jadi angka ilmiah / buang nol depan
        c.border = {
          top: BORDER,
          left: BORDER,
          right: BORDER,
          bottom: isTotal ? { style: 'double', color: { argb: BRAND_BROWN } } : BORDER,
        }
        c.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isTotal ? BRAND_SOFT : idx % 2 ? ZEBRA : 'FFFFFFFF' },
        }
        if (k === 'THP (Take Home Pay)' && !isTotal) c.font = { size: 10, bold: true, color: { argb: GREEN_DARK } }
        const w = typeof v === 'string' ? warnaStatus(k, v) : null
        if (w && !isTotal) {
          c.font = { size: 10, bold: true, color: { argb: w.fg } }
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: w.bg } }
          c.alignment = { vertical: 'middle', horizontal: 'center' }
        }
      })
      row.height = 20
    })

    if (isDetail) {
      ws.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: HEADER_ROW, column: nKol } }
    }
  }
  return wb
}
