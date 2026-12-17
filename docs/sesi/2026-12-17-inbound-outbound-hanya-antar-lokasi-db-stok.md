# Session 2026-12-17: Inbound/Outbound hanya perpindahan antar lokasi (DB + apps/stok)

Branch `fix/stok-inbound-outbound-antar-lokasi`, PR #74, merged ke `main` (`da7b4bcb0`).
Migration `20261217100000_inbound_outbound_keluarkan_void.sql` **sudah di-apply ke produksi** dan di-stempel
di `schema_migrations` (sebelum PR di-merge).

## Keputusan owner/user
Tab **Inbound / Outbound** (Audit & Pergerakan) hanya untuk perpindahan barang **antar lokasi**:
- order bahan baku / surat jalan (gudang ↔ outlet)
- mutasi (outlet ↔ outlet)

Void dan semua pergerakan internal stok outlet (pemakaian BOM, waste, opname, adjustment) **tidak** masuk.
Pembelian vendor juga tidak masuk (itu urusan modul PO / Saldo Vendor Gudang). Dengan filter outlet (mis. Empang):
IN = kiriman dari gudang + mutasi masuk, OUT = mutasi keluar.

## Akar masalah
View `inbound_outbound_feed` punya cabang ketiga yang menarik semua `adjustment` qty>0 sebagai IN "Vendor · manual".
Di produksi ±10.475 baris, mayoritas "Pengembalian Void #N" (`adjustment`, qty>0, `ref_order_id` terisi). Pecahan satuan
aneh di layar (mis. 0,005 kompan) datang dari baris void itu, bukan dari konversi satuan.

## Diubah
**DB** (`20261217100000_inbound_outbound_keluarkan_void.sql`)
- WHERE view: `qty <> 0 AND tipe IN ('transfer_keluar','transfer_masuk','terima_kiriman')`. Kolom view tidak berubah,
  jadi RPC `inbound_outbound_ringkasan` tetap jalan tanpa disentuh.
- `sumber`/`kategori`: `kirim_outlet` "Kirim ke Outlet" (transfer_keluar + `ref_shipment_id`, di gudang),
  `mutasi_keluar` "Mutasi Keluar", `terima_gudang` "Terima dari Gudang" (terima_kiriman), `mutasi_masuk` "Mutasi Masuk".
- Join `tujuan` sadar mutasi: `LEFT JOIN mutasi_antar_outlet` lewat `ref_transfer_id`; asal untuk `transfer_masuk`, tujuan untuk lainnya.
- Index parsial baru `idx_ledger_stok_io_feed_v2_created_id` (predikat harus persis sama dengan WHERE view); index lama
  `idx_ledger_stok_io_feed_exact_created_id` di-drop.

**apps/stok**: `InboundOutboundSumber` jadi 4 nilai; badge 4 sumber (`InboundOutboundList.tsx`, fallback bila `sumber` tak dikenal);
`useInboundOutbound.ts`; subtitle & placeholder halaman; fixture tes `'vendor_po'` → `'terima_gudang'`.

## Verifikasi (katalog, bukan balasan sukses)
- `security_invoker` tetap aktif, `anon` tanpa akses, `authenticated` tetap `SELECT`.
- Void tersisa 0 baris. Komposisi: ±8,4 rb "Dari gudang", ±9,7 rb "Gudang → outlet", 209 "Mutasi masuk", 251 "Mutasi keluar".
- Empang 7 hari = 22 baris "Dari gudang" (12–15 Des), tanpa void. Query utama memakai index baru (~31 ms).
- vitest 30 tes (calc 22 + hook 8) lulus, `tsc` bersih.

## Gotcha
- `supabase db query` inline membalas sukses kosong untuk DDL: pakai `-f file` lalu cek `pg_get_viewdef` / `reloptions`.
- **Replay dari nol akan menimpa fix ini**: `20300121000000` dan `20300124000000` (timestamp 2030) juga `CREATE OR REPLACE`
  view lama. Tidak berdampak ke produksi; dicatat di komentar berkas migration. Bila suatu hari replay jadi perlu,
  salin definisi view ke migration ber-timestamp 2030 yang lebih akhir.
- DB diubah **sebelum** kode di-merge: selama jeda itu baris baru dirender dengan badge lama lewat fallback.
- Setelah redeploy, tab lama bisa memunculkan "Server Action ... was not found": hard refresh, bukan bug.

## Belum / sisa
- **Keputusan terbuka:** "Semua Outlet" kini menampilkan tiap pergerakan **dua kali** (keluar di asal, masuk di tujuan),
  jadi Net Mutasi ≈ 0. Alternatif: hanya sisi gudang. Belum dijawab owner.
- Pembelian vendor sengaja tidak masuk; hidupkan lagi hanya bila owner meminta.
- Tampilan satuan belum diverifikasi visual di browser setelah deploy (cek filter Empang; kirim screenshot bila masih aneh).
