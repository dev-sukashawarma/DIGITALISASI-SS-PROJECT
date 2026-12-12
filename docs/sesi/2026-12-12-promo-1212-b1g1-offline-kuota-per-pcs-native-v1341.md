# Session 2026-12-12: Promo 12.12 — B1G1 offline, kuota per pcs, POS native v1.3.41 (DB + admin-dashboard + marcom + pos-kasir + native)

## Keputusan owner (12 Des 2026)
- Promo hari ini hanya dua dan tidak boleh bentrok: **"12.12 B1G1 ALL OUTLET"** (global, Buy 1 Get 1 Original Sapi Reguler, kasir offline saja, 10.00–22.00) dan **"PROMO 12.12"** (per menu, diskon 12%, GoFood/Grab/Shopee saja, TikTok GO tidak ikut, 11 Des 14.00 – 13 Des 21.00).
- Promo Food Apps yang dulu terpecah per aplikasi **digabung** jadi satu baris per (outlet, menu); beda pembulatan pakai `pembulatan_per_kanal` (GoFood 100, Grab 0 = tidak dibulatkan, Shopee 1000, TikTok GO 100).
- **Kuota B1G1 dihitung per PCS hadiah dan ketat** untuk order online; **order antrean offline tetap diterima** walau lewat kuota (penjualan tidak boleh hilang).
- B1G1 ikut semua outlet **kecuali SS BNR (kitchen) dan SS Beji** (tidak aktif sejak 21 Nov, tapi status masih `active`: tutup lewat wizard). Kuota: 150 Empang/Cileungsi/Karawaci/Hankam; 100 Cimanggu (BCC); 75 Cicurug/Dramaga/Mitra Cibinong/Pajajaran; 50 sisanya (Tole Iskandar = Mitra Sukmajaya). Total 1.650 (lembar target 2.000).
- **Pemicu B1G1 kelipatan = Original Shawarma + Suka Suka (termasuk Suka Sosis) + Chick N Chips.** ADD-ON, Topping, Suka Drink, Paket/Combo, menu Rp 0 tidak dihitung.
- POS native: subtotal Food Apps tampil sudah dipotong promo per menu; hadiah dicetak "GRATIS" di struk; sisa kuota tampil di bawah nama menu; kartu hadiah di keranjang menampilkan jumlah gratis + menu pemicunya.
- Struk Food Apps (TOTAL tanpa Promo Apps, beda dengan layar) **ditunda** — belum diputuskan.

## Migration (semua sudah di-apply ke prod & distempel)
- `20261212090000_promo_pembulatan_per_kanal.sql`
- `20261212100000_kuota_bxgy_per_pcs_hadiah.sql` — `apply_buy_x_get_y_redemption` menambah `v_reward_total`.
- `20261212103000_kuota_bxgy_order_offline_tetap_diterima.sql` — order `is_offline_sync` / tiba >2 menit setelah dibuat dipaksa naik kuota, tidak ditolak.
- `20261212110000_pemicu_b1g1_chick_n_chips.sql` — `is_main_shawarma_menu_item` menerima kategori `chick n chips`.

Data: `excluded_menu_item_ids` 23 baris B1G1 dihitung ulang (53 → 51, dua menu Chick N Chips dilepas). Baris uji di outlet tes (`e35fb3ac…`) sudah dilepas (`is_active=false, is_assigned=false`); order uji No. 1–3 dibiarkan (outlet `type='test'`).

## Kode
- admin-dashboard: editor promo menulis ke baris yang terpasang (tidak menghidupkan baris lama → 62 kunci ganda), peringatan bayangan promo hanya bila kanal bersinggungan, `isMainShawarmaMenu` + teks editor.
- marcom: `isMainShawarma` disamakan.
- pos-kasir: promo global BxGy tidak dipakai di jalur harga (Rp 22.998 di web).
- POS native (repo `SS SUPERAPP/NATIVE POS ANDROID`, rilis **v1.3.41 / 142**, patch dari 141/140/139): `capRewardToQuota`, pemicu Chick N Chips, `RingkasanKeranjang` (subtotal Food Apps), `StrukHadiahPromo` (struk GRATIS, juga cetak ulang — order tarikan server kini membawa `is_promo_reward`/`promo_name`), `SisaKuotaPromo` (kartu menu), `RewardSource`/`pemicuHadiah` (kartu hadiah).

## Uji di tablet (outlet tes, Galaxy Tab A11)
1 pemicu + ADD-ON → 1 gratis; 3 pemicu dengan sisa kuota 2 → hadiah dipangkas jadi 2 (Chick N Chips ikut memicu); 3 pemicu sisa 3 → 3 gratis. Kuota, `promo_redemptions`, dan potongan stok (SAPI 40 g/porsi hadiah) sesuai. Food Apps dicek owner: aman. **Belum terverifikasi di kertas**: struk "GRATIS", dan "1 Shawarma saat kuota habis".

## Gotcha
- Kuota yang dipakai order yang di-void **tidak kembali** (perilaku lama; kini per pcs). Tambah manual bila perlu.
- Jangan matikan/lepas promo B1G1 sebelum semua tablet tersinkron: order antrean yang memakai promo itu ditolak `PROMO_EXPIRED` dan dicoba ulang terus (tidak hilang, tapi tidak masuk laporan).
- Editor masih menghidupkan baris lama (beserta `current_usage` lamanya) bila satu-satunya baris kunci itu tidak terpasang.
- Tablet `unauthorized` di adb tanpa pop-up: keluar dari aplikasi POS (mode kios menutupi dialog sistem), colok ulang kabel.
- HANKAM belum punya akun kasir/leader.
