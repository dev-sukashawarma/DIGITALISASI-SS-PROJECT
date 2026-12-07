'use server'

import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { createSupabaseServerClient, getVerifiedUserId } from '@suka/auth'
import { canViewJurnalMutasi } from '@/lib/stok/navAccess'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import { buatPenentuSkala, type TransisiSkala } from '@/lib/stok/jurnal/skalaBaris'
import { isBahanOpname } from '@/lib/stok/opnameScope'
import { ambilWaktuTutupOpname } from '@/lib/stok/waktuTutupOpname'
import { batasHariWIB, keMikrodetik } from '@/lib/stok/jendelaRentangOpname'
import { fetchAllPagesKeyset } from '@/lib/stok/jurnal/keyset'
import {
  analisaSelisihOpnameHq,
  type AdjustmentBuktiHq,
  type BahanInfoHq,
  type PoBuktiHq,
  type ReturBuktiHq,
  type SuratJalanBuktiHq,
  type WastePendingHq,
} from '@/lib/stok/diagnosaSelisihHq'
import {
  hitungMutasiBulananHq,
  type BahanMasterBulananHq,
  type LedgerBarisBulananHq,
  type MutasiBulananItemHq,
  type MutasiBulananTotalsHq,
  type SesiOpnameRingkasHq,
} from '@/lib/stok/mutasiBulananHq'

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

async function requireHqMutasiAuth() {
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
    throw new Error('Forbidden: Laporan Mutasi Bulanan HQ khusus untuk Manajemen Pusat')
  }

  return { staff, serviceClient }
}

export interface MutasiBulananCutoffInfo {
  start_date: string
  end_date: string
  periode_label: string
  start_iso: string
  end_iso: string
  sumber_awal: 'opname_h1' | 'saldo_ledger_awal'
  opname_awal: { id: string; tanggal: string; waktu_tutup: string } | null
  opname_penutup: { id: string; tanggal: string; tipe: string; waktu_tutup: string; petugas_nama: string | null } | null
  jumlah_sesi_final: number
}

export interface MutasiBulananHqReport {
  outlet_id: string
  outlet_name: string
  cutoff: MutasiBulananCutoffInfo
  items: MutasiBulananItemHq[]
  totals: MutasiBulananTotalsHq
}

function geserHariYmd(ymd: string, deltaHari: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + deltaHari))
  return dt.toISOString().slice(0, 10)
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

