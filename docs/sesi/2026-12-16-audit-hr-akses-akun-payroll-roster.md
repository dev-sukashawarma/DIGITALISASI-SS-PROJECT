# Session 2026-12-16: Audit HR — akses akun, payroll, roster, EOM (DB + apps/HR + edge functions)

Audit read-only 4 agen atas seluruh halaman `apps/HR` (performa + bug), lalu blok "perbaiki dulu" (keamanan & uang). Branch `fix/hr-audit`.

## Diperbaiki
- **Pengambilalihan akun.** Fungsi edge `admin-reset-password` hanya mengecek peran pemanggil → admin_hr (tanpa izin gaji) bisa mereset password owner lalu masuk sebagai owner. Aturan baru "siapa boleh mengelola akun siapa":
  - owner/developer → semua akun; admin → bukan owner/developer; admin_hr → bukan owner/developer/admin; peran lain (spv, leader) → bukan owner/developer/admin/admin_hr.
  - Tak ada yang boleh mengubah peran/status/menghapus akun sendiri. Pemanggil wajib `status = 'active'`.
  - Dua salinan, ubah bersamaan: `apps/HR/src/lib/peranAkun.ts` (+ tes) dan `supabase/functions/_shared/admin-guard.ts`.
  - Dipasang di `users.ts` (create/update/delete/hardDelete/deactivate) dan edge `admin-reset-password`, `admin-set-status`, `admin-update-staff`, `admin-create-staff`, `delete-staff`. Edge update/create juga kini menolak field gaji & peran pembaca gaji tanpa izin gaji (cermin `can_write_payroll()`).
  - `hardDeleteStaffSync` kini hanya admin/owner (sesuai komentarnya).
- **Emergency Backup**: 3 action baca (data NIK & no. HP) tanpa `requireRole` — kini wajib peran HR; teks pencarian dibersihkan dari sintaks filter PostgREST.
- **Payroll**: Generate hanya meng-INSERT slip yang belum ada (dulu upsert mengembalikan slip final/dibayar ke draft); `updateSlip` menolak slip final; galat RPC bonus penjualan kini menggagalkan proses (dulu bonus diam-diam 0 + toast sukses).
- **Roster** menulis jadwal ke `attendance_logs` berstatus `hadir` (dihitung pool bonus crew & payroll). Kini tabel sendiri `shift_roster`.
- **EOM Closing** adalah purwarupa (angka tetap di kode); RPC `submit_eom_verification` **tidak ada di DB**, galat ditelan lalu tampil "BERHASIL… terkunci". Kini galat ditampilkan, banner DATA CONTOH, kirim ditahan (`DATA_CONTOH = true`).

## Migration & deploy
- `20261216120000_shift_roster_terpisah_dari_absensi` — **APPLIED** 16 Des 2026 via `execute_sql` + stempel manual (tanpa `DROP POLICY IF EXISTS`, policy belum ada). Diverifikasi katalog: RLS on, policy `is_hr_pusat()`, anon tanpa grant.
- Edge functions di-deploy via CLI (`--use-api`): admin-* v18, delete-staff v19, `verify_jwt` tetap true. Smoke: tanpa login → 401.
- 1 baris roster lama di `attendance_logs` (15 Sep 2026, `hadir`, notes label shift) **sengaja dibiarkan** — bulan sudah closing.

