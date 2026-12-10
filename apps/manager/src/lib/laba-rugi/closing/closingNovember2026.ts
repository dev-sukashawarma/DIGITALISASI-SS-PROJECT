// DIBANGKITKAN oleh scripts/closing/bangkitkan_closing_november2026.py — jangan diedit tangan.
// Sumber: SS LAP. LABA RUGI 2026 after revisi november.xlsx — NOVEMBER 2026.

import type { KomponenLabaKotor } from './labaKotorInternalClosingSeptember2026'
import type { PendapatanMitraClosing } from './pendapatanMitraClosingSeptember2026'

/* Closing November 2026 untuk Laba Rugi Internal (semua outlet).
 * Laba kotor kolom B–K dalam konvensi layar (omzet kotor, TikTok GO kotor), termasuk
 * komisi TikTok GO yang di laporan terpotong dua kali. Pendapatan pusat dari mitra
 * mengikuti B78 = B74 − (B75 − B76 − B77):
 *   bagiHasilSs = MANAGEMENT FEE (baris 32; bagi hasil 50% Cibinong TIDAK dihitung laporan),
 *   marginHpp   = NET PROFIT HPP (baris 54, 12% HPP mitra) + OVERHEAD COGS 2% (B77, kolom L–W).
 * Pendapatan lain-lain tidak dihitung. */

export const LABA_KOTOR_INTERNAL_CLOSING_NOV_2026 = {
  label: 'November 2026',
  from: '2026-11-01',
  to: '2026-11-30',
  sumber: 'SS LAP. LABA RUGI 2026 after revisi november.xlsx — NOVEMBER 2026 B3:K33',
  /** Pendapatan lain-lain (Income Lainnya) yang dipakai closing. */
  pendapatanLain: 0,
  outlets: {
    'ss-online': { kolomExcel: 'B', omzet: 571000.0, potongan: 57450.0, komisiTiktokKedua: 0.0, hpp: 263218.0, waste: 0.0 },
    '550e8400-e29b-41d4-a716-446655440001': { kolomExcel: 'C', omzet: 67901992.0, potongan: 29027235.0, komisiTiktokKedua: 80559.0, hpp: 28824835.0, waste: 0.0 },
    '550e8400-e29b-41d4-a716-446655440002': { kolomExcel: 'D', omzet: 141281494.0, potongan: 27252626.0, komisiTiktokKedua: 706091.0, hpp: 73678099.0, waste: 445510.0 },
    '550e8400-e29b-41d4-a716-446655440004': { kolomExcel: 'E', omzet: 172741471.0, potongan: 48673986.0, komisiTiktokKedua: 570378.0, hpp: 84880567.0, waste: 607601.0 },
    '550e8400-e29b-41d4-a716-446655440006': { kolomExcel: 'F', omzet: 45999379.0, potongan: 10823465.0, komisiTiktokKedua: 455920.0, hpp: 22884773.0, waste: 129208.0 },
    '550e8400-e29b-41d4-a716-446655440007': { kolomExcel: 'G', omzet: 74215752.0, potongan: 25126603.0, komisiTiktokKedua: 311100.0, hpp: 34302067.0, waste: 195637.0 },
    '550e8400-e29b-41d4-a716-446655440009': { kolomExcel: 'H', omzet: 63473177.0, potongan: 16202811.0, komisiTiktokKedua: 335176.0, hpp: 32254243.0, waste: 638997.0 },
    '550e8400-e29b-41d4-a716-446655440010': { kolomExcel: 'I', omzet: 56826756.0, potongan: 20543873.0, komisiTiktokKedua: 569223.0, hpp: 26350836.0, waste: 239172.0 },
    '550e8400-e29b-41d4-a716-446655440011': { kolomExcel: 'J', omzet: 78695820.0, potongan: 23444260.0, komisiTiktokKedua: 451411.0, hpp: 38237706.0, waste: 216840.0 },
    '550e8400-e29b-41d4-a716-446655440013': { kolomExcel: 'K', omzet: 128439684.0, potongan: 37146469.0, komisiTiktokKedua: 1004376.0, hpp: 62747698.0, waste: 444441.0 },
  } as Record<string, KomponenLabaKotor & { kolomExcel: string }>,
  total: { omzet: 830146525.0, potongan: 238298778.0, komisiTiktokKedua: 4484234.0, hpp: 404424042.0, waste: 2917406.0 } as KomponenLabaKotor,
}

