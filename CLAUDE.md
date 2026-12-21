# Suka Shawarma Outlet Suite — Claude Code Project Guide

## Overview
Digitalisasi operasional 19 outlet Suka Shawarma. Stack: Supabase + Next.js (app router), TypeScript, TailwindCSS.

**Primary workspaces:**
- `apps/stok/` — Stock monitoring & ledger (stok, opname, surat jalan)
- `apps/distribusi/` — Distribution/shipping (if applicable)

## Key Architecture Decisions

### 1. Monitoring-Live Papan (June 2026)
**Purpose:** Real-time stock status board untuk SPV & manajemen (view-only, 19 outlet).

**Aesthetic:** Operasional Minimalist — tegas, high-contrast, readability-first (1920px wide TV, ditangkap 3 detik dari 2-3m).

**Data model:**
- `monitoring_view_spv` — agregat stok + status (below/warning/ok) per outlet, item
- `ledger_feed_spv` — pergerakan stok terbaru lintas outlet (create/view definer, bypass RLS)
- `stockout_forecast_spv` — prediksi habis (laju pakai 7 hari → days_left)

**Layout:**
```
Header (1 baris): stat kritis/menipis + jam + refresh
Top section: Kitchen panel (1/4 width) | Top-3 kritis (1/2 width, conditional)
Grid: 18 outlet, 3 kolom, spacious cards (340px × 280px)
```

**Kurasi info:** 
- ✅ Keep: Kitchen SPOF, Top-3 kritis, Grid status
- ❌ Removed: Recent Update feed (sidebar noise), Badge Kerugian, Prediksi Stockout (→ detail page)

**Code:** `apps/stok/src/components/monitoring/LiveMonitoringPage.tsx`

---

### 2. Stock Ledger & RLS
**Model:** `ledger_stok` signed (qty>0 inflow, <0 outflow). Tipe: terima_kiriman, pemakaian, waste, adjustment, opname_selisih, transfer_keluar/masuk, rejected_kiriman.

**RLS (per 2026-07-12, migration `20260712000000`):**
- **`ledger_read`** — satu policy tunggal untuk SELECT: `outlet_id IN (SELECT accessible_outlet_ids())`. Berlaku untuk SEMUA role. Role privileged (`admin`, `spv`, `kitchen`, `owner`, `admin_finance`, `admin_hr`) dapat akses semua outlet. `leader`/`korlap` lewat `staff_outlets`. `crew`/`kiosk`/dll lewat `outlet_staff.outlet_id` tunggal.
- **`ledger_insert`** — hanya bisa insert ke outlet sendiri (`outlet_staff.outlet_id`).
- **`ledger_service_insert`** — service_role bisa insert ke mana saja (untuk trigger/RPC).
- Jangan pakai `.single()` saat query `ledger_stok` — gunakan `.maybeSingle()` atau handle `null` agar tidak crash saat RLS memblokir atau data tidak ditemukan.

**View:** `ledger_transaksi_ringkas` — agregasi per transaksi (join ref_order_id/ref_opname_id/ref_shipment_id/ref_transfer_id). ⚠️ Sampai 2026-09-22 view ini **TIDAK** ikut RLS (dimiliki `postgres` tanpa `security_invoker` → anon & crew bisa membaca ledger semua outlet); ditutup migration `20260922170000` (`security_invoker = true`, anon dicabut). Pelajaran: view di atas tabel ber-RLS **wajib** `security_invoker = true`, kecuali memang sengaja definer — cek `pg_class.reloptions`, jangan percaya komentar. Daftar Ledger (`useLedgerTransaksiList`) kini memakai RPC `ledger_transaksi_page` (migration `20260922160000`, SECURITY INVOKER): hasil identik dengan view, tapi hanya mengagregasi jendela baris terbaru (~12 ms vs ~300 ms / 5 dtk dingin di outlet tersibuk).

**Riwayat migration:** Remote sering diverged (objek sudah ada tapi riwayat tak ter-stempel). Solusi: `migration repair --status applied/reverted` sebelum `db push`.

---

### 3. Outlet Model
**Canonical:** `outlet_staff` (1 row per user, `id` = auth.users.id). Bukan `outlet_users`; `profiles` (lama POS) kini VIEW kompat di atas `outlet_staff`. Role: admin, owner, spv, leader, kasir, crew, kiosk, kitchen, mitra, staff_pusat.

**Multi-outlet:** `leader`/`korlap` bisa membina beberapa outlet via tabel `staff_outlets` (many-to-many). `kasir`/`crew`/`kiosk`/`mitra` tetap 1 outlet (`outlet_staff.outlet_id`). `spv`/`admin`/`owner`/`kitchen`/`admin_finance`/`admin_hr` akses **semua outlet** via `accessible_outlet_ids()`. Helper ini adalah satu-satunya sumber scope untuk RLS — selalu gunakan ini, jangan hardcode outlet list. Detail jobdesk & matriks akses: `docs/ROLE-JOBDESK.md`.

**Role khusus:**
- `kitchen` — Staff Gudang Pusat/Dapur. **Akses SPV-level**: bisa lihat monitoring & ledger semua outlet (diperlukan untuk koordinasi distribusi bahan baku). Fisik berada di lokasi yang sama dengan Gudang Pusat, tetapi secara sistem tetap harus request bahan ke Gudang Pusat.
- `mitra` — partner/investor 1 outlet; read-only; lihat Owner Dashboard scope 1 outlet (server-enforced via `accessible_outlet_ids()` + scoped views).
- `staff_pusat` — staff kantor pusat; auto-assign ke outlet dummy "Kantor Pusat"; akses `absensi` app.
- `korlap` — koordinator lapangan; akses semua outlet **non-Bogor** (regional) via `accessible_outlet_ids()`. Bisa juga punya outlet spesifik via `staff_outlets`.

---

## Development Workflow

### Branching & PRs
- Feature branches: `feat/<feature-name>`
- Fixes: `fix/<issue-name>`
- Merge: PR + code review + merge commit (keep history clear)

### Database
- Migrations: `supabase/migrations/<timestamp>_<desc>.sql`
- Push: `supabase db push` (hati-hati riwayat diverged — `migration repair` dulu)
- Local: Gunakan Supabase local dev kalau tersedia

### Aplikasi pelanggan: Android & iOS WAJIB berubah bersamaan
Setiap perubahan perilaku `mobile/customer-app` (Kotlin) dikerjakan juga di `mobile/customer-ios-app` (SwiftUI) **di commit/PR yang sama**, termasuk uji padanannya. CI (`paritas-aplikasi-pelanggan`) menolak PR yang hanya menyentuh satu; pengecualian khas platform: satu baris diawali `[hanya-android]`/`[hanya-ios]` lalu alasannya. Rilis: naikkan nomor build kedua aplikasi, lalu "Versi minimum Android/iOS" di Pengaturan Aplikasi. Detail: `mobile/PARITAS.md`.

### Build & Test
- Type check: `yarn type-check` (root)
- Build: `yarn build` (root) atau `cd apps/stok && yarn build`
- No end-to-end tests yet; manual smoke tests via browser

---

## Next Features / Backlog

### 1. Monitoring-Live Detail Drill-Down (Priority)
**User story:** Dari papan monitoring-live, klik card outlet → detail page per outlet yang menampilkan actual stok breakdown per item (dengan ledger history).

**Route:** `/stok/monitoring-live/[outlet-id]`  
**Components:** DetailOutletMonitoring (TBD)  
**Data:** fetchItemDetail + ledger history  

### 2. Transfer Antar-Outlet Suggestion
Automated: outlet A surplus + outlet B kritis pada item sama → suggest transfer.

### 3. Waste & Shrinkage Dashboard
Laporan waste/rejected/opname negatif per outlet, per kategori, trends.

### 4. Promo POS di Aplikasi Pelanggan (kanal "Aplikasi")
Promo `outlet_promos` belum menjangkau aplikasi pelanggan: `retail-gateway` (katalog, `checkout/validate`, `orders`) hanya memakai `channel_prices.aplikasi` + voucher. Butuh: saklar kanal Aplikasi di editor promo; gateway menghitung harga promo dengan rumus kanal + `bulatkanHargaPromo` dan mencatat kuota; harga coret di Android & iOS (satu PR, rilis build). Keputusan owner dulu: promo boleh digabung voucher atau tidak. ([2026-12-11](docs/sesi/2026-12-11-harga-menu-per-channel-hpp-developer-promo-per-kanal-db-admin-dashboard-pos-kasir.md))

---

## Common Commands

```bash
# Root
yarn dev                    # Start all apps
yarn type-check            # Type check all workspaces
yarn build                 # Build all apps

# Stok app
cd apps/stok
yarn dev                   # http://localhost:3001
yarn build
yarn type-check

# Supabase
supabase db push           # Push local migrations to remote
supabase migration list    # Check migration status
supabase migration repair  # Fix diverged riwayat
```

---

---

## Apps Breakdown

### `apps/absensi` — Face Recognition + Attendance Kiosk (M1)
**Purpose:** Real-time attendance tracking dengan face recognition (1:N identification) + liveness detection. Kiosk mode di outlet, dashboard admin SPV/leader.

**Key components:**
- **Face enrollment** (`/dashboard/enroll`) — SPV/leader register crew wajah (3-angle capture: center, left, right)
- **Kiosk mode** (`/kiosk/[outlet_id]`) — crew clock in/out via face recognition + liveness challenge
- **Crew dashboard** (`/dashboard/kru`) — view personal attendance history
- **SPV/Leader dashboard** — manage staff, view attendance recap, checklist

