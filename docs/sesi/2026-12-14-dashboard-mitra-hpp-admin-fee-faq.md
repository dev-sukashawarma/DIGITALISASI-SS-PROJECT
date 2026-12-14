# Session 2026-12-14: Dashboard Mitra — HPP & Admin Fee dipisah, bahasa awam, Panduan & FAQ (apps/admin-dashboard)

Plan: [docs/plans/2026-12-14-dashboard-mitra-hpp-admin-fee-faq.md](../plans/2026-12-14-dashboard-mitra-hpp-admin-fee-faq.md) · Rumus: [docs/MITRA-DASHBOARD-RUMUS.md](../MITRA-DASHBOARD-RUMUS.md)

## Yang berubah
- Kartu "HPP & Potongan" dipecah: **Biaya Bahan (HPP)** dan **Admin Fee & Potongan**. Kartu kini 5 (Omzet → HPP → Admin Fee → OPEX & Waste → Bagian Anda).
- Admin Fee bisa diketuk: rincian per GoFood/GrabFood/ShopeeFood/TikTok Go (admin fee aplikasi + promo ditanggung outlet), diskon kasir, dan "Food Apps (gabungan)" untuk bulan closing. Tanda "Admin fee menyusul" bila settlement belum lengkap.
- Field baru `rincianPotongan` di `ComprehensiveMitraPnl` — total & semua angka lama tidak berubah (tes regresi + cek data nyata Cibinong: selisih Rp 0).
- Label bahasa Indonesia sehari-hari ("Laba Kotor", "Laba Bersih"), tombol "?" per istilah, kotak **Ringkasnya** (alur uang dalam kalimat), teks minimal 12px.
- Halaman baru `/dashboard/mitra/panduan` (FAQ 17 pertanyaan, 4 kelompok, cari, kamus istilah ber-anchor); menu "Panduan & FAQ" di nav mitra & bilah pratinjau.

## Keputusan (default plan, owner belum menjawab — cek ulang)
1. Kartu Admin Fee = total potongan (komisi + promo + diskon kasir), bukan komisi murni.
2. Markup HPP mitra tidak dijelaskan di FAQ.
3. Label utama Indonesia, istilah Inggris hanya di penjelasan "?".
4. Teks FAQ "kapan final" = "biasanya minggu kedua bulan berikutnya"; fee "umumnya 3% dari omzet" — mohon owner baca ulang semua teks di `lib/mitra/panduanMitra.ts`.

## Sisa
- Smoke test visual di browser (360px / 768px / 1440px, juga Kelola Mitra) belum dilakukan.
- Migration DB: tidak ada.
