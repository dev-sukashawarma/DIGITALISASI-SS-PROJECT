# Session 2026-09-15: HPP Dinamis berbasis Harga Kiriman (DB + apps/stok)


**Status:** ✅ DB LIVE — 6 migration applied & terstempel:
`20260915200000_nyalakan_bom_tiga_outlet`, `20260915210000_pengerasan_harga`,
`20260915220000_harga_bahan_efektif`, `20260915230000_katalog_tulis_dari_po`,
`20260915233000_rpc_hpp_dinamis`,
`20260915234000_katalog_tulis_dari_po_konsisten_penjaga`. ✅ `20260915201000_pamulang_type_mitra` **di-apply & terstempel 2026-09-15 sore atas konfirmasi owner** (Pamulang kini `type=mitra`).
**DITULIS, BELUM di-apply** — menunggu OK owner. Kode `apps/stok` di branch
`feat/hpp-dinamis-harga-kiriman`, ⚠️ **belum merge/push/redeploy**.

**Gelombang fix final review (2026-09-15):** `katalog_tulis_dari_po` (cabang
INSERT) bisa membuat baris `bahan_baku_supplier` yang langsung ditolak
`cek_isi_kemasan_vendor` pada penerimaan PO berikutnya untuk pasangan bahan-
vendor yang sama — PLASTIK BESAR (`kemasan_qty` 100 vs `faktor_tampilan` 250,
pertanyaan terbuka ke owner sejak normalisasi 3 September) satu-satunya bahan
yang divergen hari ini. Migration `20260915234000` menahan pembuatan baris
itu (diam, konsisten dengan filosofi "diam kalau tidak bisa memastikan") +
membetulkan urutan aritmetika cabang UPDATE (kalikan dulu baru bagi). `t3_katalog_po.sql`
ditambah kasus (g) yang membuktikannya (LULUS). Sekalian: panel HPP Dinamis
kini merender `—` untuk selisih ketika resep ada tapi `hpp_teoritis_unit` null
(sebelumnya tampil "-100%"), dan `periodeSebelumSnapshot` tak lagi memicu
banner "sebelum snapshot" saat kolom tanggal masih kosong.

**Spec/plan:** `docs/superpowers/specs/2026-09-15-hpp-dinamis-harga-kiriman-design.md`,
`docs/superpowers/plans/2026-09-15-hpp-dinamis-harga-kiriman.md`

### Masalah
HPP hidup di dua sistem yang tak saling kenal, keduanya statis: `hpp_override`
(diketik manual, dipakai Owner Dashboard/Profit/Finance/Mitra) vs
`get_hpp_periode` (resep × harga master "hari ini", nol UI). Sepuluh menu
Online tanpa override → COGS nol. `surat_jalan_item.harga_snapshot` (911 baris
Sep) & `vendor_id` sudah menyimpan harga vendor kiriman per outlet tapi tak ada
fungsi HPP yang membacanya.

### Keputusan owner (grilling 10 pertanyaan, ringkas)
1. **Definisi:** HPP outlet mengikuti harga kiriman gudang yang benar-benar
   sampai ke outlet itu — bukan angka global per bahan.
2. **Harga campur:** kiriman terverifikasi **terakhir** ke outlet pada/sebelum
   T. Bukan FIFO/WAC (konsisten keputusan 2026-07-01/09-03/09-08).
3. **Harga bertingkat** (`harga_bahan_efektif`): kiriman → drop-ship → master
   historis → master sekarang → `tidak_ada` (0, tampil sebagai peringatan).
4. **Fase 1 = berdampingan, bukan pengganti.** Pelaporan tetap `hpp_override`
   di admin-dashboard/finance/manager/mitra — nol perubahan di app-app itu.
   Satu permukaan baru: panel "HPP Dinamis" di `/stok/hpp-menu`.
5. **Alur harga vendor:** `verifikasi_terima_po` menulis `harga_terima` ke
   katalog `bahan_baku_supplier` hanya bila kedua guard lolos (PO uji coba,
   salah satuan); katalog tetap bisa disunting manual, berlaku ke depan saja.
6. **Prasyarat:** nyalakan `is_bom_enabled` untuk 3 outlet mitra (Cicurug,
   Sentul, Cileungsi — dibuat 17–31 Jul dengan bendera mati, 3.676 order
   September tak pernah memotong stok). Pamulang → `type='mitra'` ditahan
   sampai dampak `get_owner_dashboard_summary` (markup 1,1×) dikonfirmasi.
