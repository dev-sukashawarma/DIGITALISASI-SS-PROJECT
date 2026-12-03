import { describe, it, expect } from 'vitest'
import {
  DEFAULT_BUFFER_PER_KATEGORI,
  getTargetBufferHari,
  hitungKepatuhanOpnameHq,
  hitungRekapResolusiSj,
} from './siklusHqInsights'

describe('siklusHqInsights', () => {
  it('merekap hasil resolusi selisih SJ ke 4 kelompok secara akurat', () => {
    const res = hitungRekapResolusiSj([
      { status_sj: 'selesai', qty_dikirim_kecil: 10000, qty_terima_kecil: 6000, resolusi_selisih: 'kembali_gudang', unit_price_kecil: 50 },
      { status_sj: 'selesai', qty_dikirim_kecil: 4000, qty_terima_kecil: 2000, resolusi_selisih: 'loss_perjalanan', unit_price_kecil: 50 },
      { status_sj: 'selesai', qty_dikirim_kecil: 6000, qty_terima_kecil: 4000, resolusi_selisih: 'salah_input_outlet', unit_price_kecil: 50 },
      { status_sj: 'diterima_sebagian', qty_dikirim_kecil: 10000, qty_terima_kecil: 8000, resolusi_selisih: null, unit_price_kecil: 50 },
      // Lengkap -> tidak dihitung
      { status_sj: 'selesai', qty_dikirim_kecil: 10000, qty_terima_kecil: 10000, resolusi_selisih: null, unit_price_kecil: 50 },
    ])

    expect(res).toEqual({
      kembali_gudang_count: 1,
      kembali_gudang_rp: 200000,
      loss_perjalanan_count: 1,
      loss_perjalanan_rp: 100000,
      salah_input_outlet_count: 1,
      salah_input_outlet_rp: 100000,
      belum_diresolusi_count: 1,
      belum_diresolusi_rp: 100000,
    })
  })

  it('mendeteksi pola >=3x pas 0 lalu mendadak loncat selisih pada opname HQ', () => {
    const bahanInfo = new Map([
      ['sapi', { nama: 'SAPI', satuan: 'Blok', faktor: 2000 }],
      ['ayam', { nama: 'AYAM', satuan: 'Pack', faktor: 1000 }],
    ])

    const res = hitungKepatuhanOpnameHq({
      totalHariPeriode: 5,
      bahanInfo,
      sesiDalamPeriode: [
        { tanggal: '2026-11-29', items: [{ bahan_baku_id: 'sapi', selisih_kecil: 0 }, { bahan_baku_id: 'ayam', selisih_kecil: 0 }] },
        { tanggal: '2026-11-30', items: [{ bahan_baku_id: 'sapi', selisih_kecil: 0 }, { bahan_baku_id: 'ayam', selisih_kecil: 0 }] },
        { tanggal: '2026-12-01', items: [{ bahan_baku_id: 'sapi', selisih_kecil: 0 }, { bahan_baku_id: 'ayam', selisih_kecil: 0 }] },
        { tanggal: '2026-12-02', items: [{ bahan_baku_id: 'sapi', selisih_kecil: -10000 }, { bahan_baku_id: 'ayam', selisih_kecil: 0 }] },
      ],
    })

    expect(res.hari_opname).toBe(4)
    expect(res.total_hari_periode).toBe(5)
    expect(res.bahan_pola_loncat).toHaveLength(1)
    expect(res.bahan_pola_loncat[0]).toMatchObject({
      bahan_baku_id: 'sapi',
      nama: 'SAPI',
      streak_nol: 3,
      selisih_loncat_qty: -5,
      satuan: 'Blok',
      tanggal_loncat: '2026-12-02',
    })
  })

  it('menentukan target buffer PO seragam vs per kategori', () => {
    expect(getTargetBufferHari('FOOD & BEVERAGE', 'seragam', 7, DEFAULT_BUFFER_PER_KATEGORI)).toBe(7)
    expect(getTargetBufferHari('FOOD & BEVERAGE', 'per_kategori', 7, DEFAULT_BUFFER_PER_KATEGORI)).toBe(5)
    expect(getTargetBufferHari('PACKAGING', 'per_kategori', 7, DEFAULT_BUFFER_PER_KATEGORI)).toBe(14)
    expect(getTargetBufferHari('LAINNYA', 'per_kategori', 7, DEFAULT_BUFFER_PER_KATEGORI)).toBe(7)
  })
})
