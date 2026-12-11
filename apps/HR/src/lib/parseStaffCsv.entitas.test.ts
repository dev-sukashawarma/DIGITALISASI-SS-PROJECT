import { describe, expect, it } from 'vitest'
import { parseRawStaffRows } from './parseStaffCsv'
import { filterStaff } from './filterStaff'
import type { StaffRow } from './types'

const OUTLETS = [{ id: 'kp', name: 'KANTOR PUSAT' }] as any

describe('kolom PT di impor karyawan', () => {
  it('kode PT dibaca, kosong = SPB', () => {
    const rows = parseRawStaffRows(
      [
        { NAMA: 'Rendy', JABATAN: 'Staff', PT: 'akbar' },
        { NAMA: 'Darin', JABATAN: 'Staff', PT: ' BARMEN ' },
        { NAMA: 'Budi', JABATAN: 'Crew' },
      ],
      OUTLETS,
    )
    expect(rows.map((r) => r.entitasKode)).toEqual(['AKBAR', 'BARMEN', 'SPB'])
    expect(rows.every((r) => r.entitasError === undefined)).toBe(true)
    // kolom kosong tidak boleh menimpa PT karyawan lama saat impor ulang
    expect(rows.map((r) => r.entitasDiisi)).toEqual([true, true, false])
  })

  it('kode PT tak dikenal ditandai error', () => {
    const [row] = parseRawStaffRows([{ NAMA: 'X', JABATAN: 'Crew', PT: 'XYZ' }], OUTLETS)
    expect(row.entitasError).toBe('PT tidak dikenal: XYZ')
  })
})

describe('filter PT di daftar karyawan', () => {
  it('hanya karyawan PT terpilih', () => {
    const base = { role: 'staff_pusat', status: 'active', outlet_id: 'kp' } as Partial<StaffRow>
    const rows = [
      { ...base, id: '1', name: 'Darin', entitas_id: 'id-barmen' },
      { ...base, id: '2', name: 'Idrus', entitas_id: 'id-barmen' },
      { ...base, id: '3', name: 'Indra', entitas_id: 'id-spb' },
    ] as StaffRow[]
    const hasil = filterStaff(rows, { search: '', outletId: '', role: '', status: '', entitasId: 'id-barmen' })
    expect(hasil.map((r) => r.name).sort()).toEqual(['Darin', 'Idrus'])
  })
})
