# Rencana Optimasi Database Pasca-Insiden 12 Des 2026

**Status:** berjalan · **Dibuat:** 2026-12-12 · **Branch:** `dev-sukashawarma/SUPABASE-OPTIMIZE`

## Cara memakai checklist ini

- `[ ]` belum · `[~]` sedang dikerjakan · `[x]` selesai **dan sudah diverifikasi**.
- Setiap item yang dicentang ditambah baris `↳ Selesai <tanggal> — <bukti singkat>` (commit, migration, angka sebelum/sesudah).
- Item yang mengubah DB produksi, rilis APK, atau berbayar **wajib persetujuan owner** dulu (ditandai 🔒).
- Angka "waktu DB" diambil dari log API 1 jam sebelum beku (13:00–14:01 WIB), total ±3.000 dtk/jam.

## Ringkasan insiden

- **Kapan:** DB beku ±14:01–14:22 WIB (start ulang 14:21:25, crash lagi, pulih 14:22:32). `last known up 06:56:57 UTC` di log = checkpoint terakhir, bukan awal down.
- **Pola:** semua proses (pg_cron, checkpointer, autovacuum) beku serentak → server kehabisan memori/IO, bukan satu query lambat.
- **Kapasitas:** compute setara Micro (shared_buffers 256 MB, max_connections 60, ±1 GB RAM) vs DB 2,2 GB (`ledger_stok` 892 MB).
- **Pemicu terukur:** 13:55–14:00 waktu DB untuk `orders` 152 dtk/5 mnt (normal 4–13). Bukan pesanan ramai (13:00–14:00 hanya 5 order); tarikan berat ditembak event app-resume/realtime-reconnect di tablet POS, ditambah web app tanpa cache.

| Sumber | Request/jam | Waktu DB/jam |
|---|---:|---:|
| Server web app (Next.js VPS) | 5.417 | 1.127 dtk |
| Browser web app | 2.875 | 599 dtk |
| Superapp | 5.780 | 498 dtk |
| POS native | 2.538 | 491 dtk |
| Edge function | 590 | 236 dtk |

**Target:** setelah P0 + P1, beban jam yang sama turun ke ±1.000 dtk/jam + bantalan compute.

---

## P0 — Hari ini (aman, tanpa rilis APK)

- [ ] **K1 🔒 Naik compute Micro → Small/Medium** (dikerjakan owner di Dashboard Supabase → Settings → Compute; berbayar, restart ±2 mnt, di luar jam sibuk)
- [x] **K2 Cek pesanan selama beku (14:01–14:22) sudah masuk semua**
  ↳ Selesai 2026-12-12 — sisi DB diverifikasi; cek tablet Kalisari dicentang user
  - [x] Bandingkan jumlah order per outlet hari ini vs pola normal
    ↳ Selesai 2026-12-12 — per jam: 13h = 5 (Sabtu lalu 22 / kemarin 20), 14h = 44 (68/56), 15h s/d 15:23 = 65 (91/69). Pemulihan normal: `create_order_with_items` 200 kembali 14:20 WIB; gagal hanya 6 (2× 522, 3× 521 saat pulih — bukan penolakan permanen, ikut dikirim ulang); 5 order masuk lewat antrean offline. Volume 13:00–14:00 jauh di bawah normal **sebelum** beku → perlu konfirmasi outlet (Cileungsi buka shift 15:21; Cibinong, Cibubur, Paledang, Pondok Aren, Karawaci, Sukmajaya jeda lama shift→order pertama)
  - [x] Cek antrean gagal di tablet Kalisari (dikerjakan di perangkat, tak terlihat dari DB)
    - Fakta DB: 14:00:22 WIB tablet Kalisari (IP 110.138.83.44, 1.3.39) ditolak `22003` (angka `5.589.898.354` > batas int4). `OrderSyncEngine.kt:212-227` menandai penolakan ini `SyncState.FAILED` dan **tidak mengirim ulang** → order itu belum ada di DB
    - **Bukan akibat insiden:** IP yang sama ditolak `22003` juga 3× pada 11 Des (13:34, 14:19, 15:44 WIB; versi 1.3.37/1.3.38/1.3.39) → 4 order hilang dari laporan dalam 2 hari
    - Kolom kandidat (cast `::int` di `create_order_with_items`): `promo_subsidy` (paling mungkin — `Long` di app, int4 di DB), `quantity`, `promo_buy_quantity`, `promo_get_quantity`
    - Tindakan: buka daftar sinkron gagal di tablet Kalisari → lihat nilai yang salah ketik → input ulang manual dengan nilai benar
