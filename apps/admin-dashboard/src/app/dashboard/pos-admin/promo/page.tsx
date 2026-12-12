import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@suka/auth'
import { createOrderOnlineAdminClient } from '@/lib/supabase/order-online-client'
import { groupPromoRows } from '@/lib/promoOutlets'
import { extractCategoryName } from '@/lib/promoEligibility'
import PromoView from './PromoView'
import type { PemakaianMap, RiwayatRow } from '@/lib/promoRiwayat'
import type { RiwayatData } from './promoTypes'

export const dynamic = 'force-dynamic'

export default async function AdminPromoPage() {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: () => {},
  })

  let orderOnline: any = null
  try {
    orderOnline = createOrderOnlineAdminClient()
  } catch (err) {
    console.warn('Order Online client not configured, skipping sync checks.')
  }

  // Fetch data in parallel
  const [menuRes, outletsRes, ooPromosRes] = await Promise.all([
    supabase
      .from('menu_items')
      .select('id, name, price, channel_prices, image_url, outlet_id, is_package, category_id, categories(name)')
      .eq('is_available', true)
      .order('sort_order'),
    supabase
      .from('outlets')
      .select('id, name, status, is_active, type')
      .in('status', ['active', 'pending'])
      .is('deleted_at', null)
      .order('name'),
    orderOnline
      ? (async () => {
          try {
            const res = await orderOnline.from('promos').select('applies_to, item_ids, outlet_ids')
            return res
          } catch (e) {
            return { data: [] }
          }
        })()
      : Promise.resolve({ data: [] })
  ])

  const initialMenuItems = (menuRes.data || []).map((item: any) => ({
    id: item.id,
    name: item.name,
    price: item.price,
    channel_prices: item.channel_prices ?? null,
    image_url: item.image_url,
    outlet_id: item.outlet_id,
    is_package: item.is_package,
    category_id: item.category_id,
    category_name: extractCategoryName(item),
  }))
  // Promo POS hanya untuk outlet yang berjualan. Gudang Pusat & Kantor Pusat
  // (`office`) serta Gudang SS Online (`gudang`, order marketplace diimpor,
  // bukan lewat kasir) tidak pernah punya transaksi kasir.
  const TIPE_BUKAN_PENJUALAN = new Set(['office', 'gudang'])
  const initialOutlets = (outletsRes.data || [])
    .filter((o: any) => !TIPE_BUKAN_PENJUALAN.has(String(o.type ?? '')))
    .map(({ type: _type, ...o }: any) => o)
  const ooPromos = ooPromosRes.data || []

  let initialPromos: any[] = []
  if (initialOutlets.length > 0) {
    const outletIds = initialOutlets.map(outlet => outlet.id)
    const promoRes = await supabase
      .from('outlet_promos')
      .select(
        'id, outlet_id, scope, menu_item_id, discount_type, discount_value, is_active, is_assigned, min_purchase, usage_limit, current_usage, quota_scope, quota_pool_id, start_date, end_date, daily_start_time, daily_end_time, daily_schedule, apply_to_food_apps, apply_to_offline, apply_to_gofood, apply_to_grabfood, apply_to_shopeefood, apply_to_tiktok_go, pembulatan_harga, pembulatan_per_kanal, promo_name, buy_quantity, get_quantity, is_accumulative, reward_menu_item_id, excluded_menu_item_ids',
      )
      .in('outlet_id', outletIds)

    // Satu promo yang dilihat admin = kumpulan baris per outlet yang
    // konfigurasinya identik (termasuk bila hanya usage_limit per outlet yang
    // berbeda). Baris dengan aturan promo berbeda tetap tampil terpisah.
    initialPromos = groupPromoRows(promoRes.data || [], outletIds).map((group, index) => {
      const p: any = group.representative

      // Sudah tersinkron ke Order Online? Promo Order Online menyimpan daftar
      // outletnya; kalau kolom itu kosong (data lama) dianggap mencakup semua.
      let isSynced = false
      if (ooPromos && ooPromos.length > 0) {
        isSynced = ooPromos.some((oop: any) => {
          const sameKey =
            (p.scope === 'global' && oop.applies_to === 'all') ||
            (p.scope === 'item' && oop.applies_to === 'item' && oop.item_ids?.includes(p.menu_item_id))
          if (!sameKey) return false
          if (!Array.isArray(oop.outlet_ids) || oop.outlet_ids.length === 0) return true
          return group.outletIds.some(id => oop.outlet_ids.includes(id))
        })
      }

      return {
        ...p,
        group_id: `${group.key}#${index}`,
        outlet_ids: group.outletIds,
        current_usage: group.currentUsage,
        outlet_usage_limits: group.hasCustomOutletQuotas ? group.outletUsageLimits : null,
        outlet_usages: group.outletUsages,
        discount_value: p.discount_value === 0.01 ? 0 : p.discount_value,
        sync_to_order_online: isSynced
      }
    })
  }

  const riwayat = await muatRiwayatPromo(supabase)

  return (
    <PromoView
      initialMenuItems={initialMenuItems}
      initialOutlets={initialOutlets}
      initialPromos={initialPromos}
      riwayat={riwayat}
    />
  )
}

