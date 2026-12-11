import { kelompokkanPerEntitas, type Entitas } from './entitas'
import type { PayrollRecord } from './types'

type Baris = Record<string, string | number>

/**
 * Data ekspor Excel payroll per PT (untuk transfer bank): satu sheet per PT
 * (nama sheet = kode entitas) dengan baris TOTAL, plus sheet RINGKASAN.
 */
export function barisEksporPerPt(
  records: PayrollRecord[],
  daftar: Entitas[],
): { sheet: string; rows: Baris[] }[] {
  const grup = kelompokkanPerEntitas(records, daftar)
  const sheets = grup.map(({ entitas, rows }) => {
    const isi: Baris[] = rows.map((r) => {
      const fin = (r.outlet_staff as { financials?: Record<string, string> } | undefined)?.financials
      return {
        Nama: r.outlet_staff?.name ?? '',
        Bank: fin?.bank_name ?? '',
        'No Rekening': fin?.bank_account_number ?? '',
        'Atas Nama': fin?.bank_account_name ?? '',
        THP: Number(r.total_salary) || 0,
      }
    })
    const total = isi.reduce((sum, b) => sum + (b.THP as number), 0)
    isi.push({ Nama: 'TOTAL', Bank: '', 'No Rekening': '', 'Atas Nama': '', THP: total })
    return { sheet: entitas.kode, rows: isi }
  })
  const ringkasan: Baris[] = grup.map(({ entitas, rows }) => ({
    PT: entitas.nama,
    'Jumlah Karyawan': rows.length,
    'Total THP': rows.reduce((sum, r) => sum + (Number(r.total_salary) || 0), 0),
  }))
  return [...sheets, { sheet: 'RINGKASAN', rows: ringkasan }]
}
