"""Bangkitkan data closing November 2026 dari sheet NOVEMBER 2026 laporan final owner.

Menulis tiga berkas:
  1. src/lib/closing/closingNovember2026.ts — laba kotor outlet internal (B–K) dan
     pendapatan pusat dari mitra (fee manajemen baris 32, NET PROFIT HPP baris 54,
     overhead COGS 2% B77) untuk Laba Rugi Internal.
  2. src/app/actions/mitraPnlClosingDataNovember2026.ts — laba rugi per outlet mitra
     (L–Y) untuk Dashboard Mitra dan tab Laba Rugi Mitra.
  3. src/lib/closing/opexClosingInternalNovember2026.ts — target OPEX per baris untuk
     outlet internal (B–K) dan HQ (B60–B69).

Setiap angka dicocokkan ulang dengan rumus Excel sebelum ditulis, termasuk
TOTAL NET PROFIT INTERNAL (B78).

Pakai (dari apps/admin-dashboard):
  python -I scripts/closing/bangkitkan_closing_november2026.py "<xlsx>" \
    src/lib/closing/closingNovember2026.ts \
    src/app/actions/mitraPnlClosingDataNovember2026.ts \
    src/lib/closing/opexClosingInternalNovember2026.ts

File Excel TIDAK di-commit (berisi rincian gaji).
"""
import json
import os
import sys

import openpyxl

SHEET = 'NOVEMBER 2026'
SUMBER = 'SS LAP. LABA RUGI 2026 after revisi november.xlsx — NOVEMBER 2026'

INTERNAL = [  # kolom, header baris 2, kunci outlet, nama sistem
    ('B', 'SS ONLINE', 'ss-online', 'SS Online'),
    ('C', 'SS KITCHEN', '550e8400-e29b-41d4-a716-446655440001', 'SUKA SHAWARMA BNR'),
    ('D', 'SS EMPANG', '550e8400-e29b-41d4-a716-446655440002', 'SUKA SHAWARMA EMPANG'),
    ('E', 'SS BCC', '550e8400-e29b-41d4-a716-446655440004', 'SUKA SHAWARMA CIMANGGU'),
    ('F', 'SS JAGAKARSA', '550e8400-e29b-41d4-a716-446655440006', 'SUKA SHAWARMA JAGAKARSA'),
    ('G', 'SS BEJI', '550e8400-e29b-41d4-a716-446655440007', 'SUKA SHAWARMA BEJI'),
    ('H', 'SS PAJAJARAN', '550e8400-e29b-41d4-a716-446655440009', 'SUKA SHAWARMA PAJAJARAN'),
    ('I', 'SS JATIWARINGIN', '550e8400-e29b-41d4-a716-446655440010', 'SUKA SHAWARMA JATIWARINGIN'),
    ('J', 'SS CIRENDEU', '550e8400-e29b-41d4-a716-446655440011', 'SUKA SHAWARMA CIRENDEU'),
    ('K', 'SS DRAMAGA', '550e8400-e29b-41d4-a716-446655440013', 'SUKA SHAWARMA DRAMAGA'),
]

