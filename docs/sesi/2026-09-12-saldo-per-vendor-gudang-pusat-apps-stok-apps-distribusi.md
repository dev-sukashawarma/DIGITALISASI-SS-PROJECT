# Session 2026-09-12: Saldo per Vendor Gudang Pusat (apps/stok, apps/distribusi)


**Status:** DB **LIVE** — 4 migration applied & terstempel di DB produksi bersama:
`20260911150000_saldo_vendor_skema`, `20260911151000_saldo_vendor_po`,
`20260911152000_saldo_vendor_surat_jalan`, `20260911153000_saldo_vendor_opname`.
Kode app di branch `feat/saldo-vendor-gudang` — **belum merge, belum push, belum
redeploy**.

### Yang sudah teruji (t1–t4, tiap uji punya kontrol negatif yang benar-benar gagal)
- **t1 LULUS** — grup vendor (Pak Aziz Tempo 10/15/30), SAPI terdeteksi multi-vendor
  (2 induk), AYAM tunggal (Dunia Plastik dinonaktifkan), belum aktif sebelum hitung
  fisik, RPC `saldo_vendor_gudang` untuk `kitchen`, `koreksi_saldo_vendor` (dengan
  & tanpa catatan), tulis langsung ke `stok_vendor_gudang_mutasi` ditolak, **crew
  ditolak** baca RPC saldo.
- **t2 LULUS** — `pembelian_supplier` ber-PO ke bahan multi-vendor menulis tepat 1
  mutasi vendor sesuai `vendor_induk` supplier PO-nya; bahan satu-vendor & baris
  `adjustment` tanpa PO diabaikan (nol mutasi).
- **t3 LULUS** — `create_surat_jalan` memecah baris per vendor, bahan satu-vendor
  tetap tanpa vendor (terisi otomatis), `harga_snapshot` ikut katalog vendor
  terkait, status `dikirim` menulis mutasi `sj_kirim` mengurangi sisa vendor yang
  benar.
- **t4 LULUS** — jalur opname Gudang Pusat.

### Apps

| Test | Type-check | `next build --webpack` |
|---|---:|---:|
| `apps/stok` | 129 lulus | 0 error | sukses |
| `apps/distribusi` | 11 lulus | 0 error | sukses |

`yarn build` polos gagal di worktree ini karena isu Turbopack/symlink yang tak
terkait fitur ini — bukan cacat produk, jangan dilaporkan sebagai bug. Verifikasi
build produksi pakai `next build --webpack` di kedua app.

### Tiga cacat yang tertangkap review sebelum apa pun live (pelajaran, bukan
sekadar catatan basi)
Ketiganya ditemukan dengan **menjalankan** SQL-nya, bukan membaca diff — dua di
antaranya bahkan sudah sempat dilaporkan "terverifikasi ke DB live" oleh reviewer
sebelum akhirnya ketahuan salah:
1. **Role guard mati** — pengecekan role memakai `current_user` di dalam fungsi
   `SECURITY DEFINER`; di situ `current_user` = pemilik fungsi, bukan pemanggil
   asli. Guard itu tak pernah bisa gagal untuk siapa pun.
2. **`array_agg(expr ORDER BY 1)` TIDAK mengurutkan** — di dalam agregat, `1`
   adalah konstanta literal, bukan posisi kolom. Guard pembanding himpunan yang
   bergantung urutan ini tak akan pernah lolos.
3. **`opname_item.selisih` adalah kolom `GENERATED ALWAYS`** — tak bisa ditulis
   lewat INSERT sama sekali.

### Belum bisa dipakai sampai
1. **Merge + push + redeploy** `stok` **dan** `distribusi`.
2. **Satu sesi hitung fisik per-vendor** di Gudang Pusat untuk setiap bahan
   multi-vendor. Sampai bahan itu punya titik awal, penjaganya **sengaja
   dimatikan by design** — vendor tetap tercatat, kiriman tidak diblokir.

### Gelombang perbaikan setelah review whole-branch (migration `20260912100000`)
Keempat migration awal sudah applied & terstempel, jadi koreksi dikirim sebagai
migration BARU — bukan dengan menyunting berkas yang sudah diterapkan.
1. **🔴 Harga salah satuan (uang).** `fill_harga_snapshot` mengambil
   `bahan_baku_supplier.harga` apa adanya, padahal kolom itu dihargai per
   `satuan_beli` sedangkan `harga_snapshot` dikonsumsi per **satuan besar**
   (`hpp_barang_masuk_harian_spv` mengalikannya dengan `qty_terima`; fallback
   master `bahan_baku_harga.harga_beli` juga per satuan besar). 12 dari 14 bahan
   multi-vendor berasio 1,000 — **FOIL tidak** (`roll` vs `Dus`): katalog 11.554
   (Ekadharma, isi 760) & 8.791 (Altindo, isi 500) vs master 421.977,6, jadi
   kiriman FOIL pertama akan mencatat ~2% nilai sebenarnya. Sekarang dikonversi
   `harga / isi_satuan_kecil × faktor_tampilan` (Ekadharma → **554.592**,
   Altindo → **641.391,36**), dan **hanya** bila baris katalog bisa
   direkonsiliasi (`isi_satuan_kecil > 0` dan `faktor_tampilan > 0`); selain itu
   katalog dilewati dan jatuh ke harga master — menebak lebih berbahaya daripada
   tidak menjawab (mis. PLASTIK 24, `faktor_tampilan` NULL).
