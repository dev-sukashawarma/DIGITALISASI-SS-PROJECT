'use server'

import { headers } from 'next/headers'
import { parseStaffHeader, STAFF_HEADER } from '@suka/auth'
import { createClient } from '@supabase/supabase-js'
import { TEST_OUTLET_ID, isTestOutlet } from '@/lib/outletFilters'
import { wajibPenyetuju } from '@/lib/aksesOutletServer'

const getSupabaseAdmin = () => {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

export type BypassRequestItem = {
  id: string
  outlet_id: string
  outlet_name: string
  requested_by_name: string
  reason: string
  status: string
  created_at: string
}

export async function getBypassRequests() {
  try {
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

    const { data: requests, error: reqErr } = await supabaseAdmin
      .from('bypass_requests')
      .select(`
        id,
        outlet_id,
        requested_by_name,
        reason,
        status,
        created_at,
        outlets (
          id,
          name,
          type
        )
      `)
      .eq('status', 'pending')
      .neq('outlet_id', TEST_OUTLET_ID)
      .order('created_at', { ascending: false })
      .limit(100)

    if (reqErr) throw reqErr

    let filteredRequests = (requests || []).filter((r: any) => !isTestOutlet(r.outlets))
    if (role === 'area_manager' || role === 'leader') {
      if (outletIds.length === 0) {
        filteredRequests = []
      } else {
        filteredRequests = filteredRequests.filter((r: any) => outletIds.includes(r.outlet_id))
      }
    } else if (
      role !== 'regional_manager' &&
      role !== 'admin' &&
      (role as string) !== 'owner' &&
      (role as string) !== 'spv' &&
      (role as string) !== 'superadmin' &&
      (role as string) !== 'developer'
    ) {
      return { success: false, data: [], error: 'Akses ditolak' }
    }

    const formattedData: BypassRequestItem[] = filteredRequests.map((r: any) => ({
      id: r.id,
      outlet_id: r.outlet_id,
      outlet_name: r.outlets?.name || 'Unknown Outlet',
      requested_by_name: r.requested_by_name || 'Kasir',
      reason: r.reason || '-',
      status: r.status,
      created_at: r.created_at,
    }))

    return { success: true, data: formattedData }
  } catch (err: any) {
    console.error('Error fetching bypass requests:', err)
    return { success: false, error: err.message, data: [] }
  }
}

/** Sama dengan peran yang boleh melihat daftar di getBypassRequests (korlap tidak). */
const PERAN_PENYETUJU_BYPASS = ['area_manager', 'leader', 'regional_manager', 'admin', 'owner', 'spv', 'developer'] as const

export async function processBypassRequest(requestId: string, action: 'approve' | 'reject') {
  try {
    if (action !== 'approve' && action !== 'reject') {
      return { success: false, error: 'Aksi tidak dikenal' }
    }

    const supabaseAdmin = getSupabaseAdmin()

    const { data: request, error: fetchErr } = await supabaseAdmin
      .from('bypass_requests')
      .select('id, outlet_id, requested_by, status')
      .eq('id', requestId)
      .maybeSingle()

    if (fetchErr || !request) {
      return { success: false, error: 'Pengajuan bypass tidak ditemukan' }
    }

    // Peran + outlet dalam cakupan + bukan pengajuan sendiri. Dulu hanya cek login,
    // sehingga peran apa pun di app manager bisa menyetujui bypass outlet mana saja.
    const izin = await wajibPenyetuju({
      peranDiizinkan: PERAN_PENYETUJU_BYPASS,
      outletId: request.outlet_id,
      requesterId: request.requested_by,
    })
    if (!izin.ok) return { success: false, error: izin.error }

    if (request.status !== 'pending') {
      return { success: false, error: 'Pengajuan bypass sudah diproses sebelumnya' }
    }

    const newStatus = action === 'approve' ? 'approved' : 'rejected'

    // `.eq('status','pending')` membuat pembaruan atomik: dua penyetuju yang menekan
    // bersamaan tidak saling menimpa.
    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('bypass_requests')
      .update({
        status: newStatus,
        resolved_at: new Date().toISOString()
      })
      .eq('id', requestId)
      .eq('status', 'pending')
      .select('id')

    if (updateErr) throw updateErr
    if (!updated || updated.length === 0) {
      return { success: false, error: 'Pengajuan bypass sudah diproses sebelumnya' }
    }

    return { success: true, newStatus }
  } catch (err: any) {
    console.error('Error processing bypass request:', err)
    return { success: false, error: err.message }
  }
}
