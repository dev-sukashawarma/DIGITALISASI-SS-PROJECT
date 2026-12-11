# Entitas PT & Pemisahan Payroll — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setiap karyawan punya satu PT pemberi kerja (PT Suka Profit Berkah / PT Akbar Capital / BARMEN), payroll dan data karyawan bisa dipilah per PT, dan akses gaji dikunci per orang.

**Architecture:** Sumber kebenaran baru = `outlet_staff.entitas_id` → tabel master `entitas`. Kolom JSONB `payroll_allocations` (di `staff_financials` & `payroll_records`) **dipertahankan tapi diisi otomatis oleh trigger DB** menjadi `[{"company_name": <entitas.nama>, "percentage": 100}]`, sehingga pembaca di finance & admin-dashboard (`getSukaShawarmaPayrollShare`, `dataProrata`, `ringkasanPayrollHr`) tidak perlu diubah dan riwayat yang sudah final tetap utuh. Akses gaji dikunci di DB lewat `can_read_payroll()` / `can_write_payroll()` + kolom `outlet_staff.boleh_lihat_gaji`.

**Tech Stack:** Supabase Postgres (migration SQL + trigger), Next.js app router (`apps/HR`, `apps/finance`), TypeScript, vitest.

**Spec (keputusan owner, grilling 2026-12-11):**
1. 1 karyawan = 1 PT pemberi kerja. Fitur bagi-biaya per persen/per komponen (meal/kasbon/bonus) **dihapus** — 100% semua komponen ke PT pemberi kerja.
2. Entitas: `SPB` = "PT Suka Profit Berkah", `AKBAR` = "PT Akbar Capital", `BARMEN` = "BARMEN" (nama legal menyusul, bisa diubah dari layar).
3. Berlaku payroll **Desember 2026**; payroll `finalized` (≤ November) tidak disentuh.
4. Penugasan: AKBAR = Tri Gusfri Nasnur, Rendy Irawan, Maulana Yusuf, Muhammad Fazri Ardiansyah. BARMEN = Ahmad Darin, Muhammad Idrus. Semua lainnya SPB (termasuk Muhammad Irsyad Tawaqal, Gilang Gumala Putra, Ismansyah, Muhammad Gian Mahadika).
5. Pemisahan hanya tampilan (pemilih PT); semua yang berhak lihat gaji boleh lihat ketiga PT.
6. `boleh_lihat_gaji` per orang, berlaku untuk role `admin_hr`: Indra Irawan = true, Muhammad Gian Mahadika = false. Mengunci `payroll_records`, `cash_advances` (+ cicilan), `staff_financials` — baca & tulis.
7. Gian: `outlet_id` → KANTOR PUSAT, `sub_role` → NULL. Tambah jejak perubahan kolom `entitas_id`, `outlet_id`, `role`, `boleh_lihat_gaji` di `outlet_staff`.
8. Slip gaji mencantumkan nama PT; ekspor Excel per PT (dengan total per PT); finalisasi tetap sekali sebulan untuk semua PT.
9. Pencairan gaji di finance (`disburse_payroll`) menolak slip non-SPB.
10. Sementara: karyawan non-SPB **tidak bisa** mengajukan kasbon baru (kasbon aktif Rendy Rp 50.000 dibiarkan berjalan).

## Global Constraints

