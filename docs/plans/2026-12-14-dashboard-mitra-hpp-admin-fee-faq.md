# Dashboard Mitra: HPP & Admin Fee Dipisah, UX Ramah Awam, FAQ & Panduan — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Centang `[x]` + bukti (hash commit / output tes) saat item selesai.

**Goal:** Kartu "HPP & Potongan" di dashboard mitra dipecah jadi kartu **HPP** dan kartu **Admin Fee & Potongan** (dirinci per Food App), tampilan dibuat mudah dipahami mitra yang awam teknologi tanpa membuang satu angka pun, dan ada halaman **Panduan & FAQ** yang menjelaskan setiap angka.

**Architecture:** Server action `getMitraComprehensivePnl` (`apps/admin-dashboard/src/app/actions/mitraPnl.ts`) sudah menghitung komisi platform (`platform_settlements.commission`) dan promo merchant per baris outlet × platform × tanggal, tapi langsung menjumlahkannya ke `faDeductions`/`tkDeductions`. Rincian itu kita tampung di akumulator murni baru (`lib/mitra/rincianPotongan.ts`) lalu dikirim sebagai field opsional `rincianPotongan` di `ComprehensiveMitraPnl`. Total TIDAK berubah: invarian `Σ rincian = summary.totalDeductions` dijaga lewat baris "Penyesuaian lainnya". UI (`MitraProfitLossSection.tsx`) memakai field itu; teks istilah & FAQ satu sumber di `lib/mitra/panduanMitra.ts`, dipakai tombol "?" di kartu dan halaman `/dashboard/mitra/panduan`.

**Tech Stack:** Next.js app router, TypeScript, TailwindCSS, lucide-react, Vitest + Testing Library (jsdom).

**Spec:** permintaan user 14 Des 2026 (tiga butir: pisah HPP/admin fee + rincian per Food App; UI/UX ramah gaptek tanpa mengorbankan detail angka; FAQ & dokumentasi detail). Tidak ada dokumen spec terpisah — keputusan yang perlu owner ada di bagian **Keputusan Owner** di bawah.

## Keputusan Owner (jawab sebelum Task 3 & 5)

1. **Isi kartu "Admin Fee".** Usulan: kartu bernama **"Admin Fee & Potongan"**, total = `summary.totalDeductions` (sama dengan angka potongan hari ini), rinciannya: per Food App → *Admin fee aplikasi* (komisi) + *Promo ditanggung outlet* (promo merchant); lalu *Diskon kasir (POS)*. Alternatif: kartu hanya komisi murni, promo merchant pindah ke kartu lain — menambah kartu ke-6, tidak disarankan.
2. **Markup HPP mitra ((HPP + OPEX) × 1,12) dijelaskan di FAQ atau tidak?** Default plan: **tidak** — FAQ cukup menyebut "HPP = biaya bahan baku per menu sesuai daftar HPP kemitraan". Ubah teks FAQ `hpp-apa` bila owner setuju dibuka.
3. **Istilah Inggris** ("Gross Profit", "Net Profit", "COGS") — default: label utama Bahasa Indonesia, istilah Inggris kecil di bawahnya (mitra yang pernah baca laporan Excel tetap kenal).

## Global Constraints

- Angka tidak boleh berubah: `summary.*`, `channels.*`, `netProfit`, `mitraShare` identik sebelum/sesudah. Hanya field baru `rincianPotongan` yang ditambah.
- Invarian: `rincian.platforms.Σtotal + rincian.foodAppsTanpaPlatform + rincian.kasir + rincian.selisih === summary.totalDeductions` (toleransi 0,5 rupiah karena angka closing pecahan).
- Bulan closing (Sep/Okt/Nov 2026, `mitraPnlClosingData*.ts`) **tidak boleh diubah**; data closing hanya punya potongan per kanal (POS/Food Apps/TikTok), jadi per-aplikasi tampil "tidak terinci".
- Dashboard mitra **tidak boleh** menampilkan "rugi ditangguhkan" maupun label closing internal — termasuk di FAQ.
- Komponen `MitraProfitLossSection` juga dipakai `owner/kelola-mitra/KelolaMitraView.tsx`: perubahan harus tetap jalan di sana (props lama tidak dihapus).
- Bahasa UI: Indonesia baku sehari-hari; ukuran teks minimal `text-xs` (12px) — tidak ada `text-[10px]`/`text-[11px]` di area yang disentuh; target sentuh tombol ≥ 44px.
- Urutan platform tetap: GoFood, GrabFood, ShopeeFood, TikTok GO (label dari `formatPlatformLabel` yang sudah ada).
- Commit conventional `feat(admin-dashboard): …` / `test(admin-dashboard): …`; cek `git branch --show-current` sebelum commit (otomasi bisa pindah branch). Kerjakan di branch `feat/mitra-hpp-admin-fee-faq`.
- Jalankan tes dari `apps/admin-dashboard`: `./node_modules/.bin/vitest run <file>` (jangan `npx`).

