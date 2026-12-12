import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  calculateItemDiscount,
  resolveBasePrice,
  calculateItemPrice,
  isPromoEligible,
  isPromoScheduleRunning,
  isMenuExcludedFromPromo,
  promoBerlakuDiKanal,
  bulatkanHargaPromo,
  pembulatanUntukKanal,
  type BasePromo,
} from './promo-calculator'

describe('calculateItemDiscount', () => {
  it('mencatat selisih harga saat promo menurunkan harga satuan', () => {
    // harga asli 40.000, setelah promo jadi 30.000, beli 1
    expect(calculateItemDiscount(40000, 30000, 1)).toBe(10000)
  })

  it('mengalikan selisih dengan quantity', () => {
    expect(calculateItemDiscount(40000, 30000, 3)).toBe(30000)
  })

  it('nol saat tidak ada promo', () => {
    expect(calculateItemDiscount(40000, 40000, 2)).toBe(0)
  })

  it('nol untuk order endorse — makanan gratis bukan potongan penjualan', () => {
    // Keputusan owner 2026-07-31: endorse dikecualikan dari Total Potongan,
    // supaya angka potongan tetap murni promo/diskon jual-beli.
    expect(calculateItemDiscount(40000, 0, 2, { isGiveaway: true })).toBe(0)
  })
})

describe('resolveBasePrice', () => {
  it('pakai harga menu biasa saat tak ada channel price', () => {
    expect(resolveBasePrice(40000, undefined, null)).toBe(40000)
    expect(resolveBasePrice(40000, 'pos', null)).toBe(40000)
  })

  it('pakai harga channel saat channel punya harga sendiri', () => {
    expect(resolveBasePrice(40000, 'gofood', { gofood: 45000 })).toBe(45000)
  })

  it('markup channel BUKAN diskon — harga acuan ikut naik jadi selisihnya nol', () => {
    // GoFood di-markup 45.000 (nutupi komisi), tanpa promo apa pun.
    // Kalau harga acuan salah ambil menu.price (40.000), diskon jadi -5.000
    // dan Omzet Kotor di laporan jadi lebih kecil dari Pendapatan Bersih.
    const channelPrices = { gofood: 45000 }
    const unitPrice = calculateItemPrice(40000, 'menu-1', [], undefined, 'gofood', channelPrices)
    const basePrice = resolveBasePrice(40000, 'gofood', channelPrices)

    expect(unitPrice).toBe(45000)
    expect(calculateItemDiscount(basePrice, unitPrice, 1)).toBe(0)
  })
})

// ── Promo terjadwal ──────────────────────────────────────────────────────
const NOW = Date.parse('2026-08-14T10:00:00.000Z') // 17:00 WIB

const itemPromo = (over: Partial<BasePromo> = {}): BasePromo => ({
  scope: 'item',
  menu_item_id: 'menu-1',
  discount_type: 'nominal',
  discount_value: 10000,
  is_active: true,
  ...over,
})

const globalPromo = (over: Partial<BasePromo> = {}): BasePromo => ({
  scope: 'global',
  menu_item_id: null,
  discount_type: 'percentage',
  discount_value: 50,
  is_active: true,
  ...over,
})

afterEach(() => {
  vi.useRealTimers()
})

describe('isPromoScheduleRunning', () => {
  it('berjalan saat tanpa jadwal (promo lama tanpa start_date)', () => {
    expect(isPromoScheduleRunning(itemPromo(), NOW)).toBe(true)
  })

  it('belum berjalan saat start_date masih di depan', () => {
    expect(isPromoScheduleRunning(itemPromo({ start_date: '2026-08-14T11:00:00.000Z' }), NOW)).toBe(false)
  })

  it('berjalan tepat saat start_date tiba', () => {
    expect(isPromoScheduleRunning(itemPromo({ start_date: '2026-08-14T10:00:00.000Z' }), NOW)).toBe(true)
  })

  it('berhenti setelah end_date lewat', () => {
    expect(isPromoScheduleRunning(itemPromo({ end_date: '2026-08-14T09:00:00.000Z' }), NOW)).toBe(false)
  })

  it('berhenti tepat saat end_date tiba', () => {
    expect(isPromoScheduleRunning(itemPromo({ end_date: '2026-08-14T10:00:00.000Z' }), NOW)).toBe(false)
  })

  it('berjalan di dalam jendela mulai–selesai', () => {
    expect(isPromoScheduleRunning(
      itemPromo({ start_date: '2026-08-14T09:00:00.000Z', end_date: '2026-08-14T11:00:00.000Z' }),
      NOW
    )).toBe(true)
  })

  it('tanggal rusak fail-closed agar tidak memotong harga tanpa jadwal valid', () => {
    expect(isPromoScheduleRunning(itemPromo({ start_date: 'bukan-tanggal' }), NOW)).toBe(false)
    expect(isPromoScheduleRunning(itemPromo({ end_date: 'bukan-tanggal' }), NOW)).toBe(false)
  })
})

