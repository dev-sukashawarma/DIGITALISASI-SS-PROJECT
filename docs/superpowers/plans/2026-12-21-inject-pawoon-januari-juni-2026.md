# Plan: Inject Data Penjualan Pawoon Januari–Juni 2026 (versi ringan)

**Tanggal:** 2026-12-21
**Tujuan:** melengkapi laporan penjualan di database dengan penjualan Pawoon Januari–Juni 2026, untuk semua outlet yang punya penjualan di Pawoon pada periode itu (termasuk outlet yang kini sudah tutup).
**Sumber data:** file Excel ekspor Pawoon ("Detail Transaksi Produk").
**Syarat utama:** data harus **sangat ringan**, karena ini hanya pelengkap laporan penjualan.
**Branch kerja:** `dev-sukashawarma/PROJECT-IMPORT-PAWOON`

---

## Kondisi awal (diukur 2026-12-21, DB produksi)

| Periode | Order Pawoon (`customer_name='Pawoon Import'`) |
|---|---|
| Jan–Jun 2026 | 0 (Juni hanya berisi 31 order uji coba sistem baru) |
| **Jul 2026** | **20.195 struk, 28.083 baris item, Rp1.226.105.000, 19 outlet, 1–30 Jul** |

- Tabel `orders` berisi ±173 ribu baris (263 MB) dan `order_items` ±187 ribu baris (165 MB). Semua laporan penjualan membaca view yang menghitung langsung dari kedua tabel ini (`sales_daily_spv`, `menu_sales_spv`, `sales_items_spv`, …); tidak ada tabel ringkasan.
- Kalau di-inject per struk seperti Juli, 6 bulan ≈ 120 ribu order + 170 ribu item: tabel `orders` membengkak ±70% dan semua laporan ikut melambat. Kapasitas DB kecil (pernah beku 12 & 14 Des).
- Guard BOM live masih utuh: `trg_process_bom_stok` melewati order ber-`external_order_id` → order Pawoon **tidak memotong stok**.
- Importer web lama (`/dashboard/pawoon-import`) sudah dihapus 12 Okt 2026 (commit `97c469810`); logika parsernya bisa dipulihkan dari `97c469810^`.
- Constraint `order_items.quantity` sekarang hanya `> 0` (batas maks 10 sudah tidak ada) → qty ringkasan boleh satu baris.

### Temuan channel di data Juli

Pawoon hanya mencatat **dua channel: Offline dan Food Apps**. Tidak ada keterangan Food Apps-nya GoFood, GrabFood, atau ShopeeFood.

| Data Juli (completed) | Struk | Nilai item | Tampil di laporan sebagai |
|---|---|---|---|
| Offline, `channel='pos'` | 10.003 | Rp485,1 jt | POS PAWOON ✅ |
| Offline, `channel` kosong | 2.501 | Rp127,0 jt | POS PAWOON ✅ |
| Food Apps, `channel='food_apps'` | 6.200 | Rp498,4 jt | Food Apps (generik) ✅ |
| Food Apps, `channel` kosong + `sales_source='grabfood'` | 1.372 | Rp106,9 jt | **GrabFood ❌ salah label** |
| Item TikTok Go di dalam struk Food Apps/Offline | 8 | Rp6,6 jt | item combo yang ditandai owner selalu TikTok Go |

→ Untuk Jan–Jun, Food Apps **tidak boleh** dilabeli `grabfood`. Penanda yang benar adalah `channel='food_apps'`, yang dikenali laporan sebagai "Food Apps" generik, dan trigger `trg_a_orders_sales_source_dari_channel` tidak menimpanya.
→ 1.372 order Juli yang salah tampil sebagai GrabFood dicatat sebagai **pekerjaan terpisah** (perlu persetujuan; tidak dikerjakan di plan ini).

### Hasil scan file Januari & Februari 2026 (21 Des 2026)

