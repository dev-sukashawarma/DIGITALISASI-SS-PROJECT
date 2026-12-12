import { NextResponse } from 'next/server'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import { getVerifiedUserId } from '@suka/auth'
import { validateCheckoutPayload } from '@/lib/validations'
import type { CheckoutPayload } from '@/types'
import { calculateItemPrice, calculateGlobalDiscount, calculateItemDiscount, isPromoEligible, isMenuExcludedFromPromo, isScheduledPromo, promoBerlakuDiKanal, BasePromo } from '@/lib/promo-calculator'

const PUSAT_OUTLET_ID = '550e8400-e29b-41d4-a716-446655440001'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body tidak valid' }, { status: 400 })
  }

  // Validasi struktur request
  const errors = validateCheckoutPayload(body)
  if (errors.length > 0) {
    return NextResponse.json(
      { error: errors[0].message, details: errors },
      { status: 400 }
    )
  }

  const payload = body as CheckoutPayload

  // Ambil auth token dari request (via server client biasa)
  // Untuk identifikasi Outlet yang valid
  const supabaseService = createServiceClient()
  
  const supabaseAuth = await createClient()

  const userId = await getVerifiedUserId(supabaseAuth)
  if (!userId) {
    return NextResponse.json(
      { error: 'Sesi perangkat Kiosk/Kasir tidak ditemukan. Silakan scan QR login terlebih dahulu.' },
      { status: 401 }
    )
  }

  let outlet_id = PUSAT_OUTLET_ID // Default to Pusat for Admin testing Kiosk Mode

  const { data: profile } = await supabaseService
    .from('outlet_staff')
    .select('outlet_id, role, status')
    .eq('id', userId)
    .single()

  if (!profile || profile.status !== 'active') {
    return NextResponse.json({ error: 'Sesi tidak valid atau akun sudah nonaktif' }, { status: 403 })
  }
  
  // If Admin is testing Kiosk, use the Pusat ID. Else use their outlet_id.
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
    } else if ((profile.role === 'admin' || profile.role === 'developer') && !profile.outlet_id) {
      outlet_id = PUSAT_OUTLET_ID
    } else if (profile.outlet_id) {
      outlet_id = profile.outlet_id
    } else {
      return NextResponse.json({ error: 'Akun Anda tidak memiliki Cabang (Outlet) yang terhubung.' }, { status: 403 })
    }
  }

  // Ambil data menu dari database (harga otoritatif dari server)
  const menuItemIds = payload.items.map((i) => i.menu_item_id)
  const { data: menuItems, error: menuError } = await supabaseService
    .from('menu_items')
    .select('id, name, price, is_available, outlet_id')
    .in('id', menuItemIds)

  if (menuError) {
    return NextResponse.json({ error: 'Gagal memuat data menu' }, { status: 500 })
  }

  // Fetch active promos for this outlet
  const { data: semuaPromo, error: promosError } = await supabaseService
    .from('outlet_promos')
    .select('*')
    .eq('outlet_id', outlet_id)
    .eq('is_active', true)

  // Kiosk/kasir = offline: promo khusus Food Apps tidak berlaku di sini.
  const activePromos = (semuaPromo || []).filter(p => promoBerlakuDiKanal(p))

  const globalPromo = activePromos?.find(p => p.scope === 'global')
  const itemPromos = activePromos?.filter(p => p.scope === 'item') || []

  // Validasi setiap item: harus ada, harus tersedia
  const validatedItems: {
    menu_item_id: string
    menu_item_name: string
    quantity: number
    unit_price: number
    subtotal: number
    package_choices?: Record<string, string>
  }[] = []

  // Hitung base subtotal (harga asli) untuk pengecekan min_purchase promo item
  let baseSubtotal = 0
  for (const reqItem of payload.items) {
    const menuItem = menuItems?.find((m) => m.id === reqItem.menu_item_id)
    if (menuItem) {
      baseSubtotal += menuItem.price * Number(reqItem.quantity)
    }
  }

  const appliedPromoIds = new Set<string>()
  const scheduledPromoNames = new Set<string>()

  let subtotalAmount = 0
  // Diskon per-item dicatat supaya "Omzet Kotor" di laporan bisa direkonstruksi
  // (sebelumnya promo dibakar ke unit_price dan hilang dari DB).
  let itemDiscountTotal = 0

  for (const reqItem of payload.items) {
    const menuItem = menuItems?.find((m) => m.id === reqItem.menu_item_id)

    if (!menuItem) {
      return NextResponse.json(
        { error: `Menu tidak ditemukan (ID: ${reqItem.menu_item_id})` },
        { status: 400 }
      )
    }

    // Keep the server-side checkout boundary outlet-scoped. The client filters
    // its catalog too, but a stale or tampered request must not order a menu
    // item belonging to another outlet.
    if (
      menuItem.outlet_id !== null &&
      menuItem.outlet_id !== outlet_id &&
      menuItem.outlet_id !== PUSAT_OUTLET_ID
    ) {
      return NextResponse.json(
        { error: `Menu "${menuItem.name}" tidak tersedia di outlet ini` },
        { status: 400 }
      )
    }

    if (!menuItem.is_available) {
      return NextResponse.json(
        { error: `"${menuItem.name}" sedang tidak tersedia` },
        { status: 400 }
      )
    }

    const quantity = Number(reqItem.quantity)
    if (!Number.isInteger(quantity) || quantity < 1) {
      return NextResponse.json(
        { error: `Jumlah untuk "${menuItem.name}" minimal 1` },
        { status: 400 }
      )
    }

    // Gunakan harga dari DATABASE dan hitung promo per item jika ada
    const unitPrice = calculateItemPrice(menuItem.price, menuItem.id, activePromos as BasePromo[], baseSubtotal)
    
    // Track applied promos
    if (unitPrice < menuItem.price) {
      let globalApplied = false
      if (globalPromo && globalPromo.discount_type !== 'buy_one_get_one' && isPromoEligible(globalPromo as BasePromo) && !isMenuExcludedFromPromo(globalPromo as BasePromo, menuItem.id)) {
        if (!globalPromo.min_purchase || (baseSubtotal >= globalPromo.min_purchase)) {
          globalApplied = true
          appliedPromoIds.add(globalPromo.id)
          if (isScheduledPromo(globalPromo) && globalPromo.promo_name) scheduledPromoNames.add(globalPromo.promo_name)
        }
      }

      if (!globalApplied) {
        const itemPromo = itemPromos.find(p => p.menu_item_id === menuItem.id && isPromoEligible(p as BasePromo))
        if (itemPromo) {
          appliedPromoIds.add(itemPromo.id)
          if (isScheduledPromo(itemPromo) && itemPromo.promo_name) scheduledPromoNames.add(itemPromo.promo_name)
        }
      }
    }

    const subtotal = unitPrice * quantity

    subtotalAmount += subtotal
    // Kiosk tak punya harga per-channel, jadi acuannya harga menu apa adanya.
    itemDiscountTotal += calculateItemDiscount(menuItem.price, unitPrice, quantity)

    // Embed relationship data using separators
    let finalName = menuItem.name
    if (reqItem.cartItemId) {
      finalName += `|ID|${reqItem.cartItemId}`
    }
    if (reqItem.parentId) {
      finalName += `|PARENT|${reqItem.parentId}`
    }
    if (reqItem.note && reqItem.note.trim() !== '') {
      finalName += `|NOTE|${reqItem.note.trim()}`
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

  const finalTotal = subtotalAmount

  // Buat order dan order items secara atomic
  const { data: order, error: orderError } = await supabaseService.rpc('atomic_insert_order', {
    p_order: {
      outlet_id: outlet_id,
      customer_name: payload.customer_name || null,
      notes: null,
      // The kiosk checkout is a customer-facing self-order flow. Keep the
      // source explicit so reports and native cashier screens do not classify
      // these orders as ordinary POS orders via the database default.
      source: 'kiosk',
      payment_method: payload.payment_method,
      total_amount: finalTotal,
      // Diskon promo per-item — dicatat untuk laporan, TIDAK mengubah total tagihan
      // (harga sudah didiskon di unit_price/subtotal di atas).
      discount_amount: itemDiscountTotal > 0 ? itemDiscountTotal : null,
      scheduled_promo_names: Array.from(scheduledPromoNames),
      status: 'pending',
    },
    p_items: validatedItems
  })

  if (orderError || !order) {
    console.error('Order creation error:', orderError)
    return NextResponse.json({ error: 'Gagal membuat pesanan' }, { status: 500 })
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

  return NextResponse.json({
    success: true,
    order_id: order.id,
    order_number: order.order_number,
    total_amount: finalTotal,
  })
}
