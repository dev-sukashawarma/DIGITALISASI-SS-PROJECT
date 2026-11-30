# Jurnal Rekonsiliasi — Keyset, Harga Surat Jalan (FIFO), Cache — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Jurnal Rekonsiliasi (`/stok/jurnal-mutasi`) memuat cepat (keyset), menilai Rupiah dengan harga surat jalan per vendor secara FIFO yang terkunci, dan menyimpan hasil periode lampau — tanpa satu pun angka qty bergeser.

**Architecture:** Tahap 1 mengganti paginasi OFFSET dengan keyset di `jurnalMutasi.ts`. Tahap 3 menambah modul murni `nilaiPosisiFifo` yang menilai posisi per outlet×bahan dari lapisan barang masuk (harga SJ; selain SJ → fungsi DB `harga_bahan_efektif`), lalu dirangkai ke server action dan UI/ekspor. Tahap 4 membungkus hasil periode lampau dengan `unstable_cache` + generasi per tanggal (pola Laporan Penjualan). Sebelum apa pun berubah, harness paritas merekam hasil lama sebagai pembanding.

**Tech Stack:** Next.js server actions, supabase-js (PostgREST), Postgres function (SQL), Vitest.

**Spec:** `docs/superpowers/plans/2026-11-30-jurnal-rekonsiliasi-kueri-ringan.md` (rencana tahap + keputusan owner §7, penjaga angka §8).

## Global Constraints

- **Qty tidak boleh bergeser.** Setiap field `*_qty`, `status`, `selisih_persen`, `diagnostics`, `menu_usages`, `menu_breakdown`, `omzet_rp`, `potongan_rp`, `order_count` harus identik dengan rekaman lama (harness Task 1).
- Tahap 1 dan Tahap 4: **seluruh** respons identik (deep-equal) dengan rekaman lama.
- Tidak ada penulisan ke `ledger_stok`, `stok_balance`, `surat_jalan*`, atau tabel data lain. DB hanya mendapat satu fungsi BACA baru.
- Fungsi DB baru: `SET search_path = public`, `REVOKE ALL … FROM PUBLIC, anon`. Apply **hanya setelah izin owner**.
- Timestamp migration = tanggal pelaksanaan (lint `scripts/migration-timestamp-lint.mjs` menolak >2 hari ke depan); cek kembar `ls supabase/migrations | cut -c1-14 | sort | uniq -d`.
- Rekaman paritas berisi harga & data operasional → disimpan di `apps/stok/.paritas/`, **tidak pernah di-commit**.
- Jangan `yarn install` polos di root. Perintah uji dari `apps/stok`: `yarn vitest run <path>`; type-check `yarn type-check`.
- Satuan semua hitungan Rupiah: qty satuan kecil × harga per satuan kecil (sudah dinormalisasi `normalizeLedgerRow`).
- Bahasa UI & komentar: Indonesia.

## Review Focus

1. **Outlet berskala besar (`saldo_is_gram = false`)** — harga per satuan kecil harus dikalikan qty yang sudah dinormalisasi; salah urutan = Rupiah salah ×faktor. Sampel paritas wajib memuat outlet seperti ini (Task 1) dan ada uji `susunLapisanMasuk` untuk baris berskala besar (Task 5).
2. **Bahan yang ganti satuan setelah surat jalannya terbit** (FOIL 5M, PAPER WRAP, KUNYIT, BAWANG PUTIH BUBUK) — harga SJ wajib dari nilai dokumen (`hargaKecilDariNilai`), harga cadangan wajib lolos `hargaKecilWajar`; uji di Task 5.
3. **Order batal lintas periode** (pembalik datang sesudah periode) — qty pakai tetap neto lama; FIFO memakai qty neto itu. Sampel paritas memuat periode yang punya void hari berikutnya (Task 1).
4. **Semua Outlet** — Rupiah per bahan = jumlah nilai per outlet (lapisan tidak dicampur antar outlet); transfer antar outlet di kolom Lain. Uji di Task 5 (dua outlet, harga beda).
5. **Bahan tanpa harga sama sekali** (`sumber_harga = 'tidak_ada'`) — tidak boleh dinilai 0 diam-diam; dihitung di `harga_perkiraan_qty` dan ditandai di UI. Uji di Task 4 dan Task 6.

---

### Task 1: Harness paritas + rekaman pembanding (SEBELUM perubahan apa pun)

**Files:**
- Create: `apps/stok/src/lib/stok/jurnal/paritas.ts`
- Create: `apps/stok/src/lib/stok/jurnal/paritas.test.ts`
- Create: `apps/stok/src/lib/stok/jurnal/__paritas__/sampel.ts`
- Create: `apps/stok/src/lib/stok/jurnal/__paritas__/jurnal.paritas.test.ts`
- Modify: `apps/stok/.gitignore` (tambah `.paritas/`)