MITRA = [  # kolom, header baris 2, id outlet, nama di sistem
    ('L', 'SS CIBINONG', '550e8400-e29b-41d4-a716-446655440014', 'MITRA CIBINONG'),
    ('M', 'SS PEKAYON', '550e8400-e29b-41d4-a716-446655440018', 'MITRA PEKAYON'),
    ('N', 'SS KALISARI', '550e8400-e29b-41d4-a716-446655440019', 'MITRA KALISARI'),
    ('O', 'SS SAWANGAN', '5a4df577-5237-476e-b54c-9eb642a5a516', 'MITRA SAWANGAN DTC'),
    ('P', 'SS SENTUL', '43b7bbd1-1fd4-44b5-87ca-b07a271151af', 'MITRA SENTUL'),
    ('Q', 'SS KOTWIS', '3f38c41d-11e3-49ce-a189-d7303e45f9ad', 'MITRA CIBUBUR'),
    ('R', 'SS CICURUG', 'd9a2ef93-c298-4501-a471-1c5e2b3dff08', 'MITRA CICURUG'),
    ('S', 'SS PALEDANG', '550e8400-e29b-41d4-a716-446655440003', 'MITRA PALEDANG'),
    ('T', 'SS PAMULANG', 'bba67dba-2dca-4e98-bdb2-6a9e265e288c', 'MITRA PAMULANG'),
    ('U', 'SS CILEUNGSI', '62a56103-2085-4dd5-9d25-a3c0cffc88ff', 'MITRA CILEUNGSI'),
    ('V', 'SS CILEDUG', '3d8cc715-3f2d-43c6-a7b0-1841d60de8f7', 'MITRA CILEUDUG'),
    ('W', 'SS PONDOK AREN', '48b980da-5a42-4a9b-a952-86ab5db6666a', 'MITRA PONDOK AREN'),
    ('X', 'SS KARAWACI', 'a85330a1-c150-4389-9a94-c23b66aaed7c', 'MITRA KARAWACI'),
    ('Y', 'SS TOLE ISKANDAR', 'efc769ff-2d0e-4dfa-badc-5a6265f0a642', 'MITRA SUKMAJAYA'),
]

# B77 = SUM(L29:W29)*2% — Karawaci (X) & Tole Iskandar (Y) tidak ikut overhead.
KOLOM_OVERHEAD = set('LMNOPQRSTUVW')
TARIF_OVERHEAD = 0.02

LABEL_A = {
    3: 'REVENUE', 4: 'TOTAL COGS (HPP)', 9: 'REVENUE', 10: 'ADMIN FEE', 11: 'TOTAL COGS (HPP)',
    16: 'REVENUE', 17: 'TOTAL COGS (HPP)', 18: 'ADMIN FEE (COM & CREATORS)', 24: 'REVENUE',
    25: 'TOTAL COGS (HPP)', 28: 'TOTAL REVENUE', 29: 'TOTAL COGS (HPP)', 30: 'TOTAL WASTE',
    31: 'TOTAL ADMIN FEE', 32: 'MANAGEMENT FEE', 33: 'TOTAL GROSS PROFIT', 50: 'TOTAL OPEX',
    51: 'TOTAL NET PROFIT', 52: 'NET PROFIT MITRA', 53: 'NET PROFIT SS', 54: 'NET PROFIT HPP',
    55: 'TOTAL PROFIT SS', 72: 'TOTAL OPEX HQ', 74: 'TOTAL GROSS PROFIT INTERNAL',
    76: 'MANAGEMENT FEE', 77: 'TOTAL OVERHEAD COGS', 78: 'TOTAL NET PROFIT INTERNAL',
}

OPEX = [  # baris, label laporan mitra, sumber, kunci baris OPEX internal
    (37, 'Pengeluaran Outlet', 'petty_cash', 'pengeluaran_outlet'),
    (38, 'Gaji Crew Outlet', 'monthly', 'gaji_crew_outlet'),
    (39, 'Bonus Crew', 'monthly', 'bonus_crew'),
    (40, 'Bonus Area Manager', 'monthly', 'bonus_area_manager'),
    (41, 'Bonus Regional Manager', 'monthly', 'bonus_regional_manager'),
    (42, 'Lembur', 'petty_cash', 'lembur'),
    (43, 'Ads', 'monthly', 'ads'),
    (44, 'Endorsement', 'monthly', 'endorsement'),
    (45, 'Promo', 'monthly', 'promo'),
    (46, 'PDAM', 'monthly', 'pdam'),
    (47, 'PLN', 'monthly', 'pln'),
    (48, 'Internet', 'monthly', 'internet'),
    (49, 'Biaya Sewa Outlet', 'monthly', 'sewa_outlet'),
]