File: `Laporan Transaksi Penjualan January|February 2026.xls` (akun Pawoon "SUKA Shawarma – Semua Outlet").
- Data per bulan terpecah di **2 sheet: `DTP-1` + `DTP-2`** (Pawoon memotong 10.000 struk per sheet). Sheet `Laporan Cicilan` kosong. Parser wajib membaca keduanya; Σ dua sheet = Grand Total (Jan Rp993.782.000 ✓, Feb Rp781.071.000 ✓).
- **Ada 3 channel, bukan 2**: kategori `SS TIKTOK GO` itu nyata (paket/Best Seller TikTok Go).

| Bulan | Offline | Food Apps | TikTok Go |
|---|---|---|---|
| Jan | 12.647 struk · Rp680,4 jt | 2.746 · Rp196,1 jt | 2.470 · Rp117,3 jt |
| Feb | 9.675 · Rp506,5 jt | 2.456 · Rp187,5 jt | 1.845 · Rp87,2 jt |

  → TikTok Go diringkas sebagai channel ketiga: `channel='tiktokgo'`, `sales_source='tiktok'`, item `tiktok_go`.
- **Hanya 11 outlet internal**: BCC (=Cimanggu), Beji, Cirendeuu (=Cirendeu), Depok (=Depok Sukmajaya), Empang, Jagakarsa, Jatiasih, Jatiwaringin, Pajajarann (=Pajajaran), Paledang, Sawangan (=Sawangan (Internal)). Semua cocok dengan outlet di DB. Paledang di DB hanya ada sebagai `MITRA PALEDANG` → dipetakan ke sana (perlu dikonfirmasi). Dramaga belum muncul.
  → **Outlet mitra** (Cibinong, Cibubur, Sentul, Kalisari, Pekayon, Ciseeng, Cicurug) tidak ada di ekspor ini. Di Juli mereka diekspor dari akun Pawoon terpisah ("SUKA Shawarma PARTNERSHIP") → butuh ekspor dari akun itu.
- Void: baris bertanda `Void` dengan qty & nilai negatif (Jan 93 baris, Feb 71).
- Mapping menu: 69 nama unik; 18 di antaranya modifier gratis (dibuang) dan 1 baris kosong. **Yang belum terpetakan hanya 10 produk**, dan tidak satu pun punya padanan di `menu_items`:
  `BEST SELLER - ORI AYAM JUMBO` (586 pcs, Rp17,6 jt), `PAKET SHARING RAMADAN` (29), `PAKET RAMADAN EXTRA 1` (19), `PAKET RAMADAN COMBO` (7), `PAKET RAMADAN KOMPLIT 2` (3), `PAKET RAMADAN KOMPLIT 1` (1), `PAKET RAMADAN EXTRA 2` (1), `SS PACK MIX ORI` (3), `SS PACK SAPI ORI` (2), `SS PACK AYAM ORI` (1).

---

### Log eksekusi

- **21 Des 2026 ±13.23 WIB — menu arsip:** 13 menu `<nama> (Arsip Pawoon)` dibuat (`scripts/pawoon/buat_menu_arsip.js`; disetujui user): 10 produk baru + Shawarmie Ayam/Sapi/Duo Varian. Diverifikasi: `is_available=false`, `is_hidden_pos=true`, tidak online/app/order-online, kategori kosong; trigger mencatat riwayat HPP awal bernilai NULL. Akhiran "(Arsip Pawoon)" mencegah bentrok dengan `order_items_isi_menu_dari_nama` (butuh tepat 1 nama cocok).
- **Shawarmie Juli disambung:** 346 baris `order_items` Pawoon Juli (`menu_item_id` NULL karena menu lama dihapus → FK SET NULL) di-UPDATE ke menu arsip: Ayam 157, Sapi 189.
- **21 Des 2026 ±13.35 WIB — PILOT JANUARI DITULIS:** 1.068 order + 7.102 item. Verifikasi DB: per channel completed FA Rp197.738.000 / OFF Rp682.019.000 / TTG Rp117.731.000; void (item) Rp3.706.000; NET Rp993.782.000 = Grand Total; 11 outlet cocok satu per satu; 0 baris `ledger_stok` dari order ringkasan; 0 item tanpa menu; semua `order_type='regular'`, `order_number` terisi; total order void = 0 (handle_void_order).
- Tablet POS: native tidak berbunyi untuk `source='pos'`; tarikan order di-debounce/throttle; `send-fcm` melewati `source='pos'`.
- Cache laporan admin (disk server): bila laporan Januari pernah dibuka sebelumnya, tekan **Segarkan** di halaman laporan.

