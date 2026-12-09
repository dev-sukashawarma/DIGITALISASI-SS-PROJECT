# Session 2026-09-10: Auto-Verifikasi Surat Jalan & Penutupan Tunggakan


**Status:** ✅ LIVE di produksi. Semua migration applied & diverifikasi ground-truth.
**Nol app perlu redeploy** — seluruhnya perubahan database.

**Spec/plan:** `docs/superpowers/specs/2026-09-10-auto-verifikasi-surat-jalan-design.md`,
`docs/superpowers/plans/2026-09-10-auto-verifikasi-surat-jalan.md`
**Pemantau:** `SS COGS SET/verifikasi-auto-sj-2026-09.sql`

### Masalahnya: separuh kiriman tak pernah diverifikasi

| Periode | SJ dibuat | Diverifikasi | Menggantung |
|---|---:|---:|---:|
| Agustus | 418 | 209 (50%) | 209 |
| 1–9 September | 93 | 52 (56%) | 39 |

Sebab menurut owner: lupa/malas, bukan kendala teknis. Akibatnya rantai stok
putus sebelah — Gudang Pusat didebit saat SJ ditandai `dikirim`, outlet tak
pernah dikredit.

**Yang menahan saldo outlet tetap positif ternyata opname.** Hanya 31 baris
`stok_balance` yang minus, 20 di antaranya BNR (korup sejak sebelum September).
Jadi opname selama ini menambal barang yang tak pernah tercatat masuk — dan
karena itu berhenti berfungsi sebagai pemeriksa. Owner: *"track barangnya
berantakan sehingga angka opname pun berantakan."*

**Yang hilang bukan uangnya, tapi jejaknya.**

### 🔴 Alurnya ternyata DUA TAHAP — ini yang paling sering disalahpahami

| Tahap | Siapa | Status jadi | Stok berubah? |
|---|---|---|---|
| 1. Terima barang | **Outlet** | `diterima_lengkap` | **Ya** |
| 2. Validasi & tutup | **Pusat** | `selesai` | Tidak |

`selesai` bukan hasil trigger — ia dari tombol `handleVerifyPusat` di
`apps/distribusi/src/components/distribusi/SuratJalanDetail.tsx:242`. Yang
menggantung macet di **tahap 1**.

Auto-verifikasi sengaja **berhenti di tahap 1**. Kiriman yang ditutup sistem
mengendap di antrean validasi Pusat — kalau ikut ditutup sampai `selesai`,
kiriman yang tak diperiksa siapa pun justru jadi satu-satunya yang lolos tanpa
mata manusia.

### Keputusan owner

| # | Keputusan |
|---|---|
| K1 | Tenggat = lewat hari, ditutup dini hari 02:00 WIB |
| K2 | Antrean validasi Pusat dipegang role **`kitchen`** |
| K3 | Mulai **11 September** (semula 14, digeser) |
| K4 | Tunggakan ditutup **sebagai dokumen, tanpa mengubah stok** |
| K5 | **Agustus dilewati seluruhnya** |

### 🔴 Angka 72 jam di draf pertama SALAH UKUR

Draf awal memakai jeda `created_at` → `updated_at` pada SJ `selesai`. Itu
mengukur jarak sampai **Pusat menutup dokumen** (tahap 2), bukan sampai outlet
memverifikasi (tahap 1).

Diukur ulang dari `surat_jalan_item.verified_at`, 216 SJ sejak 1 Agustus:
**98% diverifikasi di hari yang sama, 2% besoknya, NOL lebih dari itu.** Kalau
tak diverifikasi hari itu, praktis tak akan pernah — jadi tenggat "lewat hari"
sudah cukup, dan lebih tepat.

### Batas hari = 21:00, bukan tengah malam

Owner: barang tiba di outlet paling lambat 21:00. Kiriman yang ditandai dikirim
≥21:00 berarti barangnya baru jalan malam itu. Tanpa aturan ini, kiriman 21:10
Senin ditutup Selasa 02:00 — 5 jam kemudian, seluruhnya saat outlet tutup.
Terdampak 21 dari 524 SJ (4%).

