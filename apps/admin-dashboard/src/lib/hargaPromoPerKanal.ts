/**
 * Pratinjau harga promo per kanal penjualan untuk editor promo admin.
 *
 * WAJIB sama dengan cara POS menghitung (apps/pos-kasir/lib/promo-calculator.ts):
 *  - harga acuan = channel_prices[kanal] bila ada, selain itu harga menu (resolveBasePrice);
 *  - persen  → max(0, round(acuan × (1 − v/100)));
 *  - nominal → max(0, round(acuan − v));
 *  - pembulatan_harga (100/500/1000) → dibulatkan KE ATAS ke kelipatannya,
 *    tidak pernah melebihi harga acuan (bulatkanHargaPromo);
 *  - Food App memakai entrinya di pembulatan_per_kanal bila ada (0 = tidak
 *    dibulatkan), selain itu pembulatan_harga (pembulatanKanal = POS
 *    pembulatanUntukKanal = native Promo.roundingFor).
 * Order Website memakai harga menu (sinkron base_price = menu_items.price).
 */

export type KolomFoodApp = 'apply_to_gofood' | 'apply_to_grabfood' | 'apply_to_shopeefood' | 'apply_to_tiktok_go'

export type KanalPromo = {
  apply_to_offline?: boolean | null
  /** Saklar Food Apps lama; kini = "minimal satu Food App menyala". */
  apply_to_food_apps?: boolean
  /** Saklar per Food App. null/undefined = ikut apply_to_food_apps (promo lama / editor marcom). */
  apply_to_gofood?: boolean | null
  apply_to_grabfood?: boolean | null
  apply_to_shopeefood?: boolean | null
  apply_to_tiktok_go?: boolean | null
  sync_to_order_online?: boolean
  discount_type: 'percentage' | 'nominal' | 'buy_one_get_one'
  discount_value: number
  /** Harga promo dibulatkan ke atas ke kelipatan ini (100/500/1000). Kosong = tidak dibulatkan. */
  pembulatan_harga?: number | null
  /**
   * Pembulatan per Food App, mis. {"gofood":100,"grabfood":0,"shopeefood":500}.
   * Kunci tidak ada / kolom kosong = ikut pembulatan_harga. 0 = tidak dibulatkan.
   */
  pembulatan_per_kanal?: PembulatanPerKanal | null
}

/** Kunci pembulatan_per_kanal = nama kolom saklar tanpa "apply_to_". */
export type KunciPembulatanKanal = 'gofood' | 'grabfood' | 'shopeefood' | 'tiktok_go'
export type PembulatanPerKanal = Partial<Record<KunciPembulatanKanal, number | null>>

export function kunciPembulatan(kolom: KolomFoodApp): KunciPembulatanKanal {
  return kolom.replace('apply_to_', '') as KunciPembulatanKanal
}

/**
 * Kelipatan pembulatan untuk Food App bersaklar `kolom` (null = Kasir Toko /
 * Order Website). Entri pembulatan_per_kanal menang bila ada; sisanya
 * pembulatan_harga. Hasil 0/null = tidak dibulatkan.
 */
export function pembulatanKanal(
  promo: Pick<KanalPromo, 'pembulatan_harga' | 'pembulatan_per_kanal'>,
  kolom: KolomFoodApp | null
): number {
  const peta = promo.pembulatan_per_kanal
  if (kolom && peta && typeof peta === 'object') {
    const v = peta[kunciPembulatan(kolom)]
    if (v !== null && v !== undefined) return Number(v) || 0
  }
  return Number(promo.pembulatan_harga) || 0
}

/** Pilihan pembulatan di editor promo (0 = tidak dibulatkan). */
export const PILIHAN_PEMBULATAN = [0, 100, 500, 1000] as const

/**
 * Bulatkan harga promo ke atas ke kelipatan `kelipatan`, tapi tidak melebihi
 * harga acuan (promo tidak boleh membuat harga lebih mahal). Sama dengan POS.
 */
export function bulatkanHargaPromo(harga: number, acuan: number, kelipatan?: number | null): number {
  const k = Number(kelipatan) || 0
  if (k <= 0 || harga <= 0) return harga
  return Math.min(acuan, Math.ceil(harga / k) * k)
}