## Review Focus

1. **Rentang campur closing + live** (mis. 15 Nov – 14 Des): `gabungkanPnlMitra` harus menjumlahkan rincian; bagian November masuk "tidak terinci per aplikasi", Desember terinci — total tetap = `totalDeductions`. → tes di Task 2.
2. **Settlement belum masuk untuk sebagian hari**: komisi hari itu 0 → baris platform diberi tanda "Admin fee menyusul" bila `dataStatus.missingSettlements` memuat platform itu. → tes di Task 3.
3. **Platform tanpa transaksi** (outlet tidak buka ShopeeFood): baris disembunyikan, bukan "Rp 0" berderet; bila semua kosong tampil teks "Belum ada potongan aplikasi pada periode ini". → tes di Task 3.
4. **Konsolidasi "Semua outlet"** dan sisi owner (`KelolaMitraView`): rincian tetap muncul dan berjumlah benar. → tes gabung di Task 2 + render di Task 3 dengan `outletName: 'Semua Outlet'`.
5. **Layar HP 360px**: 5 kartu bertumpuk satu kolom, tabel rincian tidak melebar (pakai daftar baris, bukan `<table>` lebar). → cek manual di Task 3 langkah smoke test.

---

### Task 1: Akumulator rincian potongan (murni)

**Files:**
- Create: `apps/admin-dashboard/src/lib/mitra/rincianPotongan.ts`
- Test: `apps/admin-dashboard/src/lib/mitra/rincianPotongan.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type PlatformPotongan = 'gofood' | 'grabfood' | 'shopeefood' | 'tiktokgo'
  export const URUTAN_PLATFORM: PlatformPotongan[] // ['gofood','grabfood','shopeefood','tiktokgo']
  export interface RincianPotonganPlatform {
    platform: PlatformPotongan
    omzet: number; orderCount: number
    komisi: number          // admin fee aplikasi (platform_settlements.commission)
    promoMerchant: number   // promo ditanggung outlet
    tanpaRincian: number    // potongan platform ini yang tak bisa dipecah komisi/promo (jalur fallback)
    total: number           // komisi + promoMerchant + tanpaRincian
  }
  export interface RincianPotongan {
    platforms: RincianPotonganPlatform[]   // hanya platform dengan omzet>0 atau total>0, urut URUTAN_PLATFORM
    foodAppsTanpaPlatform: number          // closing / RPC fallback: potongan Food Apps tanpa info aplikasi
    kasir: number                          // diskon/promo POS & sumber non-aplikasi
    selisih: number                        // totalDeductions − semua di atas (normalnya 0)
    total: number                          // === totalDeductions
  }
  export interface AkumulatorPotongan { /* internal, Map per platform + angka */ }
  export function buatAkumulatorPotongan(): AkumulatorPotongan
  export function catatPotonganPlatform(acc, platform: PlatformPotongan, v: { omzet?: number; orderCount?: number; komisi?: number; promoMerchant?: number; tanpaRincian?: number }): void
  export function catatPotonganKasir(acc, jumlah: number): void
  export function catatFoodAppsTanpaPlatform(acc, jumlah: number): void
  export function selesaikanRincianPotongan(acc, totalDeductions: number): RincianPotongan
  export function gabungRincianPotongan(xs: (RincianPotongan | undefined)[], totalDeductions: number): RincianPotongan
  ```

