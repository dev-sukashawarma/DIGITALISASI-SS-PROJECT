# Session 2026-10-03/05: SUKA Bot Tahap 1 — Asisten AI Owner/Admin (portal + admin-dashboard)


**Status:** Kode **di-merge ke `main` lokal** (`a100406d` + fix tipe portal `3c473847`), **belum di-push, belum redeploy**. DB **LIVE**: migration `20261003180000_suka_bot` dijalankan owner via SQL Editor, diverifikasi ke katalog, uji RLS `supabase/verifikasi/suka_bot/t1_rls.sql` LULUS (+ kontrol negatif), terstempel. Di hasil merge: admin-dashboard 803 test lulus, type-check 0 error, build sukses (rute `/api/asisten/*`); portal type-check 0 error, build sukses (`/asisten`). ⚠️ Uji browser + pencocokan angka vs Rangkuman Penjualan **belum dijalankan** (butuh env `AI_*` 9Router di `.env.local`).
- Gotcha tipe portal: pemeriksa JSX membaca `ReactNode` dari `@types/react` lama di root, bukan v19 milik portal → class component ditolak (TS2786). `SukaBotWidget.tsx` memakai alias ber-`JSX.Element`. Tidak terlihat di worktree tanpa `node_modules` app.

**Spec/plan/runbook:** `docs/superpowers/specs/2026-10-03-suka-bot-design.md`, `docs/superpowers/plans/2026-10-03-suka-bot-tahap1.md`, `docs/RUNBOOK-SUKA-BOT.md`

- **Apa:** avatar SUKA Bot di portal launcher (+ `/asisten`) untuk `admin/owner/developer` (= `is_owner_or_admin()`). Rekap penjualan kemarin (omzet kotor vs hari sama minggu lalu, ranking semua outlet, transaksi, 3 menu terlaris) + tanya jawab penjualan & stok bahan.
- **Arsitektur:** tampilan di portal, otak di admin-dashboard `/api/asisten/{chat,rekap,percakapan}`. AI (9Router, OpenAI-compatible, env `AI_BASE_URL/AI_API_KEY/AI_MODEL`) **hanya memanggil alat** (`src/lib/sukaBot/alat/*`), tidak menulis SQL. Alat penjualan memanggil `getPosReport` (rumus + cache Rangkuman Penjualan); alat stok membaca `monitoring_view_spv` + `formatTriUnitSaldoAdaptive`. Teks rekap = template kode, tanpa AI.
- **Outlet terhitung** = `type IN ('internal','mitra')` tanpa slug `ss-backup` & nama tes/test/trial/demo (= `valid_operational_outlets`). 21 aktif + 3 nonaktif historis (per 2026-10-05).
- **Ingatan (fix `b6734deb`):** percakapan hanya dalam satu hari WIB (localStorage + dicek server). Rekap = pesan pertama tiap percakapan (`meta.jenis='rekap'`), jadi pertanyaan tanpa waktu merujuk tanggal rekap. Jawaban menyimpan `meta.jejak` (argumen + hasil alat ≤4000 char) yang dibangun ulang jadi tool_calls di riwayat (`lib/sukaBot/riwayat.ts`). Daftar outlet aktif masuk prompt sistem. Ingatan antar hari (preferensi/percakapan lama) **belum** — menunggu keputusan owner (opsi A/B/C).

### ⚠️ Gotcha
- **Middleware admin-dashboard dilewati untuk `/api/asisten/`:** role `owner` tidak punya `admin-dashboard` di `ROLE_APP_ACCESS`, jadi `enforceAppAccess` me-redirect owner (dan preflight CORS). Route memeriksa sesi + `is_owner_or_admin()` + status aktif sendiri (`lib/sukaBot/server/sesi.ts`) — itu satu-satunya gerbang.
- **`getPosReport` dengan `outlets: []` = "semua" termasuk SS Online** — adapter `ambilLaporanRangkuman` menolak daftar kosong.
- **Pencocokan angka vs dashboard:** pilih ke-21 outlet aktif (internal + mitra, tanpa SS BACKUP) di Rangkuman Penjualan, BUKAN "Semua Cabang" (ikut SS Online).
- **Tipe outlet `outlet` sudah tidak ada** sejak migration `20261003150000` (jadi `internal`; CHECK constraint kini `internal|mitra|gudang|office|marketplace|system|test`). Plan awal SUKA Bot memakai `('outlet','mitra')` → saat uji browser ranking hanya berisi mitra; diperbaiki `66a9bccf`. Kode baru yang menyaring outlet sungguhan: pakai `internal|mitra` + kecualikan `ss-backup` & nama tes. Rekap 4 Okt versi 1 (11 outlet, mitra saja) masih tersimpan; versi baru dibuat lewat "Perbarui rekap".
- Test `alat/stok.test.ts` menjaga paritas `compositeUnit.ts` admin-dashboard ↔ app Stok (kode identik per 2026-10-03, beda komentar saja).
- Dua panggilan `execute_sql` DDL dari sesi ditolak di layar persetujuan; migration akhirnya dijalankan owner di SQL Editor. Junction `node_modules` ke worktree ditolak pengaman otomatis — test jalan pakai `node_modules` root (zod 3.25 di root vs v4 di app; kode kompatibel keduanya).

### 📝 Next
1. Merge `feat/suka-bot`, uji lokal + pencocokan angka (runbook §Uji lokal & §Pencocokan).
2. Env Coolify admin-dashboard (`AI_*`, `SUKA_BOT_*`), cek container bisa menjangkau 9Router.
3. Redeploy **admin-dashboard** lalu **portal**.
4. Aset avatar `apps/portal/public/suka-bot/{diam,berpikir,rekap,bingung}.webp` (dibuat tim owner).
