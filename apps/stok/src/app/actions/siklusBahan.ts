'use server'

import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { isBahanOpname } from '@/lib/stok/opnameScope'
import { batasHariWIB } from '@/lib/stok/jendelaRentangOpname'
import { fetchAllPagesKeyset } from '@/lib/stok/jurnal/keyset'
import { isMutasiOrder } from '@/lib/stok/mutasiOrder'
import { isInboundAdjustment } from '@/lib/stok/klasifikasiMutasi'
import {
  hitungSiklusBahan,
  type BahanMasterSiklus,
  type LedgerBarisSiklus,
  type PoMasukPeriodeRow,
  type PoTerbukaRow,
  type SiklusBahanItem,
  type SiklusBahanTotals,
  type SuratJalanSiklusRow,
} from '@/lib/stok/siklusBahan'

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

async function requireSiklusAuth() {
  const authedClient = await getAuthedClient()
  const userId = await getVerifiedUserId(authedClient)
  if (!userId) throw new Error('Unauthorized: Sesi login tidak ditemukan')

  const serviceClient = makeServiceClient()
  const { data: staff, error: staffError } = await serviceClient
    .from('outlet_staff')
    .select('id, role, status, name')
    .eq('id', userId)
    .maybeSingle()

  if (staffError) throw new Error(staffError.message)
  if (!staff || staff.status !== 'active') throw new Error('Unauthorized: Akun staff tidak aktif')
  if (!canViewJurnalMutasi(staff.role)) {
    throw new Error('Forbidden: Halaman Siklus & Audit Gudang HQ khusus untuk Manajemen Pusat')
  }

  return { staff, serviceClient }
}

function geserHariYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10)
}

function hitungJumlahHari(startDate: string, endDate: string): number {
  const ms = Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)
  if (!Number.isFinite(ms) || ms < 0) return 1
  return Math.max(1, Math.floor(ms / 86400000) + 1)
}

export interface SiklusOutletOption {
  id: string
  name: string
  is_hq: boolean
}

export interface SiklusBahanReport {
  start_date: string
  end_date: string
  periode_label: string
  jumlah_hari: number
  scope_outlet_id: string // Dikunci ke GUDANG_PUSAT_ID
  scope_label: string
  target_hari_buffer: number
  outlets: SiklusOutletOption[]
  items: SiklusBahanItem[]
  totals: SiklusBahanTotals
}

export interface DetailPoMasukItem {
  id: string
  nomor_po: string
  supplier_nama: string
  tanggal_po: string
  status: string
  qty_pesan_kecil: number
  qty_terima_kecil: number
  harga_terima_besar: number | null
  nilai_faktur_rp: number
}

export interface DetailDropShipItem {
  id: string
  tanggal_terima: string
  outlet_nama: string
  supplier_nama: string
  qty_kecil: number
  catatan: string | null
}

export interface DetailSjItem {
  id: string
  document_number: string
  outlet_tujuan: string
  created_at: string
  status: string
  qty_dikirim_kecil: number
  qty_terima_kecil: number | null
  selisih_kecil: number
}

export interface DetailMenuPosItem {
  menu_item_name: string
  total_porsi: number
  qty_per_porsi_kecil: number
  total_pemakaian_kecil: number
}

export interface DetailPosisiOutletItem {
  outlet_id: string
  outlet_nama: string
  is_hq: boolean
  saldo_awal_qty: number
  masuk_qty: number
  keluar_pakai_qty: number
  waste_qty: number
  stok_teoritis_qty: number
  stok_fisik_qty: number | null
  selisih_qty: number
  selisih_rp: number
  tanggal_opname_terakhir: string | null
  opname_id_terakhir: string | null
}

export interface SiklusBahanDetailResponse {
  bahan_baku_id: string
  po_list: DetailPoMasukItem[]
  dropship_list: DetailDropShipItem[]
  sj_list: DetailSjItem[]
  menu_pos_list: DetailMenuPosItem[]
  posisi_outlet: DetailPosisiOutletItem[]
}

/**
 * Ambil rekap Siklus & Audit Bahan KHUSUS GUDANG PUSAT (HQ):
 * PO Vendor -> Stok Gudang HQ -> Kirim Surat Jalan ke Outlet -> Sisa Stok HQ & Saran PO.
 * (Audit per outlet ritel ditangani di halaman Jurnal & Rekonsiliasi.)
 */
