/**
 * Data layar HPP (Resep › HPP, `HppDashboardView`).
 *
 * Dipindah apa adanya dari `app/dashboard/resep/page.tsx` (HPP resep/BOM & item
 * tabel) dan `HppDashboardView.tsx` (baris per kanal), supaya layar dan alat
 * Hermes `hpp_menu` memakai satu sumber aturan. Jangan menambah rumus di sini
 * tanpa mengubah layarnya juga.
 */
import { getMenuCategoryGroup } from '@/app/dashboard/resep/categoryHelper'

export const PILIH_MENU_LAYAR_HPP =
  'id, name, price, hpp_override, channel_prices, channel_hpp, is_available, is_available_online, available_online_channels, is_package, sort_order, updated_at, updated_by, created_at, categories(name, sort_order), package_items:menu_packages!package_id(id, menu_item_id, quantity)'

export const PILIH_RESEP_LAYAR_HPP =
  'menu_item_ref, is_active, buffer_amount, updated_at, updated_by, created_at, resep_item(id, bahan_baku_id, qty_per_porsi, bahan_baku:bahan_baku_id(id, bahan_baku_sku(harga_beli, qty_isi, is_default, is_active), bahan_baku_harga(harga_beli_display, kemasan_qty)))'

/** HPP satu porsi dari resep (BOM) memakai harga SKU default / harga master. */
export function hitungHppResep(recipe: any): number {
  const items = recipe?.resep_item || []
  let total = 0
  for (const item of items) {
    const bb = item.bahan_baku as any
    if (!bb) continue
    // Find best price from SKU
    const skus: any[] = Array.isArray(bb.bahan_baku_sku) ? bb.bahan_baku_sku.filter((s: any) => s.is_active) : []
    let harga = 0
    let qty = 0
    if (skus.length > 0) {
      const def = skus.find((s: any) => s.is_default) || skus[0]
      harga = Number(def.harga_beli) || 0
      qty = Number(def.qty_isi) || 0
    } else {
      const h = Array.isArray(bb.bahan_baku_harga) ? bb.bahan_baku_harga[0] : bb.bahan_baku_harga
      harga = Number(h?.harga_beli_display) || 0
      qty = Number(h?.kemasan_qty) || 0
    }
    if (harga > 0 && qty > 0) {
      total += (harga / qty) * Number(item.qty_per_porsi || 0)
    }
  }
  const safeBuffer = Math.max(0, Number(recipe.buffer_amount) || 0)
  return Math.round(total + safeBuffer)
}

export interface ItemHppLayar {
  id: string
  name: string
  category: string
  categoryFullName?: string
  categoryId?: string
  categoryOrder: number
  categoryIcon?: string
  categoryBadgeBg?: string
  categoryBorderAccent?: string
  sortOrder: number
  price: number
  hppOverride: number | null
  channelPrices: Record<string, number>
  channelHpp: Record<string, number>
  isAvailable: boolean
  isAvailableOnline: boolean
  availableOnlineChannels: string[] | null
  isPackage: boolean
  hpp: number | null
  isPartial: boolean
  updatedAt: string | null
  updatedBy: string | null
}