**Interfaces:**
- Produces:
  - `FIELD_QTY: readonly string[]` — daftar field item yang wajib identik (lihat Global Constraints).
  - `bedaQty(lama: ReconciliationSnapshotResponse, baru: ReconciliationSnapshotResponse): string[]` — daftar perbedaan `"<bahan_baku_id>.<field>: <lama> -> <baru>"`; urutan item dicocokkan per `bahan_baku_id`, item hilang/tambahan juga dilaporkan.
  - `bedaPenuh(lama: unknown, baru: unknown): string[]` — deep-diff path-by-path (dipakai Tahap 1 & 4).
  - `kartuTakSeimbang(item: ReconciliationItem): string | null` — `null` bila `saldo_awal_rp + masuk_rp − pakai_rp − waste_rp + mutasi_lain_rp === stok_sistem_rp` (dipakai mulai Task 6; sebelum Task 6 field `masuk_rp` belum ada → fungsi menerima `masuk_rp ?? masuk_rp_master`).
  - Mode harness via env `JURNAL_PARITAS`: `rekam` (tulis `apps/stok/.paritas/<folder>/<nama>.json`), `banding-penuh`, `banding-qty`. Folder via `JURNAL_PARITAS_DIR`, bawaan `lama` (rekaman kode asli); Task 6 merekam `pasca-fifo`.

- [ ] **Step 1: Tulis uji `paritas.test.ts`**
  - `bedaQty` mengembalikan `[]` untuk dua snapshot identik.
  - `bedaQty` melaporkan `"B1.pakai_qty: 35 -> 36"` bila satu qty berubah, dan mengabaikan perubahan `pakai_rp`.
  - `bedaQty` melaporkan item yang hilang: `"B2: hilang"`.
  - `bedaPenuh({a:{b:1}}, {a:{b:2}})` → `["a.b: 1 -> 2"]`.
  - `kartuTakSeimbang` → `null` untuk `{saldo_awal_rp:1050000, masuk_rp:4000000, pakai_rp:3625000, waste_rp:0, mutasi_lain_rp:0, stok_sistem_rp:1425000}`; mengembalikan pesan bila `stok_sistem_rp` = 1425001.

- [ ] **Step 2: Jalankan, pastikan gagal** — `yarn vitest run src/lib/stok/jurnal/paritas.test.ts` → FAIL (modul belum ada).

- [ ] **Step 3: Implementasi `paritas.ts`**, lalu jalankan uji → PASS.

- [ ] **Step 4: Pilih sampel** dengan kueri baca-saja (konektor Supabase `execute_sql`), lalu tulis hasilnya ke `sampel.ts` sebagai `SAMPEL: { nama: string; outletId: string; params: {mode, opnameId?, startDate?, endDate?}; timeline?: {bahanBakuId: string} }[]`. Syarat sampel (semua periode berakhir **≥ 3 hari sebelum hari pelaksanaan**, agar void susulan tak mengubah angka di antara rekam & banding):
  1. 6 sesi opname `finalized` 15–26 Nov 2026: BNR, satu outlet mitra, Empang, Cileungsi, satu outlet yang punya baris `stok_balance.saldo_is_gram = false`, dan satu outlet yang periodenya punya order batal dengan pembalik di hari berikutnya (`ledger_stok.tipe='adjustment' AND ref_order_id` yang `created_at`-nya > tutup opname).
  2. `date_range` 1 outlet 7 hari (16–22 Nov).
  3. `date_range` `outletId='ALL'` 3 hari (20–22 Nov).
  4. Dua timeline (`fetchItemTransactionLedger`) untuk SAPI dan FOIL 7,6M di sampel no. 1 pertama yang memuat keduanya.

- [ ] **Step 5: Tulis harness `jurnal.paritas.test.ts`**
  - `// @vitest-environment node`; `describe.skipIf(!process.env.JURNAL_PARITAS)`.
  - `process.loadEnvFile('.env.local')` (Node ≥ 20.12).
  - `vi.mock('next/headers', …)` → `cookies()` mengembalikan `{ getAll: () => [], set: () => {} }`.
  - `vi.mock('@suka/auth', async (orig) => ({ ...(await orig()), createSupabaseServerClient: () => ({}), getVerifiedUserId: async () => process.env.JURNAL_PARITAS_STAFF_ID }))` — `JURNAL_PARITAS_STAFF_ID` = id `outlet_staff` role `admin` aktif (ditanya ke DB saat menjalankan, **tidak** ditulis ke berkas).
  - `vi.mock('next/cache', () => ({ unstable_cache: (fn: any) => fn, revalidateTag: () => {}, updateTag: () => {} }))` (perlu mulai Task 8).
  - Untuk tiap sampel: panggil `fetchReconciliationSnapshot` / `fetchItemTransactionLedger`, lalu sesuai mode: tulis JSON, atau `expect(bedaPenuh(lama, baru)).toEqual([])`, atau `expect(bedaQty(lama, baru)).toEqual([])` + `expect(items.map(kartuTakSeimbang).filter(Boolean)).toEqual([])`. Catat waktu tiap sampel ke konsol.
  - `testTimeout` per sampel 15 menit (kode lama dengan OFFSET lambat).

