# Plan Penutupan SS Online (Efektif 1 Desember 2026)

**Tanggal Plan:** 1 Desember 2026  
**Status:** Implementasi teknis Fase 1, 2, dan 3 selesai (4 Des 2026); tinggal finalisasi operasional Papan Penutupan `GUDANG SS ONLINE`  
**Terkait:** `docs/SOP-PENUTUPAN-OUTLET.md`, `docs/superpowers/specs/2026-11-13-wizard-penutupan-outlet-design.md`, `apps/admin-dashboard/src/lib/outletTutup.ts`

---

## 1. Ringkasan Keputusan

| Keputusan | Ketetapan |
|---|---|
| **Sifat & Cakupan Penutupan** | **Tutup permanen seluruh unit SS Online**: `GUDANG SS ONLINE` (`type='gudang'`), `TikTok Shop` (`type='marketplace'`), dan `Shopee` (`type='marketplace'`). |
| **Tanggal Efektif / Cutoff** | **Hari terakhir jualan: 30 November 2026** (`nonaktif_at = 2026-11-30 23:59:59+07`). Efektif nonaktif mulai **1 Desember 2026**. |
| **Ruang Lingkup Plan** | **Lengkap**: perubahan teknis sistem (DB, backend, UI lintas 6 app + bot) + SOP & checklist operasional lintas divisi (Gudang/Kitchen, HR, Finance, Marcom, Admin). |
| **Import & Settlement Susulan** | Import penjualan e-commerce & settlement tetap diizinkan sementara **hanya untuk transaksi bertanggal `<= 30 Nov 2026`** (order `>= 1 Des 2026` ditolak otomatis). Menu import ditutup/diarsipkan setelah closing November 2026 selesai. |
| **Tampilan UI & Filter Laporan** | Mengikuti aturan periode `outletTutup.ts`: opsi `SS ONLINE` di filter laporan & EOM Closing tampil otomatis hanya untuk periode `<= Nov 2026` (hilang mulai Des 2026+); menu HPP `SS Online` dan Marcom Content Planner (`scope=ss_online`) dipindah jadi arsip / disembunyikan dari operasional harian, histori tetap bisa dibuka. |
| **Mekanisme Penutupan DB** | Perluas **Wizard Penutupan Outlet** agar mendukung `type = 'gudang'` (untuk `GUDANG SS ONLINE` — punya Papan Checklist & tombol *Nolkan sisa stok*), plus migrasi SQL terkoordinasi untuk menonaktifkan `TikTok Shop` & `Shopee` dengan `nonaktif_at = 2026-11-30 23:59:59+07`. |
| **Stok & Crew `GUDANG SS ONLINE`** | Alur SOP lengkap di awal Des 2026: opname penutupan → mutasi stok layak ke Gudang Pusat / outlet lain → catat waste → nolkan selisih via Papan Penutupan; HR pindahkan/nonaktifkan crew & bereskan kasbon sebelum/saat nonaktif. |
| **Biaya Penutupan (Finance)** | Seluruh tagihan/biaya akhir November & bongkar gudang dibukukan ke periode **November 2026** sebelum closing Nov dikunci, sehingga Laba Rugi SS Online di Desember 2026 = **Rp 0**. Biaya tak terduga setelah closing Nov dikunci dibebankan ke **Kantor Pusat (HQ)**. |
| **Strategi Rollout** | **3 Fase bertahap**: Fase 1 (Hari H: DB + Wizard + Guard Import + SOP Gudang/HR), Fase 2 (Minggu 1 Des: sinkronisasi UI/filter 6 app + EOM + Marcom/HPP + Bot), Fase 3 (Pasca-closing Nov: arsipkan Import E-commerce & tandai penutupan selesai). |

### Prinsip Anti-Regresi (Wajib Dijaga)
1. **Jangan pernah `DELETE`** baris outlet (`GUDANG SS ONLINE`, `TikTok Shop`, `Shopee`), `ecommerce_sales`, `orders`, `platform_settlements`, `ledger_stok`, atau `menu_hpp_riwayat`.
2. **Jangan hapus** kunci `menu_items.channel_hpp.ss_online` / `tiktok_shop` / `shopee_shop` di database — kunci ini dipakai untuk menghitung ulang HPP historis periode `<= Nov 2026`.
3. **Jangan sentuh `GUDANG PUSAT (HQ)`** (`id = d23e11b3-23f1-4f9a-b428-cc73e1aa9b90`, `type = 'office'`). Perluasan Wizard Penutupan hanya berlaku untuk `type = 'gudang'`, bukan `type = 'office'`.
4. **Angka laporan & closing bulan lalu (Sep, Okt, Nov 2026) tidak boleh berubah** 1 rupiah pun setelah perubahan kode ini.

