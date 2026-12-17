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
