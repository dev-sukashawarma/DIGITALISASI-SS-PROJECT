// @ts-nocheck
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { revalidateTag } from 'next/cache'
import { requireRole } from '@/lib/authz'
import {
  normalizeEcommerceOrderDate,
  pesanErrorCutoffSsOnline,
  validasiCutoffOrderSsOnline,
} from '@/lib/ecommerce/cutoffSsOnline'
import { jakartaDate, ownerDashboardDayTag } from '@/lib/ownerDashboardCache'
import { posReportDayTag, clearPosReportTodayMemo } from '@/lib/posReport/load'
import { clearPrepared } from '@/lib/posReport/prepared'
import { bumpDayGenerations } from '@/lib/server/dayGenerations'

export async function POST(request: Request) {
  try {
    try {
      await requireRole(['admin', 'owner', 'admin_finance'])
    } catch (authErr: any) {
      const msg = String(authErr?.message || 'Unauthorized')
      const status = msg.startsWith('Unauthorized') ? 401 : 403
      return NextResponse.json({ error: msg }, { status })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const body = await request.json()
    const { entity_id, channel_id, orders } = body

    if (!entity_id || !channel_id || !orders || !Array.isArray(orders)) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Guard penutupan SS Online per 1 Des 2026: hanya terima order <= 30 Nov 2026 WIB.
    const cekCutoff = validasiCutoffOrderSsOnline(orders)
    if (!cekCutoff.valid) {
      return NextResponse.json(
        {
          error: pesanErrorCutoffSsOnline(cekCutoff),
          cutoff_issues: cekCutoff,
        },
        { status: 400 }
      )
    }

    // get menus to map SKUs or names
    const { data: menus } = await supabase.from('menu_items').select('id, name, is_available')
    const menuMap = new Map([...(menus || [])].sort((a, b) => (a.is_available !== false ? 1 : 0) - (b.is_available !== false ? 1 : 0)).map(m => [m.name.toLowerCase(), m.id]))

    // Find existing orders to prevent duplicates
    const refNos = orders.map((o: any) => o.id)
    const { data: existingSales } = await supabase
      .from('ecommerce_sales')
      .select('order_id')
      .in('order_id', refNos)
    
    const existingSet = new Set(existingSales?.map(e => e.order_id) || [])
    const newOrders = orders.filter((o: any) => !existingSet.has(o.id))

    if (newOrders.length === 0) {
      return NextResponse.json({ success: true, processed: 0, message: 'All orders already exist.' })
    }

    const salesToInsert = newOrders.map((o: any) => ({
      entity_id,
      channel_id,
      order_id: o.id,
      order_date: normalizeEcommerceOrderDate(o.date)!,
      total_amount: o.total,
      raw_data: o
    }))

    const { data: insertedSales, error: salesError } = await supabase
      .from('ecommerce_sales')
      .insert(salesToInsert)
      .select('id, order_id')

    if (salesError) {
      throw new Error(`Failed to insert sales: ${salesError.message}`)
    }

    const insertedMap = new Map(insertedSales?.map(s => [s.order_id, s.id]))
    const itemsToInsert: any[] = []
    const itemTotals = new Map<string, number>()

    for (const order of newOrders) {
      const saleId = insertedMap.get(order.id)
      if (!saleId) continue

      for (const item of order.items) {
        // match by product name first, since SKU might be mismatched or named differently
        const searchName = item.product_name?.toLowerCase() || ''
        const searchSku = item.sku_name?.toLowerCase() || ''
        
        let menuId = null
        // Find best match in menus
        for (const [name, id] of menuMap.entries()) {
          if (searchName.includes(name) || searchSku.includes(name)) {
            menuId = id
            break
          }
        }

        if (menuId) {
          itemsToInsert.push({
            sale_id: saleId,
            menu_id: menuId,
            quantity: item.qty,
            price: item.unit_price,
            subtotal: item.subtotal
          })

          itemTotals.set(menuId, (itemTotals.get(menuId) || 0) + item.qty)
        }
      }
    }

    if (itemsToInsert.length > 0) {
      const { error: itemsError } = await supabase.from('ecommerce_sale_items').insert(itemsToInsert)
      if (itemsError) console.error('Error inserting items:', itemsError)
    }

    // Pemotongan stok otomatis sengaja dimatikan selama mode closing penutupan SS Online
    // (GUDANG SS ONLINE ditutup efektif 1 Des 2026; penyelesaian stok dilakukan lewat
    // opname penutupan, Mutasi Stok, dan tombol Nolkan sisa stok di Papan Penutupan).

    // Penjualan SS Online untuk tanggal lampau baru saja masuk: buang cache hari
    // tanggal-tanggal itu di Rangkuman Penjualan & Ringkasan Bisnis. Cache hari
    // lampau berumur 24 jam dan tidak dipantau realtime untuk ecommerce_sales,
    // jadi tanpa ini angka impor baru baru muncul besok.
    try {
      const dates = new Set<string>()
      for (const s of salesToInsert) {
        const d = new Date(s.order_date)
        if (!Number.isNaN(d.getTime())) dates.add(jakartaDate(d))
      }
      for (const d of dates) {
        revalidateTag(posReportDayTag(d), { expire: 0 })
        revalidateTag(ownerDashboardDayTag(d), { expire: 0 })
      }
      bumpDayGenerations(Array.from(dates))
      clearPrepared()
      clearPosReportTodayMemo()
    } catch (e) {
      console.error('Gagal membuang cache laporan setelah impor:', e)
    }

    return NextResponse.json({ success: true, processed: newOrders.length })
  } catch (error: any) {
    console.error('Import Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
