import type { PembulatanPerKanal } from '@/lib/hargaPromoPerKanal'
import type { PromoDaySchedule } from '@/lib/promoSchedule'
import type { PemakaianMap, RiwayatRow } from '@/lib/promoRiwayat'

export type MenuItem = {
  id: string
  name: string
  price: number
  /** Harga per channel (gofood, grabfood, shopeefood, tiktokgo, …). Kosong = ikut `price`. */
  channel_prices?: Record<string, number | string> | null
  image_url?: string | null
  outlet_id?: string | null
  is_package?: boolean | null
  category_id?: string | null
  category_name?: string | null
}

export type Outlet = {
  id: string
  name: string
  status?: 'active' | 'pending' | 'inactive'
  is_active?: boolean
}

export type OutletPromo = {
  id?: string
  outlet_id?: string
  /**
   * Identitas promo logis di layar (bukan kolom DB). Beberapa promo bisa
   * berbagi scope + menu yang sama selama daftar outletnya tidak beririsan —
   * mis. outlet A diskon 10% semua menu, outlet B Beli 1 Gratis 1 semua menu.
   */
  group_id: string
  scope: 'global' | 'item'
  menu_item_id: string | null
  discount_type: 'percentage' | 'nominal' | 'buy_one_get_one'
  discount_value: number
  is_active: boolean
  min_purchase?: number | null
  usage_limit?: number | null
  current_usage?: number
  /** Kuota berbeda tiap outlet (hanya saat quota_scope = 'per_outlet'). Null/undefined = kuota seragam memakai usage_limit. */
  outlet_usage_limits?: Record<string, number | null> | null
  /** Pemakaian saat ini per outlet untuk pemantauan kuota per cabang. */
  outlet_usages?: Record<string, number>
  quota_scope?: 'global' | 'per_outlet'
  quota_pool_id?: string | null
  start_date?: string | null
  end_date?: string | null
  daily_start_time?: string | null
  daily_end_time?: string | null
  daily_schedule?: PromoDaySchedule[] | null
  apply_to_food_apps?: boolean
  /** Berlaku di kasir offline (walk-in, kiosk). null/undefined = true (promo lama). */
  apply_to_offline?: boolean | null
  /** Harga promo dibulatkan ke atas ke kelipatan ini (100/500/1000). null = tidak dibulatkan. */
  pembulatan_harga?: number | null
  /** Pembulatan per Food App ({"gofood":100,"grabfood":0,…}). Kunci tidak ada / null = ikut pembulatan_harga. */
  pembulatan_per_kanal?: PembulatanPerKanal | null
  /** Saklar per Food App. null/undefined = ikut apply_to_food_apps (promo lama / editor marcom). */
  apply_to_gofood?: boolean | null
  apply_to_grabfood?: boolean | null
  apply_to_shopeefood?: boolean | null
  apply_to_tiktok_go?: boolean | null
  sync_to_order_online?: boolean
  promo_name?: string | null
  buy_quantity?: number
  get_quantity?: number
  is_accumulative?: boolean
  reward_menu_item_id?: string | null
  /** Outlet yang dituju promo ini. Tidak diisi = semua outlet aktif (perilaku lama). */
  outlet_ids?: string[]
  /** Menu yang dikecualikan dari promo global. Kosong = semua menu ikut. Hanya scope global. */
  excluded_menu_item_ids?: string[] | null
}

export type PromoField = keyof OutletPromo

/** Data tab Riwayat, dimuat server di page.tsx. */
export type RiwayatData = {
  rows: RiwayatRow[]
  pemakaian: PemakaianMap
  menuNames: Record<string, string>
  outletNames: Record<string, string>
  staffNames: Record<string, string>
  error: string | null
}