- [ ] **K2b (baru) Perbaiki akar `22003` di POS + DB** — validasi batas nilai di layar input (subsidi/qty) sebelum simpan; opsional DB `promo_subsidy` → `bigint` (🔒). Masuk paket POS v1.3.42
- [ ] **K2c (baru) Token kedaluwarsa `PGRST303` berulang** — 11 Des: satu tablet 1.3.39 (IP 182.8.2.121) 310× `create_order_with_items` ditolak JWT expired sejak 20:37 WIB, satu lagi 19×; cek refresh token di `OrderSyncEngine` (retry tanpa refresh = beban + order tertunda). Masuk paket POS v1.3.42
- [x] **D1 🔒 Nonaktifkan trigger mati `trg_stok_balance_menu_sync`** (disetujui user "LANJUT D1" / "OKE MATIIN AJA")
  - Alasan: sejak `20260716000005` `process_menu_sync_queue()` cuma `DELETE` semua isi; trigger tetap mengisi ±20 baris per perubahan saldo lalu menghapus tabel (37.272 insert dalam ±50 mnt) + rawan antre kunci
  - Asal-usul: fitur "menu otomatis habis" (14 Jul 2026) — dicabut 16 Jul, trigger-nya lupa dimatikan
  - [x] `ALTER TABLE public.stok_balance DISABLE TRIGGER trg_stok_balance_menu_sync;` (rollback: `ENABLE TRIGGER`)
    ↳ Selesai 2026-12-12 15:31 WIB — dijalankan dengan `lock_timeout 5s`, lolos tanpa antre
  - [x] Berkas migration bertimestamp wajar + verifikasi `pg_trigger.tgenabled = 'D'`
    ↳ Selesai 2026-12-12 — `supabase/migrations/20261212170000_nonaktifkan_trigger_menu_sync_stok_balance.sql`; katalog `tgenabled = 'D'`, 6 trigger lain tetap `O`; stempel `schema_migrations` 20261212170000 ada; tak ada berkas `2030…` yang menyentuh `menu_sync`
  - [x] Pastikan edge function `auto-toggle-menu` tidak bergantung (hanya memanggil `process_menu_sync_queue`, aman)
    ↳ Selesai 2026-12-12 — pembaca `menu_sync_queue` di DB hanya `trg_queue_menu_sync()` + `process_menu_sync_queue()`; tak ada view/cron/app; `order_online_menu_sync_queue` tabel lain
  - [x] Kontrol positif: penulisan `stok_balance` jalan, `menu_sync_queue.n_tup_ins` diam
    ↳ Selesai 2026-12-12 — 15:31 → 15:40 WIB: `stok_balance` 2.698 → 3.073 (+375 tulis), `menu_sync_queue` tetap 56.295
  - Sisa (opsional, nanti): hapus fungsi `trg_queue_menu_sync()` + tabel `menu_sync_queue` setelah beberapa hari stabil (migration terpisah)
- [ ] **W2 Turunkan concurrency laporan POS admin 12 → 4**
  - `apps/admin-dashboard/src/lib/posReport/load.ts:150` (`PAST_FETCH_CONCURRENCY`)
  - [ ] Jalankan tes `apps/admin-dashboard/src/lib/posReport/*.test.ts`
  - Dampak: 175 dtk/jam, 4 timeout
