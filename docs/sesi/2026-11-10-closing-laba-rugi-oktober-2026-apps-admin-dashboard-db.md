# Session 2026-11-10: Closing Laba Rugi Oktober 2026 (apps/admin-dashboard + DB)


**Status:** Kode di branch `feat/closing-oktober-2026`. ⚠️ Perlu **redeploy `admin-dashboard`**. Data DB: subtotal item 8 order food apps Oktober dibetulkan (arsip + pembalik `SS COGS SET/perbaiki-subtotal-item-food-apps-oktober-2026-11-10.sql`).

- **Sumber:** laporan final owner `bismillah fixed oktober SS LAP. LABA RUGI 2026 (1).xlsx`, sheet `OKTOBER 2026` (B75 dibetulkan menjadi `M55:Y55` di Google Sheet). Angka final: Net Profit Internal **2.561.619**, bagi hasil mitra **121.526.376,5**.
- **Peta kolom:** SS KITCHEN = BNR, SS BCC = Cimanggu, SS KOTWIS = Cibubur, SS SAWANGAN = Mitra Sawangan DTC, SS CILEDUG = Mitra Cileudug.
- **Data dibangkitkan** `scripts/closing/bangkitkan_closing_oktober2026.py` (memvalidasi ulang rumus baris 28/33/51/55): `src/lib/closing/closingOktober2026.ts` (laba kotor internal B–L + pendapatan pusat dari mitra M53:Y54) dan `src/app/actions/mitraPnlClosingDataOktober2026.ts` (laba rugi per outlet mitra, `terapkanPenuh`).
- `src/lib/closing/closingBulanan.ts` = satu pintu `penyesuaianLabaKotorClosing` / `pendapatanMitraClosingUntuk` untuk September & Oktober (dipakai `ProfitView`). Label baris penyesuaian kini mengikuti bulan.
- **OPEX tidak perlu closing:** OPEX outlet internal, OPEX pusat (155.389.617), dan 11/13 mitra sudah sama dengan data live.
- Closing Oktober **menolkan pendapatan lain-lain** (Income Lainnya 1.377.500) di Laba Rugi Internal, karena laporan tidak memuatnya.
- Tabel per-outlet Laba Rugi Internal tetap live (sama seperti September). **Tab Laba Rugi Mitra Oktober ikut dikunci** (berbeda dari September yang tetap live): kartu & tabel per outlet = laporan (Laba Bersih 121.526.376,5); OPEX disamakan lewat baris "Penyesuaian closing Oktober 2026" per outlet (`barisPenyesuaianOpexMitra`). Rentang yang menyentuh Oktober di dashboard mitra disajikan Oktober sebulan penuh.
- PreOrder WA (`channel='preorder_wa'`) tetap Offline + QRIS (keputusan 6 Nov); tidak ikut setoran tunai.