---

## 2. Peta Entitas & Jejak SS Online di Ekosistem

### A. Entitas Database (`public.outlets` & Tabel Terkait)
| Entitas | ID / Tabel | Tipe | Perlakuan Penutupan |
|---|---|---|---|
| **GUDANG SS ONLINE** | `d23e11b3-23f1-4f9a-b428-cc73e1aa9b91` (`slug: gudang-ss-online`) | `gudang` | Ditutup lewat Wizard Penutupan Outlet (`status='inactive'`, `is_active=false`, `is_bom_enabled=false`, `nonaktif_at='2026-11-30 23:59:59+07'`). |
| **TikTok Shop** | `99030e0b-ab71-479a-bfea-e04fc58b0fa0` (`slug: tiktok-shop`) | `marketplace` | Dinonaktifkan lewat migrasi SQL (`status='inactive'`, `is_active=false`, `nonaktif_at='2026-11-30 23:59:59+07'`). |
| **Shopee** | `071a2dd4-bf9a-49df-8d87-8915e57c02bb` (`slug: shopee`) | `marketplace` | Dinonaktifkan lewat migrasi SQL (`status='inactive'`, `is_active=false`, `nonaktif_at='2026-11-30 23:59:59+07'`). |
| **Penjualan E-commerce** | `public.ecommerce_sales`, `public.ecommerce_sale_items` | Tabel transaksi | Guard cutoff: tolak `order_date >= 2026-12-01` (WIB); izinkan backfill `<= 2026-11-30` tanpa potong stok. |
| **Order Marketplace** | `public.orders` (`sales_source IN ('tiktok_shop','shopee_shop')`) | Tabel transaksi | Trigger `trg_process_bom_stok()` berhenti memotong karena `is_bom_enabled = false`; terpantau di `pesanan_nyasar`. |
| **Settlement Platform** | `public.platform_settlements` | Tabel rekonsiliasi | Tetap baca-tulis untuk `tanggal <= 2026-11-30` selama closing Nov 2026; tolak tanggal `>= 2026-12-01` untuk outlet SS Online. |
| **Stok & Persediaan** | `public.stok_balance`, `public.ledger_stok`, `public.nilai_persediaan_spv` | Inventori | Opname → Mutasi Stok → Waste → `nolkan_sisa_stok_outlet()` sampai saldo = 0 dan nilai persediaan = Rp 0. |

### B. Jejak Aplikasi di Monorepo
| App | Area Terdampak |
|---|---|
| `supabase/` | Migration perluasan Wizard Penutupan, penonaktifan `tiktok-shop`/`shopee`, guard cutoff `ecommerce_sales`, dan uji verifikasi SQL. |
| `apps/admin-dashboard` | Wizard Penutupan Outlet, `/dashboard/ecommerce/import-sales` + `/api/ecommerce/import`, `OutletCombobox`, `BranchFilter`, `OwnerDashboardView`, `ProfitView`, `ReportsView`, `DownloadProfitDataModal`, `HPPView`, `HppDashboardView`, `closing-hub/divisionReportsData.ts`, `navConfig.ts`, `sukaBot`. |
| `apps/finance` | `OutletCombobox`, `BranchFilter`, `ProfitView`, `ReportsView`, `DownloadProfitDataModal`, `eom-closing` (`page.tsx`, `exportEomPdf.ts`, `exportKasirExcel.ts`). |
| `apps/HR` | `OutletCombobox`, `BranchFilter`, `ReportsView`, pemindahan/nonaktif `outlet_staff` `GUDANG SS ONLINE`, kasbon & payroll Nov 2026. |
| `apps/manager` | `OutletCombobox`, `ProfitView`, `ReportsClient`, `DownloadProfitDataModal`, `HPPView`, `HppDashboardView`, `app/page.tsx`. |
| `apps/marcom` | `Sidebar.tsx` (`scope=ss_online`), `ContentPlannerView`, `ContentMetricsView`, `CalendarView`, `EndorsementList`, `MarcomEomClosingClient.tsx`, `OutletCombobox`, `BranchFilter`, `ProfitView`, `ReportsView`. |
| `apps/stok` | Verifikasi `isOutletPapan` (otomatis menyembunyikan `GUDANG SS ONLINE` saat `inactive`), `OpnameForm.tsx`, `NilaiPersediaanBoard.tsx`, `outletLaporan.ts`. |
| `apps/bot` | `telemetriNyata.ts` (pastikan query periode `>= Des 2026` bersih tanpa warning palsu). |

