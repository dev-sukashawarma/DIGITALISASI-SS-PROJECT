'use server'

import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { isBahanOpname } from '@/lib/stok/opnameScope'
import { batasHariWIB } from '@/lib/stok/jendelaRentangOpname'
import { fetchAllPagesKeyset } from '@/lib/stok/jurnal/keyset'
import { buatPenentuSkala, type TransisiSkala } from '@/lib/stok/jurnal/skalaBaris'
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
import {
  hitungKepatuhanOpnameHq,
  hitungRekapResolusiSj,
  type SiklusHqInsights,
  type SjItemResolusiInput,
} from '@/lib/stok/siklusHqInsights'
import { tanggalHariIniWIB } from '@/lib/stok/periodeOpname'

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

export interface SupplierOptionSiklus {
  id: string
  nama: string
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
  hq_insights?: SiklusHqInsights
  suppliers?: SupplierOptionSiklus[]
}

export interface DetailPoMasukItem {
  id: string
  nomor_po: string
  supplier_id?: string | null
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
  resolusi_selisih?: string | null
}

export interface DetailVendorSiklusItem {
  vendor_id: string | null
  vendor_nama: string
  saldo_saat_ini_kecil: number | null
  jumlah_po: number
  total_terima_kecil: number
  harga_terakhir_besar: number | null
  rata_harga_besar: number | null
  tanggal_po_terakhir: string | null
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
  stok_akhir_qty?: number
  mutasi_pasca_opname_qty?: number
  selisih_qty: number
  selisih_rp: number
  tanggal_opname_terakhir: string | null
  opname_id_terakhir: string | null
  waktu_opname_terakhir?: string | null
  sumber_awal_label?: string | null
  rentang_masuk_label?: string | null
  rentang_keluar_label?: string | null
}

export interface SiklusBahanDetailResponse {
  bahan_baku_id: string
  po_list: DetailPoMasukItem[]
  dropship_list: DetailDropShipItem[]
  sj_list: DetailSjItem[]
  vendor_breakdown: DetailVendorSiklusItem[]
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
    const todayWib = tanggalHariIniWIB()
    // Clamp tanggal akhir ke hari ini WIB agar "Bulan Ini" pada tgl 3 membagi burn-rate dengan 3 hari, bukan 31 hari.
    const effectiveEndDate = endDate > todayWib ? todayWib : endDate
    const jumlahHari = effectiveEndDate < startDate ? 1 : hitungJumlahHari(startDate, effectiveEndDate)
    const isHistorical = endDate < todayWib

    const startIso = batasHariWIB(startDate).awalIso
    const endIso = batasHariWIB(endDate).akhirIso
    const hMinus1 = geserHariYmd(startDate, -1)

    // 1. Master bahan baku, harga, saldo HQ, & opname HQ finalized (H-1 .. endDate)
    const [hqRes, bahanRes, hargaRes, balanceRes, opnameRes, transisiRes] = await Promise.all([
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
        .select('id, outlet_id, tanggal, created_at, updated_at, opname_item(bahan_baku_id, qty_fisik, selisih)')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('status', 'finalized')
        .gte('tanggal', hMinus1)
        .lte('tanggal', endDate)
        .order('tanggal', { ascending: true })
        .order('created_at', { ascending: true }),
      // Skala per BARIS ledger (lihat lib/stok/jurnal/skalaBaris). Satu outlet: < 1000 baris.
      serviceClient.rpc('transisi_skala_ledger', { p_outlet_ids: [GUDANG_PUSAT_ID] }),
    ])

    const batch1Err = bahanRes.error || hargaRes.error || balanceRes.error || opnameRes.error || transisiRes.error
    if (batch1Err) return { data: null, error: batch1Err.message }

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

    const currentBalanceMap = new Map<string, number>()
    for (const bal of (balanceRes.data ?? []) as any[]) {
      const k = `${bal.outlet_id}|${bal.bahan_baku_id}`
      const f = faktorMap.get(bal.bahan_baku_id) || 1
      const rawSaldo = Number(bal.saldo) || 0
      currentBalanceMap.set(k, bal.saldo_is_gram === false && f > 1 ? rawSaldo * f : rawSaldo)
    }

