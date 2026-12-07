'use server'

import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { buatPenentuSkala, type TransisiSkala } from '@/lib/stok/jurnal/skalaBaris'
import { isSelisihFlagged } from '@/lib/stok/selisih'
import {
  analisaSelisihOpnameHq,
  type AdjustmentBuktiHq,
  type BahanInfoHq,
  type KemungkinanSelisihHq,
  type PoBuktiHq,
  type PrevOpnameItemHq,
  type ReturBuktiHq,
  type SuratJalanBuktiHq,
  type WastePendingHq,
} from '@/lib/stok/diagnosaSelisihHq'

function makeServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL! || 'https://khpkoreaaucvyqfhynfq.supabase.co'
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  return createClient(url, key)
}

async function getAuthedClient() {
  const cookieStore = await cookies()
  return createSupabaseServerClient({
    getAll: () => cookieStore.getAll(),
    setAll: (toSet) =>
      toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options as any)),
  })
}

async function requireHqReportAuth() {
  const authedClient = await getAuthedClient()
  const userId = await getVerifiedUserId(authedClient)
  if (!userId) {
    throw new Error('Unauthorized: Sesi login tidak ditemukan')
  }

  const serviceClient = makeServiceClient()
  const { data: staff, error: staffError } = await serviceClient
    .from('outlet_staff')
    .select('id, role, status, name')
    .eq('id', userId)
    .maybeSingle()

  if (staffError) throw new Error(staffError.message)
  if (!staff || staff.status !== 'active') {
    throw new Error('Unauthorized: Akun staff tidak aktif')
  }

  if (!canViewJurnalMutasi(staff.role)) {
    throw new Error('Forbidden: Laporan analisa & PDF Gudang HQ khusus untuk Manajemen Pusat')
  }

  return { staff, serviceClient }
}

export interface OpnameHqItemReport {
  id: string
  bahan_baku_id: string
  nama: string
  kategori: string
  satuan: string
  satuan_tengah: string | null
  faktor_tengah: number | null
  satuan_kecil: string | null
  faktor_tampilan: number | null
  qty_system: number
  qty_fisik: number | null
  selisih: number
  flagged: boolean
  catatan: string | null
  harga_beli_master: number
  unit_price_kecil: number
  selisih_rp: number
  kemungkinan: KemungkinanSelisihHq[]
}

export interface OpnameHqSessionReport {
  id: string
  outlet_id: string
  outlet_name: string
  tanggal: string
  tipe: string
  status: string
  created_at: string
  updated_at: string
  notes: string | null
  approval_notes: string | null
  petugas_nama: string | null
  periode_awal_iso: string
  periode_akhir_iso: string
  total_counted: number
  total_pas: number
  total_selisih: number
  total_kritis: number
  total_selisih_rp: number
  total_loss_rp: number
  total_surplus_rp: number
  items: OpnameHqItemReport[]
}

export interface OpnameHqRekapReport {
  outlet_id: string
  outlet_name: string
  start_date: string
  end_date: string
  periode_label: string
  status_filter: string
  sessions: OpnameHqSessionReport[]
  totals: {
    total_sesi: number
    total_item_dihitung: number
    total_item_berselisih: number
    total_item_kritis: number
    total_selisih_rp: number
    total_loss_rp: number
    total_surplus_rp: number
  }
}

interface RawOpnameRow {
  id: string
  outlet_id: string
  tanggal: string
  tipe: string
  status: string
  created_at: string
  updated_at: string
  notes: string | null
  approval_notes: string | null
  outlet_staff?: { name: string } | null
  opname_item?: Array<{
    id: string
    bahan_baku_id: string
    qty_fisik: number | null
    qty_system: number
    selisih: number
    flagged: boolean
    catatan: string | null
  }>
}

function addHoursIso(iso: string, hours: number): string {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return iso
  return new Date(ms + hours * 3600 * 1000).toISOString()
}

function minusDaysIso(iso: string, days: number): string {
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return iso
  return new Date(ms - days * 86400 * 1000).toISOString()
}

/**
 * Susun laporan lengkap beserta analisa kemungkinan penyebab selisih
 * untuk satu atau banyak sesi opname Gudang Pusat (HQ) dalam satu batch query.
 */
