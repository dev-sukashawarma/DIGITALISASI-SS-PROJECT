# Session 2026-12-21: Inbound menampilkan barang dari vendor & PO tak lagi tertahan pembulatan (DB + apps/stok)

Tiga PR, semua merged ke `main`:
- PR #80 `fix/inbound-gudang-po-vendor` (`1ab93ec3b`): Inbound Gudang Pusat = penerimaan PO vendor.
- PR #81 `feat/inbound-sayur-langsung-vendor` (`bdeb49c79`): Inbound outlet menampilkan sayur langsung dari vendor.
- PR #82 `fix/po-toleransi-pembulatan-progress` (`b615d5c68`): toleransi pembulatan PO & progress kartu Penerimaan PO.

Ketiga migration **sudah di-apply ke produksi dan distempel** di `schema_migrations` sebelum PR di-merge.
Deploy app stok sukses (run untuk `b615d5c68`).

## Keputusan user
- Inbound **Gudang Pusat** harus memuat barang masuk dari **PO vendor**. Sejak 17 Des tab IN gudang kosong, karena
  view `inbound_outbound_feed` dibatasi ke perpindahan antar lokasi dan pembelian vendor sengaja dikeluarkan.
- Sayur yang dikirim vendor **langsung ke outlet** (drop-ship, "Terima langsung vendor", tanpa PO) juga ditampilkan
  di Inbound outlet masing-masing.
