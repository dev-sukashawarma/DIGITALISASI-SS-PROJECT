# Rencana: Jurnal Rekonsiliasi — Kueri Ringan + Harga Surat Jalan (FIFO)

**Tanggal:** 2026-11-30 · **App:** `apps/stok` (`src/app/actions/jurnalMutasi.ts`) · **Status:** RENCANA, belum dikerjakan

## 1. Latar

Dua masalah di halaman `/stok/jurnal-mutasi`:

1. **Rupiah tidak terkunci.** Semua kolom Rupiah utama dikali harga master *saat halaman dibuka*
   (`bahan_baku_harga.harga_beli`, `jurnalMutasi.ts:1294`, dipakai di `:2105-2120`). Harga master =
   harga vendor yang PO-nya terakhir diterima (`harga_vendor_terpercaya` ORDER BY `harga_updated_at`
   DESC). Contoh: FOIL 7,6M 210.989 → 292.869 (+38,8%) pada 30 Nov siang; SAPI 105.000 ↔ 95.000.
   Keputusan owner (30 Nov): angka utama memakai **harga surat jalan**, metode **A (FIFO penuh)**.
2. **Kueri berat.** Mode *Semua Outlet + Rentang Tanggal* sebulan praktis tidak bisa selesai.

## 2. Hasil ukur (DB produksi, 30 Nov 2026, November, 23 outlet internal+mitra aktif)

| Hal | Angka |
|---|---:|
| Baris `ledger_stok` sebulan (non `opname_selisih`) | ±515.000 (96% `pemakaian`) |
| Pasangan outlet × bahan | 1.184 |
| Order selesai / baris `order_items` / menu berbeda | 30.209 / 41.460 / 68 |
| **1 halaman ledger, `OFFSET 450000 LIMIT 1000`** (cara sekarang) | **16.870 ms** |
| 1 halaman ledger, keyset `(created_at,id) > (…)` | **2,4 ms** |
| Agregasi SQL ledger sebulan per outlet×bahan×tipe (2.328 baris) | 2.793 ms |
| Agregasi SQL penjualan per menu sebulan (69 baris) | 242 ms |

**Akar beban:**

- **A1 — `fetchAllPages` memakai OFFSET** (`jurnalMutasi.ts:64`). Halaman ke-n memindai ulang n×1000
  baris → total kuadratik (±530 halaman; halaman akhir ±17 dtk). Dipakai juga untuk `orders`,
  `stok_waste_reports`, `stok_balance`, timeline drill-down.
- **A2 — Semua baris mentah diangkut ke app** padahal 96%-nya (`pemakaian`) hanya dijumlahkan.
- **A3 — Penjualan:** 31 halaman `orders` + ±151 request `order_items` (chunk 200 id) hanya untuk
  omzet, potongan, dan porsi per menu (hasil akhirnya 69 baris).
- **A4 — Mutasi order di luar periode:** chunk 200 `ref_order_id` → ratusan request (`:1406`).
- **A5 — Lapisan saldo awal FIFO:** ≤15 halaman OFFSET (`fetchPriorInflows`, `:290`). Kecil.

## 3. Tujuan / bukan tujuan

**Tujuan**
- Mode sesi opname (1 outlet) tetap < 2 dtk; mode semua outlet sebulan < 10 dtk (pertama kali),
  instan bila dibuka ulang.
- Angka qty **identik** dengan sekarang (kartu, tabel, ekspor). Hanya Rupiah yang berubah, dan
  hanya di Tahap 3.
- Rupiah terkunci: membuka periode yang sama kapan pun memberi angka yang sama.

**Bukan tujuan**
- Tidak mengubah aturan klasifikasi mutasi (`klasifikasiMutasi.ts`), atribusi order
  (`mutasiOrder.ts`), diagnosa, atau definisi kolom.
- Tidak menyentuh `ledger_stok` / trigger penulis stok. Hanya fungsi BACA baru.
- Tidak mengubah laporan lain (HPP, Profit, mitra).

**Anti-tujuan** (gagal walau "jalan"): qty bergeser satu angka pun; fungsi SQL baru bisa dipanggil
role yang tak boleh melihat harga (crew/leader/area_manager); angka "Semua Outlet" tidak sama dengan
jumlah per outlet.

## 4. Tahapan

Tiap tahap bisa dirilis sendiri dan punya uji paritasnya sendiri.

### Tahap 1 — Keyset pagination (kecil, tanpa ubah angka)

- Ganti `fetchAllPages` (OFFSET) dengan `fetchAllPagesKeyset(build, kursor)`: halaman berikutnya
  memakai filter `or=(created_at.gt.X,and(created_at.eq.X,id.gt.Y))`, tanpa `.range()` offset.
  Urutan unik `(created_at, id)` sudah dipakai semua pemanggil ledger/orders.
- Pemanggil yang urutannya `id` saja (`order_items`) cukup kursor `id`.
- `fetchPriorInflows` & loop saldo-sebelum (`:2008`) ikut keyset (urutan menurun).
- **Efek:** mode semua outlet sebulan dari "tak selesai" ke ±530 × ±3 ms DB + waktu transfer.
  Transfer ±515 ribu baris (puluhan MB JSON) masih berat → Tahap 2.
