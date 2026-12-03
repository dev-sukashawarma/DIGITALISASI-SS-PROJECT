/**
 * Mesin perhitungan Mutasi Opname 1 Bulan Penuh (atau rentang tanggal) khusus
 * Gudang Pusat (HQ).
 *
 * Prinsip inti:
 * - Persamaan seimbang eksak:
 *     stok_teoritis_akhir = saldo_awal + total_masuk - total_keluar - waste + adjustment_lain
 *     selisih_netto       = stok_fisik_akhir - stok_teoritis_akhir
 * - Baris `ledger_stok` bertipe `opname_selisih` di tengah bulan WAJIB diabaikan
 *   agar reset opname tengah bulan tidak menghapus selisih riil 1 bulan penuh.
 * - Semua kuantitas sudah dinormalisasi ke satuan kecil (`faktor_tampilan`).
 * - Memisahkan pola selisih bulanan:
 *     PAS | PANTUL_NOISE | BOCOR_PERMANEN | SURPLUS_PERMANEN | BELUM_OPNAME_PENUTUP
 */

import { isInboundAdjustment } from './klasifikasiMutasi'
import type { KemungkinanSelisihHq } from './diagnosaSelisihHq'

export type StatusPolaBulananHq =
  | 'PAS'
  | 'PANTUL_NOISE'
  | 'BOCOR_PERMANEN'
  | 'SURPLUS_PERMANEN'
  | 'BELUM_OPNAME_PENUTUP'

export interface BahanMasterBulananHq {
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

export interface LedgerBarisBulananHq {
  id: string
  bahan_baku_id: string
  tipe: string
  /** Qty bertanda dalam satuan kecil (sudah dinormalisasi dari saldo_is_gram). */
  qty: number
  catatan?: string | null
  ref_order_id?: string | null
  ref_waste_id?: string | null
  ref_opname_id?: string | null
  created_at: string
}

export interface SesiOpnameRingkasHq {
  id: string
  tanggal: string
  tipe: string
  petugas_nama: string | null
  created_at: string
  updated_at: string
  items: Array<{
    bahan_baku_id: string
    qty_system: number
    qty_fisik: number | null
    selisih: number
    flagged: boolean
  }>
}

export interface SesiTimelineBahanHq {
  opname_id: string
  tanggal: string
  tipe: string
  qty_system: number
  qty_fisik: number | null
  selisih: number
  flagged: boolean
}

export interface MutasiBulananItemHq {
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

  // Arus mutasi 1 periode (satuan kecil)
  saldo_awal_qty: number
  masuk_po_qty: number
  masuk_retur_outlet_qty: number
  masuk_lain_qty: number
  total_masuk_qty: number
  keluar_sj_qty: number
  keluar_retur_vendor_qty: number
  keluar_pakai_qty: number
  total_keluar_qty: number
  waste_qty: number
  adjustment_lain_qty: number

  // Rekonsiliasi akhir (satuan kecil)
  stok_teoritis_qty: number
  stok_fisik_akhir_qty: number | null
  selisih_netto_qty: number

  // Valuasi Rupiah (Harga Beli Master)
  saldo_awal_rp: number
  total_masuk_rp: number
  total_keluar_rp: number
  waste_rp: number
  stok_teoritis_rp: number
  stok_fisik_akhir_rp: number | null
  selisih_netto_rp: number