2. **Pemilih vendor buntu di hari pertama.** Sebelum sebuah bahan punya hitung
   fisik, tak ada vendor yang `aktif` → `alokasiAwal` mengembalikan `[]` untuk
   **setiap** bahan multi-vendor (keadaan SEMUA bahan pada hari pertama);
   `+ pecah vendor` tersembunyi, dan mengklik radio vendor mengirim qty 0 →
   "Jumlah X harus lebih dari 0" dengan Setujui mati dan tanpa jalan keluar.
   Pemilih kini menerima `qtyTarget` dan memilih satu vendor berarti vendor itu
   menanggung **seluruh** qty baris — di kedua salinan (stok & distribusi).
3. **`GUDANG SS ONLINE` ikut ke-match.** `isGudang` di `OpnameForm.tsx` mencocok
   **nama** yang memuat "GUDANG", jadi outlet aktif kedua itu ikut merender
   sub-baris vendor lalu ditolak `simpan_hitung_vendor`; karena
   `saveVendorHitung` melempar, **Simpan Draft dan Finalisasi sama-sama gagal
   total**. Fitur vendor kini dikunci ke id Gudang Pusat
   (`d23e11b3-23f1-4f9a-b428-cc73e1aa9b90`) lewat `isGudangPusat`; `isGudang`
   berbasis nama **dipertahankan** untuk penyaringan bahan bersumber Gudang
   Pusat (semantiknya memang longgar di situ).
4. **Gagal muat vendor dulu senyap.** Di `SuratJalanForm.tsx`, kegagalan RPC
   `saldo_vendor_gudang` hanya `console.error`; `saldoVendor` tetap `{}` →
   semua bahan tampak satu-vendor → form menulis baris **tanpa `vendor_id`**,
   yang ditolak penjaga saat dikirim = surat jalan yang tak pernah bisa
   berangkat. Kini ada `vendorsLoaded`/`vendorError` (pola yang sama dengan
   `OpnameForm`): banner merah + toast dan submit ditahan. Ini terjangkau
   **tanpa gangguan jaringan** karena `isPusatSender` memuat `admin_hr`
   sedangkan daftar role di RPC tidak — daftar role RPC **sengaja tidak
   dilebarkan**, cukup gagal dengan berisik dan aman.

### 🔴 Dua utang definisi yang didokumentasikan, bukan di-rename
(a) **`approve_permintaan_svc` kehilangan blok debit budget outlet.** Versi yang
ditulis ulang di `20260911152000` tidak lagi memuat `v_total_debit` /
`outlet_balance` / `outlet_balance_ledger` `MATERIAL_PURCHASE` yang ada pada
definisi terakhir ter-commit di `20260820110001_outlet_budget_topup_ledger.sql`.
Blok itu **sudah inert di produksi sebelum branch ini** (kedua tabel 0 baris
meski 202 approval sejak 20 Agu), jadi ini **bukan regresi yang hidup** — tetapi
definisi kanonik di repo kini menghilangkannya, dan bila dompet budget kelak
dinyalakan ia akan **diam-diam tidak tersambung**.

(b) **`create_surat_jalan` juga didefinisikan oleh
`20300109000004_grant_purchasing_kitchen_stok_access.sql`**, yang terurut
**SETELAH** berkas kita (ranjau timestamp 2030). Replay dari nol akan memulihkan
versi **tanpa `vendor_id`** sementara penjaganya tetap aktif — **tak ada yang
bisa dikirim**. Produksi aman karena kedua berkas sudah terstempel. Mengikuti
preseden repo (situasi sama, 2026-09-09): **didokumentasikan, bukan di-rename**.

### Follow-up yang diketahui, sengaja tidak diperbaiki di sesi ini
- Resume draft opname sisi-server tidak membawa sub-baris per-vendor lintas
  browser (localStorage membawanya; agregat basi sudah dicegah lewat filter).

### Artefak
- Pemantau: `supabase/verifikasi/saldo_vendor/pemantau.sql` (Q1 selisih sisa
  vendor vs stok total, Q2 SJ multi-vendor tanpa vendor sejak go-live, Q3 bahan
  multi-vendor yang belum punya titik awal).
- Uji: `supabase/verifikasi/saldo_vendor/t1_skema.sql` … `t4_opname.sql`.

### 📝 Next
- Merge branch `feat/saldo-vendor-gudang`, push, redeploy `stok` + `distribusi`.
- Jadwalkan sesi hitung fisik per-vendor untuk semua bahan multi-vendor aktif
  (mulai dari SAPI — sudah punya 2 vendor terverifikasi).
- Jalankan `pemantau.sql` (satu query per giliran, lihat catatan di kepala file)
  setelah redeploy & setelah hitung fisik pertama; Q3 harus turun ke 0.
- **Apply `20260912100000_fix_harga_snapshot_satuan_vendor.sql`** (belum
  di-apply) sebelum kiriman FOIL pertama — tanpa itu harga snapshot FOIL salah
  ~48×/73× ke bawah.
