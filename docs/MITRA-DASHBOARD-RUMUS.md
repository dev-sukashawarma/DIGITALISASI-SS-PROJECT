# Dashboard Mitra — Sumber Angka & Rumus

Halaman: `apps/admin-dashboard/src/app/dashboard/mitra/` (dipakai juga oleh
`owner/kelola-mitra/KelolaMitraView.tsx`). Data: server action
`getMitraComprehensivePnl` di `src/app/actions/mitraPnl.ts`.

## Kartu laba rugi (urut alur uang)

| No | Kartu | Field | Sumber | Rumus |
|---|---|---|---|---|
| 1 | Uang Masuk (Omzet) | `summary.grossRevenue` | `sales_daily_scoped` + settlement tanpa pesanan (`barisSettlementTanpaPesanan`); cadangan RPC `get_mitra_orders_summary` / `orders` | omzet + potongan per baris outlet × platform × tanggal |
| 2 | Biaya Bahan (HPP) | `summary.totalCogs` | `fetchHppRows` (HPP per tanggal order, markup mitra sudah termasuk) | Σ qty × HPP menu |
| 3 | Admin Fee & Potongan | `summary.totalDeductions` | sales_daily + `platform_settlements` | promo merchant (`reconcileRowPromoWithSettlement`) + komisi (`commission`) + diskon kasir |
| 4 | Biaya Operasional & Waste | `summary.totalOpex + summary.totalWaste` | petty cash teraudit, biaya bulanan, payroll HR, waste | lihat `opex.categories` |
| 5 | Bagian Anda | `summary.mitraShare` | `resolveMitraPolicy` | laba bersih × persen bagi hasil (100% sebelum BEP, 50% sesudah) |

Laba bersih = omzet − potongan − HPP − OPEX − waste − fee manajemen.
Fee manajemen = omzet kotor × tarif kontrak (`mitra_investments.management_fee`), hanya sebelum BEP.

## Rincian Admin Fee (`rincianPotongan`)

Akumulator murni: `src/lib/mitra/rincianPotongan.ts`. Field opsional
`ComprehensiveMitraPnl.rincianPotongan`; dijumlahkan antar potongan periode di
`gabungkanPnlMitra`.

| Bagian | Isi | Kapan muncul |
|---|---|---|
| `platforms[].komisi` | `platform_settlements.commission` (admin fee) | hitungan live dari sales_daily |
| `platforms[].promoMerchant` | promo merchant hasil rekonsiliasi settlement | hitungan live |
| `platforms[].tanpaRincian` | potongan platform yang tak bisa dipecah | cadangan orders/RPC; TikTok di bulan closing |
| `foodAppsTanpaPlatform` | potongan Food Apps tanpa info aplikasi | bulan closing (data closing hanya per kanal), cadangan RPC |
| `kasir` | potongan sumber non-aplikasi (POS, website, endorse) | selalu |
| `selisih` | `totalDeductions − Σ di atas` | normalnya 0; tampil "Penyesuaian lainnya" bila ≥ Rp 1 |

**Invarian:** `Σ platforms.total + foodAppsTanpaPlatform + kasir + selisih = summary.totalDeductions`.
Rincian tidak pernah mengubah total. Diverifikasi 14 Des 2026 pada data nyata
Cibinong (Des MTD, 15 Nov–13 Des, Nov penuh): selisih Rp 0.

"Admin fee menyusul" tampil pada platform yang ada di `dataStatus.missingSettlements`.

## Teks istilah & FAQ

Satu sumber: `src/lib/mitra/panduanMitra.ts` (`ISTILAH`, `FAQ`). Dipakai tombol
"?" (`InfoIstilah.tsx`) dan halaman `/dashboard/mitra/panduan`. Kalimat
"Ringkasnya" dibentuk `src/lib/mitra/alurUang.ts`.

Penjaga `panduanMitra.test.ts`: teks TIDAK boleh menyebut rugi yang
ditangguhkan maupun markup HPP — keduanya catatan internal manajemen.

## Bila rumus berubah

- Tarif bagi hasil / fee / BEP → perbarui `ISTILAH['bagi-hasil' | 'fee-manajemen' | 'bep']` dan FAQ kelompok "Bagi Hasil & BEP".
- Kanal baru (aplikasi baru) → `PlatformPotongan` + `URUTAN_PLATFORM` + `formatPlatformLabel` (`RincianAdminFee.tsx`) + cabang di `mitraPnl.ts`.
- Jadwal closing berubah → FAQ `kapan-final`.