7. **Pengerasan ikut sekalian** (migration `20260915210000`) — tapi ground-truth
   di DB live BERBEDA dari dugaan awal task brief: `po_on_verified` **SUDAH
   TIDAK ADA** sama sekali (0 baris `pg_proc`/`pg_trigger`) — `DROP FUNCTION IF
   EXISTS` dipertahankan murni sebagai dokumentasi + jaga-jaga andai ditulis
   ulang lagi (pola ranjau-2030), bukan penghapusan aktif. Dari tiga fungsi
   waste, **hanya `get_waste_breakdown` yang diubah** ke pembagi `kemasan_qty`;
   `get_waste_incidents` & `get_waste_summary_v2` **sudah benar sejak
   `20300132000000`** dan sengaja TIDAK disalin ulang (hindari risiko salah
   ketik pada fungsi yang sudah benar). `get_waste_periode` tetap tak disentuh.
   `fill_harga_snapshot`: konversi katalog → satuan besar pakai `kemasan_qty`.
   ⚠️ Semua 6 migration sesi ini sengaja ditaruh di pita jam 20:00–23:35 (bukan
   10:00/11:00 seperti draf awal) karena dev paralel sudah menstempel
   `20260915100000` & `20260915110000` di DB bersama hari yang sama —
   **sebelum memilih timestamp, cek dulu** `SELECT version FROM
   supabase_migrations.schema_migrations WHERE version LIKE '2026MMDD%'`, lalu
   **verifikasi stempel dengan SELECT setelah apply** (jangan percaya exit
   code saja — `ON CONFLICT DO NOTHING` di beberapa jalur stempel gagal senyap).
8. **Sumber kuantitas:** aktual dari `ledger_stok` (`pemakaian` + `adjustment`
   pembalik void), sadar skala `saldo_is_gram`; teoritis dari resep × qty
   terjual untuk periode tanpa baris pemakaian.
9. **Grain:** baris `pemakaian` per order, bukan per menu — aktual hanya ada
   di tingkat outlet & bahan; tingkat menu selalu teoritis (resep × harga
   efektif × qty terjual).
10. **Skala wajib** (bukan opsional) — semua harga per satuan besar, pembagi
    kanonik `kemasan_qty`.

### Temuan untuk owner (di luar plan)
Resep global merujuk bahan **`SAUS CABE`** (id berbeda dari **`SAOS CABE`**
yang benar-benar dikirim gudang, 25 SJ ke 3 outlet vs 0 SJ ke `SAUS CABE`) →
potongan BOM jatuh ke bahan yang tak pernah dikirim; 10 dari 18 outlet ber-baris
`SAUS CABE` sudah minus. Kandidat merge master data atau ganti resep. AQUA
serupa tapi minor (1 resep, 5 outlet).

### Baseline pemantau (`SS COGS SET/pemantau-hpp-dinamis-2026-09.sql`, dijalankan sebagai role `kitchen`)
- **Q1** (selisih teoritis-dinamis vs override, top): mayoritas outlet mitra
  −13% s/d −31% (teoritis-dinamis LEBIH RENDAH dari override) — mis. MITRA
  CIBINONG Original Sapi Jumbo −24,9%, Original Ayam Jumbo −31,3%.
- **Q2** (porsi sumber harga, 7 hari terakhir, 20 outlet dengan aktivitas dalam
  jendela ini): `pct_kiriman` **17–91%** di 17 outlet (terendah DEPOK
  SUKMAJAYA 17%, tertinggi CIMANGGU/DRAMAGA 91%); JAGAKARSA/JATIWARINGIN/BNR
  masih 100% `master` (0% kiriman — belum ada SJ terverifikasi dalam jendela
  ini); nol `drop_ship` & nol `tidak_ada` di seluruh 20 outlet yang tercek.
- **Q3** (aktual vs teoritis bulan berjalan): outlet lama umumnya aktual >
  teoritis 5–20% (substitusi waterfall & pemakaian nyata > resep bersih).
  **Tiga outlet BOM-baru** menunjukkan pola sebaliknya drastis — MITRA CICURUG
  aktual 116.754 vs teoritis 24,1 juta, MITRA SENTUL aktual 648.829 vs
  teoritis 11,8 juta, MITRA CILEUNGSI aktual NULL (nol baris ledger) vs
  teoritis 46,9 juta — **diharapkan**: BOM baru dinyalakan migration ini juga,
  ledger `pemakaian` belum sempat terkumpul.