## Model data ringan: ringkasan harian

Excel per struk **diringkas di laptop** sebelum dikirim ke DB. Yang masuk DB:

**1 baris `orders` = 1 outlet × 1 tanggal × 1 channel × 1 status**

| Kolom | Isi |
|---|---|
| `external_order_id` | `PAWOON-RINGKAS-<outlet_id 8 huruf>-<YYYYMMDD>-<OFF\|FA\|TTG>-<OK\|VOID>` (kunci idempoten: kalau sudah ada → dilewati) |
| `customer_name` | `'Pawoon Import'` (penanda yang sama dengan Juli) |
| `source` / `channel` / `sales_source` | Offline: `pos` / `pos` / `pos` · Food Apps: `pos` / `food_apps` / `food_apps` · TikTok Go: `pos` / `tiktokgo` / `tiktok` |
| `status` | `completed`; baris void/refund diringkas ke order terpisah `cancelled` (metodologi NET tetap bisa dihitung) |
| `total_amount` | Σ kolom Total Excel untuk kelompok itu (sudah net) |
| `payment_method` | `NULL` (campuran; ringkasan tidak punya satu metode bayar) |
| `created_at` | tanggal itu pukul 12:00 WIB |
| `notes` | `Ringkasan Pawoon — <n> struk — Food Apps (GoFood/GrabFood/ShopeeFood tidak dibedakan di Pawoon)` atau `… — Offline` |

**1 baris `order_items` = 1 menu dalam ringkasan itu**: `quantity` = Σ qty, `subtotal` = Σ (harga × qty), `unit_price` = subtotal ÷ qty, `channel` per item (`offline`/`food_apps`; combo pada daftar owner → `tiktok_go`).

**Perkiraan ukuran** (dari pola Juli: 936 ringkasan-hari & 8.793 baris menu per bulan):
6 bulan ≈ **±5.600 order + ±53 ribu item**, sekitar **20× lebih ringan** dari per struk.

**Yang tetap akurat:** omzet per outlet per hari, per channel (Offline, Food Apps, TikTok Go), qty & omzet per menu, total bulanan.
**Yang sengaja dikorbankan:**
- Jumlah struk/transaksi dan rata-rata per struk di laporan (laporan menghitung 1 ringkasan = 1 order; jumlah struk asli hanya ada di `notes`).
- Laporan per jam (semua jatuh di pukul 12:00).
- Rincian per metode bayar.
- Rincian Food Apps per aplikasi (memang tidak ada di Pawoon).

## Aturan parser yang dibawa dari import Juli

1. Channel per **baris** dari nama produk/kategori: `FOOD APPS…`/kategori `FOOD APPS` → Food Apps; `BEST SELLER…`/kategori `SS TIKTOK GO` → item `tiktok_go` (dimasukkan ke ringkasan channel struknya); selain itu → Offline.
2. Modifier `+ …` harga 0 dibuang; modifier berbayar (`+ EXTRA KEJU`) jadi item.
3. Status `Void`/`Refund` → masuk ringkasan `cancelled`.
4. Waktu struk dibaca sebagai WIB.
5. Item yang **selalu `tiktok_go`** (keputusan owner 29 Jul): Best Seller 2, Best Seller (Mix Jumbo), SHAWARMA DUO COMBO, TRIPLE COMBO, Suka duo Favorite, SUKA TRIPLE FAVORIT, SHAWARMIE DUO VARIAN, MIX CHEESE COMBO, SUKA PREMIUS KRISPY, PAKET NONGKI 1/2, PAKET SPESIAL SUKA LOVERS, DOUBLE SUKA, MEGABITE COMBO, PAKET MOOD, TRIPLE SERU, PAKET NIKMAT, PAKET COUPLE.
6. Validasi Excel vs DB memakai filter status yang sama di kedua sisi (NET vs NET, atau completed vs completed).