- [~] **B1 Longgarkan papan monitoring stok** (`monitoring_view_spv` tiap ±32 dtk, 1,3 dtk/panggil, 147 dtk/jam) — kode selesai & teruji, **belum di-commit/merge** (live setelah push ke `main`)
  - [x] Telusuri pemicu (`useSPVMonitoringData` staleTime 25 dtk / `LiveMonitoringPage` refetch 120 dtk / refetch on focus)
    ↳ Selesai 2026-12-12 — refetch on focus **bukan** pemicu (`Providers.tsx` sudah `false`). Pemicu = `useMonitoringRealtime()` di `SPVDashboard` (halaman `stok.sukashawarma.com/`): tiap event `stok_balance` → tarik ulang seluruh view (2 halaman, ±2.000 baris, ±1,5 dtk DB); `debounceMs 5000` + `maxWaitMs 15_000` → saat outlet buka, tarikan paksa ≤15 dtk, **jalan terus walau tab di latar**. Semua dari 1 komputer (IP sama dengan tab finance B2a). Beban naik ikut ramai outlet: 10–11 WIB 4–6 tarikan/jam; 15–16 WIB 126 tarikan, 188 dtk DB; 16:00–16:15 49 tarikan (±200/jam)
  - [x] Interval 2–5 menit, tanpa refetch saat fokus
    ↳ Selesai 2026-12-12 (kode) —
      - `apps/stok/src/hooks/useTabTerlihat.ts` (baru): query SPV & leader `enabled: enabled && terlihat` → tab di latar = 0 tarikan; event hanya menandai basi, ditarik 1× saat tab dibuka lagi
      - `useMonitoringRealtime`: `debounceMs` 5 dtk → 30 dtk, `maxWaitMs` 15 dtk → 2 mnt, `resubscribeMinIntervalMs` 30 dtk → 2 mnt
      - `LiveMonitoringPage`: poll cadangan 2 mnt dilewati saat tab tersembunyi
      - Tes `useTabTerlihat.test.tsx` 4 lulus + kontrol negatif (pengaman dicabut → tes gagal); suite stok 77 berkas / 656 tes lulus; `tsc --noEmit` stok bersih
      - Perkiraan: tab terlihat ≤30 tarikan/jam (dari ±200), tab di latar 0
  - [x] Commit + merge ke `main` (deploy otomatis app stok)
    ↳ Selesai 2026-12-12 — commit `c94ed9b37` (D1: `98642f858`, plan: `a204381a9`), merge `845568e49` di-push ke `origin/main`; workflow `deploy-stok-coolify` terpicu (path `apps/stok/**`)
  - [ ] Ukur ulang tarikan `monitoring_view_spv`/jam di jam ramai berikutnya (patokan: 15–16 WIB 12 Des = 126 tarikan, 188 dtk DB)
- [x] **B2a Diagnosis tab finance ±1.500 request/jam** (HEAD badge `po_payable_spv` 342×, petty cash, topup, PO, kas — ±300 dtk/jam)
  - [x] Pastikan pemicu (dugaan: `useFinanceRealtime` invalidasi luas + refetch on focus)
    ↳ Selesai 2026-12-12 — dugaan "refetch on focus" **salah** (`Providers.tsx` sudah `refetchOnWindowFocus: false`, staleTime 60 dtk, tak ada `refetchInterval` di badge). Fakta log:
      - Semua dari **1 browser** (1 IP, 1 UA) di `finance.sukashawarma.com/`
      - Saat diam: tiap ±61 dtk **7 request di milidetik yang sama** (2× HEAD `po_payable_spv` pending/unpaid, HEAD topup, HEAD petty cash, HEAD PO, GET `expenses`, GET `petty_cash_expenses`). Lintas tabel → bukan event realtime, melainkan `resyncAll()` di `packages/realtime/src/useRealtimeInvalidate.ts` saat channel `finance-global` **join ulang**, dibatasi `resubscribeMinIntervalMs: 60_000` → pas 1×/menit. Websocket dibuka ulang 2–8× per 5 mnt (dugaan: tab di latar, timer dicekik browser — tak bisa dibuktikan dari server)
      - Tabel yang dipantau semua di publication; penulisannya sepi (0–9 sejak restart) → refetch hampir selalu sia-sia
      - **Waktu DB kecil di jam normal: 7–48 dtk/jam.** Jam 13–14 WIB 362 dtk karena DB sudah tersendat + staf aktif bekerja → finance **korban/penguat**, bukan penyebab. B2b prioritas turun

