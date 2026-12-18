# Plan: Pencairan Gaji & Bonus Dua Termin (DB + HR + finance)

Tanggal: 2026-12-18 · Status: kode selesai di branch `feat/payroll-dua-termin`; migration BELUM di-apply

## Keputusan owner (18 Des 2026)

| Hal | Keputusan |
|---|---|
| Termin **Gaji** | dicairkan **tgl 1** bulan berikutnya: gapok + uang makan + transport + komunikasi + tunjangan jabatan − potongan |
| Termin **Bonus** | dicairkan **tgl 3**: bonus penjualan (crew/AM/RM) + reward absensi + lembur (= kolom `payroll_records.bonus`) |
| Potongan | kasbon + BPJS + telat dipotong dari gaji dulu; kekurangannya dipotong dari bonus |
| Transfer | lewat payroll bank, di LUAR sistem. Sistem hanya MENCATAT (tanpa file bank). Rekening Utama = buku internal |
| Rekening karyawan | mayoritas satu bank, beberapa beda bank → finance boleh mencairkan sebagian slip (batch susulan) |
| Finalisasi HR | **dua tahap**: Finalisasi Gaji (sebelum tgl 1, memotong kasbon) lalu Finalisasi Bonus (paling lambat tgl 2) |

## Rumus termin (tanpa kolom nominal baru)

`total_salary = max(0, G + B − D)` (G = komponen gaji, B = `bonus`, D = `deductions`).

- `nominal_gaji  = greatest(0, total_salary − bonus)` = max(0, G − D)
- `nominal_bonus = total_salary − nominal_gaji`

Kalau D > G, sisanya otomatis memotong bonus. `nominal_gaji` tidak berubah saat bonus diedit, jadi bonus aman diubah walau gaji sudah cair. `total_salary` tetap THP penuh, sehingga Laba Rugi, alokasi PT, dan ringkasan payroll tidak perlu diubah.

## Desain DB

- `payroll_records` + kolom:
  - `bonus_status` (`draft`|`final`), `bonus_final_at`, `bonus_final_by`
  - `gaji_payment_status`, `gaji_pencairan_id`, `gaji_paid_at`
  - `bonus_payment_status`, `bonus_pencairan_id`, `bonus_paid_at`
- `payment_status` lama dipertahankan sebagai **turunan**: `paid` bila kedua termin `paid`, `pending` bila salah satu sedang diajukan. Pembaca lama (badge HR, bot, ekspor) tetap jalan.
- Tabel baru `payroll_pencairan` (satu batch = satu debit payroll bank): periode, `termin`, `cash_location_id`, `cash_transaction_id`, `total`, `jumlah_slip`, `created_by`. Wajib `REVOKE ALL … FROM anon, authenticated` plus policy baca finance/HR.
- RPC `cairkan_payroll(p_month, p_year, p_termin, p_location, p_slip_ids uuid[] DEFAULT NULL)`:
  - penjaga `kas_pencatat_ok()` (BUKAN `is_finance()`);
  - hanya slip SPB;
  - termin gaji butuh `status='finalized'`, termin bonus butuh `bonus_status='final'`;
  - **satu** `cash_transaction` sebesar total batch (`source_type='payroll_batch'`);
  - slip bernominal 0 langsung ditandai `paid` tanpa transaksi.
- Trigger sinkron: transaksi batch disetujui → slip termin itu `paid`. Ditolak/void → slip kembali `unpaid` dan lepas dari batch.
- Penjaga DB: slip `finalized` tidak boleh diubah di field gaji/potongan. Field bonus terkunci setelah `bonus_status='final'`. RPC `ubah_bonus_slip` untuk mengedit bonus di antara tgl 1–2.
- `finalisasi_bonus_payroll(p_slip_ids)`: butuh gaji sudah final dan `can_write_payroll()`.
- `disburse_payroll` lama: tolak periode ≥ Des 2026 (arahkan ke RPC baru). Backfill slip lama: `gaji_/bonus_payment_status` disalin dari `payment_status`, `bonus_status='final'` untuk slip yang sudah final.
- Sebelum `CREATE OR REPLACE`: `grep -rn "disburse_payroll\|sync_payroll_payment" supabase/migrations/` (ranjau 2030).

## Checklist

### DB
- [x] Migration kolom + tabel `payroll_pencairan` + backfill — `supabase/migrations/20261218120000_payroll_dua_termin.sql`
- [x] RPC `cairkan_payroll`, `finalisasi_bonus_payroll` (ubah bonus = UPDATE biasa, dijaga trigger — RPC `ubah_bonus_slip` tidak diperlukan)
- [x] Trigger sinkron batch + turunan `payment_status` + penjaga edit slip final
- [x] `disburse_payroll` dimatikan (RAISE) — semua periode lewat `cairkan_payroll`
- [ ] Verifikasi SQL ditulis (`supabase/verifikasi/payroll_dua_termin/t1_termin.sql`) — BELUM dijalankan (konektor Supabase belum login)

### HR (`apps/HR`)
- [x] Tombol **Finalisasi Gaji** dan **Finalisasi Bonus** (massal + per slip)
- [x] Edit bonus di slip yang gajinya sudah final (`EditBonusModal`), Sinkron Bonus juga jalan untuk slip itu
- [x] Badge status bayar dua termin (`lib/payroll/statusBayar.ts` + tes)
- [x] Perbaiki impor massal: status termin huruf kecil (`bulkImportStaff.ts`)

### Finance (`apps/finance/src/app/payroll`)
- [x] Pilih termin Gaji (tgl 1) / Bonus (tgl 3); default bulan lalu
- [x] Tabel: nominal gaji, nominal bonus, status per termin; centang slip (batch susulan karyawan beda bank)
- [x] Daftar batch periode itu + status approval
- [x] `lib/payroll/terminPayroll.ts` (+ salinan HR, tes paritas) & `slipSiapCairSs` + tes

### Penutup
- [x] type-check finance lolos; HR hanya error lama di `botHrd/*` & `exportPayrollLengkap.ts` (tak disentuh); tes payroll finance 22/22, HR 13/13
- [x] Catatan sesi `docs/sesi/` + aturan baru di CLAUDE.md (termin gaji/bonus)
