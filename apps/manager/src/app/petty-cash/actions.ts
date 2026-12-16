'use server'

import { createClient } from '@supabase/supabase-js'
import { headers } from 'next/headers'
import { parseStaffHeader, STAFF_HEADER } from '@suka/auth'
import { TEST_OUTLET_ID, isTestOutlet } from '@/lib/outletFilters'
import { ambilOutletTerjangkau } from '@/lib/aksesOutletServer'

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  return createClient(supabaseUrl, serviceKey)
}

export async function getAreaManagerPettyCashTopups(selectedOutletId: string | null = null) {
  try {
    const headersList = await headers()
    const staff = parseStaffHeader(headersList.get(STAFF_HEADER))
    
    if (!staff) {
      throw new Error("Unauthorized")
    }

    const supabase = getAdminClient()

    // 1. Get all assigned outlets for this staff (exclude test/marketplace outlets)
    let outletQuery = supabase
      .from('outlets')
      .select('id, name, region, type')
      .eq('is_active', true)
      .neq('id', TEST_OUTLET_ID)
    
    // Cakupan = accessible_outlet_ids() (sumber yang sama dengan RLS). Dulu hanya AM &
    // leader yang dibatasi; peran lain (mis. korlap) jatuh ke SEMUA outlet dan ikut
    // melihat rekening bank & bukti transfer outlet di luar binaannya.
    const terjangkau = await ambilOutletTerjangkau()
    if (terjangkau.size === 0) {
      return { success: true, data: [], outlets: [] }
    }
    outletQuery = outletQuery.in('id', Array.from(terjangkau))

    const { data: outlets, error: outletErr } = await outletQuery
    if (outletErr) throw outletErr

    const allOutlets = (outlets || []).filter((o: any) => !isTestOutlet(o))
    const outletIds = allOutlets.map(o => o.id)
    const outletMap = new Map(allOutlets.map(o => [o.id, o]))

    if (outletIds.length === 0) {
      return { success: true, data: [], outlets: [] }
    }

    // Determine which outlets to fetch topups for
    let targetOutletIds = outletIds
    if (selectedOutletId && selectedOutletId !== 'all') {
      // Ensure the selected outlet is one of the assigned outlets
      if (outletIds.includes(selectedOutletId)) {
        targetOutletIds = [selectedOutletId]
      } else {
        return { success: false, error: "Unauthorized access to this outlet", data: [], outlets: allOutlets }
      }
    }

    // 2. Fetch topups for target outlets
    // Paginasi (PostgREST membatasi 1.000 baris/permintaan). Dulu `.limit(100)` lintas
    // semua outlet, sehingga riwayat RM terpotong diam-diam. Dibatasi 5 halaman.
    const PAGE = 1000
    const topups: any[] = []
    for (let page = 0; page < 5; page++) {
      const { data, error: topupErr } = await supabase
        .from('petty_cash_topups')
        .select('id, outlet_id, amount, description, status, created_at, created_by, bank_name, bank_account_number, bank_account_name, proof_of_transfer_url')
        .in('outlet_id', targetOutletIds)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(page * PAGE, page * PAGE + PAGE - 1)
      if (topupErr) throw topupErr
      topups.push(...(data || []))
      if (!data || data.length < PAGE) break
    }

    // 3. Fetch staff names for created_by
    const createdByIds = Array.from(new Set((topups || []).map(t => t.created_by).filter(Boolean)))
    let staffMap = new Map<string, { name: string; role: string }>()
    if (createdByIds.length > 0) {
      const { data: staffList } = await supabase
        .from('outlet_staff')
        .select('id, name, role')
        .in('id', createdByIds)
      if (staffList) {
        staffMap = new Map(staffList.map(s => [s.id, { name: s.name, role: s.role }]))
      }
    }

    const formattedData = (topups || []).map(r => ({
      ...r,
      created_by_staff: r.created_by ? staffMap.get(r.created_by) || null : null,
      outlets: outletMap.get(r.outlet_id) || null
    }))

    return { success: true, data: formattedData, outlets: allOutlets }
  } catch (err: any) {
    console.error('Error fetching AM petty cash:', err)
    return { success: false, error: err.message, data: [], outlets: [] }
  }
}