- [x] **Step 1: Tulis tes gagal** — `describe('rincianPotongan')`:
  - `menjumlah komisi & promo per platform`: catat gofood `{omzet:1_000_000, orderCount:20, komisi:200_000, promoMerchant:50_000}` dua kali → `platforms[0]` = `{platform:'gofood', omzet:2_000_000, orderCount:40, komisi:400_000, promoMerchant:100_000, tanpaRincian:0, total:500_000}`.
  - `urutan tetap & platform kosong disembunyikan`: catat tiktokgo lalu gofood, shopeefood semua 0 → `platforms.map(p=>p.platform)` = `['gofood','tiktokgo']`.
  - `selisih menutup total`: gofood total 500_000, kasir 30_000, `selesaikan(acc, 600_000)` → `selisih === 70_000`, `total === 600_000`.
  - `invarian`: untuk input di atas `Σplatforms.total + foodAppsTanpaPlatform + kasir + selisih === total`.
  - `gabung dua potongan periode`: gabung hasil {gofood 500k, kasir 30k, total 530k} dan {foodAppsTanpaPlatform 900k, total 900k} dengan total 1_430_000 → gofood.total 500_000, foodAppsTanpaPlatform 900_000, selisih 0.
  - `gabung dengan undefined` (potongan lama tanpa field): `gabungRincianPotongan([undefined, r], 2_000)` dengan r.total 1_000 → `selisih === 1_000`.
- [x] **Step 2: Jalankan, pastikan gagal** — `./node_modules/.bin/vitest run src/lib/mitra/rincianPotongan.test.ts` → FAIL "Cannot find module".
- [x] **Step 3: Implementasi** sesuai Interfaces; `selisih = totalDeductions − (Σtotal + foodAppsTanpaPlatform + kasir)`, tanpa pembulatan.
- [x] **Step 4: Jalankan tes** → PASS.
- [x] **Step 5: Commit** — `feat(admin-dashboard): akumulator rincian potongan per aplikasi mitra`.

---

### Task 2: Isi `rincianPotongan` di server action & penggabung periode

**Files:**
- Modify: `apps/admin-dashboard/src/app/actions/mitraPnl.ts` (interface `ComprehensiveMitraPnl` ±baris 49; loop sales_daily ±baris 573–615; fallback RPC ±640–680; fallback orders ±872–905; blok `closingAktif` ±1167–1205; objek hasil ±1425; objek kosong ±188)
- Modify: `apps/admin-dashboard/src/lib/mitraPnlGabung.ts`
- Test: `apps/admin-dashboard/src/lib/mitraPnlGabung.test.ts`

**Interfaces:**
- Consumes: semua fungsi Task 1.
- Produces: `ComprehensiveMitraPnl.rincianPotongan?: RincianPotongan` (re-export tipe dari `@/lib/mitra/rincianPotongan`, BUKAN dari berkas `'use server'` — lihat gotcha CLAUDE.md).

- [x] **Step 1: Tes gagal di `mitraPnlGabung.test.ts`** — `it('menjumlahkan rincian potongan dan bagian closing jadi tidak terinci')`: potongan `sep` diberi `rincianPotongan` `{platforms:[], foodAppsTanpaPlatform:100, kasir:0, selisih:0, total:100}`, `okt` diberi gofood total 40 (`komisi 30, promoMerchant 10`); hasil gabung → `rincianPotongan.foodAppsTanpaPlatform === 100`, `platforms[0].total === 40`, `total === 140 === summary.totalDeductions`.
- [x] **Step 2: Jalankan** `./node_modules/.bin/vitest run src/lib/mitraPnlGabung.test.ts` → FAIL.
- [x] **Step 3: `gabungkanPnlMitra`** menambah `rincianPotongan: gabungRincianPotongan(bagian.map(b => b.rincianPotongan), totalDeductions)`.
- [x] **Step 4: Isi di `hitungPnlMitra`** — satu `acc = buatAkumulatorPotongan()`:
  - loop sales_daily: platform marketplace → `catatPotonganPlatform(acc, plat, { omzet: gross, orderCount: count, komisi: platformFee, promoMerchant: reconciled.total_deductions })`; selain itu → `catatPotonganKasir(acc, rowDeductions)`.
  - fallback RPC (`!hasSalesDaily`): foodApps → `catatFoodAppsTanpaPlatform(ded)`; tiktok → `catatPotonganPlatform(acc,'tiktokgo',{tanpaRincian:ded, omzet:gross, orderCount:count})`; lainnya → kasir.
  - fallback orders: platform terdeteksi (pakai cabang grab/gofood/shopee yang sudah ada) → `tanpaRincian: deductions`; Food Apps tak terdeteksi → `catatFoodAppsTanpaPlatform`; TikTok → `tiktokgo`; POS → kasir.
  - blok `closingAktif`: di titik yang sama dengan reset `faDeductions = 0`, buat ulang `acc`, lalu per outlet closing: `kasir += closing.pos.deductions`, `catatFoodAppsTanpaPlatform(closing.foodApps.deductions)`, `catatPotonganPlatform('tiktokgo', { tanpaRincian: closing.tiktok.deductions, omzet: closing.tiktok.revenue })`.
  - objek hasil: `rincianPotongan: selesaikanRincianPotongan(acc, totalDeductions)`.
