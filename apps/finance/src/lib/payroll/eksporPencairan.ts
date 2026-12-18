import ExcelJS from 'exceljs'
import { saveAs } from 'file-saver'
import { nominalTermin, type TerminPayroll } from './terminPayroll'
import { bankSlip, rekeningKosong, statusBaris, type StatusBaris } from './tampilanPencairan'
import { catatanBukanSs } from './slipPerPt'
import type { PayrollSlip } from '@/hooks/usePayrollDisbursement'

const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']

/** Komponen slip yang hanya dibaca saat ekspor (tidak dimuat di halaman). */
export interface KomponenSlip {
  id: string
  basic_salary: number | null
  allowance_position: number | null
  allowance_presence: number | null
  allowance_meal: number | null
  allowance_transport: number | null
  allowance_communication: number | null
  deductions: number | null
  deduction_kasbon: number | null
  deduction_bpjs: number | null
  deduction_note: string | null
  sales_bonus: number | null
  bonus: number | null
  bonus_note: string | null
}

export const KOLOM_KOMPONEN_SLIP = `id, basic_salary, allowance_position, allowance_presence, allowance_meal,
  allowance_transport, allowance_communication, deductions, deduction_kasbon, deduction_bpjs, deduction_note,
  sales_bonus, bonus, bonus_note`

const LABEL_STATUS: Record<StatusBaris, string> = {
  siap: 'Belum dicatat',
  tertahan: 'Bonus belum final HR',
  diajukan: 'Diajukan (lama)',
  dibayar: 'Dibayar',
  bukan_ss: 'PT lain',
}

const n = (v: unknown) => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

function gayaHeader(row: ExcelJS.Row) {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF701604' } }
  row.alignment = { vertical: 'middle', wrapText: true }
  row.height = 30
}

function gayaTotal(row: ExcelJS.Row) {
  row.font = { bold: true }
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF1E0' } }
}

export interface OpsiEksporPencairan {
  month: number
  year: number
  termin: TerminPayroll
  slips: PayrollSlip[]
  /** Slip yang ikut batch transfer (dicentang). */
  dipilihIds: Set<string>
  komponen: KomponenSlip[]
}

/**
 * Excel pencairan gaji:
 *  1. "Transfer …"  — daftar transfer termin aktif (yang ikut batch) + total per bank.
 *  2. "Rincian Gaji" — semua slip periode: komponen gaji, potongan, bonus, nominal per termin, status.
 */