async function buildHqSessionReports(
  supabase: ReturnType<typeof makeServiceClient>,
  rawSessions: RawOpnameRow[],
): Promise<OpnameHqSessionReport[]> {
  if (rawSessions.length === 0) return []

  // Pastikan urut kronologis dulu agar jendela antar sesi mudah dipasangkan
  const chrono = [...rawSessions].sort((a, b) => {
    const ca = a.updated_at || a.created_at
    const cb = b.updated_at || b.created_at
    return ca.localeCompare(cb)
  })

  const earliestCutoff = chrono[0].updated_at || chrono[0].created_at
  const latestCutoff = chrono[chrono.length - 1].updated_at || chrono[chrono.length - 1].created_at

  // 1. Ambil master data bahan, harga, substitusi, nama outlet HQ, transisi skala, & opname HQ finalized sebelumnya
  const [outletRes, bahanRes, hargaRes, subsRes, transisiRes, prevFinalRes] = await Promise.all([
    supabase.from('outlets').select('id, name').eq('id', GUDANG_PUSAT_ID).maybeSingle(),
    supabase
      .from('bahan_baku')
      .select('id, nama, kategori, satuan, satuan_tengah, faktor_tengah, satuan_kecil, faktor_tampilan'),
    supabase.from('bahan_baku_harga').select('bahan_baku_id, harga_beli, kemasan_qty'),
    supabase.from('bahan_baku_substitusi').select('bahan_baku_utama_id, bahan_baku_pengganti_id'),
    // Skala per BARIS ledger (lihat lib/stok/jurnal/skalaBaris). Satu outlet: < 1000 baris.
    supabase.rpc('transisi_skala_ledger', { p_outlet_ids: [GUDANG_PUSAT_ID] }),
    supabase
      .from('opname')
      .select('id, tanggal, updated_at, created_at, opname_item(bahan_baku_id, selisih)')
      .eq('outlet_id', GUDANG_PUSAT_ID)
      .eq('status', 'finalized')
      .lt('updated_at', earliestCutoff)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const outletName = outletRes.data?.name || 'GUDANG PUSAT (HQ)'

  const bahanMap: Record<string, BahanInfoHq> = {}
  for (const b of bahanRes.data ?? []) {
    bahanMap[b.id] = {
      id: b.id,
      nama: b.nama,
      kategori: b.kategori,
      satuan: b.satuan,
      satuan_tengah: b.satuan_tengah,
      faktor_tengah: b.faktor_tengah ? Number(b.faktor_tengah) : null,
      satuan_kecil: b.satuan_kecil,
      faktor_tampilan: b.faktor_tampilan ? Number(b.faktor_tampilan) : null,
    }
  }

  const hargaMap = new Map<string, { harga_beli: number; kemasan_qty: number }>()
  for (const h of hargaRes.data ?? []) {
    hargaMap.set(h.bahan_baku_id, {
      harga_beli: Number(h.harga_beli) || 0,
      kemasan_qty: Number(h.kemasan_qty) || 0,
    })
  }

  const pasanganSubstitusi: [string, string][] = (subsRes.data ?? []).map((s: any) => [
    s.bahan_baku_utama_id,
    s.bahan_baku_pengganti_id,
  ])

  // Gagal muat skala = galat, bukan diam-diam menganggap semua baris satuan kecil.
  if (transisiRes.error) throw new Error(`Gagal memuat skala satuan stok Gudang Pusat: ${transisiRes.error.message}`)
  // Baris ledger dinormalisasi menurut waktunya (sebelum opname_selisih pertama = satuan
  // besar), bukan status skala hari ini.
  const skala = buatPenentuSkala((transisiRes.data ?? []) as TransisiSkala[])

  // Ambil juga semua opname finalized HQ di dalam rentang [earliestCutoff, latestCutoff]
  // (berjaga bila filter status sedang bukan 'all', tetap butuh opname final sebelumnya yang akurat)
  const { data: finalizedInRange } = await supabase
    .from('opname')
    .select('id, tanggal, updated_at, created_at, opname_item(bahan_baku_id, selisih)')
    .eq('outlet_id', GUDANG_PUSAT_ID)
    .eq('status', 'finalized')
    .gte('updated_at', earliestCutoff)
    .lte('updated_at', latestCutoff)
    .order('updated_at', { ascending: true })

  type FinalAnchor = {
    id: string
    tanggal: string
    cutoff: string
    items: Array<{ bahan_baku_id: string; selisih: number }>
  }
  const finalAnchors: FinalAnchor[] = []
  if (prevFinalRes.data) {
    const p = prevFinalRes.data as any
    finalAnchors.push({
      id: p.id,
      tanggal: p.tanggal,
      cutoff: p.updated_at || p.created_at,
      items: (p.opname_item ?? []).map((x: any) => ({
        bahan_baku_id: x.bahan_baku_id,
        selisih: Number(x.selisih || 0),
      })),
    })
  }
  for (const f of (finalizedInRange ?? []) as any[]) {
    finalAnchors.push({
      id: f.id,
      tanggal: f.tanggal,
      cutoff: f.updated_at || f.created_at,
      items: (f.opname_item ?? []).map((x: any) => ({
        bahan_baku_id: x.bahan_baku_id,
        selisih: Number(x.selisih || 0),
      })),
    })
  }
  finalAnchors.sort((a, b) => a.cutoff.localeCompare(b.cutoff))

  // Tentukan batas jendela (start, cutoff) untuk tiap sesi
  const sessionWindows = new Map<
    string,
    { start: string; cutoff: string; prevAnchor: FinalAnchor | null }
  >()
  let globalMinStart = `${chrono[0].tanggal}T00:00:00+07:00`
  for (const s of chrono) {
    const cutoff = s.updated_at || s.created_at
    let prevAnchor: FinalAnchor | null = null
    for (const a of finalAnchors) {
      if (a.id !== s.id && a.cutoff < cutoff) {
        prevAnchor = a
      }
    }
    const start = prevAnchor?.cutoff ?? `${s.tanggal}T00:00:00+07:00`
    sessionWindows.set(s.id, { start, cutoff, prevAnchor })
    if (start < globalMinStart) globalMinStart = start
  }

  const globalQueryStart = minusDaysIso(globalMinStart, 2)
  const globalFreshDocStart = minusDaysIso(globalMinStart, 14)
  const globalQueryEnd = addHoursIso(latestCutoff, 8)

  // Kumpulkan semua bahan_baku_id yang berselisih agar query transaksi lebih ramping
  const selisihBahanIds = new Set<string>()
  for (const s of chrono) {
    for (const it of s.opname_item ?? []) {
      if (it.qty_fisik !== null && Math.abs(Number(it.selisih || 0)) > 0.01) {
        selisihBahanIds.add(it.bahan_baku_id)
      }
    }
  }
  const selisihBahanArr = Array.from(selisihBahanIds)

  // 2. Ambil seluruh bukti transaksi HQ dalam satu batch paralel
  let wasteRows: Array<{
    id: string
    bahan_baku_id: string
    qty: number
    status: string
    reason: string | null
    created_at: string
  }> = []
  const wasteApprovedAt: Record<string, string> = {}
  let sjRows: Array<{
    id: string
    document_number: string
    status: string
    created_at: string
    outlet_tujuan: string
    items: Array<{
      bahan_baku_id: string
      qty_dikirim: number
      qty_terima: number | null
      resolusi_selisih: string | null
    }>
  }> = []
  let poRows: Array<{
    id: string
    nomor_po: string
    supplier_nama: string
    status: string
    tanggal_po: string
    created_at: string
    updated_at: string | null
    items: Array<{ bahan_baku_id: string; qty_pesan: number; qty_terima: number }>
  }> = []
  let returRows: Array<{
    id: string
    nomor_retur: string
    outlet_asal: string
    status: string
    created_at: string
    items: Array<{ bahan_baku_id: string; qty_klaim: number }>
  }> = []
  let adjRows: Array<{
    id: string
    bahan_baku_id: string
    qty: number
    catatan: string | null
    created_at: string
  }> = []

  if (selisihBahanArr.length > 0) {
    const [wasteRes, sjRes, poRes, returRes, adjRes] = await Promise.all([
      supabase
        .from('stok_waste_reports')
        .select('id, bahan_baku_id, qty, status, reason, created_at')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .in('bahan_baku_id', selisihBahanArr)
        .gt('created_at', globalMinStart)
        .lte('created_at', globalQueryEnd),
      supabase
        .from('surat_jalan')
        .select(
          'id, document_number, status, created_at, outlets(name), surat_jalan_item(bahan_baku_id, qty_dikirim, qty_terima, resolusi_selisih)',
        )
        .gte('created_at', globalQueryStart)
        .lte('created_at', globalQueryEnd)
        .limit(400),
      supabase
        .from('purchase_order')
        .select(
          'id, nomor_po, supplier_nama, status, tanggal_po, created_at, updated_at, purchase_order_item(bahan_baku_id, qty_pesan, qty_terima)',
        )
        .gte('created_at', globalFreshDocStart)
        .lte('created_at', globalQueryEnd)
        .limit(300),
      supabase
        .from('retur_stok')
        .select(
          'id, nomor_retur, status, created_at, outlets:outlet_id(name), items:retur_stok_item(bahan_baku_id, qty_klaim)',
        )
        .in('status', ['diajukan', 'disetujui_manager', 'dalam_pengiriman'])
        .gte('created_at', globalFreshDocStart)
        .lte('created_at', globalQueryEnd)
        .limit(200),
      supabase
        .from('ledger_stok')
        .select('id, bahan_baku_id, qty, catatan, created_at')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('tipe', 'adjustment')
        .in('bahan_baku_id', selisihBahanArr)
        .gt('created_at', globalMinStart)
        .lte('created_at', latestCutoff)
        .limit(500),
    ])

    wasteRows = ((wasteRes.data ?? []) as any[]).map((w) => ({
      id: w.id,
      bahan_baku_id: w.bahan_baku_id,
      qty: Number(w.qty) || 0,
      status: String(w.status || ''),
      reason: w.reason ?? null,
      created_at: w.created_at,
    }))

    if (wasteRows.length > 0) {
      const { data: apprLed } = await supabase
        .from('ledger_stok')
        .select('ref_waste_id, created_at')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('tipe', 'waste')
        .in(
          'ref_waste_id',
          wasteRows.map((w) => w.id),
        )
      for (const a of apprLed ?? []) {
        const wid = a.ref_waste_id as string
        if (!wasteApprovedAt[wid] || a.created_at < wasteApprovedAt[wid]) {
          wasteApprovedAt[wid] = a.created_at
        }
      }
    }

    sjRows = ((sjRes.data ?? []) as any[]).map((s) => ({
      id: s.id,
      document_number: s.document_number || `SJ-${String(s.id).slice(0, 8).toUpperCase()}`,
      status: String(s.status || ''),
      created_at: s.created_at,
      outlet_tujuan: s.outlets?.name || 'Outlet',
      items: ((s.surat_jalan_item ?? []) as any[])
        .filter((it) => selisihBahanIds.has(it.bahan_baku_id))
        .map((it) => ({
          bahan_baku_id: it.bahan_baku_id,
          qty_dikirim: Number(it.qty_dikirim) || 0,
          qty_terima: it.qty_terima !== null && it.qty_terima !== undefined ? Number(it.qty_terima) : null,
          resolusi_selisih: it.resolusi_selisih ?? null,
        })),
    }))

    // Ambil jam verifikasi kirim Gudang (saat ledger transfer_keluar memotong stok HQ)
    const sjVerifGudangAt: Record<string, string> = {}
    const sjIdsRelevan = sjRows.filter((s) => s.items.length > 0).map((s) => s.id)
    if (sjIdsRelevan.length > 0) {
      // Chunk per 25 SJ agar tidak terkena batas 1.000 baris PostgREST pada ledger transfer_keluar
      const chunks: string[][] = []
      for (let i = 0; i < sjIdsRelevan.length; i += 25) {
        chunks.push(sjIdsRelevan.slice(i, i + 25))
      }
      const ledResults = await Promise.all(
        chunks.map((ids) =>
          supabase
            .from('ledger_stok')
            .select('ref_shipment_id, created_at')
            .eq('outlet_id', GUDANG_PUSAT_ID)
            .eq('tipe', 'transfer_keluar')
            .in('ref_shipment_id', ids),
        ),
      )
      for (const res of ledResults) {
        if (res.error) console.warn('Gagal memuat ledger transfer_keluar SJ (opname HQ):', res.error.message)
        for (const l of res.data ?? []) {
          const sid = l.ref_shipment_id as string
          if (sid && (!sjVerifGudangAt[sid] || l.created_at < sjVerifGudangAt[sid])) {
            sjVerifGudangAt[sid] = l.created_at
          }
        }
      }

      // Fallback ringan: untuk SJ non-draft/non-batal yang belum punya baris ledger, cek timestamp TTD pengirim
      const sjTanpaLedger = sjRows
        .filter((s) => {
          const st = s.status.toLowerCase()
          return s.items.length > 0 && st !== 'draft' && st !== 'dibatalkan' && !sjVerifGudangAt[s.id]
        })
        .map((s) => s.id)
        .slice(0, 50)
      if (sjTanpaLedger.length > 0) {
        const { data: sigRows } = await supabase
          .from('surat_jalan')
          .select('id, signatures')
          .in('id', sjTanpaLedger)
        for (const r of (sigRows ?? []) as Array<{ id: string; signatures?: Array<{ signed_at?: string }> | null }>) {
          const times = (Array.isArray(r.signatures) ? r.signatures : [])
            .map((sg) => sg?.signed_at)
            .filter((t): t is string => Boolean(t))
            .sort()
          if (times.length > 0) {
            sjVerifGudangAt[r.id] = times[times.length - 1]
          }
        }
      }
    }
    for (const s of sjRows) {
      ;(s as any).verif_gudang_at = sjVerifGudangAt[s.id] ?? null
    }

    poRows = ((poRes.data ?? []) as any[]).map((p) => ({
      id: p.id,
      nomor_po: p.nomor_po || `PO-${String(p.id).slice(0, 8).toUpperCase()}`,
      supplier_nama: p.supplier_nama || 'Supplier',
      status: String(p.status || ''),
      tanggal_po: p.tanggal_po || String(p.created_at || '').slice(0, 10),
      created_at: p.created_at,
      updated_at: p.updated_at ?? null,
      items: ((p.purchase_order_item ?? []) as any[])
        .filter((it) => selisihBahanIds.has(it.bahan_baku_id))
        .map((it) => ({
          bahan_baku_id: it.bahan_baku_id,
          qty_pesan: Number(it.qty_pesan) || 0,
          qty_terima: Number(it.qty_terima) || 0,
        })),
    }))

    returRows = ((returRes.data ?? []) as any[]).map((r) => ({
      id: r.id,
      nomor_retur: r.nomor_retur || `RT-${String(r.id).slice(0, 8).toUpperCase()}`,
      outlet_asal: r.outlets?.name || 'Outlet',
      status: String(r.status || ''),
      created_at: r.created_at,
      items: ((r.items ?? []) as any[])
        .filter((it) => selisihBahanIds.has(it.bahan_baku_id))
        .map((it) => ({
          bahan_baku_id: it.bahan_baku_id,
          qty_klaim: Number(it.qty_klaim) || 0,
        })),
    }))

    adjRows = ((adjRes.data ?? []) as any[]).map((a) => {
      const f = bahanMap[a.bahan_baku_id]?.faktor_tampilan || 1
      const rawQty = Number(a.qty) || 0
      const qtyKecil = skala.barisSkalaBesar(GUDANG_PUSAT_ID, a.bahan_baku_id, a.created_at) && f > 1 ? rawQty * f : rawQty
      return {
        id: a.id,
        bahan_baku_id: a.bahan_baku_id,
        qty: qtyKecil,
        catatan: a.catatan ?? null,
        created_at: a.created_at,
      }
    })
  }

  // 3. Bangun laporan per sesi (pertahankan urutan asli rawSessions)
  const reportById = new Map<string, OpnameHqSessionReport>()

  for (const s of chrono) {
    const win = sessionWindows.get(s.id)!
    const startMs = Date.parse(win.start)
    const cutoffMs = Date.parse(win.cutoff)
    const afterWindowMs = cutoffMs + 6 * 3600 * 1000 // +6 jam setelah opname

    const rawItems = s.opname_item ?? []

    // Saring bukti khusus untuk jendela sesi ini
    const prevOpnameItems: PrevOpnameItemHq[] = win.prevAnchor
      ? win.prevAnchor.items.map((x) => ({
          bahan_baku_id: x.bahan_baku_id,
          selisih: x.selisih,
          tanggal: win.prevAnchor!.tanggal,
        }))
      : []

    // Waste pending pada jendela (start, cutoff]
    const wasteAgg = new Map<string, WastePendingHq>()
    for (const w of wasteRows) {
      if (w.status.toUpperCase() === 'REJECTED') continue
      const laporMs = Date.parse(w.created_at)
      const apprMs = wasteApprovedAt[w.id] ? Date.parse(wasteApprovedAt[w.id]) : null
      if (laporMs > startMs && laporMs <= cutoffMs && (apprMs === null || apprMs > cutoffMs)) {
        const f = bahanMap[w.bahan_baku_id]?.faktor_tampilan || 1
        const existing = wasteAgg.get(w.bahan_baku_id) ?? {
          bahan_baku_id: w.bahan_baku_id,
          qty_kecil: 0,
          jumlah_laporan: 0,
          alasan_list: [],
        }
        existing.qty_kecil += Math.abs(w.qty) * f
        existing.jumlah_laporan += 1
        if (w.reason) existing.alasan_list!.push(w.reason)
        wasteAgg.set(w.bahan_baku_id, existing)
      }
    }

    // Surat Jalan relevan untuk sesi ini (dalam jendela + 6 jam setelah cutoff, atau masih terbuka sebelum cutoff)
    const sjBukti: SuratJalanBuktiHq[] = []
    for (const sj of sjRows) {
      if (sj.items.length === 0) continue
      const sjMs = Date.parse(sj.created_at)
      const verifAt = ((sj as any).verif_gudang_at as string | null) ?? null
      const verifMs = verifAt ? Date.parse(verifAt) : null
      const isTerbuka = [
        'draft',
        'pending',
        'dikirim',
        'dikirim_lengkap',
        'in_transit',
        'menunggu_verifikasi',
        'diterima_sebagian',
      ].includes(sj.status.toLowerCase())
      const createdInRange = sjMs > startMs - 24 * 3600 * 1000 && sjMs <= afterWindowMs
      const verifInRange = verifMs !== null && verifMs > startMs - 24 * 3600 * 1000 && verifMs <= afterWindowMs
      if (!createdInRange && !verifInRange && !(isTerbuka && sjMs <= afterWindowMs)) continue

      const effMs = verifMs ?? sjMs
      for (const it of sj.items) {
        const f = bahanMap[it.bahan_baku_id]?.faktor_tampilan || 1
        sjBukti.push({
          id: sj.id,
          document_number: sj.document_number,
          outlet_tujuan: sj.outlet_tujuan,
          status: sj.status,
          created_at: sj.created_at,
          verif_gudang_at: verifAt,
          bahan_baku_id: it.bahan_baku_id,
          qty_dikirim_kecil: it.qty_dikirim * f,
          qty_terima_kecil: it.qty_terima !== null ? it.qty_terima * f : null,
          resolusi_selisih: it.resolusi_selisih ?? null,
          setelah_opname: effMs > cutoffMs,
        })
      }
    }

    // PO relevan untuk sesi ini (maksimal 14 hari sebelum cutoff agar PO basi berbulan lalu tidak ikut)
    const poFreshMinMs = cutoffMs - 14 * 86400 * 1000
    const poBukti: PoBuktiHq[] = []
    for (const po of poRows) {
      if (po.items.length === 0) continue
      const poMs = Date.parse(po.created_at)
      const updMs = po.updated_at ? Date.parse(po.updated_at) : poMs
      const isTerbuka = ['draft', 'dikirim_ke_supplier', 'sebagian_diterima'].includes(
        po.status.toLowerCase(),
      )
      const inRange = (poMs > startMs - 48 * 3600 * 1000 && poMs <= afterWindowMs) || (updMs > startMs && updMs <= afterWindowMs)
      if (!inRange && !(isTerbuka && poMs >= poFreshMinMs && poMs <= afterWindowMs)) continue

      for (const it of po.items) {
        const f = bahanMap[it.bahan_baku_id]?.faktor_tampilan || 1
        poBukti.push({
          id: po.id,
          nomor_po: po.nomor_po,
          supplier_nama: po.supplier_nama,
          status: po.status,
          tanggal_po: po.tanggal_po,
          bahan_baku_id: it.bahan_baku_id,
          qty_pesan_kecil: it.qty_pesan * f,
          qty_terima_kecil: it.qty_terima * f,
          terima_setelah_opname: updMs > cutoffMs && it.qty_terima > 0,
        })
      }
    }

    // Retur outlet belum diterima dalam 14 hari terakhir sebelum cutoff
    const returBukti: ReturBuktiHq[] = []
    for (const r of returRows) {
      if (r.items.length === 0) continue
      const rMs = Date.parse(r.created_at)
      if (rMs < poFreshMinMs || rMs > afterWindowMs) continue
      for (const it of r.items) {
        const f = bahanMap[it.bahan_baku_id]?.faktor_tampilan || 1
        returBukti.push({
          id: r.id,
          nomor_retur: r.nomor_retur,
          outlet_asal: r.outlet_asal,
          status: r.status,
          created_at: r.created_at,
          bahan_baku_id: it.bahan_baku_id,
          qty_klaim_kecil: it.qty_klaim * f,
        })
      }
    }

    // Adjustment manual di jendela (start, cutoff]
    const adjBukti: AdjustmentBuktiHq[] = adjRows
      .filter((a) => {
        const ms = Date.parse(a.created_at)
        return ms > startMs && ms <= cutoffMs
      })
      .map((a) => ({
        id: a.id,
        created_at: a.created_at,
        bahan_baku_id: a.bahan_baku_id,
        qty_kecil: a.qty,
        catatan: a.catatan,
      }))

    const diagnosaPerBahan = analisaSelisihOpnameHq({
      items: rawItems.map((it) => ({
        bahan_baku_id: it.bahan_baku_id,
        qty_fisik: it.qty_fisik,
        qty_system: Number(it.qty_system || 0),
        selisih: Number(it.selisih || 0),
        flagged: Boolean(it.flagged),
        catatan: it.catatan,
      })),
      bahanMap,
      opname_cutoff_at: win.cutoff,
      pasanganSubstitusi,
      prevOpnameItems,
      wastePending: Array.from(wasteAgg.values()),
      suratJalan: sjBukti,
      purchaseOrders: poBukti,
      returPending: returBukti,
      adjustments: adjBukti,
    })

    let totalCounted = 0
    let totalPas = 0
    let totalSelisih = 0
    let totalKritis = 0
    let totalSelisihRp = 0
    let totalLossRp = 0
    let totalSurplusRp = 0

    const mappedItems: OpnameHqItemReport[] = rawItems.map((it) => {
      const b = bahanMap[it.bahan_baku_id]
      const hargaRow = hargaMap.get(it.bahan_baku_id)
      const hargaMaster = hargaRow?.harga_beli || 0
      const kemasanQty = Number(b?.faktor_tampilan) || Number(hargaRow?.kemasan_qty) || 1
      const unitPriceKecil = kemasanQty > 0 ? hargaMaster / kemasanQty : hargaMaster

      const qtySystem = Number(it.qty_system || 0)
      const qtyFisik = it.qty_fisik !== null && it.qty_fisik !== undefined ? Number(it.qty_fisik) : null
      const selisih = Number(it.selisih || 0)
      const isFlagged =
        qtyFisik !== null &&
        (b ? isSelisihFlagged(selisih, qtySystem, b.satuan, b.satuan_kecil, b.nama) : Boolean(it.flagged))
      const selisihRp = qtyFisik !== null ? Math.round(selisih * unitPriceKecil) : 0

      if (qtyFisik !== null) {
        totalCounted++
        if (Math.abs(selisih) <= 0.01) {
          totalPas++
        } else {
          totalSelisih++
          if (isFlagged) totalKritis++
          totalSelisihRp += selisihRp
          if (selisihRp < 0) totalLossRp += selisihRp
          if (selisihRp > 0) totalSurplusRp += selisihRp
        }
      }

      return {
        id: it.id,
        bahan_baku_id: it.bahan_baku_id,
        nama: b?.nama || `Bahan ${it.bahan_baku_id.slice(0, 8)}`,
        kategori: b?.kategori || 'LAINNYA',
        satuan: b?.satuan || '',
        satuan_tengah: b?.satuan_tengah ?? null,
        faktor_tengah: b?.faktor_tengah ?? null,
        satuan_kecil: b?.satuan_kecil ?? null,
        faktor_tampilan: b?.faktor_tampilan ?? null,
        qty_system: qtySystem,
        qty_fisik: qtyFisik,
        selisih,
        flagged: isFlagged,
        catatan: it.catatan ?? null,
        harga_beli_master: hargaMaster,
        unit_price_kecil: unitPriceKecil,
        selisih_rp: selisihRp,
        kemungkinan: diagnosaPerBahan[it.bahan_baku_id] ?? [],
      }
    })

    reportById.set(s.id, {
      id: s.id,
      outlet_id: s.outlet_id,
      outlet_name: outletName,
      tanggal: s.tanggal,
      tipe: s.tipe,
      status: s.status,
      created_at: s.created_at,
      updated_at: s.updated_at,
      notes: s.notes,
      approval_notes: s.approval_notes,
      petugas_nama: s.outlet_staff?.name ?? null,
      periode_awal_iso: win.start,
      periode_akhir_iso: win.cutoff,
      total_counted: totalCounted,
      total_pas: totalPas,
      total_selisih: totalSelisih,
      total_kritis: totalKritis,
      total_selisih_rp: totalSelisihRp,
      total_loss_rp: totalLossRp,
      total_surplus_rp: totalSurplusRp,
      items: mappedItems,
    })
  }

  return rawSessions.map((s) => reportById.get(s.id)!).filter(Boolean)
}

/**
 * Ambil analisa kemungkinan selisih + data lengkap PDF untuk SATU sesi opname Gudang Pusat (HQ).
 */
export async function fetchAnalisaOpnameHqAction(
  opnameId: string,
): Promise<{ data: OpnameHqSessionReport | null; error: string | null }> {
  try {
    const { serviceClient } = await requireHqReportAuth()

    const { data: opData, error: opErr } = await serviceClient
      .from('opname')
      .select(
        'id, outlet_id, tanggal, tipe, status, created_at, updated_at, notes, approval_notes, outlet_staff!opname_created_by_fkey(name), opname_item(id, bahan_baku_id, qty_fisik, qty_system, selisih, flagged, catatan)',
      )
      .eq('id', opnameId)
      .maybeSingle()

    if (opErr) return { data: null, error: opErr.message }
    if (!opData) return { data: null, error: 'Data opname tidak ditemukan' }
    if (opData.outlet_id !== GUDANG_PUSAT_ID) {
      return { data: null, error: 'Analisa kemungkinan selisih & PDF ini saat ini khusus untuk Gudang Pusat (HQ)' }
    }

    const reports = await buildHqSessionReports(serviceClient, [opData as unknown as RawOpnameRow])
    return { data: reports[0] ?? null, error: null }
  } catch (e: any) {
    return { data: null, error: e?.message || 'Gagal memuat analisa opname HQ' }
  }
}

/**
 * Ambil rekap multi-sesi + analisa kemungkinan selisih untuk Export PDF periode Gudang Pusat (HQ).
 */
export async function fetchRekapOpnameHqPdfAction(params: {
  startDate: string
  endDate: string
  statusFilter: string
  searchTerm?: string
  periodeLabel: string
}): Promise<{ data: OpnameHqRekapReport | null; error: string | null }> {
  try {
    const { serviceClient } = await requireHqReportAuth()

    let query = serviceClient
      .from('opname')
      .select(
        'id, outlet_id, tanggal, tipe, status, created_at, updated_at, notes, approval_notes, outlet_staff!opname_created_by_fkey(name), opname_item(id, bahan_baku_id, qty_fisik, qty_system, selisih, flagged, catatan)',
      )
      .eq('outlet_id', GUDANG_PUSAT_ID)
      .gte('tanggal', params.startDate)
      .lte('tanggal', params.endDate)
      .order('tanggal', { ascending: false })
      .order('created_at', { ascending: false })

    if (params.statusFilter && params.statusFilter !== 'all') {
      query = query.eq('status', params.statusFilter)
    }

    const { data, error } = await query
    if (error) return { data: null, error: error.message }

    let rawRows = (data ?? []) as unknown as RawOpnameRow[]

    // Terapkan filter pencarian teks bila user sedang mengetik di kotak cari
    const q = (params.searchTerm || '').trim().toLowerCase()
    if (q) {
      rawRows = rawRows.filter((o) => {
        const formatted = new Date(o.tanggal).toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
        return (
          o.tanggal.toLowerCase().includes(q) ||
          o.tipe.toLowerCase().includes(q) ||
          formatted.toLowerCase().includes(q) ||
          (o.notes || '').toLowerCase().includes(q) ||
          (o.outlet_staff?.name || '').toLowerCase().includes(q)
        )
      })
    }

    const sessions = await buildHqSessionReports(serviceClient, rawRows)

    const totals = sessions.reduce(
      (acc, s) => {
        acc.total_sesi += 1
        acc.total_item_dihitung += s.total_counted
        acc.total_item_berselisih += s.total_selisih
        acc.total_item_kritis += s.total_kritis
        acc.total_selisih_rp += s.total_selisih_rp
        acc.total_loss_rp += s.total_loss_rp
        acc.total_surplus_rp += s.total_surplus_rp
        return acc
      },
      {
        total_sesi: 0,
        total_item_dihitung: 0,
        total_item_berselisih: 0,
        total_item_kritis: 0,
        total_selisih_rp: 0,
        total_loss_rp: 0,
        total_surplus_rp: 0,
      },
    )

    const outletName = sessions[0]?.outlet_name || 'GUDANG PUSAT (HQ)'

    return {
      data: {
        outlet_id: GUDANG_PUSAT_ID,
        outlet_name: outletName,
        start_date: params.startDate,
        end_date: params.endDate,
        periode_label: params.periodeLabel,
        status_filter: params.statusFilter || 'all',
        sessions,
        totals,
      },
      error: null,
    }
  } catch (e: any) {
    return { data: null, error: e?.message || 'Gagal memuat rekap PDF opname HQ' }
  }
}