- [ ] **Step 6: Rekam** — dari `apps/stok`: `JURNAL_PARITAS=rekam JURNAL_PARITAS_STAFF_ID=<id> yarn vitest run src/lib/stok/jurnal/__paritas__` → berkas JSON per sampel muncul di `.paritas/`; catat waktu per sampel (baseline kecepatan).

- [ ] **Step 7: Kontrol** — jalankan `JURNAL_PARITAS=banding-penuh` segera → PASS (membuktikan hasil deterministik). Ubah sementara satu angka di satu JSON → FAIL dengan path yang tepat; kembalikan.

- [ ] **Step 8: Commit** (tanpa `.paritas/`)
```bash
git add apps/stok/.gitignore apps/stok/src/lib/stok/jurnal
git commit -m "test(stok): harness paritas Jurnal Rekonsiliasi"
```

---

### Task 2: Tahap 1 — Paginasi keyset

**Files:**
- Create: `apps/stok/src/lib/stok/jurnal/keyset.ts`
- Create: `apps/stok/src/lib/stok/jurnal/keyset.test.ts`
- Modify: `apps/stok/src/app/actions/jurnalMutasi.ts` (`fetchAllPages` :64 dan semua pemanggilnya :150, :224, :390, :961, :1170, :1228, :1296, :1348, :1376, :1408, :1557, :1592, :2478; loop `.range` manual di `fetchPriorInflows` :327 dan saldo-sebelum :2008)

**Interfaces:**
- Produces:
  - `type Arah = 'asc' | 'desc'`
  - `filterSetelah(kolom: string[], nilai: (string | number)[], arah: Arah): string` — string untuk `.or()` PostgREST. Untuk `['created_at','id']`, asc: `created_at.gt."<c>",and(created_at.eq."<c>",id.gt."<i>")`; desc memakai `lt`. Satu kolom: `id.gt."<i>"`. Tiga kolom: berjenjang sama.
  - `fetchAllPagesKeyset<T>(build: () => any, kolom: string[], arah: Arah, pageSize?: number): Promise<T[]>` — `build()` sudah memuat `.order()` pada `kolom` dengan arah yang sama; halaman pertama tanpa filter kursor, berikutnya `.or(filterSetelah(...))` dengan nilai dari baris terakhir; `.limit(pageSize)`; berhenti bila halaman < pageSize.
- Fakta terverifikasi (30 Nov 2026): dua `.or()` pada satu kueri digabung **DAN** oleh PostgREST, jadi kursor aman dipakai bersama `terapkanJendela` (yang memakai `.or()` per outlet).

- [ ] **Step 1: Tulis `keyset.test.ts`**
  - `filterSetelah(['created_at','id'], ['2026-11-20T03:00:00.123456+00:00','u1'], 'asc')` === `'created_at.gt."2026-11-20T03:00:00.123456+00:00",and(created_at.eq."2026-11-20T03:00:00.123456+00:00",id.gt."u1")'`.
  - versi `desc` memakai `lt`.
  - `fetchAllPagesKeyset` dengan klien palsu berisi 2.500 baris (created_at sebagian kembar) dan `pageSize` 1000 mengembalikan 2.500 baris tanpa duplikat, urutan sama dengan pengurutan penuh — termasuk saat 1.200 baris berbagi `created_at` yang sama (batas halaman jatuh di tengah kelompok kembar).
  - Mikrodetik `created_at` tidak hilang (kursor diambil sebagai string apa adanya, tidak lewat `new Date`).

- [ ] **Step 2: Jalankan → FAIL.**

- [ ] **Step 3: Implementasi `keyset.ts`** → uji PASS.

- [ ] **Step 4: Ganti semua pemanggil** `fetchAllPages` dan loop `.range` manual dengan `fetchAllPagesKeyset`, memakai kolom & arah yang SAMA dengan `.order()` yang sudah ada di tiap kueri (contoh: ledger `['created_at','id']` asc; `fetchPriorInflows` `['created_at','id']` desc; `stok_balance` `['outlet_id','bahan_baku_id']` asc; `order_items` `['id']` asc). Kueri yang `.order()`-nya tidak berakhir di kolom unik → tambahkan `id` di akhir. Hapus `fetchAllPages`. Batas halaman lama (`PRIOR_INFLOW_MAX_HALAMAN`, `hal < 6`) dipertahankan sebagai batas jumlah halaman.