- **Uji:** fungsi murni kursor (TDD) + paritas: hasil `fetchReconciliationSnapshot` sebelum vs
  sesudah identik (deep-equal) untuk 5 sesi opname nyata + 1 rentang semua outlet 3 hari.

### Tahap 2 — Agregasi di DB (beban terbesar)

Fungsi SQL baru: **`SECURITY DEFINER` + cek role pemanggil lewat `auth.uid()` di dalam fungsi**
(peran sama dengan `navAccess` Jurnal), `REVOKE` dari `anon`, `SET search_path`. ⚠️ Karena cek
role memakai `auth.uid()`, fungsi **wajib dipanggil dengan klien sesi** (`getAuthedClient`), bukan
service client — dipanggil service role, `auth.uid()` NULL dan cek role selalu gagal. Parameter jendela per outlet: `p_jendela jsonb` = `[{outlet_id, start, end}]`.

1. **`jurnal_penjualan_ringkas(p_jendela)`** → `omzet_kotor, potongan, jumlah_order` + baris
   `(menu_item_id, nama, porsi)`. Rumus omzet kotor sama persis dengan JS (`:1614-1622`):
   `max(total_amount, Σ subtotal item)`, tanpa item → `total + diskon + promo_subsidy`.
   Menggantikan A3 (182 request → 1).
2. **`jurnal_mutasi_ringkas(p_jendela)`** → per `(outlet, bahan, kelas)`: `qty`, `jumlah_baris`,
   `saldo_sebelum` baris pertama, `saldo_sesudah` baris terakhir, menghormati normalisasi skala
   (`saldo_is_gram`) seperti `normalizeLedgerRow`. Kelas = hasil `klasifikasiMutasi` yang
   **dipindah ke SQL dengan tabel kebenaran yang sama** (uji paritas per tipe).
3. **Pemakaian POS per order** (aturan `mutasiOrder`: order diatribusikan ke periode potongan
   PERTAMANYA dengan neto seluruh mutasinya) dihitung di SQL. Logikanya sudah pernah ditulis dan
   dioptimasi di `pemakaian_resep_harian` (migration `20261020100000`, `20300254011600`; ingat
   gotcha `OFFSET 0` di LATERAL & `= ANY(ARRAY(...))`). Menggantikan A4.
4. Baris **masuk** (≈2–3 ribu/bulan: terima kiriman, transfer, void, pembelian) tetap diambil mentah
   (keyset) karena dibutuhkan untuk label vendor & lapisan FIFO — kecil.
5. Timeline drill-down (1 bahan) tetap per baris — sudah kecil, cukup Tahap 1.

- **Efek:** app menerima ±2.400 baris ringkasan + ±3.000 baris masuk, bukan ±560 ribu. Target
  semua outlet sebulan < 5 dtk (agregat ledger terukur 2,8 dtk dingin; penjualan 0,24 dtk).
- **Uji:** paritas qty per `(outlet, bahan, kolom)` lama vs baru = 0 selisih, pada: 10 sesi opname
  acak (termasuk outlet `saldo_is_gram` campuran, BNR yang saldo minus, outlet dengan void
  lintas hari), 1 rentang semua outlet 7 hari, 1 rentang semua outlet sebulan. Kontrol negatif:
  satu tipe sengaja salah klasifikasi → uji harus gagal.

### Tahap 3 — Rupiah dari harga surat jalan (FIFO penuh, keputusan owner)

Per `(outlet, bahan)`:

- **Lapisan** = barang masuk berurutan waktu. Harga lapisan:
  1. dari surat jalan → `nilaiDokumenSuratJalan / qty ledger` (sudah ada, `hargaSuratJalan.ts`);
  2. masuk tanpa surat jalan (void, transfer, pembelian langsung, opname positif di saldo awal) →
     `harga_bahan_efektif(outlet, bahan, tanggal_baris)` (kiriman terakhir → drop-ship → master
     historis). **Bukan** harga master hari ini.
- **Saldo awal** = sisa lapisan sebelum periode (ditelusuri mundur sampai menutup saldo awal —
  logika `attributeFifo` yang sudah ada).
- **Keluar** (pakai, waste, transfer keluar, mutasi lain) mengonsumsi lapisan tertua dulu.
  Dihitung dengan **running total** (bukan loop per baris): posisi kumulatif keluar tiap baris
  dipotongkan dengan rentang kumulatif lapisan → nilai = F(akhir) − F(awal), F = fungsi biaya
  kumulatif bertangga. Satu kali urut per pasangan.
- **Stok sistem** = sisa lapisan; **selisih opname** = qty × harga lapisan terakhir.
- **Lebih keluar daripada lapisan** (saldo minus, mis. BNR) → bagian itu dinilai
  `harga_bahan_efektif` tanggal baris dan ditandai "perkiraan" di UI.