export const PENDAPATAN_MITRA_CLOSING_NOV_2026 = {
  label: 'November 2026',
  from: '2026-11-01',
  to: '2026-11-30',
  sumber: 'SS LAP. LABA RUGI 2026 after revisi november.xlsx — NOVEMBER 2026 L32:Y32, L54:Y54, B77',
  outlets: {
    '550e8400-e29b-41d4-a716-446655440014': { nama: 'MITRA CIBINONG', kolomExcel: 'L', bagiHasilSs: 0.0, marginHpp: 8636862.219999999 }, // NET PROFIT HPP 7403024.76 + overhead 1233837.46
    '550e8400-e29b-41d4-a716-446655440018': { nama: 'MITRA PEKAYON', kolomExcel: 'M', bagiHasilSs: 0.0, marginHpp: 4384215.78 }, // NET PROFIT HPP 3757899.24 + overhead 626316.54
    '550e8400-e29b-41d4-a716-446655440019': { nama: 'MITRA KALISARI', kolomExcel: 'N', bagiHasilSs: 0.0, marginHpp: 4949536.4799999995 }, // NET PROFIT HPP 4242459.84 + overhead 707076.64
    '5a4df577-5237-476e-b54c-9eb642a5a516': { nama: 'MITRA SAWANGAN DTC', kolomExcel: 'O', bagiHasilSs: 0.0, marginHpp: 5722012.9399999995 }, // NET PROFIT HPP 4904582.52 + overhead 817430.42
    '43b7bbd1-1fd4-44b5-87ca-b07a271151af': { nama: 'MITRA SENTUL', kolomExcel: 'P', bagiHasilSs: 0.0, marginHpp: 4070385.06 }, // NET PROFIT HPP 3488901.48 + overhead 581483.58
    '3f38c41d-11e3-49ce-a189-d7303e45f9ad': { nama: 'MITRA CIBUBUR', kolomExcel: 'Q', bagiHasilSs: 1427913.24, marginHpp: 4229863.54 }, // NET PROFIT HPP 3625597.32 + overhead 604266.22
    'd9a2ef93-c298-4501-a471-1c5e2b3dff08': { nama: 'MITRA CICURUG', kolomExcel: 'R', bagiHasilSs: 3241699.44, marginHpp: 8830455.2 }, // NET PROFIT HPP 7568961.6 + overhead 1261493.6
    '550e8400-e29b-41d4-a716-446655440003': { nama: 'MITRA PALEDANG', kolomExcel: 'S', bagiHasilSs: 1920657.36, marginHpp: 5133049.6 }, // NET PROFIT HPP 4399756.8 + overhead 733292.8
    'bba67dba-2dca-4e98-bdb2-6a9e265e288c': { nama: 'MITRA PAMULANG', kolomExcel: 'T', bagiHasilSs: 3341530.77, marginHpp: 8813089.88 }, // NET PROFIT HPP 7554077.04 + overhead 1259012.84
    '62a56103-2085-4dd5-9d25-a3c0cffc88ff': { nama: 'MITRA CILEUNGSI', kolomExcel: 'U', bagiHasilSs: 4718509.62, marginHpp: 14601524.56 }, // NET PROFIT HPP 12515592.48 + overhead 2085932.08
    '3d8cc715-3f2d-43c6-a7b0-1841d60de8f7': { nama: 'MITRA CILEUDUG', kolomExcel: 'V', bagiHasilSs: 2053940.49, marginHpp: 6320361.6 }, // NET PROFIT HPP 5417452.8 + overhead 902908.8
    '48b980da-5a42-4a9b-a952-86ab5db6666a': { nama: 'MITRA PONDOK AREN', kolomExcel: 'W', bagiHasilSs: 1378452.18, marginHpp: 4318017.34 }, // NET PROFIT HPP 3701157.72 + overhead 616859.62
    'a85330a1-c150-4389-9a94-c23b66aaed7c': { nama: 'MITRA KARAWACI', kolomExcel: 'X', bagiHasilSs: 2858496.06, marginHpp: 7804227.6 }, // NET PROFIT HPP 7804227.6 + overhead 0.0
    'efc769ff-2d0e-4dfa-badc-5a6265f0a642': { nama: 'MITRA SUKMAJAYA', kolomExcel: 'Y', bagiHasilSs: 0.0, marginHpp: 2130662.76 }, // NET PROFIT HPP 2130662.76 + overhead 0.0
  } as Record<string, PendapatanMitraClosing>,
}

/** Angka laporan untuk tes. */
export const RINGKASAN_LAPORAN_NOV_2026 = {
  /** B78 TOTAL NET PROFIT INTERNAL. */
  netProfitInternal: 22514660.76,
  /** B76 MANAGEMENT FEE. */
  feeManajemen: 20941199.16,
  /** Z54 NET PROFIT HPP. */
  netProfitHpp: 78514353.96,
  /** B77 TOTAL OVERHEAD COGS. */
  overheadCogs: 11429910.6,
  /** B50:K50 OPEX outlet internal. */
  opexOutletInternal: 135705671.98,
  /** B72 TOTAL OPEX HQ. */
  opexHq: 132687196.0,
  /** Z52 NET PROFIT MITRA. */
  netProfitMitra: 63268350.902799994,
}