Teknisnya: **tambah 3 jam sebelum ambil tanggalnya.** Sen 21:10 + 3j = Sel 00:10
→ hari Selasa. Diuji: 20:00 → 14 Sep, 21:10 → 15 Sep.

### ⚠️ pg_cron menjadwal dalam UTC

`0 19 * * *` = 19:00 UTC = **02:00 WIB keesokan harinya**. Salah pasang menggeser
tenggat 7 jam tanpa gejala apa pun. Q1 di skrip pemantau memeriksanya.

### Batas 11 September memisahkan dua perlakuan di tempat yang benar

```
sampai 10 Sep  ->  ditutup sebagai dokumen, TANPA stok  (opname sudah menyerap)
mulai 11 Sep   ->  auto-verifikasi, DENGAN stok         (rantai utuh sejak awal)
```

Tunggakan lama tak boleh dapat stok: barangnya sudah lama terserap opname,
menambahkannya lagi = stok hantu ratusan juta. Kiriman baru justru harus dapat
stok — itu gunanya fitur ini.

### Yang dikerjakan

| Migration | Isi |
|---|---|
| `20260910180000` | Kolom `auto_verified_at` + `ditutup_administratif_at` |
| `20260910181000` | **39 SJ (1–9 Sep) `dikirim` → `selesai`**, nol baris ledger |
| `20260910182000` | Fungsi `auto_verifikasi_surat_jalan(p_dry_run)` |
| `20260910183000` | Geser tanggal mulai 14 → 11 Sep |
| `20260910184000` | `cron.schedule '0 19 * * *'` |

**Dua kolom penanda, sengaja dipisah:** `auto_verified_at` menambah stok,
`ditutup_administratif_at` tidak. Digabung jadi satu kolom, perbedaan itu hilang
selamanya.

**`verified_at` sengaja TIDAK diisi** oleh auto-verifikasi — kolom itu berarti
"diverifikasi manusia" dan jadi satu-satunya cara mengukur apakah crew makin
tidak memverifikasi. Mengisinya merusak pengukuran itu permanen.

**Nol penulis stok baru.** Fungsi hanya mengisi `qty_terima` lalu memanggil
`finalize_surat_jalan_and_ledger` yang sudah scale-aware — kelas bug yang baru
ditutup 9 September ada persis di penulis stok.

### Verifikasi ground-truth

Setiap penerapan memakai assertion `DO`-block **plus kontrol negatif** yang
benar-benar melempar error, membuktikan kanal `exec_sql` bisa gagal — bukan
sekadar diam.

- Penutupan 39: target 39→0 · 10 Sep+ 14→14 · Agustus 180→180 · **nol baris
  ledger lahir setelah operasi, jenis apa pun**
- **Simulasi maju ke 16 Sep:** tanpa penjaga tanggal, **194 SJ akan tersapu**
  (seluruhnya pra-11-Sep, termasuk 180 Agustus). Dengan penjaga: **0**. Ini yang
  membuktikan penjaganya benar-benar menahan, bukan kebetulan nol.
- `cron.job` terdaftar, `schedule` persis `0 19 * * *`, `active = true`

### 📝 Belum selesai

- ✅ **17 SJ tanggal 10 September — TUNTAS** (dicek 2026-09-11). **9 diverifikasi
  crew** (stok masuk lewat verifikasi sungguhan) + **8 ditutup administratif**
  tanpa stok. Sore 10 Sep masih 12 yang menggantung; semalam **4 lagi
  diverifikasi crew** setelah owner memberi tahu outlet — pemberitahuan manusia
  terbukti bekerja, dan itu sebabnya penutupan sengaja ditunda sampai pagi:
  menutupnya sore itu juga akan merampas kesempatan verifikasi sungguhan.
  Migration `20260910190000_tutup_tunggakan_sj_10_september.sql` di-apply
  **2026-09-11 08:42 WIB** oleh sesi lain & terstempel. Guard tiga lapis membuat
  SJ yang keburu diverifikasi otomatis terlewat. **Q6 = 0** baris stok dari
  penutupan administratif.
  ⚠️ Pesan commit `0bd02ab1` masih berbunyi "(belum di-apply)" — basi; ikuti
  catatan ini.
