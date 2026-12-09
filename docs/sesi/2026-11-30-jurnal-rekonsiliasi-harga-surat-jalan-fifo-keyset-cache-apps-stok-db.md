# Session 2026-11-30: Jurnal Rekonsiliasi — harga surat jalan (FIFO), keyset, cache (apps/stok + DB)


**Status:** Kode di branch `feat/jurnal-harga-sj` (worktree `.worktrees/jurnal-harga-sj`), **belum merge/push**. DB: migration `20261130164251_harga_bahan_efektif_banyak` **applied & terstempel** (izin owner), uji `supabase/verifikasi/jurnal_harga/t1` lulus. ⚠️ Deploy `stok` otomatis saat merge ke `main`.

**Rencana:** `docs/superpowers/plans/2026-11-30-jurnal-rekonsiliasi-kueri-ringan.md` (keputusan & penjaga angka §7–8), `…-implementasi.md`.

- **Keputusan owner:** angka Rupiah utama Jurnal = **harga surat jalan per vendor, FIFO per outlet** (`lib/stok/jurnal/nilaiPosisiFifo.ts`), bukan harga master hari ini (yang berganti tiap PO vendor lain diterima → laporan lama ikut berubah). Master hari ini hanya pembanding (`masuk_rp_master`, `pakai_rp_master`). Kartu Saldo Awal + Masuk − Pakai − Waste + Lain = Stok Sistem eksak.
- Barang tanpa harga SJ → `harga_bahan_efektif` per (outlet, bahan, tanggal) lewat `harga_bahan_efektif_banyak`; sumber `master_sekarang`/`tidak_ada`/jatuh ke master → **"Harga perkiraan"** (`harga_perkiraan_qty`).
- **Keyset** menggantikan OFFSET (`lib/stok/jurnal/keyset.ts`): halaman ke-450 ledger 16,9 dtk → 2,4 ms. Dua `.or()` PostgREST digabung DAN (terverifikasi). Batas kolom pertama + ulang maks 2x hanya pada statement timeout 57014.
- **Galat tidak lagi ditelan** (`lib/stok/jurnal/galat.ts` `wajib()`): 30 Nov saat DB sibuk, satu kueri timeout dan saldo awal BNR tampil 0 tanpa peringatan. Kini halaman menampilkan galat, bukan angka salah.
- **Perbaikan bug lama:** saldo awal fallback (OFFSET + filter bahan menyusut) melompati baris — BNR KERTAS STRUK 21 Nov 0 → 4.
- **Cache** periode yang berakhir ≥ 3 hari lalu (`lib/stok/jurnal/cacheSnapshot.ts`): otorisasi & cakupan outlet di LUAR cache (cookies tak boleh di dalam `unstable_cache`), kunci memuat cakupan outlet pengguna + sidik jari kode + generasi `jurnal:<tanggal>` + **nomor jam** (cegah stale-while-revalidate). Tombol Refresh & `approveOpname` membuang generasi.
- **Harness paritas** (`lib/stok/jurnal/__paritas__/`, env `JURNAL_PARITAS=rekam|banding-penuh|banding-qty|ukur`, baca saja ke produksi; rekaman di `apps/stok/.paritas/`, tidak di-commit): 8 sampel nyata — qty identik dengan versi lama, kartu seimbang; cek silang SQL masuk Empang 20 Nov cocok sampai rupiah (`supabase/verifikasi/jurnal_harga/t2`). Semua outlet 3 hari 96–125 dtk → 28–105 dtk (tergantung beban DB), 7 hari 78 dtk.
- ⚠️ Gotcha: `vitest.setup.ts` app stok memasang URL Supabase palsu; harness menimpanya dari `.env.local`. `stok_balance.saldo_is_gram` adalah fungsi per baris (`saldo_is_gram(sb)`), bisa di-select/difilter lewat PostgREST.
- 📝 Next: buktikan "terkunci" — ≥1 hari kemudian / setelah PO vendor lain: `JURNAL_PARITAS=banding-penuh JURNAL_PARITAS_DIR=pasca-fifo` harus identik. Minor tertunda tercatat di ledger review. Tahap 2 (agregasi di DB) hanya bila semua outlet sebulan masih lambat.
