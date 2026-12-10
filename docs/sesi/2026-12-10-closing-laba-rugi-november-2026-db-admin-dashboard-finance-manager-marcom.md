# Session 2026-12-10: Closing Laba Rugi November 2026 (DB + admin-dashboard, finance, manager, marcom)

## Keputusan owner
- **Acuan = xlsx** `SS LAP. LABA RUGI 2026 nov final.xlsx`, sheet `NOVEMBER 2026` ("ikut xls aja, lanjut closing november").
- Oktober tidak disentuh (sudah closing).
- Gaji: xlsx membagi alokasi RM/SC ke 24 outlet (termasuk Condet yang tak punya kolom); sistem 23. Contoh Empang: sistem 11.601.863 vs xlsx 11.584.138 (selisih 17.725). Ikut xlsx.

## Yang diubah
- Generator `apps/admin-dashboard/scripts/closing/bangkitkan_closing_november2026.py` memvalidasi rumus xlsx (baris 28/29/33/51, B74/B76/B77/B78) lalu menulis:
  - `src/lib/closing/closingNovember2026.ts`: laba kotor internal per outlet, pendapatan mitra, ringkasan.
  - `src/app/actions/mitraPnlClosingDataNovember2026.ts`: 14 outlet mitra.
  - `src/lib/closing/opexClosingInternalNovember2026.ts`: target OPEX internal per outlet + HQ.
- `terapkanClosingOpex` digeneralisasi ke `BULAN_CLOSING_OPEX` (September `closing-sep26-`, November `closing-nov26-`). `rentangClosingTepat` (abaikan tanggal mulai) tetap hanya September.
- Registri `closingBulanan.ts` (4 daftar) dan `MITRA_CLOSING_MONTHS` (November `terapkanPenuh`) ditambah November.
- Salinan: finance (dijaga `closing.parity.test.ts`, daftar berkas diperluas), manager & marcom `lib/laba-rugi/closing`, manager `lib/closing`.
- `BATAS_CLOSING_RAB = '2026-11-30'` di 4 salinan.
- Tes yang memakai November sebagai contoh "live" dipindah ke Desember (mitraClosing, registri Hermes, fixture finance, rab).

## Migration
- `20261210130000_batas_closing_opex_november_2026.sql`: `batas_closing_opex()` → `2026-11-30`. **Sudah di-apply** lewat `exec_sql` dan distempel. `SET search_path = public` tetap ada (diverifikasi via `pg_get_functiondef`).

## Angka (diverifikasi ke DB live lewat `hitungLabaRugi`)
| Pos | Nilai |
|---|---|
| Omzet internal | 830.146.525 |
| Fee manajemen (B76) | 20.939.308,56 |
| Net profit HPP mitra | 78.514.353,96 |
| Overhead COGS 2% (B77) | 11.429.910,60 |
| OPEX outlet internal | 135.705.671,98 |
| OPEX HQ | 132.804.496 |
| **Net profit internal (B78)** | **22.452.920,16** (sistem 22.452.920,14) |
| Bagi hasil mitra (Z52) | 66.012.989,94 |

## Gotcha / catatan
- Overhead 2% dilipat ke `marginHpp` pendapatan mitra.
- Bagian SS 50% Cibinong (L53, 1.433.118) **tidak** dihitung di B78, ikut xlsx.
- Sawangan (−787.598) dan Sentul (−1.600.036) rugi; xlsx menulis bagian mitra 0. Laba Bersih tab mitra = 63.625.355,6 vs Z52 66.012.989,94. Selisih 2.387.634 = dua kerugian itu. Sengaja, bukan bug.
- Promo 88.387,217 dibulatkan; uji B78 toleransi ±0,5.
- Tampilan "semua" (global) tidak di-closing (sama seperti Oktober).

## Sisa pekerjaan
- HR: 97 slip gaji November, 0 ditandai dibayar, 33 masih draft (Rp94.188.321). Uang sudah ditransfer; slip perlu difinalkan.
- Closing bulan berikut: naikkan `batas_closing_opex()` + `BATAS_CLOSING_RAB` lagi.

## Revisi (10 Des 2026, sore): acuan `SS LAP. LABA RUGI 2026 after revisi november.xlsx`
Closing dibangkitkan ulang dengan generator yang sama; 10 salinan di finance/manager/marcom ikut diganti. Tanpa migration.

Perubahan xlsx (72 sel, semua di sheet NOVEMBER 2026):
- Biaya Xendit website asli (Balance History Nov diunggah): Karawaci X24 −9.990, Cileungsi U24 −9.990.
- Pekayon M10 +49.770: pesanan Grab 27 Nov tercatat channel ShopeeFood (data POS sudah dikoreksi agent lain).
- Koreksi POS 27 Nov: Cileungsi food apps +74.000 (2 Grab belum diinput, 1 GoFood dobel dibatalkan), TikTok GO +9.000; Sukmajaya −5.000.
- SS Online B10 = 57.450 (potongan Shopee dari data impor).
- Owner: internet Karawaci X48 +363.364, PDAM HQ B60 ×90%.
- O52/P52 Sawangan & Sentul kini rugi apa adanya (sebelumnya 0). **Keputusan user: closing ikut xlsx (bagi hasil minus).**

| Pos | Sebelum | Sesudah |
|---|---:|---:|
| Net profit internal (B78) | 22.452.920,16 | **22.514.660,76** (sistem 22.514.660,74) |
| Fee manajemen (B76) | 20.939.308,56 | 20.941.199,16 |
| OPEX HQ | 132.804.496 | 132.687.196 |
| Bagi hasil mitra (Z52) | 66.012.989,94 | 63.268.350,90 |

Komisi TikTok GO internal yang terpotong dua kali (4.484.234) tetap dipertahankan sesuai xlsx (keputusan user "samain dulu kaya di excel").