/**
 * Data tab Riwayat: log perubahan promo (berhalaman — PostgREST memotong di
 * 1.000 baris), waktu pemakaian tiap promo, dan nama outlet/menu/staf yang
 * dirujuk. Nama diambil TANPA saringan aktif/tersedia karena riwayat juga
 * memuat outlet yang sudah tutup dan menu yang sudah dimatikan.
 */
async function muatRiwayatPromo(supabase: any): Promise<RiwayatData> {
  const HALAMAN = 1000
  const rows: RiwayatRow[] = []
  try {
    for (let dari = 0; ; dari += HALAMAN) {
      const { data, error } = await supabase
        .from('outlet_promo_riwayat')
        .select('promo_row_id, outlet_id, scope, menu_item_id, aksi, is_active, is_assigned, konfigurasi, diubah_pada, diubah_oleh')
        .order('id', { ascending: true })
        .range(dari, dari + HALAMAN - 1)
      if (error) throw error
      rows.push(...(data || []))
      if (!data || data.length < HALAMAN) break
    }

    const { data: pakaiRows, error: pakaiError } = await supabase.rpc('riwayat_pemakaian_promo')
    if (pakaiError) throw pakaiError
    const pemakaian: PemakaianMap = {}
    for (const r of pakaiRows || []) pemakaian[r.promo_id] = r.waktu || []

    const unik = (list: (string | null | undefined)[]) => [...new Set(list.filter(Boolean) as string[])]
    const menuIds = unik(rows.flatMap(r => [r.menu_item_id, r.konfigurasi?.reward_menu_item_id]))
    const outletIds = unik(rows.map(r => r.outlet_id))
    const staffIds = unik(rows.map(r => r.diubah_oleh))

    const [menuRes, outletRes, staffRes] = await Promise.all([
      menuIds.length ? supabase.from('menu_items').select('id, name').in('id', menuIds) : Promise.resolve({ data: [] }),
      outletIds.length ? supabase.from('outlets').select('id, name').in('id', outletIds) : Promise.resolve({ data: [] }),
      staffIds.length ? supabase.from('outlet_staff').select('id, name').in('id', staffIds) : Promise.resolve({ data: [] }),
    ])
    const peta = (data: { id: string; name: string }[] | null) => Object.fromEntries((data || []).map(d => [d.id, d.name]))

    return {
      rows,
      pemakaian,
      menuNames: peta(menuRes.data),
      outletNames: peta(outletRes.data),
      staffNames: peta(staffRes.data),
      error: null,
    }
  } catch (err: any) {
    console.error('Gagal memuat riwayat promo:', err)
    return { rows: [], pemakaian: {}, menuNames: {}, outletNames: {}, staffNames: {}, error: err?.message || 'tidak diketahui' }
  }
}
