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

const FOOD_APPS: { slug: string; nama: string; alias?: string[] }[] = [
  { slug: 'gofood', nama: 'GoFood' },
  { slug: 'grabfood', nama: 'GrabFood' },
  { slug: 'shopeefood', nama: 'ShopeeFood' },
  { slug: 'tiktokgo', nama: 'TikTok Go', alias: ['tiktok_go', 'tiktok'] },
]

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
 * Food Apps berharga sama digabung satu baris.
 */
export function hargaNormalPerKanal(menu: MenuHarga): BarisHargaNormal[] {
  const hargaMenu = angka(menu.price) ?? 0
  const baris: BarisHargaNormal[] = [{ kanal: 'offline', label: 'Kasir Toko', harga: hargaMenu }]
  const grup = new Map<number, string[]>()
  for (const app of FOOD_APPS) {
    const acuan = hargaAcuanKanal(menu, app.slug, app.alias)
    grup.set(acuan, [...(grup.get(acuan) || []), app.nama])
  }
  for (const [harga, nama] of grup) baris.push({ kanal: 'food_apps', label: nama.join(', '), harga })
  baris.push({ kanal: 'website', label: 'Order Website', harga: hargaMenu })
  return baris
}

/**
 * Baris pratinjau untuk kanal yang menyala. Food Apps berharga sama digabung
 * jadi satu baris ("GoFood, GrabFood, ShopeeFood"), yang berbeda dipisah.
 */
export function hargaPromoPerKanal(menu: MenuHarga, promo: KanalPromo): BarisHargaKanal[] {
  const hargaMenu = angka(menu.price) ?? 0
  const baris: BarisHargaKanal[] = []

  if (promo.apply_to_offline !== false) {
    baris.push({ label: 'Kasir Toko', hargaAwal: hargaMenu, hargaPromo: hitungHargaPromo(hargaMenu, promo) })
  }

  if (promo.apply_to_food_apps) {
    const grup = new Map<number, string[]>()
    for (const app of FOOD_APPS) {
      const acuan = hargaAcuanKanal(menu, app.slug, app.alias)
      grup.set(acuan, [...(grup.get(acuan) || []), app.nama])
    }
    for (const [acuan, nama] of grup) {
      baris.push({ label: nama.join(', '), hargaAwal: acuan, hargaPromo: hitungHargaPromo(acuan, promo) })
    }
  }

  if (promo.sync_to_order_online) {
    baris.push({ label: 'Order Website', hargaAwal: hargaMenu, hargaPromo: hitungHargaPromo(hargaMenu, promo) })
  }

  return baris
}
