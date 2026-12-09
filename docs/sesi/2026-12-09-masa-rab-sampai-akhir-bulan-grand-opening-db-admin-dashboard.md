# Session 2026-12-09: Masa RAB = sampai akhir bulan grand opening (DB + admin-dashboard)


**Status:** DB **LIVE** — `20261209100000_rab_ikut_grand_opening` applied & terstempel; uji `supabase/verifikasi/pembukaan_outlet/t11` lulus (RED dulu). Kode di `main`.

- **Keputusan owner:** RAB berlaku sampai **akhir bulan grand opening**; **endorsement & lembur ikut RAB**. Pengecualian tetap gas, listrik, air, internet, sewa.
- Pemicu: Mitra Condet diisi RAB s.d. 4 Des padahal grand opening 5 Des. Diperpanjang ke 31 Des (arsip + pembalik `SS COGS SET/perpanjang-rab-condet-31des-2026-12-09.sql`).
- Trigger `trg_outlets_rab_ikut_grand_opening`: grand opening berubah **atau Go-Live** → `berlaku_sampai` = akhir bulan (menimpa tanggal custom; ubah sesudah Go-Live bila perlu). Trigger `trg_rab_masa_terapkan_ulang`: masa RAB dibuat/diperpanjang → pengeluaran tersimpan ikut RAB. **Memendekkan tidak mengembalikan** baris ke OPEX.
- Masa RAB bisa diubah setelah Go-Live: Pembukaan Outlet → "Masa RAB outlet yang sudah buka". Hanya outlet yang sudah punya masa RAB (membuat baru di outlet lama akan menarik pengeluaran sejak outlet dibuat).
- Sinkron Marcom endorsement/ads selalu menulis `type='expense'` → menimpa tanda RAB manual; di dalam masa RAB trigger menandainya lagi.
- **Terbuka:** baris "Petty Cash Condet" Rp 500.000 (4 Des) masih RAB dan satu-satunya potongan rekening untuk modal kas kecil itu — jangan dihapus polos. Top up Condet Rp 500.000 & Rp 700.000 tak punya transaksi rekening.