export async function eksporPencairanExcel(o: OpsiEksporPencairan): Promise<void> {
  const periode = `${BULAN[o.month - 1]} ${o.year}`
  const judulTermin = o.termin === 'gaji' ? 'Gaji (tgl 1)' : 'Bonus (tgl 3)'
  const komp = new Map(o.komponen.map((k) => [k.id, k]))
  const urutNama = (a: PayrollSlip, b: PayrollSlip) => (a.outlet_staff?.name ?? '').localeCompare(b.outlet_staff?.name ?? '', 'id')

  const wb = new ExcelJS.Workbook()
  wb.creator = 'Suka Shawarma Finance'
  wb.created = new Date()

  // ── Sheet 1: daftar transfer ──────────────────────────────────────────────
  const transfer = o.slips.filter((s) => o.dipilihIds.has(s.id)).sort(urutNama)
  const ws = wb.addWorksheet(`Transfer ${o.termin === 'gaji' ? 'Gaji' : 'Bonus'}`, { views: [{ state: 'frozen', ySplit: 3 }] })
  ws.mergeCells('A1:F1')
  ws.getCell('A1').value = `Transfer ${judulTermin} — slip ${periode}`
  ws.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF701604' } }
  ws.getCell('A2').value = `Dibuat ${new Date().toLocaleString('id-ID')} · ${transfer.length} orang`
  ws.getCell('A2').font = { italic: true, color: { argb: 'FF777777' } }
  ws.getRow(3).values = ['No', 'Nama', 'Bank', 'No. Rekening', 'Atas Nama', 'Nominal Transfer']
  gayaHeader(ws.getRow(3))
  ws.columns = [{ width: 6 }, { width: 30 }, { width: 12 }, { width: 22 }, { width: 30 }, { width: 18 }]
  transfer.forEach((s, i) => {
    const f = s.outlet_staff?.staff_financials
    ws.addRow([i + 1, s.outlet_staff?.name ?? '', bankSlip(s) ?? '', f?.bank_account_number ?? '', f?.bank_account_name ?? '', nominalTermin(s)[o.termin]])
  })
  const total = transfer.reduce((a, s) => a + nominalTermin(s)[o.termin], 0)
  gayaTotal(ws.addRow(['', 'TOTAL', '', '', '', total]))
  ws.addRow([])
  const perBank = new Map<string, { orang: number; total: number }>()
  for (const s of transfer) {
    const b = bankSlip(s) ?? '-'
    const cur = perBank.get(b) ?? { orang: 0, total: 0 }
    cur.orang += 1
    cur.total += nominalTermin(s)[o.termin]
    perBank.set(b, cur)
  }
  gayaHeader(ws.addRow(['', 'Per bank', 'Orang', '', '', 'Total']))
  for (const [b, v] of [...perBank].sort((x, y) => y[1].total - x[1].total)) ws.addRow(['', b, v.orang, '', '', v.total])
  ws.getColumn(4).numFmt = '@'
  ws.getColumn(6).numFmt = '#,##0'

  // ── Sheet 2: rincian semua slip ───────────────────────────────────────────
  const wr = wb.addWorksheet('Rincian Gaji', { views: [{ state: 'frozen', ySplit: 1, xSplit: 2 }] })
  wr.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Nama', key: 'nama', width: 30 },
    { header: 'Jabatan', key: 'jabatan', width: 16 },
    { header: 'PT', key: 'pt', width: 10 },
    { header: 'Bank', key: 'bank', width: 10 },
    { header: 'No. Rekening', key: 'rek', width: 20 },
    { header: 'Atas Nama', key: 'an', width: 26 },
    { header: 'Gaji Pokok', key: 'gapok', width: 14 },
    { header: 'Tunj. Jabatan', key: 't_jab', width: 13 },
    { header: 'Tunj. Kehadiran', key: 't_hadir', width: 13 },
    { header: 'Tunj. Makan', key: 't_makan', width: 13 },
    { header: 'Tunj. Transport', key: 't_trans', width: 13 },
    { header: 'Tunj. Komunikasi', key: 't_kom', width: 13 },
    { header: 'Potongan', key: 'pot', width: 13 },
    { header: 'Pot. Kasbon', key: 'pot_kas', width: 13 },
    { header: 'Pot. BPJS', key: 'pot_bpjs', width: 12 },
    { header: 'Ket. Potongan', key: 'ket_pot', width: 30 },
    { header: 'GAJI · tgl 1', key: 'gaji', width: 15 },
    { header: 'Bonus Penjualan', key: 'sales', width: 14 },
    { header: 'Bonus (penjualan + reward + lembur)', key: 'bonus_kol', width: 18 },
    { header: 'Ket. Bonus', key: 'ket_bonus', width: 30 },
    { header: 'BONUS · tgl 3', key: 'bonus', width: 15 },
    { header: 'Total Diterima', key: 'total', width: 15 },
    { header: `Status ${o.termin}`, key: 'status', width: 20 },
    { header: 'Ikut transfer ini', key: 'ikut', width: 22 },
  ]
  gayaHeader(wr.getRow(1))
  const semua = [...o.slips].sort(urutNama)
  let tGaji = 0
  let tBonus = 0
  semua.forEach((s, i) => {
    const k = komp.get(s.id)
    const f = s.outlet_staff?.staff_financials
    const t = nominalTermin(s)
    const st = statusBaris(s, o.termin)
    const draft = s.status !== 'finalized'
    tGaji += st === 'bukan_ss' ? 0 : t.gaji
    tBonus += st === 'bukan_ss' ? 0 : t.bonus
    const ikut = o.dipilihIds.has(s.id)
      ? 'Ya'
      : draft ? 'Tidak — gaji masih draft HR (perkiraan)'
      : st === 'siap'
        ? rekeningKosong(s) ? 'Tidak — rekening kosong' : 'Tidak — dikecualikan'
        : st === 'bukan_ss' ? catatanBukanSs(s) : '—'
    wr.addRow({
      no: i + 1,
      nama: s.outlet_staff?.name ?? '',
      jabatan: s.outlet_staff?.role ?? '',
      pt: s.entitas?.kode ?? 'SPB',
      bank: bankSlip(s) ?? '',
      rek: f?.bank_account_number ?? '',
      an: f?.bank_account_name ?? '',
      gapok: n(k?.basic_salary),
      t_jab: n(k?.allowance_position),
      t_hadir: n(k?.allowance_presence),
      t_makan: n(k?.allowance_meal),
      t_trans: n(k?.allowance_transport),
      t_kom: n(k?.allowance_communication),
      pot: n(k?.deductions),
      pot_kas: n(k?.deduction_kasbon),
      pot_bpjs: n(k?.deduction_bpjs),
      ket_pot: k?.deduction_note ?? '',
      gaji: t.gaji,
      sales: n(k?.sales_bonus),
      bonus_kol: n(k?.bonus),
      ket_bonus: k?.bonus_note ?? '',
      bonus: t.bonus,
      total: t.gaji + t.bonus,
      status: draft ? 'Draft HR (perkiraan)' : LABEL_STATUS[st],
      ikut,
    })
  })
  gayaTotal(wr.addRow({ nama: 'TOTAL (PT SPB / rekening SS, termasuk draft)', gaji: tGaji, bonus: tBonus, total: tGaji + tBonus }))
  ;['gapok', 't_jab', 't_hadir', 't_makan', 't_trans', 't_kom', 'pot', 'pot_kas', 'pot_bpjs', 'gaji', 'sales', 'bonus_kol', 'bonus', 'total']
    .forEach((c) => { wr.getColumn(c).numFmt = '#,##0' })
  wr.getColumn('rek').numFmt = '@'
  for (const c of ['gaji', 'bonus']) wr.getColumn(c).font = { bold: true }

  const buf = await wb.xlsx.writeBuffer()
  saveAs(
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `Pencairan-${o.termin === 'gaji' ? 'Gaji' : 'Bonus'}-${BULAN[o.month - 1]}-${o.year}.xlsx`,
  )
}
