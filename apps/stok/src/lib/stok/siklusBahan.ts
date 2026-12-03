/**
 * Mesin perhitungan Siklus & Audit Bahan End-to-End (Hulu -> Tengah -> Hilir -> Siap PO Lagi).
 *
 * Pure module (tanpa React/Supabase) agar 100% deterministik dan teruji.
 * Satuan: seluruh kuantitas dinormalisasi ke satuan kecil (`faktor_tampilan`).
 */

import { isInboundAdjustment } from './klasifikasiMutasi'
import { isMutasiOrder } from './mutasiOrder'

export type StatusRekomendasiPo = 'KRITIS_PO' | 'RENCANA_PO' | 'AMAN' | 'TIDAK_BERGERAK'

export interface BahanMasterSiklus {
  id: string
  nama: string
  kategori: string | null
  satuan: string
  satuan_tengah: string | null
  faktor_tengah: number | null
  satuan_kecil: string | null
  faktor_tampilan: number | null
  harga_beli_master: number
  unit_price_kecil: number
}

export interface LedgerBarisSiklus {
  id: string
  outlet_id: string
  bahan_baku_id: string
  tipe: string
  /** Qty bertanda dalam satuan kecil (sudah dinormalisasi dari saldo_is_gram). */
  qty: number
  catatan?: string | null
  ref_order_id?: string | null
  ref_waste_id?: string | null
  ref_opname_id?: string | null
  ref_terima_vendor_id?: string | null
  ref_shipment_id?: string | null
  created_at: string
}

export interface PoMasukPeriodeRow {
  bahan_baku_id: string
  /** Qty diterima dalam satuan kecil pada periode. */
  qty_terima_kecil: number
  /** Nilai riil faktur (Rp) = qty_terima_besar * harga_terima. */
  nilai_faktur_rp: number
}

export interface PoTerbukaRow {
  bahan_baku_id: string
  /** Sisa PO belum diterima dalam satuan kecil. */
  sisa_belum_terima_kecil: number
}

export interface DropShipPeriodeRow {
  bahan_baku_id: string
  qty_kecil: number
  nilai_rp: number
}

export interface SuratJalanSiklusRow {
  bahan_baku_id: string
  status: string
  qty_dikirim_kecil: number
  qty_terima_kecil: number | null
  /** Resolusi Pusat bila terjadi selisih terima: kembali_gudang | loss_perjalanan | salah_input_outlet */
  resolusi_selisih?: string | null
}

export interface RekomendasiPoResult {
  target_hari: number
  ketahanan_hari: number | null
  saran_po_qty: number
  saran_po_rp: number
  status_stok: StatusRekomendasiPo
}

export interface SiklusBahanItem {
  bahan_baku_id: string
  nama: string
  kategori: string
  satuan: string
  satuan_tengah: string | null
  faktor_tengah: number | null
  satuan_kecil: string | null
  faktor_tampilan: number | null
  harga_beli_master: number
  unit_price_kecil: number

  // 1. Saldo Awal
  saldo_awal_hq_qty: number
  saldo_awal_outlet_qty: number
  saldo_awal_total_qty: number
  saldo_awal_rp: number

  // 2. Hulu — Belanja PO & Drop-ship (Hybrid: faktur riil + pembanding master)
  masuk_po_qty: number
  belanja_po_faktur_rp: number
  masuk_dropship_qty: number
  belanja_dropship_rp: number
  total_belanja_qty: number
  total_belanja_faktur_rp: number
  total_belanja_master_rp: number
  /** Positif = harga faktur lebih mahal dari master; negatif = lebih hemat */
  varian_harga_rp: number

  // 3. Tengah — Distribusi Surat Jalan & Keluar Gudang HQ -> Outlet
  kirim_sj_qty: number
  terima_sj_qty: number
  sj_in_transit_qty: number
  sj_in_transit_rp: number
  keluar_hq_qty: number
  keluar_hq_rp: number

  // 4. Hilir — Pemakaian POS & Waste
  pakai_pos_qty: number
  pakai_pos_rp: number
  waste_hq_qty: number
  waste_outlet_qty: number
  total_waste_qty: number
  total_waste_rp: number