---

## 3. Fase 1 — Hari H (1 Desember 2026): DB, Wizard Penutupan, Guard Import & SOP Operasional Awal

### Task 1.1 — Migrasi Database Penutupan SS Online
**File baru:** `supabase/migrations/20261201111500_penutupan_ss_online.sql`

1. **Perluas penjaga & pengambil outlet pada Wizard Penutupan agar mendukung `type = 'gudang'`:**
   - Update `public.outlets_jaga_penutupan()` (`20261113200000`): ubah `IF OLD.type IN ('internal','mitra')` → `IF OLD.type IN ('internal','mitra','gudang')`.
   - Update `public._penutupan_ambil_outlet(p_outlet_id)` (`20261113202000`): ubah `IF o.type NOT IN ('internal','mitra')` → `IF o.type NOT IN ('internal','mitra','gudang')` dengan pesan `'Penutupan hanya untuk outlet Internal, Mitra, atau Gudang'`.
   - Pastikan `GUDANG PUSAT` (`type = 'office'`) tetap **tidak** tercakup agar tidak bisa ditutup tidak sengaja.
2. **Perbarui `public.tutup_outlet()`:**
   - Tambahkan `is_bom_enabled = false` pada `UPDATE public.outlets` saat penutupan, sehingga trigger `trg_process_bom_stok()` tidak akan pernah memotong stok lagi untuk outlet/gudang yang sudah tutup.
3. **Perbarui `public.status_penutupan_outlet(p_outlet_id)` & `public.centang_langkah_penutupan()`:**
   - Untuk `o.type = 'gudang'`:
     - Langkah `pesanan_nyasar` memeriksa: (a) `public.orders` dengan `(outlet_id = p_outlet_id OR sales_source IN ('tiktok_shop','shopee_shop')) AND created_at > v_tutup`, DAN (b) `public.ecommerce_sales` dengan `order_date > v_tutup`.
     - Langkah manual yang tampil khusus `o.type = 'gudang'` (menggantikan `kanal_online` & `merchant_ojol` yang hanya untuk `internal`/`mitra`):
       - `merchant_marketplace` (wajib, PJ: Marcom): *"Toko TikTok Shop & Shopee Seller ditutup / mode libur permanen"*
       - `import_ecommerce_tutup` (wajib, PJ: Finance / Admin): *"Import penjualan susulan, settlement & closing Nov 2026 selesai, menu import diarsipkan"*
       - `aset` (opsional, PJ: AM / Gudang): *"Aset gudang (printer resi, meja packing, freezer, perangkat) dipindah"*
       - `biaya_rutin` (opsional, PJ: Finance): *"Biaya rutin gudang & langganan marketplace dihentikan"*
   - Perluas whitelist kunci manual di `public.centang_langkah_penutupan()` untuk menerima `'merchant_marketplace'` dan `'import_ecommerce_tutup'`.
4. **Nonaktifkan 2 outlet virtual marketplace (`TikTok Shop` & `Shopee`):**
   - `UPDATE public.outlets` untuk `slug IN ('tiktok-shop', 'shopee')` (id `99030e0b-ab71-479a-bfea-e04fc58b0fa0` & `071a2dd4-bf9a-49df-8d87-8915e57c02bb`):
     - `status = 'inactive'`, `is_active = false`, `is_bom_enabled = false`, `app_enabled = false`
     - `nonaktif_at = ('2026-11-30'::date + time '23:59:59') AT TIME ZONE 'Asia/Jakarta'`
     - `alasan_tutup = 'Unit bisnis SS Online ditutup permanen per 1 Desember 2026'`
     - `penutupan_selesai_at = now()` *(karena outlet virtual tidak memegang stok fisik, crew, maupun kas kecil — seluruh pembersihan fisik & checklist terpusat di Papan Penutupan `GUDANG SS ONLINE`)*
   - Catat 2 baris audit di `public.outlet_pembukaan_log` (`aksi = 'ditutup'`).
