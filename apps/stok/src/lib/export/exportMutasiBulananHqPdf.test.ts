import { describe, it, expect } from 'vitest'
import {
  buildFilenameMutasiBulananPdf,
  formatSesiPenyumbangPdf,
  POLA_LABEL_PDF,
} from './exportMutasiBulananHqPdf'
import type { MutasiBulananItemHq } from '@/lib/stok/mutasiBulananHq'

const MOCK_ITEM: MutasiBulananItemHq = {
  bahan_baku_id: 'ayam',
  nama: 'AYAM FILLET',
  kategori: 'FOOD & BEVERAGE',
  satuan: 'kg',
  satuan_tengah: null,
  faktor_tengah: null,
  satuan_kecil: 'gram',
  faktor_tampilan: 1000,
  harga_beli_master: 50000,
  unit_price_kecil: 50,
  saldo_awal_qty: 100000,
  masuk_po_qty: 50000,
  masuk_retur_outlet_qty: 0,
  masuk_lain_qty: 0,
  total_masuk_qty: 50000,
  keluar_sj_qty: 80000,
  keluar_retur_vendor_qty: 0,
  keluar_pakai_qty: 0,
  total_keluar_qty: 80000,
  waste_qty: 5000,
  adjustment_lain_qty: 0,
  stok_teoritis_qty: 65000,
  stok_fisik_akhir_qty: 55000,
  selisih_netto_qty: -10000,
  saldo_awal_rp: 5000000,
  total_masuk_rp: 2500000,
  total_keluar_rp: 4000000,
  waste_rp: 250000,
  stok_teoritis_rp: 3250000,
  stok_fisik_akhir_rp: 2750000,
  selisih_netto_rp: -500000,
  status_pola: 'BOCOR_PERMANEN',
  frekuensi_opname: 4,
  frekuensi_selisih: 2,
  akumulasi_sesi_qty: -10000,
  total_absolut_sesi_qty: 10000,
  beda_integritas_qty: 0,
  timeline_sesi: [],
  sesi_penyumbang: [
    {
      opname_id: 'op-1',
      tanggal: '2026-11-15',
      tipe: 'mingguan',
      qty_system: 70000,
      qty_fisik: 62000,
      selisih: -8000,
      flagged: true,
    },
    {
      opname_id: 'op-2',
      tanggal: '2026-11-22',
      tipe: 'mingguan',
      qty_system: 60000,
      qty_fisik: 58000,
      selisih: -2000,
      flagged: false,
    },
  ],
  kemungkinan: [],
}

describe('exportMutasiBulananHqPdf helpers', () => {
  it('membangun nama file PDF bulanan dengan benar', () => {
    expect(buildFilenameMutasiBulananPdf({ start_date: '2026-11-01', end_date: '2026-11-30' })).toBe(
      'Mutasi_Opname_Bulanan_HQ_2026-11-01_sd_2026-11-30.pdf',
    )
  })

  it('memformat daftar sesi penyumbang selisih', () => {
    const text = formatSesiPenyumbangPdf(MOCK_ITEM)
    expect(text).toContain('15 Nov 2026')
    expect(text).toContain('22 Nov 2026')
  })

  it('menyediakan label untuk seluruh status pola', () => {
    expect(POLA_LABEL_PDF.BOCOR_PERMANEN).toBe('Bocor Permanen')
    expect(POLA_LABEL_PDF.PANTUL_NOISE).toBe('Pantul (Noise)')
  })
})