- Branch `feat/entitas-payroll`; commit conventional `feat(db|hr|finance): …` + baris `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Cek `git branch --show-current` sebelum tiap commit.
- Migration: `supabase/migrations/20261211HHMMSS_<desc>.sql`. Sebelum menulis: `ls supabase/migrations | cut -c1-14 | sort | uniq -d` (bentrok) dan `grep -rn "can_read_payroll\|can_write_payroll\|disburse_payroll" supabase/migrations/` (ranjau 2030).
- **Jangan `db push` ke produksi tanpa persetujuan user.** Apply per-berkas, lalu verifikasi lewat katalog (`pg_get_functiondef`, `pg_policies`, `schema_migrations`).
- Patch fungsi yang sudah ada secara terarah dari `pg_get_functiondef` live — pertahankan `SECURITY DEFINER` + `SET search_path TO 'public'`.
- Tabel baru: `REVOKE ALL … FROM anon, authenticated` lalu GRANT eksplisit; trigger yang menulis tabel tanpa policy INSERT = `SECURITY DEFINER SET search_path = public`.
- Identitas orang di migration dicari lewat `name` **dengan asersi tepat 1 baris** (`RAISE EXCEPTION` bila 0 atau >1) — jangan hardcode UUID dari dev.
- Nama entitas SPB **tidak boleh berubah** ("PT Suka Profit Berkah" dibaca literal oleh `SUKA_SHAWARMA_COMPANY_NAME` di finance & admin-dashboard).
- Teks UI Bahasa Indonesia. Jangan `.single()` — pakai `.maybeSingle()`.
- Build/tes HR: `cd apps/HR && ./node_modules/.bin/vitest run` dan `yarn type-check` di root. Finance: `cd apps/finance && ./node_modules/.bin/vitest run`.

## Review Focus

1. **Draft Desember yang sudah ada** (1 baris `payroll_records` Des 2026 sudah dibuat dengan alokasi lama) harus ikut disinkron oleh migration, bukan menunggu disentuh — diuji di `t1_entitas.sql`.
2. **Gian memanggil PostgREST langsung** (bukan lewat UI) ke `staff_financials`/`payroll_records`/`cash_advances` → 0 baris & tulis ditolak — diuji di `t2_akses_gaji.sql` dengan `request.jwt.claims` Gian.
3. **Supervisor/area manager** (punya policy `outlet_staff_update_own_outlet`) atau admin tanpa izin gaji mencoba mengubah `entitas_id`/`boleh_lihat_gaji` → ditolak trigger; ubahan kolom lain tetap lolos — `t2_akses_gaji.sql`.
4. **Kasbon karyawan non-SPB** dari app mana pun (absensi, HR, admin-dashboard, bot) → INSERT ditolak dengan pesan terbaca; UPDATE/cicilan kasbon Rendy yang sudah aktif tetap jalan — `t3_kasbon_cair.sql`.
5. **Riwayat payroll ber-split** (Irsyad 50/50 & Rendy dkk. November) tetap tampil benar di halaman payroll HR — `splitPayrollBreakdown` (sisi baca) dipertahankan; diuji di `payrollAllocation.test.ts`.

---

## File Structure

| Berkas | Tanggung jawab |
|---|---|
| `supabase/migrations/20261211100000_entitas_pt.sql` | tabel `entitas`, kolom `entitas_id`, trigger sinkron alokasi, penugasan data, perbaikan Gian |
| `supabase/migrations/20261211100100_akses_gaji_per_orang.sql` | `boleh_lihat_gaji`, patch `can_read/write_payroll`, policy `staff_financials`, trigger penjaga kolom, `outlet_staff_riwayat` |
| `supabase/migrations/20261211100200_kasbon_cair_hanya_spb.sql` | trigger tolak kasbon non-SPB, patch `disburse_payroll` |
| `supabase/verifikasi/entitas_pt/t1_entitas.sql`, `t2_akses_gaji.sql`, `t3_kasbon_cair.sql` | uji SQL (pola `supabase/verifikasi/riwayat_hpp/`) |
| `apps/HR/src/lib/entitas.ts` (+ `.test.ts`) | tipe `Entitas`, `ENTITAS_SPB_KODE`, `labelEntitas()`, `kelompokkanPerEntitas()` |
| `apps/HR/src/hooks/useEntitas.ts` | ambil daftar entitas aktif |
| `apps/HR/src/lib/payrollAllocation.ts` | dipangkas jadi sisi-baca saja |
| `apps/HR/src/lib/authz.ts` | + `requireIzinGaji()` |
| `apps/HR/src/components/layout/{navConfig.ts,RoleContext.tsx,Sidebar.tsx,BottomNav.tsx}` | flag `butuhIzinGaji`, ekspos `bolehLihatGaji` |
| `apps/HR/src/components/modules/{StaffForm,StaffTable,PayrollTable}.tsx`, `apps/HR/src/app/{staff,payroll}/page.tsx`, `apps/HR/src/app/actions/{users,bulkImportStaff}.ts`, `apps/HR/src/lib/{pdfSalarySlip,parseStaffCsv}.ts` | UI & aksi |
| `apps/finance/src/app/payroll/components/PayrollView.tsx` | tampilkan PT, nonaktifkan cair non-SPB |
| `docs/sesi/2026-12-11-entitas-pt-payroll-db-hr-finance.md`, `docs/sesi/README.md`, `CLAUDE.md` | catatan sesi & aturan lintas sesi |

---

### Task 1: DB — master entitas & penugasan karyawan

**Files:**
- Create: `supabase/migrations/20261211100000_entitas_pt.sql`
- Test: `supabase/verifikasi/entitas_pt/t1_entitas.sql`

**Interfaces:**
- Produces:
  - Tabel `public.entitas(id uuid pk default gen_random_uuid(), kode text unique not null, nama text unique not null, aktif bool not null default true, urutan int not null default 0, created_at timestamptz default now())`. Seed: `('SPB','PT Suka Profit Berkah',1)`, `('AKBAR','PT Akbar Capital',2)`, `('BARMEN','BARMEN',3)`.
  - `public.entitas_spb_id() returns uuid` (STABLE, SECURITY DEFINER, search_path public).
  - `outlet_staff.entitas_id uuid not null references entitas(id)`, default `entitas_spb_id()`.
  - `payroll_records.entitas_id uuid references entitas(id)` (nullable untuk riwayat).
  - `public.alokasi_dari_entitas(p_entitas uuid) returns jsonb` → `jsonb_build_array(jsonb_build_object('company_name', e.nama, 'percentage', 100))`.

- [ ] **Step 1: Tulis uji `t1_entitas.sql`** — blok `DO $$ … $$` yang `RAISE EXCEPTION` bila gagal, dijalankan di dalam `BEGIN … ROLLBACK`:
  - `SELECT count(*) FROM entitas` = 3; kode `{SPB,AKBAR,BARMEN}`.
  - `count(*) FROM outlet_staff WHERE entitas_id IS NULL` = 0.
  - Entitas per nama: Tri Gusfri Nasnur/Rendy Irawan/Maulana Yusuf/Muhammad Fazri Ardiansyah → `AKBAR`; Ahmad Darin/Muhammad Idrus → `BARMEN`; Muhammad Irsyad Tawaqal, Muhammad Gian Mahadika → `SPB`.
  - `staff_financials.payroll_allocations` Rendy = `[{"company_name":"PT Akbar Capital","percentage":100}]` (tanpa entri `component`); Irsyad = `[{"company_name":"PT Suka Profit Berkah","percentage":100}]`.
  - Semua `payroll_records` `status='draft'` dan `period_year*100+period_month >= 202612`: `payroll_allocations = alokasi_dari_entitas(staff.entitas_id)` dan `entitas_id = staff.entitas_id`.
  - Sampel `finalized` November Rendy masih memuat entri `"component": "meal"` (riwayat utuh).
  - Gian: outlet = `KANTOR PUSAT`, `sub_role IS NULL`.
  - Trigger hidup: `UPDATE outlet_staff SET entitas_id = <BARMEN> WHERE name='Rendy Irawan'` → `staff_financials` Rendy ikut `BARMEN`; `UPDATE entitas SET nama='X' WHERE kode='SPB'` → error.

- [ ] **Step 2: Jalankan uji terhadap DB sebelum migration** — Run lewat `mcp__claude_ai_Supabase__execute_sql` (project `khpkoreaaucvyqfhynfq`). Expected: FAIL `relation "entitas" does not exist`.

- [ ] **Step 3: Tulis migration** — urutan isi:
  1. Tabel + seed + `REVOKE ALL ON entitas FROM anon, authenticated; GRANT SELECT ON entitas TO authenticated;` RLS ON, policy SELECT `USING (true)` untuk authenticated, policy ALL untuk `can_write_payroll()`.
  2. Trigger `trg_entitas_00_kunci_spb` BEFORE UPDATE/DELETE: tolak bila `OLD.kode='SPB'` dan (`nama` berubah atau DELETE) — pesan `'Nama PT Suka Profit Berkah dikunci: dibaca laporan Laba Rugi.'`.
  3. Kolom `outlet_staff.entitas_id` (tambah nullable → backfill SPB → `SET NOT NULL` → default), `payroll_records.entitas_id`.
  4. Fungsi `alokasi_dari_entitas`.
  5. Trigger `trg_staff_financials_alokasi_entitas` BEFORE INSERT OR UPDATE ON `staff_financials`: `NEW.payroll_allocations := alokasi_dari_entitas((SELECT entitas_id FROM outlet_staff WHERE id = NEW.staff_id))`.
  6. Trigger `trg_payroll_records_entitas` BEFORE INSERT OR UPDATE ON `payroll_records` dengan `WHEN (NEW.status = 'draft')`: set `NEW.entitas_id` dan `NEW.payroll_allocations` dari entitas staff. (Finalized tak tersentuh.)
  7. Trigger `trg_outlet_staff_sinkron_entitas` AFTER UPDATE OF `entitas_id` ON `outlet_staff`: `UPDATE staff_financials SET payroll_allocations = … WHERE staff_id = NEW.id` dan `UPDATE payroll_records SET entitas_id = NEW.entitas_id WHERE staff_id = NEW.id AND status = 'draft'` (trigger 6 mengisi alokasinya). SECURITY DEFINER.
  8. Penugasan data: fungsi lokal/blok `DO` dengan asersi 1 baris per nama (spec #4). Lalu `UPDATE staff_financials SET staff_id = staff_id` (memicu trigger 5 untuk semua baris) dan `UPDATE payroll_records SET status = status WHERE status='draft' AND period_year*100+period_month >= 202612`.
  9. Backfill riwayat: `UPDATE payroll_records SET entitas_id = …` untuk non-draft dari entri utama `payroll_allocations` dengan persentase terbesar yang cocok `entitas.nama`; fallback SPB. (Hanya mengisi `entitas_id`; `payroll_allocations` finalized tidak diubah — trigger 6 tak aktif karena `WHEN status='draft'`.)
  10. Gian → `outlet_id` = id outlet bernama `KANTOR PUSAT` (asersi 1), `sub_role = NULL`.

- [ ] **Step 4: Apply & jalankan uji** — apply via `mcp__claude_ai_Supabase__apply_migration` (nama `entitas_pt`) **setelah user setuju**; jalankan `t1_entitas.sql`. Expected: selesai tanpa exception. Cek `SELECT version FROM supabase_migrations.schema_migrations WHERE version='20261211100000'`.

- [ ] **Step 5: Commit**
```bash
git add supabase/migrations/20261211100000_entitas_pt.sql supabase/verifikasi/entitas_pt/t1_entitas.sql
git commit -m "feat(db): master entitas PT, 1 karyawan 1 PT, alokasi payroll ikut entitas"
```

---

### Task 2: DB — izin gaji per orang & jejak perubahan

**Files:**
- Create: `supabase/migrations/20261211100100_akses_gaji_per_orang.sql`
- Test: `supabase/verifikasi/entitas_pt/t2_akses_gaji.sql`

**Interfaces:**
- Consumes: `entitas`, `outlet_staff.entitas_id` (Task 1).
- Produces:
  - `outlet_staff.boleh_lihat_gaji boolean not null default false`.
  - `can_read_payroll()` = role ∈ (`admin`,`owner`,`developer`,`admin_finance`,`finance`) **OR** (role=`admin_hr` AND `boleh_lihat_gaji`).
  - `can_write_payroll()` = status active & is_active & (role ∈ (`admin`,`owner`,`developer`) OR (role=`admin_hr` AND `boleh_lihat_gaji`)).
  - Tabel `outlet_staff_riwayat(id bigserial, staff_id uuid, kolom text, nilai_lama text, nilai_baru text, diubah_oleh uuid, diubah_pada timestamptz default now())`; SELECT hanya `can_read_payroll()`; tanpa grant tulis untuk authenticated.

- [ ] **Step 1: Tulis uji `t2_akses_gaji.sql`** — `BEGIN … ROLLBACK`; untuk tiap persona `SET LOCAL role authenticated; SELECT set_config('request.jwt.claims', json_build_object('sub', <id>, 'role','authenticated')::text, true);` (id dicari by name sebelum ganti role):
  - **Gian**: `count(*)` dari `payroll_records`, `staff_financials`, `cash_advances` milik orang lain = 0; `can_read_payroll()` = false; `UPDATE staff_financials SET basic_salary = basic_salary` → 0 baris.
  - **Indra**: `can_read_payroll()` dan `can_write_payroll()` = true; `count(*) FROM staff_financials` > 80.
  - **Indra** `UPDATE outlet_staff SET entitas_id = <AKBAR> WHERE name='Ahmad Darin'` → sukses, dan muncul 1 baris `outlet_staff_riwayat` kolom `entitas_id` dengan `diubah_oleh` = id Indra.
  - **Leader/area manager** sembarang (ambil satu `area_manager` aktif): `UPDATE outlet_staff SET boleh_lihat_gaji = true WHERE id = auth.uid()` → error `'Hanya pemegang izin gaji'`; `UPDATE … SET phone = phone` pada staf outletnya → lolos.
  - Baseline: `admin_finance` (Hesti) `can_read_payroll()` = true, `can_write_payroll()` = false (tidak berubah dari sebelumnya).

- [ ] **Step 2: Jalankan uji sebelum migration** — Expected: FAIL `column "boleh_lihat_gaji" does not exist`.

- [ ] **Step 3: Tulis migration**:
  1. Kolom `boleh_lihat_gaji`; set true untuk `Indra Irawan` (asersi 1 baris). Semua `admin_hr` lain tetap false.
  2. Patch `can_read_payroll()` / `can_write_payroll()` dari definisi live (pertahankan `STABLE SECURITY DEFINER SET search_path TO 'public'`).
  3. `staff_financials`: `ALTER POLICY "Allow privileged roles full access to financials"` → `USING ((SELECT public.can_write_payroll())) WITH CHECK ((SELECT public.can_write_payroll()))`; policy SELECT baru `staff_financials_read_gaji` `USING ((SELECT public.can_read_payroll()))`; `REVOKE ALL ON staff_financials FROM anon`. Policy developer dibiarkan.
  4. Trigger `trg_outlet_staff_00_jaga_kolom_gaji` BEFORE UPDATE ON `outlet_staff`: bila `auth.uid() IS NOT NULL` dan (`entitas_id` atau `boleh_lihat_gaji` berubah) dan `NOT can_write_payroll()` → `RAISE EXCEPTION 'Hanya pemegang izin gaji yang boleh mengubah PT atau izin gaji karyawan.'`. Service role (auth.uid() null) lolos — aksi server menjaga sendiri (Task 5).
  5. `outlet_staff_riwayat` + trigger AFTER UPDATE (SECURITY DEFINER, search_path public) mencatat tiap kolom dari `entitas_id`, `outlet_id`, `role`, `boleh_lihat_gaji` yang `IS DISTINCT FROM`; `diubah_oleh = auth.uid()` (NULL = service role).

- [ ] **Step 4: Apply (setelah user setuju) & jalankan uji** — Expected: lolos; `pg_get_functiondef('public.can_read_payroll'::regproc)` memuat `boleh_lihat_gaji` dan `SECURITY DEFINER`.

- [ ] **Step 5: Commit** — `feat(db): izin gaji per orang (boleh_lihat_gaji) + riwayat perubahan outlet_staff`.

---

### Task 3: DB — kasbon & pencairan hanya SPB

**Files:**
- Create: `supabase/migrations/20261211100200_kasbon_cair_hanya_spb.sql`
- Test: `supabase/verifikasi/entitas_pt/t3_kasbon_cair.sql`

**Interfaces:**
- Consumes: `entitas_spb_id()`, `outlet_staff.entitas_id`, `payroll_records.entitas_id` (Task 1).
- Produces: pesan error tetap (dipakai UI Task 8):
  - `'Kasbon belum tersedia untuk karyawan <entitas.nama>.'`
  - `'Slip gaji <entitas.nama> tidak dicairkan dari rekening Suka Shawarma.'`

- [ ] **Step 1: Tulis uji** (`BEGIN … ROLLBACK`, sebagai service role/postgres):
  - `INSERT INTO cash_advances (staff_id, amount, …kolom wajib…)` untuk Ahmad Darin → error memuat `'Kasbon belum tersedia untuk karyawan BARMEN.'`.
  - INSERT yang sama untuk karyawan SPB → sukses.
  - `UPDATE cash_advances SET updated_at = now() WHERE staff_id = <Rendy> AND status='active'` → sukses (kasbon lama tak terganggu).
  - Panggil `disburse_payroll` dengan id slip draft/unpaid milik karyawan AKBAR → error memuat `'tidak dicairkan dari rekening Suka Shawarma'`.

- [ ] **Step 2: Jalankan uji sebelum migration** — Expected: FAIL (insert kasbon BARMEN sukses).

- [ ] **Step 3: Tulis migration**:
  1. Trigger `trg_cash_advances_000_hanya_spb` BEFORE INSERT ON `cash_advances` (prefiks `000_` agar jalan sebelum `trg_cash_advances_00_jaga_cair` — trigger Postgres berjalan urut nama), SECURITY DEFINER search_path public.
  2. Patch `disburse_payroll` dari `pg_get_functiondef` live: sebelum menulis kas, tolak bila ada slip dengan `entitas_id IS DISTINCT FROM entitas_spb_id()`.

- [ ] **Step 4: Apply (setelah user setuju) & jalankan uji** — Expected: lolos.

- [ ] **Step 5: Commit** — `feat(db): kasbon & pencairan gaji hanya untuk karyawan PT Suka Profit Berkah`.

---

### Task 4: HR — lib entitas & pangkas logika alokasi

**Files:**
- Create: `apps/HR/src/lib/entitas.ts`, `apps/HR/src/lib/entitas.test.ts`, `apps/HR/src/hooks/useEntitas.ts`
- Modify: `apps/HR/src/lib/payrollAllocation.ts`, `apps/HR/src/lib/payrollAllocation.test.ts`, `apps/HR/src/lib/types.ts` (`StaffFinancials`/`PayrollRecord`/`Staff`: tambah `entitas_id?: string | null`)

**Interfaces:**
- Produces:
  - `export interface Entitas { id: string; kode: 'SPB' | 'AKBAR' | 'BARMEN' | string; nama: string; aktif: boolean; urutan: number }`
  - `export const ENTITAS_SPB_KODE = 'SPB'`
  - `export function labelEntitas(id: string | null | undefined, daftar: Entitas[]): string` — nama, atau `'PT Suka Profit Berkah'` bila null/tak dikenal.
  - `export function kelompokkanPerEntitas<T extends { entitas_id?: string | null }>(rows: T[], daftar: Entitas[]): Array<{ entitas: Entitas; rows: T[] }>` — urut `urutan`, entitas tanpa baris tidak dimunculkan, `entitas_id` null masuk SPB.
  - `export function useEntitas(): { data: Entitas[]; isLoading: boolean }` (react-query, `from('entitas').select('*').eq('aktif', true).order('urutan')`).
  - `payrollAllocation.ts` hanya mengekspor sisi-baca: `normalizePayrollAllocations`, `getMainPayrollAllocations`, `getComponentAllocationCompany`, `splitPayrollAmount`, `splitPayrollBreakdown`, `DEFAULT_PAYROLL_ALLOCATION`. **Dihapus:** `PAYROLL_COMPANIES`, `buildPayrollAllocations`, `payrollAllocationError`.

- [ ] **Step 1: Tulis tes gagal** `entitas.test.ts`:
  - `labelEntitas(null, daftar)` → `'PT Suka Profit Berkah'`; `labelEntitas(idBarmen, daftar)` → `'BARMEN'`.
  - `kelompokkanPerEntitas([{entitas_id:idAkbar},{entitas_id:null},{entitas_id:idSpb}], daftar)` → 2 grup, urutan `['SPB','AKBAR']`, SPB berisi 2 baris.
  - Di `payrollAllocation.test.ts`: pertahankan kasus Rendy/Yusuf/Fazri & 50/50 (riwayat) — semua tetap lolos; hapus tes `payrollAllocationError`/`buildPayrollAllocations`.

- [ ] **Step 2: Run** `cd apps/HR && ./node_modules/.bin/vitest run src/lib/entitas.test.ts` — Expected: FAIL module not found.

- [ ] **Step 3: Implementasi** berkas di atas.

- [ ] **Step 4: Run** `./node_modules/.bin/vitest run src/lib` dan `yarn type-check` — Expected: PASS. Agar type-check tetap hijau, `PAYROLL_COMPANIES`, `buildPayrollAllocations`, `payrollAllocationError` **belum dihapus** di task ini — tandai `/** @deprecated dihapus di Task 7 */`; Task 7 Step 3 yang menghapusnya.

- [ ] **Step 5: Commit** — `feat(hr): master entitas di klien, alokasi payroll jadi sisi-baca`.

---

### Task 5: HR — izin gaji di app

**Files:**
- Modify: `apps/HR/src/lib/authz.ts`, `apps/HR/src/components/layout/RoleContext.tsx`, `navConfig.ts`, `Sidebar.tsx`, `BottomNav.tsx`, `apps/HR/src/app/payroll/page.tsx`, `apps/HR/src/app/eom-closing/page.tsx`, `apps/HR/src/app/crew-bonus/page.tsx`, `apps/HR/src/app/actions/users.ts`, server action payroll lain yang memakai service role (cari: `grep -rln "SERVICE_ROLE_KEY" apps/HR/src/app/actions` lalu yang menyentuh `payroll_records|staff_financials|cash_advances`)
- Test: `apps/HR/src/lib/izinGaji.test.ts`

**Interfaces:**
- Produces:
  - `export function punyaIzinGaji(staff: { role: string; status?: string; boleh_lihat_gaji?: boolean | null }): boolean` di `apps/HR/src/lib/izinGaji.ts` — `admin|owner|developer` → true; `admin_hr` → `boleh_lihat_gaji === true`; lainnya false. (Cermin `can_write_payroll()`; `admin_finance` tak ada di app HR.)
  - `export async function requireIzinGaji(): Promise<{ userId: string; role: string }>` di `authz.ts` — seperti `requireRole` tapi select `role, status, boleh_lihat_gaji` dan pakai `punyaIzinGaji`; error `'Forbidden: butuh izin gaji'`.
  - `RoleContext` value + `bolehLihatGaji: boolean`.
  - `NavItem` + `butuhIzinGaji?: true`; ditandai pada `/payroll`, `/eom-closing`, `/crew-bonus`, `/perizinan/kasbon`.

- [ ] **Step 1: Tes gagal** `izinGaji.test.ts`: admin_hr tanpa flag → false; admin_hr flag true → true; owner → true; leader → false.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implementasi**: helper + `requireIzinGaji`; Sidebar/BottomNav menyaring item `butuhIzinGaji` bila `!bolehLihatGaji`; keempat halaman menampilkan kartu "Anda tidak punya izin melihat data gaji." bila `!bolehLihatGaji` (guard halaman, defense-in-depth); `users.ts` `createStaffSync`/`updateStaffSync`: bila payload membawa field finansial (`basic_salary`, `allowance_*`, `bank_*`, `entitas_id`, `boleh_lihat_gaji`) → panggil `requireIzinGaji()`, selain itu tetap `requireRole([...])`. Aksi payroll ber-service-role → `requireIzinGaji()`.
- [ ] **Step 4: Run** vitest + `yarn type-check` — Expected: PASS.
- [ ] **Step 5: Commit** — `feat(hr): menu & aksi gaji hanya untuk pemegang izin gaji`.

---

### Task 6: HR — PT di data karyawan

**Files:**
- Modify: `apps/HR/src/components/modules/StaffForm.tsx` (blok alokasi ±baris 1170–1240, skema zod baris 120, submit baris 539–627), `apps/HR/src/app/staff/page.tsx:421`, `apps/HR/src/components/modules/StaffTable.tsx:478`, `apps/HR/src/lib/filterStaff.ts`, `apps/HR/src/app/actions/users.ts` (baris 43–48, 165, 249–255, 373), `apps/HR/src/app/actions/bulkImportStaff.ts`, `apps/HR/src/lib/parseStaffCsv.ts`
- Test: `apps/HR/src/lib/parseStaffCsv` (tes baru `parseStaffCsv.entitas.test.ts`), `filterStaff` (tes PT)

**Interfaces:**
- Consumes: `useEntitas`, `labelEntitas` (Task 4); `bolehLihatGaji` (Task 5).
- Produces: `StaffFormValues.entitas_id: string` (wajib; bawaan id SPB); `payroll_allocations` **dihapus** dari `StaffFormValues` dan dari payload aksi (DB yang mengisi). Kolom CSV impor: `pt` berisi kode `SPB|AKBAR|BARMEN` (kosong → SPB; kode tak dikenal → error baris `'PT tidak dikenal: <nilai>'`). `filterStaff` menerima `entitasId?: string`.

- [ ] **Step 1: Tes gagal** — `parseStaffCsv` baris `pt=AKBAR` → `entitas_kode:'AKBAR'`; `pt=XYZ` → error `'PT tidak dikenal: XYZ'`; `filterStaff(rows, { entitasId: idBarmen })` hanya Darin & Idrus.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implementasi** — StaffForm: ganti seluruh blok alokasi (split %, override makan/kasbon/bonus, pratinjau split) dengan satu `<select>` "PT Pemberi Kerja" dari `useEntitas`; disabled + teks bantu bila `!bolehLihatGaji`; bagian finansial disembunyikan bila `!bolehLihatGaji`. StaffTable: kolom/badge PT (ganti tampilan alokasi). Staff page: filter PT di `StaffFilters`. Aksi server menulis `outlet_staff.entitas_id`; bulk import memetakan kode → id via `entitas`.
- [ ] **Step 4: Run** vitest + type-check — PASS. Smoke: `cd apps/HR && yarn dev`, buka `/staff`, ubah PT satu karyawan uji → tersimpan, `outlet_staff_riwayat` bertambah.
- [ ] **Step 5: Commit** — `feat(hr): PT pemberi kerja di form, tabel, filter & impor karyawan`.

---

### Task 7: HR — payroll per PT, slip & ekspor

**Files:**
- Modify: `apps/HR/src/app/payroll/page.tsx` (export ±baris 234, 475), `apps/HR/src/components/modules/PayrollTable.tsx` (±168–201, 484), `apps/HR/src/hooks/usePayrollMutations.ts` (203–257, 403–466: berhenti mengirim/menvalidasi `payroll_allocations`; select tambah `entitas_id`), `apps/HR/src/lib/pdfSalarySlip.ts` (header ±99, tanda tangan 418), `apps/HR/src/lib/whatsappSalarySlip.ts` (bila memuat nama perusahaan)
- Test: `apps/HR/src/lib/pdfSalarySlip.test.ts`, tes baru `apps/HR/src/lib/exportPayrollPerPt.test.ts`

**Interfaces:**
- Consumes: `kelompokkanPerEntitas`, `labelEntitas`, `useEntitas` (Task 4).
- Produces:
  - `generateSalarySlipPdf(slip, options?: { autoSave?: boolean; hrdSignatureBase64?: string; namaPt?: string })` — `namaPt` dicetak di bawah judul slip; tanda tangan `'HRD ' + (namaPt ?? 'PT Suka Profit Berkah')` (ganti literal "HRD Suka Profit Berkah,").
  - `export function barisEksporPerPt(records: PayrollRecord[], daftar: Entitas[]): { sheet: string; rows: Record<string, string | number>[] }[]` di `apps/HR/src/lib/exportPayrollPerPt.ts` — satu sheet per PT (nama sheet = `kode`), kolom `Nama, Bank, No Rekening, Atas Nama, THP`, baris terakhir `TOTAL`; plus sheet `RINGKASAN` (PT, jumlah karyawan, total THP).

- [ ] **Step 1: Tes gagal** — `barisEksporPerPt` 3 record (2 SPB THP 1.000.000 & 2.000.000, 1 AKBAR 500.000) → sheet `['SPB','AKBAR','RINGKASAN']`, baris TOTAL SPB THP 3.000.000; slip test: `namaPt:'PT Akbar Capital'` → teks PDF memuat `PT Akbar Capital` dan `HRD PT Akbar Capital`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implementasi** — Pemilih PT (`Semua PT` + tiap entitas) di header halaman payroll, menyaring tabel, total, dan aksi massal (kirim WA, unduh slip) berdasarkan `payroll_records.entitas_id`. Kolom "Alokasi Beban per PT" di ekspor lama diganti kolom `PT`. Tombol "Ekspor per PT" memakai `barisEksporPerPt`. Riwayat ber-split tetap dirender lewat `splitPayrollBreakdown` (sisi-baca). Finalisasi tidak diubah (tetap seluruh bulan). Hapus ekspor `@deprecated` dari Task 4 bila ada.
- [ ] **Step 4: Run** vitest + type-check + `cd apps/HR && ./node_modules/.bin/next build --webpack` — PASS. Smoke `/payroll` Desember: pilih AKBAR → 4 orang; BARMEN → 2 orang; slip Rendy bertuliskan PT Akbar Capital.
- [ ] **Step 5: Commit** — `feat(hr): payroll per PT — pemilih PT, nama PT di slip, ekspor per PT`.

---

### Task 8: Finance — pencairan menampilkan PT

**Files:**
- Modify: `apps/finance/src/hooks/usePayrollDisbursement.ts` (select ±baris 42: tambah `entitas_id, entitas:entitas_id(kode, nama)`), `apps/finance/src/app/payroll/components/PayrollView.tsx`

**Interfaces:**
- Consumes: pesan error Task 3.

- [ ] **Step 1:** Tampilkan badge PT per slip; slip non-SPB tidak ikut dihitung di `unpaid`/`totalUnpaid` dan checkbox-nya disabled dengan teks `'Dibayar PT <nama>, bukan dari rekening SS'`. Error RPC ditampilkan apa adanya lewat `toast.error`.
- [ ] **Step 2:** `cd apps/finance && ./node_modules/.bin/vitest run` + `yarn type-check` — PASS. Smoke: halaman payroll finance Desember, slip Rendy tampil disabled.
- [ ] **Step 3: Commit** — `feat(finance): pencairan gaji hanya slip PT Suka Profit Berkah`.

---

### Task 9: Dokumentasi

**Files:**
- Create: `docs/sesi/2026-12-11-entitas-pt-payroll-db-hr-finance.md` (`# Session 2026-12-11: Entitas PT & Pemisahan Payroll (DB + HR + finance)`) — keputusan owner (Spec #1–#10), migration & status apply, temuan Gian (outlet dipindah tanpa jejak), dampak Laba Rugi SS (Darin & Idrus + uang makan/bonus Rendy/Yusuf/Fazri keluar dari beban SS mulai Desember), sisa: nama legal BARMEN, kasbon non-SPB (sementara ditutup).
- Modify: `docs/sesi/README.md` (1 baris), `CLAUDE.md` — indeks sesi + butir di **Aturan & Gotcha Lintas Sesi → Akses & keamanan / Laporan & uang**:
  - "PT pemberi kerja = `outlet_staff.entitas_id`; `payroll_allocations` diisi trigger — jangan ditulis dari app. Nama entitas SPB dikunci (dibaca literal di finance/admin)."
  - "Izin gaji = `can_read_payroll()`/`can_write_payroll()` + `outlet_staff.boleh_lihat_gaji` untuk `admin_hr`; jangan menambah role ke daftar gaji tanpa melewati fungsi ini."
- [ ] **Step 1:** Tulis berkas di atas; jalankan `python scripts/changelog/bangkitkan_changelog.py` setelah merge.
- [ ] **Step 2: Commit** — `docs: sesi entitas PT & payroll`.

---

## Urutan & gerbang

1. Task 1 → 2 → 3 (DB) **ditulis & diuji di transaksi ROLLBACK dulu**; apply ke produksi hanya setelah user menyetujui ketiga berkas migration.
2. Task 4–8 setelah DB live (UI butuh kolom baru). Task 4+6+7 boleh satu PR bila type-check perlu.
3. Merge ke `main` = deploy otomatis HR & finance (path filter) — lakukan **sebelum** HR men-generate payroll Desember.