/** Baris tabel HPP per menu (sama dengan `hppItems` halaman Resep). */
export function susunItemHppLayar(menuItems: any[], recipes: any[]): ItemHppLayar[] {
  const recipeObjMap = new Map<string, any>()
  for (const r of recipes) recipeObjMap.set(r.menu_item_ref, r)

  const recipeHppMap: Record<string, number> = {}
  for (const r of recipes) recipeHppMap[r.menu_item_ref] = hitungHppResep(r)
  const recipeSet = new Set(recipes.map((r: any) => r.menu_item_ref))

  return menuItems.map((menu: any) => {
    const categoryInfo = menu.categories || {}
    const isPackage = !!menu.is_package
    let hpp: number | null = null
    let isPartial = false

    if (isPackage) {
      // Combo: sum HPP of each component × qty
      const components: any[] = menu.package_items || []
      let total = 0
      let allResolved = true
      for (const comp of components) {
        // Resolve component HPP (prioritize its hpp_override, then recipe HPP)
        const compMenu = menuItems.find((m: any) => m.id === comp.menu_item_id)
        const compHpp = compMenu?.hpp_override !== null && compMenu?.hpp_override !== undefined
          ? Number(compMenu.hpp_override)
          : recipeHppMap[comp.menu_item_id]

        if (compHpp !== undefined && compHpp !== null) {
          total += compHpp * Number(comp.quantity || 1)
        } else {
          allResolved = false
        }
      }
      if (components.length === 0) {
        hpp = null
      } else if (!allResolved) {
        hpp = total > 0 ? Math.round(total) : null
        isPartial = true
      } else {
        hpp = Math.round(total)
      }
    } else {
      // Single item HPP from recipe
      hpp = recipeSet.has(menu.id) ? (recipeHppMap[menu.id] ?? null) : null
    }

    const group = getMenuCategoryGroup({
      name: menu.name,
      category: categoryInfo.name,
      isPackage,
      availableOnlineChannels: menu.available_online_channels,
      channelPrices: menu.channel_prices,
    })

    const rObj = recipeObjMap.get(menu.id)
    const updatedAt = rObj?.updated_at || menu.updated_at || rObj?.created_at || menu.created_at || null
    const updatedBy = rObj?.updated_by || menu.updated_by || null

    return {
      id: menu.id,
      name: menu.name,
      category: group.shortName,
      categoryFullName: group.name,
      categoryId: group.id,
      categoryOrder: group.order,
      categoryIcon: group.icon,
      categoryBadgeBg: group.badgeBg,
      categoryBorderAccent: group.borderAccent,
      sortOrder: menu.sort_order || 0,
      price: Number(menu.price) || 0,
      hppOverride: menu.hpp_override !== null && menu.hpp_override !== undefined ? Number(menu.hpp_override) : null,
      channelPrices: (menu.channel_prices as Record<string, number>) || {},
      channelHpp: (menu.channel_hpp as Record<string, number>) || {},
      isAvailable: menu.is_available !== false,
      isAvailableOnline: !!menu.is_available_online,
      availableOnlineChannels: (menu.available_online_channels as string[] | null) ?? null,
      isPackage,
      hpp,
      isPartial,
      updatedAt,
      updatedBy,
    }
  })
}

export interface BarisKanalHpp {
  channelKey: string
  label: string
  price: number
  hppPusat: number | null
  bomHpp: number | null
  hppOverride: number | null
  isSsOnline: boolean
  labelColor: string
}

type RowKanal = Pick<
  ItemHppLayar,
  'name' | 'price' | 'hpp' | 'hppOverride' | 'channelPrices' | 'channelHpp' | 'isAvailable' | 'isAvailableOnline' | 'availableOnlineChannels'
>