export type MenuHarga = {
  price: number | string
  channel_prices?: Record<string, number | string> | null
}

export type BarisHargaKanal = {
  /** Nama kanal untuk ditampilkan, mis. "GoFood, GrabFood". */
  label: string
  hargaAwal: number
  hargaPromo: number
}

/**
 * Food Apps beserta kolom saklarnya. Kelompok menentukan boleh-tidaknya
 * digabung satu baris: GoFood/GrabFood/ShopeeFood boleh, TikTok Go selalu sendiri.
 */
export const FOOD_APPS: { slug: string; nama: string; alias?: string[]; kelompok: string; kolom: KolomFoodApp }[] = [
  { slug: 'gofood', nama: 'GoFood', kelompok: 'food_apps', kolom: 'apply_to_gofood' },
  { slug: 'grabfood', nama: 'GrabFood', kelompok: 'food_apps', kolom: 'apply_to_grabfood' },
  { slug: 'shopeefood', nama: 'ShopeeFood', kelompok: 'food_apps', kolom: 'apply_to_shopeefood' },
  { slug: 'tiktokgo', nama: 'TikTok Go', alias: ['tiktok_go', 'tiktok'], kelompok: 'tiktok_go', kolom: 'apply_to_tiktok_go' },
]

type PromoFoodApp = Pick<KanalPromo, 'apply_to_food_apps' | KolomFoodApp>

/** Promo berlaku di Food App ini? Kosong = ikut saklar Food Apps lama (sama dengan POS). */
export function foodAppAktif(promo: PromoFoodApp, kolom: KolomFoodApp): boolean {
  const v = promo[kolom]
  return v === null || v === undefined ? Boolean(promo.apply_to_food_apps) : v
}

export function tiktokGoAktif(promo: PromoFoodApp): boolean {
  return foodAppAktif(promo, 'apply_to_tiktok_go')
}

/** Minimal satu Food App menyala (nilai yang disimpan ke apply_to_food_apps). */
export function adaFoodAppAktif(promo: PromoFoodApp): boolean {
  return FOOD_APPS.some(app => foodAppAktif(promo, app.kolom))
}

/**
 * Baris Food Apps: dalam satu kelompok, yang berharga sama DAN status saklarnya
 * sama digabung ("GoFood, GrabFood, ShopeeFood"); TikTok Go selalu tersendiri.
 */