- [ ] **Step 5: Verifikasi** — `yarn type-check` → 0 error; `yarn vitest run src/lib/stok` → PASS; harness `JURNAL_PARITAS=banding-penuh` → PASS (identik penuh). Catat waktu tiap sampel; sampel `ALL` 3 hari harus jauh lebih cepat dari baseline Task 1.

- [ ] **Step 6: Commit**
```bash
git add apps/stok/src/lib/stok/jurnal/keyset.ts apps/stok/src/lib/stok/jurnal/keyset.test.ts apps/stok/src/app/actions/jurnalMutasi.ts
git commit -m "perf(stok): Jurnal Rekonsiliasi pakai paginasi keyset"
```

---

### Task 3: Fungsi DB `harga_bahan_efektif_banyak`

**Files:**
- Create: `supabase/migrations/<YYYYMMDDHHMMSS>_harga_bahan_efektif_banyak.sql`
- Create: `supabase/verifikasi/jurnal_harga/t1_harga_efektif_banyak.sql`

**Interfaces:**
- Consumes: `public.harga_bahan_efektif(p_outlet uuid, p_bahan uuid, p_tanggal date) RETURNS TABLE(harga_besar, harga_kecil, sumber_harga, ref_id, ref_tanggal)` (sudah ada, SECURITY DEFINER; urutan kiriman → drop-ship → master historis → master sekarang → `tidak_ada`).
- Produces: `public.harga_bahan_efektif_banyak(p_kunci jsonb) RETURNS TABLE(outlet_id uuid, bahan_baku_id uuid, tanggal date, harga_kecil numeric, harga_besar numeric, sumber_harga text)` — `p_kunci` = array `{outlet_id, bahan_baku_id, tanggal}`; satu baris keluaran per kunci; `LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public`; isi = `jsonb_to_recordset` CROSS JOIN LATERAL `harga_bahan_efektif`. `REVOKE ALL … FROM PUBLIC, anon; GRANT EXECUTE … TO authenticated, service_role`.

- [ ] **Step 1: Tulis uji `t1_harga_efektif_banyak.sql`** (dalam `BEGIN … ROLLBACK`, blok `DO` + `RAISE EXCEPTION` bila gagal):
  - 3 kunci nyata (SAPI di outlet yang menerima SJ TIS FOOD & Sapi Warna di November, satu tanggal sebelum & satu sesudah 20 Nov; lettuce drop-ship) → hasil = panggilan `harga_bahan_efektif` tunggal, per kunci.
  - Kunci bahan tanpa harga apa pun → `sumber_harga = 'tidak_ada'`, `harga_kecil = 0`.
  - `has_function_privilege('anon', 'public.harga_bahan_efektif_banyak(jsonb)', 'EXECUTE')` = false.
  - Ukur: 1.200 kunci (semua pasangan outlet×bahan November, tanggal 30 Nov) selesai < 3.000 ms; bila lebih, catat angka dan pakai potongan 300 kunci per panggilan di Task 5.

- [ ] **Step 2: Jalankan uji sebelum migration → FAIL** (fungsi belum ada).

- [ ] **Step 3: Tulis migration.** Minta izin owner, lalu apply (konektor Supabase `apply_migration`), rename berkas mengikuti stempel versi bila berbeda.

- [ ] **Step 4: Jalankan uji → PASS**; verifikasi `prosecdef = false`, `proconfig` memuat `search_path`, dan stempel di `supabase_migrations.schema_migrations`.

- [ ] **Step 5: Commit**
```bash
git add supabase/migrations/*_harga_bahan_efektif_banyak.sql supabase/verifikasi/jurnal_harga
git commit -m "feat(db): harga_bahan_efektif_banyak untuk Jurnal Rekonsiliasi"
```

---

### Task 4: Modul murni penilaian FIFO per posisi

**Files:**
- Create: `apps/stok/src/lib/stok/jurnal/nilaiPosisiFifo.ts`
- Create: `apps/stok/src/lib/stok/jurnal/nilaiPosisiFifo.test.ts`

