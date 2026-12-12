import { describe, it, expect } from 'vitest'
import {
  enforceGlobalPromoExclusions,
  isMainShawarmaMenu,
  nonMainShawarmaMenuIds,
  type PromoMenuCandidate,
} from './promoEligibility'

const catalog: PromoMenuCandidate[] = [
  { id: 'ori-sapi', name: 'Original Sapi Sedang', price: 29000, is_package: false, category_name: 'Original Shawarma Sapi' },
  { id: 'ori-ayam', name: 'Original Ayam Besar', price: 31000, is_package: false, category_name: 'Original Shawarma Ayam' },
  { id: 'ori-mix', name: 'Original Mix Jumbo', price: 49000, is_package: false, category_name: 'Original Shawarma Mix' },
  { id: 'suka-beef', name: 'Suka Beef', price: 34000, is_package: false, category_name: 'Suka Suka' },
  { id: 'sosis', name: 'SUKA SOSIS', price: 25000, is_package: false, category_name: 'Suka Suka' },
  { id: 'chick', name: 'ORIGINAL CHICK N CHIPS', price: 30000, is_package: false, category_name: 'CHICK N CHIPS' },
  { id: 'truffle', name: 'TRUFFLE SAUCE', price: 5000, is_package: false, category_name: 'ADD-ON' },
  { id: 'keju', name: 'Extra Keju', price: 5000, is_package: false, category_name: 'Topping' },
  { id: 'icetea', name: 'Ice Tea', price: 8000, is_package: false, category_name: 'Suka Drink' },
  { id: 'bogo-manual', name: 'Original Sapi Reguler (BOGO)', price: 0, is_package: false, category_name: 'BUY 1 GET 1' },
  { id: 'combo1', name: 'Combo #1', price: 34000, is_package: true, category_name: 'Combo' },
  { id: 'bundling', name: 'SAPI BESAR + AQUA', price: 37000, is_package: true, category_name: 'Promo Bundling Aqua' },
]

describe('isMainShawarmaMenu', () => {
  it('meloloskan menu utama berbayar: Shawarma, Suka Suka (termasuk Suka Sosis), Chick N Chips', () => {
    for (const item of catalog.slice(0, 6)) {
      expect(isMainShawarmaMenu(item)).toBe(true)
    }
  })

  it('menolak ADD-ON, Topping, Suka Drink, BOGO Rp 0, dan paket/bundling', () => {
    for (const item of catalog.slice(6)) {
      expect(isMainShawarmaMenu(item)).toBe(false)
    }
  })

  it('mendukung bentuk relasi categories dari PostgREST', () => {
    expect(
      isMainShawarmaMenu({ id: 'x', price: 29000, is_package: false, categories: { name: 'Original Shawarma Sapi' } }),
    ).toBe(true)
    expect(
      isMainShawarmaMenu({ id: 'y', price: 5000, is_package: false, categories: [{ name: 'ADD-ON' }] }),
    ).toBe(false)
  })
})

describe('enforceGlobalPromoExclusions', () => {
  it('memaksa seluruh menu non-Shawarma dikecualikan pada B1G1 kelipatan walau input kosong', () => {
    const result = enforceGlobalPromoExclusions(
      { scope: 'global', discount_type: 'buy_one_get_one', is_accumulative: true, excluded_menu_item_ids: [] },
      catalog,
    )
    expect(result).toEqual(nonMainShawarmaMenuIds(catalog))
    expect(result).not.toContain('ori-sapi')
    expect(result).toContain('truffle')
    expect(result).toContain('keju')
    expect(result).toContain('icetea')
    expect(result).toContain('bogo-manual')
    expect(result).not.toContain('chick')
    expect(result).not.toContain('sosis')
    expect(result).toContain('combo1')
    expect(result).toContain('bundling')
  })

  it('tetap mempertahankan pengecualian tambahan dari admin untuk menu Shawarma tertentu', () => {
    const result = enforceGlobalPromoExclusions(
      {
        scope: 'global',
        discount_type: 'buy_one_get_one',
        is_accumulative: true,
        excluded_menu_item_ids: ['suka-beef', 'id-sampah'],
      },
      catalog,
    )
    expect(result).toContain('suka-beef')
    expect(result).toContain('truffle')
    expect(result).not.toContain('id-sampah')
  })

  it('mempertahankan pengecualian manual pada B1G1 global non-kelipatan', () => {
    const result = enforceGlobalPromoExclusions(
      {
        scope: 'global',
        discount_type: 'buy_one_get_one',
        is_accumulative: false,
        excluded_menu_item_ids: ['truffle', 'icetea'],
      },
      catalog,
    )
    expect(result).toEqual(['truffle', 'icetea'])
  })

  it('mengembalikan array kosong untuk scope item', () => {
    const result = enforceGlobalPromoExclusions(
      {
        scope: 'item',
        discount_type: 'buy_one_get_one',
        is_accumulative: true,
        excluded_menu_item_ids: ['truffle'],
      },
      catalog,
    )
    expect(result).toEqual([])
  })
})
