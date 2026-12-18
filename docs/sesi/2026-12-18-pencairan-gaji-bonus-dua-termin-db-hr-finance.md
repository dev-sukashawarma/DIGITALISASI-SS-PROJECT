# Session 2026-12-18: Pencairan gaji & bonus dua termin (DB + HR + finance)

Rencana & checklist: [docs/plans/2026-12-18-pencairan-gaji-bonus-dua-termin.md](../plans/2026-12-18-pencairan-gaji-bonus-dua-termin.md).

## Keputusan owner
- Gaji dicairkan **tgl 1**, bonus **tgl 3** bulan berikutnya, lewat **payroll bank** (di luar sistem).
- Termin bonus = bonus penjualan (crew/AM/RM) + reward absensi + **lembur** = kolom `payroll_records.bonus`.
- Potongan (kasbon, BPJS, telat) dari gaji dulu; kekurangannya memotong bonus.
- Rekening Utama di sistem hanya buku internal: **tidak** perlu file bank, cukup dicatat.
- Bonus belum final saat gaji difinalisasi → HR finalisasi dua tahap.
- Sebagian karyawan beda bank → finance boleh mencairkan sebagian slip (centang) sebagai batch susulan.

## Yang dikerjakan
- **DB** `20261218120000_payroll_dua_termin.sql` (**BELUM di-apply**):
  - kolom `gaji_neto` (dibekukan saat gaji final), `bonus_status`, status/tanggal/batch per termin;
  - tabel `payroll_pencairan` (1 batch = 1 debit payroll bank = 1 `cash_transaction`, `source_type='payroll'`, `source_id` = id batch);
  - trigger `trg_payroll_records_zz_dua_termin`: kunci komponen gaji saat final, kunci bonus saat bonus final, `total_salary = greatest(0, gaji_neto + bonus)`, `payment_status` jadi turunan dua termin;
  - RPC `cairkan_payroll` (penjaga `kas_pencatat_ok()`), `finalisasi_bonus_payroll`; `sync_payroll_payment` paham batch & riwayat per slip; `disburse_payroll` dimatikan.
- **Finance** `/payroll`: pilih termin, nominal & status per termin, centang slip, daftar batch, default bulan lalu.
- **HR** Payroll: "Finalisasi Gaji (semua PT)", "Finalisasi Bonus", "Edit Bonus" pada slip bergaji final, badge dua termin; impor massal menulis status huruf kecil.

## Belum / perlu tindakan
- [ ] Apply migration (periksa dulu `schema_migrations`; jangan `db push` polos).
- [ ] Jalankan `supabase/verifikasi/payroll_dua_termin/t1_termin.sql` → harus `LULUS`.
- [ ] Smoke test: slip Desember 2026 → finalisasi gaji → cairkan gaji 1 Jan → finalisasi bonus → cairkan bonus 3 Jan.

## Gotcha
- `nominal_gaji` tidak berubah saat bonus diedit (bergantung `gaji_neto` saja), jadi bonus aman diubah setelah gaji cair.
- Antara finalisasi gaji dan finalisasi bonus, `total_salary` (dan angka gaji di laporan) masih bisa berubah karena bonusnya.
- Rumus termin ada di DB (`cairkan_payroll`) + `terminPayroll.ts` finance & HR (dijaga `terminPayroll.parity.test.ts`).
