import { describe, it, expect } from 'vitest'
import {
  hitungMutasiBulananHq,
  klasifikasiMutasiGudangHq,
  tentukanPolaBulananHq,
  type BahanMasterBulananHq,
} from './mutasiBulananHq'

const AYAM: BahanMasterBulananHq = {
  id: 'ayam',
  nama: 'AYAM FILLET',
  kategori: 'FOOD & BEVERAGE',
  satuan: 'kg',
  satuan_tengah: null,
  faktor_tengah: null,
  satuan_kecil: 'gram',
  faktor_tampilan: 1000,
  harga_beli_master: 50000,
  unit_price_kecil: 50, // Rp 50 / gram
}

const FOIL: BahanMasterBulananHq = {
  id: 'foil',
  nama: 'FOIL 5M',
  kategori: 'PACKAGING',
  satuan: 'Dus',
  satuan_tengah: 'Roll',
  faktor_tengah: 24,
  satuan_kecil: 'cm',
  faktor_tampilan: 24000,
  harga_beli_master: 240000,
  unit_price_kecil: 10,
}

describe('mutasiBulananHq', () => {
  it('mengabaikan baris opname_selisih di tengah bulan sehingga bocor riil 1 bulan tetap terbaca utuh', () => {
    // Awal = 100 kg, Masuk PO = 50 kg, Keluar SJ = 80 kg, Waste = 5 kg -> Teoritis akhir = 65 kg.
    // Di tengah bulan pernah ada opname_selisih -10 kg (mereset sistem jadi 55 kg),
    // lalu fisik akhir bulan = 55 kg -> selisih netto 1 bulan HARUS -10 kg (bukan 0!).
    const { items, totals } = hitungMutasiBulananHq({
      bahanList: [AYAM],
      saldoAwalOpnameMap: new Map([['ayam', 100000]]),
      saldoAwalLedgerMap: new Map(),
      ledgerRows: [
        { id: 'l1', bahan_baku_id: 'ayam', tipe: 'pembelian_supplier', qty: 50000, created_at: '2026-11-05T03:00:00Z' },
        { id: 'l2', bahan_baku_id: 'ayam', tipe: 'transfer_keluar', qty: -80000, created_at: '2026-11-10T03:00:00Z' },
        { id: 'l3', bahan_baku_id: 'ayam', tipe: 'opname_selisih', qty: -10000, created_at: '2026-11-15T14:00:00Z' },
        { id: 'l4', bahan_baku_id: 'ayam', tipe: 'waste', qty: -5000, created_at: '2026-11-20T05:00:00Z' },
      ],
      fisikPenutupMap: new Map([['ayam', 55000]]),
      sesiDalamPeriode: [
        {
          id: 'op-15',
          tanggal: '2026-11-15',
          tipe: 'mingguan',
          petugas_nama: 'Budi',
          created_at: '2026-11-15T14:00:00Z',
          updated_at: '2026-11-15T14:00:00Z',
          items: [{ bahan_baku_id: 'ayam', qty_system: 70000, qty_fisik: 60000, selisih: -10000, flagged: true }],
        },
        {
          id: 'op-30',
          tanggal: '2026-11-30',
          tipe: 'mingguan',
          petugas_nama: 'Budi',
          created_at: '2026-11-30T14:00:00Z',
          updated_at: '2026-11-30T14:00:00Z',
          items: [{ bahan_baku_id: 'ayam', qty_system: 55000, qty_fisik: 55000, selisih: 0, flagged: false }],
        },
      ],
    })

    expect(items).toHaveLength(1)
    const row = items[0]
    expect(row.stok_teoritis_qty).toBe(65000)
    expect(row.stok_fisik_akhir_qty).toBe(55000)
    expect(row.selisih_netto_qty).toBe(-10000)
    expect(row.selisih_netto_rp).toBe(-500000)
    expect(row.status_pola).toBe('BOCOR_PERMANEN')
    expect(row.sesi_penyumbang[0].opname_id).toBe('op-15')
    expect(row.beda_integritas_qty).toBe(0)
    expect(totals.total_bocor_permanen).toBe(1)
    expect(totals.total_loss_rp).toBe(-500000)
  })

  it('mengklasifikasikan efek pantul (-10 kg lalu +10 kg) sebagai PANTUL_NOISE dengan netto 0', () => {
    const { items } = hitungMutasiBulananHq({
      bahanList: [AYAM],
      saldoAwalOpnameMap: new Map([['ayam', 50000]]),
      saldoAwalLedgerMap: new Map(),
      ledgerRows: [
        { id: 'l1', bahan_baku_id: 'ayam', tipe: 'opname_selisih', qty: -10000, created_at: '2026-11-10T14:00:00Z' },
        { id: 'l2', bahan_baku_id: 'ayam', tipe: 'opname_selisih', qty: 10000, created_at: '2026-11-11T14:00:00Z' },
      ],
      fisikPenutupMap: new Map([['ayam', 50000]]),
      sesiDalamPeriode: [
        {
          id: 'op-10',
          tanggal: '2026-11-10',
          tipe: 'harian',
          petugas_nama: 'Andi',
          created_at: '2026-11-10T14:00:00Z',
          updated_at: '2026-11-10T14:00:00Z',
          items: [{ bahan_baku_id: 'ayam', qty_system: 50000, qty_fisik: 40000, selisih: -10000, flagged: true }],
        },
        {
          id: 'op-11',
          tanggal: '2026-11-11',
          tipe: 'harian',
          petugas_nama: 'Andi',
          created_at: '2026-11-11T14:00:00Z',
          updated_at: '2026-11-11T14:00:00Z',
          items: [{ bahan_baku_id: 'ayam', qty_system: 40000, qty_fisik: 50000, selisih: 10000, flagged: true }],
        },
      ],
    })

    expect(items[0].selisih_netto_qty).toBe(0)
    expect(items[0].frekuensi_selisih).toBe(2)
    expect(items[0].total_absolut_sesi_qty).toBe(20000)
    expect(items[0].status_pola).toBe('PANTUL_NOISE')
  })

  it('menangani bahan tanpa opname penutup (fisik akhir null) tanpa memalsukan selisih', () => {
    const { items, totals } = hitungMutasiBulananHq({
      bahanList: [FOIL],
      saldoAwalOpnameMap: new Map(),
      saldoAwalLedgerMap: new Map([['foil', 48000]]),
      ledgerRows: [
        { id: 'l1', bahan_baku_id: 'foil', tipe: 'transfer_keluar', qty: -24000, created_at: '2026-11-03T03:00:00Z' },
      ],
      fisikPenutupMap: new Map(), // tidak dihitung di opname penutup
      sesiDalamPeriode: [],
    })

    expect(items[0].saldo_awal_qty).toBe(48000)
    expect(items[0].keluar_sj_qty).toBe(24000)
    expect(items[0].stok_teoritis_qty).toBe(24000)
    expect(items[0].stok_fisik_akhir_qty).toBeNull()
    expect(items[0].selisih_netto_qty).toBe(0)
    expect(items[0].status_pola).toBe('BELUM_OPNAME_PENUTUP')
    expect(totals.total_belum_penutup).toBe(1)
  })

  it('mengklasifikasikan tipe mutasi HQ dengan tepat', () => {
    expect(
      klasifikasiMutasiGudangHq({ id: '1', bahan_baku_id: 'a', tipe: 'opname_selisih', qty: -5, created_at: '' }),
    ).toBe('abaikan')
    expect(
      klasifikasiMutasiGudangHq({ id: '2', bahan_baku_id: 'a', tipe: 'pembelian_supplier', qty: 10, created_at: '' }),
    ).toBe('masuk_po')
    expect(
      klasifikasiMutasiGudangHq({ id: '3', bahan_baku_id: 'a', tipe: 'terima_retur_outlet', qty: 2, created_at: '' }),
    ).toBe('masuk_retur_outlet')
    expect(
      klasifikasiMutasiGudangHq({ id: '4', bahan_baku_id: 'a', tipe: 'transfer_keluar', qty: -10, created_at: '' }),
    ).toBe('keluar_sj')
    expect(
      klasifikasiMutasiGudangHq({ id: '5', bahan_baku_id: 'a', tipe: 'adjustment', qty: 5, catatan: 'Koreksi salah input', created_at: '' }),
    ).toBe('adjustment_lain')
    expect(
      klasifikasiMutasiGudangHq({ id: '6', bahan_baku_id: 'a', tipe: 'adjustment', qty: 5, catatan: 'Inbound vendor baru', created_at: '' }),
    ).toBe('masuk_lain')
  })

  it('tentukanPolaBulananHq membedakan PAS, PANTUL_NOISE, BOCOR_PERMANEN, SURPLUS_PERMANEN', () => {
    expect(
      tentukanPolaBulananHq({ hasFisikAkhir: true, selisihNetto: 0, frekuensiSelisih: 0, totalAbsolutSesi: 0 }),
    ).toBe('PAS')
    expect(
      tentukanPolaBulananHq({ hasFisikAkhir: true, selisihNetto: -100, frekuensiSelisih: 3, totalAbsolutSesi: 1000 }),
    ).toBe('PANTUL_NOISE')
    expect(
      tentukanPolaBulananHq({ hasFisikAkhir: true, selisihNetto: -800, frekuensiSelisih: 2, totalAbsolutSesi: 1000 }),
    ).toBe('BOCOR_PERMANEN')
    expect(
      tentukanPolaBulananHq({ hasFisikAkhir: true, selisihNetto: 600, frekuensiSelisih: 1, totalAbsolutSesi: 600 }),
    ).toBe('SURPLUS_PERMANEN')
  })
})
