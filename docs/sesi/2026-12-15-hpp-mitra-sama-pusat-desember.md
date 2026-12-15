# Session 2026-12-15: HPP Mitra = HPP + overhead pusat 10% mulai 1 Des (markup 12% dihapus) (DB + 6 app)

## Keputusan owner (15 Des 2026)
- "Flat 10%, sama-sama 10%": **HPP mitra = HPP + overhead pusat 10%** (= HPP murni + OPEX 10%) (= `hpp_override` live), untuk SEMUA mitra termasuk Cileungsi, **berlaku 1 Des 2026** (seluruh Desember).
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

## Pembulatan `hpp_override` ke rupiah utuh (APPLIED 15 Des 2026)

Owner minta angka HPP + OPEX dibulatkan seperti tampilan Excel "SS COGS v.2.3 — MARCOM" (kolom OVERHEAD COST = COGS × 1,10; contoh Ayam Sedang 15.552,9 → 15.553). Seluruh kolom OVERHEAD COST Excel itu sudah sama dengan `hpp_override` DB sebelum dibulatkan.

- Dijalankan lewat RPC `ubah_hpp_menu` (klaim JWT pencatat yang sama dengan input HPP November), **berlaku 1 Des 2026**, kunci `hpp_override` saja. November tidak berubah (angka closing tetap).
- 15 menu global: Best Seller (Mix Jumbo) 29.114, Ayam Besar 19.479, Ayam Jumbo 25.780, Ayam Reguler 10.317, Ayam Sedang 15.553, Mix Besar 22.306, Mix Jumbo 29.114, Mix Reguler 12.269, Sapi Besar 19.996, Sapi Sedang 15.485, Suka Beef 18.209, Suka Chicken 19.348, Suka Fried Chicken 16.790, Suka Samyang 18.138, Suka Sosis 13.406.
- Diverifikasi: `menu_hpp_pada(…, 30 Nov)` = angka lama berkoma, `(…, 1 Des)` = bulat, kolom `menu_items.hpp_override` ikut bulat.
- Tidak disentuh: kunci `channel_hpp` (owner 15 Des: SS Online sudah OFF per Desember, tak perlu dibulatkan); Sapi Reguler BOGO tetap 7.894 (owner 15 Des: jangan diubah dulu); salinan menu lokal Mitra Pamulang.
- Salinan menu Mitra Pamulang: 12 menu `outlet_id` = Pamulang, dibuat 15 Sep 2026, harga lebih murah dari global, semua `is_available = false`, HPP terakhir 1 Okt (file XX). Masih tertaut ke order IMPOR outlet lain (BNR 9 Nov ShopeeFood, Cimanggu 17 Nov, Mitra Cileudug 12 Des) — pencocokan menu impor memilih salinan ini, sehingga order itu memakai HPP Oktober.
- **Salinan menu Pamulang disamakan dengan global (APPLIED 15 Des 2026, owner pilih opsi ini):** 12 menu, lewat `ubah_hpp_menu`, berlaku 1 Des 2026, nilai = HPP global 1 Des (sudah bulat). Diverifikasi 30 Nov tetap angka lama, 1 Des = global. Akar masalah (pencocokan menu impor memilih salinan Pamulang) BELUM diperbaiki.
- **Istilah (owner 15 Des 2026):** sebut "HPP mitra = HPP + overhead pusat 10%", JANGAN "HPP mitra = HPP pusat". Teks layar, ekspor Excel/PDF Rangkuman Penjualan, alat bot `hpp_target`, dan komentar kode diganti; rumus/angka tidak berubah. Berkas migration yang sudah applied dibiarkan.