## Performa (lanjutan sesi yang sama)
- `RoleProvider` tidak lagi menunggu `getSession()`: peran dihitung dari `initialStaff` layout server, cangkang tampil begitu hydrate (server tetap spinner → tanpa risiko hydration mismatch). Akun nonaktif kini diarahkan ke Portal. `AuthProvider` (@suka/auth, dipakai semua app) sengaja tidak diubah.
- `src/app/loading.tsx` — kerangka halaman untuk semua rute (root layout dinamis karena cookie).
- `/penjualan`: `initialRequest` server kini memuat `xenditFilter` → laporan awal tak dihitung 2×. **Bug yang sama ada di page admin-dashboard & finance** (belum disentuh).
- Realtime `usePayroll` & `useStaff`: debounce (2 dtk / 1,5 dtk), channel unik `useId`, event slip periode lain diabaikan; `refetchInterval` 60 dtk `useStaff` dihapus.
- Bundle: modal halaman karyawan via `next/dynamic`, `xlsx` di bonus harian via `await import`, `useStaff` di /crew-bonus hanya saat modal rotasi AM dibuka. Diukur dari `page_client-reference-manifest` build webpack: **/staff & /pt/*/karyawan 1.248 → 602 KB, /crew-bonus 1.060 → 636 KB**.
- Emergency Backup: N+1 query kehadiran → satu query berpaginasi (`.range`) lalu dicocokkan di JS.

## Bug payroll (lanjutan sesi yang sama)
- **Finalisasi atomik** — RPC `finalisasi_slip_payroll(uuid[])` (migration `20261216140000`, **APPLIED** + distempel). SECURITY INVOKER, cek `can_write_payroll()`, kunci slip `FOR UPDATE`, lewati yang bukan draft → klik ganda/dua tab tidak lagi memotong kasbon 2×. Potongan = `deduction_kasbon` atau angka "Kasbon Rp…" di catatan (regex sama dengan TS); ditolak bila melebihi sisa. Tanggal bayar WIB. Diuji dalam transaksi yang di-rollback: panggilan ke-2 → semua `dilewati`.
- **Bayar cicilan atomik** — RPC `bayar_cicilan_kasbon(id, amount, note)` (migration `20261216143000`, **APPLIED**). Sisa dibaca di DB (bukan dari klien), kunci baris, tolak lebih bayar, `paid_off` otomatis. `currentRemaining` di hook kini diabaikan.
- **Bonus manual tak hilang saat sinkron** — helper `tentukanBonusSlip` (bonus POS → reward absensi → `sales_bonus` manual) dipakai Generate, `buildPayrollRecordRow`, sinkron absensi & sinkron bonus.
- **Batas 1.000 baris** — rekap `attendance_logs` payroll & daftar staf berkasbon (`HalamanPayroll`) kini berpaginasi; error query dilempar, bukan dianggap 0.
- **WAHA** — kunci API server hanya dikirim ke URL WAHA server sendiri; URL kustom dari form wajib membawa kunci sendiri. ⚠️ Kunci literal `DEFAULT_WAHA_API_KEY` ada di `lib/waha.ts` (repo publik) — **perlu dirotasi** di server WAHA + env `WAHA_API_KEY`, lalu literal dihapus.
- Tanggal cetak slip PDF memakai `Asia/Jakarta`; pencarian kasbon membuang karakter filter PostgREST sebelum `.or()`; ekspor CSV karyawan tanpa izin gaji tidak lagi memuat kolom gaji/rekening berisi 0 palsu.
- Belum: `PayrollRecord` untuk WA masih dikirim dari klien (pengirim sudah wajib izin gaji).

## Impor massal karyawan (lanjutan sesi yang sama)
Per 16 Des fitur belum pernah dipakai di produksi (0 kasbon `Kasbon Periode %`, 0 slip Jan 2026) → tak ada data yang perlu dibersihkan. Sudah ada 3 nama karyawan kembar di `outlet_staff`.
- **Pencocokan** hanya lewat nama dan hanya bila tepat 1 karyawan; nama kembar di DB atau muncul >1× di berkas → baris gagal dengan pesan (dulu menimpa orang yang salah). Username baru dijamin unik; daftar karyawan dibaca berpaginasi.
- **Periode** tidak lagi default Januari 2026: pilihan bawaan "Tanpa payroll" (hanya data karyawan). Bila periode dipilih, slip yang sudah final tidak ditimpa; draft diperbarui, yang belum ada dibuat.
- **Status bayar** PAID hanya bila berkas menyatakan PAID/LUNAS/SUDAH; kosong = UNPAID.
- **Angka**: `parseCurrency` mengenali desimal (`1.500.000,50` dulu jadi ×100) dan tanda minus; tes `parseStaffCsv.angka.test.ts`.
- **Kasbon** riwayat dicatat sekali per karyawan per periode; error tulis (termasuk penjaga `cash_advances_hanya_spb`) kini dilaporkan per baris, bukan ditelan. "Update data jika sudah ada" dimatikan → karyawan lama benar-benar tidak disentuh (`skippedCount`).

## Sisa (temuan audit, belum dikerjakan)
- Performa: beranda 3 query `outlet_staff` (`useStaff` + `useContracts('all')` + direktori); onboarding & payroll await berurutan; lencana sidebar menunggu direktori.
- Bug: semua jenis cuti memotong kuota tahunan (butuh keputusan owner); kartu "Kontrak segera habis" menghitung mantan karyawan; zona waktu UTC di banyak "hari ini"; batas 1.000 baris (onboarding); Bot HRD auto-eksekusi persetujuan.
- Salinan `biayaXendit.ts` & `ReportsView` HR menyimpang dari admin (tes paritas gagal) dan CI tidak menjalankan tes HR.
- Omzet Food Apps sejak 11 Des: gross pakai `total_amount` (sudah net promo POS) — kode bersama admin/finance/HR, perlu dicek terpisah.
- `create-staff` (edge lama) membolehkan spv membuat spv; belum disentuh.