describe('isPromoEligible', () => {
  it('tidak layak saat toggle mati walau jadwal berjalan', () => {
    expect(isPromoEligible(itemPromo({ is_active: false }), NOW)).toBe(false)
  })

  it('tidak layak saat kuota pemakaian sudah habis', () => {
    expect(isPromoEligible(itemPromo({ usage_limit: 5, current_usage: 5 }), NOW)).toBe(false)
  })
})

describe('calculateItemPrice — jadwal promo', () => {
  it('promo item yang belum mulai tidak memotong harga', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    const promos = [itemPromo({ start_date: '2026-08-14T11:00:00.000Z' })]
    expect(calculateItemPrice(40000, 'menu-1', promos)).toBe(40000)
  })

  it('promo item memotong harga setelah jadwal mulai', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    const promos = [itemPromo({ start_date: '2026-08-14T09:00:00.000Z' })]
    expect(calculateItemPrice(40000, 'menu-1', promos)).toBe(30000)
  })

  it('promo global yang belum mulai jatuh ke promo item', () => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    const promos = [
      globalPromo({ start_date: '2026-08-14T11:00:00.000Z' }), // 50% belum mulai
      itemPromo(), // potong 10.000, sudah berjalan
    ]
    expect(calculateItemPrice(40000, 'menu-1', promos)).toBe(30000)
  })

  it('promo global berlaku begitu jadwalnya tiba', () => {
    vi.useFakeTimers()
    vi.setSystemTime(Date.parse('2026-08-14T11:00:00.000Z'))
    const promos = [globalPromo({ start_date: '2026-08-14T11:00:00.000Z' }), itemPromo()]
    expect(calculateItemPrice(40000, 'menu-1', promos)).toBe(20000)
  })
})

// ── Pengecualian menu pada promo global ────────────────────────────────
describe('calculateItemPrice — menu yang dikecualikan dari promo global', () => {
  it('menu di daftar pengecualian tidak dipotong promo global', () => {
    const promos = [globalPromo({ excluded_menu_item_ids: ['menu-1'] })]
    expect(calculateItemPrice(40000, 'menu-1', promos)).toBe(40000)
  })

  it('menu lain tetap dipotong promo global yang sama', () => {
    const promos = [globalPromo({ excluded_menu_item_ids: ['menu-1'] })]
    expect(calculateItemPrice(40000, 'menu-2', promos)).toBe(20000)
  })

  it('menu yang dikecualikan jatuh ke promo per-menu bila ada', () => {
    const promos = [globalPromo({ excluded_menu_item_ids: ['menu-1'] }), itemPromo()]
    expect(calculateItemPrice(40000, 'menu-1', promos)).toBe(30000)
  })

  it('daftar kosong / null = perilaku lama, semua menu ikut', () => {
    expect(calculateItemPrice(40000, 'menu-1', [globalPromo({ excluded_menu_item_ids: [] })])).toBe(20000)
    expect(calculateItemPrice(40000, 'menu-1', [globalPromo({ excluded_menu_item_ids: null })])).toBe(20000)
    expect(calculateItemPrice(40000, 'menu-1', [globalPromo()])).toBe(20000)
  })

  it('isMenuExcludedFromPromo aman terhadap nilai yang bukan array', () => {
    expect(isMenuExcludedFromPromo({ excluded_menu_item_ids: undefined }, 'menu-1')).toBe(false)
    expect(isMenuExcludedFromPromo({ excluded_menu_item_ids: ['menu-1'] }, 'menu-1')).toBe(true)
  })
})

// ── Kanal penjualan (kasir offline vs Food Apps) ─────────────────────────
describe('promoBerlakuDiKanal', () => {
  it('promo lama tanpa kolom apply_to_offline tetap berlaku di kasir', () => {
    expect(promoBerlakuDiKanal(itemPromo())).toBe(true)
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_offline: null }))).toBe(true)
  })

  it('promo khusus Food Apps tidak berlaku di kasir offline', () => {
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_offline: false, apply_to_food_apps: true }))).toBe(false)
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_offline: false, apply_to_food_apps: true }), 'pos')).toBe(false)
  })

  it('Food Apps mengikuti apply_to_food_apps, tak peduli apply_to_offline', () => {
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_food_apps: true, apply_to_offline: false }), 'GoFood')).toBe(true)
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_food_apps: false }), 'grabfood')).toBe(false)
  })
})