---

## Tahap 0 — Kumpulkan file Excel (user)

- [ ] Ekspor dari Pawoon: **Laporan → Detail Transaksi Produk**, per outlet, per bulan (Jan–Jun 2026).
- [ ] Simpan di satu folder, mis. `D:\MIT\CLAUDE CODE PROJECT\SS DIGITAL PROJECT\PAWOON JAN-JUN 2026\<YYYY-MM>\<outlet>.xls`.
- [ ] Catat **Grand Total** per outlet per bulan dari layar Pawoon (angka pembanding).

## Tahap 1 — Alat CLI

Lokasi `scripts/pawoon/`, dijalankan dari root dengan `node`. Kunci service role dibaca dari `apps/admin-dashboard/.env.local` dan tidak pernah dicetak.

- [x] `lib/parse.js` — port parser `97c469810^:…/actions/pawoon.ts` + `lib/pawoonProduct.ts` (fungsi murni, tanpa DB).
- [x] `lib/ringkas.js` — kelompokkan baris → ringkasan outlet × tanggal × channel × status, item per menu.
- [x] Uji unit (5 lolos, `node --test scripts/pawoon/lib/ringkas.test.js`): modifier gratis/berbayar, void, struk campur channel, item wajib tiktok_go, format tanggal, Σ ringkasan = Σ Excel.
- [ ] `scan.js <folder>` — daftar outlet & produk unik + total per file (tanpa tulis DB).
- [x] `inject.js --file <xls> [--bulan YYYY-MM] [--apply]` (tanpa `--apply` = uji coba) — idempoten lewat `external_order_id` ringkasan, insert batch kecil.
- [ ] `verify.js --bulan YYYY-MM` — DB vs Excel per outlet per hari per channel (omzet, qty per menu).

## Tahap 2 — MAPPING (disetujui dulu sebelum inject)

### 2a. Outlet
- [ ] `scan.js` → daftar nama outlet Pawoon Jan–Jun.
- [x] Cocokkan ke `outlets` (buang `suka shawarma ` / `mitra ` + alias lama: `cirendeuu→cirendeu`, `kota wisata→cibubur`, `depok→depok sukmajaya`, `bcc→cimanggu`, `pajajarann→pajajaran`).
- [x] Hasil → `scripts/pawoon/mapping/outlet_map.json` (11 outlet akun internal; Paledang → MITRA PALEDANG disetujui user 21 Des) + lembar review Excel.
- [ ] Outlet yang tidak ada di DB: putuskan per outlet — dibuatkan outlet berstatus tutup (lewat jalur resmi), digabung ke penerusnya, atau dilewati.

### 2b. Item menu
- [ ] Produk unik dikurangi kunci yang sudah ada di `apps/admin-dashboard/src/data/pawoon_item_map.json` (66 entri, menu Juli).
- [ ] Lembar review Excel: `nama Pawoon | usulan menu DB | channel | qty 6 bulan | omzet 6 bulan`.
- [ ] Owner/user memutuskan tiap baris: petakan ke menu yang ada, atau "tanpa menu" (`menu_item_id = NULL`, nama Pawoon disimpan) untuk menu lama. Tidak membuat `menu_items` baru.
- [ ] Simpan sebagai `scripts/pawoon/mapping/item_map_jan_jun.json`; alat menolak inject bila masih ada produk yang belum diputuskan.

### 2c. Gerbang persetujuan
- [ ] User menyetujui outlet_map & item_map sebelum Tahap 3.

## Tahap 3 — Pemeriksaan DB sebelum inject