**Alur pendaftaran crew:**
1. **Manajemen Kru** (`/dashboard/manajemen-kru`) — SPV/leader create akun crew baru
   - Input: nama, username, password sementara, role (crew/kasir/spv/leader)
   - Backend: call edge function `create-staff` → sign up di Supabase Auth + insert `outlet_staff` record
2. **Enrollment Wajah** (`/dashboard/enroll`) — Crew self-enroll atau SPV enroll crew
   - Consent: checkbox "Persetujuan UU PDP" (privacy consent, audit-tracked)
   - Capture: 3-angle autofocus (center facing → left turn → right turn)
   - Backend: average descriptor (face embedding) + upload ref photo to storage (`face-refs/{outlet_id}/{staff_id}.jpg`) + update `outlet_staff.face_descriptor` & `enrolled_at`
3. **Ready to Clock** — Crew bisa absen di kiosk

**Access control:**
- Enrollment page (`/dashboard/enroll`) — **SPV/Leader only** (role-based nav + layout redirect + **page-level guard** for defense-in-depth)
- Crew dashboard — crew view personal data only (RLS per `outlet_staff.outlet_id`)

**Face recognition tech:**
- Client-side: `@vladmandic/human` v3.3.6 (face.js) for detection + descriptor extraction
- Similarity: cosine similarity (dot product / L2 norm) with threshold 0.25
- Liveness: gesture detection (head turn, head up/down) to prevent photo spoofing

**Data model:**
- `outlet_staff`: added `face_descriptor` (float32[128]), `ref_photo_url`, `enrolled_at`, `consent_at`, `consent_by` columns
- Storage bucket: `face-refs/{outlet_id}/{staff_id}.jpg` (reference photo, access via RLS)

**Issues & fixes (Session 2026-06-22):**
- ✅ Fixed identify.ts return contract: now always returns object (never null), sentinel fallback {id:"unknown"} when no match
- ✅ Removed enrollment access risk: page-level role guard added to `/dashboard/enroll`
- ✅ Test precision improved: similarity assertions now ±0.005 tolerance (was too loose)
- ✅ Test env: changed from jsdom to node (pure math, no DOM needed)

**Next improvements (backlog):**
- [ ] Password generation: replace hardcoded "sukashawarma123" with random generation + force password change on first login
- [ ] Re-enrollment approval: SPV/leader approval workflow for crew wanting to update wajah
- [ ] Quality check on capture: blur/brightness detection before saving descriptor
- [ ] Reset enrollment: crew can retry if enrollment quality poor, permission-gated by leader
- [ ] Privacy audit trail: version policy hash, not just timestamp
- [ ] Email verification: optional on account create (for password reset capability)
- [ ] Onboarding: alert on dashboard if `enrolled_at` is null — "Face enrollment BELUM selesai"

---

## Deployment — VPS + Docker (Coolify)

**Status saat ini (dikoreksi 2026-11-11).** Produksi berjalan di **VPS berbasis Docker, di-orchestrate oleh Coolify**. **1 app = 1 Dockerfile** di `apps/<app>/Dockerfile`, multi-stage (`builder` → `runner`), tanpa `docker-compose.yml` di repo.

### ✅ Push ke `main` = deploy OTOMATIS (JANGAN tulis "perlu redeploy manual")
Image **tidak lagi** di-build oleh Coolify. Sejak pipeline GitHub Actions dipakai, alurnya:

1. **Pemicu:** `.github/workflows/deploy-<app>-coolify.yml`, `on: push: branches: [main]` — ada untuk **13 app** (absensi, admin, bot, distribusi, finance, hr, inventori, manager, marcom, portal, pos, stok, sukashawarma). Tersedia juga `workflow_dispatch` untuk manual.
2. **Build di runner GitHub** (`docker/build-push-action`, cache `type=gha`), lalu **push ke GHCR**: `ghcr.io/dev-sukashawarma/digitalisasi-ss-project/<app>`, tag `latest` + `sha-<short>`.
3. **Trigger Coolify lewat REST API** (`POST https://coolify.sukashawarma.tech/api/v1/deploy?uuid=<uuid-app>`, header `Authorization: Bearer $COOLIFY_API_TOKEN`) → Coolify **pull image** & restart container. Langkah ini `continue-on-error: true`, jadi workflow bisa "sukses" walau trigger-nya gagal — kalau app tak ikut berubah, cek langkah ini dulu.
4. **Smoke test** otomatis: probe URL live sampai 8× (HTTP 200/302/307/401 = sehat).

⚠️ **Tiap workflow punya path filter**, jadi yang ter-deploy hanya app yang berkasnya benar-benar berubah:
`apps/<app>/**` + `packages/auth|design-system|realtime|offline-queue/**` (+ `hr-rumus` untuk admin) + `package.json` + `yarn.lock` + berkas workflow-nya sendiri.
Konsekuensi: menyentuh `apps/finance` saja **tidak** men-deploy `manager`; sebaliknya menyentuh **`package.json`/`yarn.lock` root men-deploy SEMUA app**.

⚠️ **`NEXT_PUBLIC_*` kini datang dari GitHub Secrets** (di-kirim sebagai `--build-arg` oleh workflow, dengan nilai fallback literal di dalam berkas workflow), **bukan** dari panel Coolify. Secret **server-only** tetap dari env runtime di panel Coolify. Jadi kalau mengganti nilai `NEXT_PUBLIC_*`, ubah di **GitHub Secrets** — mengubahnya di panel Coolify saja tidak berpengaruh pada bundle.

`gh` CLI **tidak terpasang** di mesin dev ini, jadi status run tak bisa dicek dari terminal — buka tab Actions di GitHub.

Yang **tetap manual** dan tidak ikut otomatis: **migration database**, **rilis APK native**, dan **menambah env var baru** di panel Coolify.

### Struktur Dockerfile (pola wajib, semua 9 app)
1. **Stage `builder`** (`FROM node:24-bookworm-slim AS builder`) — copy manifest (`package.json` root + tiap `packages/*/package.json` + `apps/<app>/package.json`) dulu untuk cache layer, baru `yarn install --frozen-lockfile`, baru copy source penuh, baru `NEXT_TURBOPACK=0 yarn workspace <name> build`.
2. **Stage `runner`** (`FROM node:24-bookworm-slim AS runner`, fresh environment) — copy hasil build (`node_modules`, `.next`, `public`, `package.json`) dari `builder`, `CMD ["npx","next","start",...]`.

### ⚠️ Gotcha kritikal #1 — secret server-only hilang di runtime (WAJIB re-declare di stage runner)
`NEXT_PUBLIC_*` aman karena di-inline webpack ke bundle saat build. Tapi secret server-only (`SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_ACCESS_TOKEN`, `CRON_SECRET`, `GUDANG_MAGIC_TOKEN`, `ORDER_ONLINE_*`, `FIREBASE_SERVICE_ACCOUNT`, dll) dibaca `process.env` di **RUNTIME** oleh Server Action/Route Handler/middleware — Docker **tidak** membawa `ARG`/`ENV` lintas stage (`FROM ... AS runner` = environment baru). **Setiap secret server-only WAJIB di-`ARG`+`ENV` ulang di stage `runner`, bukan cuma `builder`.** (Root cause insiden "supabaseKey is required" 2026-08-13, fix commit `4778ca5e` di semua 9 Dockerfile.) Kalau nambah secret baru ke suatu app: cek `apps/<app>/Dockerfile` stage runner, dan pastikan Coolify panel app itu juga sudah declare var-nya (build-arg tak jalan kalau Coolify tak tahu nama var-nya).

### ⚠️ Gotcha kritikal #2 — BuildKit cache mount korup di build konkuren
`RUN --mount=type=cache,target=...` tanpa `id` eksplisit → default id = target path → **semua app berbagi satu cache** kalau dibuild bersamaan (umum di Coolify saat beberapa app di-redeploy berdekatan) → `EBUSY`/`ENOENT` saat extract tarball yarn. **Fix:** semua 9 Dockerfile pakai `--mount=type=cache,id=yarn-cache-v3,sharing=locked,target=/usr/local/share/.cache/yarn/v6` — `id` eksplisit + `sharing=locked` men-serialize akses antar build konkuren. Kalau muncul lagi (`v3` korup), naikkan ke `v4` dst — jangan cuma retry, cache yang sudah korup tak akan pulih sendiri.

ℹ️ Gejalanya lahir di era build-di-Coolify (beberapa app di-build berdekatan di satu mesin). Sejak build pindah ke runner GitHub dengan `cache-from/to: type=gha`, gejala ini belum terlihat lagi — tapi `id` eksplisit + `sharing=locked` **tetap dipertahankan**, murah dan tak ada ruginya.

### ⚠️ Gotcha kritikal #3 — phantom dependency: lolos lokal, gagal di Docker
Tiap `apps/*/Dockerfile` hanya `COPY` manifest app itu sendiri + `packages/*` — app lain TIDAK ikut. Kalau suatu file import package yang **tak dideklarasikan** di `package.json` app itu sendiri (cuma "kebetulan" ada di `node_modules` root karena workspace lain mendeklarasikannya, ter-hoist oleh yarn), build lokal (`yarn build` di root monorepo) **selalu lolos**, tapi Docker (`COPY` scoped) **gagal** `Module not found` — kasus nyata: `date-fns` (fixed 2026-08-12), `react-countup` di `apps/finance/src/app/pembelian/*` yang di-port dari `admin-dashboard` tanpa ikut nambah dependency-nya (fixed 2026-08-14, commit `4dd7bb5e`). **Cara diagnosis cepat:** `mv node_modules/<pkg> /tmp/` lalu `yarn build` lokal — kalau daftar file yang gagal sama persis dengan log Coolify, itu penyebabnya. Log Coolify sering meredact baris yang gagal, cuma tampilkan baris konteks — jangan asumsikan baris pertama yang terlihat itu penyebabnya.