# HQ: (baris, label kolom A, kunci). Lemburan HQ masuk Pengeluaran Global
# (konvensi closing September: lembur pusat dihitung di Pengeluaran Global).
BARIS_PUSAT = [
    (60, 'PDAM', 'pdam'),
    (61, 'PLN', 'pln'),
    (62, 'INTERNET', 'internet'),
    (65, 'PENGELUARAN GLOBAL', 'pengeluaran_global'),
    (66, 'GAJI STAFF KANTOR', 'gaji_staff_kantor'),
    (67, 'TRANSPORT', 'transport'),
    (68, 'LEMBURAN', 'pengeluaran_global'),
    (69, 'ADS', 'ads'),
]
KUNCI_PUSAT = ['pdam', 'pln', 'internet', 'pengeluaran_global', 'gaji_staff_kantor', 'crew_backup', 'transport', 'bahan_baku', 'ads']

ALASAN_OUTLET = {
    'gaji_crew_outlet': 'Gaji mengikuti laporan closing (alokasi RM/SC termasuk jatah Condet yang belum buka)',
    'pengeluaran_outlet': 'Kas kecil dikelompokkan sesuai laporan closing',
    'lembur': 'Lembur mengikuti laporan closing',
}
ALASAN_PUSAT = {
    'gaji_staff_kantor': 'Gaji staf kantor mengikuti laporan closing',
    'crew_backup': 'Kru cadangan sudah dibebankan ke outlet di laporan closing',
    'pengeluaran_global': 'Pengeluaran global + lemburan HQ mengikuti laporan closing',
}


def gagal(msg):
    sys.exit(f'GAGAL: {msg}')


def angka(x):
    x = float(x or 0)
    r = round(x)
    return r if abs(x - r) < 0.005 else round(x, 2)


