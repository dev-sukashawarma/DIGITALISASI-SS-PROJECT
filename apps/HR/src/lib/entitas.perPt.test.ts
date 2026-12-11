import { describe, it, expect } from 'vitest'
import { saringPerPt, ptDariSegmen, type Entitas } from './entitas'

const daftar: Entitas[] = [
  { id: 'spb', kode: 'SPB', nama: 'PT Suka Profit Berkah', aktif: true, urutan: 1 },
  { id: 'akb', kode: 'AKBAR', nama: 'PT Akbar Capital', aktif: true, urutan: 2 },
  { id: 'brm', kode: 'BARMEN', nama: 'BARMEN', aktif: true, urutan: 3 },
]
const rows = [
  { n: 'a', entitas_id: 'spb' }, { n: 'b', entitas_id: 'akb' }, { n: 'c', entitas_id: 'brm' },
  { n: 'd', entitas_id: null }, { n: 'e', entitas_id: 'tak-dikenal' },
]

describe('saringPerPt', () => {
  it('SPB memuat baris SPB, tanpa PT, dan PT tak dikenal', () => {
    expect(saringPerPt(rows, 'SPB', daftar).map((r) => r.n)).toEqual(['a', 'd', 'e'])
  })
  it('AKBAR & BARMEN hanya baris PT-nya', () => {
    expect(saringPerPt(rows, 'AKBAR', daftar).map((r) => r.n)).toEqual(['b'])
    expect(saringPerPt(rows, 'BARMEN', daftar).map((r) => r.n)).toEqual(['c'])
  })
  it('daftar entitas belum termuat → kosong (jangan tampilkan karyawan PT lain)', () => {
    expect(saringPerPt(rows, 'SPB', [])).toEqual([])
    expect(saringPerPt(rows, 'AKBAR', [])).toEqual([])
  })
})

describe('ptDariSegmen', () => {
  it('memetakan segmen URL ke kode PT', () => {
    expect(ptDariSegmen('akbar')).toBe('AKBAR')
    expect(ptDariSegmen('barmen')).toBe('BARMEN')
    expect(ptDariSegmen('spb')).toBeNull()
    expect(ptDariSegmen('xyz')).toBeNull()
  })
})

describe('hrefKaryawanPt', () => {
  it('mengarah ke database karyawan PT yang benar', async () => {
    const { hrefKaryawanPt } = await import('./entitas')
    expect(hrefKaryawanPt('AKBAR')).toBe('/pt/akbar/karyawan')
    expect(hrefKaryawanPt('BARMEN')).toBe('/pt/barmen/karyawan')
    expect(hrefKaryawanPt('SPB')).toBe('/staff')
    expect(hrefKaryawanPt(null)).toBe('/staff')
  })
})
