# Session 2026-11-11: HPP November berlaku 1 Nov + Markup Mitra 10% → 15% (DB + 4 app)


**Status:** ✅ SELESAI & LIVE. DB: skrip HPP 1 Nov dijalankan + migration `20261111101413_mitra_markup_15_persen_november` applied & terstempel. Kode ter-merge ke `main` (`d7dee3b2f`) & ter-push → ke-4 app (admin-dashboard, finance, manager, bot) **deploy otomatis** lewat GitHub Actions.

**Sumber:** `HPP NOVEMBER.xlsx` (tab OFFLINE). Arsip: `SS COGS SET/input-hpp-november-berlaku-1nov-2026-11-11.sql`, baseline `SS COGS SET/BASELINE-sebelum-hpp-november-2026-11-11.txt`.

### 1. HPP internal: yang berubah cuma TANGGAL, bukan angkanya
Kolom **HPP + OPEX** di file November **identik sampai desimal** dengan yang sudah live sejak 2 Nov (dari `⛔SS HPP OCT 2026 v2.2.xlsx`) — ke-18 menu cocok. Jadi pekerjaannya hanya **menggeser tanggal mulai 2 Nov → 1 Nov**, menambal satu hari. Dampak 1 Nov: internal +Rp 548.864, mitra (basis) +Rp 672.393. `channel_hpp` (SS Online) tak disentuh. Struktur file: **HPP murni (B) × 1,10 = HPP + OPEX (C)**.

### 2. 🔴 Markup mitra 10% → **15%**, berlaku 1 Nov, Cileungsi IKUT

> ⛔ **SUDAH DIGANTI 25 Nov 2026: markup mitra mulai 1 Nov 2026 = 12%, bukan 15%.** Angka 15% di bagian ini tidak berlaku di periode mana pun. Lihat "Session 2026-11-25: Markup HPP Mitra 15% → 12%".
Sel **P3** tab OFFLINE: `MARKUP MITRA (dari HPP + OPEX) = 0,15 FIXED`; kolom I = C × 1,15, kolom M (`PROFIT HPP`) = I − C. **Keputusan owner 11 Nov 2026**, termasuk dua hal yang ditanyakan eksplisit: berlaku **1 Nov** (bukan mundur ke 1 Okt) dan **MITRA CILEUNGSI ikut 15%** (pengecualian ×1,10 miliknya berakhir 31 Okt).

| Periode | HPP mitra |
|---|---|
| sebelum 1 Okt 2026 | (HPP + OPEX) × 1,10 |
| 1 Okt – 31 Okt 2026 | (HPP + OPEX) × 1,00 (Cileungsi tetap × 1,10) |
| **mulai 1 Nov 2026** | **(HPP + OPEX) × 1,15** (semua mitra) |

**Dampak:** COGS mitra 1–10 Nov 191.711.904 → **217.500.572** (+Rp 25.788.668, ±75 jt/bulan) → laba & bagi hasil mitra turun sebesar itu. **Markup pusat = round(base × 1,15) − base**, BUKAN base − base/1,1 (itu rumus cabang Oktober).

### ⚠️ Gotcha: markup mitra ada di 5 tempat, konstanta DIDUPLIKASI di 9 berkas
Tidak ada modul bersama. Kalau satu diubah sendirian, Dashboard Kemitraan / Rangkuman Penjualan / layar HPP / bot menampilkan angka **berbeda untuk order yang sama** — gejala identik bug kategori `gas` (Session 2026-10-27).

- **DB:** `get_mitra_item_hpp` **dan** `get_owner_dashboard_summary` yang **menduplikasi markup inline** (2 CASE: `item_cogs` + `item_markup`), bukan memanggil fungsinya. `get_mitra_orders_summary` memanggil fungsi → ikut otomatis.
- **admin-dashboard:** `lib/hpp/fetchHpp.ts`, `lib/posReport/compute.ts`, `app/actions/mitraPnl.ts`, `dashboard/resep/HppDashboardView.tsx`, `OutletPricingView.tsx`
- **finance:** `lib/posReport/compute.ts` (**byte-identik** dengan admin — SALIN, jangan edit dua kali; dijaga `rangkumanPenjualan.parity.test.ts`). **HR juga punya salinannya** (`apps/HR/src/lib/posReport/compute.ts`) — markup mitra wajib ikut diubah di sana, `lib/eom/kasir.ts` (hanya memisahkan grup + label)
- **manager:** `app/page.tsx`, `app/reports/page.tsx`, `app/resep/*` · **bot:** `lib/server/telemetriNyata.ts`

**Penjaga baru:** `apps/admin-dashboard/src/lib/hpp/markupMitra.parity.test.ts` (14 test) menggagalkan CI kalau salah satu berkas menyimpang. Kontrol negatifnya diuji (satu berkas sengaja dirusak → test gagal menyebut berkasnya).