### Menambah dependency baru ke satu app (root pakai yarn classic, JANGAN `yarn install` polos)
Root punya workspace `"SUKASHAWARMA"` (astro-based, tak terkait app Next.js manapun) yang `yarn.lock`-nya **sudah divergen dari `package.json`-nya**. Yarn classic (v1) selalu resolve SEMUA workspace bersamaan — `yarn install` atau `yarn workspace <app> add <pkg>` polos di root akan menyeret ribuan baris tak terkait (Astro compiler, esbuild binaries, dst) ke `yarn.lock`, mengotori diff.
1. Tambah entry manual ke `package.json` app yang dituju.
2. **Cek dulu apakah package+range yang sama PERSIS sudah resolved** di `yarn.lock` (yarn classic mengelompokkan entry berdasar string range literal, bukan lokasi package.json) — `grep -n "^<pkg>@<range>:" yarn.lock`. Kalau sudah ada (mis. app lain sudah pakai range yang sama), **tidak perlu ubah `yarn.lock` sama sekali**.
3. Kalau belum ada, gunakan range yang PERSIS sama dengan yang sudah ada untuk paket serupa bila memungkinkan, atau terima bahwa `yarn install --ignore-engines` root akan menarik drift `SUKASHAWARMA` — pisahkan commit lockfile-nya, atau tolerir diff besar (bukan bug, itu utang teknis workspace lain).
4. **Selalu verifikasi** sebelum commit: `git diff --stat yarn.lock` harus 0/kecil untuk dependency-satu-baris; `yarn install --frozen-lockfile --ignore-engines` di root harus lolos tanpa menulis ulang lockfile.

### Env var checklist per app (server-only, WAJIB di-set di panel Coolify + Dockerfile runner stage)
| App | Secret server-only |
|---|---|
| stok, distribusi, absensi, finance, owner-dashboard | `SUPABASE_SERVICE_ROLE_KEY` |
| admin-dashboard | + `CRON_SECRET`, `GUDANG_MAGIC_TOKEN`, `ORDER_ONLINE_*` |
| portal | + `SUPABASE_JWT_SECRET`, `GUDANG_MAGIC_TOKEN` |
| pos-kasir | + `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `ORDER_*_SECRET` |
| manager | + `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_ID`, `SUPABASE_URL`, `FIREBASE_SERVICE_ACCOUNT` |

**Kalau muncul error "X is required"/"X is undefined" di produksi tapi kode lokal jalan normal:** curigai dulu apakah var itu benar ADA di panel Coolify app tsb (migrasi cPanel→VPS tidak otomatis bawa env var lama — beberapa app sempat lupa di-set sama sekali, bukan cuma kasus salah value).

### Setelah redeploy: "Server Action ... was not found on the server"
**Bukan bug.** ID Server Action Next.js di-generate ulang tiap build; tab browser yang sudah kebuka SEBELUM redeploy masih pegang referensi ID lama. Fix: hard refresh / tutup-buka ulang tab, bukan investigasi kode.

### Status app (live setelah merge ke `main`)
**Kode yang sudah masuk `main` akan live sendiri** lewat pipeline di atas — tidak perlu trigger manual.

⚠️ Entri log sesi lama (`docs/sesi/`) yang bertanda **"⚠️ Perlu redeploy"** adalah **warisan era lama** (saat Coolify yang mem-build dan harus di-trigger tangan). Jangan dibaca sebagai tunggakan, dan **jangan tulis penanda itu lagi di entri baru**. Yang masih layak dicatat sebagai tunggakan hanya: migration DB yang belum di-apply, rilis APK native, env var baru di panel Coolify, dan pekerjaan yang masih di branch (belum merge ke `main`).

---

## Deployment (LAMA/SUPERSEDED) — cPanel + CloudLinux Node Selector + LiteSpeed

⚠️ **Riwayat.** Produksi sudah pindah ke VPS+Docker+Coolify (section di atas). Section ini disimpan untuk konteks historis/rollback darurat saja — jangan ikuti langkah di bawah untuk deploy baru.

Server produksi: shared hosting **connectindo** (`grace`, IP publik **103.77.106.237**, NS connectindo.net), LiteSpeed + CloudLinux Node Selector. Dipilih shared server Indonesia demi **latency** (Vercel kena limit redeploy). **1 subdomain = 1 Node app.**

### Status
- ✅ `distribusi.sukashawarma.com` — LIVE (2026-06-12)
- ✅ `stok.sukashawarma.com` — LIVE (2026-06-19)
- ✅ `absensi.sukashawarma.com` — LIVE

### Prasyarat (sekali setup)
- Monorepo di-`git clone` ke `/home/sukashaw/suka-app` (repo public: `github.com/dev-sukashawarma/DIGITALISASI-SS-PROJECT`).
- **node/npm asli** (bypass wrapper CloudLinux): `/opt/alt/alt-nodejs24/root/usr/bin/node` + `/opt/alt/alt-nodejs24/root/usr/lib/node_modules/npm/bin/npm-cli.js`.

### Langkah deploy per app
1. cPanel → buat **Subdomain** (docroot otomatis `/home/sukashaw/<sub>.sukashawarma.com`, di home level — normal di host ini).
2. cPanel → **Setup Node.js App**: Node `24.15.0`, mode `Production`, app root = subdomain folder, startup file `server.cjs`. JANGAN tambah env `NODE_ENV` manual (mode Production sudah set; manual bikin duplikat korup).
3. Upload `apps/<app>/.env.local` ke `suka-app/apps/<app>/` via FileZilla (berisi service role keys — jangan echo di terminal).
4. Install deps (bypass wrapper, pakai `.npmrc` nested default — JANGAN override hoisted):
   ```bash
   cd /home/sukashaw/suka-app && /opt/alt/alt-nodejs24/root/usr/bin/node /opt/alt/alt-nodejs24/root/usr/lib/node_modules/npm/bin/npm-cli.js install
   ```
5. Build app:
   ```bash
   cd /home/sukashaw/suka-app/apps/<app> && /opt/alt/alt-nodejs24/root/usr/bin/node /opt/alt/alt-nodejs24/root/usr/lib/node_modules/npm/bin/npm-cli.js run build
   ```
6. Buat `server.cjs` di **docroot subdomain** (CommonJS, absolute-path ke build — hindari konflik node_modules symlink CloudLinux):
   ```js
   const { createServer } = require('http');
   const appDir = '/home/sukashaw/suka-app/apps/<app>';
   process.chdir(appDir);
   const next = require(appDir + '/node_modules/next');
   const app = next({ dev: false, dir: appDir });
   const handle = app.getRequestHandler();
   app.prepare().then(() => createServer((req, res) => handle(req, res)).listen(process.env.PORT || 3000));
   ```
7. Panel Node app: startup file `server.cjs`, env `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`, **SAVE → RESTART**.
8. DNS: cek `dig +short <sub>.sukashawarma.com @dns1.connectindo.net`. Kalau kosong, tambah A record `<sub>` → `103.77.106.237` di cPanel **Zone Editor** (kadang tidak auto-dibuat).

### Gotcha penting
- **TEST via IP publik, BUKAN `127.0.0.1`** — loopback di server ini SELALU balik cPanel defaultwebpage (false negative). Pakai: `curl -sk --resolve <domain>:443:103.77.106.237 https://<domain>/`. Passenger spawn on-demand → `ps` kosong saat idle itu normal.
- **`type: module`** di package.json → startup HARUS `.cjs` (bukan `.js`).
- **Type error build** (Next 16 ketat) → `next.config.js`: `typescript.ignoreBuildErrors: true`. Key `eslint` tidak didukung Next 16. ⚠️ Edit `next.config.js` di server ke-overwrite saat `git pull` — fix permanen harus commit ke repo.
- **`@suka/*` 404 ke registry** = wrapper npm CloudLinux membajak node_modules ke venv. Selalu pakai npm asli `/opt/alt/...`.

---

## Notes

- **Monitoring-live design rationale:** Papan TV lebar perlu readability & speed (3 detik ditangkap), bukan density informasi maksimal. Sidebar feed dihapus → detail page. Top-3 & Kitchen highlight SPOF & prioritas.
- **RLS complexity:** View definer adalah solusi agar SPV lihat semua outlet. Hindari query langsung ke `ledger_stok` / `stok_balance` untuk cross-outlet reports.
- **Data freshness:** Last updated timestamp per outlet di monitoring_view_spv; papan warning kalau data >15 mnt (deprecated fitur, cek ulang kalau dipakai).

---

## Aturan & Gotcha Lintas Sesi (WAJIB dibaca sebelum mengubah DB, stok, atau laporan uang)

Diringkas dari log sesi (`docs/sesi/`). Tiap butir masih berlaku per 2026-12-09; tautan = asal-usul & detailnya.