- [x] **Step 5: Tes regresi angka** — `./node_modules/.bin/vitest run src/lib/mitraPnl.test.ts src/lib/mitraClosing.test.ts src/lib/mitraPnlGabung.test.ts src/app/dashboard/mitra/pratinjau.test.tsx` → PASS semua (angka lama tidak berubah).
- [x] **Step 6: Verifikasi data nyata** — panggil MCP `mitra_laba_rugi` untuk satu outlet, Des 2026 MTD, catat `totalDeductions`; di dev (`yarn dev`, login pratinjau mitra) pastikan `rincianPotongan.selisih` < Rp 1 dan `total` sama. Tulis angka di checklist sebagai bukti.
- [x] **Step 7:** `yarn type-check` (di `apps/admin-dashboard`) → 0 error. **Commit** — `feat(admin-dashboard): rincian admin fee per aplikasi di laba rugi mitra`.

---

### Task 3: Pecah kartu HPP & Admin Fee + rincian per Food App

**Files:**
- Modify: `apps/admin-dashboard/src/app/dashboard/mitra/MitraProfitLossSection.tsx` (kartu ±398–416, skeleton ±88–98, grid ±377, modal ±672–950)
- Create: `apps/admin-dashboard/src/app/dashboard/mitra/RincianAdminFee.tsx` (daftar baris rincian; dipakai di modal 'potongan' dan modal 'foodapps')
- Test: `apps/admin-dashboard/src/app/dashboard/mitra/MitraProfitLossSection.test.tsx`

**Interfaces:**
- Consumes: `ComprehensiveMitraPnl.rincianPotongan` (Task 2), `formatPlatformLabel` (sudah ada — pindahkan ke `RincianAdminFee.tsx` dan ekspor).
- Produces: `export function RincianAdminFee(props: { rincian: RincianPotongan; missingPlatforms: Set<string>; hanyaFoodApps?: boolean }): JSX.Element`; `activeDrilldown` mendapat nilai baru `'potongan'`.

Tata letak kartu (urutan alur uang): **1. Uang Masuk (Omzet)** · **2. Biaya Bahan (HPP)** = `summary.totalCogs` · **3. Admin Fee & Potongan** = `summary.totalDeductions`, subjudul "GoFood, Grab, Shopee, TikTok & diskon kasir", bisa diklik · **4. Biaya Operasional & Waste** · **5. Bagian Anda (Bagi Hasil)**. Grid: `grid-cols-1 sm:grid-cols-2 xl:grid-cols-5`, kartu 5 `sm:col-span-2 xl:col-span-1`.

Modal 'potongan': per platform satu blok — judul platform + omzet & jumlah order; baris "Admin fee aplikasi" (komisi), "Promo ditanggung outlet", "Belum terinci" (hanya bila >0); total platform tebal. Lalu "Food Apps (belum terinci per aplikasi)" bila `foodAppsTanpaPlatform > 0` dengan catatan "Bulan tutup buku hanya mencatat total per kanal". Lalu "Diskon kasir (POS)". Lalu "Penyesuaian lainnya" hanya bila `|selisih| ≥ 1`. Baris akhir **Total = totalDeductions**. Bila `rincianPotongan` undefined → tampilkan total saja + teks "Rincian per aplikasi belum tersedia".