**Interfaces:**
- Produces:
```ts
export interface Lapisan { qty: number; hargaKecil: number | null } // null = harga tak diketahui
export interface PosisiFifoInput {
  saldoAwal: number; masuk: number; pakai: number; waste: number; mutasiLain: number
  fisik: number | null
  lapisanAwalTerbaruDulu: Lapisan[] // barang masuk SEBELUM periode, terbaru dulu
  lapisanMasuk: Lapisan[]           // barang masuk DALAM periode, urut waktu (bruto)
  tolakQty: number                  // penolakan drop-ship dalam periode (masuk = Σ lapisanMasuk − tolakQty)
  hargaCadangan: number | null      // harga efektif per satuan kecil pada akhir jendela
}
export interface PosisiFifoNilai {
  saldoAwalRp: number; masukRp: number; pakaiRp: number; wasteRp: number; mutasiLainRp: number
  stokSistemRp: number; selisihRp: number; stokFisikRp: number | null
  hargaLapisanKecil: number | null  // harga rata-rata sisa lapisan (untuk running Rp timeline)
  perkiraanQty: number              // qty yang dinilai hargaCadangan / tanpa harga
}
export function nilaiPosisiFifo(p: PosisiFifoInput): PosisiFifoNilai
```
- Aturan (yang tidak ditentukan oleh signature):
  1. Lapisan awal: telusuri `lapisanAwalTerbaruDulu` sampai menutup `max(saldoAwal,0)`; sisa yang tak tertutup → satu lapisan `hargaCadangan` (masuk `perkiraanQty`). `saldoAwal < 0` → lapisan negatif × `hargaCadangan`.
  2. Lapisan periode: `lapisanMasuk` urut waktu; `tolakQty` dikurangkan dari lapisan masuk **terbaru** dulu. `mutasiLain > 0` → lapisan tambahan `hargaCadangan` di akhir.
  3. Keluar `Q = pakai + waste + max(−mutasiLain, 0)` mengonsumsi lapisan tertua dulu; kekurangan dinilai `hargaCadangan` (masuk `perkiraanQty`). Hasil FIFO total keluar tidak bergantung urutan waktu pemakaian (selama lapisan dikonsumsi urut kedatangan).
  4. Nilai keluar dibagi proporsional qty: `pakaiRp = round(total × pakai/Q)`, `lainKeluarRp = round(total × lainKeluar/Q)`, `wasteRp = round(total) − pakaiRp − lainKeluarRp`.
  5. `mutasiLainRp = round(lainMasukRp) − lainKeluarRp`. Lapisan ber-harga `null` dinilai `hargaCadangan` dan masuk `perkiraanQty`; `hargaCadangan` null/0 → dinilai 0 tetap masuk `perkiraanQty`.
  6. `stokSistemRp = saldoAwalRp + masukRp − pakaiRp − wasteRp + mutasiLainRp` (bilangan bulat, identitas eksak).
  7. `hargaLapisanKecil` = nilai sisa ÷ qty sisa bila qty sisa > 0, selain itu `hargaCadangan`. `selisihRp = round((fisik − stokSistemQty) × hargaLapisanKecil)`; `stokFisikRp = stokSistemRp + selisihRp`; `fisik === null` → `selisihRp = 0`, `stokFisikRp = null`.

- [ ] **Step 1: Tulis uji** (harga per "satuan kecil" = per Blok supaya mudah dibaca):
  - `dua vendor`: awal 10 (lapisanAwal `[{qty:10,hargaKecil:105000}]`), masuk `[{20,105000},{20,95000}]`, pakai 35, fisik 14 → `saldoAwalRp 1050000, masukRp 4000000, pakaiRp 3625000, stokSistemRp 1425000, selisihRp −95000, stokFisikRp 1330000, perkiraanQty 0, hargaLapisanKecil 95000`.
  - `pakai + waste`: sama tapi pakai 30, waste 5 → `pakaiRp + wasteRp === 3625000`, `pakaiRp === 3107143`.
  - `saldo awal tak tertutup`: saldoAwal 10, lapisanAwal `[{4,100}]`, cadangan 90 → `saldoAwalRp 940`, `perkiraanQty 6`.
  - `stok minus`: awal 0, masuk `[{5,100}]`, pakai 8, cadangan 110 → `pakaiRp 830`, `stokSistemRp −330`, `perkiraanQty 3`.
  - `lain positif & negatif`: mutasiLain +2 dengan cadangan 50 → lapisan @50 di akhir; mutasiLain −3 → ikut keluar FIFO.
  - `tolak drop-ship`: masuk `[{10,100},{5,120}]`, tolakQty 5 → `masukRp 1000`.
  - `tanpa harga sama sekali`: lapisan `hargaKecil:null`, cadangan null → semua Rp 0, `perkiraanQty` = seluruh qty yang dinilai (Review Focus 5).
  - `identitas`: 20 kombinasi acak deterministik (seed tetap) → `saldoAwalRp + masukRp − pakaiRp − wasteRp + mutasiLainRp === stokSistemRp`.
- [ ] **Step 2: Jalankan → FAIL.**
- [ ] **Step 3: Implementasi** → uji PASS.
- [ ] **Step 4: Commit**
```bash
git add apps/stok/src/lib/stok/jurnal/nilaiPosisiFifo.ts apps/stok/src/lib/stok/jurnal/nilaiPosisiFifo.test.ts
git commit -m "feat(stok): penilaian FIFO harga surat jalan per posisi outlet-bahan"
```

