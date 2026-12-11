# Session 2026-12-11: Harga menu per channel, HPP terbaca developer, promo per kanal (DB + admin-dashboard + pos-kasir)

## Masalah
1. Modal Edit Menu (admin) menaruh Harga Offline (POS) & Harga Coret di tab Info Dasar, terpisah dari harga channel lain.
2. Tab Resep & HPP menampilkan HPP ±Rp 74 dan margin "99,8% SEHAT" untuk Original Sapi Jumbo.
3. Editor promo POS tidak bisa membuat promo "Food Apps saja": promo selalu berlaku di kasir offline, Food Apps & Order Website hanya bisa ditambahkan.

## Keputusan user
- Harga Kasir + Harga Coret pindah ke tab Channel & Outlet (baris Kasir Toko). Harga Coret **disembunyikan default** (tautan "+ Tambah harga coret"), bukan dihapus — masih dipakai POS, website (`compare_price`), dan marcom.
- Tombol "± Ubah %" di tiap kolom harga, hasil dibulatkan ke Rp 500, baru berubah setelah "Terapkan".
- Promo: kanal Kasir Toko / Food Apps / Order Website dipilih mandiri. Diskon mengikuti harga tiap channel.

## Yang diubah
- `20261211100000_bbh_read_developer.sql` (**applied** lewat `ALTER POLICY` + distempel): `bbh_read` di `bahan_baku_harga` menambah peran `developer`. Akar masalah #2: developer dipetakan ke ADMIN di app (`RoleContext`), tapi RLS hanya admin/owner/kitchen/purchasing/admin_finance → 0 baris harga. Diverifikasi: developer 71 baris, leader tetap 0.
- `20261211110000_promo_kanal_kasir_offline.sql` (**applied** + distempel): kolom `outlet_promos.apply_to_offline boolean NOT NULL DEFAULT true` (370/370 promo lama = true), CHECK `outlet_promos_bxgy_wajib_kasir`, dan `CREATE OR REPLACE TRIGGER` untuk `trg_riwayat_promo_ubah` + `kb_cs_promo_ubah` (kolom baru ikut daftar WHEN). Diuji rollback: riwayat mencatat perubahan kanal; BxGy dengan kasir mati ditolak.
- admin-dashboard menu: `MenuFormModal.tsx` (harga di tab Channel, harga coret tersembunyi, peringatan **BELUM AKURAT** bila ada bahan Rp 0), `UbahHargaPersen.tsx` (baru), `MenuView.tsx` (galat harga → tab Channel), `menu/page.tsx` (harga **master** `bahan_baku_harga` diutamakan; SKU hanya cadangan — SKU SAOS CABE/SAOS TOMAT Rp 35.000 jauh di bawah master).
- pos-kasir: `promoBerlakuDiKanal()` + `isFoodAppChannel()` di `lib/promo-calculator.ts`; kalkulator menyaring promo per kanal; route `walk-in`, `checkout` (kiosk), `orders/manual` menyaring promo **sebelum** menghitung harga & mencatat `appliedPromoIds` (kuota); `usePromos` menyaring lencana/label untuk konteks offline; order-manual mengirim kanal aktif ke `getPromoForMenu`.
- `20261211120000_promo_kanal_tiktok_go.sql` (**applied** + distempel; 399 promo lama tetap NULL): kolom `outlet_promos.apply_to_tiktok_go` boleh NULL (NULL = ikut `apply_to_food_apps`, jadi promo lama & editor marcom tidak berubah) + kolom baru ikut daftar WHEN kedua trigger. Editor admin punya saklar TikTok Go sendiri; POS membaca kolom ini untuk kanal `tiktok`/`tiktokgo`/`tiktok_go` (`tiktok_go` kini juga dianggap Food Apps). Panel kiri editor menampilkan harga normal per kanal, TikTok Go selalu baris sendiri.
- `20261211130000_promo_kanal_per_food_app.sql` (**applied** + distempel): kolom `apply_to_gofood`, `apply_to_grabfood`, `apply_to_shopeefood` (pola sama: NULL = ikut `apply_to_food_apps`) + kedua trigger. Editor admin: kartu "Food Apps" berisi saklar per aplikasi + tombol "Nyalakan/Matikan semua"; simpan menulis keempat kolom eksplisit dan `apply_to_food_apps` = minimal satu aplikasi menyala (dibaca marcom & bot CS). POS: `promoBerlakuDiKanal` memetakan gofood/grabfood/shopeefood/tiktok* ke kolomnya. Cek data sesudah apply: 293 baris sudah berisi `apply_to_tiktok_go` hasil simpan editor; 235 = false/false (setara perilaku lama), 58 = PROMO 12.12 (Food Apps nyala, TikTok Go mati — pilihan user).
- `20261211140000_promo_pembulatan_harga.sql` (**applied** + distempel): kolom `outlet_promos.pembulatan_harga` (NULL / 100 / 500 / 1000, CHECK) + kedua trigger. Harga sesudah diskon dibulatkan KE ATAS ke kelipatannya, dibatasi harga acuan kanal (`bulatkanHargaPromo`, kembar di pos-kasir `lib/promo-calculator.ts` dan admin `lib/hargaPromoPerKanal.ts`). Editor: pilihan "Bulatkan harga promo ke atas" (Tidak / Rp 100 / Rp 500 / Rp 1.000). Order Online belum punya kolomnya: promo per menu ber-pembulatan dikirim sebagai potongan nominal setara (harga menu − harga bulat); promo semua menu tidak dibulatkan di website.
- admin-dashboard promo: toggle Kasir Toko (Walk-in & Kiosk), validasi minimal satu kanal, ringkasan "Berlaku di: …", `apply_to_offline` di `PROMO_CONFIG_FIELDS`, pratinjau harga per kanal (`lib/hargaPromoPerKanal.ts`, meniru `resolveBasePrice` + pembulatan POS; Order Website = harga menu karena sinkron `base_price = price`).

