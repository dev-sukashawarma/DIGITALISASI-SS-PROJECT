# Session 2026-12-19: Pengumuman dibuat dari web (HR + admin-dashboard)

Halaman **Pengumuman** di `apps/HR` (`/pengumuman`) dan `apps/admin-dashboard`
(`/dashboard/pengumuman`): buat pengumuman (semua / outlet / role, gambar opsional),
daftar yang sudah terbit, dan daftar pembaca. Komponennya satu, di
`packages/design-system/src/pengumuman/`.

## Siapa yang bisa

`admin`, `admin_hr`, `developer`. Owner masuk app HR tetapi tidak melihat menunya.
`admin_hr` memakai app HR (akses admin-dashboard dicabut 14 Okt 2026).
Penegaknya database (`buat_pengumuman`, `pengumuman_pembaca`), bukan tampilan.

## Database

Tidak ada migration baru. Migration-nya ada di repo Suka SuperApp Android
(`plan/20300260000000_pengumuman.sql`) dan **sudah diterapkan** di produksi 2026-12-19
lewat SQL Editor/MCP, jadi tidak tercatat di riwayat `schema_migrations`.

## Belum selesai

- Edge function `send-pengumuman-push` **belum di-deploy**: penerima tidak mendapat notifikasi.
- Versi SuperApp Android yang menampilkan pengumuman **belum dirilis**.
- Penerima hanya membaca di SuperApp; web ini hanya untuk membuat dan memantau.
- Pengumuman tidak bisa diubah atau dihapus dari aplikasi mana pun.
