import { cookies } from 'next/headers'
import { createSupabaseServerClient } from '@suka/auth'
import ResepTabView from './ResepTabView'
import { getMenuCategoryGroup, getSizeRank, filterDuplicateOrphanMenus } from './categoryHelper'
import { PILIH_MENU_LAYAR_HPP, PILIH_RESEP_LAYAR_HPP, susunItemHppLayar } from '@/lib/hpp/layarHpp'

export const dynamic = 'force-dynamic'

export default async function ResepPage() {
  const cookieStore = await cookies()
  const supabase = createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: () => {},
  })

  // Fetch all menu items with categories, channel prices, channel hpp, and package info
  const [menuRes, recipesRes, channelsRes] = await Promise.all([
    supabase
      .from('menu_items')
      .select(PILIH_MENU_LAYAR_HPP)
      .order('sort_order'),
    supabase
      .from('resep')
      .select(PILIH_RESEP_LAYAR_HPP)
      .eq('scope', 'global'),
    supabase
      .from('sales_channels')
      .select('id, name')
      .eq('is_active', true)
      .order('name'),
  ])

  const menuItems = filterDuplicateOrphanMenus(menuRes.data || [])
  const recipes = recipesRes.data || []
  const channels = channelsRes.data || []

  const recipeSet = new Set(recipes.map((r: any) => r.menu_item_ref))

  // Build HPP table items — dipindah ke lib/hpp/layarHpp.ts (dipakai juga alat Hermes hpp_menu).
  const hppItems = susunItemHppLayar(menuItems, recipes)

  // BOM list data (existing tab)
  const menuWithBOM = menuItems.map((menu: any) => {
    const isPackage = !!menu.is_package
    const categoryInfo = menu.categories || {}
    let hasBOM = false
    let bomActive = false
    let itemCount = 0

    if (isPackage) {
      const components: any[] = menu.package_items || []
      // Combo has BOM if all its components have BOMs
      hasBOM = components.length > 0 && components.every((comp: any) => recipeSet.has(comp.menu_item_id))
      bomActive = hasBOM
      
      let count = 0
      for (const comp of components) {
         const bom = recipes?.find((r: any) => r.menu_item_ref === comp.menu_item_id)
         count += bom?.resep_item?.length || 0
      }
      itemCount = count
    } else {
      const bom = recipes?.find((r: any) => r.menu_item_ref === menu.id)
      hasBOM = !!bom
      bomActive = bom?.is_active
      itemCount = bom?.resep_item?.length || 0
    }

    const group = getMenuCategoryGroup({
      name: menu.name,
      category: categoryInfo.name,
      isPackage,
      availableOnlineChannels: menu.available_online_channels,
      channelPrices: menu.channel_prices,
    })

    const bom = !isPackage ? recipes?.find((r: any) => r.menu_item_ref === menu.id) : null
    const updatedAt = bom?.updated_at || menu.updated_at || bom?.created_at || menu.created_at || null
    const updatedBy = bom?.updated_by || menu.updated_by || null

    return {
      ...menu,
      category: group.shortName,
      categoryFullName: group.name,
      categoryId: group.id,
      categoryOrder: group.order,
      categoryIcon: group.icon,
      categoryBadgeBg: group.badgeBg,
      categoryBorderAccent: group.borderAccent,
      hasBOM,
      bomActive,
      itemCount,
      isPackage,
      updatedAt,
      updatedBy,
    }
  }).sort((a: any, b: any) => {
    if (a.categoryOrder !== b.categoryOrder) return a.categoryOrder - b.categoryOrder
    const sizeRankA = getSizeRank(a.name)
    const sizeRankB = getSizeRank(b.name)
    if (sizeRankA !== sizeRankB) return sizeRankA - sizeRankB
    if ((a.sort_order || 0) !== (b.sort_order || 0)) return (a.sort_order || 0) - (b.sort_order || 0)
    return a.name.localeCompare(b.name)
  })

  return (
    <ResepTabView
      menuWithBOM={menuWithBOM}
      hppItems={hppItems}
      channels={channels}
    />
  )
}