export async function fetchSiklusBahanAction(params: {
  startDate: string
  endDate: string
  periodeLabel: string
  scopeOutletId?: string
  targetHariBuffer?: number
}): Promise<{ data: SiklusBahanReport | null; error: string | null }> {
  try {
    const { serviceClient } = await requireSiklusAuth()
    const { startDate, endDate, periodeLabel } = params
    const targetHariBuffer = Math.max(1, params.targetHariBuffer ?? 7)
    const jumlahHari = hitungJumlahHari(startDate, endDate)

    const startIso = batasHariWIB(startDate).awalIso
    const endIso = batasHariWIB(endDate).akhirIso
    const hMinus1 = geserHariYmd(startDate, -1)

    // 1. Master bahan baku, harga, saldo HQ, & opname HQ finalized (H-1 .. endDate)
    const [hqRes, bahanRes, hargaRes, balanceRes, opnameRes] = await Promise.all([
      serviceClient.from('outlets').select('id, name').eq('id', GUDANG_PUSAT_ID).maybeSingle(),
      serviceClient
        .from('bahan_baku')
        .select('id, nama, kategori, satuan, satuan_tengah, faktor_tengah, satuan_kecil, faktor_tampilan, is_active'),
      serviceClient.from('bahan_baku_harga').select('bahan_baku_id, harga_beli, kemasan_qty'),
      serviceClient
        .from('stok_balance')
        .select('outlet_id, bahan_baku_id, saldo, saldo_is_gram')
        .eq('outlet_id', GUDANG_PUSAT_ID),
      serviceClient
        .from('opname')
        .select('id, outlet_id, tanggal, created_at, updated_at, opname_item(bahan_baku_id, qty_fisik)')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('status', 'finalized')
        .gte('tanggal', hMinus1)
        .lte('tanggal', endDate)
        .order('tanggal', { ascending: true })
        .order('created_at', { ascending: true }),
    ])

    if (bahanRes.error) return { data: null, error: bahanRes.error.message }

    const hqName = hqRes.data?.name || 'GUDANG PUSAT (HQ)'
    const outletOptions: SiklusOutletOption[] = [{ id: GUDANG_PUSAT_ID, name: hqName, is_hq: true }]

    const hargaMap = new Map<string, { harga_beli: number; kemasan_qty: number }>()
    for (const h of hargaRes.data ?? []) {
      hargaMap.set(h.bahan_baku_id, {
        harga_beli: Number(h.harga_beli) || 0,
        kemasan_qty: Number(h.kemasan_qty) || 0,
      })
    }

    const bahanList: BahanMasterSiklus[] = []
    const faktorMap = new Map<string, number>()
    for (const b of (bahanRes.data ?? []) as any[]) {
      if (!isBahanOpname(b)) continue
      const h = hargaMap.get(b.id)
      const hargaMaster = h?.harga_beli || 0
      const faktorTampilan = b.faktor_tampilan ? Number(b.faktor_tampilan) : null
      const kemasanQty = faktorTampilan || h?.kemasan_qty || 1
      const unitPriceKecil = kemasanQty > 0 ? hargaMaster / kemasanQty : hargaMaster
      faktorMap.set(b.id, faktorTampilan || 1)
      bahanList.push({
        id: b.id,
        nama: b.nama,
        kategori: b.kategori,
        satuan: b.satuan,
        satuan_tengah: b.satuan_tengah ?? null,
        faktor_tengah: b.faktor_tengah ? Number(b.faktor_tengah) : null,
        satuan_kecil: b.satuan_kecil ?? null,
        faktor_tampilan: faktorTampilan,
        harga_beli_master: hargaMaster,
        unit_price_kecil: unitPriceKecil,
      })
    }

    const notGramOB = new Set<string>()
    const currentBalanceMap = new Map<string, number>()
    for (const bal of (balanceRes.data ?? []) as any[]) {
      const k = `${bal.outlet_id}|${bal.bahan_baku_id}`
      if (bal.saldo_is_gram === false) notGramOB.add(k)
      const f = faktorMap.get(bal.bahan_baku_id) || 1
      const rawSaldo = Number(bal.saldo) || 0
      currentBalanceMap.set(k, bal.saldo_is_gram === false && f > 1 ? rawSaldo * f : rawSaldo)
    }

    const normalizeOB = (outletId: string, bahanId: string, raw: number | string | null | undefined) => {
      const n = Number(raw) || 0
      if (!notGramOB.has(`${outletId}|${bahanId}`)) return n
      const f = faktorMap.get(bahanId) || 1
      return f > 1 ? n * f : n
    }

    // 2. Tarik ledger HQ + PO masuk + PO terbuka + Surat Jalan keluar HQ secara paralel
    const [rawLedger, poPeriodeRes, poTerbukaRes, sjRes] = await Promise.all([
      fetchAllPagesKeyset<any>(
        () =>
          serviceClient
            .from('ledger_stok')
            .select(
              'id, outlet_id, bahan_baku_id, tipe, qty, saldo_sebelum, saldo_sesudah, catatan, ref_order_id, ref_waste_id, ref_opname_id, ref_terima_vendor_id, created_at',
            )
            .eq('outlet_id', GUDANG_PUSAT_ID)
            .gte('created_at', startIso)
            .lte('created_at', endIso)
            .order('created_at', { ascending: true })
            .order('id', { ascending: true }),
        ['created_at', 'id'],
        'asc',
      ),
      serviceClient
        .from('purchase_order')
        .select(
          'id, status, tanggal_po, purchase_order_item(bahan_baku_id, qty_pesan, qty_terima, harga_terima, harga_pesan)',
        )
        .in('status', ['diterima_lengkap', 'sebagian_diterima'])
        .gte('tanggal_po', startDate)
        .lte('tanggal_po', endDate)
        .limit(500),
      serviceClient
        .from('purchase_order')
        .select('id, status, purchase_order_item(bahan_baku_id, qty_pesan, qty_terima)')
        .in('status', ['dikirim_ke_supplier', 'sebagian_diterima'])
        .limit(300),
      serviceClient
        .from('surat_jalan')
        .select('id, outlet_id, status, created_at, surat_jalan_item(bahan_baku_id, qty_dikirim, qty_terima)')
        .gte('created_at', startIso)
        .lte('created_at', endIso)
        .limit(1000),
    ])

    const ledgerRows: LedgerBarisSiklus[] = rawLedger.map((r) => ({
      id: r.id,
      outlet_id: r.outlet_id,
      bahan_baku_id: r.bahan_baku_id,
      tipe: r.tipe,
      qty: normalizeOB(r.outlet_id, r.bahan_baku_id, r.qty),
      catatan: r.catatan ?? null,
      ref_order_id: r.ref_order_id ?? null,
      ref_waste_id: r.ref_waste_id ?? null,
      ref_opname_id: r.ref_opname_id ?? null,
      ref_terima_vendor_id: r.ref_terima_vendor_id ?? null,
      created_at: r.created_at,
    }))

    // 3. Saldo Awal & Fisik Penutup Gudang HQ
    const saldoAwalMap = new Map<string, number>()
    const fisikPenutupMap = new Map<string, number>()

    for (const op of (opnameRes.data ?? []) as any[]) {
      const tgl = String(op.tanggal).slice(0, 10)
      for (const it of (op.opname_item ?? []) as any[]) {
        if (it.qty_fisik === null || it.qty_fisik === undefined) continue
        const k = `${GUDANG_PUSAT_ID}|${it.bahan_baku_id}`
        if (tgl === hMinus1) {
          saldoAwalMap.set(k, Number(it.qty_fisik))
        } else if (tgl >= startDate && tgl <= endDate) {
          fisikPenutupMap.set(k, Number(it.qty_fisik))
        }
      }
    }

    for (const r of rawLedger) {
      const k = `${GUDANG_PUSAT_ID}|${r.bahan_baku_id}`
      if (!saldoAwalMap.has(k) && r.saldo_sebelum !== null && r.saldo_sebelum !== undefined) {
        saldoAwalMap.set(k, normalizeOB(GUDANG_PUSAT_ID, r.bahan_baku_id, r.saldo_sebelum))
      }
    }

    for (const b of bahanList) {
      const k = `${GUDANG_PUSAT_ID}|${b.id}`
      if (!saldoAwalMap.has(k) && currentBalanceMap.has(k)) {
        saldoAwalMap.set(k, currentBalanceMap.get(k)!)
      }
    }

    // 4. PO masuk, PO terbuka, dan Surat Jalan keluar HQ
    const poMasukRows: PoMasukPeriodeRow[] = []
    for (const po of (poPeriodeRes.data ?? []) as any[]) {
      for (const it of (po.purchase_order_item ?? []) as any[]) {
        const qtyTerimaBesar = Math.max(0, Number(it.qty_terima) || 0)
        if (qtyTerimaBesar <= 0) continue
        const f = faktorMap.get(it.bahan_baku_id) || 1
        const hargaFaktur =
          Number(it.harga_terima) || Number(it.harga_pesan) || hargaMap.get(it.bahan_baku_id)?.harga_beli || 0
        poMasukRows.push({
          bahan_baku_id: it.bahan_baku_id,
          qty_terima_kecil: qtyTerimaBesar * f,
          nilai_faktur_rp: Math.round(qtyTerimaBesar * hargaFaktur),
        })
      }
    }

    const poTerbukaRows: PoTerbukaRow[] = []
    for (const po of (poTerbukaRes.data ?? []) as any[]) {
      for (const it of (po.purchase_order_item ?? []) as any[]) {
        const sisaBesar = Math.max(0, (Number(it.qty_pesan) || 0) - (Number(it.qty_terima) || 0))
        if (sisaBesar <= 0.001) continue
        const f = faktorMap.get(it.bahan_baku_id) || 1
        poTerbukaRows.push({
          bahan_baku_id: it.bahan_baku_id,
          sisa_belum_terima_kecil: sisaBesar * f,
        })
      }
    }

    const suratJalanRows: SuratJalanSiklusRow[] = []
    for (const sj of (sjRes.data ?? []) as any[]) {
      for (const it of (sj.surat_jalan_item ?? []) as any[]) {
        const f = faktorMap.get(it.bahan_baku_id) || 1
        suratJalanRows.push({
          bahan_baku_id: it.bahan_baku_id,
          status: String(sj.status || ''),
          qty_dikirim_kecil: (Number(it.qty_dikirim) || 0) * f,
          qty_terima_kecil:
            it.qty_terima !== null && it.qty_terima !== undefined ? Number(it.qty_terima) * f : null,
        })
      }
    }

    const { items, totals } = hitungSiklusBahan({
      hqOutletId: GUDANG_PUSAT_ID,
      retailOutletIds: [],
      jumlahHariPeriode: jumlahHari,
      targetHariBuffer,
      bahanList,
      saldoAwalMap,
      fisikPenutupMap,
      ledgerRows,
      poMasukRows,
      poTerbukaRows,
      dropShipRows: [],
      suratJalanRows,
    })

    return {
      data: {
        start_date: startDate,
        end_date: endDate,
        periode_label: periodeLabel,
        jumlah_hari: jumlahHari,
        scope_outlet_id: GUDANG_PUSAT_ID,
        scope_label: hqName,
        target_hari_buffer: targetHariBuffer,
        outlets: outletOptions,
        items,
        totals,
      },
      error: null,
    }
  } catch (e: any) {
    return { data: null, error: e?.message || 'Gagal memuat laporan Siklus & Audit Gudang HQ' }
  }
}