  // 5. 3 Titik Audit Selisih
  ada_opname_hq: boolean
  selisih_hq_qty: number
  selisih_hq_rp: number
  /** Selisih kirim vs terima pada SJ selesai (negatif = berkurang di jalan) */
  selisih_sj_qty: number
  selisih_sj_rp: number
  outlet_opname_count: number
  outlet_total_count: number
  selisih_outlet_qty: number
  selisih_outlet_rp: number
  total_selisih_rp: number

  // 6. Sisa Stok Akhir (HQ + Outlet + In-Transit)
  stok_akhir_hq_qty: number
  stok_akhir_outlet_qty: number
  stok_siap_pakai_qty: number
  stok_akhir_total_rp: number

  // 7. Tutup Loop ("Siap PO Lagi")
  po_terbuka_qty: number
  rata_pakai_harian_qty: number
  ketahanan_hari: number | null
  saran_po_qty: number
  saran_po_rp: number
  status_stok: StatusRekomendasiPo
}

export interface SiklusBahanTotals {
  total_bahan: number
  saldo_awal_rp: number
  total_belanja_faktur_rp: number
  total_belanja_master_rp: number
  varian_harga_rp: number
  sj_in_transit_rp: number
  keluar_hq_rp: number
  pakai_pos_rp: number
  total_waste_rp: number
  selisih_hq_rp: number
  selisih_sj_rp: number
  selisih_outlet_rp: number
  total_selisih_rp: number
  stok_akhir_total_rp: number
  saran_po_total_rp: number
  count_kritis_po: number
  count_rencana_po: number
  count_aman: number
  count_tidak_bergerak: number
}

export interface HitungSiklusBahanInput {
  hqOutletId: string
  retailOutletIds: string[]
  /** Jumlah hari pada periode aktif (minimal 1) untuk rata-rata pakai harian. */
  jumlahHariPeriode: number
  /** Default target buffer hari untuk saran PO (default 7). */
  targetHariBuffer?: number
  bahanList: BahanMasterSiklus[]
  /** Key: `${outletId}|${bahanId}` -> saldo awal satuan kecil */
  saldoAwalMap: Map<string, number>
  /** Key: `${outletId}|${bahanId}` -> fisik opname penutup satuan kecil (jika ada) */
  fisikPenutupMap: Map<string, number>
  /** Key: `${outletId}|${bahanId}` -> ISO timestamp cutoff opname penutup (untuk memisahkan mutasi pasca opname) */
  fisikPenutupCutoffMap?: Map<string, string>
  /** Seluruh baris ledger_stok dalam periode untuk outlet terkait */
  ledgerRows: LedgerBarisSiklus[]
  /** Data faktur PO masuk dalam periode */
  poMasukRows: PoMasukPeriodeRow[]
  /** Sisa PO terbuka (belum diterima penuh) */
  poTerbukaRows: PoTerbukaRow[]
  /** Data drop-ship vendor ke outlet dalam periode */
  dropShipRows: DropShipPeriodeRow[]
  /** Data Surat Jalan keluar HQ pada periode */
  suratJalanRows: SuratJalanSiklusRow[]
}

const bulat2 = (n: number) => Math.round(n * 100) / 100
const kunciOB = (outletId: string, bahanId: string) => `${outletId}|${bahanId}`
// Draft belum pernah meninggalkan gudang HQ & belum memotong stok, jadi tidak masuk in-transit maupun keluar HQ.
const SJ_STATUS_IN_TRANSIT = new Set(['pending', 'dikirim', 'dikirim_lengkap', 'in_transit', 'menunggu_verifikasi'])
const SJ_STATUS_SELESAI = new Set(['diterima', 'diterima_lengkap', 'diterima_sebagian', 'selesai', 'verified', 'completed'])
const SJ_STATUS_DIABAIKAN = new Set(['draft', 'dibatalkan', 'cancelled'])