Hasil pemeriksaan trigger 21 Des 2026:
- `orders_sales_source_check` **menolak `food_apps`** → Food Apps = `channel='food_apps'` + `sales_source='pos'`.
- `handle_void_order` menolkan `total_amount` order `cancelled` saat insert → nilai void hanya tersimpan di item (sama seperti order batal biasa).
- `handle_new_order_notification` memanggil edge function `send-fcm` untuk SETIAP insert; `send-fcm` (v19) langsung melewati `source='pos'` → tidak ada push ke tablet, hanya 1 panggilan HTTP per order (dicicil, batch 25 + jeda).
- `trigger_order_push_notification` hanya `status='pending'`; `order_tandai_big_order` & alert voucher bot CEO butuh `discount_amount > 0` → tidak kena.
- `apply_buy_x_get_y_redemption` hanya untuk baris `is_promo_reward` → tidak kena. `assign_order_number` mengisi `order_number` (menambah baris `outlet_order_counters` untuk tanggal lama).
- Menu Shawarmie Ayam/Sapi/Duo Varian di mapping Juli sudah dihapus dari `menu_items` → disimpan tanpa `menu_item_id`.

Uji coba Jan+Feb (21 Des): Σ Total = Grand Total kedua file; 31.838 struk → **2.031 order + 13.362 item**; 0 outlet/menu tak terpetakan; 0 order ringkasan sudah ada.


- [ ] Daftar trigger `orders` & `order_items` (`pg_trigger`); pastikan aman untuk order ringkasan bertanggal Jan–Jun: BOM (guard), `sales_source` dari channel (tidak menyentuh `food_apps`), promo/kuota, nomor antrian, pengisi `menu_item_id` dari nama.
- [ ] Pastikan pembaca `sales_source` mentah (`menu_sales_spv`, `sales_hourly_spv`, tab Pendapatan Outlet finance) memperlakukan `food_apps` sebagai Food Apps, bukan jatuh ke POS. Bila tidak, pakai nilai lain yang dikenali tanpa mengubah kode.
- [ ] Uji 1 ringkasan di `BEGIN … ROLLBACK`: 0 baris `ledger_stok`, `stok_balance` tidak berubah, laporan membaca channel dengan benar.
- [ ] Inject dijadwalkan dini hari (orders ada di publikasi realtime; volume ringkasan kecil, tapi tetap di luar jam operasional).

## Tahap 4 — Inject per bulan (Januari = pilot)

Untuk setiap bulan, urut Jan → Jun:
- [ ] `--dry-run` → struk asli, jumlah ringkasan, omzet NET & completed per outlet per hari; 0 outlet/item tak terpetakan.
- [ ] Cocokkan dengan Grand Total Pawoon per outlet; selisih harus terjelaskan.
- [ ] `--apply`.
- [ ] `verify.js` → DB = Excel per outlet per hari per channel; `ledger_stok` +0 baris; aturan tiktok_go terpenuhi.
- [ ] Setelah Januari lolos, cek tampilan laporan (Tahap 5) dulu sebelum Feb–Jun.

## Tahap 5 — Laporan & cache

- [ ] Admin-dashboard: `bumpDayGenerations(dates)` untuk tanggal yang di-inject (cache laporan tahan redeploy).
- [ ] Cek Rangkuman Penjualan / Laporan POS di admin, finance, HR, manager untuk Jan–Jun: omzet, Offline vs Food Apps, qty per menu.

## Risiko & batasan yang disepakati

- **Hanya laporan penjualan.** HPP/Laba Rugi Jan–Jun tidak dijadikan acuan (`menu_hpp_pada` memakai HPP paling awal di sistem, bukan HPP sebenarnya saat itu).
- **Jumlah struk & laporan per jam Jan–Jun tidak akurat** (konsekuensi model ringkasan; jumlah struk asli ada di `notes`).
- **Dashboard mitra** akan ikut menampilkan penjualan Jan–Jun outlet mitra. Konfirmasi ke owner.
- Closing Agustus–November tidak tersentuh.

## Rollback

Per outlet × bulan lewat penanda `external_order_id LIKE 'PAWOON-RINGKAS-%'` (hapus `order_items`, lalu `orders`). Volumenya kecil, tapi skrip `rollback.js` **hanya dijalankan dengan persetujuan eksplisit user**.