- **Q4** (bahan resep tanpa harga sama sekali): **1 baris — `SAUS CABE`**,
  persis temuan di atas; bukan bug pengerasan, itu bahan yang memang tak
  pernah dikirim/dibeli.
- **Q5** (katalog vendor terisi dari PO): **35 dari_po, 43 perlu_ditinjau, 60
  total** — naik dari 0 sebelum Task 4 (sudah terbukti hidup lewat penerimaan
  PO KEJU/Silaris selama pengujian).

### 📝 Next
- Merge branch, push, **redeploy `stok`** — panel HPP Dinamis belum live.
- Owner memantau papan sebulan → keputusan terpisah apakah mengganti laporan
  `hpp_override` di app lain dengan HPP dinamis.
- Keputusan owner: nyalakan `20260915201000` (Pamulang → mitra) atau tidak.
- Kolom HPP dinamis di Profit (`apps/admin-dashboard`) — **sesi terpisah**,
  sengaja tak disentuh di sini (Global Constraint plan ini).
- **Deferred dari final review (belum dikerjakan):**
  - `<select>` outlet di panel HPP Dinamis tak bisa dikosongkan lagi setelah
    dipilih sekali — efek sinkronisasi `useEffect` yang menimpa pilihan
    kosong balik ke outlet pertama.
  - Guard scope di `get_hpp_dinamis_menu`/`get_hpp_dinamis_bahan` memakai
    `p_outlet NOT IN (SELECT ...)` — rapuh terhadap NULL (`NOT IN` dengan
    subquery yang mengandung NULL selalu UNKNOWN, bukan TRUE/FALSE). Ganti ke
    `NOT EXISTS` pada sentuhan berikutnya ke fungsi ini.
  - Test gap yang belum ditulis: tier-1 (kiriman) mengalahkan tier-3 (master
    historis) yang lebih baru, filter `IS DISTINCT FROM` pada tier-3, dan
    tiebreak `resep_terpilih` saat lebih dari satu resep aktif untuk menu yang
    sama.
- `useSalesHourlyRaw` masih rawan cap 1.000 baris (Session 2026-09-07) — **tak
  terkait** sesi ini, jangan digabung.
- ✅ **"Lengkapi resep menu yang belum punya" — ternyata NOL resep perlu ditulis**
  (2026-09-16). Dari 47 menu tanpa resep, **44 adalah paket** (paket memang tak
  punya resep sendiri; HPP-nya jumlah komponen) dan diperiksa: keempat puluh
  empatnya punya komponen, dan **seluruh komponennya sudah punya resep aktif**.
  Tiga sisanya dua menu BOGO + menu uji `tesss`, semuanya nol penjualan.
  Lubang yang sebenarnya ada di `get_hpp_dinamis_menu`: ia mencari resep pada
  menu yang terjual, jadi **seluruh penjualan paket menyumbang HPP teoritis nol**
  — 1.268 porsi, Rp 56.038.000, 6% omzet September. `trg_process_bom_stok` sudah
  menguraikan paket sejak awal (termasuk `package_choices`), jadi sisi AKTUAL
  selalu benar; yang timpang cuma sisi TEORITIS. Diperbaiki `20260916110000`
  (applied+terstempel) memakai aturan pemilihan komponen yang sama dengan BOM.
  Bukti Empang 1–15 Sep: menu terhitung penuh 20→29 dari 29, teoritis
  36.687.854→38.473.821, selisihnya **persis** sumbangan paket 1.785.967 (menu
  satuan nol bergeser). ⚠️ **Agregasi sebelum penetapan harga itu wajib**: versi
  pertama memanggil `harga_bahan_efektif` sekali per (baris order × bahan) →
  7,2 detik; setelah `uraian_agg` → 1,0 detik dengan angka identik. Juga:
  `SUM(order_items.quantity)` bertipe bigint sedangkan kolom keluaran numeric —
  versi pertama sempat terpasang lalu gagal saat dipanggil, wajib `::numeric`.
  Laporan resmi tak terpengaruh: `get_owner_dashboard_summary` &
  `get_mitra_item_hpp_base` sudah menjumlahkan `hpp_override` komponen untuk
  paket. Pembanding baru: SHAWARMA DUO COMBO dinamis Rp28.537/porsi vs komponen
  override Rp31.000.
