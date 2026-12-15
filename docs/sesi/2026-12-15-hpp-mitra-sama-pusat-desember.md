# Session 2026-12-15: Markup HPP Mitra 12% → flat 10% mulai 1 Des (DB + 6 app)

## Keputusan owner (15 Des 2026)
- HPP mitra = **(HPP + OPEX) × 1,10 flat** untuk SEMUA mitra (Cileungsi ikut), **berlaku 1 Des 2026** (seluruh Desember).
- "Sama-sama 10%": OPEX 10% di dalam HPP pusat (`hpp_override` = HPP murni × 1,10) tetap; markup/overhead mitra 10%; **tanpa overhead COGS 2%** (yang 2% hanya ada di angka closing November dari xlsx, B77).
- November tetap ×1,12 (sudah closing). HPP internal tidak disentuh.

Riwayat markup: < 1 Okt ×1,10 · Okt ×1,00 (Cileungsi ×1,10) · Nov ×1,12 · **mulai 1 Des ×1,10**.

## Yang diubah
- Konstanta baru `MITRA_MARKUP_DES_START = '2026-12-01'`, `MITRA_MARKUP_DES = 1.10` di 12 berkas berbasis tanggal (admin `fetchHpp`, `posReport/compute`, `mitraPnl`; finance `fetchHpp`, `compute`; HR `compute`; manager `fetchHpp`, `page.tsx`, `reports/page.tsx`; marcom `fetchHpp`, `compute`; bot `telemetriNyata`). Cabang 1 Nov tetap, memilih `effDate >= MITRA_MARKUP_DES_START ? 1,10 : 1,12`.
- `posReport/compute.ts`: memo `mitraMode` 5 untuk Desember (supaya cache memo per objek tidak tercampur November).
- Layar HPP "sekarang" (Resep › HPP & Harga Outlet, admin + manager): `MITRA_MARKUP_MITRA = 1.10`, label tombol "+ 10%".
- Teks ekspor Rangkuman Penjualan (4 app): "overhead 10% mulai 1 Des 2026; November 12%".
- Alat Hermes `hpp_menu`: catatan meta.
- Cache Ringkasan Bisnis: `owner-dashboard-chunk-v10` → `v11` (hasil RPC 1–14 Des yang ter-cache masih ×1,12).
- Penjaga: `markupMitra.parity.test.ts` diperluas (Desember 1,10 di 12 berkas, layar 1,10 & bukan 1,12, migration Desember).

## Migration
- `20261215160000_mitra_markup_10_persen_desember.sql`: patch terarah (`pg_get_functiondef` + sisip cabang 1 Des sebelum cabang 1 Nov) pada `get_mitra_item_hpp` dan `get_owner_dashboard_summary` (2 CASE). Penjaga `SET search_path` / `plan_cache_mode` dan asersi jumlah cabang November tetap 2.
- Uji coba dalam transaksi yang di-rollback (15 Des): Ayam Jumbo mitra Des 28.358 (= 25.779,6 × 1,10), Nov 28.873, Okt 23.871; Cileungsi Des 28.358; `proconfig` owner summary utuh.

## Dampak (perkiraan 1–14 Des 2026)
- HPP mitra 331,7 jt → ±325,8 jt; margin pasokan bahan mitra 35,5 jt → ±29,6 jt (−±5,9 jt). HPP mitra / omzet kotor 58,8% → ±57,7%.

## Catatan
- `menu_outlet_prices.hpp_override` (tabel Harga Outlet per mitra) hanya tampilan; tidak dibaca laporan. Angka lama yang tersimpan di sana tidak otomatis berubah — tekan "Hitung otomatis" lalu Simpan bila ingin disegarkan.
- UTANG REPLAY: kedua fungsi juga ada di migration bertimestamp 2030.
