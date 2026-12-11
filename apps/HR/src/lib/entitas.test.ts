import { describe, expect, it } from 'vitest'
import { ENTITAS_SPB_KODE, kelompokkanPerEntitas, labelEntitas, type Entitas } from './entitas'

const daftar: Entitas[] = [
  { id: 'id-barmen', kode: 'BARMEN', nama: 'BARMEN', aktif: true, urutan: 3 },
  { id: 'id-spb', kode: 'SPB', nama: 'PT Suka Profit Berkah', aktif: true, urutan: 1 },
  { id: 'id-akbar', kode: 'AKBAR', nama: 'PT Akbar Capital', aktif: true, urutan: 2 },
]

describe('labelEntitas', () => {
  it('entitas kosong dianggap PT Suka Profit Berkah', () => {
    expect(labelEntitas(null, daftar)).toBe('PT Suka Profit Berkah')
    expect(labelEntitas(undefined, daftar)).toBe('PT Suka Profit Berkah')
    expect(labelEntitas('id-tak-dikenal', daftar)).toBe('PT Suka Profit Berkah')
  })

  it('mengembalikan nama entitas', () => {
    expect(labelEntitas('id-barmen', daftar)).toBe('BARMEN')
  })
})

describe('kelompokkanPerEntitas', () => {
  it('urut menurut urutan, null masuk SPB, entitas tanpa baris tidak muncul', () => {
    const grup = kelompokkanPerEntitas(
      [{ entitas_id: 'id-akbar', n: 1 }, { entitas_id: null, n: 2 }, { entitas_id: 'id-spb', n: 3 }],
      daftar,
    )
    expect(grup.map((g) => g.entitas.kode)).toEqual([ENTITAS_SPB_KODE, 'AKBAR'])
    expect(grup[0].rows.map((r) => r.n)).toEqual([2, 3])
    expect(grup[1].rows.map((r) => r.n)).toEqual([1])
  })
})
