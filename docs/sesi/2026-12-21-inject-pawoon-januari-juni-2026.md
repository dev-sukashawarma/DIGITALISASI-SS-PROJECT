# Session 2026-12-21: Inject penjualan Pawoon Januari–Juni 2026 sebagai ringkasan harian (DB)

Sebelumnya hanya Juli 2026 yang ada di DB (impor per struk, `customer_name = 'Pawoon Import'`).
Januari–Juni sekarang masuk dari ekspor Excel Pawoon ("Laporan Transaksi Penjualan"),
dua akun: **internal** (12 outlet, termasuk Paledang) dan **PARTNERSHIP** (8 outlet mitra).
Tujuannya melengkapi laporan penjualan. Datanya dibuat sengaja ringan (permintaan owner).

Rencana lengkap + log eksekusi: [docs/superpowers/plans/2026-12-21-inject-pawoon-januari-juni-2026.md](../superpowers/plans/2026-12-21-inject-pawoon-januari-juni-2026.md).
Skrip: `scripts/pawoon/` (`inject.js`, `buat_menu_arsip.js`, `lib/`, `mapping/`).

## Model data: 1 order per outlet × hari × channel × status

- `external_order_id = 'PAWOON-RINGKAS-<kodeOutletPawoon>-<YYYYMMDD>-<OFF|FA|TTG>-<OK|VOID>'`,
  `created_at` = 12:00 WIB, jumlah struk asli dicatat di `notes`, `customer_name = 'Pawoon Import'`.
- Item = agregat per menu (qty & subtotal dijumlah; `unit_price = subtotal / qty`).
- `total_amount` = Σ kolom Total Pawoon (sudah net diskon struk). Σ subtotal item bisa sedikit
  lebih besar dari `total_amount` (diskon tingkat struk) — `total_amount` yang benar.
- Channel:
  - **Offline**: `channel='pos'`, `sales_source='pos'`.
  - **Food Apps**: `channel='food_apps'`, `sales_source='pos'`. Pawoon tidak membedakan
    GoFood/GrabFood/ShopeeFood, jadi tidak boleh diberi label aplikasi tertentu.
  - **TikTok Go** (disetujui owner sebagai channel ketiga): `channel='tiktokgo'`, `sales_source='tiktok'`.
    Ditentukan dari prefix produk "BEST SELLER", kategori "SS TIKTOK GO", atau daftar menu khusus TikTok Go.
- Void → order `cancelled`. Trigger `handle_void_order` menolkan `total_amount`; nilai void tetap di item.
  NET = completed − Σ item void = Grand Total Excel.
- Order impor tidak memotong BOM: `trg_process_bom_stok` berhenti karena `external_order_id` terisi.

## Hasil (semua bulan × akun = Grand Total Excel)

| Akun | Order | NET |
|---|---|---|
| Internal | 6.290 | Rp5.283.959.800 |
| PARTNERSHIP | 3.505 | Rp1.964.098.900 |
| **Total** | **9.795** (58.488 item) | **Rp7.248.058.700** |

0 item tanpa menu, 0 baris `ledger_stok` terkait, `order_number` terisi semua.

## Keputusan owner/user

- Paledang (akun internal Pawoon) → **MITRA PALEDANG**.
- Kota Wisata (akun PARTNERSHIP, mulai Juni) → **MITRA CIBUBUR**, mengikuti mapping impor Juli (`01f7a38aa`).
- Menu Pawoon yang tidak ada lagi di DB → dibuat **menu arsip** `<nama> (Arsip Pawoon)`:
  `is_available=false`, `is_hidden_pos=true`, tidak dijual online, tanpa kategori. Ada 19:
  paket Ramadan, SS Pack, BEST SELLER Ori Ayam Jumbo, Shawarmie Ayam/Sapi/Duo, PAKET SUKAcita
  Fitri/Lebaran/Raya, SUKA PILDUN, PAKET JUARA, PAKET NOBAR. **Jangan diaktifkan dan jangan dihapus**:
  FK `order_items.menu_item_id` ON DELETE SET NULL akan memutus riwayat.
- 346 item Shawarmie Juli (kehilangan `menu_item_id` karena menu lamanya dihapus) disambungkan ke menu arsip.
- **Label Juli:** 1.377 order Pawoon Juli (`channel` NULL + `sales_source='grabfood'`, Rp106.863.000)
  dulu tampil sebagai GrabFood. Sekarang `channel='food_apps'`, sama dengan 6.236 order Pawoon Juli lainnya
  (total Food Apps Pawoon Juli = 7.613 order, Rp611.254.000). `sales_source` dibiarkan `grabfood`;
  laporan membaca `channel` lebih dulu.

## Gotcha

- **ID struk Pawoon tidak unik lintas outlet.** `QD86FLKYG4NK4` (8 Feb, PARTNERSHIP) dipakai Citayam
  dan Tebet untuk dua struk berbeda. Kunci struk = `kodeOutlet|ID struk`.
- File Excel berisi beberapa sheet (DTP-1/DTP-2, 10 ribu struk per sheet); sheet "Laporan Cicilan" bukan data penjualan.
- Outlet nonaktif (Batu Ampar, Ciseeng, Citayam, Tebet) boleh menerima data historis. Yang ditolak hanya
  outlet `pending` (trigger `orders_tolak_outlet_persiapan`) dan `type='test'`.
- Pengaman "jumlah `ledger_stok` tidak bertambah" jangan dihitung dari seluruh tabel, karena outlet sedang
  aktif berjualan. Hitung baris yang `ref_order_id`-nya termasuk order yang diubah.
- Cache laporan admin-dashboard: `bumpDayGenerations` tidak bisa dipanggil dari lokal. Setelah inject,
  tekan **Segarkan** di halaman Rangkuman.
- Timeout `posReport.orders` di halaman Rangkuman **bukan** karena inject (query harian Pawoon ±150 ms).
  Penyebabnya 12 hari dimuat paralel (`PAST_FETCH_CONCURRENCY` di `apps/admin-dashboard/src/lib/posReport/load.ts`)
  di DB compute kecil. Lonjakan timeout se-DB 13:00–13:07 WIB terjadi sebelum ada penulisan apa pun.

## Migration

Tidak ada. Semua lewat skrip (service role dari `.env.local`) dan SQL langsung.

## Sisa pekerjaan

- Perbaikan timeout halaman Rangkuman: turunkan paralel ke 4–6 + coba ulang sekali bila kode `57014` (branch `fix/` terpisah).
- **Data Juli jangan diganggu lagi** (keputusan user 21 Des). Itu termasuk `sales_source` Food Apps Pawoon Juli yang tetap
  `grabfood` dan dugaan tumpang-tindih POS vs Pawoon di akhir Juli. 525 order GrabFood Juli dari POS kita (`source='manual'`)
  memang GrabFood asli.