## Di luar plan ini (perlu keputusan terpisah)

- [ ] Juli: 1.372 order Food Apps Pawoon (Rp106,9 jt) tampil sebagai **GrabFood** karena `channel` kosong + `sales_source='grabfood'`. Perbaikan = `UPDATE channel='food_apps'` (dan `sales_source`) pada order itu → mengubah angka laporan Juli per channel (total omzet tidak berubah). Perlu persetujuan owner.

## Definisi selesai

- [ ] Jan–Jun 2026 masuk untuk semua outlet yang punya penjualan Pawoon; DB = Excel per outlet per hari per channel.
- [ ] Total tambahan ≤ ±6 ribu order & ±60 ribu item; 0 perubahan stok; 0 item tak terpetakan.
- [ ] Food Apps tercatat sebagai "Food Apps" generik, dengan catatan bahwa aplikasinya tidak diketahui.
- [ ] Log sesi `docs/sesi/<tanggal>-inject-pawoon-januari-juni-2026.md` + baris indeks di CLAUDE.md & `docs/sesi/README.md`.

### Februari 2026 — applied 21 Des 2026 ±13:40 WIB (setelah user konfirmasi laporan Januari sesuai)
- 963 order + 6.260 item; 0 item tanpa menu; 0 baris ledger_stok terkait; order_number terisi semua; tanggal 1–28 Feb pukul 12:00.
- Completed: FA Rp188.479.000 · OFF Rp507.606.000 · TTG Rp87.625.000 = Rp783.710.000; item void Rp2.639.000 → NET Rp781.071.000 = Grand Total Excel.
- Catatan: timeout `posReport.orders` 13:30 WIB bukan akibat inject (log Postgres: lonjakan timeout DB-wide 13:00–13:07 terjadi sebelum ada penulisan; query harian Pawoon ~150 ms). Akar: 12 hari paralel di `load.ts` — usulan perbaikan terpisah, belum dikerjakan.

### Maret & April 2026 — applied 21 Des 2026
- Mapping baru: outlet OT-377212 → SUKA SHAWARMA DRAMAGA (muncul mulai April); 3 menu arsip baru (kategori Pawoon "SUKA SUKA EVENT"): PAKET SUKAcita Fitri 75.000 (1fe17985…), Lebaran 140.000 (a9ce9a10…), Raya 178.000 (7927819d…) — dibuat lewat `buat_menu_arsip.js`, pola sama dengan 13 menu arsip sebelumnya.
- Maret: 1.055 order + 6.952 item, 11 outlet; completed Rp981.990.000 − void Rp5.059.000 = NET Rp976.931.000 = Grand Total.
- April: 1.014 order + 6.312 item, 12 outlet; completed Rp842.886.000 − void Rp4.475.000 = NET Rp838.411.000 = Grand Total.
- Keduanya: 0 item tanpa menu, 0 baris ledger_stok, order_number terisi semua.

### Mei & Juni 2026 — applied 21 Des 2026
- 3 menu arsip baru (Juni, event Piala Dunia): SUKA PILDUN 83.200 (950897a2…, kategori Pawoon SUKA SUKA EVENT), PAKET JUARA 83.000 (aa9760f2…) & PAKET NOBAR 84.000 (b5f8af6e…), keduanya kategori "SS TIKTOK GO" → channel TikTok Go. Total menu arsip: 19.
- Mei: 1.086 order + 6.837 item, 12 outlet; NET Rp872.639.000 = Grand Total.
- Juni: 1.104 order + 6.511 item, 12 outlet; NET Rp821.125.800 = Grand Total.

### Rekap akun internal Jan–Jun 2026 (semua cocok Grand Total; 0 item tanpa menu; 0 ledger_stok)
| Bulan | Order | Item | NET |
|---|---|---|---|
| Jan | 1.068 | 7.102 | Rp993.782.000 |
| Feb | 963 | 6.260 | Rp781.071.000 |
| Mar | 1.055 | 6.952 | Rp976.931.000 |
| Apr | 1.014 | 6.312 | Rp838.411.000 |
| Mei | 1.086 | 6.837 | Rp872.639.000 |
| Jun | 1.104 | 6.511 | Rp821.125.800 |
| **Total** | **6.290** | **39.974** | **Rp5.283.959.800** |

