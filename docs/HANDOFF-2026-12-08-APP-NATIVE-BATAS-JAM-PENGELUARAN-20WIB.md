# Handoff: Aplikasi Native, Batas Jam Pengeluaran 20:00 & Approval Finance Tanpa Batas Waktu

**Tanggal:** 8 Des 2026
**Untuk:** Rendy (repo `SUPER-APPS-SS-MOBILE` dan POS kasir native tablet)
**Lanjutan dari:** `docs/HANDOFF-2026-11-26-APP-NATIVE-PENGELUARAN-DAN-BATAS-JAM-FINANCE.md`
**Migrasi server:** `supabase/migrations/20261208100000_batas_jam_pengajuan_outlet_finance_bebas.sql` (sudah LIVE 8 Des 2026)

---

## 1. Ringkasan

Keputusan owner 8 Des 2026:

| Aturan | Sebelum | Sekarang |
|---|---|---|
| Pengajuan top up petty cash (Leader) | 09:00–16:00 WIB | 09:00–16:00 WIB (**tidak berubah**) |
| Pengajuan pengeluaran outlet (POS) | 06:00–21:00 WIB | **06:00–20:00 WIB** |
| Pencairan top up oleh Finance | Maks. 17:00 WIB, hari yang sama | **Kapan saja**, termasuk pengajuan hari sebelumnya |
| Auto-batal top up pukul 17:00 WIB (`pg_cron`) | Aktif | **Dihapus** |
| Approval pengeluaran oleh Finance | Tanpa batas | Tanpa batas (tidak berubah) |

Server sudah menegakkan aturan baru. **Aplikasi native tidak rusak tanpa perubahan**; yang perlu diubah hanya tampilan agar sesuai aturan.

---

## 2. POS Kasir Native (Tablet): WAJIB

Acuan implementasi web: `apps/pos-kasir/app/kasir/shift/page.tsx`.

1. **Cek jam pengajuan pengeluaran:** ganti batas tutup dari jam 21 ke **jam 20** (zona `Asia/Jakarta`).
   - Lama: `hour >= 6 && hour < 21`
   - Baru: `hour >= 6 && hour < 20`
2. **Teks** (ganti semua `21:00` → `20:00`):
   - Banner tutup: "Pengajuan pengeluaran outlet ditutup. Batas pengajuan maksimal pukul **20:00 WIB** (dibuka kembali pukul 06:00 WIB)."
   - Info form: "Pengeluaran diajukan maksimal pukul **20:00 WIB** dan masuk antrean Approval Finance. …"
   - Tombol saat tutup: "Pengajuan Tutup (Maks. 20:00 WIB)"
   - Pesan galat lokal: "Pengajuan pengeluaran outlet hanya dapat dilakukan pukul 06:00 hingga 20:00 WIB."

**Bila belum diubah:** pukul 20:00–21:00 tombol tetap aktif, lalu RPC `add_petty_cash` menolak dengan pesan
`"Pengajuan pengeluaran outlet hanya dapat dilakukan pukul 06:00 hingga 20:00 WIB."` Data aman, hanya membingungkan crew.

---

## 3. Superapp Modul Leader (Top Up Petty Cash): teks saja

Jam pengajuan 09:00–16:00 **tidak berubah**, validasi jam tidak perlu disentuh.

1. Buang keterangan bahwa pengajuan yang belum diproses **akan dibatalkan otomatis oleh sistem** (pukul 16:00/17:00). Ganti dengan:
   "Jam pengajuan top up petty cash: 09:00–16:00 WIB. Finance dapat memproses pengajuan kapan saja."
2. Notifikasi `type = petty_cash_cancelled` (auto-batal) **tidak akan dikirim lagi**. Handler-nya boleh dibiarkan (tidak berbahaya) atau dihapus.

---

## 4. Superapp Modul Manager (AM): tidak ada perubahan

AM tetap pantauan read-only.

---

## 5. Kontrak Server yang Berubah

| RPC / objek | Perubahan |
|---|---|
| `add_petty_cash` | Menolak di luar **06:00–20:00 WIB** (dulu 21:00). |
| `finance_process_petty_cash_custom` | Tidak lagi menolak lewat 17:00 WIB maupun pengajuan hari sebelumnya. (Hanya dipakai web Finance.) |
| `petty_cash_topup_push_baru` | Isi push ke Finance tak lagi menyebut "Batas proses pukul 17:00 WIB". |
| `pg_cron` `petty-cash-topup-auto-batal-17wib` | **Dihapus.** Pengajuan top up tetap `forwarded_to_finance` sampai diproses Finance. |
| `create_petty_cash_topup` | Tidak berubah (09:00–16:00 WIB). |

`finance_buka_kembali_topup_darurat` (Proses Darurat) masih ada, tetapi praktis tak terpakai karena tidak ada lagi auto-batal.

---

## 6. Checklist Pengujian

1. POS tablet pukul 19:59 WIB: tombol "Ajukan Pengeluaran" aktif, pengajuan masuk Hub Approval Finance.
2. POS tablet pukul 20:00 WIB: tombol nonaktif + banner "maksimal pukul 20:00 WIB".
3. Leader ajukan top up pukul 15:30 WIB, dibiarkan sampai lewat 17:00 WIB: status **tetap** "Menunggu Finance" (tidak dibatalkan), tidak ada push pembatalan.
4. Form top up Leader tidak lagi menyebut pembatalan otomatis.