/** Baris per kanal (OFFLINE, FOODAPPS, TIKTOK GO, SS ONLINE arsip) satu menu di tabel HPP. */
export function barisKanalHpp(row: RowKanal, showArchivedSsOnline: boolean): BarisKanalHpp[] {
  const isRegulerItem = row.name.toLowerCase().includes('reguler')

  const hasSsOnlineHpp = row.channelHpp && typeof row.channelHpp === 'object' && (
    (row.channelHpp.ss_online !== undefined && row.channelHpp.ss_online !== null && Number(row.channelHpp.ss_online) > 0) ||
    (row.channelHpp.tiktok_shop !== undefined && row.channelHpp.tiktok_shop !== null && Number(row.channelHpp.tiktok_shop) > 0) ||
    (row.channelHpp.shopee_shop !== undefined && row.channelHpp.shopee_shop !== null && Number(row.channelHpp.shopee_shop) > 0)
  )

  const isSsOnlineChannel = row.availableOnlineChannels && Array.isArray(row.availableOnlineChannels) &&
    row.availableOnlineChannels.some(c => ['ss_online', 'ss-online', 'tiktok_shop', 'shopee_shop'].includes(c.toLowerCase()))

  const isSsOnlineAvailable = hasSsOnlineHpp || isSsOnlineChannel || isRegulerItem

  const isOfflineAvailable = !isRegulerItem && row.isAvailable !== false && (
    row.isAvailableOnline === false ||
    row.availableOnlineChannels === null ||
    row.availableOnlineChannels === undefined ||
    !Array.isArray(row.availableOnlineChannels) ||
    row.availableOnlineChannels.includes('pos_kasir')
  )

  const foodAppSlugs = ['gofood', 'grabfood', 'shopeefood']
  const isFoodAppsAvailable = !isRegulerItem && row.isAvailableOnline !== false && (
    row.availableOnlineChannels === null ||
    row.availableOnlineChannels === undefined ||
    !Array.isArray(row.availableOnlineChannels) ||
    row.availableOnlineChannels.some(c => foodAppSlugs.includes(c.toLowerCase().replace(/\s+/g, '')))
  )

  const isTikTokGoAvailable = !isRegulerItem && row.isAvailableOnline !== false && (
    row.availableOnlineChannels && Array.isArray(row.availableOnlineChannels) &&
    row.availableOnlineChannels.some(c => ['tiktokgo', 'tiktok_go', 'tiktok'].includes(c.toLowerCase().replace(/\s+/g, '')))
  )

  const offlineHpp = row.hppOverride !== null ? row.hppOverride : row.hpp

  const channelRows: BarisKanalHpp[] = []

  if (isOfflineAvailable) {
    channelRows.push({
      channelKey: 'offline',
      label: 'OFFLINE',
      price: row.price,
      hppPusat: offlineHpp,
      bomHpp: row.hpp,
      hppOverride: row.hppOverride,
      isSsOnline: false,
      labelColor: 'text-gray-500'
    })
  }

  if (isFoodAppsAvailable) {
    let foodAppPrice: number | undefined = undefined
    for (const slug of foodAppSlugs) {
      if (row.channelPrices[slug] && Number(row.channelPrices[slug]) > 0) {
        foodAppPrice = Number(row.channelPrices[slug])
        break
      }
    }
    channelRows.push({
      channelKey: 'foodapps',
      label: 'FOODAPPS',
      price: foodAppPrice ?? (row.channelPrices.all_food_apps || row.channelPrices.foodapps || row.price),
      hppPusat: offlineHpp,
      bomHpp: row.hpp,
      hppOverride: row.hppOverride,
      isSsOnline: false,
      labelColor: 'text-green-600'
    })
  }

  if (isTikTokGoAvailable) {
    const ttPrice = row.channelPrices.tiktokgo || row.channelPrices.tiktok_go
    const ttHpp = row.channelHpp?.tiktok_go || offlineHpp
    channelRows.push({
      channelKey: 'tiktok_go',
      label: 'TIKTOK GO',
      price: (ttPrice !== undefined && ttPrice !== null && Number(ttPrice) > 0) ? Number(ttPrice) : row.price,
      hppPusat: ttHpp,
      bomHpp: row.hpp,
      hppOverride: row.channelHpp?.tiktok_go || row.hppOverride,
      isSsOnline: false,
      labelColor: 'text-purple-600'
    })
  }

  if (showArchivedSsOnline && isSsOnlineAvailable) {
    const ssPrice = row.channelPrices.ss_online || row.channelPrices.tiktok_shop || row.channelPrices.shopee_shop || row.price
    const ssHpp = row.channelHpp?.ss_online ?? row.channelHpp?.tiktok_shop ?? row.channelHpp?.shopee_shop ?? (isRegulerItem ? null : offlineHpp)
    channelRows.push({
      channelKey: 'ss_online',
      label: 'SS ONLINE (ARSIP)',
      price: (ssPrice !== undefined && ssPrice !== null && Number(ssPrice) > 0) ? Number(ssPrice) : row.price,
      hppPusat: ssHpp,
      bomHpp: row.hpp,
      hppOverride: row.channelHpp?.ss_online ?? null,
      isSsOnline: true,
      labelColor: 'text-rose-600'
    })
  }

  if (channelRows.length === 0) {
    channelRows.push({
      channelKey: 'offline',
      label: 'OFFLINE',
      price: row.price,
      hppPusat: offlineHpp,
      bomHpp: row.hpp,
      hppOverride: row.hppOverride,
      isSsOnline: false,
      labelColor: 'text-gray-500'
    })
  }

  return channelRows
}