  // Pola & audit tengah bulan
  status_pola: StatusPolaBulananHq
  frekuensi_opname: number
  frekuensi_selisih: number
  akumulasi_sesi_qty: number
  total_absolut_sesi_qty: number
  /** Selisih antara netto 1 bulan vs jumlah selisih sesi (0 bila rantai opname rapat). */
  beda_integritas_qty: number
  timeline_sesi: SesiTimelineBahanHq[]
  sesi_penyumbang: SesiTimelineBahanHq[]
  kemungkinan: KemungkinanSelisihHq[]
}

export interface MutasiBulananTotalsHq {
  total_bahan: number
  total_bahan_terhitung_penutup: number
  total_pas: number
  total_bocor_permanen: number
  total_surplus_permanen: number
  total_pantul_noise: number
  total_belum_penutup: number
  saldo_awal_rp: number
  total_masuk_rp: number
  total_keluar_rp: number
  waste_rp: number
  stok_teoritis_rp: number
  stok_fisik_akhir_rp: number
  selisih_netto_rp: number
  total_loss_rp: number
  total_surplus_rp: number
}

export interface HitungMutasiBulananInput {
  bahanList: BahanMasterBulananHq[]
  /** Saldo awal dari opname baseline H-1 (qty_fisik), opsional per bahan. */
  saldoAwalOpnameMap: Map<string, number>
  /** Saldo awal fallback dari ledger_stok terakhir sebelum startIso. */
  saldoAwalLedgerMap: Map<string, number>
  /** Seluruh baris ledger_stok HQ di dalam jendela (startIso, endIso]. */
  ledgerRows: LedgerBarisBulananHq[]
  /** Hasil fisik dari opname penutup terakhir dalam periode (kosong bila belum ada opname). */
  fisikPenutupMap: Map<string, number>
  /** Seluruh sesi opname finalized HQ di dalam periode (urut kronologis naik). */
  sesiDalamPeriode: SesiOpnameRingkasHq[]
  /** Opsional: hasil diagnosa kemungkinan selisih (mis. dari analisaSelisihOpnameHq). */
  kemungkinanByBahan?: Record<string, KemungkinanSelisihHq[]>
}

const bulat2 = (n: number) => Math.round(n * 100) / 100

/** Klasifikasi 1 baris ledger_stok Gudang HQ ke bucket mutasi bulanan. */
export function klasifikasiMutasiGudangHq(row: LedgerBarisBulananHq):
  | 'abaikan'
  | 'masuk_po'
  | 'masuk_retur_outlet'
  | 'masuk_lain'
  | 'keluar_sj'
  | 'keluar_retur_vendor'
  | 'keluar_pakai'
  | 'waste'
  | 'adjustment_lain' {
  const tipe = row.tipe || ''
  if (tipe === 'opname_selisih') return 'abaikan'
  if (tipe === 'pembelian_supplier' || tipe === 'terima_kiriman') return 'masuk_po'
  if (tipe === 'terima_retur_outlet') return 'masuk_retur_outlet'
  if (tipe === 'transfer_masuk') return 'masuk_lain'
  if (tipe === 'transfer_keluar') return 'keluar_sj'
  if (tipe === 'retur_ke_vendor' || tipe === 'retur_ke_pusat') return 'keluar_retur_vendor'
  if (tipe === 'pemakaian') return 'keluar_pakai'
  if (tipe === 'waste') return 'waste'
  if (isInboundAdjustment(row)) return 'masuk_lain'
  return 'adjustment_lain'
}

/**
 * Klasifikasikan pola selisih 1 bulan sebuah bahan.
 * - PANTUL_NOISE: sering selisih di tengah bulan (>= 2 sesi), namun saling meniadakan
 *   hingga |selisih_netto| <= 25% dari total selisih absolut tengah bulan (atau netto ~0).
 * - BOCOR_PERMANEN / SURPLUS_PERMANEN: selisih akhir bertahan hingga tutup periode.
 */
export function tentukanPolaBulananHq(args: {
  hasFisikAkhir: boolean
  selisihNetto: number
  frekuensiSelisih: number
  totalAbsolutSesi: number
}): StatusPolaBulananHq {
  if (!args.hasFisikAkhir) return 'BELUM_OPNAME_PENUTUP'

  const absNetto = Math.abs(args.selisihNetto)
  if (absNetto <= 0.01) {
    return args.frekuensiSelisih >= 2 && args.totalAbsolutSesi > 0.01 ? 'PANTUL_NOISE' : 'PAS'
  }

  if (
    args.frekuensiSelisih >= 2 &&
    args.totalAbsolutSesi > 0.01 &&
    absNetto <= args.totalAbsolutSesi * 0.25
  ) {
    return 'PANTUL_NOISE'
  }

  return args.selisihNetto < -0.01 ? 'BOCOR_PERMANEN' : 'SURPLUS_PERMANEN'
}

/**
 * Hitung mutasi opname 1 bulan penuh & klasifikasi pola selisih untuk seluruh bahan HQ.
 */
export function hitungMutasiBulananHq(input: HitungMutasiBulananInput): {
  items: MutasiBulananItemHq[]
  totals: MutasiBulananTotalsHq
} {
  // 1. Agregasi arus ledger per bahan
  type Agg = {
    masukPo: number
    masukRetur: number
    masukLain: number
    keluarSj: number
    keluarRetur: number
    keluarPakai: number
    waste: number
    adjLain: number
  }
  const aggByBahan = new Map<string, Agg>()
  const getAgg = (id: string): Agg => {
    let a = aggByBahan.get(id)
    if (!a) {
      a = {
        masukPo: 0,
        masukRetur: 0,
        masukLain: 0,
        keluarSj: 0,
        keluarRetur: 0,
        keluarPakai: 0,
        waste: 0,
        adjLain: 0,
      }
      aggByBahan.set(id, a)
    }
    return a
  }

  for (const row of input.ledgerRows) {
    const qty = Number(row.qty) || 0
    if (qty === 0) continue
    const kelas = klasifikasiMutasiGudangHq(row)
    if (kelas === 'abaikan') continue

    const a = getAgg(row.bahan_baku_id)
    switch (kelas) {
      case 'masuk_po':
        a.masukPo += Math.abs(qty)
        break
      case 'masuk_retur_outlet':
        a.masukRetur += Math.abs(qty)
        break
      case 'masuk_lain':
        a.masukLain += Math.abs(qty)
        break
      case 'keluar_sj':
        a.keluarSj += Math.abs(qty)
        break
      case 'keluar_retur_vendor':
        a.keluarRetur += Math.abs(qty)
        break
      case 'keluar_pakai':
        a.keluarPakai += Math.abs(qty)
        break
      case 'waste':
        a.waste += Math.abs(qty)
        break
      case 'adjustment_lain':
        a.adjLain += qty
        break
    }
  }

  // 2. Bangun timeline sesi opname per bahan (urut tanggal naik)
  const timelineByBahan = new Map<string, SesiTimelineBahanHq[]>()
  for (const s of input.sesiDalamPeriode) {
    for (const it of s.items) {
      if (it.qty_fisik === null || it.qty_fisik === undefined) continue
      const list = timelineByBahan.get(it.bahan_baku_id) ?? []
      list.push({
        opname_id: s.id,
        tanggal: s.tanggal,
        tipe: s.tipe,
        qty_system: Number(it.qty_system || 0),
        qty_fisik: Number(it.qty_fisik),
        selisih: Number(it.selisih || 0),
        flagged: Boolean(it.flagged),
      })
      timelineByBahan.set(it.bahan_baku_id, list)
    }
  }

  // 3. Susun baris akhir & totals
  const items: MutasiBulananItemHq[] = []
  const totals: MutasiBulananTotalsHq = {
    total_bahan: 0,
    total_bahan_terhitung_penutup: 0,
    total_pas: 0,
    total_bocor_permanen: 0,
    total_surplus_permanen: 0,
    total_pantul_noise: 0,
    total_belum_penutup: 0,
    saldo_awal_rp: 0,
    total_masuk_rp: 0,
    total_keluar_rp: 0,
    waste_rp: 0,
    stok_teoritis_rp: 0,
    stok_fisik_akhir_rp: 0,
    selisih_netto_rp: 0,
    total_loss_rp: 0,
    total_surplus_rp: 0,
  }

  for (const b of input.bahanList) {
    const agg = aggByBahan.get(b.id)
    const saldoAwalRaw = input.saldoAwalOpnameMap.has(b.id)
      ? input.saldoAwalOpnameMap.get(b.id)!
      : (input.saldoAwalLedgerMap.get(b.id) ?? 0)
    const saldoAwal = bulat2(saldoAwalRaw)

    const masukPo = bulat2(agg?.masukPo ?? 0)
    const masukRetur = bulat2(agg?.masukRetur ?? 0)
    const masukLain = bulat2(agg?.masukLain ?? 0)
    const totalMasuk = bulat2(masukPo + masukRetur + masukLain)

    const keluarSj = bulat2(agg?.keluarSj ?? 0)
    const keluarRetur = bulat2(agg?.keluarRetur ?? 0)
    const keluarPakai = bulat2(agg?.keluarPakai ?? 0)
    const totalKeluar = bulat2(keluarSj + keluarRetur + keluarPakai)

    const waste = bulat2(agg?.waste ?? 0)
    const adjLain = bulat2(agg?.adjLain ?? 0)

    const stokTeoritis = bulat2(saldoAwal + totalMasuk - totalKeluar - waste + adjLain)
    const hasFisikAkhir = input.fisikPenutupMap.has(b.id)
    const stokFisikAkhir = hasFisikAkhir ? bulat2(input.fisikPenutupMap.get(b.id)!) : null
    const selisihNetto = hasFisikAkhir ? bulat2((stokFisikAkhir as number) - stokTeoritis) : 0

    const timeline = timelineByBahan.get(b.id) ?? []
    const sesiBerselisih = timeline.filter((t) => Math.abs(t.selisih) > 0.01)
    const akumulasiSesi = bulat2(sesiBerselisih.reduce((acc, t) => acc + t.selisih, 0))
    const totalAbsolutSesi = bulat2(sesiBerselisih.reduce((acc, t) => acc + Math.abs(t.selisih), 0))
    const bedaIntegritas = hasFisikAkhir ? bulat2(selisihNetto - akumulasiSesi) : 0

    // Lewati bahan yang benar-benar nol mutasi, nol saldo, dan tak pernah di-opname
    const adaAktivitas =
      Math.abs(saldoAwal) > 0.01 ||
      totalMasuk > 0.01 ||
      totalKeluar > 0.01 ||
      waste > 0.01 ||
      Math.abs(adjLain) > 0.01 ||
      hasFisikAkhir ||
      timeline.length > 0
    if (!adaAktivitas) continue

    const statusPola = tentukanPolaBulananHq({
      hasFisikAkhir,
      selisihNetto,
      frekuensiSelisih: sesiBerselisih.length,
      totalAbsolutSesi,
    })

    // Pilih 1-3 sesi penyumbang terbesar (prioritaskan yang searah dengan selisih netto jika permanen)
    const sesiPenyumbang = [...sesiBerselisih]
      .sort((x, y) => {
        if (statusPola === 'BOCOR_PERMANEN' || statusPola === 'SURPLUS_PERMANEN') {
          const xSearah = Math.sign(x.selisih) === Math.sign(selisihNetto) ? 1 : 0
          const ySearah = Math.sign(y.selisih) === Math.sign(selisihNetto) ? 1 : 0
          if (xSearah !== ySearah) return ySearah - xSearah
        }
        return Math.abs(y.selisih) - Math.abs(x.selisih)
      })
      .slice(0, 3)

    const price = b.unit_price_kecil || 0
    const saldoAwalRp = Math.round(saldoAwal * price)
    const totalMasukRp = Math.round(totalMasuk * price)
    const totalKeluarRp = Math.round(totalKeluar * price)
    const wasteRp = Math.round(waste * price)
    const stokTeoritisRp = Math.round(stokTeoritis * price)
    const stokFisikAkhirRp = stokFisikAkhir !== null ? Math.round(stokFisikAkhir * price) : null
    const selisihNettoRp = hasFisikAkhir ? Math.round(selisihNetto * price) : 0

    totals.total_bahan += 1
    if (hasFisikAkhir) totals.total_bahan_terhitung_penutup += 1
    if (statusPola === 'PAS') totals.total_pas += 1
    else if (statusPola === 'BOCOR_PERMANEN') totals.total_bocor_permanen += 1
    else if (statusPola === 'SURPLUS_PERMANEN') totals.total_surplus_permanen += 1
    else if (statusPola === 'PANTUL_NOISE') totals.total_pantul_noise += 1
    else totals.total_belum_penutup += 1

    totals.saldo_awal_rp += saldoAwalRp
    totals.total_masuk_rp += totalMasukRp
    totals.total_keluar_rp += totalKeluarRp
    totals.waste_rp += wasteRp
    totals.stok_teoritis_rp += stokTeoritisRp
    if (stokFisikAkhirRp !== null) totals.stok_fisik_akhir_rp += stokFisikAkhirRp
    totals.selisih_netto_rp += selisihNettoRp
    if (selisihNettoRp < 0) totals.total_loss_rp += selisihNettoRp
    if (selisihNettoRp > 0) totals.total_surplus_rp += selisihNettoRp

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
      saldo_awal_qty: saldoAwal,
      masuk_po_qty: masukPo,
      masuk_retur_outlet_qty: masukRetur,
      masuk_lain_qty: masukLain,
      total_masuk_qty: totalMasuk,
      keluar_sj_qty: keluarSj,
      keluar_retur_vendor_qty: keluarRetur,
      keluar_pakai_qty: keluarPakai,
      total_keluar_qty: totalKeluar,
      waste_qty: waste,
      adjustment_lain_qty: adjLain,
      stok_teoritis_qty: stokTeoritis,
      stok_fisik_akhir_qty: stokFisikAkhir,
      selisih_netto_qty: selisihNetto,
      saldo_awal_rp: saldoAwalRp,
      total_masuk_rp: totalMasukRp,
      total_keluar_rp: totalKeluarRp,
      waste_rp: wasteRp,
      stok_teoritis_rp: stokTeoritisRp,
      stok_fisik_akhir_rp: stokFisikAkhirRp,
      selisih_netto_rp: selisihNettoRp,
      status_pola: statusPola,
      frekuensi_opname: timeline.length,
      frekuensi_selisih: sesiBerselisih.length,
      akumulasi_sesi_qty: akumulasiSesi,
      total_absolut_sesi_qty: totalAbsolutSesi,
      beda_integritas_qty: bedaIntegritas,
      timeline_sesi: timeline,
      sesi_penyumbang: sesiPenyumbang,
      kemungkinan: input.kemungkinanByBahan?.[b.id] ?? [],
    })
  }

  return { items, totals }
}
