import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getVerifiedUserId } from '@suka/auth'
import { calculateItemPrice, calculateGlobalDiscount, calculateItemDiscount, isPromoEligible, isMenuExcludedFromPromo, isScheduledPromo, promoBerlakuDiKanal, BasePromo } from '@/lib/promo-calculator'

// Endpoint dipanggil dari halaman /kasir/order-manual (tab "Kasir Langsung")
// saat kasir mencatat pesanan pelanggan yang datang LANGSUNG ke kasir.
//
// Berbeda dari /api/orders/manual (channel eksternal):
// - tidak butuh `channel` (source 'pos', bukan channel online)
// - untuk pembayaran tunai, menghitung & menyimpan kembalian (jejak kas)
// - order langsung status 'preparing' (Sedang Diproses), sales_source 'pos'

interface WalkInItem {
  menu_item_id: string
  quantity: number
  note?: string
  parent_id?: string
  cartItemId?: string
  package_choices?: Record<string, string>
  unit_price?: number
}

interface WalkInPayload {
  payment_method: 'cash' | 'qris' | 'card'
  customer_name?: string
  amount_received?: number // wajib untuk cash
  is_endorse?: boolean
  pos_endorsement_id?: string
  items: WalkInItem[]
  client_order_id?: string
}

export async function POST(request: Request) {
  let body: WalkInPayload
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body tidak valid' }, { status: 400 })
  }

  // ── Validasi dasar ──────────────────────────────────────────────────────
  if (body.payment_method !== 'cash' && body.payment_method !== 'qris' && body.payment_method !== 'card') {
    return NextResponse.json({ error: 'Metode pembayaran tidak valid' }, { status: 400 })
  }
  if (!Array.isArray(body.items) || body.items.length === 0) {
    return NextResponse.json({ error: 'Pesanan kosong, pilih minimal 1 menu' }, { status: 400 })
  }

  // ── Autentikasi kasir & ambil outlet ────────────────────────────────────
  const supabaseService = createServiceClient()
  const supabaseAuth = await createClient()

  const userId = await getVerifiedUserId(supabaseAuth)
  if (!userId) {
    return NextResponse.json({ error: 'Sesi tidak valid' }, { status: 401 })
  }

  const { data: profile } = await supabaseService
    .from('outlet_staff')
    .select('outlet_id, role, name')
    .eq('id', userId)
    .single()

  if (!profile) {
    return NextResponse.json({ error: 'Profil tidak ditemukan' }, { status: 403 })
  }

  let outlet_id = profile.outlet_id

  // Cek apakah kasir sedang ditugaskan BKO darurat hari ini atau absen di cabang lain
  const todayWib = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date())
  const { data: bko } = await supabaseService
    .from('emergency_crew_assignments')
    .select('target_outlet_id')
    .eq('staff_id', userId)
    .eq('assignment_date', todayWib)
    .eq('status', 'active')
    .maybeSingle()

  if (bko?.target_outlet_id) {
    outlet_id = bko.target_outlet_id
  } else {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const { data: att } = await supabaseService
      .from('attendance')
      .select('outlet_id')
      .eq('outlet_staff_id', userId)
      .gte('created_at', today.toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (att?.outlet_id) {
      outlet_id = att.outlet_id
    }
  }

  if ((profile.role === 'admin' || profile.role === 'developer') && !outlet_id) {
    const { data: defaultOutlet } = await supabaseService.from('outlets').select('id').limit(1).single()
    if (defaultOutlet) outlet_id = defaultOutlet.id
  }
  if (!outlet_id) {
    return NextResponse.json({ error: 'Akun Anda tidak terhubung ke cabang manapun' }, { status: 403 })
  }

  // ── Ambil harga otoritatif dari DB (abaikan harga dari client) ──────────
  const menuItemIds = body.items.map((i) => i.menu_item_id)
  const { data: menuItems, error: menuError } = await supabaseService
    .from('menu_items')
    .select('id, name, price, is_available')
    .in('id', menuItemIds)

  if (menuError) {
    return NextResponse.json({ error: 'Gagal memuat data menu' }, { status: 500 })
  }

  // ── Ambil promo aktif outlet ────────────────────────────────────────────
  const { data: semuaPromo } = await supabaseService
    .from('outlet_promos')
    .select('*')
    .eq('outlet_id', outlet_id)
    .eq('is_active', true)

  // Walk-in = kasir offline: promo khusus Food Apps (apply_to_offline = false)
  // tidak boleh memotong harga maupun kuota di sini.
  const activePromos = (semuaPromo || []).filter((p) => promoBerlakuDiKanal(p))

  const globalPromo = activePromos?.find((p) => p.scope === 'global')
  const itemPromos = activePromos?.filter((p) => p.scope === 'item') || []

  // Buy X Get Y hanya untuk kasir POS. Tetap dihitung di server agar kasir
  // tidak bisa memalsukan hadiah atau nilai X/Y dari browser.
  const requestedQtyByMenu = new Map<string, number>()
  for (const item of body.items) {
    requestedQtyByMenu.set(item.menu_item_id, (requestedQtyByMenu.get(item.menu_item_id) || 0) + Number(item.quantity || 0))
  }
  const buyGetPromos = body.is_endorse ? [] : itemPromos.filter((promo) =>
    promo.discount_type === 'buy_one_get_one' &&
    promo.menu_item_id &&
    isPromoEligible(promo as BasePromo) &&
    (requestedQtyByMenu.get(promo.menu_item_id) || 0) >= Math.max(1, Number(promo.buy_quantity) || 1)
  )
  const hasBuyGetPromo = buyGetPromos.length > 0

  // Menu hadiah = pilihan admin (outlet_promos.reward_menu_item_id), tanpa
  // fallback ke menu lain. Promo lama tanpa pilihan tetap Original Ayam Reguler.
  // Aturan ini sama dengan public.bxgy_reward_menu_id di DB (trigger menolak
  // baris hadiah lain) dan BuyOneGetOneRules di POS native.
  let buyGetRewardMenu: { id: string; name: string; price: number } | null = null
  if (buyGetPromos.length > 0) {
    const configuredRewardId: string | null = buyGetPromos[0].reward_menu_item_id || null
    let rewardQuery = supabaseService
      .from('menu_items')
      .select('id, name, price, outlet_id')
      .eq('is_available', true)
    rewardQuery = configuredRewardId
      ? rewardQuery.eq('id', configuredRewardId)
      : rewardQuery.ilike('name', 'Original Ayam Reguler')
    const { data: rewardMenus, error: rewardMenuError } = await rewardQuery

    if (rewardMenuError) {
      return NextResponse.json({ error: 'Gagal memuat menu hadiah promo' }, { status: 500 })
    }

    buyGetRewardMenu = (rewardMenus || [])
      .filter((menu) => menu.outlet_id == null || menu.outlet_id === outlet_id)
      .sort((a, b) => (a.outlet_id === outlet_id ? 0 : 1) - (b.outlet_id === outlet_id ? 0 : 1) || String(a.id).localeCompare(String(b.id)))[0] || null

    if (!buyGetRewardMenu) {
      return NextResponse.json({ error: 'Menu gratis promo Buy X Get Y sedang tidak tersedia di outlet ini' }, { status: 400 })
    }
  }

  const validatedItems: {
    menu_item_id: string
    menu_item_name: string
    quantity: number
    unit_price: number
    subtotal: number
    package_choices?: Record<string, string>
    is_promo_reward?: boolean
    promo_id?: string
    promo_name?: string
    promo_buy_quantity?: number
    promo_get_quantity?: number
  }[] = []

  // Hitung base subtotal (harga asli) untuk pengecekan min_purchase promo item
  let baseSubtotal = 0
  for (const reqItem of body.items) {
    const menuItem = menuItems?.find((m) => m.id === reqItem.menu_item_id)
    if (menuItem) {
      baseSubtotal += menuItem.price * Number(reqItem.quantity)
    }
  }

  let total = 0
  // Diskon per-item dicatat supaya "Omzet Kotor" di laporan bisa direkonstruksi.
  // Order endorse dikecualikan (gratis-an bukan potongan penjualan).
  let itemDiscountTotal = 0

  for (const reqItem of body.items) {
    const menuItem = menuItems?.find((m) => m.id === reqItem.menu_item_id)
    if (!menuItem) {
      return NextResponse.json({ error: `Menu tidak ditemukan (ID: ${reqItem.menu_item_id})` }, { status: 400 })
    }
    if (!menuItem.is_available) {
      return NextResponse.json({ error: `"${menuItem.name}" sedang tidak tersedia` }, { status: 400 })
    }

    const quantity = Number(reqItem.quantity)
    if (!Number.isInteger(quantity) || quantity < 1) {
      return NextResponse.json({ error: `Jumlah untuk "${menuItem.name}" minimal 1` }, { status: 400 })
    }

    let unitPrice = hasBuyGetPromo
      ? menuItem.price
      : calculateItemPrice(menuItem.price, menuItem.id, activePromos as BasePromo[], baseSubtotal)
    if (body.is_endorse || reqItem.unit_price === 0) {
      unitPrice = 0
    }

    const subtotal = unitPrice * quantity
    total += subtotal
    // Walk-in selalu channel POS (tanpa harga per-channel), acuannya harga menu.
    itemDiscountTotal += calculateItemDiscount(menuItem.price, unitPrice, quantity, {
      isGiveaway: body.is_endorse,
    })

    // Konvensi |NOTE|, |ID|, dan |PARENT| supaya hierarchy diparsing UI kasir & dapur
    const note = (reqItem.note ?? '').trim()
    let finalName = menuItem.name
    if (reqItem.cartItemId) {
      finalName += `|ID|${reqItem.cartItemId}`
    }
    if (reqItem.parent_id) {
      finalName += `|PARENT|${reqItem.parent_id}`
    }
    if (note) {
      finalName += `|NOTE|${note}`
    }

    validatedItems.push({
      menu_item_id: menuItem.id,
      menu_item_name: finalName,
      quantity,
      unit_price: unitPrice,
      subtotal,
      package_choices: reqItem.package_choices
    })
  }

  // Satu hadiah saja per transaksi, sesuai aturan bisnis. Reward menjadi
  // order item terpisah Rp0 supaya stok/BOM, histori, dan laporan menghitung
  // kuantitas gratis dengan cara yang sama seperti item berbayar.
  const buyGetPromo = buyGetPromos[0]
  if (buyGetPromo) {
    if (buyGetRewardMenu) {
      const buyQuantity = Math.max(1, Number(buyGetPromo.buy_quantity) || 1)
      const getQuantity = Math.max(1, Number(buyGetPromo.get_quantity) || 1)
      validatedItems.push({
        menu_item_id: buyGetRewardMenu.id,
        menu_item_name: buyGetRewardMenu.name,
        quantity: getQuantity,
        unit_price: 0,
        subtotal: 0,
        is_promo_reward: true,
        promo_id: buyGetPromo.id,
        promo_name: buyGetPromo.promo_name || `Buy ${buyQuantity} Get ${getQuantity}`,
        promo_buy_quantity: buyQuantity,
        promo_get_quantity: getQuantity,
      })
    }
  }

  // ── Hitung Global Promo ─────────────────────────────────────────────────
  const globalDiscount = hasBuyGetPromo ? 0 : calculateGlobalDiscount(total, activePromos as BasePromo[])

  const finalTotal = total - globalDiscount
  
  // Track applied promos to increment usage limits
  const appliedPromoIds = new Set<string>()
  const scheduledPromoNames = new Set<string>()
  
  for (const item of validatedItems) {
    if (item.is_promo_reward) continue
    const menuItem = menuItems?.find(m => m.id === item.menu_item_id)
    if (menuItem && item.unit_price < menuItem.price) {
      // Find if it was global or item promo. In calculateItemPrice, global promo has priority.
      let globalApplied = false
      if (globalPromo && globalPromo.discount_type !== 'buy_one_get_one' && isPromoEligible(globalPromo as BasePromo) && !isMenuExcludedFromPromo(globalPromo as BasePromo, item.menu_item_id)) {
        if (!globalPromo.min_purchase || (baseSubtotal >= globalPromo.min_purchase)) {
          globalApplied = true
          appliedPromoIds.add(globalPromo.id)
          if (isScheduledPromo(globalPromo) && globalPromo.promo_name) scheduledPromoNames.add(globalPromo.promo_name)
        }
      }

      if (!globalApplied) {
        const itemPromo = itemPromos.find(p => p.menu_item_id === item.menu_item_id && isPromoEligible(p as BasePromo))
        if (itemPromo) {
          appliedPromoIds.add(itemPromo.id)
          if (isScheduledPromo(itemPromo) && itemPromo.promo_name) scheduledPromoNames.add(itemPromo.promo_name)
        }
      }
    }
  }

  if (buyGetPromo) {
    appliedPromoIds.add(buyGetPromo.id)
    if (buyGetPromo.promo_name) scheduledPromoNames.add(buyGetPromo.promo_name)
  }

  // ── Validasi pembayaran tunai & hitung kembalian ────────────────────────
  let amountReceived: number | null = null
  let changeAmount: number | null = null
  if (body.payment_method === 'cash') {
    amountReceived = Number(body.amount_received)
    if (!Number.isFinite(amountReceived) || amountReceived < finalTotal) {
      return NextResponse.json({ error: 'Uang diterima kurang dari total' }, { status: 400 })
    }
    changeAmount = amountReceived - finalTotal
  }

  // ── Buat order langsung status 'preparing' (Diproses) ───────────────────
  const customerName = (body.customer_name ?? '').trim()
  const recordedDiscount = globalDiscount + itemDiscountTotal

  const baseOrder = {
    outlet_id,
    client_order_id: body.client_order_id ?? null,
    customer_name: customerName || null,
    cashier_name: profile.name || null,
    payment_method: body.payment_method,
    total_amount: finalTotal,
    // Diskon tercatat = global (kini selalu 0) + promo per-item. Hanya untuk
    // laporan; total tagihan tidak berubah (harga sudah didiskon di unit_price).
    discount_amount: recordedDiscount > 0 ? recordedDiscount : null,
    status: 'preparing',
    kitchen_receipt_printed: true,
    source: 'pos',
    channel: null,
    sales_source: 'pos',
    is_endorse: body.is_endorse,
    scheduled_promo_names: Array.from(scheduledPromoNames),
  }

  // Payload insert lengkap
  const fullPayload = { ...baseOrder, amount_received: amountReceived, change_amount: changeAmount }

  // Buat order dan items secara atomic
  const { data: order, error: orderError } = await supabaseService.rpc('atomic_insert_order', {
    p_order: fullPayload,
    p_items: validatedItems
  })

  if (orderError || !order) {
    console.error('Gagal membuat order walk-in:', orderError)
    return NextResponse.json({ error: `Gagal membuat pesanan: ${orderError?.message || JSON.stringify(orderError)}` }, { status: 500 })
  }

  // Increment usage for applied promos. RPC returns FALSE (bukan error) kalau
  // limit sudah terlampaui — order sudah terlanjur commit dengan diskon ini,
  // jadi tak bisa dibatalkan di titik ini; minimal matikan promonya supaya
  // tak terus dipakai melebihi limit, dan log keras untuk rekonsiliasi manual.
  if (appliedPromoIds.size > 0) {
    for (const promoId of Array.from(appliedPromoIds)) {
      const { data: incremented, error: incError } = await supabaseService.rpc('increment_promo_usage', { p_promo_id: promoId })
      if (incError) {
        console.error(`Gagal increment promo usage untuk ${promoId}:`, incError)
      } else if (incremented === false) {
        console.error(`[PROMO LIMIT EXCEEDED] Order ${order.id} pakai promo ${promoId} melebihi usage_limit — usage TIDAK bertambah, diskon SUDAH diterapkan di order ini. Perlu rekonsiliasi manual.`)
        await supabaseService.from('outlet_promos').update({ is_active: false }).eq('id', promoId)
      }
    }
  }

  // ── Update status klaim endorsement jika pesanan berasal dari klaim visit KOL ──
  if (body.pos_endorsement_id) {
    try {
      await supabaseService
        .from('pos_endorsements')
        .update({
          status: 'CLAIMED',
          claimed_at: new Date().toISOString(),
          order_id: order.id,
          pos_order_number: order.order_number,
        })
        .eq('id', body.pos_endorsement_id)
    } catch (endorseErr) {
      console.error('Gagal memperbarui status pos_endorsements:', endorseErr)
    }
  }

  return NextResponse.json({
    success: true,
    order_id: order.id,
    order_number: order.order_number,
    total_amount: finalTotal,
    discount_amount: globalDiscount,
    amount_received: amountReceived,
    change_amount: changeAmount,
  })
}