## P1 — Minggu ini

### Kapasitas & operasi
- [ ] **K3 Alert Grafana** untuk memori, Disk IO budget, CPU (Grafana Cloud sudah scrape `/customer/v1/privileged/metrics`)
- [ ] **K4 Aturan tim:** audit/query berat hanya di luar jam operasional (query audit tadi baca 100+ MB dari disk)

### Database
- [ ] **D2 🔒 View monitoring: gabung `saldo_is_gram` + `last_opname_date` via 1 LATERAL** di 4 view: `monitoring_view_crew`, `monitoring_view_spv`, `monitoring_view_scoped`, `nilai_persediaan_spv`
  - Ekuivalensi sudah dicek: `saldo_is_gram` = EXISTS opname ≥ `2026-08-01 20:32+07` ⇔ `last_opname_date ≥ batas`
  - [ ] `grep` definisi view di berkas `2030…` (ranjau timestamp) sebelum `CREATE OR REPLACE VIEW`
  - [ ] Pertahankan urutan kolom & `reloptions` (definer/invoker) apa adanya
  - [ ] Bandingkan hasil sebelum/sesudah (jumlah baris, `saldo_is_gram`, `last_opname_date`, qty) di 1 outlet
- [ ] **D3 🔒 RPC `peringkat_menu_outlet(p_outlet_id, p_hari)`** — prasyarat POS P1; kembalikan ±20 baris (menu_item_id, qty) dari order completed, abaikan `is_promo_reward` sesuai logika `MenuSalesRanking`
- [ ] **D4 🔒 Index `system_health_log (target_name, checked_at DESC)`** — `system_health_latest` 7,2 dtk → ms
- [ ] **D5 🔒 Drop index ganda gelombang 1** (`DROP INDEX CONCURRENTLY`, di luar transaksi, jam tutup toko)
  - [ ] `orders_external_order_id_key` (partial) — **pertahankan `_uq`**: `pos-kasir/lib/pullOnlineOrder.ts:128` pakai `onConflict: 'external_order_id'` tanpa WHERE; cek juga edge function `sync-pos-sales`
  - [ ] `idx_order_items_order_id` (tercakup `idx_order_items_order_id_full`)
  - [ ] `idx_order_items_is_promo_reward` (ada partial `idx_order_items_promo_true`) — cek dulu query `is_promo_reward = false`
- [ ] **D6 Catat perubahan Tahap 1 (agen sebelah) ke berkas migration** (`idx_bot_app_notifications_staff_id_desc`, `cron.alter_job`), lolos `scripts/migration-timestamp-lint.mjs`

