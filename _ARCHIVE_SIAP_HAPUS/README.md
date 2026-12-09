# ⚠️ ARSIP — SIAP DIHAPUS

Folder ini dibuat **2026-12-09** saat merapikan root project. Isinya dipindahkan
(bukan dihapus) dari root, supaya root bersih tapi tidak ada data yang hilang.
Review dulu sebelum benar-benar menghapus (`rm -rf` per subfolder, atau
`git rm -r` untuk yang tracked).

Tidak ada kode aplikasi (`apps/`, `packages/`, `mobile/`, `supabase/`, `docs/`,
`scripts/`, `memory/`) yang disentuh. Yang dipindah hanya file/folder scratch,
dump debug, dan sisa sesi kerja lama di root.

## Sengaja TIDAK dipindah (jangan diutak-atik tanpa cek dulu)
- **`SS SUPERAPP/`** — berisi `SUPER-APPS-SS-MOBILE`, repo asli native superapp
  (lihat CLAUDE.md "Session 2026-10-27: Pelacakan driver distribusi" & memory
  `native-superapp-official-mobile.md`) — masih aktif dipakai tim lain.
- **`SUKASHAWARMA/`** — workspace resmi di `package.json` (`workspaces: [...,
  "SUKASHAWARMA"]`), Astro site. Dokumented sebagai utang teknis (yarn.lock
  drift) tapi tetap live, jangan dihapus.
- **`.worktrees/`** — git worktree aktif, bisa dipakai sesi lain yang sedang
  berjalan.
- **`playstore-assets/`** — kemungkinan masih dipakai untuk listing Play Store.
- Root config yang ambigu (`tsconfig.json`, `tailwind.config.ts`,
  `globals.css`, `deno.lock`, `skills-lock.json`, `nixpacks.toml`,
  `deploy.sh`) — terlihat seperti sisa scaffold yang mungkin sudah tidak
  dipakai (tiap app punya tsconfig/tailwind/globals.css sendiri), tapi belum
  diverifikasi 100% nol referensi. **Dibiarkan di root**, perlu dicek manual
  sebelum dihapus.

## Isi tiap subfolder

### `sesi-agent-scratch/`
Folder hasil sesi kerja agent (progress tracking, briefing, dll) yang sudah
selesai — isinya hanya catatan proses, bukan kode final:
`.agents`, `agents`, `lambda`, `teach`, `teamwork_preview_auditor_e2e_1`,
`graphify-out` (output tool analisis graph codebase), `_test_yarn` (scratch
test instalasi yarn), `.tmp_migrate`, `scratch` (97rb+ file scratch Python/SQL
dari audit-audit lama).

### `sisa-repo-terpisah/`
Repo/project terpisah yang nyasar ke root (punya `.git` sendiri, bukan bagian
dari monorepo ini):
- `SukaReview` — Next.js app sendiri (ada `node_modules`, `.next`, git repo
  sendiri). Cek dulu apakah masih dipakai sebelum hapus.
- `form-order-online` — project "form order online" lengkap (Dockerfile,
  `.cpanel.yml`, git repo sendiri) — sisi project terpisah.
- `SUKASHAWARMA-MOBILE-APP-RETAIL` — mockup desain HTML (`.dc.html`) lama.

### `data-referensi-lama/`
File data/referensi lama (xlsx/json/csv) dari audit & import channel:
`MARCOM`, `Format-Import-Channel`, `sample-reports`, `recovered_images`,
`all_outlets_tiktok.json`, `db_sentul_tiktok.json`, `db_sentul_tiktok2.json`,
`tanggal_penggunaan_pos_pertama_outlet.*`, `daftar_akun_mitra.txt`.

### `dokumen-plan-lama/`
Dokumen plan/catatan markdown lama di root yang sudah superseded oleh
`CLAUDE.md` (yang mencatat semua history sesi secara lengkap) dan
`docs/superpowers/specs|plans/`: `optimize/`, `plan_masa_depan/`, serta
belasan file `.md` seperti `BRIEFING.md`, `CONTEXT.md`, `PROJECT.md`,
`SETUP.md`, `TEST_INFRA.md`, `DEPLOY-CPANEL.md` (deployment cPanel sudah
SUPERSEDED — lihat CLAUDE.md bagian Deployment LAMA), dll.

### `dump-debug-scratch/`
Log & dump debug satu-kali yang tidak relevan lagi: `err.log`/`err2.log`/
`err3.log`, `db_dump.sql`, `dummy.sql` (0 byte), `search_results*.txt`,
`log.txt`, `old.tsx` (backup file lama 90KB), `prod.html`, script Node/Python
satu-kali (`audit_all_outlets.js`, `create-bucket.js`, `setup-policy.js`,
`patch_spvtable.py`), dll.

---
Kalau sudah dicek dan memang tidak dibutuhkan lagi, hapus seluruh folder
`_ARCHIVE_SIAP_HAPUS/` ini dengan:
```
git rm -r "_ARCHIVE_SIAP_HAPUS"
```