**Cabang tarif baru WAJIB dicek paling awal**, sebelum cabang Cileungsi — kalau tidak, Cileungsi tak akan ikut. Juga: `mitraMode` di `compute.ts` dapat nilai baru (4) supaya memo tidak tercampur antar-tarif.

### ⚠️ `get_owner_dashboard_summary` DI-PATCH TERARAH, bukan disalin ulang
Fungsi ~14 KB ini memuat `SET plan_cache_mode = force_custom_plan` + `SET search_path` yang **wajib** bertahan (tanpa yang pertama ia kena statement timeout 8 dtk — Session 2026-09-25/26). Menyalin 14 KB berisiko menjatuhkannya diam-diam, jadi migration membaca `pg_get_functiondef` lalu `regexp_replace` dengan penjaga: pola lama harus ketemu **tepat 1×** per CASE, hasil harus punya **tepat 2** kemunculan `1.15` + 2 cabang `2026-11-01` + cabang lama tetap 2, dan kedua `SET` masih ada. Idempoten (kalau sudah ada `1.15` → dilewati). Diverifikasi sesudah apply: `proconfig` tetap `{search_path, plan_cache_mode}`.

### Verifikasi (angka cocok Excel sampai rupiah)
| | hasil |
|---|---|
| COGS Agu/Sep/Okt internal & mitra | **nol bergeser**, cocok sampai sen dengan baseline |
| Ayam Sedang mitra 1 Nov | **17.443** = Excel kolom I (17.443,085) |
| Paket SAPI SEDANG + AQUA | **19.090** = Excel (19.089,655) |
| Cileungsi 31 Okt → 1 Nov | 16.216 → **17.443** |

Uji: admin-dashboard **1120 lulus**, finance 351 lulus, bot 303 lulus; type-check **0 error** di 4 app; build admin-dashboard sukses. (4 kegagalan `opex.parity.test.ts` di finance = **pre-existing**, dari WIP "Head Office" pihak lain yang belum disalin ke finance — bukan regresi sesi ini.)

**Kontrol negatif sebelum menulis apa pun:** `ubah_hpp_menu` dipanggil lalu di-RAISE EXCEPTION sengaja → membuktikan RPC memang menulis (Ice Tea 1 Nov 4800 → 5280) DAN exception benar-benar membatalkannya (0 baris, kembali 4800).

⚠️ **Asersi COGS sengaja DI LUAR transaksi.** Percobaan pertama memuat asersi COGS 3 bulan di dalam blok yang sama dan koneksinya terputus sebelum COMMIT (diperiksa: 0 baris tertulis, rollback bersih — `get_mitra_item_hpp` per baris atas ~84 rb order terlalu berat). Aman dipindah karena baris riwayat ber-`berlaku_mulai` 1 Nov **secara struktural tak bisa** menyentuh bulan sebelumnya, dan Asersi C (31 Okt tak bergeser) membuktikan batas itu di dalam transaksi.

### Hal di luar HPP yang ketemu & keputusan owner
- **Gramasi MINYAK & FOIL — SUDAH DIKERJAKAN**, lihat bagian terpisah di bawah. (Sempat di-hold di tengah sesi, lalu dilanjutkan.) Lettuce Ayam Besar (Excel 30 vs DB 65) & Mix Jumbo tertukar — keduanya **sudah diputuskan 21 Okt** bahwa DB benar, tapi **Excel belum dikoreksi** dan akan terus terbawa ke revisi berikutnya; sesi ini tidak menyentuhnya.
- **Excel memakai YIELD, DB tidak** — ini akar kenapa panel HPP Dinamis selalu 13–33% di bawah `hpp_override`. Tab `dBASE VENDOR` punya kolom "ISI / YIELD EFEKTIF": AYAM 1 kg → 666,67 g (Rp 81/g) vs DB Rp 51,50/g; SAPI 2.000 g → 1.333,33 g (Rp 78,75 vs 52,50); KENTANG yield 96%. Juga beda: **TUM** Excel 29,4/g (ditulis "manual"; hitungan batch Excel sendiri 19,12) vs DB **100/g**; PLASTIK 240 vs 900; GARAM 1 bal 5.000 g vs DB 10.000 g. Menyatukannya = pekerjaan tersendiri, bukan bagian input HPP.
- **Paket Bundling Aqua sudah benar** — 13 paket `+ AQUA` ada di DB, `is_package=true`, `hpp_override` kosong (ikut komponen), hasilnya cocok Excel.
- 🔴 **Belum dikerjakan:** paket **"New sosis + Mix Jumbo"** berisi **"Original Mix Jumbo (Online)"** yang HPP-nya **0**, bukan Mix Jumbo offline (Excel: `SUKA SAUSAGE + MIX JUMBO (32)`). 37 porsi terjual 28 Okt–10 Nov, masih jalan → HPP kurang ±Rp 1.051.566. Menunggu owner cek apakah paket ini memang untuk kanal online.
- **Combo 5** masih `hpp_override` beku 40.600 padahal isinya cuma Ice Tea ×2 (10.560) — sudah tercatat sebagai "Combo 5 aneh". **Paket Berlima** Excel pakai Ice Tea ×5, DB Orange Juice ×5 (HPP sama, nol dampak rupiah).