### Web app — server
- [~] **W1 Cache bonus payroll per (bulan, outlet)** — `lib/server/ringkasanPayrollHr.ts:862-916` (admin, finance, manager); bulan lalu tak dihitung ulang, atau 1 RPC semua outlet. ±335 dtk/jam (`get_daily_outlet_bonus_detail` 216× ±1 dtk + bonus crew/AM/RM ±2 dtk)
  - [x] RPC `get_daily_outlet_bonus_detail_multi` (migration `20261215120000`) **LIVE 15 Des**; hasil identik fungsi lama: Nov 1.140 & Des 1.178 baris, 38 outlet, 0 beda; DB 120 ms vs 241–475 ms; anon ditolak, stempel tercatat
  - [x] Ubah sumber + salinan di 4 app (admin, finance, manager, marcom): 1 RPC multi (cadangan per outlet bila gagal) + memo 5 mnt untuk bulan yang sudah lewat (bonus harian & crew/AM/RM). Tes admin 28/28, finance hanya gagal paritas bawaan; tsc bersih
  - [x] Commit + merge branch `perf/bonus-batch-ecommerce-raw` → `main` (merge `49287d5b0`, 15 Des; deploy otomatis admin, finance, manager, marcom)
  - [ ] Ukur ulang `get_daily_outlet_bonus_detail` per jam setelah deploy (patokan 14 Des: 17.656/24 jam, 1.100–2.500/jam dari VPS)
- [~] **W4 Badge Mutasi stok** — `apps/stok/src/hooks/useMutasi.ts:30`: staleTime naik, tanpa refetch saat fokus (realtime sudah ada). 466 req, 83 dtk/jam
  - [x] Diagnosis
    ↳ Selesai 2026-12-15 — biang utamanya **RLS**, bukan frekuensi: policy `mutasi_read` memanggil `can_access_mutasi_outlet()` (SECURITY DEFINER, tak bisa di-inline) 2× per baris → tabel 204 baris / 192 kB butuh 174 ms & 1.879 buffer saat sepi, rata-rata 564 ms di log jam ramai. 14 Des 13–15 WIB: 658 panggilan badge (server action, UA `node`) = 371 dtk DB / 2 jam. Policy item `mutasi_item_read` kena pola yang sama (halaman daftar Mutasi). Refetch on focus sudah `false` global
  - [x] 🔒 Migration `20261215140000_rls_mutasi_dihitung_sekali_per_query.sql`: fungsi `mutasi_outlet_ids_saya()` + kedua policy pakai `(select …)` (InitPlan, sekali per query). `can_access_mutasi_outlet()` tak diubah (dipakai RPC ajukan/kirim/terima)
    - Uji kesetaraan di produksi dalam transaksi yang di-rollback (2026-12-15): 16 pengguna (6 area_manager, owner, admin, kitchen, regional_manager, 3 leader, 2 crew, 1 bukan staf) — daftar mutasi & jumlah item **identik** semua; waktu ±190–290 ms → ±1–4 ms. Setelah rollback dicek: policy lama utuh, fungsi baru tak ada, tak ada kunci tersisa
    - Timestamp semula `20261215120000` **bentrok** dengan `get_daily_outlet_bonus_detail_multi` (W1) → dipindah ke `20261215140000` sebelum apply
    ↳ Selesai 2026-12-15 — disetujui user ("yaa"); diterapkan dalam 1 transaksi (`lock_timeout 5s`) + stempel `schema_migrations` 20261215140000. Katalog: kedua policy memakai `(SELECT …)`, fungsi `SECURITY DEFINER`. Kontrol positif (leader yang sama, query badge yang sama): 20 baris sama, **174 ms → 2,2 ms**, buffer 1.879 → 538, rencana memakai InitPlan
  - [ ] Ukur ulang waktu DB badge Mutasi di jam ramai berikutnya (patokan 14 Des 13–15 WIB: 658 panggilan, rata-rata 564 ms, 371 dtk DB)
  - [x] `useMutasiBadge` staleTime 20 dtk → 2 mnt (realtime `mutasi_antar_outlet` ada di publication, dicek)
    ↳ Selesai 2026-12-15 (kode) — tsc stok bersih, suite stok 656 tes lulus; belum di-commit

