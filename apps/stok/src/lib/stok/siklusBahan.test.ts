import { describe, it, expect } from 'vitest'
import { hitungRekomendasiPo, hitungSiklusBahan, type BahanMasterSiklus } from './siklusBahan'

const AYAM: BahanMasterSiklus = {
  id: 'ayam',
  nama: 'AYAM FILLET',
  kategori: 'FOOD & BEVERAGE',
  satuan: 'kg',
  satuan_tengah: null,
  faktor_tengah: null,
  satuan_kecil: 'gram',
  faktor_tampilan: 1000,
  harga_beli_master: 50000,
  unit_price_kecil: 50,
}

const HQ = 'hq-id'
const OUT1 = 'out-1'
const OUT2 = 'out-2'

describe('siklusBahan', () => {
  it('memisahkan 3 titik audit selisih (HQ, Pengiriman SJ, Outlet) serta hybrid valuasi PO', () => {
    // 10 hari periode:
    // HQ: awal 100 kg, masuk PO 100 kg (faktur Rp 5.200.000 vs master Rp 5.000.000 -> +200rb),
    //     keluar SJ 120 kg -> teoritis HQ 80 kg, fisik HQ 75 kg -> selisih HQ = -5 kg (-Rp 250.000)
    // SJ: kirim 100 kg selesai (terima 98 kg -> selisih SJ -2 kg = -Rp 100.000) + kirim 20 kg masih in_transit
    // OUT1: awal 20 kg, terima SJ 98 kg, pakai POS 100 kg, waste 3 kg -> teoritis 15 kg, fisik 11 kg -> selisih Outlet -4 kg (-Rp 200.000)
    const { items, totals } = hitungSiklusBahan({
      hqOutletId: HQ,
      retailOutletIds: [OUT1, OUT2],
      jumlahHariPeriode: 10,
      targetHariBuffer: 7,
      bahanList: [AYAM],
      saldoAwalMap: new Map([
        [`${HQ}|ayam`, 100000],
        [`${OUT1}|ayam`, 20000],
      ]),
      fisikPenutupMap: new Map([
        [`${HQ}|ayam`, 75000],
        [`${OUT1}|ayam`, 11000],
      ]),
      ledgerRows: [
        { id: '1', outlet_id: HQ, bahan_baku_id: 'ayam', tipe: 'pembelian_supplier', qty: 100000, created_at: '2026-11-02T03:00:00Z' },
        { id: '2', outlet_id: HQ, bahan_baku_id: 'ayam', tipe: 'transfer_keluar', qty: -120000, created_at: '2026-11-03T03:00:00Z' },
        { id: '3', outlet_id: OUT1, bahan_baku_id: 'ayam', tipe: 'terima_kiriman', qty: 98000, created_at: '2026-11-03T06:00:00Z' },
        { id: '4', outlet_id: OUT1, bahan_baku_id: 'ayam', tipe: 'pemakaian', qty: -100000, ref_order_id: 'ord-1', created_at: '2026-11-05T06:00:00Z' },
        { id: '5', outlet_id: OUT1, bahan_baku_id: 'ayam', tipe: 'waste', qty: -3000, created_at: '2026-11-06T06:00:00Z' },
        // opname_selisih tengah bulan harus diabaikan
        { id: '6', outlet_id: HQ, bahan_baku_id: 'ayam', tipe: 'opname_selisih', qty: -5000, created_at: '2026-11-07T14:00:00Z' },
      ],
      poMasukRows: [{ bahan_baku_id: 'ayam', qty_terima_kecil: 100000, nilai_faktur_rp: 5200000 }],
      poTerbukaRows: [{ bahan_baku_id: 'ayam', sisa_belum_terima_kecil: 10000 }],
      dropShipRows: [],
      suratJalanRows: [
        { bahan_baku_id: 'ayam', status: 'selesai', qty_dikirim_kecil: 100000, qty_terima_kecil: 98000 },
        { bahan_baku_id: 'ayam', status: 'dikirim', qty_dikirim_kecil: 20000, qty_terima_kecil: null },
      ],
    })

    expect(items).toHaveLength(1)
    const row = items[0]
    expect(row.total_belanja_faktur_rp).toBe(5200000)
    expect(row.total_belanja_master_rp).toBe(5000000)
    expect(row.varian_harga_rp).toBe(200000)

    expect(row.selisih_hq_qty).toBe(-5000)
    expect(row.selisih_hq_rp).toBe(-250000)
    expect(row.selisih_sj_qty).toBe(-2000)
    expect(row.selisih_sj_rp).toBe(-100000)
    expect(row.sj_in_transit_qty).toBe(20000)
    expect(row.selisih_outlet_qty).toBe(-4000)
    expect(row.selisih_outlet_rp).toBe(-200000)
    expect(row.total_selisih_rp).toBe(-550000)

    // Stok siap pakai = HQ (75) + Outlet (11) + In-Transit (20) = 106 kg
    // Rata pakai = 100 kg / 10 hari = 10 kg/hari -> ketahanan = 10.6 hari (AMAN, saran PO = 0)
    expect(row.stok_siap_pakai_qty).toBe(106000)
    expect(row.rata_pakai_harian_qty).toBe(10000)
    expect(row.ketahanan_hari).toBe(10.6)
    expect(row.saran_po_qty).toBe(0)
    expect(row.status_stok).toBe('AMAN')
    expect(totals.count_aman).toBe(1)
  })

  it('mengurangi PO terbuka saat menghitung saran qty PO baru dan mendeteksi KRITIS_PO', () => {
    // Pakai harian = 10 kg, target 7 hari = 70 kg.
    // Stok siap pakai = 20 kg (ketahanan 2 hari < 3 -> KRITIS_PO), PO terbuka = 15 kg -> Saran = 35 kg
    const rek = hitungRekomendasiPo(
      {
        stok_siap_pakai_qty: 20000,
        stok_akhir_hq_qty: 10000,
        rata_pakai_harian_qty: 10000,
        po_terbuka_qty: 15000,
        unit_price_kecil: 50,
      },
      7,
    )

    expect(rek.ketahanan_hari).toBe(2)
    expect(rek.saran_po_qty).toBe(35000)
    expect(rek.saran_po_rp).toBe(1750000)
    expect(rek.status_stok).toBe('KRITIS_PO')
  })

  it('menandai bahan tanpa pemakaian POS tapi masih ada stok sebagai TIDAK_BERGERAK', () => {
    const rek = hitungRekomendasiPo(
      {
        stok_siap_pakai_qty: 15000,
        stok_akhir_hq_qty: 15000,
        rata_pakai_harian_qty: 0,
        po_terbuka_qty: 0,
        unit_price_kecil: 50,
      },
      7,
    )
    expect(rek.ketahanan_hari).toBeNull()
    expect(rek.status_stok).toBe('TIDAK_BERGERAK')
  })

  it('mode khusus Gudang HQ menghitung ketahanan & saran PO dari rata-rata keluar HQ serta stok HQ saja', () => {
    // 10 hari, retailOutletIds kosong (HQ only):
    // HQ awal 100 kg, masuk PO 50 kg, kirim SJ 120 kg (100 kg selesai, 20 kg in_transit) -> teoritis 30 kg, fisik 30 kg
    // Rata keluar HQ = 120 kg / 10 hari = 12 kg/hari
    // Stok siap pakai HQ = 30 kg (TIDAK termasuk 20 kg in-transit), ketahanan = 2.5 hari (< 3 -> KRITIS_PO)
    // Target 7 hari = 84 kg, PO terbuka = 10 kg -> Saran PO = 84 - 30 - 10 = 44 kg
    const { items, totals } = hitungSiklusBahan({
      hqOutletId: HQ,
      retailOutletIds: [],
      jumlahHariPeriode: 10,
      targetHariBuffer: 7,
      bahanList: [AYAM],
      saldoAwalMap: new Map([[`${HQ}|ayam`, 100000]]),
      fisikPenutupMap: new Map([[`${HQ}|ayam`, 30000]]),
      ledgerRows: [
        { id: '1', outlet_id: HQ, bahan_baku_id: 'ayam', tipe: 'pembelian_supplier', qty: 50000, created_at: '2026-11-02T03:00:00Z' },
        { id: '2', outlet_id: HQ, bahan_baku_id: 'ayam', tipe: 'transfer_keluar', qty: -120000, created_at: '2026-11-03T03:00:00Z' },
      ],
      poMasukRows: [{ bahan_baku_id: 'ayam', qty_terima_kecil: 50000, nilai_faktur_rp: 2500000 }],
      poTerbukaRows: [{ bahan_baku_id: 'ayam', sisa_belum_terima_kecil: 10000 }],
      dropShipRows: [],
      suratJalanRows: [
        { bahan_baku_id: 'ayam', status: 'selesai', qty_dikirim_kecil: 100000, qty_terima_kecil: 100000 },
        { bahan_baku_id: 'ayam', status: 'dikirim', qty_dikirim_kecil: 20000, qty_terima_kecil: null },
      ],
    })

    expect(items).toHaveLength(1)
    const row = items[0]
    expect(row.keluar_hq_qty).toBe(120000)
    expect(row.keluar_hq_rp).toBe(6000000)
    expect(row.stok_siap_pakai_qty).toBe(30000)
    expect(row.rata_pakai_harian_qty).toBe(12000)
    expect(row.ketahanan_hari).toBe(2.5)
    expect(row.saran_po_qty).toBe(44000)
    expect(row.status_stok).toBe('KRITIS_PO')
    expect(totals.keluar_hq_rp).toBe(6000000)
    expect(totals.count_kritis_po).toBe(1)
  })
})