5. **Pasang Guard Cutoff Tanggal di Database (`ecommerce_sales` & `orders` marketplace):**
   - Trigger `BEFORE INSERT OR UPDATE` pada `public.ecommerce_sales` (`trg_ecommerce_sales_cutoff_tutup`): tolak jika `(NEW.order_date AT TIME ZONE 'Asia/Jakarta')::date >= DATE '2026-12-01'` dengan error jelas: `'SS Online sudah ditutup permanen per 1 Des 2026. Hanya transaksi <= 30 Nov 2026 yang diperbolehkan untuk closing.'`
   - Trigger `BEFORE INSERT` pada `public.orders` (atau guard ringan khusus `sales_source IN ('tiktok_shop','shopee_shop')`): tolak jika `(COALESCE(NEW.created_at, now()) AT TIME ZONE 'Asia/Jakarta')::date >= DATE '2026-12-01'`.
   - Guard ini tetap mengizinkan backfill order `<= 2026-11-30`!
6. **Verifikasi SQL:**
   - Buat berkas uji `supabase/verifikasi/penutupan_outlet/t7_gudang_ss_online.sql` (uji positif `GUDANG SS ONLINE`, uji negatif `GUDANG PUSAT` ditolak, uji negatif insert `ecommerce_sales` tanggal `2026-12-01` ditolak, uji positif insert `2026-11-30` lolos dalam `ROLLBACK`).

### Task 1.2 — Perluas UI Wizard Penutupan Outlet di `apps/admin-dashboard`
**Files:**
- `apps/admin-dashboard/src/components/OutletTable.tsx`
- `apps/admin-dashboard/src/app/dashboard/outlets/OutletsView.tsx`
- `apps/admin-dashboard/src/app/dashboard/penutupan-outlet/page.tsx`
- `apps/admin-dashboard/src/app/dashboard/penutupan-outlet/actions.ts`
- `apps/admin-dashboard/src/lib/penutupanOutlet/types.ts`
- `apps/admin-dashboard/src/lib/penutupanOutlet/tautanLangkah.ts`
- `apps/admin-dashboard/src/components/penutupan-outlet/PapanPenutupan.tsx`

**Perubahan:**
1. Ubah `lewatWizardPenutupan` di `OutletTable.tsx` dan `OutletsView.tsx` dari `internal | mitra` menjadi `internal | mitra | gudang` (tetap tampilkan tombol **Tutup Outlet** untuk `GUDANG SS ONLINE`, tidak untuk `office` / `marketplace` / `system`).
2. Di `penutupan-outlet/actions.ts`: lewati `sinkronDariDb()` (sinkron Order Online) bila `type === 'gudang'` karena gudang tidak terdaftar di aplikasi Order Online.
3. Di `penutupan-outlet/page.tsx` & `PapanPenutupan.tsx`: tampilkan badge `'Gudang'` bila `s.jenis === 'gudang'`.
4. Di `lib/penutupanOutlet/types.ts` & `tautanLangkah.ts`: tambahkan kunci manual `'merchant_marketplace'` dan `'import_ecommerce_tutup'` beserta tautan cepat ke `/dashboard/ecommerce/import-sales`.
5. Update unit test terkait (`OutletTable.test.tsx`, `PapanPenutupan.test.tsx`).

### Task 1.3 — Guard Cutoff & Matikan Potong Stok di Import E-Commerce
**Files:**
- `apps/admin-dashboard/src/app/api/ecommerce/import/route.ts`
- `apps/admin-dashboard/src/app/dashboard/ecommerce/import-sales/ImportSalesView.tsx`

**Perubahan:**
1. **Validasi tanggal di `POST /api/ecommerce/import`:**
   - Tambahkan konstanta `SS_ONLINE_LAST_DATE = '2026-11-30'`.
   - Setelah `sanitizeDate(o.date)`, konversi ke tanggal WIB (`jakartaDate(new Date(iso))`). Jika ada order dengan tanggal `> '2026-11-30'`, tolak permintaan dengan HTTP `400` dan pesan yang mencantumkan jumlah + nomor order yang melewati batas 30 Nov 2026.
2. **Matikan pemotongan stok (`deduct_stock`) untuk backfill penutupan:**
   - Setelah `GUDANG SS ONLINE` masuk fase opname penutupan / tutup, backfill import penjualan Nov 2026 **tidak boleh lagi memotong stok `ledger_stok`** (karena stok fisik sudah dihitung ulang melalui Opname Penutupan & Mutasi). Juga perbaiki query lama `.ilike('name', '%gudang%').single()` yang rentan error karena ada 2 gudang.
   - Di `ImportSalesView.tsx`: tampilkan banner kuning **"Mode Closing November 2026 — SS Online ditutup efektif 1 Desember 2026. Import hanya menerima order bertanggal s.d. 30 November 2026 (tanpa potong stok otomatis)."** dan nonaktifkan checkbox potong stok.
