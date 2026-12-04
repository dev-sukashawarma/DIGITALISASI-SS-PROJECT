import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getRequestStaff } from '@/lib/authz'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(req: Request) {
  const supabase = getSupabase()
  try {
    const { order_id, reason, is_already_made, waste_photo_url } = await req.json()
    const isAlreadyMade = Boolean(is_already_made)
    const wastePhotoUrl = typeof waste_photo_url === 'string' && waste_photo_url.trim()
      ? waste_photo_url.trim()
      : null

    if (!order_id || !reason) {
      return NextResponse.json({ error: 'Missing order_id or reason' }, { status: 400 })
    }

    if (isAlreadyMade && !wastePhotoUrl) {
      return NextResponse.json(
        { error: 'Foto bukti wajib diunggah untuk pesanan yang sudah selesai dimasak.' },
        { status: 400 }
      )
    }

    // Insert di bawah pakai service-role client -> trigger DB
    // (stamp_requested_by_from_auth) tidak bisa menstempel auth.uid() karena
    // konteksnya bukan sesi user. Wajib diverifikasi & dikirim eksplisit di
    // sini supaya kolom requested_by bisa dipercaya untuk cek approver≠requester
    // di action/route.ts.
    const staff = await getRequestStaff()
    if (!staff) {
      return NextResponse.json({ error: 'Sesi tidak ditemukan, silakan login ulang.' }, { status: 401 })
    }

    // Ambil nama crew untuk histori
    const { data: staffData } = await supabase
      .from('outlet_staff')
      .select('name')
      .eq('id', staff.id)
      .single()
    const staffName = staffData?.name || 'Unknown'

    // 1. Dapatkan outlet_id dari order
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .select('outlet_id, order_number, customer_name, total_amount, status')
      .eq('id', order_id)
      .single()

    if (orderErr || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    // 3. Hitung waktu kedaluwarsa token (misal 24 jam dari sekarang)
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 24)

    // 4. Buat record di cancellation_requests
    const { data: request, error: reqErr } = await supabase
      .from('cancellation_requests')
      .insert({
        order_id,
        reason,
        expires_at: expiresAt.toISOString(),
        // Perlu untuk restore status yang benar kalau ditolak — order bisa
        // diajukan cancel dari status 'pending' MAUPUN 'preparing', jangan
        // hardcode balik ke 'pending' (lihat action/route.ts).
        previous_order_status: order.status,
        requested_by: staff.id,
        is_already_made: isAlreadyMade,
        waste_photo_url: isAlreadyMade ? wastePhotoUrl : null,
      })
      .select('token')
      .single()

    if (reqErr || !request) {
      return NextResponse.json({ error: 'Failed to create cancellation request' }, { status: 500 })
    }

    // 4b. Update nama crew & alasan di orders agar tampil di histori
    const madeTag = isAlreadyMade ? ' [Sudah Dimasak · Waste]' : ''
    await supabase
      .from('orders')
      .update({ 
        cancellation_reason: reason
          ? `${reason}${madeTag} [Diajukan oleh: ${staffName}]`
          : `${madeTag ? `${madeTag.trim()} ` : ''}[Diajukan oleh: ${staffName}]`
      })
      .eq('id', order_id)

    return NextResponse.json({ success: true, message: 'Menunggu persetujuan Area Manager' })
  } catch (error: any) {
    console.error('Cancellation Request Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