### Database & migration
- **DB produksi dipakai bersama; dev lain push migration paralel.** Jangan `db push` polos, jangan `migration repair` pada versi milik orang lain. Kebenaran = katalog DB (`pg_get_functiondef`, `prosecdef`, `pg_class.reloptions`, `SELECT` ke `schema_migrations` sesudah apply), bukan `migration list` atau exit code.
- **Ranjau timestamp 2030.** Migration `2030…` jalan paling akhir saat replay dan menimpa fix bertanggal wajar. Sebelum `CREATE OR REPLACE` fungsi apa pun: `grep -rn "<nama_fungsi>" supabase/migrations/`. Lint CI menolak timestamp >2 hari ke depan; cek bentrok timestamp: `ls supabase/migrations | cut -c1-14 | sort | uniq -d`. ([2026-07-21](docs/sesi/2026-07-21-bug-hunt-pos-kasir-8-temuan-4-diperbaiki.md))
- **`CREATE OR REPLACE FUNCTION` diam-diam membuang `SET` yang dulu ditambah lewat `ALTER`** — dan tak mengeluh bila badan fungsi kehilangan blok penting. Fungsi panjang: patch terarah (`pg_get_functiondef` + replace + asersi), jangan salin ulang. Wajib dipertahankan:
  - `get_owner_dashboard_summary` → `SET plan_cache_mode = force_custom_plan` (tanpanya timeout 8 dtk) + `type <> 'rab'`.
  - `get_mitra_roi` → `type <> 'rab'` (uji `supabase/verifikasi/kategori_rab/t2_kas_kecil.sql`).
  - `ledger_stamp_saldo` → salin dari `20261204170000`, bukan dari berkas 2030.
  - `menu_hpp_pada` → JANGAN diberi `SET search_path` (memblokir inlining, ringkasan mitra jadi timeout); jalankan `supabase/verifikasi/riwayat_hpp/t1–t4` setelah mengubahnya.
- **View di atas tabel ber-RLS wajib `security_invoker = true`.** Tabel baru: `REVOKE ALL … FROM anon, authenticated` eksplisit (default privileges memberi ALL). Trigger yang menulis tabel tanpa policy INSERT wajib `SECURITY DEFINER SET search_path = public`.
- **Di dalam `SECURITY DEFINER`, `current_user` = pemilik fungsi** — cek peran lewat `auth.uid()`. `array_agg(x ORDER BY 1)` tidak mengurutkan (1 = konstanta). `NOT IN (subquery)` rapuh terhadap NULL → `NOT EXISTS`.
- **PostgREST membatasi 1.000 baris** — `.limit()` klien tak bisa melewatinya. Paginasi `.range()` + `ORDER BY` unik, atau tandai hasil "terpotong". Hook omzet: pakai `useSalesDaily` (berpaginasi), bukan `useSalesHourlyRaw`.
- **Menguji fungsi ber-scope sebagai `postgres` tanpa `request.jwt.claims` mengembalikan 0** → asersi baseline gagal palsu. Pasang klaim sebelum mengukur "sebelum".
- Konektor `mcp__supabase__execute_sql` menolak otomatis SQL ber-`DELETE`/`DROP` (juga `apply_migration`); konektor `5f2e798c` jalan setelah user menyetujui. Tanpa konektor itu: `ALTER POLICY` dan `CREATE OR REPLACE TRIGGER` lolos.

### Akses & keamanan
- **`'use server'` = endpoint POST publik.** Guard halaman/middleware tidak melindunginya. Setiap Server Action yang memakai service role WAJIB cek peran + status aktif di dalamnya (pola `requireOpnameApprover`), dan TIDAK boleh menerima cakupan/outlet yang boleh dibaca sebagai argumen. ([2026-07-20](docs/sesi/2026-07-20-bug-hunt-lintas-app-lubang-otorisasi-server-action-apps-stok-apps-admi.md))
- **Jangan re-export TIPE dari berkas `'use server'`** — Turbopack menjadikannya nilai runtime → `ReferenceError` saat modul dimuat (tsc & build tetap lolos).
- **`accessible_outlet_ids()` memberi hak TULIS, bukan cuma baca** — menambah role ke sana membuka ±27 policy tulis (insiden driver, [2026-10-27](docs/sesi/2026-10-27-pelacakan-driver-distribusi-db-apps-distribusi-native-superapp.md)). Fungsi ini (dan `has_all_outlets_access()`) juga mengakui `service_role`. Untuk agregasi laporan pakai `outlet_ids_terhitung()`.
- **Kiriman uang petty cash ke outlet BUKAN pengeluaran.** Modal awal outlet baru lewat RPC `finance_kirim_modal_awal_petty_cash` (tombol "Kirim Modal Awal" di finance); top-up berikutnya lewat pengajuan leader. DB menolak baris `expenses` "petty cash …" ber-rekening (dulu membuat RAB terhitung dua kali). ([2026-12-10](docs/sesi/2026-12-10-modal-awal-petty-cash-outlet-baru-db-finance.md))
- **Izin gaji = `can_read_payroll()`/`can_write_payroll()`** + `outlet_staff.boleh_lihat_gaji` untuk `admin_hr` (Indra ya, Gian tidak); jangan menambah role ke daftar gaji tanpa melewati fungsi ini. `staff_financials` ikut dikunci. ([2026-12-11](docs/sesi/2026-12-11-entitas-pt-payroll-db-hr-finance.md))
- **Gaji dicairkan dua termin: gaji tgl 1, bonus tgl 3** (owner 18 Des 2026), lewat payroll bank di luar sistem. Termin bonus = kolom `payroll_records.bonus` (bonus penjualan + reward absensi + lembur); potongan dari gaji dulu, kekurangannya memotong bonus. HR finalisasi dua tahap (`status='finalized'` = gaji terkunci + `gaji_neto` dibekukan; `bonus_status='final'` = bonus terkunci); trigger `payroll_records_dua_termin` menghitung `total_salary = greatest(0, gaji_neto + bonus)` dan menurunkan `payment_status` dari `gaji_/bonus_payment_status` — jangan tulis `payment_status` langsung. Cairkan hanya lewat `cairkan_payroll` (1 batch `payroll_pencairan` = 1 `cash_transaction`, **langsung `paid` tanpa approval** — dicatat setelah payroll bank terkirim, sumber dana hanya Rekening Utama (bank), saldo boleh minus; salah catat → `batalkan_pencairan_payroll` dengan alasan, migration `20261218150000` + `20261218160000`); `disburse_payroll` sudah mati. Finance tidak punya layar approve `cash_transaction` `pending_approval`. Rumus termin juga di `terminPayroll.ts` finance & HR (tes paritas). ([2026-12-18](docs/sesi/2026-12-18-pencairan-gaji-bonus-dua-termin-db-hr-finance.md))
- **Pencatat uang = `kas_pencatat_ok()`**, JANGAN `is_finance()` (memuat spv/leader/area_manager/purchasing).
- **Policy `USING(true)` masih terbuka** di banyak tabel (`payroll_records`, `bahan_baku`, `menu_outlet_prices`, `cash_advances`, `global_settings`, `ecommerce_*`, …) — jangan mengandalkan RLS tabel-tabel itu. Tutup satu tabel satu migration + kontrol positif. ([2026-09-10](docs/sesi/2026-09-10-sapuan-rls-lintas-tabel-pola-using-true-masih-luas.md))