### Catatan untuk tim lain
WIP **"Head Office"** (penggantian istilah di 5 berkas OPEX admin-dashboard + `useSalesDaily.ts` + `managementFee.ts` baru) ada di working tree dan **belum disalin ke finance**, sehingga 4 test `opex.parity.test.ts` sedang merah. Tidak disentuh sesi ini dan **tidak ikut ter-commit**. Itu memang fungsi test tersebut — menahan sebelum ter-deploy.

**UTANG REPLAY:** `get_mitra_item_hpp` & `get_owner_dashboard_summary` juga didefinisikan migration bertimestamp **2030** (`20300125000000`, `20300250000000`) yang terurut SETELAH berkas ini → replay dari nol menimpa balik. Produksi aman (sudah terstempel). Timestamp 2030 tak dipakai karena ditolak `migration-timestamp-lint`.

### Lanjutan 11 Nov: gramasi MINYAK & FOIL 5M (migration `20261111120320`, applied & terstempel)

**Aturan owner:** MINYAK — *"menu yang original 25 gram, suka suka 50 gr"*. Resep `Shawarma %` → **25 g**, resep `Suka %` → **50 g** (8 baris berubah: Mix Besar & ketiga Jumbo & 2 Best Seller TURUN 35/40→25; **Suka Beef & Suka Chicken NAIK 25→50**). Menu Online tak punya baris MINYAK. FOIL 5M ikut tab SIZE: **25→33, 28→36, 32→40 cm** (23 baris; menu Online ikut, Reguler/BOGO tak punya FOIL sejak `20261021120000`).

**Ukuran dibaca dari bahan KULIT** pada resep yang sama, bukan dari nama resep — tahan terhadap rename menu.

#### 🔑 Metode yang dipakai & kenapa bisa dipercaya
Sama seperti yang membuktikan Extra Keju memang 2 lembar: resep yang memotong **lebih** dari kenyataan membuat opname menemukan fisik > sistem (selisih **positif**), dan sebaliknya. **Kontrolnya:** KULIT 25/28/32 dan PAPER WRAP (1 pcs/porsi, juga dikirim dari Gudang Pusat) bermedian selisih **tepat 0** → metode ini memang bisa membedakan resep yang pas, dan confounder "kiriman belum diverifikasi" ternyata kecil.

Hati-hati menafsirkan bahan lain: **TUM** (median +1.315 g) & **lettuce** (+3.690) bias positif karena TUM **diproduksi di outlet** dan lettuce **drop-ship** — inflow-nya tak selalu masuk ledger, **bukan** tanda resep salah. **MAYONAISE** bias negatif (−1.146) karena ikut terpakai membuat TUM, pemakaian yang tak ada di resep menu mana pun.

#### MINYAK — perubahan SEJALAN dengan data
Oktober: dipotong sistem **1.738.351 g**, selisih opname **+503.743 g** (62% baris positif) → pemakaian **NYATA ≈ 23,3 g/porsi**. Resep lama 30,4 g/porsi (+30,8%); sesudah perubahan 27,6 (+18,7%). Membaik, belum nol — 25/50 adalah standar operasional pilihan owner, bukan hasil optimasi terhadap opname. (Usul 25 g seragam akan memberi +8%, tapi owner memilih per-kategori.)

#### 🔴 FOIL — perubahan BERTENTANGAN dengan data, dan itu keputusan owner
Selisih opname FOIL Oktober **NEGATIF −719.491 cm**: fisik lebih **rendah** dari sistem → lapangan memakai foil **LEBIH BANYAK** (**≈57,2 cm/porsi**) daripada resep lama (40,5), bukan lebih sedikit. Menurunkannya ke 36,1 memperlebar selisih (perkiraan **≈ −1,12 jt cm/bulan**). Owner diberi tahu angka ini beserta dua alternatif (biarkan & selidiki di outlet, atau naikkan mendekati pemakaian nyata) dan **tetap memilih mengikuti Excel**.

**TERBUKA:** cari sebab pemakaian FOIL 41% di atas standar — cara potong crew, sisa ujung roll, atau roll rusak yang tak tercatat sebagai waste. Jangan tafsirkan selisih opname FOIL yang makin negatif sebagai bug baru; itu konsekuensi yang sudah diketahui dari keputusan ini.

#### Dampak laporan: NOL
`hpp_override` tidak disentuh, dan **`get_hpp_periode` terbukti nol pemakaian** di kode app (yang dipakai hanya `get_hpp_dinamis_*` di panel pembanding `apps/stok`). Jadi laba/COGS/bagi hasil **tidak bergeser**. Yang berubah hanya potongan stok untuk order berikutnya + HPP teoritis di panel HPP Dinamis. Berlaku **ke depan saja**; ledger historis tak dikoreksi (pola K1 2026-09-09).