function barisFoodApps(
  menu: MenuHarga,
  promo?: PromoFoodApp & Pick<KanalPromo, 'pembulatan_harga' | 'pembulatan_per_kanal'>,
  /** Pisahkan juga Food App yang pembulatannya berbeda (untuk pratinjau harga promo). */
  pisahPembulatan = false
): { label: string; harga: number; aktif: boolean; pembulatan: number; kanal: 'food_apps' | 'tiktok_go' }[] {
  const grup = new Map<string, { label: string[]; harga: number; aktif: boolean; pembulatan: number; kanal: 'food_apps' | 'tiktok_go' }>()
  for (const app of FOOD_APPS) {
    const harga = hargaAcuanKanal(menu, app.slug, app.alias)
    const aktif = promo ? foodAppAktif(promo, app.kolom) : true
    const pembulatan = promo ? pembulatanKanal(promo, app.kolom) : 0
    const kunci = `${app.kelompok}|${harga}|${aktif}|${pisahPembulatan ? pembulatan : ''}`
    const g = grup.get(kunci) || { label: [], harga, aktif, pembulatan, kanal: app.kelompok === 'tiktok_go' ? 'tiktok_go' : 'food_apps' }
    g.label.push(app.nama)
    grup.set(kunci, g)
  }
  return [...grup.values()].map(g => ({ ...g, label: g.label.join(', ') }))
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

/**
 * Harga sesudah promo. `pembulatan` default = pembulatan_harga (Kasir Toko /
 * Order Website); Food App mengirim pembulatanKanal(promo, kolom).
 */
export function hitungHargaPromo(
  acuan: number,
  promo: Pick<KanalPromo, 'discount_type' | 'discount_value' | 'pembulatan_harga'>,
  pembulatan: number | null | undefined = promo.pembulatan_harga
): number {
  const v = Number(promo.discount_value) || 0
  if (promo.discount_type === 'nominal') return bulatkanHargaPromo(Math.max(0, Math.round(acuan - v)), acuan, pembulatan)
  if (promo.discount_type === 'percentage') return bulatkanHargaPromo(Math.max(0, Math.round(acuan * (1 - v / 100))), acuan, pembulatan)
  return acuan
}

export type BarisHargaNormal = {
  kanal: 'offline' | 'food_apps' | 'tiktok_go' | 'website'
  label: string
  harga: number
  /** Kanal ini ikut promo (selalu true bila promo tidak diberikan). */
  aktif: boolean
}

/**
 * Harga normal (sebelum promo) di semua kanal, untuk panel info menu.
 * Food App berharga & berstatus sama digabung; TikTok Go selalu terpisah.
 */
export function hargaNormalPerKanal(menu: MenuHarga, promo?: KanalPromo): BarisHargaNormal[] {
  const hargaMenu = angka(menu.price) ?? 0
  const baris: BarisHargaNormal[] = [
    { kanal: 'offline', label: 'Kasir Toko', harga: hargaMenu, aktif: promo ? promo.apply_to_offline !== false : true },
  ]
  for (const b of barisFoodApps(menu, promo)) baris.push({ kanal: b.kanal, label: b.label, harga: b.harga, aktif: b.aktif })
  baris.push({ kanal: 'website', label: 'Order Website', harga: hargaMenu, aktif: promo ? Boolean(promo.sync_to_order_online) : true })
  return baris
}

/**
 * Baris pratinjau untuk kanal yang menyala. Food App berharga sama digabung
 * satu baris; TikTok Go selalu baris tersendiri.
 */
export function hargaPromoPerKanal(menu: MenuHarga, promo: KanalPromo): BarisHargaKanal[] {
  const hargaMenu = angka(menu.price) ?? 0
  const baris: BarisHargaKanal[] = []

  if (promo.apply_to_offline !== false) {
    baris.push({ label: 'Kasir Toko', hargaAwal: hargaMenu, hargaPromo: hitungHargaPromo(hargaMenu, promo) })
  }

  for (const b of barisFoodApps(menu, promo, true)) {
    if (b.aktif) baris.push({ label: b.label, hargaAwal: b.harga, hargaPromo: hitungHargaPromo(b.harga, promo, b.pembulatan) })
  }

  if (promo.sync_to_order_online) {
    baris.push({ label: 'Order Website', hargaAwal: hargaMenu, hargaPromo: hitungHargaPromo(hargaMenu, promo) })
  }

  return baris
}

/**
 * Pembulatan efektif keempat Food App saat ini, sebagai peta lengkap. Dipakai
 * editor saat admin mengubah salah satu aplikasi (atau pembulatan kasir) supaya
 * aplikasi lain tetap di nilainya, tidak ikut bergeser ke pembulatan_harga.
 */
export function petaPembulatanEfektif(promo: Pick<KanalPromo, 'pembulatan_harga' | 'pembulatan_per_kanal'>): PembulatanPerKanal {
  const peta: PembulatanPerKanal = {}
  for (const app of FOOD_APPS) peta[kunciPembulatan(app.kolom)] = pembulatanKanal(promo, app.kolom)
  return peta
}

/**
 * Ringkasan pembulatan untuk kartu promo: "dibulatkan Rp 500" bila semua kanal
 * yang menyala sama, "dibulatkan per aplikasi" bila berbeda, null bila tidak ada.
 */
export function ringkasPembulatan(promo: KanalPromo): string | null {
  if (promo.discount_type === 'buy_one_get_one') return null
  const nilai = new Set<number>()
  if (promo.apply_to_offline !== false || promo.sync_to_order_online) nilai.add(pembulatanKanal(promo, null))
  for (const app of FOOD_APPS) if (foodAppAktif(promo, app.kolom)) nilai.add(pembulatanKanal(promo, app.kolom))
  const positif = [...nilai].filter(n => n > 0)
  if (positif.length === 0) return null
  if (nilai.size === 1) return `dibulatkan Rp ${positif[0].toLocaleString('id-ID')}`
  return 'dibulatkan per aplikasi'
}