### Stok
- **Semua perubahan stok WAJIB lewat `ledger_stok`** (`adjustment`/`terima_kiriman`/`opname_selisih`) — jangan `UPDATE`/`INSERT` `stok_balance`. Koreksi wajib idempoten (delta = target − saldo live).
- **Skala baris berbeda (`saldo_is_gram`)** — jangan bandingkan/jumlah angka ledger atau opname tanpa cek skala; penulis ledger baru wajib scale-aware.
- **Mengubah `satuan`/faktor bahan → pakai tombol Ganti Satuan**, jangan UPDATE manual; dokumen in-flight (SJ `dikirim`/`draft`, PO, permintaan) menyimpan qty satuan besar dan akan salah lipat.
- **Menonaktifkan bahan TIDAK menghentikan potongan BOM** (`trg_process_bom_stok` tak menyaring `is_active`) — pindahkan baris resepnya. Sebelum menonaktifkan/menggabung bahan, sisir SJ `dikirim` yang memuatnya.
- **Harga master per satuan besar; pembagi kanonik `kemasan_qty`.** Harga master diturunkan dari katalog vendor (tulis hanya lewat RPC `simpan_*`), tidak diketik.
- **Vendor bukan identitas barang** — pecah bahan hanya bila isi satuan-beli antar vendor berbeda; nama pecahan ikut spesifikasi, bukan merek.
- **Order impor (`external_order_id IS NOT NULL`) tidak boleh memotong BOM.** Penjualan Pawoon Jan–Jun 2026 = ringkasan harian `PAWOON-RINGKAS-*` (1 order per outlet × hari × channel); Food Apps Pawoon = `channel='food_apps'` (aplikasinya tak diketahui — jangan dilabeli GrabFood dll.); menu `… (Arsip Pawoon)` jangan diaktifkan/dihapus. ([2026-12-21](docs/sesi/2026-12-21-inject-pawoon-januari-juni-2026.md))
- **Inbound/Outbound = perpindahan antar lokasi + PO vendor Gudang Pusat** (SJ gudang↔outlet, mutasi outlet↔outlet, dan sejak 21 Des 2026 `pembelian_supplier` sebagai IN: ber-`ref_po_id` = `vendor_po` (PO Gudang Pusat), tanpa PO = `vendor_langsung` (sayur drop-ship ke outlet)): view `inbound_outbound_feed` memuat `transfer_keluar`/`transfer_masuk`/`terima_kiriman`/`pembelian_supplier`; void/adjustment TIDAK masuk. Definisi terbaru di `20261221140000`, tapi migration 2030 (`20300121`, `20300124`) menimpanya saat replay dari nol. ([2026-12-17](docs/sesi/2026-12-17-inbound-outbound-hanya-antar-lokasi-db-stok.md))
- **Waste pembatalan hanya untuk makanan jadi yang dibatalkan ojol/Food Apps/pelanggan; salah input/input dobel TIDAK PERNAH waste** (owner 18 Des 2026). POS native v1.3.45 memaksa kasir memilih sebab (tag `[Salah Input]`); `process_void_request` menulis `[Diubah AM: …]` bila penyetuju mengubah pilihan kasir. Waste susulan setelah opname: INSERT laporan dengan `created_at` = jam void agar `sync_waste_ledger` menilainya terserap opname (kalau tidak, stok terpotong dua kali); jangan REJECT waste APPROVED lama (trigger mengembalikan stok hari ini). ([2026-12-18](docs/sesi/2026-12-18-pembatalan-sebab-waste-void-db-pos-native-stok.md))
- **Promo POS punya kanal:** `outlet_promos.apply_to_offline` (kasir/kiosk) + saklar per Food App `apply_to_gofood`/`apply_to_grabfood`/`apply_to_shopeefood`/`apply_to_tiktok_go` (NULL = ikut `apply_to_food_apps`, yang kini berarti "minimal satu Food App menyala"). Jalur baru yang menghitung harga atau mencatat promo terpakai WAJIB menyaring dengan `promoBerlakuDiKanal()` (pos-kasir `lib/promo-calculator.ts`) sebelum menghitung kuota. Diskon dihitung dari harga channel (`resolveBasePrice`), lalu dibulatkan ke atas bila `pembulatan_harga` diisi — rumus `bulatkanHargaPromo` ada di pos-kasir & admin-dashboard, ubah keduanya. Sejak 12 Des 2026 tiap Food App boleh punya pembulatan sendiri (`pembulatan_per_kanal` jsonb, kunci `gofood`/`grabfood`/`shopeefood`/`tiktok_go`, 0 = tidak dibulatkan; kunci kosong = ikut `pembulatan_harga`; Kasir Toko & Website selalu `pembulatan_harga`). Pemilih kanalnya ada di 3 tempat: `pembulatanUntukKanal` (pos-kasir), `pembulatanKanal` (admin `lib/hargaPromoPerKanal.ts`), `Promo.roundingFor` (POS native, sejak v1.3.40). **Kuota Buy X Get Y dihitung per PCS hadiah** (sejak 12 Des 2026, `apply_buy_x_get_y_redemption` menambah `v_reward_total`, bukan +1 per struk) dan KETAT untuk order online; order antrean offline (`is_offline_sync` atau tiba >2 menit setelah dibuat) tetap diterima walau lewat kuota supaya penjualan tidak hilang. POS native memangkas hadiah ke sisa kuota (`BuyOneGetOneRules.capRewardToQuota`). **Pemicu B1G1 kelipatan = kategori berisi "shawarma", "Suka Suka" (termasuk Suka Sosis), dan "Chick N Chips"** (sejak 12 Des 2026) — aturan ini ada di 4 tempat, ubah bersamaan: DB `is_main_shawarma_menu_item` (dipakai `apply_buy_x_get_y_redemption`), admin `lib/promoEligibility.ts` `isMainShawarmaMenu`, marcom `menu/promo/actions.ts` `isMainShawarma`, native `BuyOneGetOneRules.isMainShawarmaMenu`; lalu hitung ulang `excluded_menu_item_ids` promo global yang sudah tersimpan (native memeriksa daftar itu lebih dulu). Kuota yang dipakai order void tidak kembali. Fungsi itu juga ada di berkas 2030 — patch terarah, jangan salin ulang. Promo semua menu B1G1 tidak memotong harga unit (kasir web & native melewatinya di jalur harga). Satu outlet = satu baris per (scope, menu): jangan memecah promo per aplikasi lewat SQL — pakai `pembulatan_per_kanal`. **Sejak 11 Des 2026 order Food Apps dicatat dengan harga SETELAH promo POS** (`total_amount` terpotong, potongan di `discount_amount`); `promo_subsidy` hanya subsidi aplikasi dan tidak memotong `total_amount`. Layar kasir: Total = `total_amount − promo_subsidy` (= tagihan aplikasi). Order Food Apps sebelum tanggal itu tercatat harga normal (native: potongan promo tercampur di `promo_subsidy`). ([2026-12-11](docs/sesi/2026-12-11-harga-menu-per-channel-hpp-developer-promo-per-kanal-db-admin-dashboard-pos-kasir.md))
- **Kelengkapan PO bertoleransi 0,0005 satuan besar** (drift konversi Roll→Dus): `verifikasi_terima_po` (DB) dan `TOLERANSI_QTY_PO` (`apps/stok/src/lib/stok/progressPo.ts`) — ubah bersamaan. ([2026-12-21](docs/sesi/2026-12-21-inbound-vendor-po-toleransi-pembulatan-db-stok.md))
- **Harga bahan untuk HPP = master `bahan_baku_harga`**, bukan `bahan_baku_sku` (harga SKU tidak ikut diperbarui).

### Laporan & uang
- **PT pemberi kerja = `outlet_staff.entitas_id`** (SPB/AKBAR/BARMEN; 1 karyawan 1 PT). `payroll_allocations` diisi trigger — jangan ditulis dari app. Nama entitas SPB dikunci (dibaca literal di finance/admin). Pencairan gaji dari rekening SS & kasbon hanya untuk SPB. ([2026-12-11](docs/sesi/2026-12-11-entitas-pt-payroll-db-hr-finance.md))
- **Outlet tes dikenali `outlets.type = 'test'`**, bukan nama atau `is_active`. Outlet Persiapan: saring `status <> 'pending'` (BUKAN `= 'active'` — laporan lama butuh outlet tutup). `type = 'office'` memuat Gudang Pusat (gudang sungguhan) — jangan disaring per-type. Setiap app punya query outlet sendiri; memperbaiki satu tidak memperbaiki yang lain.
- **`orders.total_amount` sudah net** — jangan dikurangi diskon lagi.
- **`orders.sales_source` order Food Apps/TikTok GO diturunkan dari `channel`** oleh trigger `trg_a_orders_sales_source_dari_channel` (sejak 11 Des 2026; POS native tak pernah mengirim `sales_source` sehingga 63 ribu order lama tercatat `'pos'`, di-backfill job cron `backfill-sales-source-dari-channel` dini hari, menghapus jadwalnya sendiri setelah habis). Laporan omzet tetap wajib resolve `channel` lebih dulu (`resolveOrderSource`); `'online'`/`'app'`/`*_shop` tidak ditimpa trigger.
- **HPP mitra = HPP + overhead pusat 10% sejak 1 Des 2026** (= kolom OVERHEAD COST Excel SS COGS v2.3 = `hpp_override`, ×1,00) untuk semua mitra; overhead pusat 10% (HPP + OPEX − HPP murni ÷1,10) tetap margin pasokan pusat (pola Oktober). Sebut "HPP + overhead pusat 10%", bukan "HPP mitra = HPP pusat" (permintaan owner 15 Des). Nov ×1,12; Okt ×1,00 kecuali Cileungsi ×1,10; sebelum Okt ×1,10. Overhead COGS 2% hanya ada di angka closing November. Konstanta diduplikasi di ±14 berkas 6 app + 2 fungsi DB (`get_mitra_item_hpp`, `get_owner_dashboard_summary`) — ubah semuanya bersamaan; penjaga `apps/admin-dashboard/src/lib/hpp/markupMitra.parity.test.ts`. ([2026-11-25](docs/sesi/2026-11-25-markup-hpp-mitra-15-12-db-6-app.md), [2026-12-15](docs/sesi/2026-12-15-hpp-mitra-sama-pusat-desember.md))
- **HPP dibaca per tanggal order** (`menu_hpp_riwayat`, per kunci). Ubah HPP hanya lewat RPC `ubah_hpp_menu`. HPP SS Online (`channel_hpp`) hanya untuk Shopee toko & TikTok Shop — ShopeeFood/TikTok GO memakai `hpp_override`.
- **Fee manajemen outlet belum BEP = tarif kontrak** `mitra_investments.management_fee` (Condet & Sukmajaya 5%; kosong/0 → 3%), sejak 10 Des 2026. Dua tempat: `resolveMitraPolicy` (4 salinan `mitraPolicy.ts`) + `get_mitra_roi()` di DB. Pembebasan fee per bulan (`FEE_MANAJEMEN_DIBEBASKAN`) hanya ada di TS — `get_mitra_roi` tidak mengenalnya.
- **Rugi mitra akhir bulan DITANGGUHKAN** (owner 10 Des 2026): bagi hasil mitra 0, penyesuaian bisa dari pos mana saja dan menunggu persetujuan manajemen — jangan dibuat rumus otomatis. Laba Rugi Mitra menampilkannya lewat `rugiDitangguhkan` (net profit tetap minus apa adanya). Alokasi gaji regional manager & stock controller = semua outlet operasional (timeline harian); area manager = outlet binaannya.
- **Rumus Laba Rugi satu sumber: `apps/admin-dashboard/src/lib/labaRugi/hitung.ts`** — layar & alat MCP memanggilnya; ubah di sana, bukan di layar.
- **Angka closing (Agustus/September/Oktober/November 2026) sengaja berbeda dari hitungan live** — jangan "diperbaiki" agar cocok.
- **Berkas kembar antar app dijaga tes paritas** — ubah sumbernya lalu salin: Buku Kas OPEX admin↔finance (`opex.parity.test.ts`), Rangkuman Penjualan admin → finance & HR (`rangkumanPenjualan.parity.test.ts`), `statusKasbon.ts` HR↔admin, Laba Rugi admin → manager `lib/laba-rugi/**` (`labaRugi.parity.test.ts`; CI kini juga menjalankan tes HR & manager). Belum dijaga tes: `pettyCash/tahap.ts` (finance/admin/manager), salinan `lib/persediaan` & `lib/kas` di admin.
- **RAB (`type = 'rab'`) tidak pernah dihitung OPEX/laba.** Naikkan `batas_closing_opex()` (DB) dan `BATAS_CLOSING_RAB` (4 salinan: `lib/pengeluaran/rab.ts` admin & finance, `lib/laba-rugi/pengeluaran/rab.ts` manager & marcom) setiap closing bulan baru. Sinkron apa pun ke `expenses` tidak boleh menulis `cash_location_id`.
- **Jangan DELETE `menu_items` / `outlets` yang punya riwayat** — FK meng-CASCADE riwayat HPP, paket, ledger, order. Nonaktifkan, atau pakai wizard Penutupan/Pembatalan outlet.
- **Form yang tidak mengelola sebuah kolom jangan menulis nilai bawaannya saat UPDATE** (insiden `is_package` tertimpa marcom).
- **Cache laporan admin-dashboard tahan redeploy** — jalur baru yang mengubah penjualan tanggal lampau wajib `bumpDayGenerations(dates)`; ubah bentuk hasil tanpa menyentuh fungsi yang di-fingerprint → naikkan versi kunci cache.

