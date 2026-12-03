import { describe, it, expect } from 'vitest'
import { buildFilenameSiklusPdf, STATUS_PO_LABEL_PDF } from './exportSiklusBahanPdf'
import { buildFilenameSiklusCsv, buildSiklusBahanCsvString } from './exportSiklusBahanCsv'
import { GUDANG_PUSAT_ID } from '@/lib/stok/outletPapan'
import type { SiklusBahanReport } from '@/app/actions/siklusBahan'

const MOCK_REPORT: SiklusBahanReport = {
  start_date: '2026-11-01',
  end_date: '2026-11-30',
  periode_label: 'Bulan Lalu (November 2026)',
  jumlah_hari: 30,
  scope_outlet_id: 'ALL',
  scope_label: 'Seluruh Perusahaan (Gudang HQ + Semua Outlet)',
  target_hari_buffer: 7,
  outlets: [],
  items: [
    {
      bahan_baku_id: 'ayam',
      nama: 'AYAM, FILLET',
      kategori: 'FOOD & BEVERAGE',
      satuan: 'kg',
      satuan_tengah: null,
      faktor_tengah: null,
      satuan_kecil: 'gram',
      faktor_tampilan: 1000,
      harga_beli_master: 50000,
      unit_price_kecil: 50,
      saldo_awal_hq_qty: 50000,
      saldo_awal_outlet_qty: 20000,
      saldo_awal_total_qty: 70000,
      saldo_awal_rp: 3500000,
      masuk_po_qty: 100000,
      belanja_po_faktur_rp: 5200000,
      masuk_dropship_qty: 0,
      belanja_dropship_rp: 0,
      total_belanja_qty: 100000,
      total_belanja_faktur_rp: 5200000,
      total_belanja_master_rp: 5000000,
      varian_harga_rp: 200000,
      kirim_sj_qty: 120000,
      terima_sj_qty: 118000,
      sj_in_transit_qty: 0,
      sj_in_transit_rp: 0,
      keluar_hq_qty: 120000,
      keluar_hq_rp: 6000000,
      pakai_pos_qty: 150000,
      pakai_pos_rp: 7500000,
      waste_hq_qty: 0,
      waste_outlet_qty: 2000,
      total_waste_qty: 2000,
      total_waste_rp: 100000,
      ada_opname_hq: true,
      selisih_hq_qty: -1000,
      selisih_hq_rp: -50000,
      selisih_sj_qty: -2000,
      selisih_sj_rp: -100000,
      outlet_opname_count: 5,
      outlet_total_count: 10,
      selisih_outlet_qty: -3000,
      selisih_outlet_rp: -150000,
      total_selisih_rp: -300000,
      stok_akhir_hq_qty: 10000,
      stok_akhir_outlet_qty: 5000,
      stok_siap_pakai_qty: 15000,
      stok_akhir_total_rp: 750000,
      po_terbuka_qty: 5000,
      rata_pakai_harian_qty: 5000,
      ketahanan_hari: 3,
      saran_po_qty: 15000,
      saran_po_rp: 750000,
      status_stok: 'RENCANA_PO',
    },
  ],
  totals: {
    total_bahan: 1,
    saldo_awal_rp: 3500000,
    total_belanja_faktur_rp: 5200000,
    total_belanja_master_rp: 5000000,
    varian_harga_rp: 200000,
    sj_in_transit_rp: 0,
    keluar_hq_rp: 6000000,
    pakai_pos_rp: 7500000,
    total_waste_rp: 100000,
    selisih_hq_rp: -50000,
    selisih_sj_rp: -100000,
    selisih_outlet_rp: -150000,
    total_selisih_rp: -300000,
    stok_akhir_total_rp: 750000,
    saran_po_total_rp: 750000,
    count_kritis_po: 0,
    count_rencana_po: 1,
    count_aman: 0,
    count_tidak_bergerak: 0,
  },
}

describe('exportSiklusBahan helpers', () => {
  it('membangun nama file PDF & CSV dengan benar', () => {
    expect(buildFilenameSiklusPdf(MOCK_REPORT)).toBe(
      'Siklus_Audit_Bahan_Perusahaan_2026-11-01_sd_2026-11-30.pdf',
    )
    expect(buildFilenameSiklusCsv(MOCK_REPORT)).toBe(
      'Siklus_Audit_Bahan_Perusahaan_2026-11-01_sd_2026-11-30.csv',
    )
    expect(buildFilenameSiklusPdf({ ...MOCK_REPORT, scope_outlet_id: GUDANG_PUSAT_ID })).toBe(
      'Siklus_Audit_Bahan_Gudang_HQ_2026-11-01_sd_2026-11-30.pdf',
    )
    expect(buildFilenameSiklusCsv({ ...MOCK_REPORT, scope_outlet_id: GUDANG_PUSAT_ID })).toBe(
      'Siklus_Audit_Bahan_Gudang_HQ_2026-11-01_sd_2026-11-30.csv',
    )
    expect(STATUS_PO_LABEL_PDF.KRITIS_PO).toBe('PO Segera!')
  })

  it('menghasilkan CSV UTF-8 BOM dengan escaping koma & hitung ulang target buffer 14 hari', () => {
    const csv = buildSiklusBahanCsvString(MOCK_REPORT, 14)
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"AYAM, FILLET"')
    expect(csv).toContain('Saran PO (14h)')
    // 14 hari * 5 kg = 70 kg - 15 kg siap pakai - 5 kg PO terbuka = 50 kg saran PO
    expect(csv).toContain(',50,2500000,')
  })

  it('menghormati mode buffer per kategori & kolom Keluar HQ pada cakupan Gudang Pusat (HQ)', () => {
    const hqReport: SiklusBahanReport = {
      ...MOCK_REPORT,
      scope_outlet_id: GUDANG_PUSAT_ID,
      scope_label: 'GUDANG PUSAT (HQ)',
      items: [
        {
          ...MOCK_REPORT.items[0],
          pakai_pos_qty: 0,
          pakai_pos_rp: 0,
          keluar_hq_qty: 120000,
          keluar_hq_rp: 6000000,
        },
      ],
    }
    const csv = buildSiklusBahanCsvString(hqReport, 7, {
      mode: 'per_kategori',
      bufferPerKategori: { 'FOOD & BEVERAGE': 10 },
    })
    expect(csv).toContain('Keluar HQ Qty')
    expect(csv).toContain('Keluar HQ (Rp)')
    expect(csv).toContain('Saran PO (Per Kategori)')
    // 10 hari * 5 kg = 50 kg - 15 kg siap pakai - 5 kg PO terbuka = 30 kg -> Rp 1.500.000
    expect(csv).toContain(',120,6000000,')
    expect(csv).toContain(',30,1500000,')
  })
})
