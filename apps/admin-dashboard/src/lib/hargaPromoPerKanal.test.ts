import { describe, it, expect } from 'vitest'
import { adaFoodAppAktif, foodAppAktif, hargaNormalPerKanal, hargaPromoPerKanal, hargaAcuanKanal, hitungHargaPromo, pembulatanKanal, tiktokGoAktif } from './hargaPromoPerKanal'

// Data nyata Original Ayam Jumbo (11 Des 2026).
const ayamJumbo = {
  price: '36000',
  channel_prices: {
    gofood: 52000, grabfood: 52000, shopeefood: 52000,
    tiktokgo: 47000, tiktok_go: 47000, pos_kasir: 36000, online: 44000,
  },
}

describe('hargaAcuanKanal', () => {
  it('pakai harga channel bila ada', () => {
    expect(hargaAcuanKanal(ayamJumbo, 'gofood')).toBe(52000)
  })
  it('jatuh ke harga menu bila channel kosong', () => {
    expect(hargaAcuanKanal({ price: 30000, channel_prices: {} }, 'gofood')).toBe(30000)
    expect(hargaAcuanKanal({ price: 30000, channel_prices: null }, 'gofood')).toBe(30000)
  })
  it('TikTok Go membaca alias lama', () => {
    expect(hargaAcuanKanal({ price: 30000, channel_prices: { tiktok_go: 41000 } }, 'tiktokgo', ['tiktok_go'])).toBe(41000)
  })
})

describe('hitungHargaPromo — sama dengan POS', () => {
  it('persen dibulatkan', () => {
    expect(hitungHargaPromo(52000, { discount_type: 'percentage', discount_value: 80 })).toBe(10400)
    expect(hitungHargaPromo(47000, { discount_type: 'percentage', discount_value: 15 })).toBe(39950)
  })
  it('nominal tidak di bawah nol', () => {
    expect(hitungHargaPromo(5000, { discount_type: 'nominal', discount_value: 10000 })).toBe(0)
  })
})

describe('hargaPromoPerKanal', () => {
  it('diskon 80% mengikuti harga tiap kanal', () => {
    const baris = hargaPromoPerKanal(ayamJumbo, {
      discount_type: 'percentage', discount_value: 80,
      apply_to_offline: true, apply_to_food_apps: true, sync_to_order_online: true,
    })
    expect(baris).toEqual([
      { label: 'Kasir Toko', hargaAwal: 36000, hargaPromo: 7200 },
      { label: 'GoFood, GrabFood, ShopeeFood', hargaAwal: 52000, hargaPromo: 10400 },
      { label: 'TikTok Go', hargaAwal: 47000, hargaPromo: 9400 },
      { label: 'Order Website', hargaAwal: 36000, hargaPromo: 7200 },
    ])
  })

  it('Food Apps saja tidak menampilkan kasir', () => {
    const baris = hargaPromoPerKanal(ayamJumbo, {
      discount_type: 'nominal', discount_value: 5000,
      apply_to_offline: false, apply_to_food_apps: true,
    })
    expect(baris.map(b => b.label)).toEqual(['GoFood, GrabFood, ShopeeFood', 'TikTok Go'])
    expect(baris[0].hargaPromo).toBe(47000)
  })

  it('promo lama tanpa kolom kanal kasir tetap menampilkan kasir', () => {
    const baris = hargaPromoPerKanal(ayamJumbo, { discount_type: 'percentage', discount_value: 10 })
    expect(baris).toEqual([{ label: 'Kasir Toko', hargaAwal: 36000, hargaPromo: 32400 }])
  })
})

describe('hargaNormalPerKanal', () => {
  it('Original Sapi Jumbo: kasir 43rb, food apps 63rb, TikTok Go 58rb', () => {
    const sapiJumbo = {
      price: '43000',
      channel_prices: { pos_kasir: 43000, gofood: 63000, grabfood: 63000, shopeefood: 63000, tiktokgo: 58000, tiktok_go: 58000 },
    }
    expect(hargaNormalPerKanal(sapiJumbo)).toEqual([
      { kanal: 'offline', label: 'Kasir Toko', harga: 43000, aktif: true },
      { kanal: 'food_apps', label: 'GoFood, GrabFood, ShopeeFood', harga: 63000, aktif: true },
      { kanal: 'tiktok_go', label: 'TikTok Go', harga: 58000, aktif: true },
      { kanal: 'website', label: 'Order Website', harga: 43000, aktif: true },
    ])
  })
})

