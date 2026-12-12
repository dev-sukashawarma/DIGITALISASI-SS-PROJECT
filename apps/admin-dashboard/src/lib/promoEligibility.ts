export type PromoMenuCandidate = {
  id: string
  name?: string | null
  price?: number | null
  is_package?: boolean | null
  category_name?: string | null
  categories?: { name?: string | null } | { name?: string | null }[] | null
}

/**
 * Ambil nama kategori dari bentuk kolom datar (`category_name`) maupun hasil
 * join PostgREST (`categories(name)`).
 */
export function extractCategoryName(item: PromoMenuCandidate): string {
  if (typeof item.category_name === 'string' && item.category_name.trim()) {
    return item.category_name.trim()
  }
  const rel = item.categories
  if (Array.isArray(rel)) {
    return String(rel[0]?.name || '').trim()
  }
  if (rel && typeof rel === 'object') {
    return String(rel.name || '').trim()
  }
  return ''
}

/**
 * Menu yang boleh memicu kelipatan B1G1: menu utama Shawarma satuan (Original
 * Shawarma Ayam/Sapi/Mix), kategori Suka Suka (termasuk Suka Sosis), dan Chick N
 * Chips (keputusan owner 12 Des 2026, promo 12.12). Menu ADD-ON, Topping, Suka
 * Drink, Combo/Bundling, dan menu Rp 0 otomatis tidak termasuk.
 *
 * Selaras dengan `public.is_main_shawarma_menu_item()` di Postgres dan
 * `BuyOneGetOneRules.isMainShawarmaMenu()` di aplikasi POS native.
 */
export function isMainShawarmaMenu(item: PromoMenuCandidate): boolean {
  if (item.is_package) return false
  if (Number(item.price ?? 0) <= 0) return false
  const category = extractCategoryName(item).toLowerCase()
  if (!category) return false
  return category.includes('shawarma') || category === 'suka suka' || category === 'chick n chips'
}

/** Daftar ID menu non-Shawarma utama sesuai urutan katalog. */
export function nonMainShawarmaMenuIds(menuItems: PromoMenuCandidate[]): string[] {
  const seen = new Set<string>()
  const ids: string[] = []
  for (const item of menuItems) {
    const id = String(item.id)
    if (seen.has(id)) continue
    seen.add(id)
    if (!isMainShawarmaMenu(item)) ids.push(id)
  }
  return ids
}

/**
 * Saring `excluded_menu_item_ids` ke katalog menu yang valid, dan untuk promo
 * Buy X Get Y global dengan mode kelipatan (`is_accumulative`), paksa seluruh
 * menu non-Shawarma utama tetap masuk daftar pengecualian agar tidak pernah bocor.
 */
export function enforceGlobalPromoExclusions(
  promo: {
    scope?: string | null
    discount_type?: string | null
    is_accumulative?: boolean | null
    excluded_menu_item_ids?: unknown
  },
  menuItems: PromoMenuCandidate[],
): string[] {
  if (promo.scope !== 'global') return []

  const knownIds: string[] = []
  const seen = new Set<string>()
  for (const item of menuItems) {
    const id = String(item.id)
    if (seen.has(id)) continue
    seen.add(id)
    knownIds.push(id)
  }

  const raw = Array.isArray(promo.excluded_menu_item_ids) ? promo.excluded_menu_item_ids : []
  const wanted = new Set(raw.map(id => String(id)))

  if (promo.discount_type === 'buy_one_get_one' && Boolean(promo.is_accumulative)) {
    for (const id of nonMainShawarmaMenuIds(menuItems)) {
      wanted.add(id)
    }
  }

  return knownIds.filter(id => wanted.has(id))
}