describe('calculateItemPrice — kanal penjualan', () => {
  const khususFoodApps = itemPromo({ apply_to_food_apps: true, apply_to_offline: false })

  it('promo khusus Food Apps tidak memotong harga kasir', () => {
    expect(calculateItemPrice(40000, 'menu-1', [khususFoodApps])).toBe(40000)
  })

  it('promo khusus Food Apps memotong harga Food Apps (jalur pencatatan potongan)', () => {
    expect(
      calculateItemPrice(40000, 'menu-1', [khususFoodApps], undefined, 'gofood', null, Date.now(), { ignoreFoodAppRule: true })
    ).toBe(30000)
  })

  it('harga Food Apps ikut terpotong promo tanpa opsi apa pun (keputusan 11 Des 2026)', () => {
    // ShopeeFood: Sapi Jumbo 63.000, promo nominal 7.500 → 55.500 (total_amount ikut harga promo)
    const p = itemPromo({ discount_value: 7500, apply_to_food_apps: true, apply_to_offline: false })
    expect(calculateItemPrice(43000, 'menu-1', [p], undefined, 'shopeefood', { shopeefood: 63000 })).toBe(55500)
    // promo yang saklar ShopeeFood-nya mati tidak memotong
    const mati = itemPromo({ discount_value: 7500, apply_to_food_apps: true, apply_to_shopeefood: false })
    expect(calculateItemPrice(43000, 'menu-1', [mati], undefined, 'shopeefood', { shopeefood: 63000 })).toBe(63000)
  })

  it('global khusus Food Apps tidak menutupi promo per menu yang berlaku di kasir', () => {
    const promos = [globalPromo({ apply_to_food_apps: true, apply_to_offline: false }), itemPromo()]
    expect(calculateItemPrice(40000, 'menu-1', promos)).toBe(30000)
  })
})

// ── TikTok Go terpisah dari Food Apps lain ───────────────────────────────
describe('promoBerlakuDiKanal — TikTok Go', () => {
  it('promo lama (apply_to_tiktok_go kosong) ikut saklar Food Apps', () => {
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_food_apps: true }), 'tiktokgo')).toBe(true)
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_food_apps: true, apply_to_tiktok_go: null }), 'tiktok')).toBe(true)
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_food_apps: false }), 'tiktok_go')).toBe(false)
  })

  it('Food Apps nyala, TikTok Go mati', () => {
    const p = itemPromo({ apply_to_food_apps: true, apply_to_tiktok_go: false, apply_to_offline: false })
    expect(promoBerlakuDiKanal(p, 'gofood')).toBe(true)
    expect(promoBerlakuDiKanal(p, 'tiktokgo')).toBe(false)
    expect(promoBerlakuDiKanal(p, 'tiktok_go')).toBe(false)
  })

  it('TikTok Go saja', () => {
    const p = itemPromo({ apply_to_food_apps: false, apply_to_tiktok_go: true, apply_to_offline: false })
    expect(promoBerlakuDiKanal(p, 'tiktokgo')).toBe(true)
    expect(promoBerlakuDiKanal(p, 'shopeefood')).toBe(false)
    expect(promoBerlakuDiKanal(p)).toBe(false)
  })

  it('harga TikTok Go dipotong dari harga channel TikTok Go', () => {
    const p = itemPromo({ apply_to_food_apps: false, apply_to_tiktok_go: true, apply_to_offline: false })
    const harga = { tiktokgo: 58000, gofood: 63000 }
    const opsi = { ignoreFoodAppRule: true }
    expect(calculateItemPrice(43000, 'menu-1', [p], undefined, 'tiktokgo', harga, Date.now(), opsi)).toBe(48000)
    expect(calculateItemPrice(43000, 'menu-1', [p], undefined, 'gofood', harga, Date.now(), opsi)).toBe(63000)
  })
})

describe('promoBerlakuDiKanal — per Food App', () => {
  it('GrabFood saja', () => {
    const p = itemPromo({ apply_to_offline: false, apply_to_food_apps: true, apply_to_gofood: false, apply_to_grabfood: true, apply_to_shopeefood: false, apply_to_tiktok_go: false })
    expect(promoBerlakuDiKanal(p, 'grabfood')).toBe(true)
    expect(promoBerlakuDiKanal(p, 'GoFood')).toBe(false)
    expect(promoBerlakuDiKanal(p, 'shopeefood')).toBe(false)
    expect(promoBerlakuDiKanal(p, 'tiktokgo')).toBe(false)
    expect(promoBerlakuDiKanal(p)).toBe(false)
  })

  it('kolom kosong ikut saklar Food Apps lama', () => {
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_food_apps: true, apply_to_shopeefood: null }), 'shopeefood')).toBe(true)
    expect(promoBerlakuDiKanal(itemPromo({ apply_to_food_apps: false }), 'gofood')).toBe(false)
  })
})