- ✅ **Jalan perdana cron — TERJADI & BENAR** (dicek 2026-09-11).
  `cron.job_run_details` jobid 14: **11 Sep 02:00:00 WIB, `succeeded`, `1 row`**.
  Nol SJ ditutup sistem — memang harus nol, belum ada kiriman tgl 11 yang lewat
  harinya. **Q5 forward-only: 0 pelanggaran.** Sebelum dijadwalkan, dry-run
  manual 0 diproses dan kontrol negatifnya menunjukkan **180 SJ akan tersapu
  tanpa penjaga `c_mulai`** (seluruhnya Agustus). Hasil bukan-nol pertama baru
  muncul setelah ada kiriman yang dibiarkan lewat harinya. `return_message` cron
  hanya berbunyi "1 row" — jumlah yang diproses dibaca dari
  `surat_jalan.auto_verified_at`, bukan dari log cron.
- ⚠️ **`updated_at` bukan tanggal kirim yang stabil.** Migration `20260910181000`
  menulis `updated_at = now()`, jadi ke-39 SJ yang ditutup administratif kini
  ber-`updated_at` 10 Sep. Mereka aman dari fungsi auto (kena filter status +
  penanda), tapi jangan pernah pakai `updated_at` untuk merekonstruksi tanggal
  kirim historis — pakai `created_at`.
- **Seberapa sering meja validasi `kitchen` dikosongkan.** Owner memilih tetap
  di level role, bukan orang tertentu — ditanya ulang, dijawab "role kitchen
  aja". Antreannya sudah punya tempat: dashboard `apps/distribusi`, kartu & tab
  **"Perlu Verif"** (`page.tsx:610` & `:865`) yang menyaring persis
  `diterima_lengkap` + `diterima_sebagian`, jadi terlihat di halaman depan tanpa
  perlu layar baru. Yang belum ada cuma iramanya. **Sistem tidak bisa memaksa
  ini** — kalau antrean itu tak pernah dikosongkan, bebannya cuma pindah dari 17
  outlet ke satu meja Pusat. Q3 di skrip pemantau yang akan menunjukkannya.
