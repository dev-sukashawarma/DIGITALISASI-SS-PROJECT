'use server'

import { cookies, headers } from 'next/headers'
import { createSupabaseServerClient, parseStaffHeader, STAFF_HEADER } from '@suka/auth'
import { createClient } from '@supabase/supabase-js'
import { TEST_OUTLET_ID, isTestOutlet } from '@/lib/outletFilters'
import { wajibPenyetuju } from '@/lib/aksesOutletServer'

const getSupabaseAdmin = () => {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export async function getVoidOrders() {
  try {
    const cookieStore = await cookies()
    const headersList = await headers()
    const staff = parseStaffHeader(headersList.get(STAFF_HEADER))

    if (!staff) {
      return { success: false, data: [], error: 'Belum login' }
    }

    const role = staff.role
    const supabaseAdmin = getSupabaseAdmin()
    let outletIds: string[] = []

    if (role === 'area_manager' || role === 'leader') {
      const { data: staffOutlets, error: soErr } = await supabaseAdmin
        .from('staff_outlets')
        .select('outlet_id')
        .eq('staff_id', staff.id)
        
      const assigned = [
        ...((!soErr && staffOutlets ? staffOutlets : []).map((so: any) => so.outlet_id)),
        ...(staff.outlet_id ? [staff.outlet_id] : []),
      ].filter((id) => id && id !== TEST_OUTLET_ID)
      outletIds = Array.from(new Set(assigned))
    }

    // Query cancellation requests yang pending
    let query = supabaseAdmin
      .from('cancellation_requests')
      .select(`
        id,
        order_id,
        reason,
        status,
        created_at,
        token,
        is_already_made,
        waste_photo_url,
        orders (
          order_number,
          customer_name,
          total_amount,
          status,
          outlet_id,
          channel,
          sales_source,
          source,
          outlets (
            id,
            name,
            type
          ),
          order_items (
            menu_item_name,
            quantity,
            subtotal
          )
        ),
        outlet_staff!requested_by (
          name
        )
      `)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(100)

    const { data: requests, error: reqErr } = await query

    if (reqErr) throw reqErr

    // Filter by outletIds jika area_manager / leader & kecualikan outlet uji
    let filteredRequests = (requests || []).filter(
      (r: any) => r.orders?.outlet_id !== TEST_OUTLET_ID && !isTestOutlet(r.orders?.outlets)
    )
    if (role === 'area_manager' || role === 'leader') {
      if (outletIds.length === 0) {
         filteredRequests = [] // tidak ada outlet yg dibawahi
      } else {
         filteredRequests = filteredRequests.filter((r: any) => outletIds.includes(r.orders?.outlet_id))
      }
    } else if (
      role !== 'regional_manager' &&
      role !== 'admin' &&
      (role as string) !== 'owner' &&
      (role as string) !== 'spv' &&
      (role as string) !== 'superadmin' &&
      (role as string) !== 'developer'
    ) {
       // Selain admin/owner/rm/am/leader/spv, nggak punya akses
       return { success: false, data: [], error: 'Akses ditolak' }
    }

    // Muat ringkasan estimasi kerugian (Rp) & menu tanpa resep (TANPA gramasi bahan baku)
    // untuk semua pengajuan void agar AM bisa menandai "Sudah selesai dimasak" secara 2-arah
    // termasuk untuk void dari POS Tablet Native.
    const bomPreviewMap = new Map<string, { total_nilai: number; unmapped_menus: string[] }>()
    const orderIdsToPreview = Array.from(
      new Set(filteredRequests.map((r: any) => r.order_id).filter(Boolean))
    )
    if (orderIdsToPreview.length > 0) {
      await Promise.all(
        orderIdsToPreview.map(async (orderId: string) => {
          const { data: previewData } = await supabaseAdmin.rpc('preview_order_bom_waste', {
            p_order_id: orderId,
          })
          if (previewData) {
            bomPreviewMap.set(orderId, {
              total_nilai: Number(previewData.total_nilai) || 0,
              unmapped_menus: Array.isArray(previewData.unmapped_menus) ? previewData.unmapped_menus : [],
            })
          }
        })
      )
    }

    const formattedData = filteredRequests.map((r: any) => ({
      id: r.id,
      order_id: r.order_id,
      reason: r.reason,
      status: r.status,
      created_at: r.created_at,
      token: r.token,
      is_already_made: Boolean(r.is_already_made),
      waste_photo_url: r.waste_photo_url || null,
      bom_preview: bomPreviewMap.get(r.order_id) || null,
      order_number: r.orders?.order_number,
      customer_name: r.orders?.customer_name,
      total_amount: r.orders?.total_amount,
      sales_source:
        r.orders?.channel ||
        r.orders?.sales_source ||
        (r.orders?.source === 'online' ? 'online' : 'pos'),
      outlet_name: r.orders?.outlets?.name || 'Unknown Outlet',
      requester_name: r.outlet_staff?.name || 'Unknown Staff',
      order_items: r.orders?.order_items || []
    }))

    return { success: true, data: formattedData }
  } catch (err: any) {
    console.error('Error fetching void orders:', err)
    return { success: false, error: err.message, data: [] }
  }
}

/** Sama dengan peran yang boleh melihat daftar di getVoidOrders (korlap tidak). */
const PERAN_PENYETUJU_VOID = ['area_manager', 'leader', 'regional_manager', 'admin', 'owner', 'spv', 'developer'] as const

export async function processVoidOrder(
  tokenId: string,
  action: 'approve' | 'reject',
  overrideAlreadyMade?: boolean
) {
  try {
    if (action !== 'approve' && action !== 'reject') {
      return { success: false, error: 'Aksi tidak dikenal' }
    }

    const supabaseAdmin = getSupabaseAdmin()

    // Dapatkan request
    const { data: request, error: reqErr } = await supabaseAdmin
      .from('cancellation_requests')
      .select('*, orders ( outlet_id )')
      .eq('token', tokenId)
      .maybeSingle()

    if (reqErr || !request) {
      return { success: false, error: 'Token tidak valid' }
    }

    // Peran + outlet dalam cakupan + swa-persetujuan. Dulu hanya cek login, sehingga
    // peran mana pun (termasuk korlap yang ditolak di daftar) bisa membatalkan order
    // outlet mana saja dan mengatur potong-stok-waste lewat `overrideAlreadyMade`.
    // AM & RM dibebaskan dari penjaga swa-persetujuan: mereka kadang memakai POS
    // sendiri, dan di outlet ber-AM tunggal pengajuannya tersangkut selamanya karena
    // tak seorang pun boleh menutupnya. Disamakan dengan `process_void_request`
    // (migrasi 20300205000000) supaya web dan native tidak berbeda perilaku. Leader
    // tetap dijaga — itu satu-satunya peran yang merangkap kasir sekaligus penyetuju.
    const izin = await wajibPenyetuju({
      peranDiizinkan: PERAN_PENYETUJU_VOID,
      outletId: request.outlet_id ?? (request as any).orders?.outlet_id,
      requesterId: request.requested_by,
      bebasSwaPersetujuan: ['area_manager', 'regional_manager'],
    })
    if (!izin.ok) return { success: false, error: izin.error }
    const { staff } = izin

    if (request.status !== 'pending') {
      return { success: false, error: 'Pengajuan sudah diproses' }
    }

    const newStatus = action === 'approve' ? 'approved' : 'rejected'
    const finalAlreadyMade =
      action === 'approve'
        ? (typeof overrideAlreadyMade === 'boolean'
            ? overrideAlreadyMade
            : Boolean(request.is_already_made))
        : Boolean(request.is_already_made)

    // Update request
    const { data: updatedReq, error: updateReqErr } = await supabaseAdmin
      .from('cancellation_requests')
      .update({
        status: newStatus,
        is_already_made: finalAlreadyMade,
        updated_at: new Date().toISOString(),
      })
      .eq('id', request.id)
      // Atomik: hanya satu penyetuju yang menang bila dua menekan bersamaan.
      .eq('status', 'pending')
      .select('id')

    if (updateReqErr) throw updateReqErr
    if (!updatedReq || updatedReq.length === 0) {
      return { success: false, error: 'Pengajuan sudah diproses' }
    }

    // Dapatkan order untuk melihat cancellation_reason saat ini
    const { data: orderData } = await supabaseAdmin
      .from('orders')
      .select('cancellation_reason')
      .eq('id', request.order_id)
      .single()

    const currentReason = orderData?.cancellation_reason || ''
    
    const updatePayload: any = {
      cancellation_status: newStatus,
      status: newStatus === 'approved' ? 'cancelled' : (request.previous_order_status ?? 'pending')
    }

    if (newStatus === 'approved') {
      // Sama dengan RPC process_void_request (migration 20261218100000).
      const overrideNote =
        Boolean(request.is_already_made) === finalAlreadyMade
          ? ''
          : finalAlreadyMade
            ? ' [Diubah AM: Sudah dimasak]'
            : ' [Diubah AM: Belum dimasak]'
      updatePayload.cancellation_reason = currentReason
        ? `${currentReason}${overrideNote} (Disetujui AM: ${staff.name})`
        : `Disetujui AM: ${staff.name}${overrideNote}`
      updatePayload.void_at = new Date().toISOString()
      updatePayload.voided_by = staff.id
    }

    // Update order
    const { error: updateOrderErr } = await supabaseAdmin
      .from('orders')
      .update(updatePayload)
      .eq('id', request.order_id)

    if (updateOrderErr) throw updateOrderErr

    // Jika disetujui & makanan sudah selesai dimasak -> otomatis potong stok BOM sebagai waste
    let wasteResult: any = null
    if (newStatus === 'approved' && finalAlreadyMade) {
      const { data: wData, error: wErr } = await supabaseAdmin.rpc('create_waste_from_order_bom', {
        p_order_id: request.order_id,
        p_reported_by: request.requested_by || staff.id,
        p_approved_by: staff.id,
        p_photo_url: request.waste_photo_url || null,
        p_notes: request.reason || null,
        p_source: 'order_cancel',
      })
      if (wErr) throw wErr
      wasteResult = wData
    }

    return { success: true, newStatus, isAlreadyMade: finalAlreadyMade, wasteResult }
  } catch (err: any) {
    console.error('Process void order error:', err)
    return { success: false, error: err.message }
  }
}