### Web app — browser
- [ ] **B2b Tertibkan resync realtime saat join ulang** (hasil B2a; berlaku semua app yang pakai `@suka/realtime`)
  - [ ] `useRealtimeInvalidate`/`useSignalInvalidate`: bila `document.hidden`, tunda `resyncAll` sampai tab terlihat lagi (1× saja)
  - [ ] Finance: `resubscribeMinIntervalMs` 60 dtk → 5 mnt (event normal tetap real-time)
  - [ ] Tes `packages/realtime/src/*.test.ts` + kasus "join ulang saat tab tersembunyi tidak me-refetch"
  - Catatan: mengubah `packages/realtime` men-deploy ulang semua app pemakainya (path filter workflow)

### POS native — rilis v1.3.42 🔒 (repo `SS SUPERAPP/NATIVE POS ANDROID`)
- [ ] **P1 Peringkat menu terlaris** — `POSManualOrderViewModel.kt:306-355`: pakai RPC D3, hanya saat layar tampil, maks tiap 30–60 mnt, pesanan baru dihitung dari Room. 369 tarikan, 181 dtk/jam
- [ ] **P3 Rem pemicu sinkron** — `MainActivity.kt:161-166` (ambang resume 30 dtk → ±5 mnt) & `POSRealtimeService.kt:63-71` (reconnect): jeda minimal per konsumen; selidiki reconnect berulang (1 tablet 32×/jam)
- [ ] **P4 Stok alert** (`monitoring_view_crew` 178×, 67 dtk) ikut aturan jeda — `DashboardViewModel.kt:707-762`
- [ ] **P5 Target** (`get_my_target_progress` 140×, 33 dtk) ikut aturan jeda — `BriefingBanner.kt:84-97`
- [ ] **P6 `global_settings` (260×) & katalog `menu_items` (87×)** ikut aturan jeda
- [ ] **P7 Naikkan semua tablet 1.3.39/1.3.40 → 1.3.42** (integer overflow Kalisari, UUID `"outlet-1"`)
- [ ] Uji di tablet: peringkat menu tetap benar, omzet & stok alert tetap mutakhir
- [ ] 🔒 Konfirmasi rilis (naik versionCode, `global_settings.app_update`)

### Superapp 🔒 (repo `SS SUPERAPP/SUPER-APPS-SS-MOBILE`)
- [ ] **S1 Hapus polling notifikasi tiap 6 dtk** — `app/.../notif/BotNotifikasi.kt:191-192`; cukup Realtime, cadangan 60 dtk hanya saat Realtime putus. 2.591 req, 227 dtk/jam
- [ ] **S2 Ledger → RPC `ledger_transaksi_page`** — `feature/stok/.../LedgerRepository.kt:42` (view lama 7,8 dtk, timeout 57014)
- [ ] 🔒 Konfirmasi rilis

## P2 — 1–2 minggu

### Database
- [ ] **D7 🔒 Trigger `orders.updated_at` + index `(outlet_id, updated_at)`** — prasyarat POS P2 (kolom ada, tak dirawat & tak berindeks)
- [ ] **D8 🔒 Retensi log** (hapus bertahap 5.000 baris, `pg_cron` jam 03:00 WIB, `VACUUM (ANALYZE)` biasa)
  - [ ] `system_health_log` 30 hari (61 MB)
  - [ ] `cron.job_run_details` dipendekkan (126 MB / 137k baris; job 74 sudah ada)
  - [ ] `bot_app_notifications` (137 MB) — **menunggu keputusan owner** soal masa simpan riwayat
- [ ] **D9 🔒 Audit publikasi realtime** (70 tabel, 360 langganan): petakan pemakai di `apps/`, `packages/`, repo native; cabut yang tak dipakai (`ALTER PUBLICATION … DROP TABLE`)
- [ ] **D10 🔒 Gabung 5 cron antrean bot per menit** (55, 43, 71, 36, 41) jadi 1 job
- [ ] **D11 pg_net push 15% gagal/timeout** (75 dari 501/jam) — telusuri `trigger_stok_minimum_push_notification`
- [ ] **D12 🔒 Index ganda gelombang 2 — setelah 19 Des** (statistik 7 hari): 4 covering index `orders` (116 MB), 22 index `ledger_stok` (379 MB), index `idx_scan = 0`