- ⏸️ **Menu "Original Ayam Reguler" harga Rp 1 — SENGAJA DILEWATI** (owner,
  dikonfirmasi dua kali: 15 & 16 Sep). `price = 1`, `hpp_override` 9.000,
  `is_available = true`, masih terjual — jadi ia selalu muncul di puncak daftar
  food cost (900.000%) dan membuat rata-rata rasio override/harga tak terpakai.
  **Jangan diangkat lagi tanpa owner yang memulai.** Saring `price > 1` kalau
  menghitung agregat food cost.
- ℹ️ **Patokan override menu utama konservatif, dan itu disengaja** (terukur
  16 Sep): food cost menurut override 60–71% (Best Seller Mix Jumbo 71,1% ·
  Original Ayam Jumbo 63,2% · Original Sapi Sedang 61,1%), sementara HPP dinamis
  13–33% lebih rendah → food cost riil ≈ 45–55%. Selisih itu = bantalan patokan,
  bukan kesalahan. Topping (Extra Kentang 38,9% · Extra Keju 50%) justru yang
  paling sehat. ⚠️ Dugaan sesi ini bahwa override Rp 3.500 kedua topping = harga
  jual yang nyasar ke kolom HPP **TERBUKTI SALAH** — harga jualnya 9.000 & 7.000;
  **nol** menu aktif yang `hpp_override = price`. Ditarik, jangan diulang.
- ✅ **Extra Kentang 20 → 50 gram** (`20260916120000`, applied+terstempel 16 Sep,
  konfirmasi owner). Ketahuan dari panel HPP Dinamis pada smoke test pertamanya:
  dinamis Rp 291/porsi vs override Rp 3.500 = **−91,7%**, jauh di luar pola menu
  lain (−13% s/d −33%). 20 g ≈ tiga potong kentang untuk topping Rp 3.500.
  KENTANG Rp 25/gram, jadi HPP master 500 → 1.250. Hanya 1 baris resep (global,
  tanpa salinan outlet) — diperiksa termasuk resep nonaktif. Ledger historis tak
  disentuh (opname rutin sudah menyerap, pola K1 2026-09-09).
  **Extra Keju TIDAK diubah** — diperiksa dan wajar: 1 lembar, 240/Dus @ Rp 289.047
  = Rp 1.204. ✅ **Tidak ada yang tersisa di sini:** dugaan bahwa override Rp 3.500
  kedua topping = harga jual yang nyasar ke kolom HPP sudah **ditarik** (lihat butir
  ℹ️ di atas) — harga jualnya Rp 9.000 & Rp 7.000, dan nol menu aktif ber-
  `hpp_override = price`. Perbaikan resep ini berdiri sendiri.
- ✅ **PLASTIK BESAR — DITUTUP 2026-09-15** (`20260915236000`, applied+terstempel): `kemasan_qty` 100 → 250 (sepakat dengan faktor Ikat/Pack 5/Lembar 50). Harga Rp6.000 dikonfirmasi owner **angka uji**, sengaja dibiarkan sampai PO pertama menimpanya. Kini **nol** bahan aktif dengan `kemasan_qty ≠ faktor_tampilan`, jadi penjaga katalog `234000` tak menahan bahan mana pun.
- ✅ **SAUS CABE/SAOS CABE — DITUTUP 2026-09-15** (`20260915235000_gabung_saus_cabe_tomat_ke_saos`, applied+terstempel). Akar: `20260914130000` menambah bahan hantu SAUS CABE/SAUS TOMAT (kg, tanpa harga/faktor) ke resep tanpa membuang baris SAOS lama → 28 resep offline memotong saus 2×, 11 resep Online tak memotong saus sungguhan. Gramasi baru dipindahkan ke SAOS CABE & SAOS TOMAT POUCH (41 baris resep masing-masing), hantu dinonaktifkan+rename. Pelajaran: `trg_process_bom_stok` TIDAK menyaring `bahan_baku.is_active` — menonaktifkan bahan tidak menghentikan potongan BOM; baris resepnya yang harus dipindah.
