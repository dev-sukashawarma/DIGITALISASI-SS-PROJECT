# Session 2026-12-10: Modal Awal Petty Cash Outlet Baru (DB + finance)

## Masalah
Top-up petty cash hanya lahir dari pengajuan leader di POS. Outlet baru belum punya alurnya, jadi Finance mentransfer modal awal di luar sistem lalu mencatatnya sebagai **pengeluaran pusat** "Petty Cash <outlet>". Di masa RAB baris itu otomatis jadi RAB, sementara belanja crew dari uang yang sama dicatat lagi, sehingga **RAB terhitung dua kali**. Terjadi di Karawaci (300 rb, 6 Nov), Tole (400 rb, 13 Nov), dan Condet (500 rb + 700 rb, 4–5 Des). OPEX/laba dan saldo kas tidak terpengaruh.

## Keputusan user
- Logic otomatis **khusus modal awal** outlet baru; top-up rutin tetap lewat pengajuan leader.
- Tombol hanya di app **finance**.
- IPL tetap masuk RAB; gaji tetap OPEX (tidak lewat aturan RAB).
- Karawaci & Tole November dibiarkan (sudah closing).

## Yang diubah
- `20261210150000_modal_awal_petty_cash_outlet_baru.sql` (**applied** + distempel):
  - RPC `finance_kirim_modal_awal_petty_cash`: peran `kas_pencatat_ok()`/developer, hanya outlet internal/mitra aktif/pending yang belum pernah punya top-up selain `rejected`. Top-up lahir `forwarded_to_finance` lalu langsung `approved_by_finance` + `cash_transaction` `petty_cash_topup` (potong Rekening Petty Cash pusat). Leader tetap konfirmasi.
  - Trigger `trg_expenses_00_tolak_kiriman_petty_cash` (BEFORE INSERT `expenses`): tolak baris outlet ber-`cash_location_id` dengan keterangan berawalan "petty cash" / "modal awal petty cash" / "transfer petty cash" dst.
  - Patch terarah `petty_cash_topup_push_baru` & `handle_new_petty_cash_notification`: lewati push "pengajuan baru" bila `app.petty_cash_modal_awal = on`. Salah satu fungsi ber-CRLF; patch memakai regex `\nBEGIN\r?\n`.
- `20261210150100_rapikan_modal_awal_petty_cash_condet.sql` (**applied**): potongan pusat Condet dipindah dari `expense_pusat` ke `petty_cash_topup` (nominal & waktu sama), dua baris pengeluaran dihapus. Saldo Rekening Petty Cash pusat tetap 6.769.290,98; RAB Condet 5.877.764 menjadi 4.677.764.
- App finance: tombol **Kirim Modal Awal** di `/petty-cash` (muncul hanya bila ada outlet baru), `KirimModalAwalModal`, `kirimModalAwalPettyCashAction`, `useKirimModalAwalPettyCash`, helper + tes `lib/pettyCash/modalAwal.ts`.

## Verifikasi
- Penjaga: 3 keterangan kiriman ditolak, "Buku petty cash" & "Banner Condet" lolos (diuji dalam blok rollback).
- RPC sebagai user finance (rollback): status `approved_by_finance`, saldo pusat −250 rb, 1 `cash_transaction`; panggilan kedua untuk outlet yang sama ditolak. RPC tanpa peran ditolak; `anon` tak punya EXECUTE.
- Finance: 671/671 tes, tsc bersih.