describe('pembulatan harga promo', () => {
  it('bulatkanHargaPromo membulatkan ke atas dan tidak melebihi harga acuan', () => {
    expect(bulatkanHargaPromo(55440, 63000, 500)).toBe(55500)
    expect(bulatkanHargaPromo(55440, 63000, 1000)).toBe(56000)
    expect(bulatkanHargaPromo(55440, 63000, 100)).toBe(55500)
    expect(bulatkanHargaPromo(55500, 63000, 500)).toBe(55500)
    expect(bulatkanHargaPromo(55440, 63000, null)).toBe(55440)
    expect(bulatkanHargaPromo(43200, 43250, 1000)).toBe(43250)
  })

  it('calculateItemPrice memakai pembulatan promo per menu (persen)', () => {
    const p = itemPromo({ discount_type: 'percentage', discount_value: 12, apply_to_food_apps: true, pembulatan_harga: 1000 })
    const opsi = { ignoreFoodAppRule: true }
    expect(calculateItemPrice(63000, 'menu-1', [p], undefined, 'gofood', { gofood: 63000 }, Date.now(), opsi)).toBe(56000)
    expect(calculateItemPrice(43000, 'menu-1', [p])).toBe(38000)
  })

  it('promo semua menu (nominal) ikut dibulatkan; promo lama tanpa kolom tidak berubah', () => {
    const g = globalPromo({ discount_type: 'nominal', discount_value: 3333, pembulatan_harga: 500 })
    expect(calculateItemPrice(43000, 'menu-1', [g])).toBe(40000)
    expect(calculateItemPrice(43000, 'menu-1', [globalPromo({ discount_type: 'nominal', discount_value: 3333 })])).toBe(39667)
  })

  it('pembulatan per Food App: Grab tidak dibulatkan, GoFood Rp 100, ShopeeFood Rp 500 (contoh 12 Des 2026)', () => {
    const p = itemPromo({
      discount_type: 'percentage',
      discount_value: 12,
      apply_to_food_apps: true,
      pembulatan_harga: null,
      pembulatan_per_kanal: { gofood: 100, grabfood: 0, shopeefood: 500 },
    })
    const harga = { gofood: 52000, grabfood: 52000, shopeefood: 52000 }
    expect(calculateItemPrice(44000, 'menu-1', [p], undefined, 'grabfood', harga)).toBe(45760)
    expect(calculateItemPrice(44000, 'menu-1', [p], undefined, 'gofood', harga)).toBe(45800)
    expect(calculateItemPrice(44000, 'menu-1', [p], undefined, 'shopeefood', harga)).toBe(46000)
    expect(calculateItemPrice(63000, 'menu-1', [p], undefined, 'shopeefood', { shopeefood: 63000 })).toBe(55500)
  })

  it('kunci kanal yang tidak ada / kasir toko memakai pembulatan_harga', () => {
    const p = itemPromo({ pembulatan_harga: 1000, pembulatan_per_kanal: { grabfood: 0 } })
    expect(pembulatanUntukKanal(p, 'grabfood')).toBe(0)
    expect(pembulatanUntukKanal(p, 'gofood')).toBe(1000)
    expect(pembulatanUntukKanal(p, 'tiktokgo')).toBe(1000)
    expect(pembulatanUntukKanal(p, null)).toBe(1000)
    expect(pembulatanUntukKanal(itemPromo({ pembulatan_per_kanal: { tiktok_go: 500 } }), 'tiktok')).toBe(500)
    expect(pembulatanUntukKanal(itemPromo({}), 'gofood')).toBeNull()
  })
})

describe('Buy X Get Y semua menu tidak mengubah harga unit', () => {
  const b1g1: any = { id: 'g', scope: 'global', menu_item_id: null, discount_type: 'buy_one_get_one', discount_value: 0.01, is_active: true, apply_to_offline: true, apply_to_food_apps: false, buy_quantity: 1, get_quantity: 1, is_accumulative: true, excluded_menu_item_ids: [], start_date: null, end_date: null }
  it('harga Shawarma tetap utuh (bukan 22.998)', () => {
    expect(calculateItemPrice(23000, 'm1', [b1g1], 23000)).toBe(23000)
  })
  it('promo per menu tetap berlaku di bawah B1G1 semua menu', () => {
    const item: any = { id: 'i', scope: 'item', menu_item_id: 'm1', discount_type: 'percentage', discount_value: 10, is_active: true, apply_to_offline: true, start_date: null, end_date: null }
    expect(calculateItemPrice(23000, 'm1', [b1g1, item], 23000)).toBe(20700)
  })
})