Modal 'foodapps' (sudah ada): baris "Potongan Merchant" diganti `RincianAdminFee` dengan `hanyaFoodApps` (tanpa tiktok & kasir). Modal 'netprofit': baris 2/3 ditukar urutannya jadi HPP lalu Admin Fee, label mengikuti kartu.

- [x] **Step 1: Tes gagal** (`// @vitest-environment jsdom`, fixture memakai pola `basePnl` di `pratinjau.test.tsx`):
  - `kartu HPP dan Admin Fee terpisah`: totalCogs 61_691_873, totalDeductions 31_661_313 → teks "Biaya Bahan (HPP)" dan `-Rp 61.691.873`; "Admin Fee & Potongan" dan `-Rp 31.661.313`; teks "HPP & Potongan" tidak ada.
  - `rincian per aplikasi`: rincian gofood `{komisi: 1_200_000, promoMerchant: 300_000}`, grabfood `{komisi: 800_000}`, kasir 50_000, total 2_350_000 → klik kartu Admin Fee → `getByText('GoFood')`, `getByText('Rp 1.200.000')`, `getByText('GrabFood')`, `getByText('Diskon kasir (POS)')`, dan baris Total `Rp 2.350.000`; `queryByText('ShopeeFood')` null (Review Focus 3).
  - `admin fee menyusul`: `missingSettlements: [{date:'2026-12-13', platform:'gofood'}]` → di blok GoFood ada "Admin fee menyusul" (Review Focus 2).
  - `bulan closing tidak terinci`: rincian `{platforms:[], foodAppsTanpaPlatform: 30_766_026, ...}` → teks "belum terinci per aplikasi".
  - `tanpa rincianPotongan`: field dihapus → kartu tetap tampil total, modal menampilkan "Rincian per aplikasi belum tersedia".
  - `konsolidasi`: `outletName: 'Semua Outlet'` → rincian tetap tampil (Review Focus 4).
- [x] **Step 2: Jalankan** `./node_modules/.bin/vitest run src/app/dashboard/mitra/MitraProfitLossSection.test.tsx` → FAIL.
- [x] **Step 3: Implementasi** kartu, skeleton (5 kartu), `RincianAdminFee`, dan perubahan tiga modal.
- [x] **Step 4: Jalankan** tes baru + `pratinjau.test.tsx` → PASS.
- [~] **Step 5: Smoke test manual** _(BELUM — butuh login browser; diserahkan ke user)_ — `yarn dev`, buka `/dashboard/mitra` lewat pratinjau mitra: lebar 360px, 768px, 1440px (Review Focus 5); buka juga `/dashboard/owner/kelola-mitra`. Screenshot di catatan sesi.
- [x] **Step 6: Commit** — `feat(admin-dashboard): kartu HPP dan admin fee per aplikasi di dashboard mitra`.

---

### Task 4: Bahasa awam, tombol "?" per istilah, dan kalimat alur uang

**Files:**
- Create: `apps/admin-dashboard/src/lib/mitra/panduanMitra.ts` (satu sumber istilah + FAQ, dipakai Task 5)
- Create: `apps/admin-dashboard/src/lib/mitra/alurUang.ts`
- Create: `apps/admin-dashboard/src/app/dashboard/mitra/InfoIstilah.tsx`
- Modify: `apps/admin-dashboard/src/app/dashboard/mitra/MitraProfitLossSection.tsx`
- Test: `apps/admin-dashboard/src/lib/mitra/alurUang.test.ts`, `apps/admin-dashboard/src/lib/mitra/panduanMitra.test.ts`, tambah kasus di `MitraProfitLossSection.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  // panduanMitra.ts
  export type IdIstilah = 'omzet' | 'hpp' | 'admin-fee' | 'promo-merchant' | 'diskon-kasir' | 'opex' | 'waste' | 'laba-kotor' | 'laba-bersih' | 'fee-manajemen' | 'bagi-hasil' | 'bep' | 'estimasi' | 'settlement'
  export interface Istilah { id: IdIstilah; nama: string; namaLain?: string; artiSingkat: string; penjelasan: string; contoh?: string }
  export interface ItemFaq { id: string; kelompok: 'Membaca Laporan' | 'Potongan Aplikasi' | 'Bagi Hasil & BEP' | 'Waktu & Status Data'; tanya: string; jawab: string; istilahTerkait?: IdIstilah[] }
  export const ISTILAH: Record<IdIstilah, Istilah>
  export const FAQ: ItemFaq[]
  // alurUang.ts
  export function kalimatAlurUang(s: ComprehensiveMitraPnl['summary'], pctBagiHasil: number, konsolidasi: boolean): string[]
  // InfoIstilah.tsx
  export function InfoIstilah(props: { id: IdIstilah }): JSX.Element  // tombol "?" 44px → popover artiSingkat + tautan "/dashboard/mitra/panduan#<id>"
  ```

