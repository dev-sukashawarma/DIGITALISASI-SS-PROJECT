'use server'

import { requireRole } from '@/lib/authz'
import { getServiceSupabase } from '@/lib/supabase-service'
import {
  hitungRentangPeriodeWib,
  type BahanPerluDibeliRaw,
  type PeriodePerluDibeli,
} from '@/lib/purchase/suggestion'

const GUDANG_PUSAT_ID = 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b90'
const KATEGORI_NON_OPNAME = new Set(['ASET', 'PERLENGKAPAN'])
const NAMA_NON_OPNAME = new Set(['PRINTER THERMAL', 'ID CARD'])
const SJ_STATUS_DIABAIKAN = new Set(['draft', 'dibatalkan', 'cancelled'])
const SJ_STATUS_IN_TRANSIT = new Set(['pending', 'dikirim', 'dikirim_lengkap', 'in_transit', 'menunggu_verifikasi'])
const INTERNAL_ADJUSTMENT_NOTE_RE =
  /(^penyesuaian stok:|koreksi|kesalahan input|salah input|belum opname|opname|matang|mateng|baru masak|reorder|pengembalian selisih|surat jalan|\btest\b)/i

const PERAN_PERLU_DIBELI = [
  'admin_finance',
  'purchasing',
  'kitchen',
  'admin',
  'owner',
  'spv',
  'regional_manager',
]

export interface PerluDibeliHqPayload {
  preset: PeriodePerluDibeli
  start_date: string
  end_date: string
  jumlah_hari: number
  periode_label: string
  items: BahanPerluDibeliRaw[]
}