---

### Task 5: Rangkai FIFO ke `fetchReconciliationSnapshot`

**Files:**
- Create: `apps/stok/src/lib/stok/jurnal/lapisanJurnal.ts`
- Create: `apps/stok/src/lib/stok/jurnal/lapisanJurnal.test.ts`
- Modify: `apps/stok/src/app/actions/jurnalMutasi.ts` (interface :520-600; blok FIFO :1483-1547; agregasi :1850-1935; teoritis :1952-1975; susun item :2053-2268; totals :2327-2347; ringkasan sesi opname :860-875)

**Interfaces:**
- Consumes: `nilaiPosisiFifo` (Task 4), `harga_bahan_efektif_banyak` (Task 3), `hargaKecilDariNilai`, `nilaiDokumenSuratJalan`, `hargaKecilWajar` (`lib/stok/hargaSuratJalan.ts`).
- Produces (dalam `lapisanJurnal.ts`):
  - `kunciHarga(outletId: string, bahanId: string, tanggalWib: string): string`
  - `susunLapisanMasuk(baris: {qty: number; created_at: string; outlet_id: string; bahan_baku_id: string; hargaSjKecil: number | null}[], hargaEfektif: Map<string, number | null>): Lapisan[]` — baris urut waktu; harga = `hargaSjKecil` bila lolos `hargaKecilWajar(hargaSjKecil, hargaEfektifTanggalItu)`, selain itu harga efektif tanggal baris (WIB).
- Produces (perubahan tipe):
  - `ReconciliationItem` tambah: `masuk_rp: number`, `pakai_rp_master: number`, `harga_perkiraan_qty: number`, `harga_lapisan_kecil: number | null`. Hapus: `masuk_rp_riil`, `pakai_rp_riil`.
  - Arti baru (FIFO harga SJ): `saldo_awal_rp, pakai_rp, waste_rp, mutasi_lain_rp, stok_sistem_rp, stok_fisik_rp, selisih_rp, stok_sistem_terhitung_rp`.
  - Tetap sebagai pembanding "master hari ini": `masuk_rp_master, harga_beli_master, unit_price_kecil, harga_master_kirim`.
  - `ReconciliationTotals` tambah `total_masuk_rp, total_pakai_rp_master, perkiraan_bahan_count`; hapus `total_masuk_rp_riil, total_pakai_rp_riil`.

- [ ] **Step 1: Uji `lapisanJurnal.test.ts`**
  - Baris SJ dengan harga wajar → harga SJ; baris tanpa SJ → harga efektif tanggal WIB baris (baris 23:30 UTC 20 Nov memakai kunci tanggal 21 Nov).
  - Baris SJ yang harganya >3× atau <⅓ harga efektif → harga efektif (Review Focus 2: contoh FOIL 5M roll vs Dus).
  - Outlet berskala besar: qty baris sudah ×faktor oleh pemanggil, harga per kecil dari `hargaKecilDariNilai(nilai, qtyKecil)` → nilai lapisan = nilai dokumen (Review Focus 1).
- [ ] **Step 2: FAIL → implementasi → PASS.**
- [ ] **Step 3: Rangkai di server action**
  - Kumpulkan baris kelas `masuk` & `tolak_vendor` per `kunciOB` (urut waktu) dari `ledgerRows`.
  - Setelah posisi per outlet tersusun (saldo awal sudah final, sesudah langkah 5b), panggil `fetchPriorInflows` dengan `kebutuhan = max(posisi.saldoAwal, 0)` per `kunciOB` (bukan lagi `saldo_sebelum` baris pertama). Blok FIFO lama (label `vendor_pakai`) tetap memakai hasil yang sama.
  - Kumpulkan semua kunci harga: tiap baris masuk/prior tanpa harga SJ wajar (tanggal baris), dan tiap `kunciOB` pada tanggal akhir jendela outletnya → satu kali `harga_bahan_efektif_banyak` (potong 300 bila Task 3 mencatat lambat).
  - Per outlet: `nilaiPosisiFifo(...)`; per bahan: jumlahkan Rp semua outlet; `stok_sistem_terhitung_rp` = jumlah `stokSistemRp` outlet yang `fisik !== null`; `harga_lapisan_kecil` = nilai sisa gabungan ÷ qty sisa gabungan.
  - `teoritis_pakai_rp`: harga per kecil bahan = `pakai_rp / pakai_qty` bila `pakai_qty > 0`, selain itu rata-rata `hargaCadangan` outlet; tetap 0 → dihitung di `teoritis_tidak_terhitung`.
  - Ringkasan daftar sesi opname (:860-875): `selisih × harga_kecil` dari `harga_bahan_efektif_banyak` pada tanggal opname, bukan master.
