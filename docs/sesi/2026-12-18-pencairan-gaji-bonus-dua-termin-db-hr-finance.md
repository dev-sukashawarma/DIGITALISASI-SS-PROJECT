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
- **DB** `20261218120000_payroll_dua_termin.sql` (**APPLIED 18 Des 2026** via `supabase db query --linked -f`, distempel manual ke `schema_migrations`):
  - kolom `gaji_neto` (dibekukan saat gaji final), `bonus_status`, status/tanggal/batch per termin;
  - tabel `payroll_pencairan` (1 batch = 1 debit payroll bank = 1 `cash_transaction`, `source_type='payroll'`, `source_id` = id batch);
  - trigger `trg_payroll_records_zz_dua_termin`: kunci komponen gaji saat final, kunci bonus saat bonus final, `total_salary = greatest(0, gaji_neto + bonus)`, `payment_status` jadi turunan dua termin;
  - RPC `cairkan_payroll` (penjaga `kas_pencatat_ok()`), `finalisasi_bonus_payroll`; `sync_payroll_payment` paham batch & riwayat per slip; `disburse_payroll` dimatikan.
- **Finance** `/payroll`: pilih termin, nominal & status per termin, centang slip, daftar batch, default bulan lalu.
- **HR** Payroll: "Finalisasi Gaji (semua PT)", "Finalisasi Bonus", "Edit Bonus" pada slip bergaji final, badge dua termin; impor massal menulis status huruf kecil.

## Belum / perlu tindakan
- [x] Apply migration — objek diverifikasi di katalog; backfill: 0 slip final dengan total ≠ rumus.
- [x] `supabase/verifikasi/payroll_dua_termin/t1_termin.sql` → `LULUS` (9 skenario), tanpa sisa data uji.
- [ ] Smoke test: slip Desember 2026 → finalisasi gaji → cairkan gaji 1 Jan → finalisasi bonus → cairkan bonus 3 Jan.

## Gotcha
- Sampai branch di-merge, halaman Pencairan Gaji versi LAMA di produksi memanggil `disburse_payroll` yang kini menolak — pencairan gaji harus menunggu merge.
- `nominal_gaji` tidak berubah saat bonus diedit (bergantung `gaji_neto` saja), jadi bonus aman diubah setelah gaji cair.
- Antara finalisasi gaji dan finalisasi bonus, `total_salary` (dan angka gaji di laporan) masih bisa berubah karena bonusnya.
- Rumus termin ada di DB (`cairkan_payroll`) + `terminPayroll.ts` finance & HR (dijaga `terminPayroll.parity.test.ts`).

## Lanjutan (18 Des sore): redesign, tombol pintas, batch langsung dibayar

- **Redesign Pencairan Gaji (finance):** kartu termin Gaji/Bonus jadi pemilih termin, chip bank, karyawan tanpa rekening otomatis keluar dari batch, bar aksi sticky, modal konfirmasi, tanda "Final HR" per slip & per termin.
- **HR:** tombol pintas "Gaji + Bonus sekaligus" (guard kasbon + modal yang sama, lalu `finalisasi_bonus_payroll`). Urutan dijaga DB: slip yang gajinya draft tidak bisa bonus final — trigger diam-diam mengembalikan `bonus_status` ke draft (tanpa error), RPC hanya mengunci slip `finalized`.
- **Temuan:** finance tidak punya layar approve `cash_transaction` `pending_approval` (menu Transaksi = alias Rekening & Mutasi), dan `approve_cash_transaction` menolak maker = checker. Batch gaji akan menggantung selamanya.
- **Keputusan owner:** batch **langsung dibayar, 1 orang** (payroll bank sudah terkirim saat dicatat). Migration `20261218150000_payroll_cair_langsung_dibayar.sql` (APPLIED + distempel): `cairkan_payroll` menulis transaksi `paid` (saldo turun saat INSERT lewat `cash_apply_balance`), batch `dibayar`, slip `paid`. RPC baru `batalkan_pencairan_payroll(id, alasan)` (kas_pencatat_ok, alasan wajib): transaksi → `void`, saldo dibalik, slip kembali unpaid. Verifikasi `t1_termin.sql` diperbarui — LULUS.
- **Keputusan owner (lanjutan):** sumber dana gaji & bonus selalu **Rekening Utama (bank)**, saldo tercatat **boleh minus** (yang penting transaksi tercatat). UI: pemilih rekening diganti tampilan tetap + peringatan minus. DB: migration `20261218160000_payroll_sumber_rekening_utama.sql` (APPLIED + distempel) — `cairkan_payroll` menolak lokasi selain `grup='utama' AND kind='bank'`. Verifikasi t1 skenario (2b) — LULUS. SOP PDF: `docs/sop/SOP-Pencairan-Gaji-Bonus-Akhir-Bulan.pdf`.

## Jadwal periode Desember 2026 & akhir bulan di akhir pekan

- **Gaji Desember:** HR Finalisasi Gaji **Kamis 31 Des 2026**; finance membuat jadwal payroll bank untuk cair **Jumat 1 Jan 2027** (libur nasional — aman karena terjadwal di bank).
- **Bonus Desember dimundurkan ke Senin 4 Jan 2027** (3 Jan = Minggu; 1–3 Jan tidak ada hari kerja). Pagi 4 Jan: HR **Sinkron Bonus & Reward** → **Finalisasi Bonus** → finance transfer & **Catat Pencairan** termin bonus periode Desember 2026.
- **Aturan umum:** bila tanggal terakhir bulan jatuh Sabtu/Minggu, HR Finalisasi Gaji hari **Jumat** dan JANGAN memakai tombol "Gaji + Bonus sekaligus"; bonus disinkron & dikunci di hari kerja berikutnya. Denda telat Sabtu/Minggu terakhir tidak terhitung (gaji sudah terkunci).
- Tanggal transaksi pencairan di Mutasi = saat tombol Catat ditekan (`now()`), belum bisa diisi manual.
- Modal finalisasi HR (gaji/bonus, semua & per slip) kini menampilkan nominal per termin — branch `fix/hr-modal-finalisasi`.
- **Slip November 2026 ditandai dibayar di luar sistem** (18 Des, permintaan user; November sudah tutup buku): 97 slip final (SPB 93 + AKBAR 4) → `gaji_/bonus_payment_status = 'paid'`, `*_paid_at = 2026-12-01 00:00 WIB`, TANPA `cash_transaction` / `payroll_pencairan` (saldo Rekening Utama tidak berubah). Slip final September (63, paid_at 1 Okt) & Oktober (100, paid_at 1 Nov) ditandai sama (permintaan user). Sejak itu semua slip final s/d November berstatus dibayar; Desember 2026 = periode pertama yang dicatat lewat halaman Pencairan Gaji.
- Halaman Pencairan Gaji finance: panel "Yang harus ditransfer" (total, per bank, tidak ikut) + Export Excel (sheet Transfer & Rincian Gaji); tabel per karyawan dilipat.