function tanggalHariIniWib(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function isBahanAktifOpname(b: {
  nama?: string | null
  kategori?: string | null
  is_active?: boolean | null
}): boolean {
  if (b.is_active === false) return false
  const kat = String(b.kategori || '').trim().toUpperCase()
  const nama = String(b.nama || '').trim().toUpperCase()
  if (KATEGORI_NON_OPNAME.has(kat)) return false
  if (NAMA_NON_OPNAME.has(nama)) return false
  return true
}

function isInboundAdjustment(row: {
  tipe?: string | null
  qty?: number | null
  catatan?: string | null
  ref_order_id?: string | null
  ref_waste_id?: string | null
  ref_opname_id?: string | null
  ref_shipment_id?: string | null
}): boolean {
  if (row.tipe !== 'adjustment' || Number(row.qty || 0) <= 0) return false
  if (row.ref_order_id || row.ref_waste_id || row.ref_opname_id || row.ref_shipment_id) return false
  if (INTERNAL_ADJUSTMENT_NOTE_RE.test(String(row.catatan || '').trim())) return false
  return true
}

async function fetchAllRange<T>(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  pageSize = 1000,
  maxPages = 20,
): Promise<T[]> {
  const all: T[] = []
  for (let page = 0; page < maxPages; page++) {
    const from = page * pageSize
    const to = from + pageSize - 1
    const { data, error } = await buildQuery(from, to)
    if (error) throw new Error(error.message)
    const batch = data ?? []
    all.push(...batch)
    if (batch.length < pageSize) break
  }
  return all
}

const bulat2 = (n: number) => Math.round(n * 100) / 100

/**
 * Ambil data mentah bahan baku Gudang Pusat (HQ) untuk halaman Perlu Dibeli & Dashboard Finance/Purchasing.
 * Sumber data & rumus 100% selaras dengan Siklus & Audit Gudang HQ di apps/stok.
 */
export async function fetchPerluDibeliHqAction(
  preset: PeriodePerluDibeli = 'bulan_ini',
): Promise<{ data: PerluDibeliHqPayload | null; error: string | null }> {
  try {
    await requireRole(PERAN_PERLU_DIBELI)
    const service = getServiceSupabase()

    const todayWib = tanggalHariIniWib()
    const rentang = hitungRentangPeriodeWib(preset, todayWib)
    const startIso = `${rentang.startDate}T00:00:00+07:00`
    const endIso = `${rentang.endDate}T23:59:59.999+07:00`

    // 1. Master bahan, harga, threshold HQ, saldo HQ, opname HQ finalized, PO terbuka & menunggu approval, PR menunggu
    const [bahanRes, hargaRes, thresholdRes, balanceRes, opnameRes, poOpenRes, prPendingRes] = await Promise.all([
      service
        .from('bahan_baku')
        .select(
          'id, nama, kategori, satuan, satuan_tengah, faktor_tengah, satuan_kecil, faktor_tampilan, is_active, default_reorder_point, threshold_type, threshold_persentase, stok_ideal',
        ),
      service.from('bahan_baku_harga').select('bahan_baku_id, harga_beli, kemasan_qty'),
      service
        .from('outlet_reorder_point')
        .select('bahan_baku_id, reorder_point, threshold_type, threshold_persentase, stok_ideal')
        .eq('outlet_id', GUDANG_PUSAT_ID),
      service
        .from('stok_balance')
        .select('bahan_baku_id, saldo, saldo_is_gram')
        .eq('outlet_id', GUDANG_PUSAT_ID),
      service
        .from('opname')
        .select('id, tanggal, created_at, updated_at, opname_item(bahan_baku_id, qty_fisik)')
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('status', 'finalized')
        .gte('tanggal', rentang.startDate)
        .lte('tanggal', rentang.endDate)
        .order('tanggal', { ascending: true })
        .order('created_at', { ascending: true }),
      service
        .from('purchase_order')
        .select('id, status, purchase_order_item(bahan_baku_id, qty_pesan, qty_terima)')
        .in('status', ['menunggu_approval_finance', 'dikirim_ke_supplier', 'sebagian_diterima'])
        .limit(500),
      service
        .from('permintaan_bahan')
        .select('id, permintaan_bahan_item(bahan_baku_id, qty_diminta)')
        .eq('status', 'menunggu')
        .limit(500),
    ])

    const batch1Err =
      bahanRes.error ||
      hargaRes.error ||
      thresholdRes.error ||
      balanceRes.error ||
      opnameRes.error ||
      poOpenRes.error ||
      prPendingRes.error
    if (batch1Err) return { data: null, error: batch1Err.message }

    // 2. Tarik ledger HQ & Surat Jalan periode berjalan (paginated agar tidak terpotong batas 1.000 baris)
    const [rawLedger, rawSj] = await Promise.all([
      fetchAllRange<any>((from, to) =>
        service
          .from('ledger_stok')
          .select(
            'id, bahan_baku_id, tipe, qty, catatan, ref_order_id, ref_waste_id, ref_opname_id, ref_terima_vendor_id, ref_shipment_id, created_at',
          )
          .eq('outlet_id', GUDANG_PUSAT_ID)
          .gte('created_at', startIso)
          .lte('created_at', endIso)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to),
      ),
      fetchAllRange<any>((from, to) =>
        service
          .from('surat_jalan')
          .select('id, status, created_at, surat_jalan_item(bahan_baku_id, qty_dikirim)')
          .gte('created_at', startIso)
          .lte('created_at', endIso)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to),
      ),
    ])

    // 3. Index master, harga & threshold Gudang Pusat (outlet_reorder_point + default_reorder_point)
    const hargaMap = new Map<string, number>()
    for (const h of (hargaRes.data ?? []) as any[]) {
      hargaMap.set(h.bahan_baku_id, Number(h.harga_beli) || 0)
    }

    const thresholdHqMap = new Map<
      string,
      {
        reorder_point: number | null
        threshold_type: string | null
        threshold_persentase: number | null
        stok_ideal: number | null
      }
    >()
    for (const t of (thresholdRes.data ?? []) as any[]) {
      thresholdHqMap.set(t.bahan_baku_id, {
        reorder_point: t.reorder_point !== null && t.reorder_point !== undefined ? Number(t.reorder_point) : null,
        threshold_type: t.threshold_type ?? null,
        threshold_persentase:
          t.threshold_persentase !== null && t.threshold_persentase !== undefined
            ? Number(t.threshold_persentase)
            : null,
        stok_ideal: t.stok_ideal !== null && t.stok_ideal !== undefined ? Number(t.stok_ideal) : null,
      })
    }

    const hitungThresholdMinBesar = (b: any): { nilai: number; isOverride: boolean } => {
      const orp = thresholdHqMap.get(b.id)
      const tipe = orp?.threshold_type || b.threshold_type || 'angka'
      const defaultRp = b.default_reorder_point !== null && b.default_reorder_point !== undefined
        ? Number(b.default_reorder_point)
        : 0
      const baseRp = orp?.reorder_point !== null && orp?.reorder_point !== undefined ? orp.reorder_point : defaultRp

      if (tipe === 'persentase') {
        const pct = orp?.threshold_persentase ?? (b.threshold_persentase !== null ? Number(b.threshold_persentase) : 20)
        const ideal = orp?.stok_ideal ?? (b.stok_ideal !== null ? Number(b.stok_ideal) : baseRp)
        return { nilai: bulat2(((Number(pct) || 20) / 100) * (Number(ideal) || 0)), isOverride: Boolean(orp) }
      }
      return { nilai: bulat2(Math.max(0, Number(baseRp) || 0)), isOverride: Boolean(orp) }
    }

    const bahanList = ((bahanRes.data ?? []) as any[]).filter(isBahanAktifOpname)
    const faktorMap = new Map<string, number>()
    for (const b of bahanList) {
      faktorMap.set(b.id, Number(b.faktor_tampilan) || 1)
    }

    // 4. Saldo live HQ & flag satuan gram
    const notGramSet = new Set<string>()
    const currentSaldoKecil = new Map<string, number>()
    for (const bal of (balanceRes.data ?? []) as any[]) {
      const f = faktorMap.get(bal.bahan_baku_id) || 1
      if (bal.saldo_is_gram === false) notGramSet.add(bal.bahan_baku_id)
      const rawSaldo = Number(bal.saldo) || 0
      currentSaldoKecil.set(bal.bahan_baku_id, bal.saldo_is_gram === false && f > 1 ? rawSaldo * f : rawSaldo)
    }

    const normHq = (bahanId: string, raw: number | string | null | undefined) => {
      const n = Number(raw) || 0
      if (!notGramSet.has(bahanId)) return n
      const f = faktorMap.get(bahanId) || 1
      return f > 1 ? n * f : n
    }

    // 5. Opname penutup terakhir HQ (tanggal + timestamp cutoff)
    const fisikPenutup = new Map<string, { qtyKecil: number; tanggal: string; cutoffMs: number }>()
    for (const op of (opnameRes.data ?? []) as any[]) {
      const tgl = String(op.tanggal).slice(0, 10)
      const cutoffMs = Date.parse(String(op.updated_at || op.created_at || ''))
      for (const it of (op.opname_item ?? []) as any[]) {
        if (it.qty_fisik === null || it.qty_fisik === undefined) continue
        fisikPenutup.set(it.bahan_baku_id, {
          qtyKecil: Number(it.qty_fisik),
          tanggal: tgl,
          cutoffMs,
        })
      }
    }

    // 6. Agregasi ledger HQ (keluarLain, pakaiPos, mutasi pasca opname terakhir)
    const ledAgg = new Map<string, { keluarLain: number; pakaiPos: number; pascaNetto: number }>()
    const getLed = (bId: string) => {
      let a = ledAgg.get(bId)
      if (!a) {
        a = { keluarLain: 0, pakaiPos: 0, pascaNetto: 0 }
        ledAgg.set(bId, a)
      }
      return a
    }

    for (const r of rawLedger) {
      const tipe = String(r.tipe || '')
      if (tipe === 'opname_selisih') continue
      const qty = normHq(r.bahan_baku_id, r.qty)
      if (qty === 0) continue

      const a = getLed(r.bahan_baku_id)
      let delta = 0
      const isOrder = Boolean(r.ref_order_id) && (tipe === 'pemakaian' || tipe === 'adjustment')
      if (isOrder) {
        a.pakaiPos += -qty
        delta = qty
      } else if (tipe === 'pemakaian') {
        a.pakaiPos += Math.abs(qty)
        delta = -Math.abs(qty)
      } else if (tipe === 'waste') {
        delta = -Math.abs(qty)
      } else if (tipe === 'rejected_kiriman' && r.ref_terima_vendor_id) {
        delta = -Math.abs(qty)
      } else if (
        tipe === 'pembelian_supplier' ||
        tipe === 'terima_kiriman' ||
        tipe === 'transfer_masuk' ||
        tipe === 'terima_retur_outlet' ||
        isInboundAdjustment({
          tipe,
          qty,
          catatan: r.catatan,
          ref_order_id: r.ref_order_id,
          ref_waste_id: r.ref_waste_id,
          ref_opname_id: r.ref_opname_id,
          ref_shipment_id: r.ref_shipment_id,
        })
      ) {
        delta = Math.abs(qty)
      } else if (tipe === 'transfer_keluar' || tipe === 'retur_ke_vendor' || tipe === 'retur_ke_pusat') {
        a.keluarLain += Math.abs(qty)
        delta = -Math.abs(qty)
      } else {
        delta = qty
      }

      const opInfo = fisikPenutup.get(r.bahan_baku_id)
      if (opInfo && Number.isFinite(opInfo.cutoffMs)) {
        const rMs = Date.parse(r.created_at)
        if (Number.isFinite(rMs) && rMs > opInfo.cutoffMs) {
          a.pascaNetto += delta
        }
      }
    }

    // 7. Agregasi Surat Jalan aktif (abaikan draft & dibatalkan)
    const sjByBahan = new Map<string, { kirimKecil: number; inTransitKecil: number }>()
    for (const sj of rawSj) {
      const status = String(sj.status || '').toLowerCase().trim()
      if (SJ_STATUS_DIABAIKAN.has(status)) continue
      const isTransit = SJ_STATUS_IN_TRANSIT.has(status)
      for (const it of (sj.surat_jalan_item ?? []) as any[]) {
        const f = faktorMap.get(it.bahan_baku_id) || 1
        const kirim = Math.max(0, Number(it.qty_dikirim) || 0) * f
        if (kirim <= 0) continue
        const cur = sjByBahan.get(it.bahan_baku_id) ?? { kirimKecil: 0, inTransitKecil: 0 }
        cur.kirimKecil += kirim
        if (isTransit) cur.inTransitKecil += kirim
        sjByBahan.set(it.bahan_baku_id, cur)
      }
    }

    // 8. PO terbuka (dikirim_ke_supplier / sebagian_diterima) & PO menunggu approval finance
    const poBerjalanBesar = new Map<string, number>()
    const poApprovalBesar = new Map<string, number>()
    for (const po of (poOpenRes.data ?? []) as any[]) {
      const st = String(po.status || '').toLowerCase()
      for (const it of (po.purchase_order_item ?? []) as any[]) {
        if (!it.bahan_baku_id) continue
        const sisa = Math.max(0, (Number(it.qty_pesan) || 0) - (Number(it.qty_terima) || 0))
        if (sisa <= 0.001) continue
        if (st === 'menunggu_approval_finance') {
          poApprovalBesar.set(it.bahan_baku_id, (poApprovalBesar.get(it.bahan_baku_id) ?? 0) + sisa)
        } else {
          poBerjalanBesar.set(it.bahan_baku_id, (poBerjalanBesar.get(it.bahan_baku_id) ?? 0) + sisa)
        }
      }
    }

    // 9. Permintaan cabang menunggu (informasi tambahan)
    const prPendingBesar = new Map<string, number>()
    for (const pr of (prPendingRes.data ?? []) as any[]) {
      for (const it of (pr.permintaan_bahan_item ?? []) as any[]) {
        if (!it.bahan_baku_id) continue
        const q = Math.max(0, Number(it.qty_diminta) || 0)
        if (q <= 0) continue
        prPendingBesar.set(it.bahan_baku_id, (prPendingBesar.get(it.bahan_baku_id) ?? 0) + q)
      }
    }

    // 10. Susun daftar BahanPerluDibeliRaw (satuan besar)
    const items: BahanPerluDibeliRaw[] = []
    for (const b of bahanList) {
      const f = faktorMap.get(b.id) || 1
      const opInfo = fisikPenutup.get(b.id)
      const led = ledAgg.get(b.id)
      const sj = sjByBahan.get(b.id)

      const stokHqKecil = opInfo
        ? opInfo.qtyKecil + (led?.pascaNetto ?? 0)
        : (currentSaldoKecil.get(b.id) ?? 0)
      const keluarHqKecil = Math.max(
        sj?.kirimKecil ?? 0,
        (led?.keluarLain ?? 0) + Math.max(0, led?.pakaiPos ?? 0),
      )
      const inTransitKecil = sj?.inTransitKecil ?? 0

      const stokHqBesar = bulat2(stokHqKecil / f)
      const inTransitBesar = bulat2(inTransitKecil / f)
      const keluarHqBesar = bulat2(keluarHqKecil / f)
      const rataKeluarHarianBesar = bulat2(keluarHqBesar / rentang.jumlahHari)
      const poOpen = bulat2(poBerjalanBesar.get(b.id) ?? 0)
      const poAppr = bulat2(poApprovalBesar.get(b.id) ?? 0)
      const prPend = bulat2(prPendingBesar.get(b.id) ?? 0)

      const thresholdInfo = hitungThresholdMinBesar(b)

      const adaAktivitas =
        Math.abs(stokHqBesar) > 0.01 ||
        keluarHqBesar > 0.01 ||
        inTransitBesar > 0.01 ||
        poOpen > 0.01 ||
        poAppr > 0.01 ||
        prPend > 0.01 ||
        (thresholdInfo.isOverride && thresholdInfo.nilai > 0)
      if (!adaAktivitas) continue

      items.push({
        bahan_baku_id: b.id,
        nama: String(b.nama || ''),
        kategori: String(b.kategori || 'LAINNYA'),
        satuan: String(b.satuan || ''),
        satuan_tengah: b.satuan_tengah ?? null,
        faktor_tengah: b.faktor_tengah ? Number(b.faktor_tengah) : null,
        satuan_kecil: b.satuan_kecil ?? null,
        faktor_tampilan: b.faktor_tampilan ? Number(b.faktor_tampilan) : null,
        harga_beli_master: hargaMap.get(b.id) ?? 0,
        stok_hq_besar: stokHqBesar,
        threshold_min_besar: thresholdInfo.nilai,
        is_threshold_hq_override: thresholdInfo.isOverride,
        in_transit_besar: inTransitBesar,
        keluar_hq_besar: keluarHqBesar,
        rata_keluar_harian_besar: rataKeluarHarianBesar,
        po_berjalan_besar: poOpen,
        po_menunggu_approval_besar: poAppr,
        permintaan_pending_besar: prPend,
        ada_opname_hq: Boolean(opInfo),
        tanggal_opname_terakhir: opInfo?.tanggal ?? null,
      })
    }

    return {
      data: {
        preset,
        start_date: rentang.startDate,
        end_date: rentang.endDate,
        jumlah_hari: rentang.jumlahHari,
        periode_label: rentang.label,
        items,
      },
      error: null,
    }
  } catch (e: any) {
    return {
      data: null,
      error: e?.message || 'Gagal memuat rekomendasi bahan baku Perlu Dibeli',
    }
  }
}