    // Baris ledger dinormalisasi menurut waktunya (sebelum opname_selisih pertama = satuan
    // besar), bukan status skala hari ini. kolom 'sebelum' = saldo_sebelum.
    const skala = buatPenentuSkala((transisiRes.data ?? []) as TransisiSkala[])
    const normalizeOB = (
      outletId: string,
      bahanId: string,
      raw: number | string | null | undefined,
      createdAt: string | null | undefined,
      kolom: 'qty' | 'sebelum' = 'qty',
    ) => {
      const n = Number(raw) || 0
      const besar =
        kolom === 'sebelum'
          ? skala.saldoSebelumSkalaBesar(outletId, bahanId, createdAt)
          : skala.barisSkalaBesar(outletId, bahanId, createdAt)
      if (!besar) return n
      const f = faktorMap.get(bahanId) || 1
      return f > 1 ? n * f : n
    }

    // 2. Tarik ledger HQ + PO masuk + PO terbuka + Surat Jalan keluar HQ + antrean tindak lanjut + supplier aktif
    const poWindowStart = geserHariYmd(startDate, -30)
    const [rawLedger, poPeriodeRes, poTerbukaRes, rawSj, sjTindakLanjutRes, suppliersRes] = await Promise.all([
      fetchAllPagesKeyset<any>(
        () =>
          serviceClient
            .from('ledger_stok')
            .select(
              'id, outlet_id, bahan_baku_id, tipe, qty, saldo_sebelum, saldo_sesudah, catatan, ref_order_id, ref_waste_id, ref_opname_id, ref_terima_vendor_id, ref_shipment_id, created_at',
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
          'id, status, tanggal_po, updated_at, purchase_order_item(bahan_baku_id, qty_pesan, qty_terima, harga_terima, harga_pesan)',
        )
        .in('status', ['diterima_lengkap', 'sebagian_diterima'])
        .gte('tanggal_po', poWindowStart)
        .or(`and(tanggal_po.gte.${startDate},tanggal_po.lte.${endDate}),and(updated_at.gte.${startIso},updated_at.lte.${endIso})`)
        .limit(500),
      serviceClient
        .from('purchase_order')
        .select('id, status, tanggal_estimasi_tiba, purchase_order_item(bahan_baku_id, qty_pesan, qty_terima)')
        .in('status', ['dikirim_ke_supplier', 'sebagian_diterima'])
        .limit(300),
      fetchAllPagesKeyset<any>(
        () =>
          serviceClient
            .from('surat_jalan')
            .select(
              'id, outlet_id, status, created_at, surat_jalan_item(bahan_baku_id, qty_dikirim, qty_terima, resolusi_selisih)',
            )
            .gte('created_at', startIso)
            .lte('created_at', endIso)
            .order('created_at', { ascending: true })
            .order('id', { ascending: true }),
        ['created_at', 'id'],
        'asc',
      ),
      serviceClient
        .from('surat_jalan')
        .select('id, status')
        .in('status', ['diterima_sebagian', 'diterima_lengkap'])
        .limit(500),
      serviceClient.from('supplier').select('id, nama').eq('is_active', true).order('nama'),
    ])

    const batch2Err = poPeriodeRes.error || poTerbukaRes.error || sjTindakLanjutRes.error || suppliersRes.error
    if (batch2Err) return { data: null, error: batch2Err.message }

    const ledgerRows: LedgerBarisSiklus[] = rawLedger.map((r) => ({
      id: r.id,
      outlet_id: r.outlet_id,
      bahan_baku_id: r.bahan_baku_id,
      tipe: r.tipe,
      qty: normalizeOB(r.outlet_id, r.bahan_baku_id, r.qty, r.created_at),
      catatan: r.catatan ?? null,
      ref_order_id: r.ref_order_id ?? null,
      ref_waste_id: r.ref_waste_id ?? null,
      ref_opname_id: r.ref_opname_id ?? null,
      ref_terima_vendor_id: r.ref_terima_vendor_id ?? null,
      ref_shipment_id: r.ref_shipment_id ?? null,
      created_at: r.created_at,
    }))

    // 3. Saldo Awal & Fisik Penutup Gudang HQ (+ cutoff ISO opname terakhir agar mutasi pasca opname tidak jadi selisih semu)
    const saldoAwalMap = new Map<string, number>()
    const fisikPenutupMap = new Map<string, number>()
    const fisikPenutupCutoffMap = new Map<string, string>()

    for (const op of (opnameRes.data ?? []) as any[]) {
      const tgl = String(op.tanggal).slice(0, 10)
      const cutoffIso = String(op.updated_at || op.created_at || '')
      for (const it of (op.opname_item ?? []) as any[]) {
        if (it.qty_fisik === null || it.qty_fisik === undefined) continue
        const k = `${GUDANG_PUSAT_ID}|${it.bahan_baku_id}`
        if (tgl === hMinus1) {
          saldoAwalMap.set(k, Number(it.qty_fisik))
        } else if (tgl >= startDate && tgl <= endDate) {
          fisikPenutupMap.set(k, Number(it.qty_fisik))
          if (cutoffIso) fisikPenutupCutoffMap.set(k, cutoffIso)
        }
      }
    }

    for (const r of rawLedger) {
      const k = `${GUDANG_PUSAT_ID}|${r.bahan_baku_id}`
      if (!saldoAwalMap.has(k) && r.saldo_sebelum !== null && r.saldo_sebelum !== undefined) {
        saldoAwalMap.set(k, normalizeOB(GUDANG_PUSAT_ID, r.bahan_baku_id, r.saldo_sebelum, r.created_at, 'sebelum'))
      }
    }

    if (!isHistorical) {
      for (const b of bahanList) {
        const k = `${GUDANG_PUSAT_ID}|${b.id}`
        if (!saldoAwalMap.has(k) && currentBalanceMap.has(k)) {
          saldoAwalMap.set(k, currentBalanceMap.get(k)!)
        }
      }
    } else {
      // Periode historis: jangan bocorkan saldo live hari ini untuk bahan pasif; cari saldo_sesudah terakhir sebelum startIso.
      const missingBahanIds = bahanList
        .filter((b) => !saldoAwalMap.has(`${GUDANG_PUSAT_ID}|${b.id}`))
        .map((b) => b.id)
      if (missingBahanIds.length > 0) {
        const { data: prevLed, error: prevLedErr } = await serviceClient
          .from('ledger_stok')
          .select('bahan_baku_id, saldo_sesudah, created_at')
          .eq('outlet_id', GUDANG_PUSAT_ID)
          .in('bahan_baku_id', missingBahanIds)
          .lt('created_at', startIso)
          .order('created_at', { ascending: false })
          .limit(Math.min(2000, missingBahanIds.length * 10))
        if (prevLedErr) return { data: null, error: prevLedErr.message }
        for (const row of (prevLed ?? []) as any[]) {
          const k = `${GUDANG_PUSAT_ID}|${row.bahan_baku_id}`
          if (!saldoAwalMap.has(k) && row.saldo_sesudah !== null && row.saldo_sesudah !== undefined) {
            saldoAwalMap.set(k, normalizeOB(GUDANG_PUSAT_ID, row.bahan_baku_id, row.saldo_sesudah, row.created_at))
          }
        }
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
    const resolusiInputs: SjItemResolusiInput[] = []
    const unitPriceByBahan = new Map<string, number>()
    const bahanInfoKepatuhan = new Map<string, { nama: string; satuan: string; faktor: number }>()
    for (const b of bahanList) {
      unitPriceByBahan.set(b.id, b.unit_price_kecil)
      bahanInfoKepatuhan.set(b.id, { nama: b.nama, satuan: b.satuan, faktor: b.faktor_tampilan || 1 })
    }

    for (const sj of rawSj as any[]) {
      const sjStatus = String(sj.status || '')
      for (const it of (sj.surat_jalan_item ?? []) as any[]) {
        const f = faktorMap.get(it.bahan_baku_id) || 1
        const kirimKecil = (Number(it.qty_dikirim) || 0) * f
        const terimaKecil =
          it.qty_terima !== null && it.qty_terima !== undefined ? Number(it.qty_terima) * f : null
        suratJalanRows.push({
          bahan_baku_id: it.bahan_baku_id,
          status: sjStatus,
          qty_dikirim_kecil: kirimKecil,
          qty_terima_kecil: terimaKecil,
          resolusi_selisih: it.resolusi_selisih ?? null,
        })
        resolusiInputs.push({
          status_sj: sjStatus,
          qty_dikirim_kecil: kirimKecil,
          qty_terima_kecil: terimaKecil,
          resolusi_selisih: it.resolusi_selisih ?? null,
          unit_price_kecil: unitPriceByBahan.get(it.bahan_baku_id) ?? 0,
        })
      }
    }

    // Hitung antrean tindak lanjut live + rekap resolusi SJ + kepatuhan opname HQ
    const sjPendingRows = (sjTindakLanjutRes.data ?? []) as Array<{ id: string; status: string }>
    const sjSelisihBelumResolusi = sjPendingRows.filter((s) => s.status === 'diterima_sebagian').length
    const sjTibaBelumVerif = sjPendingRows.filter((s) => s.status === 'diterima_lengkap').length
    const poOpenList = (poTerbukaRes.data ?? []) as Array<{ id: string; tanggal_estimasi_tiba?: string | null }>
    const poTerlambatCount = poOpenList.filter(
      (p) => p.tanggal_estimasi_tiba && String(p.tanggal_estimasi_tiba).slice(0, 10) < todayWib,
    ).length

    const sesiOpnamePeriode = ((opnameRes.data ?? []) as any[])
      .filter((op) => {
        const tgl = String(op.tanggal).slice(0, 10)
        return tgl >= startDate && tgl <= endDate
      })
      .map((op) => ({
        tanggal: String(op.tanggal).slice(0, 10),
        items: ((op.opname_item ?? []) as any[])
          .filter((it) => it.qty_fisik !== null && it.qty_fisik !== undefined)
          .map((it) => ({
            bahan_baku_id: it.bahan_baku_id as string,
            selisih_kecil: Number(it.selisih || 0),
          })),
      }))

    const hqInsights: SiklusHqInsights = {
      tindak_lanjut: {
        sj_selisih_belum_resolusi: sjSelisihBelumResolusi,
        sj_tiba_belum_verif: sjTibaBelumVerif,
        po_terbuka_count: poOpenList.length,
        po_terlambat_count: poTerlambatCount,
      },
      resolusi_sj_periode: hitungRekapResolusiSj(resolusiInputs),
      kepatuhan_opname: hitungKepatuhanOpnameHq({
        sesiDalamPeriode: sesiOpnamePeriode,
        totalHariPeriode: jumlahHari,
        bahanInfo: bahanInfoKepatuhan,
      }),
    }

    const suppliers: SupplierOptionSiklus[] = ((suppliersRes.data ?? []) as any[]).map((s) => ({
      id: s.id as string,
      nama: String(s.nama || ''),
    }))

    const { items, totals } = hitungSiklusBahan({
      hqOutletId: GUDANG_PUSAT_ID,
      retailOutletIds: [],
      jumlahHariPeriode: jumlahHari,
      targetHariBuffer,
      bahanList,
      saldoAwalMap,
      fisikPenutupMap,
      fisikPenutupCutoffMap,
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
        hq_insights: hqInsights,
        suppliers,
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
    const todayWib = tanggalHariIniWIB()
    const isHistorical = endDate < todayWib
    const startIso = batasHariWIB(startDate).awalIso
    const endIso = batasHariWIB(endDate).akhirIso
    const hMinus1 = geserHariYmd(startDate, -1)

    const [bahanRes, hargaRes, hqRes, balanceRes, poItemsRes, sjRes, opnameRes, vendorSaldoRes, transisiRes] = await Promise.all([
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
          'id, qty_pesan, qty_terima, harga_terima, harga_pesan, purchase_order!inner(id, nomor_po, supplier_id, supplier_nama, tanggal_po, status)',
        )
        .eq('bahan_baku_id', bahanBakuId)
        .gte('purchase_order.tanggal_po', geserHariYmd(startDate, -30))
        .lte('purchase_order.tanggal_po', endDate)
        .limit(100),
      serviceClient
        .from('surat_jalan')
        .select(
          'id, document_number, outlet_id, status, created_at, outlets(name), surat_jalan_item!inner(id, bahan_baku_id, qty_dikirim, qty_terima, resolusi_selisih)',
        )
        .eq('surat_jalan_item.bahan_baku_id', bahanBakuId)
        .gte('created_at', startIso)
        .lte('created_at', endIso)
        .order('created_at', { ascending: false })
        .limit(500),
      serviceClient
        .from('opname')
        .select('id, outlet_id, tanggal, created_at, updated_at, opname_item!inner(bahan_baku_id, qty_fisik)')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('status', 'finalized')
        .eq('opname_item.bahan_baku_id', bahanBakuId)
        .gte('tanggal', hMinus1)
        .lte('tanggal', endDate)
        .order('tanggal', { ascending: true })
        .order('created_at', { ascending: true }),
      serviceClient.rpc('saldo_vendor_gudang', { p_bahan_ids: [bahanBakuId] }),
      serviceClient.rpc('transisi_skala_ledger', { p_outlet_ids: [GUDANG_PUSAT_ID], p_bahan_ids: [bahanBakuId] }),
    ])

    const detailErr =
      bahanRes.error || hargaRes.error || balanceRes.error || poItemsRes.error || sjRes.error || opnameRes.error
    if (detailErr) return { data: null, error: detailErr.message }

    // Selaraskan faktor konversi qty dengan fetchSiklusBahanAction (selalu faktor_tampilan || 1)
    const faktorTampilan = bahanRes.data?.faktor_tampilan ? Number(bahanRes.data.faktor_tampilan) : null
    const faktor = faktorTampilan || 1
    const kemasanQty = faktorTampilan || Number(hargaRes.data?.kemasan_qty) || 1
    const hargaMaster = Number(hargaRes.data?.harga_beli) || 0
    const unitPriceKecil = kemasanQty > 0 ? hargaMaster / kemasanQty : hargaMaster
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
          supplier_id: po.supplier_id ?? null,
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

    // 2. Blok Surat Jalan HQ -> Outlet (gabungkan bila ada beberapa baris vendor pada 1 SJ)
    const sjList: DetailSjItem[] = []
    for (const sj of (sjRes.data ?? []) as any[]) {
      const items = (sj.surat_jalan_item ?? []) as any[]
      for (const row of items) {
        const kirim = (Number(row.qty_dikirim) || 0) * faktor
        const terima =
          row.qty_terima !== null && row.qty_terima !== undefined ? Number(row.qty_terima) * faktor : null
        sjList.push({
          id: sj.id,
          document_number: sj.document_number || `SJ-${String(sj.id).slice(0, 8).toUpperCase()}`,
          outlet_tujuan: sj.outlets?.name || 'Outlet',
          created_at: sj.created_at,
          status: String(sj.status || ''),
          qty_dikirim_kecil: kirim,
          qty_terima_kecil: terima,
          selisih_kecil: terima !== null ? terima - kirim : 0,
          resolusi_selisih: row.resolusi_selisih ?? null,
        })
      }
    }
    sjList.sort((a, b) => b.created_at.localeCompare(a.created_at))

    // 3. Posisi Stok & Opname Gudang HQ
    // Saldo hari ini memakai skala hari ini; baris ledger memakai skala menurut waktunya.
    const isNotGram = balanceRes.data?.saldo_is_gram === false
    const rawCurrentSaldo = Number(balanceRes.data?.saldo) || 0
    const currentSaldoHq = isNotGram && faktor > 1 ? rawCurrentSaldo * faktor : rawCurrentSaldo
    if (transisiRes.error) return { data: null, error: transisiRes.error.message }
    const skala = buatPenentuSkala((transisiRes.data ?? []) as TransisiSkala[])
    const normHq = (
      val: number | string | null | undefined,
      createdAt: string | null | undefined,
      kolom: 'qty' | 'sebelum' = 'qty',
    ) => {
      const n = Number(val) || 0
      const besar =
        kolom === 'sebelum'
          ? skala.saldoSebelumSkalaBesar(GUDANG_PUSAT_ID, bahanBakuId, createdAt)
          : skala.barisSkalaBesar(GUDANG_PUSAT_ID, bahanBakuId, createdAt)
      return besar && faktor > 1 ? n * faktor : n
    }

    const ledgerItemRows = await fetchAllPagesKeyset<any>(
      () =>
        serviceClient
          .from('ledger_stok')
          .select(
            'id, outlet_id, tipe, qty, saldo_sebelum, ref_order_id, ref_waste_id, ref_opname_id, ref_terima_vendor_id, ref_shipment_id, catatan, created_at',
          )
          .eq('bahan_baku_id', bahanBakuId)
          .eq('outlet_id', GUDANG_PUSAT_ID)
          .gte('created_at', startIso)
          .lte('created_at', endIso)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
      ['created_at', 'id'],
      'asc',
    )

    const BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
    const isoToWibYmd = (iso: string): string | null => {
      const ms = Date.parse(iso)
      if (!Number.isFinite(ms)) return null
      return new Date(ms + 7 * 3600000).toISOString().slice(0, 10)
    }
    const fmtYmdSingkat = (ymd: string): string => {
      const [, m, d] = ymd.split('-').map(Number)
      if (!m || !d) return ymd
      return `${String(d).padStart(2, '0')} ${BULAN_ID[m - 1]}`
    }
    const fmtRentangYmd = (dates: string[]): string | null => {
      if (dates.length === 0) return null
      const sorted = [...new Set(dates)].sort()
      const first = sorted[0]
      const last = sorted[sorted.length - 1]
      if (first === last) return fmtYmdSingkat(first)
      const [fy, fm, fd] = first.split('-').map(Number)
      const [ly, lm, ld] = last.split('-').map(Number)
      if (fy === ly && fm === lm) {
        return `${String(fd).padStart(2, '0')}–${String(ld).padStart(2, '0')} ${BULAN_ID[lm - 1]}`
      }
      return `${fmtYmdSingkat(first)}–${fmtYmdSingkat(last)}`
    }

    let awalHq: number | null = null
    let awalDariOpnameHMinus1 = false
    let fisikInfo: { qty: number; tanggal: string; opnameId: string; cutoffIso: string } | null = null
    for (const op of (opnameRes.data ?? []) as any[]) {
      const it = (op.opname_item ?? [])[0]
      if (!it || it.qty_fisik === null || it.qty_fisik === undefined) continue
      const tgl = String(op.tanggal).slice(0, 10)
      if (tgl === hMinus1) {
        awalHq = Number(it.qty_fisik)
        awalDariOpnameHMinus1 = true
      } else if (tgl >= startDate && tgl <= endDate) {
        fisikInfo = {
          qty: Number(it.qty_fisik),
          tanggal: tgl,
          opnameId: op.id,
          cutoffIso: String(op.updated_at || op.created_at || ''),
        }
      }
    }

    const cutoffMs = fisikInfo?.cutoffIso ? Date.parse(fisikInfo.cutoffIso) : NaN
    let masuk = 0
    let keluarPakai = 0
    let waste = 0
    let adj = 0
    let pascaOpnameNetto = 0
    const masukDates: string[] = []
    const keluarDates: string[] = []
    for (const r of ledgerItemRows) {
      if (awalHq === null && r.saldo_sebelum !== null && r.saldo_sebelum !== undefined) {
        awalHq = normHq(r.saldo_sebelum, r.created_at, 'sebelum')
      }
      if (r.tipe === 'opname_selisih') continue
      const q = normHq(r.qty, r.created_at)
      const ymdWib = isoToWibYmd(r.created_at)
      let delta = 0
      if (isMutasiOrder({ tipe: r.tipe, ref_order_id: r.ref_order_id })) {
        keluarPakai += -q
        delta = q
        if (ymdWib && q < 0) keluarDates.push(ymdWib)
      } else if (
        r.tipe === 'pemakaian' ||
        r.tipe === 'transfer_keluar' ||
        r.tipe === 'retur_ke_vendor' ||
        r.tipe === 'retur_ke_pusat'
      ) {
        keluarPakai += Math.abs(q)
        delta = -Math.abs(q)
        if (ymdWib && Math.abs(q) > 0) keluarDates.push(ymdWib)
      } else if (r.tipe === 'waste') {
        waste += Math.abs(q)
        delta = -Math.abs(q)
      } else if (
        r.tipe === 'pembelian_supplier' ||
        r.tipe === 'terima_kiriman' ||
        r.tipe === 'transfer_masuk' ||
        r.tipe === 'terima_retur_outlet' ||
        isInboundAdjustment({
          tipe: r.tipe,
          qty: q,
          catatan: r.catatan,
          ref_order_id: r.ref_order_id,
          ref_waste_id: r.ref_waste_id,
          ref_opname_id: r.ref_opname_id,
          ref_shipment_id: r.ref_shipment_id,
        })
      ) {
        masuk += Math.abs(q)
        delta = Math.abs(q)
        if (ymdWib && Math.abs(q) > 0) masukDates.push(ymdWib)
      } else {
        adj += q
        delta = q
      }

      if (Number.isFinite(cutoffMs)) {
        const rMs = Date.parse(r.created_at)
        if (Number.isFinite(rMs) && rMs > cutoffMs) {
          pascaOpnameNetto += delta
        }
      }
    }

    if (awalHq === null && isHistorical) {
      const { data: prevOne } = await serviceClient
        .from('ledger_stok')
        .select('saldo_sesudah, created_at')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('bahan_baku_id', bahanBakuId)
        .lt('created_at', startIso)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (prevOne && prevOne.saldo_sesudah !== null && prevOne.saldo_sesudah !== undefined) {
        awalHq = normHq(prevOne.saldo_sesudah, prevOne.created_at)
      } else {
        awalHq = 0
      }
    }

    const awalFinal = awalHq !== null ? awalHq : currentSaldoHq
    const teoritis = Math.round((awalFinal + masuk - keluarPakai - waste + adj) * 100) / 100
    const pascaFinal = Math.round(pascaOpnameNetto * 100) / 100
    const fisik = fisikInfo ? fisikInfo.qty : null
    const teoritisSaatOpname = Math.round((teoritis - pascaFinal) * 100) / 100
    const selisih = fisik !== null ? Math.round((fisik - teoritisSaatOpname) * 100) / 100 : 0
    const stokAkhir = fisik !== null ? Math.round((fisik + pascaFinal) * 100) / 100 : teoritis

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
        stok_akhir_qty: stokAkhir,
        mutasi_pasca_opname_qty: pascaFinal,
        selisih_qty: selisih,
        selisih_rp: Math.round(selisih * unitPriceKecil),
        tanggal_opname_terakhir: fisikInfo?.tanggal ?? null,
        opname_id_terakhir: fisikInfo?.opnameId ?? null,
        waktu_opname_terakhir: fisikInfo?.cutoffIso || null,
        sumber_awal_label: awalDariOpnameHMinus1
          ? `Opname ${fmtYmdSingkat(hMinus1)}`
          : `Per ${fmtYmdSingkat(startDate)}`,
        rentang_masuk_label: fmtRentangYmd(masukDates),
        rentang_keluar_label: fmtRentangYmd(keluarDates),
      },
    ]

    // 4. Pecahan Stok & Perbandingan Harga per Vendor (Multi-Vendor HQ)
    const vendorMap = new Map<
      string,
      {
        vendor_id: string | null
        vendor_nama: string
        saldo_saat_ini_kecil: number | null
        jumlah_po: number
        total_terima_kecil: number
        sum_harga_x_qty: number
        qty_berharga_besar: number
        harga_terakhir_besar: number | null
        tanggal_po_terakhir: string | null
      }
    >()

    const normVendorKey = (id: string | null, nama: string) =>
      id ? `id:${id}` : `nm:${nama.trim().toUpperCase()}`

    for (const v of ((vendorSaldoRes.data ?? []) as Array<{
      vendor_id: string
      vendor_nama: string
      sisa: number | null
    }>)) {
      const k = normVendorKey(v.vendor_id, v.vendor_nama)
      // RPC saldo_vendor_gudang selalu mengembalikan `sisa` dalam SATUAN BESAR -> konversi ke satuan kecil (* faktor)
      const sisaKecil = (Number(v.sisa ?? 0) || 0) * faktor
      vendorMap.set(k, {
        vendor_id: v.vendor_id,
        vendor_nama: v.vendor_nama,
        saldo_saat_ini_kecil: Math.round(sisaKecil * 100) / 100,
        jumlah_po: 0,
        total_terima_kecil: 0,
        sum_harga_x_qty: 0,
        qty_berharga_besar: 0,
        harga_terakhir_besar: null,
        tanggal_po_terakhir: null,
      })
    }

    for (const po of poList) {
      if (po.status.toLowerCase() === 'dibatalkan') continue
      const kById = po.supplier_id ? normVendorKey(po.supplier_id, po.supplier_nama) : null
      const kByName = normVendorKey(null, po.supplier_nama)
      let entry = (kById && vendorMap.get(kById)) || vendorMap.get(kByName)
      if (!entry) {
        // Coba cocokkan nama terhadap entri saldo vendor yang sudah ada
        const targetNm = po.supplier_nama.trim().toUpperCase()
        for (const v of vendorMap.values()) {
          if (v.vendor_nama.trim().toUpperCase() === targetNm) {
            entry = v
            break
          }
        }
      }
      if (!entry) {
        const key = kById || kByName
        entry = {
          vendor_id: po.supplier_id ?? null,
          vendor_nama: po.supplier_nama,
          saldo_saat_ini_kecil: null,
          jumlah_po: 0,
          total_terima_kecil: 0,
          sum_harga_x_qty: 0,
          qty_berharga_besar: 0,
          harga_terakhir_besar: null,
          tanggal_po_terakhir: null,
        }
        vendorMap.set(key, entry)
      }
      entry.jumlah_po++
      entry.total_terima_kecil += po.qty_terima_kecil
      const qtyBesar = faktor > 0 ? po.qty_terima_kecil / faktor : po.qty_terima_kecil
      if (po.harga_terima_besar && po.harga_terima_besar > 0) {
        const bobot = qtyBesar > 0 ? qtyBesar : 1
        entry.sum_harga_x_qty += po.harga_terima_besar * bobot
        entry.qty_berharga_besar += bobot
        if (!entry.tanggal_po_terakhir || po.tanggal_po > entry.tanggal_po_terakhir) {
          entry.tanggal_po_terakhir = po.tanggal_po
          entry.harga_terakhir_besar = po.harga_terima_besar
        }
      } else if (!entry.tanggal_po_terakhir || po.tanggal_po > entry.tanggal_po_terakhir) {
        entry.tanggal_po_terakhir = po.tanggal_po
      }
    }

    const vendorBreakdown: DetailVendorSiklusItem[] = Array.from(vendorMap.values())
      .filter((v) => Math.abs(v.saldo_saat_ini_kecil ?? 0) > 0.01 || v.jumlah_po > 0)
      .map((v) => ({
        vendor_id: v.vendor_id,
        vendor_nama: v.vendor_nama,
        saldo_saat_ini_kecil: v.saldo_saat_ini_kecil,
        jumlah_po: v.jumlah_po,
        total_terima_kecil: Math.round(v.total_terima_kecil * 100) / 100,
        harga_terakhir_besar: v.harga_terakhir_besar,
        rata_harga_besar:
          v.qty_berharga_besar > 0 ? Math.round(v.sum_harga_x_qty / v.qty_berharga_besar) : null,
        tanggal_po_terakhir: v.tanggal_po_terakhir,
      }))
      .sort((a, b) => (b.saldo_saat_ini_kecil ?? -1) - (a.saldo_saat_ini_kecil ?? -1) || b.total_terima_kecil - a.total_terima_kecil)

    return {
      data: {
        bahan_baku_id: bahanBakuId,
        po_list: poList,
        dropship_list: [],
        sj_list: sjList,
        vendor_breakdown: vendorBreakdown,
        menu_pos_list: [],
        posisi_outlet: posisiOutlet,
      },
      error: null,
    }
  } catch (e: any) {
    return { data: null, error: e?.message || 'Gagal memuat detail siklus bahan' }
  }
}

/**
 * Buat Draft Purchase Order langsung dari rekomendasi tab "Harus PO Apa?" di Siklus Gudang (HQ).
 * Memanggil RPC resmi `create_purchase_order` dengan akun user yang sedang login.
 */
const PO_MANAGER_ROLES = new Set(['admin', 'owner', 'kitchen', 'purchasing', 'admin_finance', 'developer'])

export async function buatDraftPoDariSiklusAction(params: {
  supplierId: string | null
  supplierNama: string
  tanggalPo: string
  catatan: string | null
  items: Array<{
    bahan_baku_id: string
    qty_pesan: number
    harga_pesan: number
  }>
}): Promise<{ data: { id: string; nomor_po: string } | null; error: string | null }> {
  try {
    const { staff } = await requireSiklusAuth()
    if (!PO_MANAGER_ROLES.has(String(staff.role || '').toLowerCase())) {
      return {
        data: null,
        error: 'Akun Anda hanya memiliki akses lihat laporan. Pembuatan Draft PO khusus peran Purchasing / Kitchen / Finance / Admin / Owner.',
      }
    }
    const authedClient = await getAuthedClient()

    const supplierNama = params.supplierNama.trim()
    if (!supplierNama) {
      return { data: null, error: 'Nama supplier wajib dipilih atau diisi' }
    }
    const cleanItems = params.items
      .filter((it) => it.bahan_baku_id && Number(it.qty_pesan) > 0)
      .map((it) => ({
        bahan_baku_id: it.bahan_baku_id,
        qty_pesan: Math.round(Number(it.qty_pesan) * 100) / 100,
        harga_pesan: Math.max(0, Math.round(Number(it.harga_pesan) || 0)),
      }))

    if (cleanItems.length === 0) {
      return { data: null, error: 'Pilih minimal 1 bahan dengan qty PO lebih dari 0' }
    }

    const { data, error } = await authedClient.rpc('create_purchase_order', {
      p_supplier_id: params.supplierId || null,
      p_supplier_nama: supplierNama,
      p_tanggal_po: params.tanggalPo || tanggalHariIniWIB(),
      p_status: 'draft',
      p_catatan: params.catatan?.trim() || 'Dibuat dari rekomendasi Siklus Gudang (HQ)',
      p_items: cleanItems,
    })

    if (error) {
      return { data: null, error: error.message }
    }

    return {
      data: {
        id: String((data as any)?.id || ''),
        nomor_po: String((data as any)?.nomor_po || 'PO-DRAFT'),
      },
      error: null,
    }
  } catch (e: any) {
    return { data: null, error: e?.message || 'Gagal membuat Draft PO' }
  }
}