### Web app
- [ ] **W3 Cache cek staf per sesi** (`outlet_staff?id=` 1.077×, `accessible_outlet_ids` 523×, middleware) — `packages/auth`. ±130 dtk/jam
- [ ] **W5 Query `expenses` filter `description`** (125×, 398 ms) — telusuri sumber & index
- [ ] **W6 Bug `monitoring_view_scoped.current_qty_besar does not exist`** di admin

### POS native
- [ ] **P2 Sinkron 7 hari bertahap** — `DashboardViewModel.kt:428-475`, `SupabaseApi.kt:199`: hanya yang berubah sejak tarikan terakhir (butuh D7), select kolom terpakai. 144 tarikan, 80 dtk/jam

### Superapp
- [ ] **S3 `PATCH surat_jalan_item` 1,2 dtk & `jurnal_rekonsiliasi` 3 dtk** — cek trigger/rencana query di DB

### Edge function & integrasi
- [ ] **E1 Pengirim push: 3 tabel token per notifikasi → 1 RPC** (`fcm_tokens`, `chat_push_tokens`, `push_subscriptions`, ±165 notifikasi/jam)
- [ ] **E2 `suka-watchdog` & 1 edge function memanggil `GET /rest/v1/`** (skema OpenAPI, 1,1 dtk) → endpoint ringan
- [ ] **E3 Klien tanpa login memanggil `get_user_outlet_id`** (274× semalam)

## P3 — Arsitektur jangka panjang

- [ ] **D13 Batch 2.2 versi aman** (tabel `stok_opname_terakhir` terpisah, BUKAN kolom di `stok_balance` — 7 trigger AFTER UPDATE di sana termasuk push & bot stok kritis). Kemungkinan tak perlu setelah D2
- [ ] **D14 Tanda tangan `surat_jalan` ke Storage** (69 MB TOAST / 1.580 baris); partisi/arsip `ledger_stok` bila > 5 juta baris

---

## Ketergantungan

- D3 → POS P1 · D7 → POS P2 · D12 baru boleh setelah 19 Des · D8 `bot_app_notifications` menunggu keputusan owner
- APK POS & superapp dirilis setelah DB (D3) live

## Larangan (dari analisis plan agen sebelah)

- ❌ Jangan tambah kolom `last_opname_at` di `stok_balance` lewat trigger — 7 trigger AFTER UPDATE (push, bot Telegram/manager stok kritis, broadcast) ikut menyala; backfill bisa membanjiri notifikasi.
- ❌ Jangan `DROP INDEX` biasa; jangan drop `orders_external_order_id_uq`.
- ❌ Jangan `CREATE OR REPLACE` view/fungsi tanpa cek berkas migration `2030…`.

## Log progres

| Tanggal | Item | Catatan |
|---|---|---|
| 2026-12-12 | — | Rencana dibuat dari audit log API, katalog DB, kode web/POS/superapp |
| 2026-12-12 | K2 | Sisi DB selesai: pemulihan bersih; temuan Kalisari `22003` berulang (4 order FAILED di tablet, 11–12 Des) + `PGRST303` berulang 11 Des → item K2b, K2c |
| 2026-12-12 | D1 | Trigger `trg_stok_balance_menu_sync` nonaktif 15:31 WIB + migration `20261212170000` (belum di-commit); kontrol positif lulus |
| 2026-12-12 | B2a | Pemicu = resync realtime saat channel join ulang (1×/mnt, 7 query); beban kecil di jam normal (7–48 dtk/jam) → B2b prioritas turun |
| 2026-12-12 | B1 | Pemicu = realtime `stok_balance` + `maxWaitMs 15 dtk`, jalan di tab latar (±200 tarikan/jam). Kode: jeda tab tersembunyi + debounce 30 dtk/maks 2 mnt; tes lulus; belum di-commit |