- [ ] **Step 4: Uji integrasi kecil** di `lapisanJurnal.test.ts`: dua outlet, bahan sama, harga SJ beda (100 vs 120) → Rp bahan = jumlah per outlet, bukan rata-rata qty × satu harga (Review Focus 4).
- [ ] **Step 5: Verifikasi**
  - `yarn type-check` (UI & ekspor akan merah sampai Task 6 — kerjakan Task 6 sebelum commit bila type-check menghalangi, atau commit Task 5+6 bersama).
  - Harness `JURNAL_PARITAS=banding-qty` → PASS (qty identik, kartu seimbang di semua item).
  - Cek silang independen: `supabase/verifikasi/jurnal_harga/t2_silang_masuk.sql` — untuk satu sampel sesi opname, jumlahkan `Σ qty_terima × harga_snapshot` surat jalan ke outlet itu dalam jendela untuk SAPI, FOIL 7,6M, MAYONAISE, SAOS CABE; harus = `masuk_rp` bahan itu (toleransi Rp 1 per baris SJ).
- [ ] **Step 6: Commit** (bersama Task 6 bila type-check menuntut).

---

### Task 6: UI dan ekspor memakai angka baru

**Files:**
- Modify: `apps/stok/src/components/jurnal-mutasi/RekonsiliasiTable.tsx` (:138-154 urut/akumulasi, :570-655 sel Rp & label vendor)
- Modify: `apps/stok/src/components/jurnal-mutasi/JurnalMutasiDashboard.tsx` (:700-725 kartu)
- Modify: `apps/stok/src/components/jurnal-mutasi/DrillDownTimeline.tsx` (:135 `running_rp`, :179-181, :316-325)
- Modify: `apps/stok/src/lib/export/exportJurnalMutasi.ts`, `exportJurnalMutasiPdf.ts` (+ uji `.test.ts` masing-masing)

**Interfaces:**
- Consumes: field baru Task 5.

- [ ] **Step 1: Perbarui uji ekspor** — fixture memakai `masuk_rp`, `total_masuk_rp`; tidak ada lagi baris "Riil (harga SJ)"; kolom "Master hari ini" ada sebagai pembanding; bahan dengan `harga_perkiraan_qty > 0` diberi catatan "harga perkiraan" di CSV/Excel/PDF; jalankan → FAIL.
- [ ] **Step 2: Ubah ekspor** → uji PASS.
- [ ] **Step 3: Ubah UI**
  - Kartu & tabel: Masuk = `masuk_rp`, Pakai = `pakai_rp`, dst.; baris kecil "Master hari ini: Rp …" menggantikan baris "Riil"; urutan & akumulasi tabel memakai `masuk_rp`.
  - Lencana kuning "Harga perkiraan" bila `harga_perkiraan_qty > 0` (tooltip: "Sebagian stok tidak punya harga surat jalan; dinilai harga kiriman terakhir ke outlet ini"). Kartu ringkasan menampilkan `perkiraan_bahan_count` bila > 0.
  - Timeline: `running_rp = runningQty × (item.harga_lapisan_kecil ?? item.unit_price_kecil)`.
- [ ] **Step 4: Verifikasi** — `yarn type-check` 0 error; `yarn vitest run src` PASS; harness `banding-qty` PASS; jalankan `yarn dev` (port 3001) dan buka `/stok/jurnal-mutasi` untuk satu sampel: kartu seimbang, lencana perkiraan tampil bila ada, tanpa galat konsol.
- [ ] **Step 4b: Rekam pasca-FIFO** — `JURNAL_PARITAS=rekam JURNAL_PARITAS_DIR=pasca-fifo …`. **Bukti terkunci:** minimal 1 hari kemudian (atau setelah ada PO dari vendor lain diterima, yang mengubah harga master), jalankan `JURNAL_PARITAS=banding-penuh JURNAL_PARITAS_DIR=pasca-fifo` → PASS. Bila master berubah di antaranya dan hasil tetap identik, Rupiah terbukti tidak lagi mengikuti master hari ini.
- [ ] **Step 5: Commit**
```bash
git add apps/stok/src
git commit -m "feat(stok): Jurnal Rekonsiliasi menilai Rupiah dengan harga surat jalan (FIFO)"
```

---

### Task 7: Timeline per baris memakai harga terkunci

**Files:**
- Modify: `apps/stok/src/app/actions/jurnalMutasi.ts` (`fetchItemTransactionLedger` :2357-2660; harga master :2405-2439; `harga_satuan` :2641)

**Interfaces:**
- Consumes: `susunLapisanMasuk`, `kunciHarga` (Task 5), `harga_bahan_efektif_banyak` (Task 3).