3. **Verifikasi autentikasi API:** pastikan `POST /api/ecommerce/import` memeriksa sesi pengguna ber-role `admin`/`developer`/`admin_finance` (bukan terbuka tanpa cek sesi).

### Task 1.4 — Checklist Operasional Lintas Divisi (H s.d. H+3: 1–4 Desember 2026)

| Urutan | Divisi / PJ | Langkah Operasional | Kriteria Selesai |
|---|---|---|---|
| **1** | **Marcom / Admin Marketplace** | Matikan / set mode libur permanen toko **TikTok Shop** dan **Shopee Seller**; nonaktifkan seluruh iklan berbayar, live, afiliasi, dan voucher aktif. | Tidak ada pesanan baru masuk mulai 1 Des 2026; screenshot bukti toko tutup disimpan. |
| **2** | **HR** | Pindahkan seluruh staf/crew aktif `GUDANG SS ONLINE` ke Gudang Pusat / outlet lain (efektif 1 Des 2026) atau nonaktifkan akun jika berhenti. Tutup penugasan AM/leader bila ada. Cek kasbon & bonus periode Nov 2026. | **Wajib selesai sebelum langkah 5** (agar absensi crew tidak terkunci). `0` staf aktif di `GUDANG SS ONLINE`. |
| **3** | **Kitchen / Gudang Pusat** | Hentikan pengiriman & penerbitan Surat Jalan baru ke `GUDANG SS ONLINE`. Selesaikan/verifikasi seluruh SJ berstatus `draft`/`dikirim` yang masih terbuka. | `0` Surat Jalan `draft`/`dikirim` ke `GUDANG SS ONLINE`. |
| **4** | **Gudang + AM** | Lakukan **Opname Penutupan** (hitung fisik 100% bahan baku & kemasan di `GUDANG SS ONLINE`) dan finalisasi di app Stok. | Opname penutupan terfinalisasi sebagai baseline stok akhir. |
| **5** | **Admin** | Jalankan **Tutup Outlet** pada `GUDANG SS ONLINE` di `/dashboard/outlets` dengan **Tanggal terakhir jualan = `2026-11-30`** dan alasan penutupan permanen. | `GUDANG SS ONLINE` berstatus `inactive`, `nonaktif_at = 2026-11-30 23:59:59+07`, `is_bom_enabled = false`; muncul di tab **Outlet › Penutupan**. |
| **6** | **Gudang / AM + Kitchen** | Pindahkan seluruh stok layak pakai dari `GUDANG SS ONLINE` ke **Gudang Pusat** atau outlet lain via **Mutasi Stok** (`app Stok › Mutasi`) hingga diverifikasi penerima. Catat barang rusak/kedaluwarsa sebagai **Waste**. | Semua barang layak sudah berpindah secara fisik & sistem; `0` mutasi menggantung. |
| **7** | **Admin** | Setelah semua mutasi & waste selesai, klik tombol **Nolkan sisa stok** di Papan Penutupan `GUDANG SS ONLINE` untuk mengosongkan selisih/sisa kemasan yang tidak bisa dipakai lagi. | `sum(abs(saldo)) = 0` di `stok_balance`; `nilai_persediaan_spv` untuk `GUDANG SS ONLINE` = **Rp 0**. |
| **8** | **AM / Inventaris** | Catat perpindahan seluruh aset fisik (printer resi, tablet/PC, rak, freezer, timbangan, perlengkapan packing) ke lokasi penerima baru di app Inventori. | Centang langkah manual `aset` di Papan Penutupan. |
| **9** | **Finance** | Selesaikan seluruh pengajuan kas kecil / top-up `GUDANG SS ONLINE` di Hub Approval. Putus biaya rutin (sewa gudang, PLN, internet, langganan tools). Bukukan seluruh tagihan/biaya November & bongkar gudang ke periode **November 2026** (sebelum closing Nov dikunci). | `0` kas kecil pending; biaya rutin diputus (centang `biaya_rutin`); OPEX SS Online di Desember = Rp 0. |

---

## 4. Fase 2 — Minggu 1 Desember 2026: Sinkronisasi UI, Filter Periode, EOM, HPP, Marcom & Bot

