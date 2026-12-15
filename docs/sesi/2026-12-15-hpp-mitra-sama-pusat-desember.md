# Session 2026-12-15: HPP Mitra = HPP Pusat mulai 1 Des (markup 12% dihapus) (DB + 6 app)

## Keputusan owner (15 Des 2026)
- "Flat 10%, sama-sama 10%": **HPP mitra = HPP pusat** = HPP murni + OPEX 10% (= `hpp_override` live), untuk SEMUA mitra termasuk Cileungsi, **berlaku 1 Des 2026** (seluruh Desember).
- Selisih HPP pusat − HPP murni (HPP + OPEX ÷ 1,10) **tetap dicatat sebagai margin pasokan bahan mitra** milik pusat (pola Oktober 2026).
- Tanpa overhead COGS 2% (yang 2% hanya ada di angka closing November dari xlsx, B77). November tetap ×1,12 (sudah closing). HPP internal tidak disentuh.
- Salah tafsir awal (dicatat agar tak terulang): "sama-sama 10%" sempat dibaca sebagai HPP pusat × 1,10 (mitra kena 10% dua kali). Yang dimaksud owner: HPP mitra sama dengan HPP pusat.

Riwayat HPP mitra: < 1 Okt ×1,10 · Okt ×1,00 (Cileungsi ×1,10) · Nov ×1,12 · **mulai 1 Des ×1,00 (= HPP pusat), margin = pusat − murni**.

## Yang diubah
- Konstanta `MITRA_MARKUP_DES_START = '2026-12-01'`, `MITRA_MARKUP_DES = 1.00` di 12 berkas berbasis tanggal (admin `fetchHpp`, `posReport/compute`, `mitraPnl`; finance `fetchHpp`, `compute`; HR `compute`; manager `fetchHpp`, `page.tsx`, `reports/page.tsx`; marcom `fetchHpp`, `compute`; bot `telemetriNyata`).
- `lib/hpp/fetchHpp.ts` (4 salinan) punya cabang Desember sendiri: `hpp = round(HPP pusat)`, `baseHpp = HPP murni (÷1,1, 2 desimal)`, `markup = hpp − murni` → margin pasokan di Laba Rugi / ProfitView.
- `posReport/compute.ts`: memo `mitraMode` 5 untuk Desember.
- Layar HPP "sekarang" (Resep › HPP & Harga Outlet, admin + manager): `MITRA_MARKUP_MITRA = 1.00`.
- Teks ekspor Rangkuman Penjualan (4 app) dan alat Hermes `hpp_menu` disesuaikan.
- Cache Ringkasan Bisnis: `owner-dashboard-chunk-v10` → `v11` (hasil RPC 1–14 Des yang ter-cache masih ×1,12).
- Penjaga `markupMitra.parity.test.ts` diperluas (12 berkas Desember, layar 1,00, migration Desember).

## Migration
- `20261215160000_hpp_mitra_sama_pusat_desember.sql`: patch terarah (`pg_get_functiondef` + sisip cabang 1 Des sebelum cabang 1 Nov).
  - `get_mitra_item_hpp`: ≥ 1 Des → `round(get_mitra_item_hpp_base)`.
  - `get_owner_dashboard_summary`: item_cogs `ROUND(base_hpp)`, item_markup `ROUND(base_hpp) − ROUND(base_hpp / 1.1, 2)`.
  - Penjaga `SET search_path` / `plan_cache_mode`, asersi cabang November tetap 2.
- Uji coba dalam transaksi yang di-rollback (15 Des): Ayam Jumbo mitra Des 25.780 (= HPP pusat), Cileungsi 25.780, Nov 28.873, Okt 23.871. Ringkasan Bisnis 1–14 Des: COGS 502.707.354 → 467.168.476, margin pasokan 35.540.880 → 26.928.061. 1–7 Nov identik sebelum/sesudah. `proconfig` utuh.

## Dampak 1–14 Des 2026 (terukur di DB)
- HPP mitra 331,7 jt → 296,2 jt (52,5% omzet kotor, dari 58,8%). Margin pasokan bahan mitra 35,5 jt → 26,9 jt.

## Catatan
- `menu_outlet_prices.hpp_override` (tabel Harga Outlet per mitra) hanya tampilan; tidak dibaca laporan. Angka lama di sana tidak otomatis berubah — tekan "Hitung otomatis" lalu Simpan bila ingin disegarkan.
- UTANG REPLAY: kedua fungsi juga ada di migration bertimestamp 2030.
