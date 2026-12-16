# Session 2026-12-16: Bug Hunt apps/manager — paritas angka, lubang akses, Resep & HPP hanya baca

Branch `fix/manager-bug-hunt` (dari `origin/main` 8e1962633). Tanpa migration DB.

## Akar masalah
Salinan Laba Rugi di `apps/manager/src/lib/laba-rugi/**` tidak dijaga tes paritas apa pun
(hanya markup mitra), dan CI tidak menjalankan tes manager maupun HR. Akibatnya perbaikan
admin sesudah ±25 Nov tidak pernah sampai ke manager, dan paritas Rangkuman Penjualan HR
merah di `main` tanpa ketahuan.

## Diperbaiki
**Angka (sekarang = admin/finance)**
- Laba Rugi: biaya Xendit pesanan website ikut dipotong (port `1bdcc1238`): `lib/laba-rugi/{xendit,posReport,labaRugi}/…`,
  action `getLabaRugiBiayaXenditAction`, hook `useBiayaXenditLabaRugi`, ProfitView.
- `opexProrata.ts` & `server/ringkasanPayrollHr.ts` disalin ulang dari admin (`STAFF_MASTER_FALLBACK_SEJAK`,
  `pilihTargetSisaHari`, `grandOpeningSesudah`). Salinan root `lib/opexProrata.ts` (tak dipakai) dihapus.
- Bonus crew: retry 3× saat timeout 57014 + `peringatan` (sama dengan admin `dataProrata.ts`).
- Daftar outlet Laba Rugi tanpa marketplace/tes/Persiapan; kunci refresh `laba-rugi-outlets`.
- Beranda: SS Online hilang karena kolom `tanggal` (seharusnya `order_date`); error query kini di-log.
- Laporan: subsidi platform hanya GoFood & TikTok Go (port `b0aee7df0`); peta tipe outlet memuat
  outlet tutup (markup mitra outlet mitra tutup); dropdown ikut `outletTampilDiPeriode` & tanpa Persiapan.
- Buku Kas: saring joint expense & HPP Menu KOL Marcom ≥ Okt 2026 (sama dengan `ambilPengeluaran.ts`).
- Petty Cash: chip Riwayat "Proses Finance" (selalu kosong) dihapus; "Selesai" = `STATUS_DANA_DI_LACI`;
  riwayat top-up berpaginasi (dulu `.limit(100)`).

**Akses** — helper baru `lib/aksesOutletServer.ts` (`wajibPenyetuju`, `ambilOutletTerjangkau` via
`accessible_outlet_ids()` dengan sesi pengguna):
- `processBypassRequest` & `processVoidOrder`: dulu hanya cek login → kini peran + outlet dalam cakupan +
  swa-persetujuan (AM/RM bebas untuk void, sama dengan `process_void_request`) + update atomik `status='pending'`.
- Sidak inventaris: pelapor tak boleh menyidak laporannya sendiri; sidak final hanya diubah penyidaknya/RM/dev;
  item di-upsert (bukan hapus-lalu-isi); halaman diberi penjaga peran.
- Cakupan korlap/leader di top-up petty cash, Buku Kas, waste memakai `accessible_outlet_ids()`; spv = semua outlet.

**Resep & HPP hanya baca** (keputusan owner 16 Des 2026): tombol edit HPP Pusat, drawer simpan harga/HPP mitra,
"Auto Set HPP Semua Mitra", dan simpan resep dihapus. RLS `resep_write` & RPC `ubah_hpp_menu` memang hanya untuk
owner/admin/developer. `HPPView.tsx` (mati) dihapus. Perubahan dilakukan di admin-dashboard.

**Paritas & CI**
- Tes baru `apps/manager/src/lib/laba-rugi/labaRugi.parity.test.ts` (semua berkas lib/laba-rugi vs admin, impor dinormalkan;
  pengecualian beralasan di dalam tes).
- HR `lib/posReport/biayaXendit.ts` & `ReportsView.tsx` disinkronkan → paritas HR 45/45.
- `ci.yml` kini menjalankan `yarn workspace @suka/hr test` dan `yarn workspace manager test`
  (manager diberi skrip `test` + devDependency `vitest@^2.1.0`, range yang sudah ada di `yarn.lock`).

## Belum / sisa
- Admin-dashboard punya pola "Auto HPP Mitra" yang sama (baca `menu_outlet_prices` tanpa paginasi lalu upsert
  `price=null`). Belum aktif (664 baris, tanpa harga), tapi akan aktif bila tabel > 1.000 baris.
- HPP resep di layar (manager & admin) masih memprioritaskan harga `bahan_baku_sku`, bertentangan dengan aturan
  "harga bahan HPP = master `bahan_baku_harga`".
- `ProfitView` manager masih rumus inline; jangka panjang pakai salinan `lib/labaRugi/hitung.ts` admin.
- `OutletPricingView.tsx` manager tak dipakai tapi dirujuk tes paritas markup — dibiarkan.
