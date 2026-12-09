# Session 2026-11-05 (lanjutan): Tiga Rekening — Utama, Bahan Baku, Petty Cash


**Status:** Kode di branch `feat/kas-tiga-rekening` (dari `feat/kas-setoran-office`), finance 250/250 test, type-check 0, build sukses. Migration `20261105106000_kas_tiga_rekening` **LIVE** (applied atas izin owner, terstempel, uji t6 LULUS dengan kontrol). ⚠️ Perlu **redeploy `finance` + `admin-dashboard` dari branch ini** — jangan deploy `feat/kas-setoran-office` lagi (pilihan setorannya mencari grup lama yang sudah tidak ada). `20261105104000` (Codex) di-rename → `20261105107000_validasi_pencairan_petty_cash` (grup `petty_cash`) — **LIVE** 5 Nov sesudah deploy Finance #136/Admin #300, terstempel, uji t4 lulus; `anon` tak lagi bisa EXECUTE fungsi petty cash.

- **Keputusan owner:** grup `setoran_outlet`/`office` diganti 3 rekening, masing-masing sisi Bank & Cash:
  - **Rekening Utama** (`utama`): Bank 0955193763 — omzet transfer outlet → ditransfer ke Bahan Baku Bank. Sisi Cash **tidak dibuat**.
  - **Rekening Bahan Baku** (`bahan_baku`): Bank **0955353124** (baru, UUID `b0955353-1240-4c0e-9a11-5e70a0000004`) + Tunai (`a64f9484…`, dulu Kas Setoran Tunai) — omzet tunai; bayar bahan baku & payroll.
  - **Rekening Petty Cash** (`petty_cash`): Bank 0955381004 + Tunai (dulu Kas Office) — receh setoran & Income Lainnya; pencairan petty cash outlet.
- **Setor ke Bank** kini Bahan Baku Tunai → Bahan Baku Bank (kelipatan Rp 50.000), receh → Petty Cash Tunai. Setoran outlet: transfer → Utama, tunai → Bahan Baku Tunai (`kas_tujuan_setoran_ok`). Pilihan sumber Gaji & Supplier di finance = Rekening Bahan Baku Bank (UI saja, belum ada penjaga DB).
- Uji baru `supabase/verifikasi/kas_office/t6_tiga_rekening.sql`; t1–t4 & skrip November disesuaikan. RED t6 sudah dijalankan (pemetaan 0 dari 5).
