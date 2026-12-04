'use server'

import { headers } from 'next/headers'
import { parseStaffHeader, STAFF_HEADER } from '@suka/auth'
import { createClient } from '@supabase/supabase-js'
import { TEST_OUTLET_ID, isTestOutlet } from '@/lib/outletFilters'

const ALLOWED_ROLES = ['area_manager', 'leader', 'regional_manager', 'admin', 'owner', 'spv', 'developer']

const getSupabaseAdmin = () => {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

async function requireStaffWithOutletAccess(outletId: string) {
  const headersList = await headers()
  const staff = parseStaffHeader(headersList.get(STAFF_HEADER))
  if (!staff) return { error: 'Belum login' as const }
  if (!ALLOWED_ROLES.includes(staff.role)) return { error: 'Akses ditolak' as const }

  const supabaseAdmin = getSupabaseAdmin()

  if (staff.role === 'area_manager' || staff.role === 'leader') {
    const { data: staffOutlets } = await supabaseAdmin
      .from('staff_outlets')
      .select('outlet_id')
      .eq('staff_id', staff.id)
    const outletIds = Array.from(
      new Set([
        ...((staffOutlets || []).map((so: any) => so.outlet_id)),
        ...(staff.outlet_id ? [staff.outlet_id] : []),
      ])
    )
    if (!outletIds.includes(outletId)) {
      return { error: 'Outlet ini bukan tanggung jawab Anda' as const }
    }
  }

  return { staff, supabaseAdmin }
}

export async function getMyOutletsForVoid() {
  const headersList = await headers()
  const staff = parseStaffHeader(headersList.get(STAFF_HEADER))
  if (!staff || !ALLOWED_ROLES.includes(staff.role)) return { success: false, data: [] }

  const supabaseAdmin = getSupabaseAdmin()
  let query = supabaseAdmin
    .from('outlets')
    .select('id, name, type')
    .eq('is_active', true)
    .neq('id', TEST_OUTLET_ID)
    .order('name')

  if (staff.role === 'area_manager' || staff.role === 'leader') {
    const { data: staffOutlets } = await supabaseAdmin
      .from('staff_outlets')
      .select('outlet_id')
      .eq('staff_id', staff.id)
    const outletIds = Array.from(
      new Set([
        ...((staffOutlets || []).map((so: any) => so.outlet_id)),
        ...(staff.outlet_id ? [staff.outlet_id] : []),
      ])
    ).filter((id) => id && id !== TEST_OUTLET_ID)
    if (outletIds.length === 0) return { success: true, data: [] }
    query = query.in('id', outletIds)
  }

  const { data, error } = await query
  if (error) return { success: false, data: [] }
  const validOutlets = (data || [])
    .filter((o: any) => !isTestOutlet(o))
    .map((o: any) => ({ id: o.id, name: o.name }))
  return { success: true, data: validOutlets }
}

export async function searchCompletedOrders(
  outletId: string, 
  query: string,
  period?: { from: string; to: string }
) {
  const auth = await requireStaffWithOutletAccess(outletId)
  if ('error' in auth) return { success: false, error: auth.error, data: [] }
  const { supabaseAdmin } = auth

  const trimmed = query.trim()
  if (!trimmed && !period) return { success: true, data: [] }

  let q = supabaseAdmin
    .from('orders')
    .select('id, order_number, customer_name, total_amount, created_at, channel, sales_source, source, order_items(menu_item_name, quantity, subtotal)')
    .eq('outlet_id', outletId)
    .eq('status', 'completed')
    .order('created_at', { ascending: false })
    .limit(50) // Increased limit since we might search by date only

  if (period?.from && period?.to) {
    const fromDate = new Date(`${period.from}T00:00:00+07:00`)
    const toDate = new Date(`${period.to}T23:59:59.999+07:00`)
    q = q.gte('created_at', fromDate.toISOString()).lte('created_at', toDate.toISOString())
  }

  if (trimmed) {
    const isDigitsOnly = /^\d+$/.test(trimmed)
    const numVal = isDigitsOnly ? parseInt(trimmed, 10) : NaN

    // PostgreSQL INTEGER (32-bit signed) maksimum 2.147.483.647.
    // Jika input angka di dalam batas, cocokkan order_number.
    // Jika angka lebih besar (seperti nomor HP / nomor resi eksternal) atau berupa teks nama,
    // cari ke customer_name, customer_phone, atau external_order_id.
    if (isDigitsOnly && !isNaN(numVal) && numVal <= 2147483647) {
      q = q.eq('order_number', numVal)
    } else {
      q = q.or(`customer_name.ilike.%${trimmed}%,customer_phone.ilike.%${trimmed}%,external_order_id.ilike.%${trimmed}%`)
    }
  }

  const { data, error } = await q
  if (error) return { success: false, error: error.message, data: [] }
  return { success: true, data: data || [] }
}

export async function previewCompletedOrderBomWaste(orderId: string, outletId: string) {
  const auth = await requireStaffWithOutletAccess(outletId)
  if ('error' in auth) return { success: false, error: auth.error, data: null }
  const { supabaseAdmin } = auth

  const { data: order } = await supabaseAdmin
    .from('orders')
    .select('id, outlet_id')
    .eq('id', orderId)
    .single()

  if (!order || order.outlet_id !== outletId) {
    return { success: false, error: 'Order tidak ditemukan pada outlet ini', data: null }
  }

  const { data, error } = await supabaseAdmin.rpc('preview_order_bom_waste', {
    p_order_id: orderId,
  })
  if (error) return { success: false, error: error.message, data: null }
  // Jangan kirim rincian bahan/gramasi ke client Manager (rahasia resep).
  return {
    success: true,
    data: {
      total_nilai: Number(data?.total_nilai) || 0,
      unmapped_menus: Array.isArray(data?.unmapped_menus) ? data.unmapped_menus : [],
    },
  }
}

export async function forceCancelCompletedOrder(
  orderId: string,
  outletId: string,
  note: string,
  opts?: { isAlreadyMade?: boolean; wastePhotoUrl?: string | null }
) {
  const trimmedNote = note.trim()
  if (!trimmedNote) return { success: false, error: 'Catatan pembatalan wajib diisi' }

  const auth = await requireStaffWithOutletAccess(outletId)
  if ('error' in auth) return { success: false, error: auth.error }
  const { staff, supabaseAdmin } = auth

  const { data: order, error: orderErr } = await supabaseAdmin
    .from('orders')
    .select('id, status, outlet_id')
    .eq('id', orderId)
    .single()

  if (orderErr || !order) return { success: false, error: 'Order tidak ditemukan' }
  if (order.outlet_id !== outletId) return { success: false, error: 'Order bukan milik outlet ini' }
  if (order.status !== 'completed') {
    return { success: false, error: 'Hanya order berstatus selesai yang bisa dibatalkan lewat menu ini' }
  }

  const isAlreadyMade = Boolean(opts?.isAlreadyMade)
  const madeTag = isAlreadyMade ? ' [Sudah Dimasak · Waste]' : ''

  const { error: updateErr } = await supabaseAdmin
    .from('orders')
    .update({
      status: 'cancelled',
      cancellation_status: 'approved',
      cancellation_reason: `Dibatalkan paksa oleh ${staff.name} (${staff.role})${madeTag}: ${trimmedNote}`,
      void_at: new Date().toISOString(),
      voided_by: staff.id,
    })
    .eq('id', orderId)

  if (updateErr) return { success: false, error: updateErr.message }

  // Jika makanan sudah selesai dimasak: trigger trg_process_bom_stok di atas telah
  // membalik pemakaian penjualan (+qty adjustment); sekarang potong ulang sebagai
  // waste BOM APPROVED (-qty waste) -> stok bersih tetap terpotong 1x & biaya masuk Waste.
  let wasteResult: any = null
  if (isAlreadyMade) {
    const { data: wData, error: wErr } = await supabaseAdmin.rpc('create_waste_from_order_bom', {
      p_order_id: orderId,
      p_reported_by: staff.id,
      p_approved_by: staff.id,
      p_photo_url: opts?.wastePhotoUrl || null,
      p_notes: trimmedNote,
      p_source: 'force_cancel',
    })
    if (wErr) return { success: false, error: 'Order dibatalkan, tetapi gagal mencatat waste BOM: ' + wErr.message }
    wasteResult = wData
  }

  return { success: true, isAlreadyMade, wasteResult }
}
