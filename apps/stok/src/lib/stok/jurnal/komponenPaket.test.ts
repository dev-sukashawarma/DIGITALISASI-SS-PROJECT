import { describe, expect, it } from 'vitest'
import { bagiKomponenPaket, KATEGORI_MINUMAN } from './komponenPaket'

const minuman = new Set(['aqua', 'tea', 'orange'])
const isMinuman = (id: string) => minuman.has(id)

describe('bagiKomponenPaket', () => {
  it('slot minuman tetap (+ AQUA) dipisah dari makanan', () => {
    const r = bagiKomponenPaket(
      [
        { menu_item_id: 'ayam-jumbo', quantity: 1 },
        { menu_item_id: 'aqua', quantity: 1 },
      ],
      isMinuman
    )
    expect(r.makanan.map((s) => s.menu_item_id)).toEqual(['ayam-jumbo'])
    expect(r.minuman.map((s) => s.menu_item_id)).toEqual(['aqua'])
  })

  it('slot pilihan Ice Tea / Orange Juice ikut dipisah', () => {
    const r = bagiKomponenPaket([{ menu_item_id: 'tea', or_menu_item_id: 'orange', quantity: 2 }], isMinuman)
    expect(r.minuman).toHaveLength(1)
    expect(r.makanan).toEqual([])
  })

  it('slot pilihan campuran makanan/minuman tetap di paket', () => {
    const r = bagiKomponenPaket([{ menu_item_id: 'ayam-jumbo', or_menu_item_id: 'tea', quantity: 1 }], isMinuman)
    expect(r.minuman).toEqual([])
    expect(r.makanan).toHaveLength(1)
  })

  it('kategori minuman dikenali dari nama kategori', () => {
    expect(KATEGORI_MINUMAN.test('Suka Drink')).toBe(true)
    expect(KATEGORI_MINUMAN.test('Minuman')).toBe(true)
    expect(KATEGORI_MINUMAN.test('Shawarma')).toBe(false)
  })
})