/**
 * Single source of truth untuk menghitung ketahanan stok (hari) & saran qty PO baru.
 * Dapat dipanggil ulang secara instan di UI saat user mengubah target hari buffer.
 */
export function hitungRekomendasiPo(
  params: {
    stok_siap_pakai_qty: number
    stok_akhir_hq_qty: number
    rata_pakai_harian_qty: number
    po_terbuka_qty: number
    unit_price_kecil: number
  },
  targetHariBuffer: number,
): RekomendasiPoResult {
  const target = Math.max(1, Math.round(targetHariBuffer || 7))
  const rate = Math.max(0, params.rata_pakai_harian_qty)
  const siapPakai = Math.max(0, params.stok_siap_pakai_qty)
  const poOpen = Math.max(0, params.po_terbuka_qty)

  if (rate <= 0.0001) {
    return {
      target_hari: target,
      ketahanan_hari: null,
      saran_po_qty: 0,
      saran_po_rp: 0,
      status_stok: siapPakai > 0.01 ? 'TIDAK_BERGERAK' : 'AMAN',
    }
  }

  const ketahanan = Math.round((siapPakai / rate) * 10) / 10
  const kebutuhanTarget = rate * target
  const saranQty = bulat2(Math.max(0, kebutuhanTarget - siapPakai - poOpen))
  const saranRp = Math.round(saranQty * (params.unit_price_kecil || 0))

  let status: StatusRekomendasiPo = 'AMAN'
  const hqHari = Math.max(0, params.stok_akhir_hq_qty) / rate
  if (ketahanan < 3 || (saranQty > 0.01 && hqHari < 2)) {
    status = 'KRITIS_PO'
  } else if (ketahanan <= target || saranQty > 0.01) {
    status = 'RENCANA_PO'
  }

  return {
    target_hari: target,
    ketahanan_hari: ketahanan,
    saran_po_qty: saranQty,
    saran_po_rp: saranRp,
    status_stok: status,
  }
}

