import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { requireApprover } from '@/lib/authz'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

const CANCELLATION_APPROVER_ROLES = ['leader', 'area_manager', 'regional_manager', 'admin', 'developer']

export async function POST(req: Request) {
  const supabase = getSupabase()
  try {
    const { token, action, override_already_made } = await req.json() // action: 'approve' | 'reject'

    if (!token || !action) {
      return NextResponse.json({ error: 'Missing token or action' }, { status: 400 })
    }

    // 1. Dapatkan request dari token
    const { data: request, error: reqErr } = await supabase
      .from('cancellation_requests')
      .select('*')
      .eq('token', token)
      .single()

    if (reqErr || !request) {
      return NextResponse.json({ error: 'Token tidak valid atau tidak ditemukan.' }, { status: 404 })
    }

    // 2. Cek apakah sudah expired
    if (new Date(request.expires_at) < new Date()) {
      return NextResponse.json({ error: 'Link ini sudah kedaluwarsa.' }, { status: 400 })
    }

    // 3. Cek status
    if (request.status !== 'pending') {
      return NextResponse.json({ error: `Link ini sudah digunakan. Status saat ini: ${request.status}.` }, { status: 400 })
    }

    // 4. Gerbang otorisasi: pemegang token saja tidak cukup. Token sempat
    // "singgah" di response yang diterima browser si pemohon sendiri
    // (lihat request/route.ts) -- tanpa cek ini, kasir bisa approve
    // pembatalannya sendiri. requester_id dari kolom yang di-stempel DB
    // (migration 20260728110000), bukan dari token/body.
    const approval = await requireApprover(CANCELLATION_APPROVER_ROLES, request.requested_by)
    if (!approval.ok) {
      const messages: Record<typeof approval.reason, string> = {
        not_logged_in: 'Anda harus login terlebih dahulu di aplikasi pos-kasir sebelum menyetujui/menolak, lalu buka link ini lagi.',
        wrong_role: 'Akun Anda tidak berwenang menyetujui pembatalan pesanan ini.',
        self_approval: 'Anda tidak bisa menyetujui/menolak pengajuan pembatalan Anda sendiri.',
        outlet_mismatch: 'Pengajuan ini di luar cakupan outlet Anda.',
      }
      return NextResponse.json({ error: messages[approval.reason], reason: approval.reason }, { status: 403 })
    }

    const newStatus = action === 'approve' ? 'approved' : 'rejected'
    const finalAlreadyMade =
      action === 'approve'
        ? (typeof override_already_made === 'boolean'
            ? override_already_made
            : Boolean(request.is_already_made))
        : Boolean(request.is_already_made)

    // 4. Update request status
    const { error: updateReqErr } = await supabase
      .from('cancellation_requests')
      .update({
        status: newStatus,
        is_already_made: finalAlreadyMade,
        updated_at: new Date().toISOString(),
      })
      .eq('id', request.id)

    if (updateReqErr) throw updateReqErr

    const { error: updateOrderErr } = await supabase
      .from('orders')
      .update({
        cancellation_status: newStatus,
        status: newStatus === 'approved' ? 'cancelled' : (request.previous_order_status ?? 'pending'),
        ...(newStatus === 'approved'
          ? { void_at: new Date().toISOString(), voided_by: approval.staff.id }
          : {}),
      })
      .eq('id', request.order_id)

    if (updateOrderErr) throw updateOrderErr

    let wasteResult: any = null
    if (newStatus === 'approved' && finalAlreadyMade) {
      const { data: wData, error: wErr } = await supabase.rpc('create_waste_from_order_bom', {
        p_order_id: request.order_id,
        p_reported_by: request.requested_by || approval.staff.id,
        p_approved_by: approval.staff.id,
        p_photo_url: request.waste_photo_url || null,
        p_notes: request.reason || null,
        p_source: 'order_cancel',
      })
      if (wErr) throw wErr
      wasteResult = wData
    }

    return NextResponse.json({
      success: true,
      newStatus,
      isAlreadyMade: finalAlreadyMade,
      wasteResult,
    })
  } catch (error: any) {
    console.error('Cancellation Action Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