## Gotcha
- **Konektor Supabase MCP menolak SQL ber-`DROP`** (juga `apply_migration`), walau user setuju. Ganti policy dengan `ALTER POLICY`, trigger dengan `CREATE OR REPLACE TRIGGER`.
- **POS sudah menghitung diskon dari harga channel** (`resolveBasePrice`): yang dulu salah hanya pratinjau admin.
- `MenuFormModal` punya `if (!open) return null` — hook (`useState`) wajib di atasnya (pola crash React #310).
- `kb_cs_ambil` menyaring menu ber-`strike_price` dari pengetahuan bot CS ("harga coret = deal TikTok").

## Verifikasi
- pos-kasir `promo-calculator.test.ts` 31/31 (6 uji kanal baru); tsc bersih kecuali 2 galat `.next/dev/types` basi.
- admin-dashboard: uji promo 66/66, `hargaPromoPerKanal.test.ts` baru; tsc bersih.
- Belum dicoba di browser / mesin kasir.

## Sisa pekerjaan
- **Backlog (keputusan user 11 Des):** promo POS belum berlaku di aplikasi pelanggan — `retail-gateway` & app Android/iOS tidak membaca `outlet_promos` (hanya voucher). Native POS/superapp tidak menghitung harga sama sekali. Detail di CLAUDE.md Backlog #4.
- Kartu promo admin kini menampilkan harga per kanal, kanal, nama, dan jadwal (dulu hanya harga kasir saat promo berjalan).
- Editor promo **marcom** (`apps/marcom/.../menu/promo`) belum punya toggle kanal kasir (aman: tidak menulis kolomnya, insert baru default true).
- `kb_cs_ambil` belum tahu `apply_to_offline` — bot CS bisa menyebut promo khusus Food Apps berlaku di toko.
- Migration rendydev404 `20300244000000_bbh_allow_manager_read.sql` & `20300251000000_allow_developer_marcom_edit_menu_prices.sql` belum pernah di-apply — perlu konfirmasi pemiliknya (perluasan baca harga beli ke RM/AM adalah keputusan terpisah).
- Data SKU SAOS CABE & SAOS TOMAT (Rp 35.000) tidak sesuai master; 12 menu punya harga coret ≤ harga jual (coretan tak tampil).