### Task 2.1 — Filter Periode Otomatis `SS ONLINE` di `OutletCombobox` & `BranchFilter` (6 App)
**Prinsip:** Menggunakan pola identik dengan `outletTutup.ts` (`outletTampilDiPeriode`).  
Dengan `nonaktif_at = '2026-11-30T23:59:59+07:00'`, maka `batasTampilOutletTutup` = `'2026-11-30'`:
- Jika `periodeMulai <= '2026-11-30'` (mis. melihat laporan November 2026, Oktober 2026, atau Q4 mulai 1 Okt): **`SS ONLINE · Tutup 30 Nov`** tetap tampil dan bisa dipilih; semua angka historis utuh 100%.
- Jika `periodeMulai >= '2026-12-01'` (mis. melihat Hari Ini 1 Des, Bulan Ini Des 2026, atau Jan 2027): **`SS ONLINE`** otomatis tersembunyi dari dropdown; bila sebelumnya terpilih lalu user geser periode ke Des 2026+, pilihan otomatis reset ke `'all'` (*Semua Outlet/Cabang*).

**File yang disinkronkan di 6 app:**
1. **Utilitas `outletTutup.ts`** (tambahkan konstanta/helper `SS_ONLINE_STATUS_TUTUP` atau baca `nonaktif_at` dari baris outlet `tiktok-shop`/`shopee`/`gudang-ss-online` dari DB agar single source of truth):
   - `apps/admin-dashboard/src/lib/outletTutup.ts`
   - `apps/finance/src/lib/outletTutup.ts`
   - `apps/HR/src/lib/outletTutup.ts`
   - `apps/manager/src/lib/outletTutup.ts` & `apps/manager/src/lib/laba-rugi/outletTutup.ts`
   - `apps/marcom/src/lib/laba-rugi/outletTutup.ts`
   - `apps/stok/src/lib/stok/outletTutup.ts`
2. **`OutletCombobox.tsx`** (hapus pengecualian `value === 'ss-online'` dan saring `topOptions` dengan `outletTampilDiPeriode` + tampilkan badge `Tutup 30 Nov` saat melihat periode `<= Nov 2026`):
   - `apps/admin-dashboard/src/components/OutletCombobox.tsx`
   - `apps/finance/src/components/OutletCombobox.tsx`
   - `apps/HR/src/components/OutletCombobox.tsx`
   - `apps/manager/src/components/laba-rugi/OutletCombobox.tsx`
   - `apps/marcom/src/components/laba-rugi/OutletCombobox.tsx`
3. **`BranchFilter.tsx`** (tambahkan prop opsional `periodeMulai?: string | null` dan terapkan `outletTampilDiPeriode` pada `ss-online` serta outlet tutup lain):
   - `apps/admin-dashboard/src/components/BranchFilter.tsx`
   - `apps/finance/src/components/BranchFilter.tsx`
   - `apps/HR/src/components/BranchFilter.tsx`
   - `apps/marcom/src/components/penjualan/BranchFilter.tsx`
4. **Pemanggil halaman laporan & dashboard** (pastikan semua meneruskan `periodeMulai` dan status tutup SS Online):
   - `apps/admin-dashboard`: `owner/page.tsx`, `OwnerDashboardView.tsx`, `owner/profit/ProfitView.tsx`, `reports/pos/ReportsView.tsx`, `DownloadProfitDataModal.tsx`
   - `apps/finance`: `laporan/laba-rugi/ProfitView.tsx`, `laporan/penjualan/ReportsView.tsx`, `DownloadProfitDataModal.tsx`
   - `apps/HR`: `penjualan/ReportsView.tsx`
   - `apps/manager`: `app/page.tsx`, `reports/ReportsClient.tsx`, `components/laba-rugi/ProfitView.tsx`, `DownloadProfitDataModal.tsx`
   - `apps/marcom`: `components/penjualan/ReportsView.tsx`, `components/laba-rugi/ProfitView.tsx`, `DownloadProfitDataModal.tsx`
   - `apps/stok`: `lib/laporanPenjualan/outletLaporan.ts`

### Task 2.2 — EOM Closing & Closing Hub (Periode `>= Des 2026`)
**Files:**
- `apps/finance/src/app/eom-closing/page.tsx`
- `apps/finance/src/app/eom-closing/exportEomPdf.ts`
- `apps/finance/src/app/eom-closing/exportKasirExcel.ts`
- `apps/admin-dashboard/src/app/dashboard/owner/closing-hub/divisionReportsData.ts`
- `apps/marcom/src/app/dashboard/eom-closing/MarcomEomClosingClient.tsx`