- **`handleVerifyPusat` — SUDAH DIAUDIT 2026-09-10, lebih buruk dari dugaan.**
  Bukan sekadar "tanpa cek role di kodenya": RLS-nya sendiri terbuka lebar.
  `surat_jalan_all` & `surat_jalan_item_all` = PERMISSIVE, `cmd=ALL`,
  role `{public}`, `USING(true) WITH CHECK(true)`. Karena policy permissive
  di-OR-kan, **keempat policy ber-scope di kedua tabel seluruhnya dekoratif**.
  `anon` punya grant UPDATE di kedua tabel, dan
  `finalize_surat_jalan_and_ledger` (SECURITY DEFINER, penulis `ledger_stok`,
  nol cek role, tak pernah menyentuh `auth.uid()`) di-GRANT EXECUTE ke PUBLIC
  + anon — terbukti terjangkau lewat anon key: balasannya "Surat jalan not
  found", pesan dari **dalam badan fungsi**, bukan permission denied.
  Dampak terburuknya bukan stok palsu, melainkan memanggilnya pada SJ
  `dikirim` ber-`qty_terima` NULL: SJ tertutup ke `diterima_lengkap` tanpa satu
  baris ledger pun, dan fungsinya menolak verifikasi ulang — kiriman kehilangan
  haknya atas stok **permanen**.
  **DIPERBAIKI & LIVE 2026-09-10** (`20260910200000_tutup_rls_surat_jalan_using_true.sql`,
  applied + terstempel). Dua policy `USING(true)` dicabut, grant tulis `anon`
  dicabut, EXECUTE dicabut dari PUBLIC+anon. Verifikasi ground-truth **sesudah**:
  `qual='true'` 0 (dari 2) · `anon` UPDATE kedua tabel false · anon RPC lewat
  PostgREST kini **401/42501 permission denied** (sebelumnya masuk badan fungsi)
  · anon baca `surat_jalan_item` kini **200 []** (sebelumnya 200 + data nyata).
  **Kontrol positif dijalankan** (transaksi + `ROLLBACK`, jadi nol perubahan
  nyata): berpura-pura jadi crew asli lewat `request.jwt.claims` + `SET LOCAL
  ROLE authenticated` → crew tetap bisa baca item & mengisi `qty_terima`
  kirimannya sendiri, dan **nol** baris outlet lain tersentuh. Blok asersinya
  sendiri diuji dengan kontrol negatif yang benar-benar melempar error (P0001 di
  baris terakhir), membuktikan jalan senyap = lulus, bukan tak pernah jalan.
  Nol bukti pernah dieksploitasi: **0** SJ berstatus diterima yang nol baris
  ledger di seluruh riwayat (catatan: pemeriksaan itu hanya menangkap pola
  "ditutup tanpa stok"; qty_terima yang digelembungkan akan tampak seperti
  kiriman normal dan tak terdeteksi dari sini).
  `ledger_stok` sengaja tak disentuh — sudah benar (hanya SELECT + INSERT
  ber-scope, nol policy UPDATE/DELETE) dan justru jadi kontrol pembanding.
- **36 SJ `dikirim` memuat bahan nonaktif** → sengaja dilewati fungsi auto
  (`b.is_active = false`). **SELURUHNYA Agustus, nol September** (dicek
  2026-09-10 — koreksi atas catatan awal yang menulis "mayoritas"): ke-36 itu
  sudah tertahan penjaga `c_mulai` bahkan tanpa penjaga bahan-nonaktif, jadi
  kekhawatiran "menumpuk ke depan" jauh lebih lemah dari dugaan awal. Masuk
  aturan "Agustus dilewati" — tak perlu diapa-apakan.
  Bahannya: FOIL (48) (DIGABUNG KE FOIL) 15 · MAYONES 6 · PLASTIK BENING 5 ·
  SAOS TOMAT 5 · MINYAK (NONAKTIF) 3 · THERMAL STRUK 2 · TUTUP 2 · SARUNG
  TANGAN BENING 1. Semuanya sisa **penggabungan master data**, bukan barang
  yang benar-benar berhenti dipakai — barangnya nyata terkirim, nama masternya
  yang pensiun.
  **Risiko ke depan kecil tapi berkala.** Form pembuatan SJ sudah menyaring
  `is_active = true` (`apps/distribusi/src/hooks/useBahanBaku.ts:26`), jadi SJ
  baru tak akan pernah memuat bahan nonaktif. Yang kena hanya SJ yang **sudah
  terbit lalu bahannya dinonaktifkan sesudahnya** — persis kasus FOIL (10 SJ
  September memuat FOIL (48), semuanya sudah `selesai`, dibuat sebelum
  penonaktifan 8 Sep). Setiap penggabungan master data berikutnya bisa
  mengulangnya, dan SJ semacam itu **tak akan pernah ditutup cron** serta tak
  muncul di mana pun kecuali sebagai angka `dilewati` yang tak dilihat siapa
  pun. Penawar termurah = kebiasaan, bukan kode: **setiap menonaktifkan bahan,
  sisir dulu SJ `dikirim` yang memuatnya** (pelajaran yang sama dengan "sisir
  dokumen in-flight" saat FOIL ganti satuan Dus).
- 6 SJ tunggakan memuat `FOIL (48)` (nonaktif). Sudah ikut ditutup tanpa stok,
  jadi aman — tapi penjaga bahan-nonaktif di fungsi tetap perlu untuk ke depan.