/**
 * Lazy-loaded drill-down khusus Gudang Pusat (HQ) untuk 1 bahan baku:
 * Posisi Gudang HQ, PO Masuk/Terbuka, dan Pengiriman Surat Jalan ke Outlet.
 */
export async function fetchDetailSiklusBahanAction(params: {
  bahanBakuId: string
  startDate: string
  endDate: string
  scopeOutletId?: string
}): Promise<{ data: SiklusBahanDetailResponse | null; error: string | null }> {
  try {
    const { serviceClient } = await requireSiklusAuth()
    const { bahanBakuId, startDate, endDate } = params
    const startIso = batasHariWIB(startDate).awalIso
    const endIso = batasHariWIB(endDate).akhirIso
    const hMinus1 = geserHariYmd(startDate, -1)

    const [bahanRes, hargaRes, hqRes, balanceRes, poItemsRes, sjItemsRes, opnameRes] = await Promise.all([
      serviceClient.from('bahan_baku').select('id, faktor_tampilan').eq('id', bahanBakuId).maybeSingle(),
      serviceClient
        .from('bahan_baku_harga')
        .select('harga_beli, kemasan_qty')
        .eq('bahan_baku_id', bahanBakuId)
        .maybeSingle(),
      serviceClient.from('outlets').select('id, name').eq('id', GUDANG_PUSAT_ID).maybeSingle(),
      serviceClient
        .from('stok_balance')
        .select('outlet_id, saldo, saldo_is_gram')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('bahan_baku_id', bahanBakuId)
        .maybeSingle(),
      serviceClient
        .from('purchase_order_item')
        .select(
          'id, qty_pesan, qty_terima, harga_terima, harga_pesan, purchase_order!inner(id, nomor_po, supplier_nama, tanggal_po, status)',
        )
        .eq('bahan_baku_id', bahanBakuId)
        .gte('purchase_order.tanggal_po', geserHariYmd(startDate, -30))
        .lte('purchase_order.tanggal_po', endDate)
        .limit(60),
      serviceClient
        .from('surat_jalan_item')
        .select(
          'id, qty_dikirim, qty_terima, surat_jalan!inner(id, document_number, outlet_id, status, created_at, outlets(name))',
        )
        .eq('bahan_baku_id', bahanBakuId)
        .gte('surat_jalan.created_at', startIso)
        .lte('surat_jalan.created_at', endIso)
        .limit(100),
      serviceClient
        .from('opname')
        .select('id, outlet_id, tanggal, created_at, opname_item!inner(bahan_baku_id, qty_fisik)')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('status', 'finalized')
        .eq('opname_item.bahan_baku_id', bahanBakuId)
        .gte('tanggal', hMinus1)
        .lte('tanggal', endDate)
        .order('tanggal', { ascending: true }),
    ])

    const faktor = Number(bahanRes.data?.faktor_tampilan) || Number(hargaRes.data?.kemasan_qty) || 1
    const hargaMaster = Number(hargaRes.data?.harga_beli) || 0
    const unitPriceKecil = faktor > 0 ? hargaMaster / faktor : hargaMaster
    const hqName = hqRes.data?.name || 'GUDANG PUSAT (HQ)'

    // 1. Blok PO
    const poList: DetailPoMasukItem[] = ((poItemsRes.data ?? []) as any[])
      .map((row) => {
        const po = row.purchase_order
        const qtyPesan = Number(row.qty_pesan) || 0
        const qtyTerima = Number(row.qty_terima) || 0
        const hargaTerima = row.harga_terima !== null ? Number(row.harga_terima) : null
        const hEfektif = hargaTerima ?? (Number(row.harga_pesan) || hargaMaster)
        return {
          id: po.id,
          nomor_po: po.nomor_po || `PO-${String(po.id).slice(0, 8).toUpperCase()}`,
          supplier_nama: po.supplier_nama || 'Supplier',
          tanggal_po: po.tanggal_po || '-',
          status: String(po.status || ''),
          qty_pesan_kecil: qtyPesan * faktor,
          qty_terima_kecil: qtyTerima * faktor,
          harga_terima_besar: hargaTerima,
          nilai_faktur_rp: Math.round(qtyTerima * hEfektif),
        }
      })
      .filter((p) => {
        const isOpen = ['dikirim_ke_supplier', 'sebagian_diterima'].includes(p.status.toLowerCase())
        return isOpen || (p.tanggal_po >= startDate && p.tanggal_po <= endDate)
      })
      .sort((a, b) => b.tanggal_po.localeCompare(a.tanggal_po))

    // 2. Blok Surat Jalan HQ -> Outlet
    const sjList: DetailSjItem[] = ((sjItemsRes.data ?? []) as any[])
      .map((row) => {
        const sj = row.surat_jalan
        const kirim = (Number(row.qty_dikirim) || 0) * faktor
        const terima =
          row.qty_terima !== null && row.qty_terima !== undefined ? Number(row.qty_terima) * faktor : null
        return {
          id: sj.id,
          document_number: sj.document_number || `SJ-${String(sj.id).slice(0, 8).toUpperCase()}`,
          outlet_tujuan: sj.outlets?.name || 'Outlet',
          created_at: sj.created_at,
          status: String(sj.status || ''),
          qty_dikirim_kecil: kirim,
          qty_terima_kecil: terima,
          selisih_kecil: terima !== null ? terima - kirim : 0,
        }
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at))

    // 3. Posisi Stok & Opname Gudang HQ
    const isNotGram = balanceRes.data?.saldo_is_gram === false
    const rawCurrentSaldo = Number(balanceRes.data?.saldo) || 0
    const currentSaldoHq = isNotGram && faktor > 1 ? rawCurrentSaldo * faktor : rawCurrentSaldo
    const normHq = (val: number | string | null | undefined) => {
      const n = Number(val) || 0
      return isNotGram && faktor > 1 ? n * faktor : n
    }

    const ledgerItemRows = await fetchAllPagesKeyset<any>(
      () =>
        serviceClient
          .from('ledger_stok')
          .select('id, outlet_id, tipe, qty, saldo_sebelum, ref_order_id, ref_terima_vendor_id, catatan, created_at')
          .eq('bahan_baku_id', bahanBakuId)
          .eq('outlet_id', GUDANG_PUSAT_ID)
          .gte('created_at', startIso)
          .lte('created_at', endIso)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
      ['created_at', 'id'],
      'asc',
    )

    let awalHq: number | null = null
    let fisikInfo: { qty: number; tanggal: string; opnameId: string } | null = null
    for (const op of (opnameRes.data ?? []) as any[]) {
      const it = (op.opname_item ?? [])[0]
      if (!it || it.qty_fisik === null || it.qty_fisik === undefined) continue
      const tgl = String(op.tanggal).slice(0, 10)
      if (tgl === hMinus1) {
        awalHq = Number(it.qty_fisik)
      } else if (tgl >= startDate && tgl <= endDate) {
        fisikInfo = { qty: Number(it.qty_fisik), tanggal: tgl, opnameId: op.id }
      }
    }

    let masuk = 0
    let keluarPakai = 0
    let waste = 0
    let adj = 0
    for (const r of ledgerItemRows) {
      if (awalHq === null && r.saldo_sebelum !== null && r.saldo_sebelum !== undefined) {
        awalHq = normHq(r.saldo_sebelum)
      }
      if (r.tipe === 'opname_selisih') continue
      const q = normHq(r.qty)
      if (isMutasiOrder({ tipe: r.tipe, ref_order_id: r.ref_order_id })) {
        keluarPakai += -q
      } else if (
        r.tipe === 'pemakaian' ||
        r.tipe === 'transfer_keluar' ||
        r.tipe === 'retur_ke_vendor' ||
        r.tipe === 'retur_ke_pusat'
      ) {
        keluarPakai += Math.abs(q)
      } else if (r.tipe === 'waste') {
        waste += Math.abs(q)
      } else if (
        r.tipe === 'pembelian_supplier' ||
        r.tipe === 'terima_kiriman' ||
        r.tipe === 'transfer_masuk' ||
        r.tipe === 'terima_retur_outlet' ||
        isInboundAdjustment({ tipe: r.tipe, qty: q, catatan: r.catatan, ref_order_id: r.ref_order_id })
      ) {
        masuk += Math.abs(q)
      } else {
        adj += q
      }
    }

    const awalFinal = awalHq !== null ? awalHq : currentSaldoHq
    const teoritis = Math.round((awalFinal + masuk - keluarPakai - waste + adj) * 100) / 100
    const fisik = fisikInfo ? fisikInfo.qty : null
    const selisih = fisik !== null ? Math.round((fisik - teoritis) * 100) / 100 : 0

    const posisiOutlet: DetailPosisiOutletItem[] = [
      {
        outlet_id: GUDANG_PUSAT_ID,
        outlet_nama: hqName,
        is_hq: true,
        saldo_awal_qty: Math.round(awalFinal * 100) / 100,
        masuk_qty: Math.round(masuk * 100) / 100,
        keluar_pakai_qty: Math.round(keluarPakai * 100) / 100,
        waste_qty: Math.round(waste * 100) / 100,
        stok_teoritis_qty: teoritis,
        stok_fisik_qty: fisik,
        selisih_qty: selisih,
        selisih_rp: Math.round(selisih * unitPriceKecil),
        tanggal_opname_terakhir: fisikInfo?.tanggal ?? null,
        opname_id_terakhir: fisikInfo?.opnameId ?? null,
      },
    ]

    return {
      data: {
        bahan_baku_id: bahanBakuId,
        po_list: poList,
        dropship_list: [],
        sj_list: sjList,
        menu_pos_list: [],
        posisi_outlet: posisiOutlet,
      },
      error: null,
    }
  } catch (e: any) {
    return { data: null, error: e?.message || 'Gagal memuat detail siklus bahan' }
  }
}