- [x] **Step 1: Tes gagal**
  - `alurUang.test.ts` `kalimat untung`: grossRevenue 100_000_000, totalCogs 45_000_000, totalDeductions 20_000_000, totalOpex 25_000_000, totalWaste 1_000_000, managementFeeAmount 0, netProfit 9_000_000, mitraShare 9_000_000, pct 100 → array berisi tepat 5 kalimat: `"Uang masuk dari penjualan: Rp 100.000.000"`, `"Dipakai untuk bahan baku (HPP): Rp 45.000.000"`, `"Dipotong aplikasi & diskon: Rp 20.000.000"`, `"Biaya operasional & bahan terbuang: Rp 26.000.000"`, `"Sisa laba bersih Rp 9.000.000 — bagian Anda 100% = Rp 9.000.000"`. Kasus `fee manajemen >0` menambah kalimat "Fee manajemen pusat: Rp …" sebelum kalimat laba. Kasus `rugi`: netProfit −2_000_000 → kalimat terakhir `"Periode ini belum untung (minus Rp 2.000.000), jadi belum ada bagi hasil"`.
  - `panduanMitra.test.ts`: setiap `FAQ[].istilahTerkait` ada di `ISTILAH`; id FAQ unik; tidak ada teks yang memuat "ditangguhkan" atau "1,12"/"markup" (Global Constraints, Keputusan Owner 2); setiap kelompok punya ≥2 pertanyaan.
  - `MitraProfitLossSection.test.tsx` `istilah ramah`: tidak ada `getByText('Gross Profit')` sebagai label utama (yang ada "Laba Kotor"); tombol `getByRole('button', {name: /Apa itu Admin Fee/})` ada; daftar alur uang tampil.
- [x] **Step 2: Jalankan** ketiga tes → FAIL.
- [x] **Step 3: Isi konten** `ISTILAH` (14 istilah di tipe) dan `FAQ` minimal ini, jawaban 2–4 kalimat, bahasa awam:
  - Membaca Laporan: "Bagaimana cara membaca laporan ini dari atas ke bawah?", "Kenapa omzet besar tapi bagian saya kecil?", "Apa beda laba kotor dan laba bersih?", "Apa saja yang termasuk biaya operasional?"
  - Potongan Aplikasi: "Apa itu admin fee aplikasi?", "Kenapa potongan GoFood/Grab/Shopee berbeda-beda?", "Apa itu promo ditanggung outlet?", "Kenapa ada tulisan 'Admin fee menyusul'?", "Kenapa bulan lalu rinciannya tidak per aplikasi?"
  - Bagi Hasil & BEP: "Berapa persen bagian saya?" (100% sebelum BEP, 50:50 setelah BEP), "Apa itu BEP?", "Apa itu fee manajemen dan kapan tidak dipotong?", "Kenapa bulan ini tidak ada bagi hasil?"
  - Waktu & Status Data: "Apa beda Estimasi Berjalan dan Laporan Final?", "Kapan angka bulan ini jadi final?", "Kapan bagi hasil ditransfer & di mana buktinya?" (tautkan `/dashboard/mitra/transfer`), "Angka saya terasa salah, harus bagaimana?" (tautkan `/dashboard/mitra/saran`).