export async function fetchMutasiBulananHqAction(params: {
  startDate: string
  endDate: string
  periodeLabel: string
}): Promise<{ data: MutasiBulananHqReport | null; error: string | null }> {
  try {
    const { serviceClient } = await requireHqMutasiAuth()

    const { startDate, endDate, periodeLabel } = params
    const hMinus1 = geserHariYmd(startDate, -1)

    // 1. Master data & seluruh opname finalized HQ dari H-1 s/d endDate
    const [outletRes, bahanRes, hargaRes, subsRes, opnameRes, transisiRes] = await Promise.all([
      serviceClient.from('outlets').select('id, name').eq('id', GUDANG_PUSAT_ID).maybeSingle(),
      serviceClient
        .from('bahan_baku')
        .select('id, nama, kategori, satuan, satuan_tengah, faktor_tengah, satuan_kecil, faktor_tampilan, is_active'),
      serviceClient.from('bahan_baku_harga').select('bahan_baku_id, harga_beli, kemasan_qty'),
      serviceClient.from('bahan_baku_substitusi').select('bahan_baku_utama_id, bahan_baku_pengganti_id'),
      serviceClient
        .from('opname')
        .select(
          'id, tanggal, tipe, status, created_at, updated_at, outlet_staff!opname_created_by_fkey(name), opname_item(bahan_baku_id, qty_system, qty_fisik, selisih, flagged)',
        )
        .eq('outlet_id', GUDANG_PUSAT_ID)
        .eq('status', 'finalized')
        .gte('tanggal', hMinus1)
        .lte('tanggal', endDate)
        .order('tanggal', { ascending: true })
        .order('created_at', { ascending: true }),
      // Skala per BARIS ledger (lihat lib/stok/jurnal/skalaBaris). Satu outlet: < 1000 baris.
      serviceClient.rpc('transisi_skala_ledger', { p_outlet_ids: [GUDANG_PUSAT_ID] }),
    ])

    if (bahanRes.error) return { data: null, error: bahanRes.error.message }
    if (opnameRes.error) return { data: null, error: opnameRes.error.message }
    // Gagal muat skala = galat, bukan diam-diam menganggap semua baris satuan kecil.
    if (transisiRes.error) return { data: null, error: transisiRes.error.message }

    const outletName = outletRes.data?.name || 'GUDANG PUSAT (HQ)'

    const hargaMap = new Map<string, { harga_beli: number; kemasan_qty: number }>()
    for (const h of hargaRes.data ?? []) {
      hargaMap.set(h.bahan_baku_id, {
        harga_beli: Number(h.harga_beli) || 0,
        kemasan_qty: Number(h.kemasan_qty) || 0,
      })
    }

    const bahanList: BahanMasterBulananHq[] = []
    const bahanInfoMap: Record<string, BahanInfoHq> = {}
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
      bahanInfoMap[b.id] = {
        id: b.id,
        nama: b.nama,
        kategori: b.kategori,
        satuan: b.satuan,
        satuan_tengah: b.satuan_tengah ?? null,
        faktor_tengah: b.faktor_tengah ? Number(b.faktor_tengah) : null,
        satuan_kecil: b.satuan_kecil ?? null,
        faktor_tampilan: faktorTampilan,
      }
    }

    const pasanganSubstitusi: [string, string][] = (subsRes.data ?? []).map((s: any) => [
      s.bahan_baku_utama_id,
      s.bahan_baku_pengganti_id,
    ])

    // Baris ledger dinormalisasi menurut waktunya (sebelum opname_selisih pertama = satuan
    // besar), bukan status skala hari ini. kolom 'sebelum' = saldo_sebelum.
    const skala = buatPenentuSkala((transisiRes.data ?? []) as TransisiSkala[])
    const normalizeQty = (
      bahanId: string,
      raw: number | string | null | undefined,
      createdAt: string | null | undefined,
      kolom: 'qty' | 'sebelum' = 'qty',
    ): number => {
      const n = Number(raw) || 0
      const besar =
        kolom === 'sebelum'
          ? skala.saldoSebelumSkalaBesar(GUDANG_PUSAT_ID, bahanId, createdAt)
          : skala.barisSkalaBesar(GUDANG_PUSAT_ID, bahanId, createdAt)
      if (!besar) return n
      const f = faktorMap.get(bahanId) || 1
      return f > 1 ? n * f : n
    }

    // 2. Tentukan opname baseline (H-1) & opname penutup (final terakhir dalam [startDate, endDate])
    const allOps = (opnameRes.data ?? []) as any[]
    const opsH1 = allOps.filter((o) => String(o.tanggal).slice(0, 10) === hMinus1)
    const opsInPeriod = allOps.filter((o) => {
      const t = String(o.tanggal).slice(0, 10)
      return t >= startDate && t <= endDate
    })

    const opPenutupRaw = opsInPeriod.length > 0 ? opsInPeriod[opsInPeriod.length - 1] : null
    const opAwalCandidate = opsH1.length > 0 ? opsH1[opsH1.length - 1] : null

    const endIso = opPenutupRaw
      ? await ambilWaktuTutupOpname(serviceClient, opPenutupRaw)
      : batasHariWIB(endDate).akhirIso

    let startIso = batasHariWIB(startDate).awalIso
    let opAwalValid: { raw: any; waktuTutup: string } | null = null

    if (opAwalCandidate) {
      const tAwal = await ambilWaktuTutupOpname(serviceClient, opAwalCandidate)
      if (keMikrodetik(tAwal) < keMikrodetik(endIso)) {
        startIso = tAwal
        opAwalValid = { raw: opAwalCandidate, waktuTutup: tAwal }
      }
    }

    // 3. Ambil seluruh baris ledger_stok HQ dalam jendela (startIso, endIso] via keyset pagination
    const rawLedgerInWindow = await fetchAllPagesKeyset<any>(
      () =>
        serviceClient
          .from('ledger_stok')
          .select('id, bahan_baku_id, tipe, qty, saldo_sebelum, saldo_sesudah, catatan, ref_order_id, ref_waste_id, ref_opname_id, created_at')
          .eq('outlet_id', GUDANG_PUSAT_ID)
          .gt('created_at', startIso)
          .lte('created_at', endIso)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
      ['created_at', 'id'],
      'asc',
    )

    const ledgerRows: LedgerBarisBulananHq[] = rawLedgerInWindow.map((r) => ({
      id: r.id,
      bahan_baku_id: r.bahan_baku_id,
      tipe: r.tipe,
      qty: normalizeQty(r.bahan_baku_id, r.qty, r.created_at),
      catatan: r.catatan ?? null,
      ref_order_id: r.ref_order_id ?? null,
      ref_waste_id: r.ref_waste_id ?? null,
      ref_opname_id: r.ref_opname_id ?? null,
      created_at: r.created_at,
    }))

    // 4. Susun saldo awal (opname H-1 -> firstRow.saldo_sebelum -> ledger sebelum startIso)
    const saldoAwalOpnameMap = new Map<string, number>()
    if (opAwalValid) {
      for (const it of (opAwalValid.raw.opname_item ?? []) as any[]) {
        if (it.qty_fisik !== null && it.qty_fisik !== undefined) {
          saldoAwalOpnameMap.set(it.bahan_baku_id, Number(it.qty_fisik))
        }
      }
    }

    const saldoAwalLedgerMap = new Map<string, number>()
    for (const r of rawLedgerInWindow) {
      if (!saldoAwalLedgerMap.has(r.bahan_baku_id) && r.saldo_sebelum !== null && r.saldo_sebelum !== undefined) {
        saldoAwalLedgerMap.set(r.bahan_baku_id, normalizeQty(r.bahan_baku_id, r.saldo_sebelum, r.created_at, 'sebelum'))
      }
    }

    // Bahan yang belum punya saldo awal (tidak di-opname di H-1 & tidak bergerak dalam periode)
    const belumPunyaAwal = new Set<string>(
      bahanList
        .map((b) => b.id)
        .filter((id) => !saldoAwalOpnameMap.has(id) && !saldoAwalLedgerMap.has(id)),
    )

    if (belumPunyaAwal.size > 0) {
      await fetchAllPagesKeyset<any>(
        () =>
          serviceClient
            .from('ledger_stok')
            .select('id, bahan_baku_id, saldo_sesudah, created_at')
            .eq('outlet_id', GUDANG_PUSAT_ID)
            .lte('created_at', startIso)
            .order('created_at', { ascending: false })
            .order('id', { ascending: false }),
        ['created_at', 'id'],
        'desc',
        1000,
        {
          maksHalaman: 8,
          setelahHalaman: (rows) => {
            for (const r of rows) {
              if (belumPunyaAwal.has(r.bahan_baku_id) && r.saldo_sesudah !== null && r.saldo_sesudah !== undefined) {
                saldoAwalLedgerMap.set(r.bahan_baku_id, normalizeQty(r.bahan_baku_id, r.saldo_sesudah, r.created_at))
                belumPunyaAwal.delete(r.bahan_baku_id)
              }
            }
            return belumPunyaAwal.size === 0
          },
        },
      )
    }

    // 5. Fisik penutup & ringkasan sesi opname dalam periode
    const fisikPenutupMap = new Map<string, number>()
    if (opPenutupRaw) {
      for (const it of (opPenutupRaw.opname_item ?? []) as any[]) {
        if (it.qty_fisik !== null && it.qty_fisik !== undefined) {
          fisikPenutupMap.set(it.bahan_baku_id, Number(it.qty_fisik))
        }
      }
    }

    const sesiDalamPeriode: SesiOpnameRingkasHq[] = opsInPeriod.map((o) => ({
      id: o.id,
      tanggal: o.tanggal,
      tipe: o.tipe,
      petugas_nama: o.outlet_staff?.name ?? null,
      created_at: o.created_at,
      updated_at: o.updated_at,
      items: ((o.opname_item ?? []) as any[]).map((it) => ({
        bahan_baku_id: it.bahan_baku_id,
        qty_system: Number(it.qty_system || 0),
        qty_fisik: it.qty_fisik !== null && it.qty_fisik !== undefined ? Number(it.qty_fisik) : null,
        selisih: Number(it.selisih || 0),
        flagged: Boolean(it.flagged),
      })),
    }))

    // 6. Hitung mutasi bulanan awal untuk menemukan bahan berselisih (sebelum tarik bukti dokumen HQ)
    const draftCalc = hitungMutasiBulananHq({
      bahanList,
      saldoAwalOpnameMap,
      saldoAwalLedgerMap,
      ledgerRows,
      fisikPenutupMap,
      sesiDalamPeriode,
    })

    const selisihItems = draftCalc.items.filter(
      (it) => it.stok_fisik_akhir_qty !== null && Math.abs(it.selisih_netto_qty) > 0.01,
    )
    const selisihBahanIds = new Set(selisihItems.map((it) => it.bahan_baku_id))
    const selisihBahanArr = Array.from(selisihBahanIds)

    // 7. Tarik bukti dokumen HQ untuk bahan yang berselisih di akhir periode
    let kemungkinanByBahan: Record<string, ReturnType<typeof analisaSelisihOpnameHq>[string]> = {}

    if (selisihBahanArr.length > 0) {
      const buktiEndIso = addHoursIso(endIso, 6)
      const buktiSjPoStartIso = minusDaysIso(endIso, 14)

      const [wasteRes, sjRes, poRes, returRes] = await Promise.all([
        serviceClient
          .from('stok_waste_reports')
          .select('id, bahan_baku_id, qty, status, reason, created_at')
          .eq('outlet_id', GUDANG_PUSAT_ID)
          .in('bahan_baku_id', selisihBahanArr)
          .gt('created_at', startIso)
          .lte('created_at', endIso),
        serviceClient
          .from('surat_jalan')
          .select(
            'id, document_number, status, created_at, outlets(name), surat_jalan_item(bahan_baku_id, qty_dikirim, qty_terima, resolusi_selisih)',
          )
          .gte('created_at', buktiSjPoStartIso)
          .lte('created_at', buktiEndIso)
          .limit(400),
        serviceClient
          .from('purchase_order')
          .select(
            'id, nomor_po, supplier_nama, status, tanggal_po, created_at, updated_at, purchase_order_item(bahan_baku_id, qty_pesan, qty_terima)',
          )
          .gte('created_at', buktiSjPoStartIso)
          .lte('created_at', buktiEndIso)
          .limit(300),
        serviceClient
          .from('retur_stok')
          .select(
            'id, nomor_retur, status, created_at, outlets:outlet_id(name), items:retur_stok_item(bahan_baku_id, qty_klaim)',
          )
          .in('status', ['diajukan', 'disetujui_manager', 'dalam_pengiriman'])
          .gte('created_at', buktiSjPoStartIso)
          .lte('created_at', buktiEndIso)
          .limit(200),
      ])

      const wasteRows = (wasteRes.data ?? []) as any[]
      const wasteApprovedAt: Record<string, string> = {}
      if (wasteRows.length > 0) {
        const { data: apprLed } = await serviceClient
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

      const endMs = Date.parse(endIso)
      const wasteAgg = new Map<string, WastePendingHq>()
      for (const w of wasteRows) {
        if (String(w.status || '').toUpperCase() === 'REJECTED') continue
        const apprMs = wasteApprovedAt[w.id] ? Date.parse(wasteApprovedAt[w.id]) : null
        if (apprMs === null || apprMs > endMs) {
          const f = faktorMap.get(w.bahan_baku_id) || 1
          const existing: WastePendingHq = wasteAgg.get(w.bahan_baku_id) ?? {
            bahan_baku_id: w.bahan_baku_id,
            qty_kecil: 0,
            jumlah_laporan: 0,
            alasan_list: [],
          }
          existing.qty_kecil += Math.abs(Number(w.qty) || 0) * f
          existing.jumlah_laporan += 1
          if (w.reason) existing.alasan_list!.push(String(w.reason))
          wasteAgg.set(w.bahan_baku_id, existing)
        }
      }

      const sjRaw = (sjRes.data ?? []) as any[]
      const sjIdsRelevan = sjRaw
        .filter((sj) => (sj.surat_jalan_item ?? []).some((it: any) => selisihBahanIds.has(it.bahan_baku_id)))
        .map((sj) => sj.id as string)
      const sjVerifGudangAt: Record<string, string> = {}
      if (sjIdsRelevan.length > 0) {
        // Chunk per 25 SJ agar tidak terkena batas 1.000 baris PostgREST pada ledger transfer_keluar
        const chunks: string[][] = []
        for (let i = 0; i < sjIdsRelevan.length; i += 25) {
          chunks.push(sjIdsRelevan.slice(i, i + 25))
        }
        const ledResults = await Promise.all(
          chunks.map((ids) =>
            serviceClient
              .from('ledger_stok')
              .select('ref_shipment_id, created_at')
              .eq('outlet_id', GUDANG_PUSAT_ID)
              .eq('tipe', 'transfer_keluar')
              .in('ref_shipment_id', ids),
          ),
        )
        for (const res of ledResults) {
          if (res.error) console.warn('Gagal memuat ledger transfer_keluar SJ (mutasi bulanan):', res.error.message)
          for (const l of res.data ?? []) {
            const sid = l.ref_shipment_id as string
            if (sid && (!sjVerifGudangAt[sid] || l.created_at < sjVerifGudangAt[sid])) {
              sjVerifGudangAt[sid] = l.created_at
            }
          }
        }

        // Fallback ringan: untuk SJ non-draft/non-batal yang belum punya baris ledger, cek timestamp TTD pengirim
        const sjTanpaLedger = sjRaw
          .filter((sj) => {
            const st = String(sj.status || '').toLowerCase()
            const hasRel = (sj.surat_jalan_item ?? []).some((it: any) => selisihBahanIds.has(it.bahan_baku_id))
            return hasRel && st !== 'draft' && st !== 'dibatalkan' && !sjVerifGudangAt[sj.id]
          })
          .map((sj) => sj.id as string)
          .slice(0, 50)
        if (sjTanpaLedger.length > 0) {
          const { data: sigRows } = await serviceClient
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

      const sjBukti: SuratJalanBuktiHq[] = []
      for (const sj of sjRaw) {
        const verifAt = sjVerifGudangAt[sj.id] ?? null
        const effMs = verifAt ? Date.parse(verifAt) : Date.parse(sj.created_at)
        for (const it of (sj.surat_jalan_item ?? []) as any[]) {
          if (!selisihBahanIds.has(it.bahan_baku_id)) continue
          const f = faktorMap.get(it.bahan_baku_id) || 1
          sjBukti.push({
            id: sj.id,
            document_number: sj.document_number || `SJ-${String(sj.id).slice(0, 8).toUpperCase()}`,
            outlet_tujuan: sj.outlets?.name || 'Outlet',
            status: String(sj.status || ''),
            created_at: sj.created_at,
            verif_gudang_at: verifAt,
            bahan_baku_id: it.bahan_baku_id,
            qty_dikirim_kecil: (Number(it.qty_dikirim) || 0) * f,
            qty_terima_kecil:
              it.qty_terima !== null && it.qty_terima !== undefined ? Number(it.qty_terima) * f : null,
            resolusi_selisih: it.resolusi_selisih ?? null,
            setelah_opname: effMs > endMs,
          })
        }
      }

      const poBukti: PoBuktiHq[] = []
      for (const po of (poRes.data ?? []) as any[]) {
        const updMs = Date.parse(po.updated_at || po.created_at)
        for (const it of (po.purchase_order_item ?? []) as any[]) {
          if (!selisihBahanIds.has(it.bahan_baku_id)) continue
          const f = faktorMap.get(it.bahan_baku_id) || 1
          poBukti.push({
            id: po.id,
            nomor_po: po.nomor_po || `PO-${String(po.id).slice(0, 8).toUpperCase()}`,
            supplier_nama: po.supplier_nama || 'Supplier',
            status: String(po.status || ''),
            tanggal_po: po.tanggal_po || String(po.created_at || '').slice(0, 10),
            bahan_baku_id: it.bahan_baku_id,
            qty_pesan_kecil: (Number(it.qty_pesan) || 0) * f,
            qty_terima_kecil: (Number(it.qty_terima) || 0) * f,
            terima_setelah_opname: updMs > endMs && Number(it.qty_terima) > 0,
          })
        }
      }

      const returBukti: ReturBuktiHq[] = []
      for (const r of (returRes.data ?? []) as any[]) {
        for (const it of (r.items ?? []) as any[]) {
          if (!selisihBahanIds.has(it.bahan_baku_id)) continue
          const f = faktorMap.get(it.bahan_baku_id) || 1
          returBukti.push({
            id: r.id,
            nomor_retur: r.nomor_retur || `RT-${String(r.id).slice(0, 8).toUpperCase()}`,
            outlet_asal: r.outlets?.name || 'Outlet',
            status: String(r.status || ''),
            created_at: r.created_at,
            bahan_baku_id: it.bahan_baku_id,
            qty_klaim_kecil: (Number(it.qty_klaim) || 0) * f,
          })
        }
      }

      const adjBukti: AdjustmentBuktiHq[] = ledgerRows
        .filter((l) => l.tipe === 'adjustment' && selisihBahanIds.has(l.bahan_baku_id))
        .map((l) => ({
          id: l.id,
          created_at: l.created_at,
          bahan_baku_id: l.bahan_baku_id,
          qty_kecil: l.qty,
          catatan: l.catatan ?? null,
        }))

      kemungkinanByBahan = analisaSelisihOpnameHq({
        items: selisihItems.map((it) => ({
          bahan_baku_id: it.bahan_baku_id,
          qty_fisik: it.stok_fisik_akhir_qty,
          qty_system: it.stok_teoritis_qty,
          selisih: it.selisih_netto_qty,
          flagged: it.status_pola === 'BOCOR_PERMANEN' || it.status_pola === 'SURPLUS_PERMANEN',
        })),
        bahanMap: bahanInfoMap,
        opname_cutoff_at: endIso,
        pasanganSubstitusi,
        wastePending: Array.from(wasteAgg.values()),
        suratJalan: sjBukti,
        purchaseOrders: poBukti,
        returPending: returBukti,
        adjustments: adjBukti,
      })
    }

    const finalItems: MutasiBulananItemHq[] = draftCalc.items.map((it) => ({
      ...it,
      kemungkinan: kemungkinanByBahan[it.bahan_baku_id] ?? [],
    }))

    return {
      data: {
        outlet_id: GUDANG_PUSAT_ID,
        outlet_name: outletName,
        cutoff: {
          start_date: startDate,
          end_date: endDate,
          periode_label: periodeLabel,
          start_iso: startIso,
          end_iso: endIso,
          sumber_awal: opAwalValid ? 'opname_h1' : 'saldo_ledger_awal',
          opname_awal: opAwalValid
            ? {
                id: opAwalValid.raw.id,
                tanggal: opAwalValid.raw.tanggal,
                waktu_tutup: opAwalValid.waktuTutup,
              }
            : null,
          opname_penutup: opPenutupRaw
            ? {
                id: opPenutupRaw.id,
                tanggal: opPenutupRaw.tanggal,
                tipe: opPenutupRaw.tipe,
                waktu_tutup: endIso,
                petugas_nama: opPenutupRaw.outlet_staff?.name ?? null,
              }
            : null,
          jumlah_sesi_final: opsInPeriod.length,
        },
        items: finalItems,
        totals: draftCalc.totals,
      },
      error: null,
    }
  } catch (e: any) {
    return { data: null, error: e?.message || 'Gagal memuat laporan mutasi bulanan HQ' }
  }
}