**Perubahan:**
1. Di `exportEomPdf.ts` dan `exportKasirExcel.ts`: tampilkan seksi `SS Online` hanya bila periode mulai `<= 2026-11-30` atau terdapat baris data SS Online > 0; untuk periode `>= 2026-12` tanpa data, sembunyikan otomatis agar dokumen closing bersih.
2. Di `finance/eom-closing/page.tsx`: ubah item *"SS Online & Central HQ"* untuk periode `>= 2026-12` menjadi *"Central HQ (Kantor Pusat)"* saja (tanpa ekspektasi laporan SS Online).
3. Di `divisionReportsData.ts` & `MarcomEomClosingClient.tsx`: sembunyikan checklist `GUDANG SS ONLINE` / `GUDANG SS ONLINE & MARKETPLACE` untuk bulan `>= 2026-12` (tetap tampil saat membuka histori `<= 2026-11`).

### Task 2.3 — Arsip Kanal SS Online di Resep & HPP
**Files:**
- `apps/admin-dashboard/src/app/dashboard/resep/HPPView.tsx`
- `apps/admin-dashboard/src/app/dashboard/resep/HppDashboardView.tsx`
- `apps/manager/src/app/resep/HPPView.tsx`
- `apps/manager/src/app/resep/HppDashboardView.tsx`

**Perubahan:**
1. Tambahkan toggle *"Tampilkan kanal arsip (SS Online)"* (default: `false`).
2. Saat toggle mati, tab filter `SS Online` dan baris channel `SS ONLINE` disembunyikan dari daftar harian agar tim tidak bingung atau tidak sengaja mengedit HPP kanal yang sudah tutup.
3. Saat toggle aktif, data HPP SS Online tetap bisa dibuka dengan badge *"Arsip · Tutup 30 Nov 2026"*.
4. **Jangan menghapus** field `channel_hpp.ss_online` di DB maupun `lib/hpp/kanalSsOnline.ts` agar perhitungan HPP laporan historis tetap 100% akurat.

### Task 2.4 — Arsip Content Planner SS Online di `apps/marcom`
**Files:**
- `apps/marcom/src/components/dashboard/Sidebar.tsx`
- `apps/marcom/src/app/dashboard/content-planner/ContentPlannerView.tsx`
- `apps/marcom/src/app/dashboard/content-planner/ContentMetricsView.tsx`
- `apps/marcom/src/app/dashboard/calendar/CalendarView.tsx`
- `apps/marcom/src/app/dashboard/endorsements/EndorsementList.tsx`

**Perubahan:**
1. Di `Sidebar.tsx`: pindahkan tautan `Content Planner › SS Online` (`/dashboard/content-planner?scope=ss_online`) ke sub-bagian **Arsip** (dengan label `SS Online (Arsip)`), sehingga tidak muncul sebagai kanal aktif harian.
2. Di `ContentPlannerView.tsx`: saat `scope === 'ss_online'`, tampilkan banner arsip *"Kanal SS Online telah ditutup per 1 Des 2026 — tampilan hanya-baca (arsip)"* dan nonaktifkan tombol tambah konten baru untuk scope ini (histori konten & metrik lama tetap bisa dibaca/diekspor).
3. Di `CalendarView.tsx` & `EndorsementList.tsx`: sembunyikan opsi `SS Online` pada form pembuatan event/endorsement baru mulai 1 Des 2026, sambil tetap merender data histori lama.

### Task 2.5 — Verifikasi Stok, HR & Bot (`apps/stok`, `apps/HR`, `apps/bot`)
1. **`apps/stok`**: pastikan `GUDANG SS ONLINE` (`status='inactive'`) otomatis tidak tampil di papan monitoring live (`outletPapan.ts`), daftar opname harian (`OpnameForm.tsx`), dan kartu Gudang di `NilaiPersediaanBoard.tsx` (setelah saldo 0).
2. **`apps/HR`**: pastikan tidak ada staf aktif tersisa di `GUDANG SS ONLINE`, dan payroll/bonus Desember 2026+ tidak membentuk pool untuk `GUDANG SS ONLINE`.
3. **`apps/bot` & Hermes (`apps/admin-dashboard/src/lib/sukaBot`, `lib/hermes`)**: verifikasi `telemetriNyata.ts` dan tool penjualan aman saat `ecommerce_sales` bernilai 0 di bulan Des 2026+ (tidak memicu alert anomali omzet turun karena SS Online tutup).

---

## 5. Fase 3 — Pasca-Closing November 2026 (Target: Minggu 2 Desember 2026): Penguncian Final

Dilaksanakan **setelah Finance menyatakan EOM Closing November 2026 (termasuk seluruh penjualan, retur, settlement, dan OPEX SS Online) sudah final & terkunci**:

### Task 3.1 — Arsipkan Menu & Endpoint Import Penjualan E-Commerce
**Files:**
- `apps/admin-dashboard/src/components/layout/navConfig.ts`
- `apps/admin-dashboard/src/app/dashboard/ecommerce/import-sales/page.tsx`
- `apps/admin-dashboard/src/app/api/ecommerce/import/route.ts`

