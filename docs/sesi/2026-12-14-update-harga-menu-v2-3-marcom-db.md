# Session 2026-12-14: Update Harga Menu v2.3 MARCOM — Offline, Food Apps & TikTok Go (DB + Order Online)

Sumber: `SS COGS v.2.3 — MARCOM.xlsx` (berlaku 14/12/2026).

## Keputusan user
- **Offline (POS):** pakai tab `OFFLINE` kolom **D** (`PUBLISH`).
- **Food Apps (GoFood, GrabFood, ShopeeFood):** pakai tab `GOFOOD`/`GRABFOOD`/`SHOPEEFOOD` kolom **E** (`HARGA TAMPIL (ROUND UP)`) — ketiganya 100% seragam (mode `FLAT`).
- **Paket Bundling Aqua (13 menu):** ikut di-update Offline (kol D) + Food Apps (kol E) karena aktif di kedua kanal.
- **Paket TikTok Go (17 menu):** pakai tab `TIKTOK GO RACIK` kolom **U** (`HARGA FINAL (dikunci)`); `Paket Berlima` ikut Excel **Rp 195.000** (turun Rp 1.000 dari DB sebelumnya 196.000). Selain `channel_prices` (`tiktokgo`, `tiktok_go`, UUID TikTok Go `c9b01c9f-0e5b-462f-bba8-9a9b6525c5c8`, `pos_kasir` bila ada), kolom `price` dasar ikut diset ke kol U dan `strike_price` (harga coret) diset ke kol O (`BASE`).
- **Order Online (Website):** 5 menu satuan tayang website ikut disinkronkan harga barunya.
- **Tidak disentuh:** 7 menu satuan yang harganya tetap (Extra Kentang/Keju, Ice Tea, Orange Juice, Truffle/Cheese/Samyang Sauce), `channel_prices.aplikasi`, menu di luar 3 daftar di atas (`PAKET SKS`, `MBG`, `Family Bundling`, `Combo #1–5`, `PAKET NONGKI 1–2`, menu Reguler, menu nonaktif).

## Yang diubah (DB produksi `menu_items`, 44 menu)
- **14 Menu Satuan** (Offline +Rp 1.000; Food Apps +Rp 1.000 s/d +Rp 2.000):
  - Original Ayam Sedang (27k / 39k), Besar (32k / 46k), Jumbo (37k / 53k)
  - Original Sapi Sedang (30k / 43k), Besar (35k / 50k), Jumbo (45k / 65k)
  - Original Mix Besar (40k / 58k), Jumbo (50k / 72k)
  - Suka Beef (35k / 50k), Chicken (32k / 46k), Fried Chicken (33k / 48k), Samyang (33k / 48k), Sosis (26k / 38k)
  - ORIGINAL CHICK N CHIPS (31k / 45k)
- **13 Paket Bundling Aqua** (`AYAM`/`SAPI`/`MIX`/`SUKA` + `AQUA`): Offline +Rp 1.000 (29k–53k), Food Apps +Rp 1.000–2.000 (42k–76k).
- **17 Paket TikTok Go**: Best Seller (45k / coret 50k), SHAWARMA DUO COMBO (47k / 57k), TRIPLE COMBO (78k / 97k), SUKA DUO FAVORITE (56k / 67k), SUKA PREMIUM CRISPY (53k / 66k), SUKA TRIPLE FAVORIT (81k / 101k), Best Seller 2 (38k / 45k), TRIPLE SERU (101k / 124k, menyeragamkan key `tiktok_go` & UUID yang sebelumnya 97k), SPESIAL SUKA LOVERS (97k / 120k), MIX CHEESE COMBO (69k / 80k), PAKET NIKMAT (77k / 91k), DOUBLE SUKA (61k / 76k), MEGABITE COMBO (70k / 85k), PAKET HITS (228k / 285k), Paket Berlima (195k / 239k), Paket Bertiga (99k / 123k), New sosis + Mix Jumbo (63k / 76k).
- **Order Online (Website):** 5 menu satuan (`Original Sapi Sedang/Besar/Jumbo`, `Suka Sosis`, `ORIGINAL CHICK N CHIPS`) disinkronkan via tombol `Sinkronkan` di Admin Dashboard produksi.
- **Penonaktifan menu (permintaan lanjutan):** `Family Bundling` (3 transaksi), `MBG (My Bundling Gokil)` (197 transaksi), dan 10 menu `Combo #1`–`Combo 5` dinonaktifkan di DB utama (`is_available = false`, `is_available_online = false`, `tampil_di_app = false`, `is_hidden_pos = true`; tidak di-DELETE agar riwayat order & HPP aman; 17 paket TikTok Go tetap aktif). Penghapusan dari Web Order & pengaktifan ulang `outlet_menu_overrides` dilakukan di DB Order Online / Admin Dashboard produksi.

## Gotcha
- Edge Function `sync-order-online-menu` mengembalikan HTTP 500 `Sync configuration is incomplete` karena secret `ORDER_ONLINE_SUPABASE_URL` / `ORDER_ONLINE_SERVICE_ROLE_KEY` belum dipasang di Supabase Edge Functions (hanya tersedia di runtime Coolify `admin-dashboard`). Sinkronisasi tetap berjalan lancar lewat aksi `retryMenuOnlineSync` di Admin Dashboard.

## Verifikasi
- `menu_items`: **44/44** sesuai Excel (Offline, Food Apps + 3 UUID kanal, TikTok Go + UUID kanal + `strike_price`), **0** perubahan di luar 44 menu target.
- Order Online: **5/5** menu web terverifikasi `order_online_sync_status = 'synced'` (semua 17 menu tayang website berstatus `synced`).
- Migration DB: tidak ada (update data operasional langsung).