- [x] **Step 4: Ubah tampilan**: label kartu & kanal pakai `ISTILAH[...].nama` dengan `namaLain` kecil (mis. "Laba Kotor" / *Gross Profit*); `InfoIstilah` di judul kelima kartu & kartu kanal; blok "Ringkasnya" (ikon + `kalimatAlurUang`, `<ol>` bernomor) tepat di bawah kartu; ganti `text-[10px]`/`text-[11px]` di area yang disentuh jadi `text-xs`; badge "Klik untuk Detail" → "Ketuk kartu untuk lihat rincian".
- [x] **Step 5: Jalankan** semua tes mitra (`./node_modules/.bin/vitest run src/lib/mitra src/app/dashboard/mitra src/lib/mitraPnlGabung.test.ts`) → PASS.
- [x] **Step 6: Commit** — `feat(admin-dashboard): istilah ramah awam dan ringkasan alur uang di dashboard mitra`.

---

### Task 5: Halaman Panduan & FAQ + dokumentasi rumus

**Files:**
- Create: `apps/admin-dashboard/src/app/dashboard/mitra/panduan/page.tsx` (client; daftar istilah ber-anchor `id={istilah.id}` + FAQ akordion per kelompok + kotak cari)
- Modify: `apps/admin-dashboard/src/components/layout/navConfig.ts:66` (tambah `{ href: '/dashboard/mitra/panduan', label: 'Panduan & FAQ', shortLabel: 'Panduan', icon: HelpCircle, roles: ['MITRA'] }`)
- Modify: `apps/admin-dashboard/src/components/layout/navConfig.test.ts:171-176` (tambah rute ke daftar MITRA, urut abjad)
- Create: `docs/MITRA-DASHBOARD-RUMUS.md` (dokumentasi teknis: tiap kartu → field → sumber data → rumus; invarian rincian; perilaku bulan closing; daftar tempat yang harus diubah bila rumus berubah)
- Create: `docs/sesi/2026-12-14-dashboard-mitra-hpp-admin-fee-faq.md` + satu baris di `docs/sesi/README.md` dan indeks `CLAUDE.md`
- Test: `apps/admin-dashboard/src/app/dashboard/mitra/panduan/panduan.test.tsx`

**Interfaces:**
- Consumes: `ISTILAH`, `FAQ` (Task 4).

- [x] **Step 1: Tes gagal** — `merender semua pertanyaan FAQ` (`FAQ.length` tombol akordion); `cari menyaring`: ketik "admin fee" → hanya pertanyaan yang `tanya`/`jawab`-nya memuat frasa itu yang tersisa, dan bila tak ada hasil tampil "Tidak ketemu. Kirim pertanyaan lewat Saran & Kritik"; `anchor istilah`: elemen `#admin-fee` ada; `nav`: `navConfig.test.ts` lolos dengan rute baru.
- [x] **Step 2: Jalankan** `./node_modules/.bin/vitest run src/app/dashboard/mitra/panduan src/components/layout/navConfig.test.ts` → FAIL.
- [x] **Step 3: Implementasi** halaman (layout mitra sudah membungkus subrute; cek mode pratinjau `MitraPratinjauBar` tetap tampil) dan entri nav. Saat halaman dibuka dengan hash, akordion/istilah tujuan di-scroll & disorot.
- [x] **Step 4: Tulis `docs/MITRA-DASHBOARD-RUMUS.md`** — tabel: Kartu | Field | Sumber | Rumus; bagian "Rincian Admin Fee" (komisi = `platform_settlements.commission`, promo merchant = hasil `reconcileRowPromoWithSettlement`, kasir = potongan sales_daily non-aplikasi, foodAppsTanpaPlatform/selisih kapan muncul); bagian "Mengubah teks FAQ" (satu sumber `lib/mitra/panduanMitra.ts`).
- [x] **Step 5: Jalankan** seluruh tes admin-dashboard `./node_modules/.bin/vitest run` dan `yarn type-check` → PASS / 0 error.
- [x] **Step 6: Commit** — `feat(admin-dashboard): halaman panduan & FAQ dashboard mitra` (dokumen di commit yang sama), lalu buka PR ke `main`.

---
**Status eksekusi (14 Des 2026):** semua tugas selesai di branch `feat/mitra-hpp-admin-fee-faq` — commit 4bb47d7, e087871, a77fc43, 8950766, 8f39e65, 7a1974b (fix review). Tes mitra 141/141, `tsc` 0 error. Cek data nyata Cibinong: Σ rincian = totalDeductions (selisih Rp 0).