- Adjustment manual di gudang yang sebenarnya perpindahan barang (mis. "stok sisa jagakarsa", "barang masuk dari
  sisa stok outlet close (beji)") **tetap tidak** masuk Inbound. Kalau dimasukkan, void bisa ikut ke tab Inbound lagi.

## Diubah
**DB**
- `20261221100000_inbound_gudang_terima_po_vendor.sql`:
  - View `inbound_outbound_feed` menambah `pembelian_supplier` sebagai IN, dengan sumber `vendor_po` "Terima dari Vendor".
  - Nomor PO dan nama vendor berasal dari join `purchase_order` yang sudah ada.
  - Index parsial `idx_ledger_stok_io_feed_v3_created_id` menggantikan v2, karena predikatnya perlu memuat `pembelian_supplier`.
    Di produksi v3 dibuat `CONCURRENTLY` lebih dulu (±7 dtk, tanpa mengunci penulisan), lalu v2 di-drop.
- `20261221140000_inbound_sayur_langsung_vendor.sql`:
  - Batas khusus `gudang_pusat_id()` dicabut.
  - `pembelian_supplier` + `ref_po_id` → `vendor_po`; tanpa PO → `vendor_langsung` "Langsung dari Vendor".
- `20261221160000_po_toleransi_pembulatan_terima.sql`:
  - Patch terarah (`pg_get_functiondef` + replace + asersi tepat satu kecocokan) langkah 4 `verifikasi_terima_po`
    menjadi `terima + ditolak >= qty_pesan - 0.0005`.
  - PO `sebagian_diterima` yang semua itemnya tuntas menurut toleransi dinaikkan ke `diterima_lengkap`.
    Uji kering: hanya `PO/KITCHEN/20260915/0003` (FOIL 5M, Ekadharma).

**apps/stok**
- Tab Inbound/Outbound:
  - Sumber `vendor_po` (badge biru "Dari vendor (PO)") dan `vendor_langsung` (biru muda "Langsung dari vendor").
  - Subtitle dan placeholder pencarian menyebut PO/vendor.
  - Baris vendor menampilkan nama vendor + nomor PO di kolom catatan.
- Penerimaan PO:
  - Helper baru `lib/stok/progressPo.ts` (`TOLERANSI_QTY_PO` = 0,0005, sama dengan DB) + tes.
  - Kartu menampilkan "Item lengkap X/Y" dan kekurangannya ("AYAM: kurang 41 Kg", "PAPER WRAP: belum tiba 200 Pack"),
    dalam satuan tengah bila item dipesan dalam satuan itu.
  - RPC `get_purchase_orders` sengaja tidak diubah karena dipakai finance/admin.

**CLAUDE.md**: aturan Inbound/Outbound diperbarui (perpindahan antar lokasi + `vendor_po`/`vendor_langsung`).

## Akar masalah PO "nyangkut"
- Modal Terima Barang mengonversi satuan tampilan → satuan besar dengan pembagian (Roll→Dus, 250/12).
  `qty_terima` = 20.833333333333332, sedangkan `qty_pesan` = 20.8333333333333333.
- Perbandingan tanpa toleransi selalu FALSE, sehingga PO tertahan `sebagian_diterima` sejak September.
- "Progress X/Y" lama memakai `jumlah_item_terima` (item yang pernah diterima walau sebagian), jadi AYAM 959/1000 tampil "1/1".

## Verifikasi
- Inbound Gudang 30 hari terakhir: 86 baris `vendor_po` (21 Nov – 20 Des). Query halaman memakai index v3, ±8 ms.
- `vendor_langsung` per outlet:

  | Outlet | Baris |
  |---|---|
  | Kalisari | 23 |
  | Karawaci | 13 |
  | Ciledug | 13 |
  | Pondok Aren | 7 |
  | outlet tes | 2 |
  | Cileungsi | 1 |
  | Jatiwaringin | 1 |

  Satu baris BNR (AYAM, Juli) ber-PO, jadi masuk `vendor_po`. Query Kalisari ±24 ms.
- Qty `pembelian_supplier` gudang tersimpan skala kecil (= `qty_terima × faktor_tampilan`), konsisten dengan baris kirim ke outlet.
- `verifikasi_terima_po` tetap `SECURITY DEFINER` + `search_path=public`. View tetap `security_invoker=true`.
- Pengujian:
  - Vitest inbound 33 lolos; `src/lib/stok` 538 lolos (9 tes baru progressPo).
  - `tsc` apps/stok: satu error lama di `MonitoringDetailModal.tsx:42` (`kategori_core`) sudah ada di `main`, bukan dari sesi ini.

## Gotcha
- Toleransi kelengkapan PO ada di **dua tempat**: `verifikasi_terima_po` (DB) dan `TOLERANSI_QTY_PO` (`apps/stok/src/lib/stok/progressPo.ts`).
  Ubah bersamaan. `finalisasi_tutup_po` tidak membandingkan qty, jadi tidak perlu diubah.
- Migration 2030 (`20300121000000`, `20300124000000`) masih menimpa `inbound_outbound_feed` saat replay dari nol.
  Cek `pg_get_viewdef`.
- Mengubah status PO memicu `trg_bot_stokist_alert_po_status` (notifikasi Telegram). Kenaikan status PO FOIL bisa
  mengirim satu notifikasi "lengkap".
- Sebagian catatan `pembelian_supplier` gudang mengandung mojibake (`Ã¢â‚¬â€�` = "—" ter-encode ganda). Hanya kosmetik;
  di tab Inbound baris PO menampilkan vendor + nomor PO, bukan catatan.

## Sisa pekerjaan
- **Menunggu finance/purchasing.** PO lama yang tertahan di Penerimaan PO:
  - Tutup sisa (5 PO sebagian):
    - Toko Zein 31 Agu (SAUS X HOT 70/120)
    - Pak Aziz 14 Sep (KULIT 28/32)
    - Pak Aziz 19 Sep (KULIT 25/28/32)
    - Meyer 28 Sep (AYAM 959/1000)
    - Shopee SMA_ACC 3 Okt (HAND GLOVE 7/10)
  - Batalkan (2 PO tidak pernah datang):
    - Seven Pack 19 Sep (PAPER WRAP)
    - "Lettuce (Pak Aziz) – Tempo 30" 19 Sep (SAPI 1000; kemungkinan salah pilih vendor)
  - Tombolnya ada di app finance ("Finalisasi / Tutup PO Sisa").
  - Rincian per PO sudah dikirim ke purchasing (21 Des). Temuan tambahan:
    - PO `20260919/0002`: harga KULIT 25 ↔ KULIT 28 tampak **tertukar** saat terima
      (PO 27.000/32.000, terima 32.000/27.000).
    - PO 2–5 di daftar tutup-sisa tercatat `unpaid` padahal barang diterima Sep–Okt dan jatuh tempo lewat
      (± Rp111,4 jt). Belum jelas sudah dibayar di luar sistem atau belum.
    - PO SAPI ke vendor sayur bernilai ± Rp100 jt (1.000 Blok).
- **Opsional:** opsi "pengiriman terakhir, tutup sisa" di modal Terima Barang app stok (finance sudah punya).
- **Keputusan lama yang belum dijawab:** "Semua Outlet" di Inbound/Outbound menampilkan tiap perpindahan dua kali
  (keluar di asal, masuk di tujuan), sehingga Net Mutasi ≈ 0.