### Alat kerja
- **Otomasi repo bisa memindah branch, meng-commit, dan mem-push di tengah sesi.** Cek `git branch --show-current` sebelum commit; jangan percaya judul commit otomatis sebagai jejak audit.
- **Jangan jalankan `yarn` di worktree yang `node_modules`-nya junction** ke repo utama (memangkas paket). `npx` rusak di repo ini → pakai `./node_modules/.bin/<tool>`. Build di worktree: `next build --webpack`.
- Jangan jalankan install paralel (yarn & pnpm berbarengan merusak `node_modules`).

---

## Log Perubahan & Sesi

Tiga lapis catatan, masing-masing satu tugas:

| Berkas | Isi | Cara mengisi |
|---|---|---|
| [CHANGELOG.md](CHANGELOG.md) | Semua perubahan `feat`/`fix`/`perf`, per bulan & per app | **Otomatis** dari pesan commit: `python scripts/changelog/bangkitkan_changelog.py` |
| `docs/sesi/<tanggal>-<topik>.md` | Konteks sesi: keputusan owner, migration (applied/belum), gotcha, sisa pekerjaan | Tulis manual, satu berkas per sesi |
| `CLAUDE.md` (berkas ini) | Aturan & gotcha yang **masih berlaku** + indeks sesi di bawah | Hanya saat ada aturan baru yang mengikat |

**Aturan:**
- Pesan commit wajib conventional: `feat(<app>): …`, `fix(<app>): …`, `perf(<app>): …` — `<app>` = nama folder di `apps/` (atau `db` untuk migration). Commit di luar pola itu tidak masuk CHANGELOG.
- Setelah merge ke `main`, jalankan ulang skrip changelog dan commit `CHANGELOG.md` bersama perubahan berikutnya (berkas ditulis ulang penuh; jangan disunting tangan).
- Catatan sesi baru **tidak** ditulis lagi di CLAUDE.md: buat `docs/sesi/<YYYY-MM-DD>-<topik>.md` (judul `# Session <tanggal>: <judul>`), tambah satu baris di indeks di bawah dan di `docs/sesi/README.md`.
- Gotcha yang berlaku lintas sesi (mis. "markup mitra ada di N tempat") ditulis juga di **Aturan & Gotcha Lintas Sesi** di atas, bukan hanya di log sesi. Bila aturan di sana berubah (mis. tarif markup baru), perbarui butirnya — jangan tambah butir kedua yang bertentangan.

### Indeks sesi (terlama → terbaru)

Sebelum mengubah area yang pernah disentuh, baca berkas sesinya — banyak keputusan owner & jebakan DB hanya tercatat di sana.

