# Session 2026-12-18: Pembatalan wajib memilih sebab, waste void ditelusuri & dirapikan (DB + POS native v1.3.45 + apps/stok + apps/manager)

PR monorepo: #76 (`ee2037b10`, apps/stok) dan #77 (`71fac2e57`, DB + apps/manager), keduanya merged ke `main`.
POS native: PR `dev-sukashawarma/POS-MOBILE-KOTLIN#1` merged, **rilis v1.3.45 (code 146) live ke semua tablet** 18 Des 09.48 WIB.
Migration `20261218100000_process_void_request_catatan_diubah_am.sql` **sudah di-apply ke produksi** dan di-stempel
di `schema_migrations` (sebelum PR #77 di-merge).

## Keputusan owner/user
- **Waste dari pembatalan HANYA untuk makanan yang sudah jadi lalu dibatalkan** ojol / Food Apps / pelanggan
  (tidak dapat driver, dibatalkan driver atau pelanggan).
- **Salah input / input dobel TIDAK PERNAH waste**, walau makanannya sudah dibuat: stok kembali, makanan terjual lewat
  pesanan yang benar.
- Repo POS native dipindah ke organisasi: `dev-sukashawarma/POS-MOBILE-KOTLIN` (private). Repo lama
  `rendydev404/POS-MOBILE-KOTLIN` tidak dihapus (remote `rendy` di folder lokal). **Tempat rilis APK tetap
  `rendydev404/pos-releases`**: `scripts/publish.ps1` dan tablet bergantung padanya.
- Waste November yang keliru (Cibinong #23, Cileungsi #69) **dibiarkan** karena November sudah closing; cukup diberi catatan.

## Akar masalah "Sudah Dimasak tapi tanpa waste"
Kasir mengirim `p_is_already_made = true` (tag `[Sudah Dimasak – Waste]` + foto), lalu AM memilih "Belum dimasak"
di dialog persetujuan superapp. Sebagian besar memang salah input, jadi keputusan AM benar, tetapi
`process_void_request` tidak meninggalkan catatan apa pun. Akibatnya alasan pesanan tetap berbunyi waste padahal waste tidak tercatat.
Web manager (`processVoidOrder`) sudah menulis `[Diubah AM: Belum dimasak]`; RPC yang dipakai superapp belum.

## Diubah
**POS native v1.3.45** (`SupabaseDtos.kt`, `OrderCard.kt`, tes `SebabPembatalanOrderTest`)
- Dialog "Ajukan Pembatalan" wajib memilih sebab: **Belum dimasak**, **Salah input / input dobel** (tag `[Salah Input]`),
  **Dibatalkan setelah jadi** (tag waste, foto bukti wajib). `isAlreadyMade = sebab.catatWaste`; RPC tidak berubah.
- Diuji di tablet SM-X133 (outlet tes, build uji terpisah); pembaruan delta dari 1.3.44/1.3.43/1.3.42 diverifikasi
  identik byte, sertifikat tanda tangan sama.

**DB** (`20261218100000`)
- `process_void_request`: patch terarah dari `pg_get_functiondef` live; tambah `[Diubah AM: Belum dimasak|Sudah dimasak]`
  ke `orders.cancellation_reason` bila override berbeda dari pilihan kasir. SECURITY DEFINER, `search_path`, dan
  `create_waste_from_order_bom` tetap.
- `20300254005300` **dinetralkan** (`SELECT 1`): isinya membuat overload 2-argumen tanpa waste; saat replay dari nol
  overload itu berdampingan dengan versi 3-argumen dan panggilan jadi ambigu.

**apps/manager**: catatan `[Diubah AM]` kini dua arah, sama dengan RPC.

**apps/stok** (PR #76)
- Ledger: waste "terserap opname" (baris ledger qty 0) menampilkan jumlah dari `stok_waste_reports.qty`
  + badge "Sudah terhitung di opname <tgl>"; detail: "Jumlah Waste" + "Perubahan Stok: Tidak ada".
- Inbound/Outbound: UUID outlet di catatan mutasi → nama outlet; header tabel sejajar (`table-fixed` + `colgroup`).

## Koreksi data (produksi, 18 Des)
| Pesanan | Tindakan |
|---|---|
| Empang #39 (15 Des), Kalisari #8 (17 Des) | Waste dicatat (12 & 13 bahan, ±Rp34.460 & ±Rp13.848), `created_at` = jam void → **terserap opname** (25 baris ledger qty 0, stok tidak bergerak). `cancellation_requests.is_already_made = true`; alasan diberi `[Koreksi 18 Des 2026: …]` |
| Cicurug #12, #29 (10 Des), #41 (15 Des) | Dikonfirmasi AM Abu Bakar: makanan sudah jadi, batal karena tidak dapat driver. Waste dicatat dengan cara yang sama (3 × 12 bahan, ±Rp17.230 / ±Rp11.334 / ±Rp47.603), 36 baris ledger qty 0 |
| Cibinong #23 (30 Nov), Cileungsi #69 (29 Nov) | Hanya catatan "salah input, bukan waste" di alasan pesanan |
| Sentul #16/#17 (28 Nov), Dramaga #86 (29 Nov) | Waste sah, tidak diubah |

Sapuan Desember (138 void non-tes): 27 berwaste sesuai aturan, 9 override AM semuanya salah input (benar),
sisanya salah input/ganti menu/audit.

## Gotcha
- **Menambah waste susulan setelah opname**: `sync_waste_ledger` menilai "terserap" dari `opname.created_at > laporan.created_at`.
  Laporan yang dibuat "sekarang" akan memotong stok lagi (dobel). Hitung rincian lewat `create_waste_from_order_bom`
  di sub-transaksi yang dibatalkan, lalu INSERT batch + laporan dengan `created_at` = jam void.
- **Jangan mengubah waste APPROVED → REJECTED untuk koreksi lama**: trigger langsung mengembalikan stok hari ini
  walau opname sudah menyerapnya, dan melanggar aturan "status waste hanya diproses satu kali".
- Notifikasi bot waste (CEO/AM/RM/stok) hanya untuk laporan `PENDING`; laporan koreksi `APPROVED` tidak memicu notifikasi.
- Uji RPC ber-`auth.uid()` di produksi: `set_config('request.jwt.claim.sub', …)` lalu `RAISE EXCEPTION` di akhir blok `DO`
  agar semuanya di-rollback.
- `orders.cancellation_status` hanya `none|pending_approval|approved|rejected`.

## Belum / sisa
- **Masih perlu ditanyakan ke AM:** Kalisari #26 (14 Des, "dibatalin") dan Karawaci #38 (6 Des, "Tolong bang").
  Bila makanan sudah jadi → catat waste dengan cara di atas.
- Dialog persetujuan superapp belum menampilkan sebab baru; sebab terbaca dari tag di alasan.
- Empang #79 berwaste "ga dapat driver" tetapi channel pesanan kosong (tercatat offline).