describe('TikTok Go selalu terpisah', () => {
  it('walau harganya sama dengan food apps lain', () => {
    const sama = { price: 40000, channel_prices: { gofood: 55000, grabfood: 55000, shopeefood: 55000, tiktokgo: 55000 } }
    expect(hargaNormalPerKanal(sama).map(b => b.label)).toEqual([
      'Kasir Toko',
      'GoFood, GrabFood, ShopeeFood',
      'TikTok Go',
      'Order Website',
    ])
    const promo = hargaPromoPerKanal(sama, { apply_to_offline: false, apply_to_food_apps: true, discount_type: 'percentage', discount_value: 10 })
    expect(promo).toEqual([
      { label: 'GoFood, GrabFood, ShopeeFood', hargaAwal: 55000, hargaPromo: 49500 },
      { label: 'TikTok Go', hargaAwal: 55000, hargaPromo: 49500 },
    ])
  })
})

describe('saklar TikTok Go', () => {
  const sapiJumbo = {
    price: 43000,
    channel_prices: { gofood: 63000, grabfood: 63000, shopeefood: 63000, tiktokgo: 58000 },
  }

  it('kosong = ikut Food Apps (promo lama)', () => {
    expect(tiktokGoAktif({ apply_to_food_apps: true })).toBe(true)
    expect(tiktokGoAktif({ apply_to_food_apps: false, apply_to_tiktok_go: null })).toBe(false)
    expect(tiktokGoAktif({ apply_to_food_apps: true, apply_to_tiktok_go: false })).toBe(false)
  })

  it('Food Apps nyala, TikTok Go mati', () => {
    const baris = hargaPromoPerKanal(sapiJumbo, {
      apply_to_offline: false, apply_to_food_apps: true, apply_to_tiktok_go: false,
      discount_type: 'percentage', discount_value: 12,
    })
    expect(baris).toEqual([{ label: 'GoFood, GrabFood, ShopeeFood', hargaAwal: 63000, hargaPromo: 55440 }])
  })

  it('TikTok Go saja', () => {
    const baris = hargaPromoPerKanal(sapiJumbo, {
      apply_to_offline: false, apply_to_food_apps: false, apply_to_tiktok_go: true,
      discount_type: 'percentage', discount_value: 12,
    })
    expect(baris).toEqual([{ label: 'TikTok Go', hargaAwal: 58000, hargaPromo: 51040 }])
  })

  it('panel harga normal menandai baris TikTok Go', () => {
    expect(hargaNormalPerKanal(sapiJumbo).map(b => b.kanal)).toEqual(['offline', 'food_apps', 'tiktok_go', 'website'])
  })
})

describe('saklar per Food App', () => {
  const sapiJumbo = {
    price: 43000,
    channel_prices: { gofood: 63000, grabfood: 63000, shopeefood: 63000, tiktokgo: 58000 },
  }
  const promo = (over: Record<string, unknown>) => ({
    apply_to_offline: false, discount_type: 'percentage' as const, discount_value: 12, ...over,
  })

  it('kolom kosong ikut saklar Food Apps lama', () => {
    expect(foodAppAktif({ apply_to_food_apps: true }, 'apply_to_grabfood')).toBe(true)
    expect(foodAppAktif({ apply_to_food_apps: true, apply_to_grabfood: false }, 'apply_to_grabfood')).toBe(false)
    expect(adaFoodAppAktif({ apply_to_food_apps: false, apply_to_shopeefood: true })).toBe(true)
    expect(adaFoodAppAktif({ apply_to_food_apps: false })).toBe(false)
  })

  it('GrabFood saja', () => {
    const p = promo({ apply_to_food_apps: true, apply_to_gofood: false, apply_to_grabfood: true, apply_to_shopeefood: false, apply_to_tiktok_go: false })
    expect(hargaPromoPerKanal(sapiJumbo, p)).toEqual([{ label: 'GrabFood', hargaAwal: 63000, hargaPromo: 55440 }])
  })

  it('panel harga normal memisah aplikasi yang statusnya beda walau harganya sama', () => {
    const p = promo({ apply_to_food_apps: true, apply_to_gofood: true, apply_to_grabfood: false, apply_to_shopeefood: true, apply_to_tiktok_go: false })
    expect(hargaNormalPerKanal(sapiJumbo, p)).toEqual([
      { kanal: 'offline', label: 'Kasir Toko', harga: 43000, aktif: false },
      { kanal: 'food_apps', label: 'GoFood, ShopeeFood', harga: 63000, aktif: true },
      { kanal: 'food_apps', label: 'GrabFood', harga: 63000, aktif: false },
      { kanal: 'tiktok_go', label: 'TikTok Go', harga: 58000, aktif: false },
      { kanal: 'website', label: 'Order Website', harga: 43000, aktif: false },
    ])
  })
})

