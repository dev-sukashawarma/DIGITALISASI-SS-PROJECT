# Session 2026-12-11: Entitas PT & Pemisahan Payroll (DB + HR + finance)

Branch `feat/entitas-payroll`. Rencana: `docs/plans/2026-12-11-entitas-pt-payroll.md`.

## Keputusan owner (grilling 11 Des 2026)
1. **Satu karyawan = satu PT pemberi kerja** (`outlet_staff.entitas_id`). Tiga entitas: **SPB** (PT Suka Profit Berkah), **AKBAR** (PT Akbar Capital), **BARMEN** (lini Barmen/E-Commerce Akbar; nama legal belum ada).
2. **Bagi-biaya per persen/komponen dihapus.** 100% semua komponen gaji (gapok, uang makan, bonus, kasbon) ke PT pemberi kerja.
3. Irsyad 100% SPB mulai Desember.
4. Pemisahan hanya di tampilan; semua admin boleh melihat semua PT.
5. **Izin gaji per orang:** `admin_hr` hanya boleh melihat/mengubah gaji bila `outlet_staff.boleh_lihat_gaji = true` (Indra ya, Gian tidak). `staff_financials` ikut dikunci.
6. Penugasan Desember: AKBAR = Tri Gusfri Nasnur, Rendy Irawan, Maulana Yusuf, Muhammad Fazri Ardiansyah. BARMEN = Ahmad Darin, Muhammad Idrus. Sisanya SPB (termasuk Gilang, Ismansyah, Gian).
7. Gian dikembalikan ke outlet KANTOR PUSAT (sebelumnya nyangkut di GUDANG SS ONLINE tanpa jejak siapa yang memindah) → kini ada `outlet_staff_riwayat`.
8. Slip menyebut nama PT; ada ekspor per PT; finalisasi tetap sekali sebulan untuk semua PT.
9. **Kasbon (sementara):** karyawan non-SPB tidak bisa mengajukan kasbon baru. Pencairan gaji dari rekening SS hanya slip SPB.

## Migration (APPLIED ke produksi 11 Des 2026, disetujui user; terstempel di schema_migrations)
| Berkas | Isi |
|---|---|
| `20261211150000_entitas_pt.sql` | tabel `entitas` + kunci nama SPB, `outlet_staff.entitas_id`, `payroll_records.entitas_id`, trigger pengisi `payroll_allocations` (100% PT) di `staff_financials` & slip draft, penugasan per nama, backfill riwayat, Gian → KANTOR PUSAT |
| `20261211150100_akses_gaji_per_orang.sql` | `boleh_lihat_gaji`, patch `can_read_payroll`/`can_write_payroll`, RLS `staff_financials`, penjaga kolom PT/izin, `outlet_staff_riwayat` |
| `20261211150200_kasbon_cair_hanya_spb.sql` | tolak kasbon non-SPB, `disburse_payroll` hanya slip SPB |

Uji: `supabase/verifikasi/entitas_pt/t1_entitas.sql`, `t2_akses_gaji.sql`, `t3_kasbon_cair.sql` — **ketiganya LULUS di produksi** setelah apply (error `Tn LULUS`, transaksi dibatalkan). Apply lewat `supabase db query --linked -f` dari repo utama (worktree tidak ter-link), tiap berkas dibungkus `BEGIN/COMMIT`.

**Urutan deploy:** migration dulu → merge ke `main` (auto-deploy HR & finance) → baru HR men-generate payroll Desember. Kalau app ter-deploy sebelum migration, halaman `/staff` dan `/payroll` HR error (kolom/relasi `entitas` belum ada).

## Temuan review akhir (diperbaiki sebelum merge)
- **admin_hr tanpa izin bisa menaikkan perannya sendiri** (policy `outlet_staff_admin_all` = `is_admin()` memuat admin_hr) → trigger `trg_outlet_staff_00_jaga_kolom_gaji` kini `BEFORE INSERT OR UPDATE` dan menolak memberi/mencabut peran owner/admin/developer/admin_finance/finance tanpa izin gaji; `createStaffSync`/`updateStaffSync` ikut memeriksa.
- **Kasbon & cicilan masih ditulis/dibaca lewat `is_hr_pusat()`** → policy tulis `cash_advances` & `cash_advance_payments` dipindah ke `can_write_payroll()`.
- **Draft lama (256 slip Jul–Nov) akan ditulis ulang trigger** → trigger draft & sinkron PT hanya untuk periode ≥ Desember 2026.
- **Aksi WhatsApp slip gaji (`apps/HR/src/app/actions/waha.ts`) tanpa cek login** (sudah ada sebelum branch ini) → kini `requireIzinGaji()`.

## Dampak Laba Rugi SS
Mulai Desember 2026, gaji Darin & Idrus (BARMEN) serta uang makan/bonus Rendy, Yusuf, Fazri (dulu ditanggung SPB lewat override komponen) keluar dari beban gaji SS. Pembaca finance/admin (`getSukaShawarmaPayrollShare` dkk.) tidak diubah: mereka membaca `payroll_allocations`, yang kini diisi trigger.

## Sisa
- Nama legal BARMEN.
- Kasbon karyawan non-SPB (sementara ditutup) — perlu keputusan sumber dana.
- `disburse_payroll` masih dijaga `is_finance()` (penjaga palsu, catatan lama).
- `rangkumanPenjualan.parity.test.ts` HR sudah gagal di `main` sebelum branch ini.