- [2026-06-15: Dashboard & Auth Fixes (apps/stok)](docs/sesi/2026-06-15-dashboard-auth-fixes-apps-stok.md)
- [2026-06-17: Distribusi Hardening — Plan (brainstorm + grill-with-docs)](docs/sesi/2026-06-17-distribusi-hardening-plan-brainstorm-grill-with-docs.md)
- [2026-06-17: Permintaan Bahan RLS & Approval Fixes (apps/stok)](docs/sesi/2026-06-17-permintaan-bahan-rls-approval-fixes-apps-stok.md)
- [2026-06-19: Backlog Reconciliation & Housekeeping](docs/sesi/2026-06-19-backlog-reconciliation-housekeeping.md)
- [2026-06-22: Face Recognition Code Review, Enrollment Architecture & Leader Seeding](docs/sesi/2026-06-22-face-recognition-code-review-enrollment-architecture-leader-seeding.md)
- [2026-06-22: POS Kasir Redesign & Collapsible Nav (Stitch integration)](docs/sesi/2026-06-22-pos-kasir-redesign-collapsible-nav-stitch-integration.md)
- [2026-06-23: Admin-Dashboard Performance (caching, query layer, agregasi DB)](docs/sesi/2026-06-23-admin-dashboard-performance-caching-query-layer-agregasi-db.md)
- [2026-06-24: Face Match Hardening & Re-enrollment (apps/absensi)](docs/sesi/2026-06-24-face-match-hardening-re-enrollment-apps-absensi.md)
- [2026-06-24 (lanjutan): Akurasi Face Match — root cause & perbaikan tuntas](docs/sesi/2026-06-24-lanjutan-akurasi-face-match-root-cause-perbaikan-tuntas.md)
- [2026-06-25: Stok Bugfixes — Detail Modal, RSC 500, Validasi Penyesuaian, Tombol Nav](docs/sesi/2026-06-25-stok-bugfixes-detail-modal-rsc-500-validasi-penyesuaian-tombol-nav.md)
- [2026-06-26: Absensi Performance & Time Window (apps/absensi)](docs/sesi/2026-06-26-absensi-performance-time-window-apps-absensi.md)
- [2026-06-27: Redesign UI/UX Mobile Superapp via Stitch (project "SUPERAPP SS")](docs/sesi/2026-06-27-redesign-ui-ux-mobile-superapp-via-stitch-project-superapp-ss.md)
- [2026-06-29: Mitra Role — Outlet-Scoped Partner Dashboard (apps/admin-dashboard)](docs/sesi/2026-06-29-mitra-role-outlet-scoped-partner-dashboard-apps-admin-dashboard.md)
- [2026-06-29: Admin-Dashboard Bugfix, Type-Safety & Optimisasi Query](docs/sesi/2026-06-29-admin-dashboard-bugfix-type-safety-optimisasi-query.md)
- [2026-07-01: Pengeluaran Outlet vs Pusat (apps/admin-dashboard)](docs/sesi/2026-07-01-pengeluaran-outlet-vs-pusat-apps-admin-dashboard.md)
- [2026-07-08: Stok Bug Hunt — Saldo Race, BOM Reversal, & Reset Baseline](docs/sesi/2026-07-08-stok-bug-hunt-saldo-race-bom-reversal-reset-baseline.md)
- [2026-07-10: Absensi Realtime Menyeluruh (apps/absensi)](docs/sesi/2026-07-10-absensi-realtime-menyeluruh-apps-absensi.md)
- [2026-07-14: Waste-COGS Integration (apps/admin-dashboard)](docs/sesi/2026-07-14-waste-cogs-integration-apps-admin-dashboard.md)
- [2026-07-14: Waste vs BOM Budget Gap (apps/admin-dashboard)](docs/sesi/2026-07-14-waste-vs-bom-budget-gap-apps-admin-dashboard.md)
- [2026-07-16: Setelan Layout Cetak Terpusat (admin-dashboard, pos-kasir, distribusi)](docs/sesi/2026-07-16-setelan-layout-cetak-terpusat-admin-dashboard-pos-kasir-distribusi.md)
- [2026-07-16: Konsolidasi Realtime + Isi Celah Distribusi (absensi, stok, distribusi, pos-kasir, admin-dashboard, finance)](docs/sesi/2026-07-16-konsolidasi-realtime-isi-celah-distribusi-absensi-stok-distribusi-pos.md)
- [2026-07-17/18: Native Superapp Fase 1 — Absensi Production-Ready (mobile/native-superapp)](docs/sesi/2026-07-17-native-superapp-fase-1-absensi-production-ready-mobile-native-superapp.md)
- [2026-07-20: Bug Hunt Lintas App — Lubang Otorisasi Server Action (apps/stok, apps/admin-dashboard)](docs/sesi/2026-07-20-bug-hunt-lintas-app-lubang-otorisasi-server-action-apps-stok-apps-admi.md)
- [2026-07-21: Bug Hunt POS-Kasir — 8 Temuan, 4 Diperbaiki](docs/sesi/2026-07-21-bug-hunt-pos-kasir-8-temuan-4-diperbaiki.md)
- [2026-08-01: Waterfall BOM Deduction (apps/pos-kasir & stok)](docs/sesi/2026-08-01-waterfall-bom-deduction-apps-pos-kasir-stok.md)
- [2026-08-03: POS-Kasir — Nomor Antrian Atomik & Sinkronisasi Offline](docs/sesi/2026-08-03-pos-kasir-nomor-antrian-atomik-sinkronisasi-offline.md)
- [2026-08-04: Satuan Gram/Besar — Konflik Arsitektur, ApprovalModal, Auto-Cancel, Bug DB Layer Baru](docs/sesi/2026-08-04-satuan-gram-besar-konflik-arsitektur-approvalmodal-auto-cancel-bug-db.md)
- [2026-08-05: SS Online — Marketplace Sales Filter (apps/admin-dashboard)](docs/sesi/2026-08-05-ss-online-marketplace-sales-filter-apps-admin-dashboard.md)
- [2026-08-13: VPS Docker Deploy Bug Hunt, Opname 2x-Hari Exception, Draft Save, & Master Data Cleanup](docs/sesi/2026-08-13-vps-docker-deploy-bug-hunt-opname-2x-hari-exception-draft-save-master.md)
- [2026-09-05: Konsolidasi Navigasi ADMIN (apps/admin-dashboard)](docs/sesi/2026-09-05-konsolidasi-navigasi-admin-apps-admin-dashboard.md)
- [2026-09-07: Waste Dashboard Komprehensif + Laporan Per-Insiden (apps/admin-dashboard)](docs/sesi/2026-09-07-waste-dashboard-komprehensif-laporan-per-insiden-apps-admin-dashboard.md)
- [2026-09-08: FOIL bersatuan Dus, Gerbang Nol Opname, & Koreksi Stok Ter-nol (apps/stok)](docs/sesi/2026-09-08-foil-bersatuan-dus-gerbang-nol-opname-koreksi-stok-ter-nol-apps-stok.md)
- [2026-09-08: Outlet Tes Dikeluarkan dari Semua Perhitungan (DB + 5 app)](docs/sesi/2026-09-08-outlet-tes-dikeluarkan-dari-semua-perhitungan-db-5-app.md)
- [2026-09-08: Rantai Harga PO → Master → Surat Jalan, Koreksi FOIL, & Perbaikan Form](docs/sesi/2026-09-08-rantai-harga-po-master-surat-jalan-koreksi-foil-perbaikan-form.md)
- [2026-09-08/09: Katalog Harga Vendor — Fondasi (Tahap 0 & 1)](docs/sesi/2026-09-08-katalog-harga-vendor-fondasi-tahap-0-1.md)
- [2026-09-09: Rekonsiliasi PO Impor Excel & Perbaikan `payment_status`](docs/sesi/2026-09-09-rekonsiliasi-po-impor-excel-perbaikan-payment-status.md)
- [2026-09-09: Waterfall Deduction — Bug Konversi Satuan Antar Bahan (apps/stok, DB)](docs/sesi/2026-09-09-waterfall-deduction-bug-konversi-satuan-antar-bahan-apps-stok-db.md)
- [2026-09-10: Auto-Verifikasi Surat Jalan & Penutupan Tunggakan](docs/sesi/2026-09-10-auto-verifikasi-surat-jalan-penutupan-tunggakan.md)
- [2026-09-09: Tab App Retail Tahap 1 (apps/admin-dashboard)](docs/sesi/2026-09-09-tab-app-retail-tahap-1-apps-admin-dashboard.md)
- [2026-09-10: Sapuan RLS Lintas Tabel — pola `USING(true)` masih luas](docs/sesi/2026-09-10-sapuan-rls-lintas-tabel-pola-using-true-masih-luas.md)
- [2026-09-10: Fondasi Multi-Vendor — aturan, normalisasi, detektor](docs/sesi/2026-09-10-fondasi-multi-vendor-aturan-normalisasi-detektor.md)
- [2026-09-10/11: App Retail Tahap 2 — Banner](docs/sesi/2026-09-10-app-retail-tahap-2-banner.md)
- [2026-09-11: Drop-Ship Sayur — Runbook Go-Live (20–21 September)](docs/sesi/2026-09-11-drop-ship-sayur-runbook-go-live-2021-september.md)
- [2026-09-12: Saldo per Vendor Gudang Pusat (apps/stok, apps/distribusi)](docs/sesi/2026-09-12-saldo-per-vendor-gudang-pusat-apps-stok-apps-distribusi.md)
- [2026-09-14: Saldo Vendor Gudang — Penyesuaian per Vendor, Laporan Kiriman, Kunci Sisa](docs/sesi/2026-09-14-saldo-vendor-gudang-penyesuaian-per-vendor-laporan-kiriman-kunci-sisa.md)
- [2026-09-14: Bagi Hasil Mitra, Saklar Settlement TikTok, & Kartu Settlement](docs/sesi/2026-09-14-bagi-hasil-mitra-saklar-settlement-tiktok-kartu-settlement.md)
- [2026-09-15: HPP Dinamis berbasis Harga Kiriman (DB + apps/stok)](docs/sesi/2026-09-15-hpp-dinamis-berbasis-harga-kiriman-db-apps-stok.md)
- [2026-09-23: Master Bahan Baku Satu Tempat — Tahap 0 & 1](docs/sesi/2026-09-23-master-bahan-baku-satu-tempat-tahap-0-1.md)
- [2026-09-24: Master Bahan Baku — Tahap 2 (Halaman Satu Tempat)](docs/sesi/2026-09-24-master-bahan-baku-tahap-2-halaman-satu-tempat.md)
- [2026-09-23/24: Aplikasi Pelanggan Go-Live + App Retail Tahap 1 Pengaman Operasional](docs/sesi/2026-09-23-aplikasi-pelanggan-go-live-app-retail-tahap-1-pengaman-operasional.md)
- [2026-09-25: Riwayat HPP Override dengan Tanggal Berlaku (DB + admin-dashboard, finance, manager)](docs/sesi/2026-09-25-riwayat-hpp-override-dengan-tanggal-berlaku-db-admin-dashboard-finance.md)
- [2026-09-25/26: App Retail Tahap 3 — Voucher Aplikasi](docs/sesi/2026-09-25-app-retail-tahap-3-voucher-aplikasi.md)
- [2026-09-25/26: Ringkasan Bisnis & Rangkuman Penjualan — timeout, cache per hari, cache tahan redeploy (apps/admin-dashboard)](docs/sesi/2026-09-25-ringkasan-bisnis-rangkuman-penjualan-timeout-cache-per-hari-cache-taha.md)
- [2026-09-26: Input HPP baru berlaku 19 Sep, perbaikan `menu_hpp_pada`, Shawarmie 1–18 Sep (DB)](docs/sesi/2026-09-26-input-hpp-baru-berlaku-19-sep-perbaikan-menu-hpp-pada-shawarmie-118-se.md)
- [2026-09-28: Audit HPP & Laporan (acuan September 2026)](docs/sesi/2026-09-28-audit-hpp-laporan-acuan-september-2026.md)
- [2026-09-28: HPP September diganti file XX, berlaku 1 Sep (DB)](docs/sesi/2026-09-28-hpp-september-diganti-file-xx-berlaku-1-sep-db.md)
- [2026-10-03/05: SUKA Bot Tahap 1 — Asisten AI Owner/Admin (portal + admin-dashboard)](docs/sesi/2026-10-03-suka-bot-tahap-1-asisten-ai-owner-admin-portal-admin-dashboard.md)
- [2026-10-05: SUKA Bot — Avatar Chef Beranimasi (apps/portal)](docs/sesi/2026-10-05-suka-bot-avatar-chef-beranimasi-apps-portal.md)
- [2026-10-07: Hermes API Tahap 1 — Bot Divisi (admin-dashboard + VPS)](docs/sesi/2026-10-07-hermes-api-tahap-1-bot-divisi-admin-dashboard-vps.md)
- [2026-10-10: Penyesuaian Khusus September 2026 — Revert HPP File (2) & Alokasi Join Expense 11 Internal](docs/sesi/2026-10-10-penyesuaian-khusus-september-2026-revert-hpp-file-2-alokasi-join-expen.md)
- [2026-10-12: Closing Mitra September 2026 (apps/admin-dashboard)](docs/sesi/2026-10-12-closing-mitra-september-2026-apps-admin-dashboard.md)
- [2026-10-19: Resep Extra Keju 1 → 2 lembar (DB)](docs/sesi/2026-10-19-resep-extra-keju-1-2-lembar-db.md)
- [2026-10-20: "Pemakaian resep" di Detail Opname dihitung server (DB + apps/stok + native)](docs/sesi/2026-10-20-pemakaian-resep-di-detail-opname-dihitung-server-db-apps-stok-native.md)
- [2026-10-20: Pilihan combo hilang di POS — `is_package` tertimpa editor marcom (DB + marcom + pos-kasir + native)](docs/sesi/2026-10-20-pilihan-combo-hilang-di-pos-is-package-tertimpa-editor-marcom-db-marco.md)
- [2026-10-21: Gramasi Crew "HPP GRAND NEW" ke resep, gas keluar dari BOM (DB)](docs/sesi/2026-10-21-gramasi-crew-hpp-grand-new-ke-resep-gas-keluar-dari-bom-db.md)
- [2026-10-26: Laporan WhatsApp untuk Area Manager (DB, GOWA)](docs/sesi/2026-10-26-laporan-whatsapp-untuk-area-manager-db-gowa.md)
- [2026-10-27: Sinkronisasi Penuh Kategori `gas` & Pengunci Paritas CI Buku Kas (OPEX) (`finance`, `admin-dashboard`, `manager`, `pos-kasir`)](docs/sesi/2026-10-27-sinkronisasi-penuh-kategori-gas-pengunci-paritas-ci-buku-kas-opex-fina.md)
- [2026-10-27: Pelacakan Driver Distribusi (DB + apps/distribusi + native superapp)](docs/sesi/2026-10-27-pelacakan-driver-distribusi-db-apps-distribusi-native-superapp.md)
- [2026-10-30: Promo POS Berbeda per Outlet (apps/admin-dashboard)](docs/sesi/2026-10-30-promo-pos-berbeda-per-outlet-apps-admin-dashboard.md)
- [2026-11-05: Kas Setoran Outlet & Kas Office + Income Lainnya (DB + finance + admin-dashboard)](docs/sesi/2026-11-05-kas-setoran-outlet-kas-office-income-lainnya-db-finance-admin-dashboar.md)
- [2026-11-05 (lanjutan): Tiga Rekening — Utama, Bahan Baku, Petty Cash](docs/sesi/2026-11-05-lanjutan-tiga-rekening-utama-bahan-baku-petty-cash.md)
- [2026-11-05: Biaya Ditanggung RAB — informasi saja (marcom + finance + admin-dashboard)](docs/sesi/2026-11-05-biaya-ditanggung-rab-informasi-saja-marcom-finance-admin-dashboard.md)
- [2026-11-06: Purchasing boleh menambah bahan baku (DB + admin-dashboard)](docs/sesi/2026-11-06-purchasing-boleh-menambah-bahan-baku-db-admin-dashboard.md)
- [2026-11-06: Hub Approval Finance (apps/finance + admin-dashboard)](docs/sesi/2026-11-06-hub-approval-finance-apps-finance-admin-dashboard.md)
- [2026-11-08: Penguncian RLS `hermes_bot_registry`, Optimasi `pemakaian_resep_harian`, & Retensi `pg_cron` (DB)](docs/sesi/2026-11-08-penguncian-rls-hermes-bot-registry-optimasi-pemakaian-resep-harian-ret.md)
- [2026-11-09: Perapihan Index Kembar `orders` / `order_items` & Reindex `ledger_stok` (DB)](docs/sesi/2026-11-09-perapihan-index-kembar-orders-order-items-reindex-ledger-stok-db.md)
- [2026-11-09: Ganti Satuan bahan baku (DB + admin-dashboard + stok)](docs/sesi/2026-11-09-ganti-satuan-bahan-baku-db-admin-dashboard-stok.md)
- [2026-11-10: Closing Laba Rugi Oktober 2026 (apps/admin-dashboard + DB)](docs/sesi/2026-11-10-closing-laba-rugi-oktober-2026-apps-admin-dashboard-db.md)
- [2026-11-11: HPP November berlaku 1 Nov + Markup Mitra 10% → 15% (DB + 4 app)](docs/sesi/2026-11-11-hpp-november-berlaku-1-nov-markup-mitra-10-15-db-4-app.md)
- [2026-11-11: Kategori OPEX "RAB" — ditanggung dana investasi (DB + admin-dashboard + finance + marcom)](docs/sesi/2026-11-11-kategori-opex-rab-ditanggung-dana-investasi-db-admin-dashboard-finance.md)
- [2026-11-13: Wizard Pembukaan Outlet (DB + admin-dashboard + 7 app)](docs/sesi/2026-11-13-wizard-pembukaan-outlet-db-admin-dashboard-7-app.md)
- [2026-11-13: Kasbon — HR Menyetujui Nilai, Finance Mencairkan (DB + finance + HR + admin + absensi + bot)](docs/sesi/2026-11-13-kasbon-hr-menyetujui-nilai-finance-mencairkan-db-finance-hr-admin-abse.md)
- [2026-11-13: Wizard Penutupan Outlet (DB + admin-dashboard)](docs/sesi/2026-11-13-wizard-penutupan-outlet-db-admin-dashboard.md)
- [2026-11-17: Rangkuman Penjualan identik di admin, finance, HR](docs/sesi/2026-11-17-rangkuman-penjualan-identik-di-admin-finance-hr.md)
- [2026-11-18: Retur Bahan Baku ke Vendor (DB + apps/finance)](docs/sesi/2026-11-18-retur-bahan-baku-ke-vendor-db-apps-finance.md)
- [2026-11-25: Pengajuan Petty Cash Langsung ke Finance (tanpa AM)](docs/sesi/2026-11-25-pengajuan-petty-cash-langsung-ke-finance-tanpa-am.md)
- [2026-11-25: Markup HPP Mitra 15% → 12% (DB + 6 app)](docs/sesi/2026-11-25-markup-hpp-mitra-15-12-db-6-app.md)
- [2026-11-30: Jurnal Rekonsiliasi — harga surat jalan (FIFO), keyset, cache (apps/stok + DB)](docs/sesi/2026-11-30-jurnal-rekonsiliasi-harga-surat-jalan-fifo-keyset-cache-apps-stok-db.md)
- [2026-12-04: MCP connector — rumus Laba Rugi satu sumber + alat `laba_rugi`, `stok_waste` = dashboard (apps/admin-dashboard)](docs/sesi/2026-12-04-mcp-connector-rumus-laba-rugi-satu-sumber-alat-laba-rugi-stok-waste-da.md)
- [2026-12-04 (lanjutan): Penjaga saldo, batal→waste, finalize_opname, pesanan dipulihkan audit (DB + 4 app)](docs/sesi/2026-12-04-lanjutan-penjaga-saldo-batalwaste-finalize-opname-pesanan-dipulihkan-a.md)
- [2026-12-09: Masa RAB = sampai akhir bulan grand opening (DB + admin-dashboard)](docs/sesi/2026-12-09-masa-rab-sampai-akhir-bulan-grand-opening-db-admin-dashboard.md)
- [2026-12-10: Closing Laba Rugi November 2026 (DB + admin-dashboard, finance, manager, marcom)](docs/sesi/2026-12-10-closing-laba-rugi-november-2026-db-admin-dashboard-finance-manager-marcom.md)
- [2026-12-10: Modal Awal Petty Cash Outlet Baru (DB + finance)](docs/sesi/2026-12-10-modal-awal-petty-cash-outlet-baru-db-finance.md)
- [2026-12-11: Harga menu per channel, HPP terbaca developer, promo per kanal (DB + admin-dashboard + pos-kasir)](docs/sesi/2026-12-11-harga-menu-per-channel-hpp-developer-promo-per-kanal-db-admin-dashboard-pos-kasir.md)
- [2026-12-11: Entitas PT & Pemisahan Payroll (DB + HR + finance)](docs/sesi/2026-12-11-entitas-pt-payroll-db-hr-finance.md)
- [2026-12-12: Promo 12.12 — B1G1 offline, kuota per pcs, POS native v1.3.41 (DB + admin-dashboard + marcom + pos-kasir + native)](docs/sesi/2026-12-12-promo-1212-b1g1-offline-kuota-per-pcs-native-v1341.md)
- [2026-12-14: Dashboard Mitra — HPP & Admin Fee dipisah, bahasa awam, Panduan & FAQ (apps/admin-dashboard)](docs/sesi/2026-12-14-dashboard-mitra-hpp-admin-fee-faq.md)
- [2026-12-14: Update Harga Menu v2.3 MARCOM — Offline, Food Apps & TikTok Go (DB + Order Online)](docs/sesi/2026-12-14-update-harga-menu-v2-3-marcom-db.md)
- [2026-12-15: HPP Mitra = HPP + overhead pusat 10% mulai 1 Des, markup 12% dihapus (DB + 6 app)](docs/sesi/2026-12-15-hpp-mitra-sama-pusat-desember.md)
- [2026-12-16: Bug hunt apps/manager — paritas angka, lubang akses, Resep & HPP hanya baca (manager + HR + CI)](docs/sesi/2026-12-16-bug-hunt-manager-paritas-akses.md)
- [2026-12-17: Inbound/Outbound hanya perpindahan antar lokasi — SJ & mutasi, void keluar (DB + apps/stok)](docs/sesi/2026-12-17-inbound-outbound-hanya-antar-lokasi-db-stok.md)
- [2026-12-18: Pembatalan wajib memilih sebab, waste void ditelusuri & dirapikan (DB + POS native v1.3.45 + apps/stok + apps/manager)](docs/sesi/2026-12-18-pembatalan-sebab-waste-void-db-pos-native-stok.md)
- [2026-12-18: Pencairan gaji & bonus dua termin — gaji tgl 1, bonus tgl 3 (DB + HR + finance)](docs/sesi/2026-12-18-pencairan-gaji-bonus-dua-termin-db-hr-finance.md)
- [2026-12-19: Pengumuman dibuat dari web (HR + admin-dashboard)](docs/sesi/2026-12-19-pengumuman-web-hr-admin-dashboard.md)
- [2026-12-21: Inbound menampilkan barang dari vendor & PO tak lagi tertahan pembulatan (DB + apps/stok)](docs/sesi/2026-12-21-inbound-vendor-po-toleransi-pembulatan-db-stok.md)
- [2026-12-21: Inject penjualan Pawoon Januari–Juni 2026 sebagai ringkasan harian (DB)](docs/sesi/2026-12-21-inject-pawoon-januari-juni-2026.md)

---

**Last updated:** 2026-12-21  
**Owner:** Dev Suka Shawarma