export function hitungSiklusBahan(input: HitungSiklusBahanInput): {
  items: SiklusBahanItem[]
  totals: SiklusBahanTotals
} {
  const jumlahHari = Math.max(1, input.jumlahHariPeriode)
  const targetHari = Math.max(1, input.targetHariBuffer ?? 7)
  const retailSet = new Set(input.retailOutletIds)
  const allOutletIds = [input.hqOutletId, ...input.retailOutletIds]

  // 1. Agregasi ledger per (outlet, bahan) -- abaikan opname_selisih!
  type LedgerAgg = {
    masuk: number
    pakaiPos: number
    keluarLain: number
    waste: number
    adj: number
    /** Mutasi netto yang terjadi SETELAH timestamp opname penutup (agar tidak jadi selisih semu) */
    pascaOpnameNetto: number
  }
  const aggOB = new Map<string, LedgerAgg>()
  const getAgg = (oId: string, bId: string): LedgerAgg => {
    const k = kunciOB(oId, bId)
    let a = aggOB.get(k)
    if (!a) {
      a = { masuk: 0, pakaiPos: 0, keluarLain: 0, waste: 0, adj: 0, pascaOpnameNetto: 0 }
      aggOB.set(k, a)
    }
    return a
  }

  for (const r of input.ledgerRows) {
    const qty = Number(r.qty) || 0
    if (qty === 0) continue
    const tipe = r.tipe || ''
    if (tipe === 'opname_selisih') continue

    const a = getAgg(r.outlet_id, r.bahan_baku_id)
    let delta = 0
    if (isMutasiOrder({ tipe, ref_order_id: r.ref_order_id })) {
      // Order normal qty negatif -> pemakaian positif; batal order qty positif -> mengurangi pemakaian
      a.pakaiPos += -qty
      delta = qty
    } else if (tipe === 'pemakaian') {
      a.pakaiPos += Math.abs(qty)
      delta = -Math.abs(qty)
    } else if (tipe === 'waste') {
      a.waste += Math.abs(qty)
      delta = -Math.abs(qty)
    } else if (tipe === 'rejected_kiriman' && r.ref_terima_vendor_id) {
      a.masuk -= Math.abs(qty)
      delta = -Math.abs(qty)
    } else if (
      tipe === 'pembelian_supplier' ||
      tipe === 'terima_kiriman' ||
      tipe === 'transfer_masuk' ||
      tipe === 'terima_retur_outlet' ||
      isInboundAdjustment(r)
    ) {
      a.masuk += Math.abs(qty)
      delta = Math.abs(qty)
    } else if (tipe === 'transfer_keluar' || tipe === 'retur_ke_vendor' || tipe === 'retur_ke_pusat') {
      a.keluarLain += Math.abs(qty)
      delta = -Math.abs(qty)
    } else {
      a.adj += qty
      delta = qty
    }

    const cutoffIso = input.fisikPenutupCutoffMap?.get(kunciOB(r.outlet_id, r.bahan_baku_id))
    if (cutoffIso) {
      const rMs = Date.parse(r.created_at)
      const cMs = Date.parse(cutoffIso)
      if (Number.isFinite(rMs) && Number.isFinite(cMs) && rMs > cMs) {
        a.pascaOpnameNetto += delta
      }
    }
  }

  // 2. Agregasi PO masuk, PO terbuka, Drop-ship, dan Surat Jalan per bahan
  const poMasukByBahan = new Map<string, { qty: number; rp: number }>()
  for (const p of input.poMasukRows) {
    const cur = poMasukByBahan.get(p.bahan_baku_id) ?? { qty: 0, rp: 0 }
    cur.qty += Math.max(0, Number(p.qty_terima_kecil) || 0)
    cur.rp += Math.max(0, Number(p.nilai_faktur_rp) || 0)
    poMasukByBahan.set(p.bahan_baku_id, cur)
  }

  const poTerbukaByBahan = new Map<string, number>()
  for (const p of input.poTerbukaRows) {
    const cur = poTerbukaByBahan.get(p.bahan_baku_id) ?? 0
    poTerbukaByBahan.set(p.bahan_baku_id, cur + Math.max(0, Number(p.sisa_belum_terima_kecil) || 0))
  }

  const dropShipByBahan = new Map<string, { qty: number; rp: number }>()
  for (const d of input.dropShipRows) {
    const cur = dropShipByBahan.get(d.bahan_baku_id) ?? { qty: 0, rp: 0 }
    cur.qty += Math.max(0, Number(d.qty_kecil) || 0)
    cur.rp += Math.max(0, Number(d.nilai_rp) || 0)
    dropShipByBahan.set(d.bahan_baku_id, cur)
  }

  const sjByBahan = new Map<string, { kirim: number; terima: number; inTransit: number; selisihSelesai: number }>()
  for (const s of input.suratJalanRows) {
    const status = (s.status || '').toLowerCase().trim()
    // SJ draft belum keluar gudang; SJ dibatalkan tidak pernah terjadi — jangan hitung di kirim/keluar HQ.
    if (SJ_STATUS_DIABAIKAN.has(status)) continue

    const cur = sjByBahan.get(s.bahan_baku_id) ?? { kirim: 0, terima: 0, inTransit: 0, selisihSelesai: 0 }
    const kirim = Math.max(0, Number(s.qty_dikirim_kecil) || 0)
    cur.kirim += kirim
    if (SJ_STATUS_IN_TRANSIT.has(status)) {
      cur.inTransit += kirim
    } else if (SJ_STATUS_SELESAI.has(status)) {
      const terima =
        s.qty_terima_kecil !== null && s.qty_terima_kecil !== undefined
          ? Math.max(0, Number(s.qty_terima_kecil) || 0)
          : kirim
      cur.terima += terima
      const resolusi = (s.resolusi_selisih || '').toLowerCase().trim()
      // Bila selisih sudah diselesaikan sebagai kembali_gudang (masuk HQ lagi) atau
      // salah_input_outlet (dikoreksi ke stok outlet), itu bukan susut/loss di perjalanan.
      if (resolusi !== 'kembali_gudang' && resolusi !== 'salah_input_outlet') {
        // Negatif bila barang diterima outlet lebih sedikit daripada dikirim HQ
        cur.selisihSelesai += terima - kirim
      }
    }
    sjByBahan.set(s.bahan_baku_id, cur)
  }

  // 3. Susun baris siklus per bahan baku
  const items: SiklusBahanItem[] = []
  const totals: SiklusBahanTotals = {
    total_bahan: 0,
    saldo_awal_rp: 0,
    total_belanja_faktur_rp: 0,
    total_belanja_master_rp: 0,
    varian_harga_rp: 0,
    sj_in_transit_rp: 0,
    keluar_hq_rp: 0,
    pakai_pos_rp: 0,
    total_waste_rp: 0,
    selisih_hq_rp: 0,
    selisih_sj_rp: 0,
    selisih_outlet_rp: 0,
    total_selisih_rp: 0,
    stok_akhir_total_rp: 0,
    saran_po_total_rp: 0,
    count_kritis_po: 0,
    count_rencana_po: 0,
    count_aman: 0,
    count_tidak_bergerak: 0,
  }

  for (const b of input.bahanList) {
    const price = b.unit_price_kecil || 0

    // Posisi HQ
    const hqKey = kunciOB(input.hqOutletId, b.id)
    const saldoAwalHq = bulat2(input.saldoAwalMap.get(hqKey) ?? 0)
    const hqAgg = aggOB.get(hqKey)
    const wasteHq = bulat2(hqAgg?.waste ?? 0)
    const teoritisHq = bulat2(
      saldoAwalHq + (hqAgg?.masuk ?? 0) - (hqAgg?.pakaiPos ?? 0) - (hqAgg?.keluarLain ?? 0) - wasteHq + (hqAgg?.adj ?? 0),
    )
    const adaOpnameHq = input.fisikPenutupMap.has(hqKey)
    const fisikHq = adaOpnameHq ? bulat2(input.fisikPenutupMap.get(hqKey)!) : null
    const pascaHq = bulat2(hqAgg?.pascaOpnameNetto ?? 0)
    const teoritisSaatOpnameHq = bulat2(teoritisHq - pascaHq)
    const selisihHq = adaOpnameHq ? bulat2((fisikHq as number) - teoritisSaatOpnameHq) : 0
    const stokAkhirHq = adaOpnameHq ? bulat2((fisikHq as number) + pascaHq) : teoritisHq

    // Posisi Outlet Ritel (agregasi apel-ke-apel untuk selisih)
    let saldoAwalOutlet = 0
    let pakaiPosTotal = Math.max(0, hqAgg?.pakaiPos ?? 0)
    let wasteOutlet = 0
    let stokAkhirOutlet = 0
    let selisihOutlet = 0
    let outletOpnameCount = 0

    for (const oId of input.retailOutletIds) {
      if (!retailSet.has(oId)) continue
      const oKey = kunciOB(oId, b.id)
      const awalO = input.saldoAwalMap.get(oKey) ?? 0
      const oAgg = aggOB.get(oKey)
      const pakaiO = Math.max(0, oAgg?.pakaiPos ?? 0)
      const wasteO = oAgg?.waste ?? 0
      const teoritisO =
        awalO + (oAgg?.masuk ?? 0) - (oAgg?.pakaiPos ?? 0) - (oAgg?.keluarLain ?? 0) - wasteO + (oAgg?.adj ?? 0)

      saldoAwalOutlet += awalO
      pakaiPosTotal += pakaiO
      wasteOutlet += wasteO

      if (input.fisikPenutupMap.has(oKey)) {
        const fisikO = input.fisikPenutupMap.get(oKey)!
        const pascaO = oAgg?.pascaOpnameNetto ?? 0
        outletOpnameCount += 1
        selisihOutlet += fisikO - (teoritisO - pascaO)
        stokAkhirOutlet += fisikO + pascaO
      } else {
        stokAkhirOutlet += teoritisO
      }
    }

    saldoAwalOutlet = bulat2(saldoAwalOutlet)
    pakaiPosTotal = bulat2(pakaiPosTotal)
    wasteOutlet = bulat2(wasteOutlet)
    stokAkhirOutlet = bulat2(stokAkhirOutlet)
    selisihOutlet = bulat2(selisihOutlet)

    const saldoAwalTotal = bulat2(saldoAwalHq + saldoAwalOutlet)
    const totalWaste = bulat2(wasteHq + wasteOutlet)

    const poMasuk = poMasukByBahan.get(b.id)
    const masukPoQty = bulat2(poMasuk?.qty ?? 0)
    const belanjaPoFakturRp = Math.round(poMasuk?.rp ?? 0)

    const ds = dropShipByBahan.get(b.id)
    const masukDropshipQty = bulat2(ds?.qty ?? 0)
    const belanjaDropshipRp = Math.round(ds?.rp ?? 0)

    const totalBelanjaQty = bulat2(masukPoQty + masukDropshipQty)
    const totalBelanjaFakturRp = belanjaPoFakturRp + belanjaDropshipRp
    const totalBelanjaMasterRp = Math.round(totalBelanjaQty * price)
    const varianHargaRp = totalBelanjaFakturRp > 0 ? totalBelanjaFakturRp - totalBelanjaMasterRp : 0

    const sj = sjByBahan.get(b.id)
    const kirimSjQty = bulat2(sj?.kirim ?? 0)
    const terimaSjQty = bulat2(sj?.terima ?? 0)
    const sjInTransitQty = bulat2(sj?.inTransit ?? 0)
    const selisihSjQty = bulat2(sj?.selisihSelesai ?? 0)
    const keluarHqQty = bulat2(
      Math.max(kirimSjQty, (hqAgg?.keluarLain ?? 0) + Math.max(0, hqAgg?.pakaiPos ?? 0)),
    )

    const poTerbukaQty = bulat2(poTerbukaByBahan.get(b.id) ?? 0)

    // Lewati bahan yang benar-benar tidak punya stok, mutasi, belanja, ataupun PO terbuka
    const adaAktivitas =
      Math.abs(saldoAwalTotal) > 0.01 ||
      totalBelanjaQty > 0.01 ||
      kirimSjQty > 0.01 ||
      keluarHqQty > 0.01 ||
      pakaiPosTotal > 0.01 ||
      totalWaste > 0.01 ||
      Math.abs(stokAkhirHq) > 0.01 ||
      Math.abs(stokAkhirOutlet) > 0.01 ||
      poTerbukaQty > 0.01
    if (!adaAktivitas) continue

    const isHqOnly = input.retailOutletIds.length === 0
    const stokSiapPakai = isHqOnly
      ? bulat2(Math.max(0, stokAkhirHq))
      : bulat2(Math.max(0, stokAkhirHq) + Math.max(0, stokAkhirOutlet) + sjInTransitQty)
    const rataPakaiHarian = isHqOnly
      ? bulat2(keluarHqQty / jumlahHari)
      : bulat2(pakaiPosTotal / jumlahHari)

    const rek = hitungRekomendasiPo(
      {
        stok_siap_pakai_qty: stokSiapPakai,
        stok_akhir_hq_qty: stokAkhirHq,
        rata_pakai_harian_qty: rataPakaiHarian,
        po_terbuka_qty: poTerbukaQty,
        unit_price_kecil: price,
      },
      targetHari,
    )

    const saldoAwalRp = Math.round(saldoAwalTotal * price)
    const sjInTransitRp = Math.round(sjInTransitQty * price)
    const keluarHqRp = Math.round(keluarHqQty * price)
    const pakaiPosRp = Math.round(pakaiPosTotal * price)
    const totalWasteRp = Math.round(totalWaste * price)
    const selisihHqRp = Math.round(selisihHq * price)
    const selisihSjRp = Math.round(selisihSjQty * price)
    const selisihOutletRp = Math.round(selisihOutlet * price)
    const totalSelisihRp = selisihHqRp + selisihSjRp + selisihOutletRp
    const stokAkhirTotalRp = Math.round(stokSiapPakai * price)

    totals.total_bahan += 1
    totals.saldo_awal_rp += saldoAwalRp
    totals.total_belanja_faktur_rp += totalBelanjaFakturRp
    totals.total_belanja_master_rp += totalBelanjaMasterRp
    totals.varian_harga_rp += varianHargaRp
    totals.sj_in_transit_rp += sjInTransitRp
    totals.keluar_hq_rp += keluarHqRp
    totals.pakai_pos_rp += pakaiPosRp
    totals.total_waste_rp += totalWasteRp
    totals.selisih_hq_rp += selisihHqRp
    totals.selisih_sj_rp += selisihSjRp
    totals.selisih_outlet_rp += selisihOutletRp
    totals.total_selisih_rp += totalSelisihRp
    totals.stok_akhir_total_rp += stokAkhirTotalRp
    totals.saran_po_total_rp += rek.saran_po_rp

    if (rek.status_stok === 'KRITIS_PO') totals.count_kritis_po += 1
    else if (rek.status_stok === 'RENCANA_PO') totals.count_rencana_po += 1
    else if (rek.status_stok === 'TIDAK_BERGERAK') totals.count_tidak_bergerak += 1
    else totals.count_aman += 1

    items.push({
      bahan_baku_id: b.id,
      nama: b.nama,
      kategori: b.kategori || 'LAINNYA',
      satuan: b.satuan,
      satuan_tengah: b.satuan_tengah,
      faktor_tengah: b.faktor_tengah,
      satuan_kecil: b.satuan_kecil,
      faktor_tampilan: b.faktor_tampilan,
      harga_beli_master: b.harga_beli_master,
      unit_price_kecil: price,
      saldo_awal_hq_qty: saldoAwalHq,
      saldo_awal_outlet_qty: saldoAwalOutlet,
      saldo_awal_total_qty: saldoAwalTotal,
      saldo_awal_rp: saldoAwalRp,
      masuk_po_qty: masukPoQty,
      belanja_po_faktur_rp: belanjaPoFakturRp,
      masuk_dropship_qty: masukDropshipQty,
      belanja_dropship_rp: belanjaDropshipRp,
      total_belanja_qty: totalBelanjaQty,
      total_belanja_faktur_rp: totalBelanjaFakturRp,
      total_belanja_master_rp: totalBelanjaMasterRp,
      varian_harga_rp: varianHargaRp,
      kirim_sj_qty: kirimSjQty,
      terima_sj_qty: terimaSjQty,
      sj_in_transit_qty: sjInTransitQty,
      sj_in_transit_rp: sjInTransitRp,
      keluar_hq_qty: keluarHqQty,
      keluar_hq_rp: keluarHqRp,
      pakai_pos_qty: pakaiPosTotal,
      pakai_pos_rp: pakaiPosRp,
      waste_hq_qty: wasteHq,
      waste_outlet_qty: wasteOutlet,
      total_waste_qty: totalWaste,
      total_waste_rp: totalWasteRp,
      ada_opname_hq: adaOpnameHq,
      selisih_hq_qty: selisihHq,
      selisih_hq_rp: selisihHqRp,
      selisih_sj_qty: selisihSjQty,
      selisih_sj_rp: selisihSjRp,
      outlet_opname_count: outletOpnameCount,
      outlet_total_count: allOutletIds.length - 1,
      selisih_outlet_qty: selisihOutlet,
      selisih_outlet_rp: selisihOutletRp,
      total_selisih_rp: totalSelisihRp,
      stok_akhir_hq_qty: stokAkhirHq,
      stok_akhir_outlet_qty: stokAkhirOutlet,
      stok_siap_pakai_qty: stokSiapPakai,
      stok_akhir_total_rp: stokAkhirTotalRp,
      po_terbuka_qty: poTerbukaQty,
      rata_pakai_harian_qty: rataPakaiHarian,
      ketahanan_hari: rek.ketahanan_hari,
      saran_po_qty: rek.saran_po_qty,
      saran_po_rp: rek.saran_po_rp,
      status_stok: rek.status_stok,
    })
  }

  return { items, totals }
}