- Kartu `Saldo Awal + Masuk − Pakai − Waste ± Lain = Stok Sistem` seimbang dengan sendirinya.
- Kolom master tetap disediakan (dikecilkan, "Master hari ini") untuk pembanding; angka "Riil"
  lama digantikan angka utama.
- **Tempat hitung:** di SQL bila Tahap 2 sudah ada (ringkasan + lapisan dalam satu fungsi);
  sebelum itu bisa di JS memperluas `attributeFifo` (sudah dipakai untuk "Riil").
- **Uji:** fungsi murni FIFO dengan kasus: dua vendor satu periode (contoh SAPI: masuk 4.000.000,
  pakai 3.625.000, stok 1.425.000), saldo minus, void sesudah periode, ganti satuan di tengah
  (harga dari nilai dokumen, bukan faktor sekarang). Paritas: buka periode yang sama sebelum &
  sesudah sebuah PO vendor lain diterima → Rupiah identik.

### Tahap 4 — Cache periode tertutup

- Setelah Tahap 3, hasil periode yang sudah lewat tidak berubah oleh harga. Cache hasil per
  `(outlet, jendela)` di `.next/cache/fetch-cache` (volume Coolify `stok-next-fetch-cache` sudah
  ada) dengan sidik jari kode + **nomor generasi per tanggal** (`apps/stok/src/lib/server/dayGenerations.ts`,
  pola Laporan Penjualan).
- Jendela yang memuat hari ini → tidak di-cache (atau memo 20 dtk).
- Bump generasi: tombol Refresh, finalisasi/approve opname, koreksi stok manual bertanggal lampau.
  Baris ledger susulan (SJ telat, void) tercatat di tanggal masuknya, jadi tidak mengubah periode lama.

## 5. Urutan & besar kerja

| Tahap | Besar | Mengubah angka? | Bisa rilis sendiri |
|---|---|---|---|
| 1 Keyset | kecil | tidak | ya |
| 2 Agregasi DB | besar | tidak (qty), wajib paritas | ya |
| 3 FIFO harga SJ | sedang–besar | **ya, Rupiah** (disengaja) | ya, sesudah 1; lebih murah sesudah 2 |
| 4 Cache | kecil–sedang | tidak | ya, sesudah 3 |

Rekomendasi urutan: **1 → 3 (di JS) → 4 → 2.** Tahap 1+3 langsung menjawab keluhan harga dan
membuat mode yang paling sering dipakai (sesi opname) cepat; Tahap 4 membuat periode lampau
instan; Tahap 2 hanya diperlukan bila mode semua outlet sebulan masih terlalu lambat setelah itu.
Alternatif bila mode semua outlet sebulan sering dipakai finance: **1 → 2 → 3 (di SQL) → 4.**

## 6. Risiko

- **Paritas klasifikasi di SQL (Tahap 2):** aturan JS ±200 baris dipindah ke SQL → dua sumber
  kebenaran. Mitigasi: JS tetap dipakai mode 1 outlet, SQL hanya mode semua outlet, dan uji
  paritas dijalankan di CI terhadap fixture.
- **Fungsi `SECURITY DEFINER` baru:** wajib cek role di dalam fungsi (pelajaran
  `server-action-authz-gap`), `REVOKE` dari `anon`.
- **Migration bertimestamp 2030:** sebelum membuat fungsi baru, `grep` nama fungsi di
  `supabase/migrations/` (ranjau replay).
- **Statement timeout:** fungsi agregasi semua outlet sebulan terukur 2,8 dtk dingin; jaga < 8 dtk,
  pecah per outlet bila perlu.
- **Ekspor Excel/PDF** membaca bentuk data yang sama — ikut diuji (`exportJurnalMutasi.test.ts`).

## 7. Keputusan

1. **Urutan: 1 → 3 → 4 → 2** (owner, 30 Nov 2026: "harga dulu, pastikan tidak ada angka yang ngaco").
2. Kolom harga master lama: *usulan builder* — tetap ditampilkan kecil sebagai pembanding
   ("Master hari ini"), tidak ikut dijumlahkan. Bisa dihapus belakangan.

## 8. Penjaga "angka tidak ngaco" (berlaku semua tahap)

- **Qty tidak boleh bergeser** di tahap mana pun: uji paritas lama vs baru = 0 selisih per
  `(outlet, bahan, kolom)` pada sampel sesi opname nyata + rentang semua outlet.
- **Rupiah (Tahap 3) dicek silang dengan hitungan SQL independen** (bukan memakai kode yang sama)
  untuk sampel bahan multi-vendor (SAPI, FOIL 7,6M, MAYONAISE, SAOS CABE) — selisih ≤ Rp 1 per
  baris karena pembulatan.
- **Kartu harus seimbang:** Saldo Awal + Masuk − Pakai − Waste ± Lain = Stok Sistem (Rupiah), untuk
  setiap baris, sebagai asersi di kode dan di uji.
- **Terkunci:** periode yang sama dihitung dua kali dengan harga master berbeda (disimulasikan di
  uji) → Rupiah identik.
- **Tidak ada Rp 0 diam-diam:** baris tanpa harga apa pun ditandai dan dihitung jumlahnya di UI,
  bukan dinilai 0.