**Perubahan:**
1. Sembunyikan item navigasi **Import Penjualan E-Commerce** dari `navConfig.ts` (atau pindahkan ke tautan arsip tersembunyi).
2. Ubah `/dashboard/ecommerce/import-sales` menjadi halaman arsip informasi penutupan (menampilkan ringkasan total historis & tanggal tutup `30 Nov 2026`, tanpa form upload aktif).
3. Ubah `POST /api/ecommerce/import` agar mengembalikan HTTP `410 Gone` (`SS Online telah ditutup permanen dan closing November 2026 telah selesai`).

### Task 3.2 — Finalisasi Papan Penutupan `GUDANG SS ONLINE`
1. Buka `/dashboard/penutupan-outlet/d23e11b3-23f1-4f9a-b428-cc73e1aa9b91`.
2. Pastikan seluruh langkah wajib berstatus hijau:
   - `crew` = `0` staf aktif
   - `penugasan` = `0` penugasan AM/leader aktif
   - `order` = `0` pesanan menggantung
   - `sj` = `0` surat jalan / mutasi menggantung
   - `stok` = `0` bahan bersaldo (nilai persediaan Rp 0)
   - `kas_kecil` = `0` pengajuan/top-up menunggu
   - `merchant_marketplace` = dicentang Marcom
   - `import_ecommerce_tutup` = dicentang Finance/Admin
   - Peringatan `pesanan_nyasar` = `0`
3. Klik **Tandai Penutupan Selesai** → mengisi `penutupan_selesai_at` dan menutup siklus penutupan SS Online secara resmi di sistem.

---

## 6. Rencana Verifikasi & Uji Regresi

### A. Verifikasi Database (SQL)
1. Jalankan uji `supabase/verifikasi/penutupan_outlet/t7_gudang_ss_online.sql` (seluruh asersi positif & negatif lulus dalam transaksi `ROLLBACK`).
2. Verifikasi status entitas setelah Fase 1:
   ```sql
   SELECT id, slug, type, status, is_active, is_bom_enabled, nonaktif_at, alasan_tutup, penutupan_selesai_at
   FROM public.outlets
   WHERE slug IN ('gudang-ss-online', 'tiktok-shop', 'shopee');
   ```
   Harus menunjukkan ketiganya `status = 'inactive'`, `is_active = false`, `is_bom_enabled = false`, `nonaktif_at = 2026-11-30 23:59:59+07`.
3. Verifikasi saldo stok & nilai persediaan pasca-mutasi & penolan:
   ```sql
   SELECT count(*) AS baris_tak_nol, coalesce(sum(abs(saldo)), 0) AS total_abs_saldo
   FROM public.stok_balance
   WHERE outlet_id = 'd23e11b3-23f1-4f9a-b428-cc73e1aa9b91' AND saldo <> 0;
   -- Harus 0, 0
   ```
4. Verifikasi tidak ada pesanan nyasar `>= 2026-12-01`:
   ```sql
   SELECT count(*) FROM public.ecommerce_sales
   WHERE (order_date AT TIME ZONE 'Asia/Jakarta')::date >= DATE '2026-12-01';
   -- Harus 0
   ```

### B. Verifikasi Aplikasi & Build (Lintas 6 App)
1. **Unit test:** jalankan test suite `outletTutup`, `OutletTable`, `PapanPenutupan`, `OutletCombobox`, `BranchFilter`, dan `posReport` di setiap app yang disentuh.
2. **Uji fungsional periode historis vs aktif:**
   - Pilih periode **1–30 Nov 2026** di Rangkuman Penjualan, Ringkasan Bisnis, Laba Rugi, dan EOM Closing → `SS ONLINE · Tutup 30 Nov` tampil, angka omzet/potongan/HPP/laba sama persis dengan sebelum perubahan.
   - Ganti periode ke **1–31 Des 2026** → `SS ONLINE` hilang dari dropdown; jika sebelumnya terpilih otomatis reset ke `Semua Outlet`; Laba Rugi SS Online Des 2026 = Rp 0.
   - Uji upload CSV di `/dashboard/ecommerce/import-sales` (Fase 1) dengan order tanggal `2026-12-01` → ditolak HTTP `400`; order `2026-11-30` → diterima tanpa memotong stok.
3. **Build check:** `npm run build` / `tsc --noEmit` lulus di semua app yang diubah sebelum deploy masing-masing fase.