- [ ] **Step 1:** Ganti cadangan `unitPrice` master dengan harga efektif per tanggal baris (WIB) dari satu panggilan `harga_bahan_efektif_banyak` untuk semua tanggal unik baris; baris SJ tetap harga dokumen; FIFO baris keluar (`harga_fifo_besar`) memakai cadangan yang sama.
- [ ] **Step 2: Verifikasi** — harness sampel timeline: `qty`, `tipe`, urutan, `harga_sj_besar` identik dengan rekaman; `harga_satuan` baris SJ identik; type-check & uji PASS.
- [ ] **Step 3: Commit** `fix(stok): timeline Jurnal memakai harga efektif per tanggal, bukan master hari ini`.

---

### Task 8: Tahap 4 — Cache periode lampau

**Files:**
- Create: `apps/stok/src/lib/stok/jurnal/cacheSnapshot.ts`
- Create: `apps/stok/src/lib/stok/jurnal/cacheSnapshot.test.ts`
- Modify: `apps/stok/src/app/actions/jurnalMutasi.ts` (pembungkus `fetchReconciliationSnapshot`; action baru `segarkanJurnalRekonsiliasi`)
- Modify: `apps/stok/src/lib/server/dayGenerations.ts` (tidak diubah perilakunya; dipakai dengan kunci ber-awalan `jurnal:`)
- Modify: `apps/stok/src/components/jurnal-mutasi/JurnalMutasiDashboard.tsx` (tombol "Muat ulang")
- Modify: `apps/stok/src/app/actions/opname.ts` (setelah approve/finalize opname)

**Interfaces:**
- Produces:
  - `bolehDiCache(jendelaAkhirIso: string[], sekarang: Date): boolean` — true hanya bila SEMUA akhir jendela outlet ≤ akhir hari WIB (hari ini − 3).
  - `tanggalJendela(jendela: {start: string; end: string}[]): string[]` — semua tanggal WIB yang disentuh jendela.
  - `kunciCacheJurnal(outletId: string, params: object, generasi: string, sidikJari: string): string[]`
  - Server action `segarkanJurnalRekonsiliasi(outletId: string, params): Promise<void>` — `requireManagementAuth`, lalu `bumpDayGenerations(tanggal.map(t => 'jurnal:' + t))`.
- Aturan: cache `unstable_cache`, `revalidate: 3600`, tag `jurnal-rekonsiliasi`; kunci = `['jurnal-snapshot-v1', sidikJari, outletId, JSON.stringify(params), daysGeneration(tanggal 'jurnal:'…)]`; sidik jari = FNV-1a dari `fetchReconciliationSnapshot.toString()` + `nilaiPosisiFifo.toString()` + `susunLapisanMasuk.toString()` (pola `codeFingerprint` di `lib/laporanPenjualan/load.ts`). Otorisasi (`requireManagementAuth`) SELALU dijalankan sebelum membaca cache.
- Approve/finalize opname di `opname.ts` → bump generasi `jurnal:` untuk tanggal opname itu dan opname sebelumnya.

- [ ] **Step 1: Uji `cacheSnapshot.test.ts`**: `bolehDiCache` false untuk jendela yang berakhir kemarin, true untuk 4 hari lalu, false bila satu outlet berakhir hari ini; `tanggalJendela` untuk jendela 20 Nov 22:00 WIB – 22 Nov 01:00 WIB → `['2026-11-20','2026-11-21','2026-11-22']`; `kunciCacheJurnal` berubah bila generasi berubah.
- [ ] **Step 2: FAIL → implementasi → PASS.**
- [ ] **Step 3: Pasang pembungkus, tombol "Muat ulang", bump di `opname.ts`.**
- [ ] **Step 4: Verifikasi** — rekam ulang `JURNAL_PARITAS_DIR=pasca-fifo` sesudah Task 7 (timeline berubah di Task 7), lalu sesudah Task 8 `banding-penuh` terhadap folder itu → PASS (cache tidak mengubah isi); manual di `yarn dev`: buka sampel periode lampau dua kali (kedua instan), tekan "Muat ulang" (dihitung ulang), periode yang memuat hari ini tidak pernah di-cache.
- [ ] **Step 5: Commit** `perf(stok): cache Jurnal Rekonsiliasi untuk periode yang sudah lewat`.

---

### Di luar rencana ini

- **Tahap 2 (agregasi di DB)** — rencana terpisah, hanya bila mode Semua Outlet sebulan masih lambat setelah Task 2 & 8.
- `hppMenu.ts` (`harga_beli_master` di panel HPP) tidak disentuh.
- Rilis: merge ke `main` = deploy otomatis `stok` (path filter `apps/stok/**`); migration Task 3 diterapkan manual di Task 3.