def main(xlsx, out_internal, out_mitra, out_opex):
    ws = openpyxl.load_workbook(xlsx, data_only=True)[SHEET]
    v = lambda c: float(ws[c].value or 0)

    for r, label in LABEL_A.items():
        if str(ws[f'A{r}'].value).strip() != label:
            gagal(f'A{r} bukan {label!r}: {ws[f"A{r}"].value!r}')
    for r, label, _ in BARIS_PUSAT:
        if str(ws[f'A{r}'].value).strip() != label:
            gagal(f'A{r} bukan {label!r}: {ws[f"A{r}"].value!r}')
    for col, header, *_ in INTERNAL + MITRA:
        if str(ws[f'{col}2'].value).strip() != header:
            gagal(f'{col}2 bukan {header!r}: {ws[f"{col}2"].value!r}')

    # ---- laba kotor internal (konvensi layar: omzet kotor, TikTok GO kotor) ----
    baris_int = []
    tot = dict(omzet=0.0, potongan=0.0, komisiTiktokKedua=0.0, hpp=0.0, waste=0.0)
    laba_internal = 0.0
    for col, _, kunci, _nama in INTERNAL:
        k = dict(
            omzet=v(f'{col}3') + v(f'{col}9') + v(f'{col}16') + v(f'{col}24'),
            potongan=v(f'{col}31'),
            komisiTiktokKedua=v(f'{col}18'),
            hpp=v(f'{col}29'),
            waste=v(f'{col}30'),
        )
        laba_kotor = k['omzet'] - k['potongan'] - k['komisiTiktokKedua'] - k['hpp'] - k['waste']
        if v(f'{col}32') != 0:
            gagal(f'{col}32 (fee manajemen outlet internal) harus 0')
        if abs(laba_kotor - v(f'{col}33')) > 0.01:
            gagal(f'{col}: laba kotor {laba_kotor} != {col}33 {v(f"{col}33")}')
        for x in tot:
            tot[x] += k[x]
        laba_internal += v(f'{col}51')
        baris_int.append(
            f"    '{kunci}': {{ kolomExcel: '{col}', omzet: {k['omzet']!r}, potongan: {k['potongan']!r}, "
            f"komisiTiktokKedua: {k['komisiTiktokKedua']!r}, hpp: {k['hpp']!r}, waste: {k['waste']!r} }},")

    # ---- pendapatan pusat dari mitra: fee (baris 32), NET PROFIT HPP (54), overhead 2% ----
    baris_pend = []
    total_fee = total_hpp = total_overhead = 0.0
    for col, _, oid, nama in MITRA:
        fee, hpp = v(f'{col}32'), v(f'{col}54')
        overhead = v(f'{col}29') * TARIF_OVERHEAD if col in KOLOM_OVERHEAD else 0.0
        total_fee += fee
        total_hpp += hpp
        total_overhead += overhead
        baris_pend.append(
            f"    '{oid}': {{ nama: '{nama}', kolomExcel: '{col}', bagiHasilSs: {fee!r}, "
            f"marginHpp: {hpp + overhead!r} }}, // NET PROFIT HPP {hpp!r} + overhead {overhead!r}")
    if abs(total_fee - v('B76')) > 0.01:
        gagal(f'total fee {total_fee} != B76 {v("B76")}')
    if abs(total_overhead - v('B77')) > 0.01:
        gagal(f'total overhead {total_overhead} != B77 {v("B77")}')
    if abs(laba_internal + total_hpp - v('B74')) > 0.01:
        gagal(f'laba internal + NET PROFIT HPP != B74')

    net_internal = laba_internal + total_hpp + total_fee + total_overhead - v('B72')
    if abs(net_internal - v('B78')) > 0.01:
        gagal(f'net internal {net_internal} != B78 {v("B78")}')

    # ---- laba rugi per outlet mitra ----
    baris_mitra = []
    for col, _, oid, nama in MITRA:
        pos_rev, pos_cogs = v(f'{col}3') + v(f'{col}24'), v(f'{col}4') + v(f'{col}25')
        fa_rev, fa_cogs, fa_ded = v(f'{col}9'), v(f'{col}11'), v(f'{col}10')
        tk_rev, tk_cogs, tk_ded = v(f'{col}16'), v(f'{col}17'), v(f'{col}18')
        gross = pos_rev + fa_rev + tk_rev
        ded = fa_ded + tk_ded
        net_rev = gross - ded
        if abs(net_rev - (v(f'{col}28') - v(f'{col}31'))) > 0.01:
            gagal(f'{col}: pendapatan bersih {net_rev} != {col}28-{col}31')
        if abs(pos_cogs + fa_cogs + tk_cogs - v(f'{col}29')) > 0.01:
            gagal(f'{col}: HPP kanal != {col}29')
        cogs, waste, opex, fee = v(f'{col}29'), v(f'{col}30'), v(f'{col}50'), v(f'{col}32')
        net = v(f'{col}51')
        if abs(net_rev - cogs - waste - opex - fee - net) > 0.01:
            gagal(f'{col}: laba bersih tidak cocok dengan {col}51')
        mitra_share = v(f'{col}52')
        if net < 0 and mitra_share == 0:
            pct = 100  # rugi: laporan menulis bagi hasil mitra 0
        else:
            pct = round(mitra_share / net * 100) if net else 100
            if abs(net * pct / 100 - mitra_share) > 0.01:
                gagal(f'{col}: {col}52 bukan {pct}% dari {col}51')
        fee_pct = 3 if fee else 0
        if fee and abs(v(f'{col}28') * 0.03 - fee) > 0.01:
            gagal(f'{col}: fee manajemen bukan 3% {col}28')
        lines = []
        total_lines = 0.0
        for r, label, src, _k in OPEX:
            amt = v(f'{col}{r}')
            if amt:
                total_lines += amt
                lines.append(f"      {{ label: '{label}', amount: {amt!r}, source: '{src}' }},")
        if abs(total_lines - opex) > 0.01:
            gagal(f'{col}: rincian OPEX {total_lines} != {col}50 {opex}')
        baris_mitra.append(f"""  '{oid}': {{
    name: '{nama}',
    pos: {{ revenue: {pos_rev!r}, cogs: {pos_cogs!r}, deductions: 0 }},
    foodApps: {{ revenue: {fa_rev!r}, cogs: {fa_cogs!r}, deductions: {fa_ded!r} }},
    tiktok: {{ revenue: {tk_rev!r}, cogs: {tk_cogs!r}, deductions: {tk_ded!r} }},
    totals: {{
      grossRevenue: {gross!r},
      totalDeductions: {ded!r},
      netRevenue: {net_rev!r},
      totalCogs: {cogs!r},
      grossProfit: {net_rev - cogs!r},
      totalWaste: {waste!r},
      totalOpex: {opex!r},
      managementFeePct: {fee_pct},
      managementFeeAmount: {fee!r},
      netProfit: {net!r},
      mitraShare: {mitra_share!r},
      profitSharingPct: {pct}
    }},
    opexLines: [
{chr(10).join(lines)}
    ]
  }},""")

    # ---- target OPEX internal (B–K) & HQ ----
    outlets_opex = {}
    total_opex_internal = 0.0
    for col, _, kunci, nama in INTERNAL:
        target = {k: angka(ws[f'{col}{r}'].value) for r, _l, _s, k in OPEX}
        total = angka(ws[f'{col}50'].value)
        if abs(sum(target.values()) - total) >= 1:
            gagal(f'OPEX {col}: jumlah baris {sum(target.values())} != {col}50 {total}')
        total_opex_internal += total
        outlets_opex[kunci] = {'nama': nama, 'kolomExcel': col, 'target': target, 'totalExcel': total,
                               'alasan': dict(ALASAN_OUTLET)}
    target_pusat = {k: 0 for k in KUNCI_PUSAT}
    for r, _l, k in BARIS_PUSAT:
        target_pusat[k] = angka(target_pusat[k] + float(ws[f'B{r}'].value or 0))
    total_pusat = angka(ws['B72'].value)
    if abs(sum(target_pusat.values()) - total_pusat) >= 1:
        gagal(f'HQ: jumlah baris {sum(target_pusat.values())} != B72 {total_pusat}')

    ts_internal = f"""// DIBANGKITKAN oleh scripts/closing/bangkitkan_closing_november2026.py — jangan diedit tangan.
// Sumber: {SUMBER}.

import type {{ KomponenLabaKotor }} from './labaKotorInternalClosingSeptember2026'
import type {{ PendapatanMitraClosing }} from './pendapatanMitraClosingSeptember2026'

/* Closing November 2026 untuk Laba Rugi Internal (semua outlet).
 * Laba kotor kolom B–K dalam konvensi layar (omzet kotor, TikTok GO kotor), termasuk
 * komisi TikTok GO yang di laporan terpotong dua kali. Pendapatan pusat dari mitra
 * mengikuti B78 = B74 − (B75 − B76 − B77):
 *   bagiHasilSs = MANAGEMENT FEE (baris 32; bagi hasil 50% Cibinong TIDAK dihitung laporan),
 *   marginHpp   = NET PROFIT HPP (baris 54, 12% HPP mitra) + OVERHEAD COGS 2% (B77, kolom L–W).
 * Pendapatan lain-lain tidak dihitung. */

export const LABA_KOTOR_INTERNAL_CLOSING_NOV_2026 = {{
  label: 'November 2026',
  from: '2026-11-01',
  to: '2026-11-30',
  sumber: '{SUMBER} B3:K33',
  /** Pendapatan lain-lain (Income Lainnya) yang dipakai closing. */
  pendapatanLain: 0,
  outlets: {{
{chr(10).join(baris_int)}
  }} as Record<string, KomponenLabaKotor & {{ kolomExcel: string }}>,
  total: {{ omzet: {tot['omzet']!r}, potongan: {tot['potongan']!r}, komisiTiktokKedua: {tot['komisiTiktokKedua']!r}, hpp: {tot['hpp']!r}, waste: {tot['waste']!r} }} as KomponenLabaKotor,
}}

export const PENDAPATAN_MITRA_CLOSING_NOV_2026 = {{
  label: 'November 2026',
  from: '2026-11-01',
  to: '2026-11-30',
  sumber: '{SUMBER} L32:Y32, L54:Y54, B77',
  outlets: {{
{chr(10).join(baris_pend)}
  }} as Record<string, PendapatanMitraClosing>,
}}

/** Angka laporan untuk tes. */
export const RINGKASAN_LAPORAN_NOV_2026 = {{
  /** B78 TOTAL NET PROFIT INTERNAL. */
  netProfitInternal: {v('B78')!r},
  /** B76 MANAGEMENT FEE. */
  feeManajemen: {v('B76')!r},
  /** Z54 NET PROFIT HPP. */
  netProfitHpp: {total_hpp!r},
  /** B77 TOTAL OVERHEAD COGS. */
  overheadCogs: {v('B77')!r},
  /** B50:K50 OPEX outlet internal. */
  opexOutletInternal: {total_opex_internal!r},
  /** B72 TOTAL OPEX HQ. */
  opexHq: {v('B72')!r},
  /** Z52 NET PROFIT MITRA. */
  netProfitMitra: {sum(v(c + '52') for c, *_ in MITRA)!r},
}}
"""
    ts_mitra = f"""// DIBANGKITKAN oleh scripts/closing/bangkitkan_closing_november2026.py — jangan diedit tangan.
// Sumber: {SUMBER}, kolom L–Y.

import type {{ MitraMonthlyClosingOutlet }} from './mitraPnlClosingData'

export const MITRA_CLOSING_DATA_NOVEMBER_2026: Record<string, MitraMonthlyClosingOutlet> = {{
{chr(10).join(baris_mitra)}
}}
"""
    data_opex = {
        'from': '2026-11-01',
        'to': '2026-11-30',
        'sumber': f'{os.path.basename(xlsx)} — sheet {SHEET}',
        'outlets': outlets_opex,
        'pusat': {'target': target_pusat, 'totalExcel': total_pusat, 'alasan': ALASAN_PUSAT},
    }
    ts_opex = (
        '// File ini DIBANGKITKAN oleh scripts/closing/bangkitkan_closing_november2026.py.\n'
        '// Jangan diedit tangan. Salinan identik ada di apps/finance/src/lib/closing/.\n'
        '\n'
        "import type { ClosingOpexBulan } from './opexClosingInternalSeptember2026'\n"
        '\n'
        f'export const CLOSING_OPEX_INTERNAL_NOV_2026: ClosingOpexBulan = {json.dumps(data_opex, ensure_ascii=False, indent=2)}\n'
    )
    for path, isi in ((out_internal, ts_internal), (out_mitra, ts_mitra), (out_opex, ts_opex)):
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(isi)
    print(f"OK internal: omzet {tot['omzet']:,.0f} potongan {tot['potongan']:,.0f} komisi2 {tot['komisiTiktokKedua']:,.0f} "
          f"hpp {tot['hpp']:,.0f} waste {tot['waste']:,.0f} | laba outlet {laba_internal:,.2f}")
    print(f"OK mitra ke pusat: fee {total_fee:,.2f} NP HPP {total_hpp:,.2f} overhead {total_overhead:,.2f}")
    print(f"OK OPEX outlet internal {total_opex_internal:,.2f} | OPEX HQ {total_pusat:,.2f} | NET INTERNAL {net_internal:,.2f}")
    print(f"OK mitra: {len(MITRA)} outlet, total bagi hasil mitra {sum(v(c + '52') for c, *_ in MITRA):,.2f}")


if __name__ == '__main__':
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    main(*sys.argv[1:])
