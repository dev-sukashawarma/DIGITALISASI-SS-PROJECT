/**
 * Pratinjau harga promo per kanal penjualan untuk editor promo admin.
 *
 * WAJIB sama dengan cara POS menghitung (apps/pos-kasir/lib/promo-calculator.ts):
 *  - harga acuan = channel_prices[kanal] bila ada, selain itu harga menu (resolveBasePrice);
 *  - persen  → max(0, round(acuan × (1 − v/100)));
 *  - nominal → max(0, round(acuan − v)).
 * Order Website memakai harga menu (sinkron base_price = menu_items.price).
 */

export type KanalPromo = {
  apply_to_offline?: boolean | null
  apply_to_food_apps?: boolean
  sync_to_order_online?: boolean
  discount_type: 'percentage' | 'nominal' | 'buy_one_get_one'
  discount_value: number
}

export type MenuHarga = {
  price: number | string
  channel_prices?: Record<string, number | string> | null
}

export type BarisHargaKanal = {
  /** Nama kanal untuk ditampilkan, mis. "GoFood, GrabFood, ShopeeFood". */
  label: string
  hargaAwal: number
  hargaPromo: number
}

/** Kelompok baris: GoFood/GrabFood/ShopeeFood boleh digabung, TikTok Go selalu sendiri. */
const FOOD_APPS: { slug: string; nama: string; alias?: string[]; kelompok: string }[] = [
  { slug: 'gofood', nama: 'GoFood', kelompok: 'food_apps' },
  { slug: 'grabfood', nama: 'GrabFood', kelompok: 'food_apps' },
  { slug: 'shopeefood', nama: 'ShopeeFood', kelompok: 'food_apps' },
  { slug: 'tiktokgo', nama: 'TikTok Go', alias: ['tiktok_go', 'tiktok'], kelompok: 'tiktok_go' },
]

/**
 * Baris Food Apps: dalam satu kelompok, yang berharga sama digabung
 * ("GoFood, GrabFood, ShopeeFood"); TikTok Go selalu baris tersendiri.
 */
function barisFoodApps(menu: MenuHarga): { label: string; harga: number }[] {
  const grup = new Map<string, { harga: number; nama: string[] }>()
  for (const app of FOOD_APPS) {
    const harga = hargaAcuanKanal(menu, app.slug, app.alias)
    const kunci = `${app.kelompok}|${harga}`
    const g = grup.get(kunci) || { harga, nama: [] }
    g.nama.push(app.nama)
    grup.set(kunci, g)
  }
  return [...grup.values()].map(g => ({ label: g.nama.join(', '), harga: g.harga }))
}

function angka(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Harga acuan kanal, sama dengan resolveBasePrice di POS. */
export function hargaAcuanKanal(menu: MenuHarga, slug: string, alias: string[] = []): number {
  const prices = menu.channel_prices || {}
  for (const key of [slug, ...alias]) {
    const n = angka(prices[key])
    if (n !== null) return n
  }
  return angka(menu.price) ?? 0
}

export function hitungHargaPromo(acuan: number, promo: Pick<KanalPromo, 'discount_type' | 'discount_value'>): number {
  const v = Number(promo.discount_value) || 0
  if (promo.discount_type === 'nominal') return Math.max(0, Math.round(acuan - v))
  if (promo.discount_type === 'percentage') return Math.max(0, Math.round(acuan * (1 - v / 100)))
  return acuan
}

export type BarisHargaNormal = {
  kanal: 'offline' | 'food_apps' | 'website'
  label: string
  harga: number
}

/**
 * Harga normal (sebelum promo) di semua kanal, untuk panel info menu.
 * GoFood/GrabFood/ShopeeFood berharga sama digabung; TikTok Go selalu terpisah.
 */
export function hargaNormalPerKanal(menu: MenuHarga): BarisHargaNormal[] {
  const hargaMenu = angka(menu.price) ?? 0
  const baris: BarisHargaNormal[] = [{ kanal: 'offline', label: 'Kasir Toko', harga: hargaMenu }]
  for (const b of barisFoodApps(menu)) baris.push({ kanal: 'food_apps', ...b })
  baris.push({ kanal: 'website', label: 'Order Website', harga: hargaMenu })
  return baris
}

/**
 * Baris pratinjau untuk kanal yang menyala. GoFood/GrabFood/ShopeeFood
 * berharga sama digabung satu baris; TikTok Go selalu baris tersendiri.
 */
export function hargaPromoPerKanal(menu: MenuHarga, promo: KanalPromo): BarisHargaKanal[] {
  const hargaMenu = angka(menu.price) ?? 0
  const baris: BarisHargaKanal[] = []

  if (promo.apply_to_offline !== false) {
    baris.push({ label: 'Kasir Toko', hargaAwal: hargaMenu, hargaPromo: hitungHargaPromo(hargaMenu, promo) })
  }

  if (promo.apply_to_food_apps) {
    for (const b of barisFoodApps(menu)) {
      baris.push({ label: b.label, hargaAwal: b.harga, hargaPromo: hitungHargaPromo(b.harga, promo) })
    }
  }

  if (promo.sync_to_order_online) {
    baris.push({ label: 'Order Website', hargaAwal: hargaMenu, hargaPromo: hitungHargaPromo(hargaMenu, promo) })
  }

  return baris
}