Sisa: outlet mitra (akun Pawoon PARTNERSHIP).

### Akun PARTNERSHIP (outlet mitra) — Januari & Februari 2026, applied 21 Des 2026
- Mapping 7 outlet (nama Pawoon "SUKA SHAWARMA X" → "MITRA X"): OT-371103 Batu Ampar, OT-369226 Cibinong, OT-372689 Kalisari, OT-370917 Ciseeng, OT-370130 Citayam, OT-371612 Pekayon, OT-370729 Tebet. Batu Ampar/Ciseeng/Citayam/Tebet kini `inactive` — tetap diterima (yang ditolak hanya pending/test).
- **Gotcha:** ID struk Pawoon TIDAK unik lintas outlet — QD86FLKYG4NK4 (8 Feb) dipakai Citayam (Rp53.000) dan Tebet (Rp60.000). `ringkas.js` kini mengunci struk per `kodeOutlet|ID struk`; pengaman "struk beda tanggal" tetap. Hasil file internal tidak berubah (dicek ulang Feb: 963 order sama).
- Jan: 670 order + 3.562 item, NET Rp398.213.000 = Grand Total. Feb: 603 order + 3.091 item, NET Rp299.886.000 = Grand Total. 0 item tanpa menu, 0 ledger_stok.
- Sisa: file PARTNERSHIP Maret–Juni.
- PARTNERSHIP Mar: 651 order + 3.485 item, NET Rp384.917.000 = Grand Total. Apr: 548 order + 2.791 item, NET Rp292.949.000 = Grand Total (Batu Ampar hanya 92 struk di April). 0 item tanpa menu, 0 ledger_stok. Sisa: PARTNERSHIP Mei–Juni.
- PARTNERSHIP Mei: 515 order + 2.755 item, 6 outlet (Batu Ampar sudah tidak ada), NET Rp275.344.500 = Grand Total. Jun: 518 order + 2.830 item, 7 outlet, NET Rp312.789.400 = Grand Total.
- Outlet baru Juni: OT-378779 "SUKA SHAWARMA KOTA WISATA" → MITRA CIBUBUR (mengikuti mapping impor Juli, commit 01f7a38aa). Juni = bulan buka Cibubur (order DB pertama sebelumnya 1 Jul).

### REKAP AKHIR — inject Pawoon Jan–Jun 2026 SELESAI (21 Des 2026)
| Akun | Order | NET |
|---|---|---|
| Internal (12 outlet, termasuk Paledang) | 6.290 | Rp5.283.959.800 |
| PARTNERSHIP (8 outlet mitra) | 3.505 | Rp1.964.098.900 |
| **Total** | **9.795** (58.488 item) | **Rp7.248.058.700** |
Semua bulan × akun = Grand Total Excel; 0 item tanpa menu; 0 baris ledger_stok; order_number terisi semua. Catatan: Σ subtotal item bisa sedikit > total_amount (diskon tingkat struk, mis. internal Feb +Rp104.000) — total_amount yang benar.

### Label Food Apps Juli — diperbaiki 21 Des 2026 (permintaan user)
- 1.377 order Pawoon Juli (`channel` NULL + `sales_source='grabfood'`; 1.372 completed Rp106.863.000 + 5 void) → `channel='food_apps'`. Dalam satu blok DO dengan asersi: tepat 1.377 baris, ledger_stok terkait tidak berubah. Food Apps Pawoon Juli kini 7.613 order, Rp611.254.000. `sales_source` tetap `grabfood` (laporan resolve `channel` dulu).
- Percobaan pertama dibatalkan otomatis oleh pengaman yang menghitung SELURUH ledger_stok (+11 dari penjualan live) → pengaman diganti hitung baris terkait saja.