describe('pembulatan harga promo', () => {
  const sapiJumbo = {
    price: 43000,
    channel_prices: { gofood: 63000, grabfood: 63000, shopeefood: 63000, tiktokgo: 58000 },
  }
  it('dibulatkan ke atas per kanal, sama dengan POS', () => {
    const baris = hargaPromoPerKanal(sapiJumbo, {
      apply_to_offline: true, apply_to_food_apps: true, discount_type: 'percentage', discount_value: 12, pembulatan_harga: 500,
    })
    expect(baris).toEqual([
      { label: 'Kasir Toko', hargaAwal: 43000, hargaPromo: 38000 },
      { label: 'GoFood, GrabFood, ShopeeFood', hargaAwal: 63000, hargaPromo: 55500 },
      { label: 'TikTok Go', hargaAwal: 58000, hargaPromo: 51500 },
    ])
  })
  it('tanpa pembulatan tetap apa adanya', () => {
    expect(hitungHargaPromo(63000, { discount_type: 'percentage', discount_value: 12, pembulatan_harga: null })).toBe(55440)
  })
})

describe('pembulatan per Food App (12 Des 2026)', () => {
  const promo = {
    apply_to_offline: false, apply_to_food_apps: true, apply_to_tiktok_go: false,
    discount_type: 'percentage' as const, discount_value: 12, pembulatan_harga: null,
    pembulatan_per_kanal: { gofood: 100, grabfood: 0, shopeefood: 500 },
  }
  it('tiap aplikasi dibulatkan sendiri, sama dengan harga di aplikasinya', () => {
    expect(hargaPromoPerKanal(ayamJumbo, promo)).toEqual([
      { label: 'GoFood', hargaAwal: 52000, hargaPromo: 45800 },
      { label: 'GrabFood', hargaAwal: 52000, hargaPromo: 45760 },
      { label: 'ShopeeFood', hargaAwal: 52000, hargaPromo: 46000 },
    ])
  })
  it('aplikasi berpembulatan sama tetap digabung satu baris', () => {
    const baris = hargaPromoPerKanal(ayamJumbo, { ...promo, pembulatan_per_kanal: { gofood: 500, grabfood: 0, shopeefood: 500 } })
    expect(baris.map(b => b.label)).toEqual(['GoFood, ShopeeFood', 'GrabFood'])
  })
  it('panel harga normal tidak terpecah oleh pembulatan', () => {
    const baris = hargaNormalPerKanal(ayamJumbo, promo).filter(b => b.kanal === 'food_apps')
    expect(baris.map(b => b.label)).toEqual(['GoFood, GrabFood, ShopeeFood'])
  })
  it('kunci yang tidak ada ikut pembulatan_harga; kasir toko selalu pembulatan_harga', () => {
    const p = { pembulatan_harga: 1000, pembulatan_per_kanal: { grabfood: 0 } }
    expect(pembulatanKanal(p, 'apply_to_grabfood')).toBe(0)
    expect(pembulatanKanal(p, 'apply_to_gofood')).toBe(1000)
    expect(pembulatanKanal(p, null)).toBe(1000)
    expect(pembulatanKanal({ pembulatan_harga: null }, 'apply_to_gofood')).toBe(0)
  })
})

describe('ringkasan & peta pembulatan', () => {
  it('peta efektif lengkap untuk keempat Food App', async () => {
    const { petaPembulatanEfektif } = await import('./hargaPromoPerKanal')
    expect(petaPembulatanEfektif({ pembulatan_harga: 500, pembulatan_per_kanal: { grabfood: 0 } }))
      .toEqual({ gofood: 500, grabfood: 0, shopeefood: 500, tiktok_go: 500 })
  })
  it('sama semua → satu nilai; beda → per aplikasi; tidak ada → null', async () => {
    const { ringkasPembulatan } = await import('./hargaPromoPerKanal')
    const dasar = { apply_to_offline: false, apply_to_food_apps: true, apply_to_tiktok_go: false, discount_type: 'percentage' as const, discount_value: 12 }
    expect(ringkasPembulatan({ ...dasar, pembulatan_harga: 500 })).toBe('dibulatkan Rp 500')
    expect(ringkasPembulatan({ ...dasar, pembulatan_per_kanal: { gofood: 100, grabfood: 0, shopeefood: 500 } })).toBe('dibulatkan per aplikasi')
    expect(ringkasPembulatan({ ...dasar, pembulatan_harga: null })).toBeNull()
  })
})
