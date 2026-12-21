# Changelog

Log perubahan seluruh monorepo, dibangkitkan otomatis dari pesan commit
(`feat` = Baru, `fix` = Perbaikan, `perf` = Performa). Jangan disunting
tangan — jalankan ulang `python scripts/changelog/bangkitkan_changelog.py`.

Konteks & keputusan di balik perubahan besar ada di [docs/sesi/](docs/sesi/README.md),
desain di `docs/superpowers/specs/`, keputusan arsitektur di `docs/adr/`.

Total 4399 perubahan.

## Desember 2026 (224)

### admin-dashboard

- 19 · **Perbaikan** — tipe klien tiruan di tes Pengumuman agar type-check CI lolos (`737fa377c`)
- 19 · **Baru** — halaman Pengumuman di pintu Karyawan (`2ccfdf82b`)
- 17 · **Baru** — cari outlet & sort di tab Modal & Progres BEP Kelola Mitra (`55e106715`)
- 17 · **Baru** — kolom Fee Mgmt per outlet menampilkan tarif 3%/5% (`76f01abf4`)
- 17 · **Perbaikan** — baris "Margin Pasokan Bahan Mitra" jadi Overhead Pusat dari HPP Mitra, persen ikut periode (`c6f1ed849`)
- 17 · **Perbaikan** — label fee manajemen mitra ikut tarif kontrak, bukan "3%" (`e8ed06309`)
- 17 · **Perbaikan** — label Potongan Fee Management tanpa "3%" tetap (`02d969809`)
- 16 · **Perbaikan** — label rincian Admin Fee pakai Promo/Komisi, selaras kolom induk (`b4e5cfa27`)
- 16 · **Baru** — rincian Admin Fee GrabFood, GoFood, TikTok Go; kartu kiri dihapus (`7f3b5af89`)
- 16 · **Perbaikan** — Penyesuaian Saldo ShopeeFood masuk Komisi di rincian Admin Fee (`d4c93ca2e`)
- 16 · **Baru** — rincian Admin Fee ShopeeFood per kolom file settlement (`cf50a5396`)
- 16 · **Baru** — rincian Admin Fee tanpa panel per outlet bila satu outlet (`186f5fa16`)
- 16 · **Baru** — nilai rupiah di tiap baris potongan file asli (`519e94246`)
- 16 · **Baru** — rincian promo & komisi langsung di baris aplikasi (`2716e9b83`)
- 16 · **Baru** — tautan rincian Admin Fee ke Laporan POS & Settlement (`b33aaef7c`)
- 16 · **Baru** — rincian Admin Fee per aplikasi & per outlet (`9183fe710`)
- 16 · **Baru** — card Admin Fee terpisah di Laba Rugi (`5ed3b110a`)
- 16 · **Perbaikan** — fee manajemen mitra Rp 0 saat outlet rugi (`7ab25c8de`)
- 15 · **Perbaikan** — sebut HPP mitra = HPP + overhead pusat 10%, bukan = HPP pusat (`4715c5053`)
- 15 · **Baru** — HPP mitra = HPP pusat mulai 1 Des 2026 (`2cc57ae81`)
- 15 · **Perbaikan** — rapikan layout Perangkat Tablet jadi satu tabel (`47f747f4b`)
- 15 · **Performa** — bonus harian payroll lewat 1 RPC multi + memo bulan yang sudah lewat (`5f92793cf`)
- 14 · **Baru** — rincian admin fee mitra per hari ala laporan settlement (`7534cd2d0`)
- 14 · **Baru** — peringatan estimasi dashboard mitra dalam bahasa awam (`6c9c1c61e`)
- 14 · **Perbaikan** — baca promise server dashboard mitra dengan await, bukan .catch() (`2c49deca5`)
- 14 · **Perbaikan** — laba rugi mitra tidak berkedip saat refresh realtime, label kartu tidak berdesakan (`56f33e031`)
- 14 · **Perbaikan** — laba rugi & ROI mitra tidak dihitung ulang lewat server action (`db1615a9a`)
- 14 · **Performa** — dashboard mitra tak lagi menunggu query yang tak ditampilkan (`ac5c221a8`)
- 14 · **Perbaikan** — rapikan temuan review dashboard mitra (keyboard, popover, FAQ) (`fcd45d299`)
- 14 · **Perbaikan** — anchor FAQ bentrok istilah dan nominal kartu mitra tidak terpotong (`7a1974b8c`)
- 14 · **Baru** — halaman panduan & FAQ dashboard mitra (`8f39e6521`)
- 14 · **Baru** — istilah ramah awam dan ringkasan alur uang di dashboard mitra (`89507663b`)
- 14 · **Baru** — kartu HPP dan admin fee per aplikasi di dashboard mitra (`a77fc431b`)
- 14 · **Baru** — rincian admin fee per aplikasi di laba rugi mitra (`e08787176`)
- 14 · **Baru** — akumulator rincian potongan per aplikasi mitra (`4bb47d747`)
- 12 · **Baru** — halaman Sistem → Perangkat Tablet (`1196ae05f`)
- 12 · **Perbaikan** — Chick N Chips ikut memicu hadiah B1G1 kelipatan (`e43240b0f`)
- 12 · **Perbaikan** — simpan promo menulis ke baris yang terpasang (`3fcc17c5b`)
- 12 · **Baru** — pembulatan harga promo per Food App (`976158141`)
- 12 · **Perbaikan** — promo POS tidak menampilkan gudang & kantor pusat (`5e73d74c6`)
- 11 · **Perbaikan** — bilah simpan promo menutup sendiri sesudah tersimpan (`09144ea14`)
- 11 · **Perbaikan** — kartu promo menampilkan harga per kanal, kanal, nama, dan jadwal promo (`74a3bfad8`)
- 11 · **Baru** — opsi bulatkan harga promo ke atas (Rp 100/500/1.000) (`ec9270ac2`)
- 11 · **Baru** — kanal promo Food Apps dipilih per aplikasi (`966d93a55`)
- 11 · **Baru** — saklar kanal TikTok Go terpisah dari Food Apps di editor promo (`d8fe65455`)
- 11 · **Baru** — TikTok Go selalu baris tersendiri di harga per kanal promo (`6793b5b91`)
- 11 · **Baru** — editor promo menampilkan harga normal tiap kanal (`ffba68346`)
- 11 · **Baru** — kanal promo dipilih mandiri dan pratinjau harga promo per channel (`99e8400ce`)
- 11 · **Baru** — harga kasir di tab Channel & Outlet, harga coret tersembunyi, ubah harga persen, peringatan HPP belum akurat (`c2d10f665`)
- 11 · **Perbaikan** — HPP menu memakai harga master bahan, SKU hanya cadangan (`ade58b061`)
- 10 · **Perbaikan** — settlement platform tanpa pesanan POS tetap masuk laporan (`17536d4aa`)
- 10 · **Perbaikan** — fee manajemen outlet belum BEP ikut tarif kontrak (Condet & Sukmajaya 5%) (`1792f308e`)
- 10 · **Perbaikan** — closing November 2026 dari xlsx revisi owner (`a066734c9`)
- 10 · **Perbaikan** — biaya Xendit pesanan website masuk potongan Laba Rugi (`1bdcc1238`)
- 10 · **Perbaikan** — catatan rugi ditangguhkan hanya untuk owner, tidak tampil di dashboard mitra (`17807b8b5`)
- 10 · **Baru** — tandai rugi mitra akhir bulan sebagai ditangguhkan (`162b334eb`)
- 10 · **Baru** — closing laba rugi November 2026 sesuai xlsx owner (`421819428`)
- 10 · **Perbaikan** — sisa hari crew backup ikut outlet terbanyak hadir (`9b8460678`)
- 10 · **Perbaikan** — fee manajemen November 2026 juga 0 untuk Pekayon & Kalisari (`9d2d26ddd`)
- 10 · **Perbaikan** — fee manajemen 0 khusus November 2026 untuk Tole, Sentul, Sawangan (`faf270a93`)
- 10 · **Perbaikan** — sisa hari gaji ikut kehadiran & outlet belum grand opening tak dibebani (mulai Nov 2026) (`e118e131f`)
- 05 · **Perbaikan** — ambil ringkasan waste per halaman, tak lagi terpotong 1.000 baris (`6fb9310cd`)
- 04 · **Perbaikan** — samakan compositeUnit dengan app Stok (`9f1f32e14`)
- 04 · **Baru** — rumus Laba Rugi satu sumber + alat MCP laba_rugi (`f9d19295c`)
- 04 · **Perbaikan** — tampilkan nama user di avatar header (`1095aad70`)
- 04 · **Perbaikan** — tampilkan nama user di avatar header (`5d11b25f7`)
- 04 · **Perbaikan** — lewati RoleProvider pada /oauth dan pakai TTL 5 menit untuk cache posReport H-1..H-7 (`def83e8c5`)
- 04 · **Baru** — tambahkan Remote MCP Connector OAuth 2.1 untuk ChatGPT & Claude (`47413bbd7`)
- 02 · **Perbaikan** — kembalikan import createServiceClient pada prorataAuxiliary (`4e5878785`)

### db

- 21 · **Performa** — retensi system_health_log 14 hari + cron harian (`a6030a33d`)
- 18 · **Perbaikan** — verifikasi payroll dua termin pakai tiga staf berbeda; catat migration applied (`8986d1e92`)
- 18 · **Baru** — pencairan gaji & bonus dua termin (gaji tgl 1, bonus tgl 3) (`2b9e5eb4a`)
- 18 · **Perbaikan** — process_void_request mencatat "[Diubah AM: ...]" saat penyetuju mengubah pilihan kasir (`9b0a05513`)
- 16 · **Perbaikan** — finalisasi slip payroll & bayar cicilan kasbon atomik (`6217b4c4c`)
- 16 · **Perbaikan** — kunci peran target di fungsi edge akun & tabel shift_roster (`14495919a`)
- 15 · **Baru** — HPP mitra = HPP pusat mulai 1 Des 2026 (`010332206`)
- 15 · **Performa** — RLS mutasi antar-outlet dihitung sekali per query (`79aafde66`)
- 15 · **Baru** — RPC get_daily_outlet_bonus_detail_multi untuk bonus harian semua outlet sekali panggil (`082e6a19d`)
- 15 · **Baru** — gramasi resep ikut Excel HPP SS 3.0 (`a52c9acc0`)
- 12 · **Performa** — nonaktifkan trigger mati trg_stok_balance_menu_sync (`98642f858`)
- 12 · **Baru** — laporan & perintah perangkat tablet POS (`f84a769c6`)
- 12 · **Perbaikan** — kuota Buy X Get Y dihitung per pcs hadiah, order offline tetap diterima (`7ce9fd658`)
- 11 · **Perbaikan** — sales_source order Food Apps diturunkan dari channel (`8f7022bf8`)
- 11 · **Perbaikan** — skrip uji entitas PT — cicilan kasbon milik sendiri & nama tabel cash_location (`d7764229d`)
- 11 · **Perbaikan** — tutup celah izin gaji dari review akhir entitas PT (`da976a09b`)
- 11 · **Baru** — kasbon & pencairan gaji hanya untuk karyawan PT Suka Profit Berkah (`53650fc7a`)
- 11 · **Baru** — izin gaji per orang (boleh_lihat_gaji) + riwayat perubahan outlet_staff (`7f5736889`)
- 11 · **Baru** — master entitas PT, 1 karyawan 1 PT, alokasi payroll ikut entitas (`04c8b45a5`)
- 11 · **Baru** — kolom outlet_promos.pembulatan_harga (`0b5982b30`)
- 11 · **Baru** — saklar promo per Food App (GoFood, GrabFood, ShopeeFood) (`3d7f7b29d`)
- 11 · **Baru** — kolom outlet_promos.apply_to_tiktok_go, TikTok Go terpisah dari Food Apps (`e7d4d7956`)
- 11 · **Baru** — kolom outlet_promos.apply_to_offline untuk kanal kasir toko (`7aedb2862`)
- 11 · **Perbaikan** — peran developer boleh membaca harga bahan baku (bbh_read) (`d5506eb8a`)
- 08 · **Perbaikan** — potong stok BOM paket ikut pilihan minuman dari catatan "Paket: ..." (`a2260b74d`)

### stok

- 21 · **Perbaikan** — PO tak lagi tertahan karena pembulatan & progress penerimaan jujur (`adf3021d9`)
- 21 · **Baru** — Inbound outlet menampilkan sayur langsung dari vendor (`5dfec4af5`)
- 21 · **Baru** — Inbound Gudang Pusat menampilkan penerimaan PO vendor (`f5d918050`)
- 18 · **Perbaikan** — jumlah waste terserap opname tampil, nama outlet di catatan mutasi, kolom Inbound/Outbound sejajar (`392049890`)
- 17 · **Perbaikan** — Inbound/Outbound hanya perpindahan antar lokasi (SJ & mutasi), void keluar (`f4aed3d03`)
- 16 · **Perbaikan** — atasi timeout/503/CORS inbound_outbound_feed lewat optimasi view dan RPC ringkasan (`b94b95b38`)
- 16 · **Perbaikan** — atasi timeout/503/CORS inbound_outbound_feed lewat optimasi view dan RPC ringkasan (`8bf49ba7a`)
- 16 · **Perbaikan** — pasangan baru langsung berskala satuan kecil dan riwayat ledger per baris (`f0d323c02`)
- 16 · **Perbaikan** — pasangan baru langsung berskala satuan kecil dan riwayat ledger per baris (`0decc158f`)
- 15 · **Performa** — badge Mutasi disegarkan maksimal tiap 2 menit (`3951a052a`)
- 12 · **Performa** — papan monitoring berhenti menarik saat tab di latar (`c94ed9b37`)
- 09 · **Baru** — label "Tidak diterapkan" untuk opname rejected yang dirapikan manual (`cc18df0d6`)
- 08 · **Perbaikan** — Jurnal Rekonsiliasi pisahkan minuman paket (Aqua, Ice Tea, Orange Juice) (`34b3c3524`)
- 07 · **Perbaikan** — Laporan Opname HQ pakai skala satuan per baris untuk adjustment (`5466f1f90`)
- 07 · **Perbaikan** — Siklus Bahan & Mutasi Bulanan HQ pakai skala satuan per baris (`db221a070`)
- 07 · **Perbaikan** — skala satuan per baris ledger, bukan status outlet hari ini (`081910449`)
- 04 · **Perbaikan** — finalize_opname memakai accessible_outlet_ids() (`571fe8dc8`)
- 04 · **Perbaikan** — toleransi residu desimal tanpa mencabut pengecualian waste/retur (`76181f17a`)
- 04 · **Perbaikan** — perbaiki rincian vendor FIFO, mutasi lain, timeline, ekspor, dan temuan bug hunt Jurnal Rekonsiliasi (`695819a8b`)
- 03 · **Baru** — tambah keterangan cara hitung Status & Saran PO di Siklus Gudang HQ (`565b73b42`)
- 03 · **Perbaikan** — tambah migrasi patch resolusi selisih SJ & perbaiki status pill OpnameDetail (`cff05255b`)
- 03 · **Baru** — insight Siklus Gudang HQ, split cutoff pasca opname, sub-tanggal drilldown, dan perbaikan bug hunt (`27d1ceca2`)
- 03 · **Baru** — tabel tenang Mutasi & Detail Opname, status+jam SJ Distribusi & resolusi selisih terima (`6693d6e24`)
- 03 · **Baru** — halaman Siklus & Audit Bahan end-to-end (4 lensa, PDF/CSV) & rapikan format PDF opname HQ (`87d8de1ba`)
- 03 · **Baru** — filter waktu riwayat opname, analisa selisih HQ, export PDF & mutasi bulanan HQ (`9056dac2b`)

### HR

- 19 · **Perbaikan** — buang impor React tak terpakai agar type-check design-system lolos (`05bda211f`)
- 19 · **Baru** — halaman Pengumuman untuk membuat dan memantau pengumuman SuperApp (`ebd038b51`)
- 18 · **Baru** — modal konfirmasi finalisasi per slip (gaji & bonus) gantikan confirm() browser (`c1dd65466`)
- 18 · **Baru** — modal finalisasi gaji & bonus menampilkan nominal per termin (`f692bf5f2`)
- 18 · **Baru** — tombol pintas Finalisasi Gaji + Bonus sekaligus; uji urutan finalisasi bonus (`9f0858757`)
- 18 · **Baru** — finalisasi gaji & bonus terpisah, edit bonus setelah gaji final (`0552e8db1`)
- 17 · **Perbaikan** — hapus kolom Periode di sheet Detail Payroll Excel (`a6ad5c761`)
- 17 · **Baru** — Excel payroll lengkap berstyling dan rapi (`c9dc63bf9`)
- 17 · **Baru** — Export Excel lengkap di halaman Payroll (`5a26f7d24`)
- 17 · **Baru** — badge status bayar finance di tabel Payroll (`21a4d8c91`)
- 16 · **Perbaikan** — sinkronkan biayaXendit & ReportsView dengan admin-dashboard (paritas Rangkuman Penjualan) (`3e13dcd3d`)
- 16 · **Perbaikan** — impor massal karyawan tak menimpa orang/slip yang salah (`3bb755b8f`)
- 16 · **Perbaikan** — payroll atomik, bonus manual, paginasi, kunci WAHA, CSV gaji (`26b20d2bd`)
- 16 · **Performa** — cangkang tak menunggu getSession, loading.tsx, bundle & realtime lebih ringan (`0ee41abfc`)
- 16 · **Perbaikan** — tutup lubang akses akun, payroll tertimpa, roster & EOM palsu (`9d4996c56`)
- 11 · **Baru** — grup Akbar Capital & Barmen di bawah Operasional Outlet dengan garis pemisah (`70d0788f6`)
- 11 · **Baru** — navbar & halaman per PT — Akbar Capital dan Barmen (`fb6f5ae98`)
- 11 · **Baru** — payroll per PT — nama PT di slip, daftar PT dari entitas, ekspor per PT (`994454a7a`)
- 11 · **Baru** — PT pemberi kerja di form, tabel, filter & impor karyawan (`f82d127c6`)
- 11 · **Baru** — menu & aksi gaji hanya untuk pemegang izin gaji (`f3c616f89`)
- 11 · **Baru** — master entitas di klien, alokasi payroll jadi sisi-baca (`cfe811ca7`)
- 04 · **Perbaikan** — tampilkan outlet Persiapan (pending) pada penugasan kru & akses absen (`f7b9fdb29`)
- 01 · **Baru** — pisahkan kolom Gapok, Gaji Rutin, dan Sales Bonus di Rekap Beban Gaji per PT (`b8c5dcada`)

### finance

- 18 · **Perbaikan** — ubah metode setoran ke Setor Langsung gagal — aturan server action disamakan dengan DB, pesan error sampai ke layar (`7cf9a0d42`)
- 18 · **Baru** — setoran langsung tunai boleh memilih rekening pusat aktif mana pun (`ed9152f29`)
- 18 · **Baru** — Pencairan Gaji to the point — total transfer per bank, Export Excel rincian, perkiraan gaji draft HR (`55333a760`)
- 18 · **Baru** — sumber dana gaji selalu Rekening Utama, saldo boleh minus (`d75d323f5`)
- 18 · **Baru** — batch pencairan gaji langsung dibayar + batalkan batch salah catat (`30ff08e9d`)
- 18 · **Baru** — tanda finalisasi HR per slip & per termin di Pencairan Gaji (`5ad43b9aa`)
- 18 · **Baru** — tanda finalisasi HR per slip & per termin di Pencairan Gaji (`28f28ce45`)
- 18 · **Baru** — redesign halaman Pencairan Gaji — kartu termin, pilih per bank, panel batch & konfirmasi (`5f0a3102b`)
- 18 · **Baru** — pencairan gaji per termin (gaji tgl 1, bonus tgl 3) dengan batch payroll bank (`a2f9fb24f`)
- 17 · **Perbaikan** — salin rincian Admin Fee dari admin-dashboard (perbaiki CI paritas Laba Rugi) (`87f85c3f9`)
- 17 · **Baru** — gaji dicairkan dari Rekening Utama (`0e9409a1e`)
- 17 · **Baru** — tombol Nonaktifkan rekening di Kelola Rekening (`93309bdc4`)
- 15 · **Perbaikan** — sinkronkan ringkasanPayrollHr dengan admin-dashboard (abaikan slip draft kosong) (`fae691041`)
- 15 · **Performa** — bonus harian payroll lewat 1 RPC multi + memo bulan yang sudah lewat (`48ed9d9d8`)
- 11 · **Baru** — pencairan gaji hanya slip PT Suka Profit Berkah (`8ac5037b9`)
- 10 · **Perbaikan** — biaya Xendit pesanan website masuk potongan Laba Rugi (`31b8bc1b1`)
- 10 · **Baru** — kirim modal awal petty cash outlet baru tanpa dicatat sebagai pengeluaran (`1385d6d56`)
- 10 · **Perbaikan** — salin aturan sisa hari gaji & outlet belum grand opening dari admin-dashboard (`fad5f019a`)
- 04 · **Perbaikan** — samakan Laba Rugi finance dengan refactor admin-dashboard (`4aa025967`)
- 04 · **Baru** — Perlu Dibeli dihitung di server + banner di dashboard (`18ec1ca3f`)
- 04 · **Perbaikan** — sinkronkan komentar ReportsView dengan admin-dashboard untuk parity test (`bda701961`)

### hermes

- 04 · **Perbaikan** — meta.kelengkapan tidak salah "sebagian" saat catatan kosong (`84faf1f13`)
- 04 · **Baru** — 10 alat MCP baru + tutup celah cakupan Ringkasan Bisnis (`c3f3a7c4f`)
- 04 · **Baru** — alat MCP domain mitra (mitra_roi_bep, mitra_laba_rugi) (`105718f32`)
- 04 · **Perbaikan** — label laba_rugi sesuai cakupan (`ade7b02a7`)
- 04 · **Perbaikan** — mitra_management_fee membaca rumus Laba Rugi Mitra (`5d49ee764`)
- 04 · **Perbaikan** — koreksi catatan waste — get_waste_periode bisa dipanggil service role; paritas dibandingkan langsung ke RPC (`7a096d7a7`)
- 04 · **Perbaikan** — stok_waste memakai aturan halaman Waste & Laba Rugi (`8a8f2f17c`)
- 04 · **Baru** — alat MCP gaji_per_outlet (agregat per outlet, izin owner) (`12ceda552`)
- 04 · **Baru** — alat MCP stok_waste_periode & mitra_management_fee untuk P&L bulanan (`0898c9891`)

### manager

- 16 · **Perbaikan** — salin hitungFeeManajemenOutlet ke mitraPolicy finance, marcom, manager (paritas) (`8a87de5b3`)
- 16 · **Perbaikan** — CI menjalankan tes HR & manager; catatan sesi bug hunt manager (`b0599a7b1`)
- 16 · **Baru** — Resep & HPP hanya baca (`521212f70`)
- 16 · **Perbaikan** — omzet SS Online di Beranda, subsidi platform, markup outlet mitra tutup, Buku Kas (`1c118876b`)
- 16 · **Perbaikan** — Laba Rugi sama dengan admin — biaya Xendit, gaji HR, retry bonus crew, tes paritas (`40d74f54d`)
- 16 · **Perbaikan** — persetujuan bypass/void & sidak wajib cek peran, outlet, dan pemohon (`1119c5263`)
- 15 · **Perbaikan** — abaikan slip draft kosong di ringkasan payroll HR (`fbcb687ef`)
- 15 · **Performa** — bonus harian payroll lewat 1 RPC multi + memo bulan yang sudah lewat (`50f5eb7a4`)

### pos-kasir

- 17 · **Perbaikan** — log Realtime level info sementara untuk lacak badai join (`72f24c164`)
- 12 · **Perbaikan** — B1G1 semua menu tidak lagi memotong harga Rp 2 (`ae93a6d42`)
- 11 · **Perbaikan** — promo POS memotong total order Food Apps (`009fea3a2`)
- 11 · **Baru** — harga promo dibulatkan ke atas sesuai pembulatan promo (`b4d04bec0`)
- 11 · **Baru** — promo Food Apps mengikuti saklar tiap aplikasi (`732865fdd`)
- 11 · **Baru** — promo TikTok Go mengikuti saklar TikTok Go sendiri (`00ca3a971`)
- 11 · **Baru** — promo hanya berlaku di kanal yang dipilih (`d6d2f79d9`)
- 07 · **Perbaikan** — isi cashier_name order website dari akun login & perjelas label historis (`05ad6406e`)

### mcp

- 04 · **Perbaikan** — use actual Xendit fees in service-role posReport and align menu_terlaris SS Online default (`466cc6a59`)
- 04 · **Perbaikan** — jadikan termasuk_ss_online default true agar 100% klop dengan Dashboard (`22a977140`)
- 04 · **Perbaikan** — samakan potongan/admin fee & laba kotor dengan Dashboard + dukung SS Online (`08b484c08`)
- 04 · **Perbaikan** — perbaiki keamanan OAuth 2.1, grace refresh, bridge Marcom, skema Zod & akurasi data alat MCP (`81424b0d2`)

### customer-app

- 19 · **Baru** — Beranda bergaya kartu putih — sapaan, filter, tambah cepat, banner 1,65:1 (`03f22ac84`)
- 18 · **Baru** — Redesign v2 tahap 3 — semua layar sisa (`dbdbfdebf`)
- 17 · **Baru** — Redesign v2 tampilan aplikasi pelanggan (`3660f2577`)

### marcom

- 15 · **Performa** — bonus harian payroll lewat 1 RPC multi + memo bulan yang sudah lewat (`e0f89361b`)
- 02 · **Baru** — dukung aksi input budget & kampanye untuk outlet berstatus pending (`01d1a2b80`)
- 01 · **Perbaikan** — tambah dependensi exceljs di package.json untuk ekspor Excel Rangkuman Penjualan (`beed3fd1d`)

### payroll

- 02 · **Baru** — rekonsiliasi 100% kru lintas cabang, timeline harian manajer, filter bonus kru, & auto reward absensi (`c7e2fd13a`)
- 02 · **Baru** — dukung alokasi PT terpisah untuk bonus dan reward absensi (`32d19b390`)
- 01 · **Baru** — dukung alokasi PT terpisah untuk uang makan dan potongan kasbon (`a3ad1621d`)

### pengumuman

- 19 · **Baru** — rombak tampilan halaman Pengumuman dashboard (full width) (`3e09b3b19`)
- 19 · **Baru** — jadwal Tampil di Beranda sampai di formulir dan kartu (`85a610180`)
- 19 · **Baru** — sakelar Tampil di Beranda di halaman pengumuman (`06c67ce66`)

### petty-cash

- 08 · **Perbaikan** — pengeluaran outlet tutup 20:00, approval Finance tanpa batas waktu (`d82f4df59`)
- 02 · **Baru** — tampilkan posisi saldo akhir Tutup Kasir di laporan petty cash (`17000f05c`)
- 02 · **Perbaikan** — gunakan waktu efektif top up pada laporan petty cash (`1f23ed4fc`)

### ci

- 04 · **Perbaikan** — sync posReport biayaXendit, load, and laporan to finance and HR mirrors (`24411dc4c`)
- 04 · **Perbaikan** — perbaiki timestamp migrasi akses absen & sinkron komentar ReportsView finance (`4ca28bea4`)

### pos-report

- 01 · **Perbaikan** — sinkronkan paritas ekspor PDF dan Excel ke finance, HR, dan marcom (`1bf69c36c`)
- 01 · **Perbaikan** — samakan angka ekspor PDF dan Excel di Rangkuman Penjualan (`1ecd1a7fb`)

### rekap-struk

- 07 · **Baru** — fallback nama kasir dari order_receipt_prints (`d34eb8137`)
- 07 · **Baru** — tampilkan semua outlet dan kasir dengan toggle filter (`7ed485d0a`)

### ss-online

- 04 · **Baru** — fase 3 arsipkan halaman import e-commerce & kunci endpoint 410 Gone (`da71f9d91`)
- 01 · **Baru** — implementasi penutupan permanen SS Online Fase 1 & 2 (efektif 1 Des 2026) (`8f3e9248c`)

### sukashawarma

- 16 · **Perbaikan** — perbarui email footer ke sukaprofitberkah@sukashawarma.com (`9ef8ebbcb`)
- 16 · **Perbaikan** — perbarui nomor telepon ke 0251 8579146 (`e3212668d`)

### mcp-connector

- 04 · **Baru** — scope mitra untuk Claude/ChatGPT (`fecc6f8c8`)

### mitra

- 14 · **Perbaikan** — jaga fallback gaji bulan berjalan, default MTD & badge status periode (`1766e7a6b`)

### opex

- 01 · **Perbaikan** — pisahkan beban payroll PT Akbar Capital dari OPEX & Laba Rugi Suka Shawarma (`eac483bf2`)

### pembelian

- 05 · **Baru** — gabung Harga & Bahan Baku ke Laporan Pembelian, tampilan interaktif (`de503c6df`)

### rab

- 09 · **Perbaikan** — masa RAB ikut akhir bulan grand opening & bisa diubah setelah Go-Live (`c9bf0ed14`)

### waste

- 05 · **Baru** — pilihan Gudang di filter outlet Kerugian Waste (`dea4a0f00`)

### Umum

- 04 · **Baru** — pesanan batal yang sudah dimasak otomatis jadi waste BOM (`e50ce9f63`)

## November 2026 (307)

### finance

- 28 · **Perbaikan** — sinkronkan salinan Rangkuman Penjualan dengan admin-dashboard (`cb5506022`)
- 26 · **Baru** — push notifikasi seluruh antrean Hub Approval ke web approval (`8a05c75ea`)
- 25 · **Baru** — petty cash tanpa tahap AM (`fb450da07`)
- 25 · **Baru** — bukti wajib saat mencairkan petty cash (`5e96796e6`)
- 19 · **Perbaikan** — izinkan purchasing unggah po-invoices & tampilkan status kredit retur penuh di /supplier (`322b91560`)
- 18 · **Baru** — pakai kredit vendor & tolak barang saat terima PO (`839039c56`)
- 18 · **Baru** — halaman retur vendor & approval di Hub (`95c8047c1`)
- 18 · **Baru** — aturan retur vendor (`0a9e50010`)
- 17 · **Baru** — duplikasi halaman Laba Rugi dari admin-dashboard beserta tes paritas (`a5c794b29`)
- 17 · **Perbaikan** — fallback baca staff_financials untuk rekening kasbon (`016bdc885`)
- 17 · **Baru** — tampilkan nomor rekening tujuan di Hub Approval (`ea0dfbe7d`)
- 13 · **Baru** — cairkan & tolak kasbon di Hub Approval (`348af6acb`)
- 13 · **Baru** — model hub & riwayat kasbon (`8288c5299`)
- 11 · **Baru** — approval pengeluaran petty cash kasir di Hub Approval Finance (`3d0887551`)
- 11 · **Perbaikan** — sinkronisasi paritas Buku Kas OPEX & potongan fee management 3% dengan admin-dashboard (`c1f48ba85`)
- 10 · **Perbaikan** — voucher dana kantor yang disetujui masuk laporan OPEX (`34e641669`)
- 10 · **Baru** — verifikasi voucher dana kantor memilih rekening & memotong saldo (`b8a3ffa54`)
- 09 · **Baru** — menu purchasing ringkas + Tugas Hari Ini + invoice wajib sebelum ajukan (`067f323fb`)
- 09 · **Perbaikan** — purchasing boleh membuka Tagihan Vendor (/supplier) (`ab326b0ef`)
- 09 · **Baru** — antrean Tagihan Vendor untuk purchasing + tandai lunas PO lama (`93365c557`)
- 09 · **Baru** — pilih rekening saat menyetujui pembayaran vendor (`4abbdc128`)
- 09 · **Perbaikan** — halaman detail PO crash karena po dipakai sebelum dideklarasikan (`a2882a294`)
- 09 · **Baru** — tanggal di Top Up dan fitur Refund Dana (`7fc4a91f7`)
- 07 · **Baru** — modal pilih rekening pada Approval PO di Hub Approval (`58908f2c5`)
- 06 · **Baru** — saldo petty cash terkini per outlet di Laporan Petty Cash (`49b614c24`)
- 06 · **Baru** — Laporan Petty Cash (salinan Petty Cash Khusus admin) dengan tampilan baru (`080b18206`)
- 06 · **Baru** — tampilan tab Menunggu Hub Approval (`278aa58b5`)
- 06 · **Baru** — tampilan Riwayat Hub Approval jadi garis waktu per hari (`7d68c7ca1`)
- 06 · **Baru** — tab Riwayat di Hub Approval (`27b1db3fa`)
- 06 · **Baru** — tampilkan asal AM, rincian cabang, dan tanggal omzet di tabel setoran tunai (`b0ab5e51e`)
- 06 · **Perbaikan** — voucher dana kantor yang sudah diputuskan tidak bisa ditimpa (`aed257aa2`)
- 06 · **Perbaikan** — setujui bayar vendor yang gagal menyegarkan daftar hub (`2d7342d66`)
- 06 · **Perbaikan** — badge Hub Approval menandai sumber yang gagal dibaca (`60efc8cb1`)
- 06 · **Baru** — keputusan pengajuan hanya di Hub Approval (`a913fc357`)
- 06 · **Baru** — menu Hub Approval + badge total (`f62258ad4`)
- 06 · **Baru** — halaman Hub Approval (`b7d4bc005`)
- 06 · **Perbaikan** — buang impor X tak terpakai di SupplierView (`986975d84`)
- 06 · **Baru** — hook data hub approval (`4587cc426`)
- 06 · **Baru** — jendela alasan tolak + alasan tolak petty cash tersimpan (`9248dff6a`)
- 06 · **Baru** — model hub approval murni (`61f05e9f2`)
- 06 · **Baru** — pembayaran vendor lewat pengajuan + approval admin finance (`a8bb01a1c`)
- 06 · **Baru** — Transfer Bahan Baku Tunai ke Bank otomatis jadi Setor ke Bank (`ab15f3a7b`)
- 06 · **Perbaikan** — admin_finance setara admin, tutup aksi tanpa cek role (`93c4ed873`)
- 06 · **Baru** — Buku Kas "Dibayar dari" memuat semua rekening pusat (`6bbca485b`)
- 06 · **Baru** — Income Lainnya bisa masuk ke semua rekening pusat (`05e98b401`)
- 06 · **Baru** — bukti di Rekening & Mutasi dibuka di modal, bukan tab baru (`293052064`)
- 06 · **Baru** — top up saldo rekening pusat dari luar sistem (`676c67f81`)
- 05 · **Baru** — transfer antar rekening di Rekening & Mutasi, hapus Transaksi Manual (`21030b9f3`)
- 05 · **Perbaikan** — pencatat Superadmin 2 tampil Hesti Qodriani, 2 transaksi uji tampil Developer (`d3cd74b96`)
- 05 · **Perbaikan** — Mutasi Rekening tampilkan nama akun pencatat apa adanya (`633ca677f`)
- 05 · **Baru** — gabung Rekening & Kas ke Mutasi Rekening (`f5011ea2f`)
- 05 · **Baru** — Mutasi Rekening - kolom Jenis (+filter), Outlet/Pihak, Dicatat oleh, Bukti (`c3d5cf92f`)
- 05 · **Perbaikan** — jam transaksi belanja pusat ikut jam dicatat; mutasi selalu ambil ulang (`7269bed78`)
- 05 · **Baru** — halaman Mutasi Rekening dengan saldo berjalan + ekspor Excel & PDF (`f158dbb20`)
- 05 · **Perbaikan** — label rekening pembayar lebih ringkas (`94c576a30`)
- 05 · **Baru** — tampilkan saldo & sisa saldo Rekening Petty Cash di form pengeluaran (`8c73fea82`)
- 05 · **Baru** — belanja pusat dibayar dari Rekening Petty Cash memotong saldo otomatis (`7fe74d4d7`)
- 05 · **Perbaikan** — validasi pencairan petty cash dari Kas Office (`b1c37dc20`)
- 05 · **Baru** — halaman Income Lainnya; dashboard saldo dikelompokkan Kas Setoran Outlet & Kas Office (`c256e1415`)
- 05 · **Baru** — modal Setor ke Bank di halaman Setoran (`daeedff6a`)
- 05 · **Baru** — buang lokasi kas hardcode; setoran & petty cash disaring per grup kas (`d575b8390`)
- 05 · **Baru** — logika grup kas, hitung setor bank, validasi income lainnya (`038f35520`)
- 03 · **Baru** — tampilkan kolom dan tombol bukti transfer di setoran terbaru dan riwayat (`e188f3449`)

### db

- 30 · **Baru** — harga_bahan_efektif_banyak untuk Jurnal Rekonsiliasi (`3be172e1e`)
- 25 · **Baru** — petty cash langsung ke Finance, bukti wajib (belum di-apply) (`9d6576761`)
- 25 · **Perbaikan** — gerbang RPC Master Harga hanya kitchen, admin, developer, AM, RM (`3fb57960a`)
- 25 · **Perbaikan** — RPC native_stok_price_data ikuti gerbang menu Master Harga (`06686fa62`)
- 23 · **Perbaikan** — terima_mutasi validasi qty diterima (belum diterapkan) (`2365f3b2d`)
- 18 · **Baru** — tabel xendit_pembayaran untuk validasi pesanan website (`5c4f5edf7`)
- 18 · **Perbaikan** — barang ditolak saat terima PO tidak ditagih (`716915ce0`)
- 18 · **Baru** — bayar PO memakai kredit vendor (`e2f5b84cf`)
- 18 · **Baru** — penyelesaian retur vendor (`4e5b035d1`)
- 18 · **Baru** — RPC alur retur vendor (`0fd4ea7d4`)
- 18 · **Baru** — skema retur vendor & kredit vendor (`d7cd21d95`)
- 17 · **Perbaikan** — perbaiki timestamp migrasi kasbon rekening (`e20af5475`)
- 13 · **Perbaikan** — penutupan outlet — SJ outlet tutup tak di-auto-verifikasi, RAB dipulihkan saat buka kembali, app_enabled outlet tutup dikunci (`2080d2196`)
- 13 · **Perbaikan** — checklist penutupan — penugasan AM berlaku hari ini, order dibatasi sampai tanggal tutup (`f7998e3b0`)
- 13 · **Baru** — RPC penutupan outlet — tutup, buka kembali, koreksi tanggal, nolkan stok, centang, selesai (`29e81caf8`)
- 13 · **Baru** — status_penutupan_outlet — checklist penutupan dari data (`6e11a9cce`)
- 13 · **Baru** — fondasi penutupan outlet — kolom, centang, penjaga status dua arah, backfill (`e3a589e55`)
- 13 · **Perbaikan** — developer boleh kelola data mitra (RLS *_admin_all) (`b90fbaa73`)
- 13 · **Perbaikan** — label kategori push disamakan dengan POS (`d5c906564`)
- 13 · **Baru** — push ke AM binaan + RPC ubah kategori pengeluaran (`8124d75dd`)
- 13 · **Baru** — persetujuan pengeluaran petty cash POS pindah ke AM binaan (`fe6e2ba00`)
- 13 · **Perbaikan** — penjaga status Persiapan & jenis outlet di database (`a5c0bbda7`)
- 13 · **Baru** — RPC buat, go-live, batalkan pembukaan outlet (`8d5ddc328`)
- 13 · **Baru** — fondasi pembukaan outlet — log, status checklist, filter pending (`bdc2e02e3`)
- 12 · **Perbaikan** — perbaiki timestamp migration native_laporan_penjualan_stok ke tanggal valid (`b91d83625`)
- 12 · **Baru** — RPC agregasi laporan penjualan stok untuk app native (`b3e00769c`)
- 11 · **Perbaikan** — pertahankan saringan RAB di migration approval kas kecil (`696451d35`)
- 09 · **Perbaikan** — skala kolom opname saat ganti satuan dibaca dari data (`1de03b845`)
- 09 · **Baru** — eksekusi ganti satuan bahan (`f5dd34913`)
- 09 · **Baru** — pratinjau ganti satuan bahan (`61b61adc8`)
- 09 · **Baru** — skema ganti satuan + penjaga trigger efek samping (`5061ab79f`)
- 09 · **Performa** — rapikan 6 index kembar orders/order_items dan reindex ledger_stok (`4dad7924a`)
- 09 · **Performa** — kunci RLS hermes_bot_registry, optimasi pemakaian_resep_harian, dan retensi pg_cron (`f33f4c8dd`)
- 06 · **Baru** — riwayat keputusan Hub Approval (`3461064e5`)
- 05 · **Baru** — penjaga grup kas — setoran ke Kas Setoran Outlet, petty cash dari Kas Office (`dc3c79e7b`)
- 05 · **Baru** — RPC record/batal income lainnya ke Kas Office (`13d17e126`)
- 05 · **Baru** — RPC record_setor_bank (receh otomatis ke Kas Office Tunai) (`23b19729b`)
- 05 · **Baru** — grup kas setoran outlet & office, tabel setor_bank & income_lainnya (`b74bf003a`)

### admin-dashboard

- 28 · **Baru** — tambah opsi pola hadiah Buy X Get Y (sekali vs kelipatan) (`6aee0b2f6`)
- 27 · **Baru** — dukung kuota promo berbeda tiap outlet dalam satu kartu (`bb154b808`)
- 25 · **Baru** — petty cash leader konfirmasi langsung, AM riwayat saja (`ab0fd54c4`)
- 18 · **Baru** — unggah file Xendit & cocokkan ke pesanan website (`e501f9151`)
- 17 · **Baru** — tampilkan label Big Order -15% di seluruh halaman order (`308fc8bfe`)
- 16 · **Baru** — auto-provision akun outlet Form Order & kirim kredensial ke Telegram (`6b4d22862`)
- 13 · **Perbaikan** — penutupan outlet — daftar tahan galat, angka tab konsisten, papan outlet lama hanya-baca, App Retail tolak outlet tutup (`03a977bfb`)
- 13 · **Baru** — nonaktif/aktifkan outlet internal & mitra lewat Tutup Outlet / Buka kembali (`d282e8a07`)
- 13 · **Baru** — papan & dialog Penutupan Outlet + tab Penutupan (`9859d7d9a`)
- 13 · **Baru** — server actions penutupan outlet (`b8ee1fdf1`)
- 13 · **Baru** — lib penutupan outlet — tipe, pemetaan, validasi, tautan langkah (`79bbdbe52`)
- 13 · **Baru** — rapikan nav ADMIN — Manajemen Outlet & Manajemen Produk, Petty Cash di bawah Buku Kas (`40feaac16`)
- 13 · **Baru** — rapikan halaman Outlet + tanggal mulai operasi & nonaktif (`da347889c`)
- 13 · **Perbaikan** — outlet mitra yang sudah dibatalkan/terhapus tidak tampil di Dashboard Kemitraan (`8dd714f8f`)
- 13 · **Perbaikan** — sembunyikan outlet mitra nonaktif tanpa data di Dashboard Kemitraan (`b7268e8ab`)
- 13 · **Baru** — Manajemen & Pembukaan Outlet jadi satu menu bertab (`e996a118c`)
- 13 · **Perbaikan** — kasbon ikut alur pencairan finance (`8524d5461`)
- 13 · **Baru** — form outlet lengkap, Tambah Outlet ke wizard, kunci status & jenis (`44143a37d`)
- 13 · **Baru** — papan persiapan, Go-Live, batalkan pembukaan (`3686e58e9`)
- 13 · **Baru** — menu Pembukaan Outlet dan wizard 4 langkah (`4823d1d28`)
- 13 · **Baru** — server action & validasi wizard pembukaan outlet (`9ab5889a9`)
- 10 · **Baru** — closing Oktober 2026 per outlet di Laba Rugi Internal & Mitra (`7531b4674`)
- 10 · **Baru** — tab Laba Rugi Mitra Oktober 2026 mengikuti laporan closing (`1a76ed2bc`)
- 10 · **Baru** — closing Laba Rugi Oktober 2026 mengikuti laporan final (`31fabcaad`)
- 10 · **Perbaikan** — selaraskan rekonsiliasi promo settlement, pendapatan lain & chunk sales_daily_scoped (`328244899`)
- 09 · **Perbaikan** — tampilkan tanggal di daftar penghalang Ganti Satuan (`2c6144c49`)
- 09 · **Baru** — seksi vendor di panel detail bahan (`24e8f2174`)
- 09 · **Baru** — modal Ganti Satuan di master bahan (`598efdf6f`)
- 05 · **Baru** — Pendapatan Lain-lain (Income Lainnya) di Laba Perusahaan, waterfall & ekspor (`c9fe498e3`)
- 02 · **Baru** — tambahkan tombol cepat Hide dari POS di tabel, dropdown aksi, dan form edit (`481e66880`)

### stok

- 30 · **Perbaikan** — temuan review Jurnal — penolakan drop-ship, status perkiraan, cache per jam (`f9297fa95`)
- 30 · **Baru** — Jurnal Rekonsiliasi menilai Rupiah dengan harga surat jalan (FIFO), terkunci (`940ac25a1`)
- 30 · **Performa** — Jurnal Rekonsiliasi pakai paginasi keyset; galat kueri tidak lagi ditelan (`75cda9d68`)
- 30 · **Baru** — penilaian FIFO harga surat jalan per posisi outlet-bahan (`f04aa11e7`)
- 28 · **Perbaikan** — batasi baseline mode rentang tanggal ke H-1 dan fallback saldo ledger 00:00 WIB (`ac5154dcf`)
- 28 · **Perbaikan** — cegah periode audit terbalik akibat opname telat finalisasi lintas sesi (`cd266eb45`)
- 28 · **Baru** — break down summary card CSV/XLS export by date in date_range mode (`e7debc2e4`)
- 27 · **Baru** — add CSV and XLS export for jurnal rekonsiliasi summary cards (`9a9c49301`)
- 23 · **Perbaikan** — jurnal mode rentang tanggal ikut waktu tutup opname per outlet (`bf315fad1`)
- 23 · **Perbaikan** — estimasi budget permintaan tanpa rupiah untuk crew & leader (`903419789`)
- 23 · **Perbaikan** — laporan penjualan — kanal website/PreOrder WA/endorse & porsi minuman paket (`d56ddc6ef`)
- 23 · **Perbaikan** — badge "salah input skala" diganti diagnosa yang tepat (`6ff2c673a`)
- 23 · **Perbaikan** — kartu rekonsiliasi saling menjumlah & ikuti alur stok (`de103f799`)
- 23 · **Perbaikan** — ringkasan rekonsiliasi pakai harga FIFO seperti timeline (`25d8e0d1b`)
- 23 · **Perbaikan** — nilai Jurnal dari nilai dokumen surat jalan & harga FIFO pemakaian (`f65be372b`)
- 23 · **Perbaikan** — perbaiki bug angka & logika hasil bug hunt seluruh halaman (`647f24a41`)
- 21 · **Baru** — hitung threshold opname bahan susut berbasis pemakaian POS (`684cad57f`)
- 16 · **Perbaikan** — cegah double input opname bila satuan dan satuan_kecil identik (`5b9329da3`)
- 13 · **Baru** — izinkan role HR melihat Jurnal & Rekonsiliasi (`974119b38`)
- 12 · **Perbaikan** — normalisasi skala satuan inbound_outbound_feed pra-opname & rekonsiliasi FOIL 7,6M HQ (`0e47effb9`)
- 09 · **Perbaikan** — saringan draft opname tahan tab terbuka & daftar bahan basi (`b0138dd07`)
- 09 · **Baru** — buang isian draft opname lokal setelah ganti satuan (`5f9a7aa0c`)
- 04 · **Baru** — beri akses riwayat waste untuk akun purchasing (`48de8e2d1`)

### laporan

- 28 · **Baru** — tambah sheet Histori Transaksi dan Export Excel pada Rangkuman Penjualan (`b836c5341`)
- 23 · **Baru** — tambah kode sumber [TTGO]/[FA]/[WEB]/[SSO] & capslock pada Item Yang Terjual serta UI POS Kasir (`d4e451ac7`)
- 18 · **Perbaikan** — sembunyikan Diskon Promo Rp 0; label Biaya Xendit sementara lebih sederhana (`542a5a0d6`)
- 18 · **Perbaikan** — Biaya Xendit dipecah jadi 'sesuai file' dan 'perkiraan, belum ada file' (`8b2993a74`)
- 18 · **Baru** — periode & waktu unggah data Xendit di kartu Admin Fee (`b53d0e36a`)
- 18 · **Perbaikan** — keterangan kartu Admin Fee untuk filter Website menyebut Biaya Xendit (`e18fc3013`)
- 18 · **Baru** — tampilkan Biaya Xendit di kartu Admin Fee (`05b7b0965`)
- 18 · **Baru** — Biaya Xendit memotong Admin Fee & Laba Kotor (`84f87dac5`)
- 18 · **Baru** — hitung Biaya Xendit pesanan website (`59a3e90a5`)
- 18 · **Perbaikan** — data Xendit tanpa cache lintas peran; pesanan diproses/di luar rentang tak lagi dianggap hilang (`21b3a0a54`)
- 18 · **Perbaikan** — pesanan website tercatat kasir tidak dianggap 'hanya di Xendit'; catat hasil pengisian Oktober (`735e03abe`)
- 18 · **Baru** — filter & lencana Xendit di Histori Transaksi (admin, finance, HR) (`8faf8fd39`)
- 18 · **Baru** — sambungkan status Xendit ke Histori Transaksi (`2ced35184`)
- 18 · **Baru** — status Xendit per pesanan website (`cba1ab63d`)
- 17 · **Baru** — Rangkuman Penjualan identik di admin, finance, dan HR (`e73004fec`)

### opex

- 25 · **Perbaikan** — jangan fallback master gaji HR untuk periode historis sebelum Sep 2026 (`222bf7d6d`)
- 25 · **Perbaikan** — jangan fallback master gaji HR untuk periode historis sebelum Sep 2026 (`3438b0102`)
- 25 · **Perbaikan** — Cibinong & Pekayon tanpa sewa outlet mulai November 2026 (`f3c803da5`)
- 17 · **Baru** — dukung upload maksimal 4 bukti invoice/nota di ExpenseFormModal (`3a840f8b2`)
- 11 · **Baru** — aturan RAB otomatis per outlet (Mitra Karawaci s.d. 30 Nov 2026) (`b15a975ae`)
- 11 · **Baru** — kas kecil outlet boleh ditandai RAB, saldo tetap tidak dihitung laba (`54b5cda5c`)
- 11 · **Baru** — kategori RAB — pengeluaran ditanggung dana investasi, tidak dihitung OPEX (`e825635dd`)
- 11 · **Baru** — potongan fee management 3% pengurang OPEX Head Office (mulai 1 Nov 2026) & perapihan filter Head Office (`b72783593`)
- 09 · **Perbaikan** — keluarkan Gudang SS Online dari agregat Semua Outlet mulai Oktober 2026 (`400e89a7c`)
- 09 · **Perbaikan** — tetap hitung gaji & bonus HR Payroll Pondok Aren dan Paledang pada Oktober 2026 (`0361100f1`)
- 02 · **Perbaikan** — perbaiki tipe TypeScript CanonicalCrewRow di ringkasanPayrollHr (`d61331edd`)
- 02 · **Baru** — nolkan OPEX Pondok Aren dan Paledang khusus Oktober 2026 tanpa limpahan ke cabang lain (`b42ff1a68`)

### HR

- 27 · **Perbaikan** — filter test/dev accounts from payroll pending kasbon guard (`7c17dc242`)
- 21 · **Baru** — tambah kolom approval finance, bukti transfer kasbon, & tombol direct WhatsApp (`4a170d535`)
- 17 · **Baru** — duplikasi Rangkuman Penjualan dari admin-dashboard (`358c56777`)
- 16 · **Baru** — allow HR to select installment months (1-6) on kasbon approval (`027d4fb6f`)
- 13 · **Perbaikan** — potongan kasbon slip hanya dari kasbon yang sudah dicairkan (`833ff933a`)
- 13 · **Baru** — status kasbon menunggu pencairan (`370fbbadf`)
- 07 · **Perbaikan** — sembunyikan role admin dan superadmin dari daftar karyawan (`7add1f80b`)
- 04 · **Baru** — tambahkan catatan transfer terpisah untuk bonus penjualan pada slip gaji (`dae83c94c`)
- 03 · **Baru** — tambah fitur rotasi outlet binaan AM dan pembaruan bonus crew (`0a87fca53`)
- 02 · **Baru** — tambahkan fitur export ke Excel pada laporan bonus & insentif (`cfa9218ef`)

### bot

- 10 · **Performa** — streaming TTS klausa awal, cache sesi 60s, fix percakapanId kontinu & auth STT (`c5405752a`)
- 10 · **Performa** — pangkas latensi voice-to-voice (flush WebSpeech, trim WAV, DB paralel, konteks ringkas) (`c23ac97fa`)
- 10 · **Performa** — jalur cepat respons modeSuara, VAD anti-pop, & dukungan voice note Telegram (`6ae354d0e`)
- 10 · **Perbaikan** — mode ngobrol 1x tap continuous listener & anti-deadlock mikrofon iOS (`d32e83320`)
- 09 · **Perbaikan** — kontinuitas audio iOS & kunci konsistensi suara ElevenLabs Alif HD produksi (`63aeeb3de`)
- 09 · **Baru** — mode full-screen voice-to-voice default & naturalisasi percakapan suara Jarvis (`5001e694f`)
- 07 · **Baru** — optimasi latensi jarvis, integrasi ceo_ss sonnet, stale-while-revalidate telemetri & circuit breaker hermes (`7fa2af3b4`)

### manager

- 25 · **Baru** — petty cash tanpa tahap AM (`df10d7168`)
- 23 · **Baru** — duplikasi tab Laba Rugi untuk Indra Adam Sami & Melani (`a6b4f5f7c`)
- 23 · **Perbaikan** — selaraskan versi @types/react & @types/react-dom agar build Docker lulus type-check (`4db47c808`)
- 13 · **Baru** — tab Pengeluaran Kasir di halaman Petty Cash (`66e039b52`)
- 13 · **Baru** — panel Pengeluaran Kasir untuk ACC AM (`d74953e7a`)
- 13 · **Perbaikan** — peta AM dari am_outlet_assignments, buang hardcode nama outlet (`e5610b316`)
- 04 · **Perbaikan** — update fallback AM outlet mapping in getAMName to match November 2026 rotation (`5a34837bd`)

### marcom

- 30 · **Perbaikan** — pindahkan input OPEX ke REST API stabil agar kebal redeploy & upgrade UI kontrol custom (`502e75f20`)
- 23 · **Baru** — duplikasi Rangkuman Penjualan khusus akun Melani (`0b0ecbb0a`)
- 20 · **Perbaikan** — unggah nota OPEX/bukti langsung ke Storage via signed URL dan perbaiki hydration #418 (`f79de440d`)
- 17 · **Baru** — support up to 4 payment proof images and tidy endorsement modal UI (`83a237a97`)
- 11 · **Perbaikan** — sinkron Dana RAB jangan mengosongkan rekening pembayar (`10bb69b31`)
- 03 · **Baru** — ganti catatan pembayaran dengan upload bukti transfer terkompresi (`38611ac4e`)

### pos-kasir

- 13 · **Perbaikan** — teks pengeluaran menunggu approval AM (`002854664`)
- 13 · **Perbaikan** — teks tutup shift menyebut approval AM (`2e7a65b84`)
- 13 · **Perbaikan** — pesan tutup shift menyebut approval AM (`4c82759b1`)
- 06 · **Baru** — Pre-Order WA bayar QRIS/Debit/Tunai, bukan VA (`791364957`)
- 06 · **Perbaikan** — kunci endpoint sinkron pesanan website (`e17e65d6e`)
- 02 · **Baru** — hide soft-deleted menus from POS via is_hidden_pos (`314bfdc43`)

### absensi

- 27 · **Baru** — tambah fitur hilangkan label telat dengan catatan izin wajib & sinkron HR (`5409c5d2e`)
- 13 · **Baru** — karyawan bisa ganti shift setelah absen masuk (`0d5dbc250`)
- 13 · **Baru** — tampilkan tahap pencairan kasbon (`fa435dfe1`)
- 11 · **Perbaikan** — ganti picker tanggal & jam native ke komponen custom kompatibel iOS (`6783906ca`)

### kasbon

- 13 · **Perbaikan** — tutup celah penjaga & payroll hasil review akhir (`4afc2c1f5`)
- 13 · **Baru** — ringkasan HR hitung menunggu pencairan (`90bb3149e`)
- 13 · **Baru** — RPC pencairan finance + riwayat + push crew (`9489e76ac`)
- 13 · **Baru** — status menunggu_cair + trigger penjaga (`8177a74cd`)

### petty-cash

- 28 · **Baru** — grace period top-up 17:00 WIB dan jalur Proses Darurat Finance (`cb41202d9`)
- 26 · **Perbaikan** — kunci konkurensi & batas jam Finance + UI custom tanpa kontrol native (`7864aa038`)
- 26 · **Baru** — pengeluaran outlet & top-up langsung ke Finance dengan batas jam WIB (`46d23b132`)
- 25 · **Perbaikan** — saldo POS baru naik setelah leader konfirmasi + perbaikan review (`5d4eb7d08`)

### resep

- 18 · **Perbaikan** — ganti Plastik Merah ke Plastik 24 di 37 resep menu (`23ea098b3`)
- 13 · **Perbaikan** — menu baru (saus ADD-ON, Chick n Chips) punya chip kategori + arsip skrip HPP 13 Nov (`ae56d0371`)
- 13 · **Perbaikan** — kolom HPP Mitra & Profit Mitra pakai markup x1,15 (`5b31eb291`)
- 11 · **Baru** — gramasi MINYAK & FOIL 5M disesuaikan (keputusan owner 11 Nov 2026) (`f4edae453`)

### xendit

- 18 · **Baru** — simpan biaya per pembayaran saat unggah Balance History (`42b15eb13`)
- 18 · **Baru** — kolom biaya per pembayaran + aturan tarif (`6ccb49802`)
- 18 · **Baru** — pencocokan pembayaran ke pesanan lewat nominal + jam (`928402ad4`)
- 18 · **Baru** — parser file Balance History (`ccf133178`)

### ai

- 09 · **Perbaikan** — batalkan timeout koneksi saat stream mulai & optimasi greeting cepat (`348ef5fac`)
- 09 · **Baru** — smart dual-engine routing haiku fast lane & sonnet deep lane (`a28924f2c`)
- 09 · **Performa** — prioritaskan model direct sonnet cc/claude-sonnet-5-5 & optimasi timeout 3.5s zero-fluff (`1f4a0cf32`)

### auth

- 26 · **Perbaikan** — bersihkan chunk cookie basi & sinkronkan sesi browser agar Hub Approval tidak gagal muat (`7d9bdda29`)
- 26 · **Perbaikan** — cegah sesi terpental ke login akibat race refresh token + tambah SSO handoff Finance (`e6b485669`)
- 07 · **Baru** — berikan akses modul absensi untuk role kitchen dan akun ading (`cd0b3f710`)

### hpp

- 25 · **Baru** — markup HPP mitra 15% -> 12% berlaku 1 Nov 2026, semua mitra (`e5b0cd64c`)
- 11 · **Baru** — markup HPP mitra 10% -> 15% berlaku 1 Nov 2026, semua mitra (`fddb171c1`)
- 02 · **Baru** — takeout OPEX 10% dari HPP Mitra mulai Okt 2026 & sinkronisasi 18 menu offline (`cf27ca330`)

### pembukaan-outlet

- 25 · **Baru** — AM boleh dipilih nanti saat membuat outlet (`5b776ad36`)
- 13 · **Baru** — stok awal & opname pertama jadi peringatan (`1b395013a`)
- 13 · **Baru** — Go-Live paksa dengan alasan wajib (`abd3d117d`)

### profit

- 02 · **Baru** — terapkan bagi hasil 50:50 pada laba bersih outlet mitra BEP (`92e47eb4d`)
- 02 · **Baru** — tambahkan rekonsiliasi kantor pusat di footer tabel laba rugi (`11f1ce0d1`)
- 02 · **Baru** — tampilkan distribusi bagi hasil 50:50 saat filter outlet mitra BEP (`cb1c38eef`)

### voice

- 09 · **Baru** — set default voice ke alif hd elevenlabs (`3036ae526`)
- 09 · **Baru** — integrasi elevenlabs flash v2.5 ultra-low latency & custom voice roster (`07845a6d5`)
- 09 · **Performa** — streaming sentence tts & pangkas jeda hening vad mic jarvis (`a28f1f0fc`)

### ci

- 25 · **Perbaikan** — samakan outletFilters finance & HR dengan admin-dashboard (`3b800750d`)
- 09 · **Perbaikan** — penanda pengecualian paritas wajib di awal baris + alasan (`e23833c6c`)

### customer-ios-app

- 09 · **Baru** — port Android 15 & 19 Okt (hapus akun, privasi/syarat, batalkan pembayaran QRIS) (`725a3bb27`)
- 09 · **Baru** — kejar paritas Android s/d 26 Sep (voucher, status outlet, config, jarak outlet) (`0f3904cf6`)

### etoll

- 25 · **Baru** — pending NFC tap auto-fill & batasi registrasi kartu (`cb625d6ca`)
- 23 · **Baru** — add NFC e-Toll tracking & audit module across finance and Android SuperApp (`7d2575475`)

### kas

- 05 · **Baru** — tiga rekening Utama, Bahan Baku (0955353124), Petty Cash — migration belum di-apply (`d8ff41a7e`)
- 05 · **Perbaikan** — tolak transaksi baru ke rekening nonaktif di DB; sembunyikan rekening nonaktif dari pilihan finance (`bb3b1d90e`)

### kemitraan

- 04 · **Baru** — rapikan layout paket jadi dua kolom (`d0b9d1f58`)
- 04 · **Baru** — jadikan satu paket Rp 150 Jt dengan catatan sewa lokasi (`c9ef1bace`)

### onboarding

- 25 · **Perbaikan** — tutup celah 5-10 hasil bug hunt pembukaan outlet (`b0a7df5f4`)
- 25 · **Perbaikan** — tutup 4 celah hasil bug hunt pembukaan outlet (`ec45deefe`)

### outlet

- 17 · **Baru** — keterangan "Tutup <tgl>" untuk outlet tutup di pemilih (`6daf8805f`)
- 17 · **Baru** — sembunyikan outlet tutup dari pemilih sesuai periode (`fc6f9e8cf`)

### penutupan-outlet

- 19 · **Perbaikan** — tampilkan nama staf aktif & kecualikan akun tester/devai (`b05b48e16`)
- 19 · **Baru** — Tandai selesai paksa dengan alasan wajib (`f2c177363`)

### pos-report

- 30 · **Baru** — buat kartu Item Yang Terjual collapsible dengan preview Top 20 (`78d942089`)
- 30 · **Baru** — tambah flag [BOGO] di item terjual & rekap BOGO di ekspor PDF/Excel (`86546b863`)

### waste

- 11 · **Baru** — lengkapi 8 kategori alasan SOP & smart grouping breakdown (`2deaa5139`)
- 06 · **Perbaikan** — hapus opsi Lainnya dari breakdown & dropdown (`d5b580ef9`)

### brand

- 25 · **Baru** — pisahkan pengaturan logo aplikasi internal dan aplikasi user (`55bf4c306`)

### customer-app

- 25 · **Perbaikan** — onboarding tanpa paksa login/outlet & perbaikan bug audit (`3623d18af`)

### deploy

- 23 · **Perbaikan** — perbaiki build Docker manager & auto-detect UUID + force pull di Coolify (`b8b5846df`)

### design-system

- 12 · **Baru** — ganti seluruh native select ke custom Select dengan aturan >5 opsi otomatis search bar (`36576ba76`)

### laba-rugi

- 21 · **Perbaikan** — atasi statement_timeout pada RLS order_items, sales_daily_scoped & fetchHpp (`a01748735`)

### master-bahan

- 06 · **Baru** — purchasing boleh menambah bahan baku baru (`812afd5a0`)

### master-data

- 12 · **Perbaikan** — perbaiki satuan FOIL 7,6M/SAUS/PAPER BOWL & tambah input satuan PO/distribusi di form bahan baru (`e9f6e9178`)

### menu

- 16 · **Baru** — add Chick and Chips category and Chick n' Chips item (`8e7cc0673`)

### mitra

- 07 · **Performa** — dashboard mitra lebih cepat — ROI bulan lewat di-cache, HPP sekali ambil (`38d095806`)

### opex-pdf

- 17 · **Baru** — tambahkan lampiran gambar nota pada export PDF Buku Kas (`086c8a6c8`)

### order-system

- 06 · **Perbaikan** — tutup celah edge function pesanan website (`16cb94570`)

### promo

- 30 · **Perbaikan** — batasi B1G1 kelipatan hanya untuk menu utama Shawarma (`ca477d756`)

### rab

- 11 · **Perbaikan** — endorsement Mitra Karawaci ikut RAB; catat insiden rekening Marcom (`f5693d47a`)

### reports

- 17 · **Baru** — tambah export PDF histori transaksi detail di rangkuman penjualan (`86d5eafcc`)

### security

- 20 · **Perbaikan** — perketat gerbang login anti-brute-force, endpoint API, dan RBAC Supabase (`667a1edbd`)

### sukashawarma

- 25 · **Baru** — add public Suka Admin privacy and support pages (`38ee602f7`)

### target-harian

- 18 · **Perbaikan** — sembunyikan Gudang SS Online dan Sawangan Internal (`c7ba29240`)

### telemetri

- 09 · **Performa** — optimasi query order_items tanpa inner join cegah statement timeout (`4a60022b3`)

### upload

- 12 · **Perbaikan** — foto nota diunggah langsung ke Storage, tidak lewat server aplikasi (`e1c0f54e3`)

### Umum

- 18 · **Perbaikan** — perbaikan review retur vendor (ganti satuan, kredit saat PO unpaid, sisa terima) (`dbb51e24f`)
- 18 · **Baru** — ringkasan kualitas vendor & pemantau retur (`70d1c5f99`)
- 13 · **Perbaikan** — papan pembukaan outlet tanpa langkah jadwal absensi & target harian (`cefc542cc`)
- 13 · **Perbaikan** — HR & Marcom tidak lagi menyembunyikan outlet berstatus Persiapan (`a4b060ccb`)
- 13 · **Perbaikan** — outlet Persiapan muncul di form SJ dan opname; POS menyebutnya belum dibuka (`7cd41f79c`)
- 13 · **Perbaikan** — laporan & papan menyembunyikan outlet berstatus Persiapan (`cefac93e1`)
- 13 · **Perbaikan** — status mitra dari type, bukan nama outlet (TS + owner summary + penjaga investasi) (`5caf7326d`)
- 09 · **Baru** — paket bersama @suka/master-data — Master Bahan Baku & Supplier kini juga di Finance (`cc108dc0d`)
- 09 · **Baru** — purchasing boleh Ganti Satuan + kolom Diubah oleh di Master Bahan (`4203aeaca`)
- 09 · **Baru** — versi minimum iOS + aturan & CI paritas Android–iOS aplikasi pelanggan (`c708052a6`)
- 09 · **Perbaikan** — peringatan aktivitas stok saat ganti satuan (`38effdd73`)
- 06 · **Baru** — order [Jam Ambil] jadi Offline dengan penanda Pre-Order WA (`3e8643f58`)
- 05 · **Baru** — sumber dana "Dana RAB" untuk OPEX Marcom (informasi saja) (`c2afaee39`)

## Oktober 2026 (619)

### bot

- 28 · **Baru** — kunci integritas database dan tambah dukungan query dinamis presensi (`c4dd1e12c`)
- 26 · **Perbaikan** — resolve remaining AM/RM and shared trigger bugs from bug-hunt-swarm (`0e5fa5044`)
- 26 · **Perbaikan** — clarify AM rolling visit checklist and HR cash advance status wording to prevent ambiguity (`0881a2ac5`)
- 26 · **Perbaikan** — complete kitchen & purchasing triggers, PO due reminder, and deduplication (`70f07766b`)
- 26 · **Perbaikan** — sync AM & RM alert triggers, deduplicate waste push, and update bot_trigger_catalog (`934358f02`)
- 26 · **Perbaikan** — enable native push and in-app notifications for all kitchen and purchasing triggers (`4a55888e4`)
- 26 · **Baru** — lengkapi evaluasi multi-app dengan sidak AM, kasbon HR, tren DoD H-2, dispatch instruksi divisi, dan cetak PDF (`920cf5a5c`)
- 26 · **Baru** — jadikan ag/gemini-3.8-flash-high prioritas utama 9Router dan laporan evaluasi lintas modul (`d6094a34d`)
- 23 · **Perbaikan** — add manager and stokist token fallbacks for ceo and finance profiles (`0d9f349ba`)
- 22 · **Perbaikan** — validOutletIds bertipe Set<string> agar type-check CI lolos (`71a7fa764`)
- 21 · **Baru** — perbaiki akurasi void order pada telemetri bot dan migrasi data accuracy trigger (`241dab9ba`)
- 21 · **Baru** — add per-branch & network porsi, top/bottom menu, HPP, and gross profit telemetry (`9f2f61cbf`)
- 21 · **Baru** — tambahkan omzet bersih (net), potongan promo/diskon, & rincian per kanal per cabang (`607b9249a`)
- 21 · **Perbaikan** — ganti LLM utama CEO ke cx/gpt-6-luna & filter cabang spesifik di fallback (`7adc1418e`)
- 21 · **Perbaikan** — sinkronisasi penuh seluruh domain data telemetri (POS, Finance, Stok, HRD, SukaReview) (`cfe28f610`)
- 21 · **Perbaikan** — remove non-existent outlets.code column from Supabase select to restore per-branch sales & HRD breakdown (`0c2fa4070`)
- 21 · **Perbaikan** — pass direct spoken utterance to gemini-3.8-flash-tts without reading prompt prefix (`92b702d07`)
- 21 · **Baru** — perbaiki integrasi data telemetri lintas aplikasi untuk Bot CEO (`444c6ff25`)
- 21 · **Baru** — integrate latest Gemini 3.8/2.5 Native Audio TTS with automatic Cloud Neural HD fallback (`6319d7c08`)
- 21 · **Perbaikan** — fix cloud neural TTS SSML rejection and add 9 Multilingual Neural HD voices (`54a713f03`)
- 21 · **Baru** — anchor Daily Report & 4 division HUD cards on H-1 (Yesterday Full Closing) across all 5 pillars (`29d4f138f`)
- 21 · **Baru** — move command input bar and directive chips inside the left Hologram Chat Box (`251a83206`)
- 21 · **Baru** — make Jarvis HUD header, command bar, 3-column grid, and ticker 100% full width (`08537b684`)
- 21 · **Baru** — move Direct Hologram chat to left column, all divisions to right, keep ArcReactor full size (`0c2c90886`)
- 21 · **Baru** — add 5 selectable Neural Voice personas & natural conversational speech flow (`a3500053d`)
- 21 · **Baru** — make ArcReactor microphone sound graph & gain meter reactive in real-time (`33835f757`)
- 21 · **Baru** — add universal Web Audio + AI STT fallback & refine Jarvis HUD UI (`13613dbc1`)
- 21 · **Baru** — unified Jarvis AI HUD, hands-free voice-to-voice neural TTS, and 5-pillar executive daily briefing (`1cf1e6775`)
- 20 · **Baru** — tambah rekonsiliasi setoran input hari ini dan audit kas tutup shift kemarin (`91c0a4bd5`)
- 20 · **Perbaikan** — format pesan HTML telegram rapi tanpa simbol markdown mentah (`c283c274e`)
- 20 · **Baru** — tambah parser tools mcp finance dan perbaikan penanganan tanda kutip query (`aefbab9c2`)
- 20 · **Baru** — integrasi telemetri live finance, perbaikan AI router model, dan parser pertanyaan pengeluaran/opex (`cf0d1438e`)
- 20 · **Baru** — add dynamic trigger catalog reading to finance webhook and migration (`6da58b43b`)
- 20 · **Baru** — add Telegram CEO and Finance bot architecture, triggers, and outbox alerts (`5e95c81bb`)
- 19 · **Baru** — add operational slash commands, clean remaining dev persona leaks, and support korlap role (`915b80ef5`)
- 19 · **Perbaikan** — filter attendance to operational outlet crew only and exclude Kantor Pusat (`6fe209a24`)
- 19 · **Perbaikan** — separate manager persona from ceo in ai router and telemetry fallback (`0c2918a31`)
- 19 · **Baru** — update manager webhook role mapping & sync documentation (`9b341318f`)
- 19 · **Perbaikan** — add typing indicator heartbeat and fast telemetry fallback for manager webhook (`50ae184c9`)
- 19 · **Baru** — register manager bot profile in hermes_bot_registry (`b7642a27b`)
- 19 · **Baru** — add standalone telegram whitelist and one-click invite links (`ad986e4b6`)
- 19 · **Baru** — add real-time leave and cash advance alerts for HR bot (`33760978d`)
- 19 · **Baru** — add centralized bot trigger catalog sync and play store assets (`092c57bb3`)
- 19 · **Perbaikan** — sinkronisasi penuh logic 10 trigger RM/AM & URL outbox antara SuperApp dan Bot Telegram Manager (`60d770ee4`)
- 19 · **Baru** — tambah trigger otomatis RM/AM (opname finalized, void POS, drop stok, zero sales 17:00/19:30, SJ gantung) (`4eb00e7e5`)
- 19 · **Perbaikan** — set CEO_SS as primary candidate model for CEO profile (`a61580a4e`)
- 19 · **Perbaikan** — fix CEO bot error with multi-model fallback and resilient error handling (`75f15ae11`)
- 19 · **Baru** — add division-specific 9router model combos and refine telemetry filtering (`b38da11a2`)
- 19 · **Baru** — tambah komparasi penjualan kemarin vs hari ini dan paginasi telemetri (`5312f5380`)
- 19 · **Baru** — connect manager telegram questions to hermes ai 2-way assistant (`e2bf39c96`)
- 19 · **Baru** — exclude leader from telegram alerts and add kitchen material request alerts (`a1bde51fa`)
- 19 · **Baru** — add manager telegram webhook and auto-activation (`123072b3c`)
- 19 · **Baru** — add Telegram alerts for Kitchen and Area/Regional Managers (`24545cc03`)
- 19 · **Baru** — Add HRD Telegram alerts for HR admins and developers (`79c457b36`)
- 17 · **Perbaikan** — bound telegram alert handler timeouts (`9186995e0`)
- 17 · **Perbaikan** — extend telegram alert request timeout (`e986edf3d`)
- 17 · **Perbaikan** — set user agent for telegram alerts (`aebea8ba9`)
- 17 · **Baru** — add stokist operational alerts (`8d609aaed`)
- 17 · **Baru** — add admin-issued Telegram activation links (`5a2a79f6d`)
- 17 · **Baru** — restrict Stokist Telegram access and simplify linking (`80e44fa75`)
- 16 · **Baru** — use polling gateway for Stokist Telegram (`678238d7a`)
- 16 · **Baru** — answer scoped Stokist Telegram questions (`56dbd7989`)
- 13 · **Baru** — buat Bot Sentry watchdog untuk monitoring database Supabase dan VPS (`4f4f94796`)
- 13 · **Baru** — otomatisasi pembuatan bot dan dukungan profil dinamis (`54fafaa45`)
- 13 · **Baru** — render tabel markdown HUD, header bertingkat, list, dan inline code di obrolan (`dbf3f4f60`)
- 13 · **Perbaikan** — optimasi rentang waktu telemetri, urutan riwayat 10 pesan terbaru, dan unit test aiRouter (`bd15e3a40`)
- 13 · **Baru** — deteksi nama staf cuti/izin dan terlambat untuk pertanyaan presensi SDM (`ab76b1669`)
- 13 · **Perbaikan** — jadikan respon J.A.R.V.I.S. kontekstual proporsional dan aktifkan memori percakapan multi-turn (`ad2def598`)
- 13 · **Baru** — integrasikan AI Router dan direktori 28 outlet real-time untuk respon J.A.R.V.I.S. (`df40c07b5`)
- 13 · **Baru** — sambungkan J.A.R.V.I.S. langsung ke data telemetri real-time Supabase (`cb8cc4720`)
- 13 · **Perbaikan** — bersihkan gelembung kosong arsip dan perkaya telemetri simulasi J.A.R.V.I.S. di mode dev (`a5274efd8`)
- 13 · **Perbaikan** — buka akses bot gudang, pasang abort controller chat, perbaiki formatting quote HUD dan TTS error safety (`8242f20da`)
- 13 · **Perbaikan** — buka akses bot CEO/JARVIS untuk owner dan admin serta sediakan simulasi dev lokal (`ef18308ee`)
- 08 · **Baru** — transform dashboard into SukaShawarma Command Centre (J.A.R.V.I.S. HUD) (`2a6973090`)
- 07 · **Perbaikan** — kantor dipusatkan & diperbesar, alasan bot tak bisa diajak chat (`c6f4f1cdf`)
- 07 · **Baru** — kantor & chat satu layar — klik bot untuk mengobrol (`04abae86b`)
- 07 · **Baru** — porting engine Pixel Agents (MIT) + aset kantor (`9f601ca1e`)
- 07 · **Baru** — route /api/kantor/status (`3c8adbebb`)
- 07 · **Baru** — penempatan meja & rencana sinkron Kantor Bot (`2917bce53`)
- 07 · **Baru** — aturan keadaan meja Kantor Bot (`f5ceed749`)
- 07 · **Baru** — gerbang ambilSesiKantor untuk owner/admin tanpa syarat profil (`7286cc22f`)
- 07 · **Baru** — fungsi status_kantor_bot untuk papan Kantor Bot (`ff43336c5`)
- 07 · **Baru** — tombol kembali ke portal dan keluar di header Bot CEO (`33064b308`)
- 07 · **Baru** — Bot CEO sementara hanya untuk role developer (`665f98018`)
- 07 · **Baru** — satu env HERMES_KEYS (JSON) untuk kunci semua agen (`9b7589420`)
- 07 · **Baru** — antarmuka chat HP-first dengan streaming (`a0b2c062c`)
- 07 · **Baru** — route chat streaming & percakapan (`c550e2dda`)
- 07 · **Baru** — gerbang sesi & akses data percakapan (`5aaddef9f`)
- 07 · **Baru** — klien API server Hermes + parser SSE (`2bae199ef`)
- 07 · **Baru** — peta peran→profil & aturan batas (`3bb290b61`)
- 07 · **Baru** — tabel bot_percakapan & bot_pesan (RLS milik sendiri) (`7e3c8a55e`)
- 07 · **Baru** — kerangka app Next.js apps/bot (@suka/bot, port 3050) (`d453582df`)

### hermes

- 29 · **Perbaikan** — daftarkan modul review ke daftar modul_aktif pada sistem_status (`9b7596f11`)
- 27 · **Perbaikan** — ubah cutoff rekap harian ke 03:00 WIB dan targetkan H-1 pada sales-kemarin (`a9adefe63`)
- 20 · **Perbaikan** — hubungkan reviewSumber ke database live SukaReview https://suka.pantaureview.com (`5d47377d4`)
- 20 · **Baru** — tambahkan domain ulasan sukareview ke SOUL CEO (`b10ce5c4a`)
- 20 · **Perbaikan** — perbaiki timestamp migration lint, fallback provider auth, dan sinkron custom_providers (`359689788`)
- 20 · **Baru** — otomasi penuh alur pembuatan bot baru dan perbaikan eksekusi VPS (`90221a37c`)
- 20 · **Baru** — integrasi tools dan telemetri waste, void kasir, dan status buka cabang (`fc39c72bf`)
- 19 · **Perbaikan** — prevent bot token leakage from root and add clean-root to scheduler installer (`169bf86ef`)
- 17 · **Perbaikan** — pass Cloudflare browser check on sync (`23cce7099`)
- 13 · **Baru** — polish format laporan marcom ads dan kol di telegram (`b244dd6eb`)
- 13 · **Baru** — harmonize header date in stok report (`4027f05a0`)
- 13 · **Baru** — polish watchdog report & separate kantor pusat vs outlet absensi (`9b9585c25`)
- 13 · **Baru** — format general stok gudang pusat & peringatan outlet kritis (kategori 1 & 2) (`594d6a126`)
- 13 · **Perbaikan** — terjemahkan otomatis seluruh laporan penjualan dan teks MCP ke Bahasa Indonesia baku (`75124e01b`)
- 13 · **Perbaikan** — izinkan pilihan alert-demo pada argumen CLI (`2c5692c9b`)
- 13 · **Baru** — tambah opsi --hanya-dev dan dukung TELEGRAM_DEV_MODE untuk skip target owner saat testing (`5fb229903`)
- 13 · **Perbaikan** — terjemahkan istilah teknis & database ke Bahasa Indonesia baku (`3281b0895`)
- 13 · **Perbaikan** — prioritaskan /home/suka-hermes/.env di atas /root/.env (`e43e196a5`)
- 13 · **Perbaikan** — gunakan username bot dinamis pada pesan verifikasi getChat (`3f441a13c`)
- 13 · **Perbaikan** — rincikan status pengiriman per-target agar error /start pada target baru tidak membatalkan target aktif (`ab1cd31be`)
- 13 · **Perbaikan** — gabungkan OWNER_CHAT_ID dan CHAT_ID agar laporan terkirim ke Owner dan Developer bersamaan (`240675841`)
- 13 · **Perbaikan** — dukung multi-target chat_id (dipisah koma) dan perbaiki pemanggilan alert check (`df128cc65`)
- 13 · **Perbaikan** — tambah fitur --cek-chat dan prioritaskan TELEGRAM_OWNER_CHAT_ID serta tampilkan target chat di log (`ed6439a68`)
- 13 · **Perbaikan** — tambah fallback path /home/suka-hermes saat dijalankan via root (`48637f285`)
- 13 · **Baru** — tambahkan opsi --jenis semua untuk mengirim seluruh 9 laporan cron job sekaligus (`7a8d49a4e`)
- 13 · **Baru** — tambahkan sistem alert gangguan instan tiap 2 menit dan integrasi 9 scheduler timer (`f71bfe550`)
- 13 · **Baru** — tambahkan monitoring database real-time (latensi, status, health modul) pada laporan watchdog (`8440e0fa8`)
- 13 · **Baru** — selaraskan format sales sore & closing, jadwalkan closing jam 22.00 WIB (`20a7092a4`)
- 13 · **Baru** — selaraskan format laporan penjualan dengan spesifikasi owner (ranking porsi, dynamic trend icon, ATV) (`ef21c3fe8`)
- 13 · **Perbaikan** — prioritaskan TELEGRAM_ALLOWED_USERS ke chat pribadi Boss (`1e15c61b9`)
- 13 · **Perbaikan** — prioritaskan pengiriman langsung ke DM pribadi user (TELEGRAM_ALLOWED_USERS) (`9f466fe16`)
- 13 · **Perbaikan** — tangani PermissionError saat mencari file .env jika cwd di folder terlarang (`02b710ab4`)
- 13 · **Perbaikan** — pastikan kirim-laporan-telegram.py selalu diperbarui saat pasang cron (`eeaefba54`)
- 13 · **Baru** — siapkan 8 jadwal cron job laporan otomatis Telegram seluruh divisi dan watchdog (`b1ef32c42`)
- 13 · **Baru** — add lightweight stdio MCP server for real-time VPS telemetry (`5a93509ac`)
- 13 · **Baru** — hubungkan seluruh app ke bot ceo (marcom, stok, sistem) (`2e02fe2c8`)
- 13 · **Perbaikan** — fallback chat_id otomatis ke TELEGRAM_ALLOWED_USERS (`4f173bf1c`)
- 13 · **Baru** — siapkan skrip dan cron job systemd laporan telegram otomatis (`14a65f7f1`)
- 08 · **Baru** — sinkron SOUL otomatis dari repo ke VPS (systemd timer) (`c405fdf70`)
- 08 · **Baru** — pagar data app finance (keterangan & nota/bukti) (`46cbebdc0`)
- 08 · **Baru** — domain finance — utang_po, pengeluaran_ringkasan, setoran_ringkasan, selisih_kasir (`0d86f0f84`)
- 08 · **Baru** — fungsi murni finance (utang, pengeluaran, setoran, selisih kasir) (`f56542783`)
- 08 · **Baru** — ubah app (scope) kunci yang sudah ada dari halaman Kunci Hermes (`230d4b599`)
- 08 · **Baru** — pengecualian data per app sebagai modul yang diuji gerbang (`2b51603d8`)
- 08 · **Baru** — kosakata scope per app + label (`90d85bf00`)
- 08 · **Baru** — scope kunci = daftar app (stok, mitra, app_retail, sistem) (`ac337d7d9`)
- 07 · **Baru** — scope hr_rinci — kasbon_daftar & gaji_daftar per orang (khusus Bot HRD); id di cuti & ceklist untuk aksi (`07d795664`)
- 07 · **Baru** — absensi_hari_ini pisahkan telat vs toleransi, jam data WIB di semua alat absensi (`9f72e3e4a`)
- 07 · **Baru** — domain absensi — 6 alat MCP + loader data (service role) (`db9d63ce3`)
- 07 · **Perbaikan** — IP klien asli di belakang Cloudflare (cf-connecting-ip) (`429618b84`)
- 07 · **Baru** — halaman admin Kunci Hermes (buat sekali tampil, IP, cabut, log) (`8f7722b00`)
- 07 · **Baru** — endpoint /api/hermes/mcp dengan kunci, scope, allowlist IP & log (`db55a6556`)
- 07 · **Baru** — alat domain penjualan + laporan pagi CEO + gerbang larangan data (`cdd42993c`)
- 07 · **Baru** — handler JSON-RPC MCP (scope, galat eksplisit) (`0faec2656`)
- 07 · **Baru** — kunci, IP klien & validasi (fungsi murni ber-test) (`b5a93cb4e`)
- 07 · **Baru** — tabel kunci API & log (service role saja) (`8e0e1e05a`)

### suka-bot

- 05 · **Baru** — tinggi bawaan chef di desktop 385 px (HP tetap 110) (`32e47033a`)
- 05 · **Baru** — slider chef sampai 400 px + slider lebar & tinggi kotak chat (`eb7506635`)
- 05 · **Perbaikan** — tepi chef halus (anti-aliasing) + resolusi untuk layar retina (`2a664508e`)
- 05 · **Baru** — pergantian kalimat gelembung mikir memantul ke atas (`7d447a374`)
- 05 · **Baru** — kalimat gelembung mikir bervariasi & berganti tiap 3 detik (`6e29be7f5`)
- 05 · **Baru** — gelembung 'Lagi cek datanya, Bos' saat menunggu jawaban (`856f99266`)
- 05 · **Baru** — ukuran chef pakai slider, tombol tutup panel (+Esc), tombol Simpan & kembali (`15a5acd8d`)
- 05 · **Baru** — setelan avatar per perangkat (ukuran chef & chat, animasi, kembalikan posisi, sembunyikan) (`7e773c079`)
- 05 · **Perbaikan** — geseran cepat chef hilang - tangkap pointer sejak ditekan (`9a48de6c4`)
- 05 · **Baru** — chef bisa digeser, panel ikut chef, chef di halaman asisten (`478f6270e`)
- 05 · **Baru** — pemutar chef transparan (WebM/WebP), panel tanpa avatar lingkaran (`024d1e827`)
- 05 · **Baru** — pemilih format animasi per perangkat + rumus posisi chef & panel (`b47993965`)
- 05 · **Baru** — aset chef seluruh badan transparan (WebM alfa + WebP beranimasi) (`b445cec54`)
- 05 · **Baru** — avatar chef beranimasi (klip per pose, pelarutan, condong kursor) (`bcb901071`)
- 05 · **Baru** — CLI olah/periksa klip + aset avatar hasil olahan (`9bf544b8f`)
- 05 · **Baru** — aturan pemutaran avatar, mode tampil, rumus condong + vitest portal (`282d03e80`)
- 05 · **Baru** — fungsi murni pengolah klip avatar (kunci hijau, ukur gerak, klip.gen) (`b06523881`)
- 05 · **Baru** — omzet tanpa persentase + jawaban teks polos (`73b2f4666`)
- 05 · **Perbaikan** — konteks & ingatan percakapan (`b6734debb`)
- 05 · **Perbaikan** — outlet milik hilang dari ranking setelah tipe outlet -> internal (`66a9bccf2`)
- 05 · **Perbaikan** — minta stream:false eksplisit ke 9Router (`1ed4849f4`)
- 05 · **Perbaikan** — tipe error boundary widget portal (TS2786) (`3c473847a`)
- 05 · **Baru** — avatar & panel chat di portal untuk admin/owner/developer (`c40587b9a`)
- 05 · **Baru** — API chat, rekap, riwayat + gerbang sesi & CORS (`b3b1c167a`)
- 05 · **Baru** — rekap harian kemarin dengan teks template (`af5d0af32`)
- 05 · **Baru** — klien LLM OpenAI-compatible, prompt sistem, putaran agen (`0db6a3e73`)
- 05 · **Baru** — registry alat dengan validasi zod (`b463adb53`)
- 05 · **Baru** — alat stok bahan per lokasi dengan format app Stok (`7d5ebe897`)
- 05 · **Baru** — alat omzet, bandingkan, menu terlaris, ranking outlet (`7e2ca6909`)
- 05 · **Baru** — pencocokan nama outlet/bahan & format angka (`b2fcc8b91`)
- 05 · **Baru** — resolusi kata waktu ke rentang tanggal WIB (`97d2b1a2a`)
- 05 · **Baru** — tabel rekap, percakapan, log gagal & pemakaian + RLS (`ae312e251`)

### admin-dashboard

- 30 · **Baru** — riwayat promo POS (aktif & tidak aktif, dengan jam) (`73a632aa1`)
- 30 · **Baru** — promo POS bisa berbeda tiap outlet (`4d1945c7f`)
- 27 · **Perbaikan** — selaraskan logika Ringkasan Bisnis 1:1 dengan Tab Laba Rugi (`70d0411c4`)
- 24 · **Baru** — all-in-one menu and recipe creation with duplicate support (`be816e810`)
- 22 · **Baru** — halaman Rekap Cetak Struk khusus order offline & website + export PDF (`7bb92e1b1`)
- 19 · **Baru** — add slash commands sync tool and botfather helper (`e94d3fd04`)
- 17 · **Baru** — configure Telegram IDs for bot access (`fa2c9c74f`)
- 14 · **Baru** — keterangan Laba Rugi Global September memakai data aktual (`472dba43c`)
- 14 · **Baru** — laba kotor Laba Rugi Internal September 2026 mengikuti closing (`dd154e399`)
- 14 · **Baru** — Laba Rugi Internal September 2026 memakai pendapatan mitra versi closing (`9927096ee`)
- 14 · **Baru** — kartu Buku Kas memakai closing OPEX September 2026 (`e04eecd6b`)
- 14 · **Baru** — Ringkasan Bisnis memakai closing OPEX September 2026 (`bd0f78287`)
- 14 · **Baru** — ekspor Laba Rugi memakai closing OPEX September 2026 (`f5bfcfbc4`)
- 14 · **Baru** — Laba Rugi memakai closing OPEX September 2026 (`f79a541ca`)
- 14 · **Baru** — penerap penyesuaian closing OPEX September 2026 (`d11025d04`)
- 14 · **Baru** — data closing OPEX internal September 2026 dari sheet FIXED (`041812388`)
- 14 · **Performa** — optimize owner dashboard with multi-tier in-memory caching and parallel SSR setup (`9ae7d6258`)
- 14 · **Baru** — support full multi-choice outlet combinations including SS Online + physical outlets (`7061980de`)
- 14 · **Perbaikan** — select valid outlets columns in POS report page so branch and export filters render (`bbb689e8b`)
- 14 · **Performa** — optimize POS sales report pipeline and add high-scale data docs (`3e8bd09a4`)
- 10 · **Baru** — tambah kontrol halaman maintenance mitra dan preview kustom (`6a81e69dd`)
- 09 · **Baru** — hapus sheet "Harian per Outlet" dari ekspor Excel (`dbc04a8de`)
- 09 · **Perbaikan** — pulihkan halaman Profit & laba rugi mitra yang crash (`3198c3675`)
- 09 · **Baru** — ekspor PDF & Excel Rangkuman Penjualan lengkap per outlet (`7e3de48c7`)
- 05 · **Baru** — outlet yang dihapus disembunyikan, nonaktif tetap tampil (`69238deba`)
- 05 · **Baru** — status outlet pending/aktif/nonaktif + fix outlet hilang setelah simpan (`7ea8386fd`)
- 03 · **Baru** — redesign Kategori Menu POS (`3b1c9dbc2`)
- 03 · **Baru** — redesign Pengguna POS + filter outlet/peran, search dioptimasi (`30cd5898e`)
- 03 · **Perbaikan** — rapikan baris jadwal per tanggal di editor promo (`fe9205304`)
- 01 · **Baru** — allow developer and marcom to edit menu prices with strict reports route guards (`37179b502`)

### db

- 27 · **Perbaikan** — galat pelacakan tidak pernah menggagalkan perubahan status SJ (`9fbb262d2`)
- 27 · **Perbaikan** — tiba bersamaan, urutan kunci trigger SJ, km setelah titik telat (`e7a1c3158`)
- 27 · **Perbaikan** — keluarkan driver dari accessible_outlet_ids, beri baca SJ saja (`e4fb6d088`)
- 27 · **Baru** — sinkron SJ, status antar outlet, tutup & retensi pelacakan (`58601fe26`)
- 27 · **Baru** — RPC pelacakan driver (`ec2e297c1`)
- 27 · **Baru** — skema pelacakan driver + tutup update SJ oleh driver (`3e2facc70`)
- 26 · **Perbaikan** — reminder setor WA AM hanya memuat uang tunai (`b52b9345b`)
- 26 · **Baru** — laporan WhatsApp status opname & reminder setor tunai untuk AM (`861030291`)
- 24 · **Perbaikan** — beri akses RLS tabel outlets dan admin untuk role developer dan owner (`8b595f77d`)
- 23 · **Baru** — track 20300254010000_surat_jalan_verification_alerts (`a8966398e`)
- 17 · **Baru** — policy RLS outlet_reorder_point untuk admin dan kitchen (`87c82f91f`)
- 16 · **Baru** — kurir dan ongkir wajib saat pengajuan mutasi (`2d0b7fc74`)
- 14 · **Baru** — RPC nama crew backup untuk papan dan rekap kehadiran (`72f57823a`)
- 14 · **Baru** — absen Kantor Pusat hanya terbaca HR, admin, dan developer (`482d997d5`)
- 09 · **Perbaikan** — enhance can_approve_mutasi with service_role and is_active check (`6d45e2d40`)
- 07 · **Baru** — RPC agregasi absensi & kasbon untuk Hermes domain absensi (`e23465bb0`)
- 06 · **Perbaikan** — pindahkan migrasi ganti vendor ke versi 20300254000050 (`2ac9e55a8`)
- 06 · **Perbaikan** — finalisasi SJ mengunci header agar saldo tidak naik dua kali (`a5e055f08`)
- 06 · **Perbaikan** — SJ pengganti retur idempoten, terkunci, dan diagregasi per bahan (`48a288e8c`)
- 06 · **Perbaikan** — penomoran SJ dan retur lewat penghitung atomik per hari WIB (`93fecb625`)
- 06 · **Perbaikan** — opname harian yang ditolak tidak lagi mengunci slot hari itu (`0d11b7847`)
- 06 · **Perbaikan** — ganti vendor item SJ menggabung baris bahan+vendor yang sama, tidak lagi 23505 (`b570bfa0e`)
- 05 · **Performa** — optimize postgresql queries & sync mitra dashboard with laba rugi (`e62bc9300`)
- 03 · **Perbaikan** — samakan nama berkas developer_setara_rm_modul_manager dengan riwayat DB (`118427b71`)
- 03 · **Baru** — developer setara regional manager di gerbang modul Manager (`5dab86dc7`)
- 03 · **Baru** — historical september AM bonus mapping for outlet handover (`da3b85048`)
- 03 · **Perbaikan** — ganti timestamp migrasi batalkan cuti/kasbon ke tanggal valid (`2879f4654`)
- 03 · **Baru** — RPC batalkan_cuti & batalkan_kasbon untuk staf membatalkan pengajuan pending (`878a9d8dd`)

### stok

- 29 · **Perbaikan** — cegah error server components dan izinkan penyesuaian kuantitas kirim mutasi (`7dee2860a`)
- 26 · **Perbaikan** — tambahkan import isSelisihFlagged di OpnameDetail (`4da95c853`)
- 26 · **Perbaikan** — sinkronkan status toleransi detail opname dengan aturan threshold dinamis (`821c3e682`)
- 26 · **Perbaikan** — status monitoring sadar skala satuan (`950da7404`)
- 24 · **Perbaikan** — kirim filter tipe ke server dan hitung summary akurat satu periode (`b426adf85`)
- 24 · **Baru** — tambah filter semua outlet, pilih bahan, dan card ringkasan inbound/outbound/selisih (`97daf4b0a`)
- 22 · **Perbaikan** — Pemakaian POS jurnal rekonsiliasi per order & batas finalisasi opname (`cb18c8935`)
- 22 · **Perbaikan** — Pemakaian POS jurnal rekonsiliasi per order & batas finalisasi opname (`676b3c6a1`)
- 21 · **Baru** — tampilkan waktu finalisasi di Detail Opname (`b3680478c`)
- 21 · **Baru** — terapkan gramasi crew HPP GRAND NEW ke resep, keluarkan gas dari BOM (`3485fd309`)
- 20 · **Perbaikan** — pemakaian BOM di modal monitoring sama dengan Jurnal Rekonsiliasi (`3e4caa447`)
- 20 · **Baru** — keterangan threshold aman pada selisih Jurnal Rekonsiliasi (`2235d6ce5`)
- 20 · **Perbaikan** — order batal tak lagi menggelembungkan Masuk & Pemakaian (`d7a41545d`)
- 20 · **Baru** — card Omzet Penjualan di Jurnal Rekonsiliasi (`9146e7998`)
- 20 · **Perbaikan** — hitung pemakaian resep Detail Opname di server (`8c56ac427`)
- 19 · **Baru** — add real-time warehouse stock deficit and morning purchase suggestion alerts (`9374d17b0`)
- 19 · **Perbaikan** — resep Extra Keju 1 -> 2 lembar (`cbf32aba3`)
- 19 · **Baru** — izinkan 2x opname (Minggu 18 Okt dan Senin 19 Okt) untuk outlet Pekayon (`ed1cfa4f3`)
- 16 · **Baru** — form kirim mutasi mengunci kurir dan ongkir yang disetujui (`2a1e1f8a6`)
- 16 · **Baru** — form pengajuan mutasi wajib isi kurir dan ongkir (`c8ee82138`)
- 16 · **Baru** — hook ajukan mutasi meneruskan kurir dan ongkir (`aabda49ef`)
- 16 · **Baru** — action ajukan mutasi mengirim nama kurir dan ongkir (`32bfa2314`)
- 16 · **Perbaikan** — pisahkan varian FOIL per spesifikasi, poles modal terima PO & rekonsiliasi PO Altindo (`14591fe4e`)
- 12 · **Baru** — pratinjau satuan item pada daftar mutasi dan pengamanan terima mutasi (`e323c6f97`)
- 12 · **Baru** — konversi satuan pesan distribusi pada mutasi antar-outlet (`b0ce68edd`)
- 09 · **Perbaikan** — batasi approval mutasi ke admin kitchen & pengisian pengiriman oleh kru outlet (`af85b6d1d`)
- 02 · **Baru** — izinkan outlet order item garam dan sasa di form permintaan (`a890d31f9`)

### opex

- 31 · **Perbaikan** — tuntaskan temuan bug-hunt-swarm lintas Buku Kas, Laba Rugi, Ringkasan Bisnis & Finance (`6fb3368ea`)
- 30 · **Perbaikan** — modal Gaji hanya rutin tanpa bonus, rincian per cabang akurat, dan sinkron ke finance (`22199bae1`)
- 30 · **Perbaikan** — rincian gaji manajer AM/RM di kartu Gaji semua unit dan kelompok outlet (`09da19de6`)
- 27 · **Baru** — support uploading and viewing multiple receipts for manual expenses (`685231fd3`)
- 27 · **Baru** — sinkronkan kategori gas lintas app, paritas Buku Kas finance, dan kunci CI (`3495aab2b`)
- 17 · **Perbaikan** — sertakan kategori gas dalam query petty cash expenses (`a4b5d833c`)
- 17 · **Baru** — tambah kategori Gas, rename Bahan Baku menjadi Bahan Baku Lainnya (`f34ed77a5`)
- 13 · **Baru** — tautan Lihat detail per kartu rincian OPEX, pilihan Internal + Kantor Pusat di Buku Kas (`ad3195414`)
- 13 · **Perbaikan** — pembagian gaji & bonus per outlet di Laba Rugi cocok dengan Buku Kas (`01c33c6f2`)
- 13 · **Perbaikan** — internet jadi semi-tetap — tanpa estimasi dan tanpa prorata (`6335fb678`)
- 13 · **Perbaikan** — Laba Rugi mengikuti Buku Kas untuk gaji & bonus, bonus AM/RM tak berlipat, denda telat kantor pusat dimatikan (`962ffb295`)
- 12 · **Perbaikan** — rapikan nama pemohon opex, alihkan superadmin 2 ke hesti, sambungkan pemohon marcom ke putri, dan sinkronkan gaji pusat (`6d170d965`)
- 12 · **Perbaikan** — hapus baris ringkasan komposisi beban agar tampilan modal gaji bersih (`b05251c6f`)
- 12 · **Perbaikan** — hapus teks bonus yang membingungkan pada baris gaji rutin di Card 2 (`3797aea56`)
- 12 · **Baru** — tambahkan kotak keterangan rumus dan logika prorata akrual harian di bawah Card 2 (`83bcdfc73`)
- 12 · **Perbaikan** — urutkan hierarki manajer supervisi RM -> AM -> SC pada kartu dan modal beban operasional (`dcec5e16c`)
- 12 · **Perbaikan** — perbaiki distribusi pcs bonus AM & RM pada filter semua dan rincian kartu OPEX (`6e0c8d23f`)
- 10 · **Perbaikan** — widen detail modal dialog and verify zero double counting in opex partitions (`cedf1630b`)
- 10 · **Baru** — separate petty cash overtime into dedicated card and detail modal (`c31133e54`)
- 10 · **Perbaikan** — fix last_month filter date calculation cutoff at day 29 due to UTC offset (`92e7ac5c8`)
- 10 · **Baru** — split sales bonus into dedicated cards for store crew and AM/RM managers (`7de54297b`)
- 10 · **Baru** — extract AM and RM bonus from routine THP into variable bonus card and modals (`5765371f0`)
- 10 · **Baru** — breakdown salary modal by crew, AM, RM, and SC personnel and remove data source comparison card (`1b9904f38`)
- 10 · **Baru** — split bonus from routine THP into dedicated card and detail modal (`c0d174d84`)
- 01 · **Baru** — integrate petty cash into consolidated OPEX and align GoFood settlement promos (`9cdd4383e`)

### marcom

- 31 · **Baru** — tambah kategori endorsement TiktokGO dan sinkronisasi POS (`73706577f`)
- 27 · **Perbaikan** — add SSSTik backup scraper and accurately detect unavailable TikTok videos (`f60204923`)
- 27 · **Baru** — bukti foto nota opex, hpp pos otomatis, dan perbaikan scraper ig reel (`8bc81e44d`)
- 20 · **Perbaikan** — simpan menu tidak lagi menimpa is_package & sort_order (`548585fd8`)
- 20 · **Perbaikan** — auto-sync new active POS outlets across dashboard (`c66c248c9`)
- 19 · **Baru** — rename bot from Nayra to Suka-Chan and update Hermes agent soul docs (`0be50b4e9`)
- 15 · **Perbaikan** — upload foto menu >1MB gagal "unexpected response" (`db2e801b6`)
- 15 · **Baru** — opsi harga campaign TikTok GO di form menu (`572710c54`)
- 14 · **Perbaikan** — resolve tiktok metric sync and waf blocking issues (`99e646422`)
- 12 · **Baru** — tambahkan opsi filter dan dukungan SS Online pada rencana konten dan kalender (`e59d6dc04`)
- 10 · **Perbaikan** — resolve silent mutation failures in promo, category, and opex sync (`12a3af4a2`)
- 10 · **Perbaikan** — fix edit harga menu tidak tersimpan setelah refresh dan amankan server actions (`909107f48`)
- 08 · **Baru** — add cron endpoint for OPEX sync and standardize expense categories (`479bef004`)
- 08 · **Baru** — perluas alat MCP Bot Marcom ke seluruh isi dashboard (`154c34e35`)
- 08 · **Perbaikan** — prevent recurring stale chat responses on avatar click and add reset button (`739404c0a`)
- 08 · **Baru** — add avatar size controls, presets, and settings panel for Nayra (`cf48a4dde`)
- 08 · **Baru** — integrate Google Flow video animation clips and transparent player for Nayra (`b8e17903c`)
- 08 · **Baru** — satukan Nayra dan Bot Marcom jadi satu bot (`788abe48e`)
- 08 · **Perbaikan** — tutup endpoint MCP Bot Marcom yang menerima kunci bawaan publik (`2d2a049de`)
- 08 · **Baru** — implement animated Nayra mascot with suka-bot physics and poses (`fa2ce1273`)
- 08 · **Baru** — add Nayra marketing & communication bot character floating widget (`e258aba46`)
- 03 · **Perbaikan** — tampilkan outlet non-aktif di filter dropdown dan sertakan di matriks budget bulanan (`44a7a13e0`)
- 03 · **Perbaikan** — nama outlet MARCOM persis nama outlet di admin (POS) (`69f8f0a16`)
- 03 · **Perbaikan** — direktori outlet otomatis ikut nama & tipe dari admin (POS) (`8d950a21d`)

### HR

- 30 · **Baru** — add PT filter, auto-include new active staff in sync, and clean up ghost drafts (`b5aff7336`)
- 30 · **Baru** — tambah modal deaktivasi & exit settlement karyawan dan tab approval kasbon HR (`5082155dd`)
- 26 · **Perbaikan** — tampilkan daftar outlet binaan aktif area manager tanpa badge All outlet (`0aae80823`)
- 26 · **Perbaikan** — PDF slip gaji — teks panjang tak menabrak garis, TTD elektronik (`93082a8d9`)
- 26 · **Perbaikan** — resolve ambiguous outlets relationship error in emergency BKO assignment (`a3ad70355`)
- 16 · **Baru** — add payroll allocation by company (`f543d2cf0`)
- 12 · **Baru** — implementasi aturan penggajian prorata dan hak bonus pool harian kru ojt (`6e9c48c87`)
- 12 · **Baru** — modal persetujuan kasbon dengan nominal yang disetujui dan alasan perubahan (`89427cc46`)
- 12 · **Baru** — implementasi penugasan darurat (bko sementara) kru reguler dan proteksi home outlet (`65d5bdfcb`)
- 07 · **Baru** — widget Bot HRD bisa di-minimize (bar kecil, bisa digeser, percakapan tetap berjalan) (`87409aa08`)
- 07 · **Baru** — Bot HRD agentik — blok aksi dieksekusi langsung (cuti, kasbon, ceklist, buka halaman, unduh rekap) + tawaran ya/tidak (`182881a51`)
- 07 · **Baru** — warna status di jawaban Bot HRD — alpa merah, telat amber, toleransi kuning, cuti/izin biru, hadir hijau (`1f5cc56b6`)
- 07 · **Perbaikan** — tabel Bot HRD responsif terhadap lebar panel (kartu di panel sempit, tabel di panel besar) (`daa4f00ac`)
- 07 · **Perbaikan** — tabel Bot HRD tak menyempit (scroll horizontal, kolom pertama sticky, chip daftar nama), panel bisa diperbesar; SOUL satu orang per baris (`9e26e1ca7`)
- 07 · **Baru** — Bot HRD — tabel, kartu & grafik (blok suka-ui + markdown), widget bisa digeser ke seluruh layar (`d7e673ab4`)
- 07 · **Baru** — widget Bot HRD via Hermes profil hrd (tabel bot_percakapan bersama) (`1cc64f47f`)
- 03 · **Baru** — upgrade bulk WAHA broadcast with progressive queue and anti-ban safeguards (`5b9637e79`)
- 03 · **Perbaikan** — prevent PayrollSlipForm from auto-overwriting validated late and bonus values on open (`74e6f525a`)
- 03 · **Baru** — add realtime name search and interactive column sorting to payroll table (`75bc61941`)
- 03 · **Perbaikan** — fix payroll table column widths, prevent text truncation, and parse notes cleanly (`e90cd8a2c`)
- 03 · **Baru** — redesign salary slip pdf with company logo and finalize security controls (`d2b4615a1`)
- 02 · **Baru** — implement daily pool bonus breakdown, date & crew filters, and personal drill-down (`8b8ce82df`)
- 01 · **Perbaikan** — sinkronisasi alur persetujuan kasbon staf (status_hr vs status) (`0cac5c3b1`)

### payroll

- 31 · **Perbaikan** — sinkronkan gaji outlet parsial & mutasi kru ke Laba Rugi dan Ringkasan Bisnis (`2c953affd`)
- 31 · **Baru** — rincian breakdown gaji kru per outlet dan sinkronisasi paritas finance (`fddd164fb`)
- 31 · **Perbaikan** — ReferenceError ringkasan payroll di outlet tanpa alokasi manajer (`a2a7fc67b`)
- 30 · **Perbaikan** — perbaiki false positive deteksi outlet parsial, double prorata, baseline Card 1, & distorsi Laba Rugi (`b4f045329`)
- 30 · **Baru** — kalkulasi gaji parsial outlet buka/tutup tengah bulan & fair split kru mutasi (`d7d6a1fc6`)
- 13 · **Perbaikan** — sinkron slip tidak membuang tunjangan; payroll admin-dashboard ikut aturan denda telat (`245623217`)
- 12 · **Perbaikan** — perbaiki deklarasi deductions pada draf baris staf dan isolasi riwayat backup outlet (`c916f0c97`)
- 12 · **Baru** — tambahkan label crew backup, rincian tanggal kehadiran di modal bonus opex, dan alokasi gaji backup multi-cabang (`5950e58a8`)
- 10 · **Baru** — snapshot outlet_id pada payroll_records dan perbaiki alokasi cabang historis (`1014420b3`)
- 03 · **Baru** — add visual flag and styling for injected vs system kasbon deductions (`41a79de5e`)
- 03 · **Baru** — add smart default period and actionable empty state (`e79ce2185`)
- 03 · **Perbaikan** — resolve query ambiguity for pending kasbon guard detection (`0ad038db6`)
- 03 · **Baru** — add multi-level finalization guard with FinalizeConfirmModal (`b0ea9781e`)
- 03 · **Baru** — update slip signature block to HRD Suka Profit Berkah (Indra Irawan) and remove recipient block (`57b8da0e0`)
- 03 · **Perbaikan** — ensure X icon is imported in PayrollSlipForm (`4700400cd`)
- 03 · **Perbaikan** — define inputClass and aliases in PayrollSlipForm (`2a00d36d6`)
- 03 · **Perbaikan** — import missing X icon in PayrollSlipForm (`70ca14f32`)
- 03 · **Perbaikan** — restore input classes and clean unused icons in PayrollSlipForm (`9ff00c65c`)
- 03 · **Baru** — send official salary slip PDF attachment via WAHA (`6238e5a64`)
- 03 · **Baru** — lock master salary and kasbon in slip modal with override toggle (`35fd4bf14`)
- 03 · **Baru** — add pre-finalization guard ensuring cash advance approval with direct link to Kasbon module (`3b9cfbe38`)
- 03 · **Perbaikan** — strictly require status_hr = approved before deducting kasbon in payroll (`bd11f3181`)
- 03 · **Baru** — integrate cash advances lifecycle with payroll finalization and edit forms (`b1a48f04e`)

### jarvis

- 28 · **Perbaikan** — hapus tombol pdf dari header chatbox dan floating chatbox (`270847bb5`)
- 28 · **Perbaikan** — hapus tombol dispatch dari header tactical deck (`222bae979`)
- 28 · **Baru** — perjelas instruksi chatbox interaktif dan tambahkan starter prompt chips di empty state (`367442151`)
- 28 · **Baru** — default floating chatbox tertutup pada mode full screen dan otomatis terbuka saat ada chat/command (`15b86105e`)
- 28 · **Performa** — optimasi dragging chatbox 120fps gpu hardware accelerated requestAnimationFrame (`65cbb2015`)
- 28 · **Baru** — floating draggable continuous chatbox pada mode full screen (`b79e54644`)
- 28 · **Perbaikan** — hapus tombol dispatch dari standby collapsed bar (`9a6372f94`)
- 28 · **Perbaikan** — dock standby bar ke bagian bawah dan perbesar 3d head saat minimized (`f55e9e9e5`)
- 28 · **Baru** — pindahkan chatbox conversation langsung ke dalam box tactical anomaly dengan sistem tab ganda (tanpa side drawer) (`cf8fc1190`)
- 28 · **Baru** — integrasikan chatbox khusus untuk conversation dan tindak lanjut anomali radar tanpa hilang saat ditutup (`6198800b2`)
- 28 · **Perbaikan** — hilangkan invert pergerakan vertikal 3D hologram agar seirama dengan kursor mouse (`dd91baf26`)
- 28 · **Baru** — perbesar ukuran 3D hero, aktifkan global parallax motion tracking lintas deadspace, dan ubah label menjadi FULL SCREEN (`fdd096349`)
- 28 · **Perbaikan** — hilangkan garis orbital, beam scan bar, dan tambahkan radial feathering agar hologram bebas dari frame kotak (`6ce6b7041`)
- 28 · **Perbaikan** — isi ruang tengah dengan expanded tactical anomaly radar dan terapkan standar wcag ui-a11y (`1126f195b`)
- 28 · **Baru** — sempurnakan flawless ux - sticky command dock, floating transcript, dan palet warna elegan (`7b64ba513`)
- 28 · **Perbaikan** — hilangkan frame reticle kotak dan teks overlay agar hologram tampil seamless dan flawless (`26d3ae153`)
- 28 · **Baru** — optimasi full-screen mode muka doang, hilangkan deadspace, tambah telemetri hud lateral (`b6e21029b`)
- 28 · **Perbaikan** — sertakan rincian nama cabang belum buka shift ke prompt AI dan webhook (`f757929b0`)
- 28 · **Baru** — tambah mode muka doang, anomali radar collapsable, dan minimize semua panel (`bf7a2434a`)
- 28 · **Baru** — tambah avatar robot hologram 3D dengan artikulasi mulut fluid dan sinkronisasi audio (`38f620f02`)
- 26 · **Perbaikan** — expand DailyBriefingModal to max-w-[1640px] and prevent Treasury KPI text overlap (`4562203a9`)
- 26 · **Baru** — expand DailyBriefingModal width to max-w-7xl for widescreen executive readability (`cca3a430b`)

### finance

- 30 · **Perbaikan** — sync Buku Kas filter label and targetKartuClosing with admin-dashboard parity (`ffccad14c`)
- 28 · **Perbaikan** — sinkronkan halaman Buku Kas dengan admin-dashboard untuk lulus uji paritas CI (`ebb20c6b0`)
- 20 · **Perbaikan** — ambil dan prioritaskan setoran yang diinput admin finance (`384d5855f`)
- 14 · **Baru** — Buku Kas memakai closing OPEX September 2026 + tes paritas (`7f4526834`)
- 14 · **Baru** — restructure finance & purchasing navigation and optimize laptop UI (`a6aabb31d`)
- 14 · **Baru** — add action modal to edit deposit method and delete cash deposit transactions (`08c109dc5`)
- 14 · **Perbaikan** — sync posReport/compute.ts with admin-dashboard for CI parity test (`d016eade6`)
- 13 · **Perbaikan** — sinkronisasi perhitungan prorata opex, joint expense, dan gaji kantor pusat (`f507bd1c4`)
- 12 · **Perbaikan** — samakan total pipeline data, logic kas kecil, dan halaman /pengeluaran dengan admin-dashboard (`f4b10dab8`)
- 12 · **Baru** — samakan modul Buku Kas (OPEX) 100% identik dengan admin-dashboard (`3b3284d22`)
- 12 · **Perbaikan** — samakan rumus Rangkuman Penjualan dengan admin-dashboard (`be765e054`)
- 09 · **Baru** — ekspor PDF & Excel Rangkuman Penjualan sama dengan admin-dashboard (`cb8dd82f2`)
- 09 · **Perbaikan** — Rangkuman Penjualan dihitung di server seperti admin-dashboard (`08e1680b1`)
- 09 · **Perbaikan** — implement Option A for Paledang operational bonus and manager clean salary split (`6a22b92ba`)
- 08 · **Perbaikan** — hilangkan double counting joint expense pada rekap buku kas semua unit (`e62de9c46`)
- 03 · **Perbaikan** — sinkronkan rumus Rangkuman Penjualan dengan admin-dashboard (CI hijau) (`f609d4170`)
- 02 · **Baru** — jadikan card setoran bank & cash dinamis sesuai filter, hapus card header, perbaiki settlement (`8ba552319`)
- 02 · **Perbaikan** — fix petty cash date filters, timezone offset, add Bulan Lalu preset, and add Total Topup card (`bcb08af32`)
- 01 · **Perbaikan** — sync posReport compute and posReportKpi to match admin-dashboard parity (`12d6e51a7`)

### absensi

- 23 · **Baru** — add missing attendance monitoring and fake GPS alerts for AM & RM (`2398be15a`)
- 07 · **Baru** — alpa mengecualikan cuti disetujui, libur role kantor & Off roster (`77a993e3e`)
- 07 · **Perbaikan** — staf multi-outlet tak lagi alpa di outlet binaan; bot hitung tiap orang sekali (`3ea995e10`)
- 03 · **Baru** — label pulang hanya "Pulang" atau "Pulang Cepat" (`aec9d6cc5`)
- 03 · **Perbaikan** — status koreksi absensi dihitung ulang dari jam (`c7dcf84fe`)
- 03 · **Baru** — riwayat kasbon jadi kartu terpisah dengan garis warna status (`5d57afb3e`)
- 03 · **Baru** — riwayat cuti jadi kartu terpisah dengan garis warna status (`22958cf84`)
- 03 · **Baru** — ringkasan kasbon di lembar konfirmasi batal, galat tampil di lembar (`d0ed5c235`)
- 03 · **Baru** — ringkasan cuti di lembar konfirmasi batal, galat tampil di lembar (`9a0d85c10`)
- 03 · **Baru** — tombol batalkan lebar + lembar konfirmasi berisi ringkasan pengajuan (`2fa74757e`)
- 03 · **Baru** — tombol batalkan pengajuan kasbon yang masih menunggu HR (`677b13ff4`)
- 03 · **Baru** — tombol batalkan pengajuan cuti yang masih menunggu HR (`3bba866ac`)
- 03 · **Baru** — komponen TombolBatalkan dengan konfirmasi dua langkah (`e97dc813d`)
- 03 · **Baru** — hook useBatalkanKasbon lewat RPC batalkan_kasbon (`7edc604f9`)
- 03 · **Baru** — hook useBatalkanCuti lewat RPC batalkan_cuti (`ddefd62e7`)
- 01 · **Baru** — telat dalam toleransi dihitung hadir + label biru (`36f0bbc35`)
- 01 · **Baru** — teks status di dalam kotak kamera + auto-center saat scan (`017afd879`)
- 01 · **Perbaikan** — alasan gagal absen terlihat di Safari iPhone (`2b4a5ad78`)

### profit

- 26 · **Perbaikan** — eliminate marcom kol double count, fix hpp fallback & align 3% fee mgmt (`206ddc425`)
- 10 · **Perbaikan** — remove admin fee sub-breakdown rows & align OPEX lembur classification in exports (`09c27f738`)
- 10 · **Baru** — isolate petty cash overtime into dedicated line item in profit loss view (`c0e9350f7`)
- 10 · **Perbaikan** — reconcile settlement promo merchant for GoFood and ShopeeFood in useSalesDaily and bump cache to v14 (`7cad80765`)
- 10 · **Perbaikan** — invalidate period cache to v13 and optimize outlet-specific settlement queries (`93e28072f`)
- 07 · **Perbaikan** — sync download modal filter with screen and unify dynamic BEP logic (`a8905d07f`)
- 07 · **Perbaikan** — kembalikan format penamaan dan struktur PDF outlet persis ke versi asli dengan tambahan joint expense (`8d141d5b3`)
- 07 · **Perbaikan** — sinkronisasi data modal download saat outlet pilihan berbeda dari filter layar (`642aa8c9b`)
- 07 · **Baru** — tampilkan joint expense dinamis di opex pnl dan waterfall (`7b4d96629`)
- 07 · **Baru** — satukan tombol ekspor jadi modal unduh data laba rugi (PDF/CSV/ZIP) (`8dcaec34e`)
- 03 · **Baru** — connect profit & loss view directly to HR payroll records for all periods (`13a6b1f32`)
- 03 · **Perbaikan** — audit and fix profit view calculations, channel groupings, and export consistency (`6e23c044e`)
- 01 · **Perbaikan** — pulihkan pipa kas kecil opex, perbaiki label BEP dan proteksi defisit mitra (`76e44bbd6`)

### marcom-bot

- 08 · **Baru** — integrasikan widget chat ke layout dashboard marcom (`0b41ae93e`)
- 08 · **Baru** — komponen UI widget chat melayang (`61bfa5619`)
- 08 · **Baru** — server action dan klien Hermes chat (`dd0cd07d7`)
- 08 · **Baru** — endpoint MCP Hermes di apps/marcom (`18cd8840d`)
- 08 · **Baru** — server data loader dari Prisma marcom_db (`68982f666`)
- 08 · **Baru** — logika murni analisis konten, pilar, dan ER + test (`6a88062bf`)
- 08 · **Baru** — logika murni promo aktif + test (`e310190f8`)
- 08 · **Baru** — logika murni ads dan budget marcom + test (`5369dae80`)
- 08 · **Baru** — logika murni jadwal konten dan unit test (`39340a4bd`)
- 08 · **Baru** — logika murni endorsement dan unit test (`196d19d76`)
- 08 · **Baru** — tipe kontrak dan fixture data hermes marcom (`5784e05a2`)

### portal

- 24 · **Baru** — hapus app owner-dashboard dari portal launcher (`edfd69853`)
- 20 · **Baru** — perbarui URL app Suka Review ke suka.pantaureview.com (`838327bf2`)
- 07 · **Baru** — tile Bot CEO untuk owner/admin/developer (`93e0e6280`)
- 05 · **Baru** — distinguish operational vs coming soon outlets in launcher status metric (`42dd52e2b`)
- 03 · **Baru** — replace user initials avatar with Suka Shawarma brand logo and clarify crew metrics copy (`d8426911d`)
- 03 · **Perbaikan** — optimize mobile responsive layout for launcher banner, greeting, and app tiles (`e0ac8a460`)
- 03 · **Perbaikan** — select inactive_reason in outlets query for accurate operational status (`a5ecbfdf1`)
- 03 · **Baru** — sort modules alphabetically and improve app tile UI/UX (`6eb4b8a28`)
- 03 · **Baru** — beri akses app marcom untuk role admin_hr (`f9b74fd0c`)
- 02 · **Baru** — add executive operational metrics & live clock on launcher, update settlement store mapping (`77728be51`)

### distribusi

- 27 · **Perbaikan** — supir internal tetap semua staf (crew sering mengantar), driver di atas (`40ca3b532`)
- 27 · **Baru** — status pelacakan di detail SJ, terima, dashboard (`8dcabf3e7`)
- 27 · **Baru** — halaman pelacakan driver (`c5b713379`)
- 27 · **Baru** — logika & hook pelacakan driver (`fb6f37386`)
- 27 · **Baru** — role driver tersendiri, tanda tangan supir dari akun driver (`1294fa822`)
- 23 · **Baru** — broadcast real-time notification saat surat jalan diverifikasi outlet (`5f7b281c7`)
- 23 · **Baru** — enhance verifikasi form safety and live monitoring status (`4f6030b37`)
- 23 · **Baru** — add real-time distribution alerts for AM and RM (`da910bced`)
- 05 · **Perbaikan** — idempotency & duplicate line item handling in finalize_surat_jalan_and_ledger (`77ebfa3af`)

### mitra

- 13 · **Perbaikan** — dashboard mitra memakai sumber gaji & bonus Buku Kas mulai Oktober 2026 (`0b6835050`)
- 12 · **Perbaikan** — mode pratinjau admin di dashboard mitra berfungsi di semua halaman (`7d25b2b81`)
- 12 · **Baru** — closing laba rugi mitra September 2026 dari laporan closing owner (`da440f476`)
- 10 · **Perbaikan** — sinkronkan perhitungan BEP kemitraan dengan Tab Laba Rugi (`da1bbc5d7`)
- 10 · **Baru** — add Total Profit Mitra Kumulatif card and verify ROI calculation (`e598325cd`)
- 10 · **Perbaikan** — sembunyikan akun devai di tab tim dan buat nama staff wrap ke bawah (`eb6a3ee38`)
- 10 · **Perbaikan** — sembunyikan dropdown outlet di filter laba rugi karena sudah ada di hero header (`9f2164db3`)
- 10 · **Perbaikan** — perketat validasi server-side outlet ownership untuk role mitra (`39ac18d7c`)
- 07 · **Perbaikan** — sinkronisasi rekap investasi, profit historis & status BEP pada ekspor laba rugi (`b0c15aff7`)

### posreport

- 10 · **Perbaikan** — remove confusing settlement percentage and simplify to Masuk Bank badge (`800b4838f`)
- 10 · **Perbaikan** — match relevant settlement records when filtered by food_apps channel (`41ac5d427`)
- 10 · **Baru** — update sales summary kpi to 6-card layout with promo and commission breakdown (`d7e4e46d0`)
- 07 · **Perbaikan** — sync website orders to online channel and include POS endorse in pos_kasir (`1861c8536`)
- 07 · **Perbaikan** — sync website orders to online channel and include POS endorse in pos_kasir (`9be3ffb7f`)
- 03 · **Baru** — add TikTok Go T+4 settlement schedule advisory note (`a8d8d5d58`)
- 02 · **Baru** — display settlement completion percentage in Total Settlement card (`a0f733d38`)
- 02 · **Perbaikan** — fetch all pages of platform_settlements to prevent 1000-row PostgREST truncation (`73fc01886`)

### ui

- 23 · **Perbaikan** — perbaiki popover filter rentang tanggal kustom yang terpotong akibat overflow container (`f68aee55e`)
- 10 · **Perbaikan** — kunci scroll background (body scroll lock) saat modal detail terbuka (`919ea4f6b`)
- 10 · **Perbaikan** — sembunyikan chevron dropdown jika outlet mitra hanya 1 (`e7606ef67`)
- 10 · **Perbaikan** — samakan ukuran dan styling box outlet dengan box rekening bagi hasil (`5ca767caf`)
- 10 · **Perbaikan** — rapikan hero card dashboard mitra untuk tampilan mobile dan desktop (`bc8ccaa3c`)
- 10 · **Perbaikan** — hapus preset 7 hari dan rapikan layout pill filter satu baris (`a6a8c6bd5`)
- 10 · **Baru** — tambahkan skeleton loading instan dan indikator filter pada dashboard mitra (`862d1a291`)

### waste

- 26 · **Perbaikan** — align waste, stock, and telemetry accuracy across bot, stok, admin-dashboard, and finance (`569451b1f`)
- 24 · **Baru** — ubah layout halaman waste menjadi full width (`e2bdc0a3d`)
- 24 · **Perbaikan** — kecualikan laporan berstatus Ditolak dari estimasi kerugian dan volume (`110134fe2`)
- 24 · **Baru** — tampilkan volume dan harga bahan baku pada summary card riwayat waste (`3c1bc0665`)
- 24 · **Baru** — tambah filter bahan baku dan kolom harga bahan baku pada riwayat waste (`47732bcae`)
- 24 · **Baru** — tambah fitur sorting multi-kriteria di tab riwayat waste (`b1562b936`)

### laporan

- 22 · **Perbaikan** — 'Subsidi Promo/App' kasir jadi 'Diskon Promo' (`a9cfe4814`)
- 22 · **Perbaikan** — label total subsidi platform menyebut GoFood & TikTok Go (`919e226b6`)
- 22 · **Perbaikan** — subsidi platform hanya untuk GoFood & TikTok Go (`b0aee7df0`)
- 13 · **Baru** — format header penjualan harian dengan icon naik/turun, ATV, dan ranking seluruh outlet dengan porsi (`d452ad8e2`)
- 13 · **Baru** — tampilkan ranking seluruh outlet dan total penjualan porsi (bukan struk) (`b92b24476`)

### profit-export

- 08 · **Perbaikan** — reconcile food apps promo with settlements and sync tiktok go admin fee (`e4b0164c0`)
- 07 · **Perbaikan** — preserve exact POS kasir COGS and absorb diff in food apps (`15029a79f`)
- 07 · **Perbaikan** — preserve exact POS kasir COGS and absorb diff in food apps (`1b6140ea0`)
- 07 · **Perbaikan** — supply HR payroll & crew bonus in background export fetcher (`017e69afb`)
- 07 · **Perbaikan** — supply HR payroll & crew bonus in background export fetcher (`1fb8ef269`)

### staff

- 30 · **Baru** — tambah filter waktu rentang tanggal dan pagination di audit log (`bea344a2d`)
- 30 · **Baru** — tambah tab Log & Riwayat Keseluruhan di Database Karyawan (`c7898c0f3`)
- 30 · **Baru** — catat audit log pendaftaran crew baru dan timeline riwayat staf (`81173e1d7`)
- 30 · **Baru** — tambah modal mutasi cabang outlet dan riwayat audit mutasi karyawan (`00810ef59`)
- 30 · **Perbaikan** — pasang render DeactivateStaffModal dan perbaiki click handler status toggle (`cf3ac6492`)

### hpp

- 31 · **Perbaikan** — prioritize active categorized menus and filter orphan duplicate voucher rows (`1381dca77`)
- 21 · **Baru** — HPP & resep menu Reguler berlaku 21 Okt (`ebf3a3b46`)
- 21 · **Baru** — HPP GRAND NEW berlaku 21 Okt, Best Seller ikut gramasi Jumbo (`9a629b357`)
- 07 · **Perbaikan** — prioritaskan kanal food apps sebelum sales_source online agar HPP tidak bocor ke website (`9a05ad10f`)

### manager

- 31 · **Baru** — rincian finansial di ranking outlet, optimasi query cache & transisi halaman (`6d0f11250`)
- 21 · **Baru** — duplikasi buku kas opex cabang tanpa eksposur gaji sensitif (`2176f05fb`)
- 14 · **Perbaikan** — align POS revenue, waste, bonus, and outlet monitoring logic with admin dashboard (`8d856686e`)
- 13 · **Perbaikan** — izinkan regional manager akses seluruh outlet dan zona area (`77a3b46be`)

### native-superapp

- 27 · **Perbaikan** — pemulihan perjalanan saat app dibuka, service tanpa restart sticky, muat ulang setelah galat (`3d1ec08cb`)
- 27 · **Baru** — layar pengantaran driver (`419bea71c`)
- 27 · **Baru** — service lokasi pengantaran dengan antrean offline (`339731170`)
- 27 · **Baru** — menu pengantaran driver, izin lokasi, logika urutan & antrean (`c1ed17686`)

### outlets

- 29 · **Perbaikan** — koreksi slug order Cimanggu & Depok Sukmajaya agar sesuai database (`327441cba`)
- 01 · **Baru** — redesign outlet management page with modern kpis and responsive cards (`a6d3f4c71`)
- 01 · **Perbaikan** — make outlet modal and action buttons fully responsive on mobile (`1eaddbe51`)
- 01 · **Baru** — add google maps quick-fill to outlet form (`32ad15858`)

### pos-reports

- 17 · **Baru** — satu chip status per struk (Customer / Dapur) (`850861c6d`)
- 17 · **Baru** — waktu tiap cetak struk pada label "dicetak Nx" (`9f0f1a3c7`)
- 17 · **Baru** — label dan filter status struk di Histori Transaksi (`f18d7faa5`)
- 17 · **Perbaikan** — hide card estimasi masuk bank dan sesuaikan layout grid (`851af02fc`)

### reports

- 30 · **Perbaikan** — sederhanakan deskripsi kartu Gross Profit dan perbarui label filter Buku Kas (`4eff1cb28`)
- 17 · **Perbaikan** — include gas in petty cash profit export (`7a7bed83d`)
- 15 · **Baru** — tooltip rincian potongan foodapps pada card admin fee dan dukungan dual sheet shopeefood (`1647dc9cd`)
- 10 · **Baru** — replace 30 days preset with Bulan Lalu in POS Reports date filter (`32d86859f`)

### review

- 29 · **Perbaikan** — integrasi penuh schema live business_locations dan ulasan Google Maps PantauReview (`85cbfd28a`)
- 29 · **Baru** — hubungkan ke business_locations live Google Business PantauReview via service_role (`5faddd93a`)
- 29 · **Perbaikan** — alihkan sumber review ke project Supabase baru dan tambahkan fallback outlet (`9ef0973b5`)
- 21 · **Perbaikan** — keluarkan outlet non-ritel dan cegah outlet 0 ulasan meloncat ke puncak leaderboard (`9a7a83685`)

### bot-ceo

- 24 · **Baru** — standarisasi format visual eksekutif trigger real-time dan cron job telegram (`47b3c1070`)
- 23 · **Perbaikan** — remove inline dashboard button and links from CEO alerts (`409a12f80`)
- 23 · **Baru** — direct telegram delivery via hermes_bot_registry token and schema migration (`85111db70`)

### ceo-bot

- 23 · **Baru** — implement finance and petty cash warning triggers for CEO (`ad1654140`)
- 23 · **Baru** — implement operational, attendance, and hr warning triggers for CEO (`911085063`)
- 23 · **Baru** — implement sales and stock distribution warning triggers and escalate critical alerts to CEO (`4af427674`)

### ci

- 20 · **Perbaikan** — sinkronkan posReport compute parity finance dengan admin dan perbaiki type-check bot (`6fa37279d`)
- 20 · **Perbaikan** — izinkan getReceiptPrintLog di posReport.pintu.test.ts (`85358c3ac`)
- 14 · **Perbaikan** — sync posReport/compute.ts parity in finance and fix migration timestamp (`961d4e14c`)

### pos-report

- 27 · **Perbaikan** — sembunyikan informasi subsidi platform di tabel serta ekspor Excel dan PDF (`7970e97c0`)
- 07 · **Perbaikan** — jangan re-export tipe dari berkas 'use server' (`aa3dae4bd`)
- 02 · **Baru** — support TikTok Go settlement reconciliation and platform subsidy in Rangkuman Penjualan (`8040822b7`)

### telegram

- 23 · **Perbaikan** — decouple ceo token from manager bot and add dynamic db token fallback (`a5a57662c`)
- 20 · **Perbaikan** — suntik telemetri nyata ke prompt webhook dan deteksi penolakan mcp lama (`59af779c1`)
- 17 · **Baru** — sync per-bot access from Agents SS (`7848692d3`)

### auth

- 31 · **Baru** — izinkan akses eksplisit modul stok untuk akun ading (`1a17e1c1e`)
- 05 · **Perbaikan** — cegah rekursi RLS di outlet_staff_update_own_outlet (`f017c84c6`)

### dashboard

- 09 · **Baru** — integrasikan managerAssignments untuk alokasi AM/RM di hook, actions, export, dan bump cache v10 (`4556b6540`)
- 09 · **Perbaikan** — pisahkan bonus crew dari gaji di prorata opex untuk cegah double counting (`03fae6c93`)

### deps

- 31 · **Perbaikan** — pulihkan yarn.lock yang korup & picu ulang deploy Coolify (`e46bfa440`)
- 28 · **Perbaikan** — pulihkan yarn.lock yang rusak agar build Coolify lolos (`79d87ea2a`)

### jarvis-voice

- 28 · **Perbaikan** — enforce strict male/female gender separation and prioritize gemini-3.1-flash-tts-preview (`382167625`)
- 28 · **Perbaikan** — fix identical voice issue with character acoustic profiles, gemini model reordering, and fallback voice mapping (`4285340b5`)

### nav

- 10 · **Perbaikan** — hapus menu riwayat orderan dari navigasi portal mitra (`d88735406`)
- 01 · **Baru** — remove Ringkasan POS menu and heavy analytics queries (`b665de05d`)

### pos-kasir

- 20 · **Perbaikan** — pilihan isi paket wajib dipilih di Order Manual (`8dd26bfe5`)
- 03 · **Perbaikan** — hadiah Buy X Get Y ikut menu gratis pilihan admin (`4c7b46452`)

### promo

- 03 · **Baru** — redesign halaman Pengaturan Promo — kartu menu bergambar & modal editor (`8329e21fc`)
- 03 · **Baru** — admin memilih menu gratis promo Buy X Get Y (`812795b22`)

### ringkasan-bisnis

- 13 · **Baru** — Laba Bersih mengakui margin pasokan bahan mitra (`c8f015e92`)
- 13 · **Baru** — OPEX & waste mengacu ke Laba Rugi / Buku Kas (`e6466ef4a`)

### waha

- 03 · **Perbaikan** — send clean raw base64 to sendFile to fix WAHA atob error and ensure PDF delivery (`32b3daeac`)
- 03 · **Perbaikan** — use production endpoint and session HR as defaults, and avoid auto-redirect to wa.me (`5c3c48424`)

### alert

- 31 · **Perbaikan** — perbaiki false alert voucher abuse dengan pengecekan promo resmi outlet_promos (`8a3aae0a9`)

### alert-crew

- 23 · **Baru** — add push notifications for incoming deliveries, leave approval, and cash advance status (`d440fa69a`)

### bonus

- 03 · **Baru** — sinkronisasi tab dan kalkulasi bonus dengan dashboard HR (`b8fb70e27`)

### brand

- 23 · **Baru** — make brand logo flexible and support any aspect ratio (`b059da4d5`)

### build

- 31 · **Perbaikan** — perbaiki resolusi exceljs/normalize-path di Turbopack & seed investasi Ciledug/Pondok Aren (`78d548119`)

### buku-kas

- 14 · **Perbaikan** — sewa outlet bulan berjalan dibebankan per hari, sama dengan Laba Rugi (`3c8166bd7`)

### cache

- 07 · **Perbaikan** — bump periodCache ke v5 agar browser membersihkan cache HPP lama periode tertutup (`5188cc285`)

### closing

- 15 · **Perbaikan** — OPEX HQ September 2026 mengikuti spreadsheet final (`fc00c162c`)

### content-planner

- 08 · **Baru** — add AI video analysis tab with pro-cons and metric evaluation (`7935dd4fd`)

### copilot

- 23 · **Perbaikan** — feed daily and yesterday per-outlet waste breakdown to Hermes AI Router (`ba43a4f06`)

### customer-app

- 19 · **Perbaikan** — perbaiki timer QRIS, idempotensi order, hapus-akun & navigasi (`676ea0729`)

### design-system

- 19 · **Perbaikan** — remove GARAM and SASA from gudangPusatItems list (`5c1567c46`)

### export

- 10 · **Perbaikan** — sync food apps admin fee with settlement files as single source of truth (`9b7744462`)

### hr-payroll

- 10 · **Baru** — align outlet allocations and clarify crew vs AM/RM OPEX modal to match Sep 2026 master report (`efda1808f`)

### hr-rumus

- 07 · **Baru** — package rumus HR bersama (papan, alpa rekap, filter staf tes, nilai ceklist) (`91dd73dda`)

### keamanan

- 13 · **Perbaikan** — penjaga peran di fungsi server keuangan; admin_hr tak lagi masuk admin-dashboard (`818303e49`)

### kelola-mitra

- 12 · **Baru** — tampilkan pemilih outlet di tab Laporan Finansial (`066241e53`)

### kemitraan

- 08 · **Baru** — perbarui nomor WhatsApp kemitraan ke +62 852-8352-4708 (`fa0cc62aa`)

### laba-rugi

- 13 · **Perbaikan** — keterangan kartu Biaya Operasional di tampilan Mitra (`ec64e39b0`)

### landing

- 08 · **Perbaikan** — add favicon.ico from apps/marcom and update Layout (`496059d8b`)

### linktree

- 29 · **Perbaikan** — sinkronkan daftar dan jumlah 21 outlet operasional aktif dengan database (`b6b0fe46b`)

### maintenance

- 10 · **Perbaikan** — tambahkan use client pada MitraMaintenanceView dan amankan query layout (`c8967526d`)

### menu

- 31 · **Baru** — tambahkan menu Suka Sausage harga Rp 25.000 (`700f148d0`)

### mitra-dashboard

- 10 · **Perbaikan** — selaraskan angka P&L mitra dengan Tab Laba Rugi owner (platform fee, HPP versi, dan prorata OPEX) (`43140d7b8`)

### monitoring

- 06 · **Perbaikan** — modal detail ambil opname terakhir yang benar (`a21d42393`)

### notifications

- 19 · **Baru** — add bot HP push notifications migration and superapp token support (`4f1c30b31`)

### opexprorata

- 09 · **Baru** — alokasikan gaji AM & RM equal split ke cabang operasional binaan (`0e3057ba3`)

### outlet

- 03 · **Baru** — tipe outlet hanya INTERNAL dan MITRA (`e542b67e3`)

### pengaturan-halaman

- 10 · **Baru** — muat kode default bawaan langsung ke editor agar dapat langsung diedit (`f1af2e2db`)

### perizinan

- 03 · **Baru** — add date range and time preset filters to perizinan and kasbon (`7c0fbbb9e`)

### platform-settlement

- 02 · **Perbaikan** — optimize TikTok Go parser, mapping, and UI reconciliation (`f626b3d75`)

### pnl

- 10 · **Baru** — consolidate promo discount and platform commission into Admin Fee (`ad5fc6c7c`)

### profit-report

- 03 · **Baru** — update PDF export, OPEX breakdown, TikTok settlement & mitra profit share logic (`1f9c81315`)

### prorata

- 09 · **Perbaikan** — exclude dummy SS BACKUP and pass true operational outlets for manager allocation (`ef5ee8b28`)

### push-notif

- 23 · **Perbaikan** — fix native app push notification triggers (`42388409f`)

### reconciliation

- 01 · **Baru** — sinkronisasi mapping store, parser GoBiz settlement, dan rekonsiliasi GoFood September 2026 100% match (`f1313c273`)

### rekap-struk

- 22 · **Baru** — halaman detail order per kasir dengan waktu WIB & optimasi cache (`53375cffb`)

### retail-gateway

- 15 · **Baru** — halaman privasi, syarat, hapus-akun & kesiapan rilis Play Store (`eccde3b65`)

### stock

- 23 · **Baru** — sync identical composite stock formatting between apps/stok and telegram bot triggers (`b47295351`)

### stock-alerts

- 23 · **Perbaikan** — scale-aware unit handling and division-by-zero protection in stock drop alerts (`d88cca506`)

### stokis

- 19 · **Perbaikan** — instruksikan bot memaparkan 11 trigger otomatis stok langsung tanpa penolakan MCP (`f94583efc`)

### stokist

- 16 · **Baru** — use Hermes Telegram profile (`201ed18dc`)

### sukashawarma

- 31 · **Baru** — update harga menu dan aset poster paket (`740ffd624`)

### sync

- 21 · **Baru** — selaraskan HPP, Laba Kotor, Omzet Net, dan Opex di Admin, Manager, Finance, & Owner (`b11dce773`)

### telegram-ceo

- 29 · **Perbaikan** — reset sesi hermes saat /new, injeksi rekap ulasan cabang ke prompt eksekutif, dan perbaiki type-check admin (`8b8a96fc4`)

### web

- 10 · **Baru** — favicon persegi multi-ukuran agar tampil di hasil pencarian Google (`fb6e8552e`)

### Umum

- 29 · **Perbaikan** — tambah bottom padding founder story & bundle leaflet css ke global layout (`24db53250`)
- 29 · **Baru** — jadikan kalimat awal sebagai judul besar founder story (mobile & desktop) (`d6e411423`)
- 29 · **Baru** — perbarui narasi founder story (mobile & desktop) (`954355c0a`)
- 29 · **Baru** — perbarui narasi founder story mobile & email kontak resmi di footer (`726339e72`)
- 16 · **Baru** — prepare proactive alerts and Stokist Telegram bot (`791718a03`)

## September 2026 (905)

### admin-dashboard

- 30 · **Baru** — align OPEX report logic and appearance with finance module (`c5160d4c3`)
- 29 · **Performa** — throttle realtime refresh & perbaiki angka terpotong 1.000 baris (`dafacd1a6`)
- 29 · **Baru** — rapikan UI modal edit/hapus absensi tanpa kontrol native (`12b3c6e32`)
- 29 · **Baru** — edit & hapus absensi di Rekap Absensi (Stealth) (`d7f5195a7`)
- 28 · **Perbaikan** — perbaiki logika perhitungan & format kartu Struktur Biaya vs Omzet (`35a2394a7`)
- 28 · **Perbaikan** — tombol hapus menu POS menolak menu yang pernah terjual (`e2be2e2a2`)
- 26 · **Performa** — callerScope.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`b77b05b65`)
- 26 · **Performa** — authz.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`7ef077c1b`)
- 26 · **Performa** — petty-cash-balance/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`53d75964c`)
- 26 · **Performa** — rekap-absensi/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`aff742b54`)
- 26 · **Performa** — petty-cash/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`b7452a3b1`)
- 26 · **Performa** — owner/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`de68cf602`)
- 26 · **Performa** — mitra/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`8c630d5be`)
- 26 · **Performa** — mitra/layout.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`dfaa8d01b`)
- 26 · **Performa** — leader/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`b4b17c23b`)
- 26 · **Performa** — import-sales/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`8afde209b`)
- 26 · **Performa** — data-validate/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`2957ac2c4`)
- 26 · **Performa** — users/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`99993a972`)
- 26 · **Performa** — [id]/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`935ee8629`)
- 26 · **Performa** — posReport.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`0b2cfdad5`)
- 26 · **Performa** — ownerDashboard.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`fc47a7a40`)
- 26 · **Performa** — mitraProfile.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`b77845053`)
- 26 · **Performa** — mitraPnl.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`4aac0e5f1`)
- 26 · **Performa** — cancellations.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`a42eb993c`)
- 26 · **Performa** — bulkInvestments.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`86379ecbd`)
- 26 · **Perbaikan** — gunakan dynamic outlet count di EomClosingHubPage (`27bba3352`)
- 26 · **Baru** — kurasi Menu Terlaris di Pengaturan Aplikasi (`964ad9852`)
- 26 · **Performa** — Rangkuman Penjualan ringan per klik & cache tahan redeploy (`16fa69e01`)
- 25 · **Perbaikan** — tolak nominal rupiah pecahan di form voucher (I1b, M3) (`d1ca0582b`)
- 25 · **Baru** — berikan akses full admin dashboard untuk role developer dan perbarui export EOM Closing HUB (`9c96d4c94`)
- 25 · **Performa** — Rangkuman Penjualan dihitung di server (`b2c19d0b4`)
- 25 · **Performa** — Ringkasan Bisnis tidak lagi timeout 500 (`12ac6fe17`)
- 25 · **Perbaikan** — voucher whitelist kolom, kode uppercase, NaN guard (`745d79b03`)
- 25 · **Baru** — halaman Voucher Aplikasi (`8be13954e`)
- 25 · **Perbaikan** — periksaVoucher mirror DB CHECKs (hari, beli_qty, gratis_qty, harga_spesial) (`d2b21b664`)
- 25 · **Baru** — pustaka voucher (kalimat syarat, status, validasi form) (`d946edfce`)
- 25 · **Baru** — Rangkuman Penjualan & cadangan mitra memakai HPP per tanggal order (`70b77719a`)
- 25 · **Perbaikan** — useHpp gate versiQuery & loading pada filter tanggal (`703e5058e`)
- 25 · **Perbaikan** — useHpp surface riwayat HPP version query failure (`85233983c`)
- 25 · **Baru** — hook & aksi HPP memakai HPP yang berlaku pada tanggal order (`4aacc1e85`)
- 24 · **Baru** — tab Vendor dikelompokkan per 5 kategori besar (`f177e57fc`)
- 24 · **Perbaikan** — tab Vendor hanya tampilkan pasangan vendor-bahan yang aktif (`9c795214d`)
- 24 · **Perbaikan** — satuan & kategori master bahan pakai dropdown, bukan ketik bebas (`ed7678954`)
- 24 · **Baru** — kelompokkan tabel Data Bahan per 5 kategori besar (`da04f700b`)
- 24 · **Baru** — kolom Satuan kirim & Satuan opname di tabel Data Bahan (`09ec6b7d4`)
- 24 · **Baru** — redesign Master Bahan Baku gaya data-dense (`e8b1839cb`)
- 24 · **Baru** — rapikan tabel keempat tab Master Bahan Baku (`f63e073bb`)
- 24 · **Performa** — resize thumbnail selfie lokal via sharp tanpa kuota supabase (`ed75e0462`)
- 24 · **Perbaikan** — zona waktu banner, kunci Simpan pengaturan, status outlet mati (M1, M2, M6) (`7fa584ced`)
- 24 · **Perbaikan** — notifikasi refund tak pernah gagal, menu habis tak dipercaya dari klien (I1, M3, M4) (`14c8c0d60`)
- 24 · **Baru** — halaman Pengaturan Aplikasi + riwayat perubahan (`169d2f6ad`)
- 24 · **Perbaikan** — tampilkan semua galat query & bersihkan catatan refund setelah sukses (`ba56c1a8c`)
- 24 · **Baru** — halaman Pesanan Aplikasi -- pesanan tertahan & antrean refund (`9eed449f3`)
- 24 · **Baru** — Outlet Aplikasi -- jam buka, tutup sementara, menu habis per outlet (`35dcc4a15`)
- 24 · **Baru** — server action pengaman App Retail (requireRole + log) (`13351756c`)
- 24 · **Perbaikan** — review fix wave — master bahan baku angka & satuan (`97a7a7753`)
- 24 · **Baru** — menu Master Bahan Baku untuk OWNER & PURCHASING; katalog vendor jadi tab; buang kode mati threshold (`01c859633`)
- 24 · **Baru** — tab Harga (daftar kerja), Vendor (katalog + harga vendor), Riwayat master bahan (`658f76275`)
- 24 · **Baru** — halaman Master Bahan Baku bertab + tab Data Bahan lewat RPC; buang modal & mutasi lama (`734edb7d8`)
- 24 · **Perbaikan** — parser angka Indonesia untuk harga vendor & isian satuan (`c6fe44d71`)
- 24 · **Baru** — komponen bersama master bahan — dialog alasan, isian satuan, form harga vendor (`8fe14b33c`)
- 24 · **Baru** — hook master bahan via RPC; supplier & katalog vendor tulis lewat RPC (`4d0bb4f25`)
- 24 · **Baru** — logika murni master bahan — akses, galat RPC, satuan beli, riwayat, supplier (`65b6c7047`)
- 23 · **Performa** — memo RPC accessible_outlet_ids per request (`1d7490150`)
- 23 · **Performa** — polling petty cash AM 60 dtk, jeda saat tab tersembunyi (`15b6e4c00`)
- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`17cecec23`)
- 22 · **Performa** — rekap absensi pakai thumbnail selfie, bukan foto kamera mentah (`25b24a297`)
- 21 · **Perbaikan** — tampilkan order_number pada kartu orderan mitra (`34bb91c3d`)
- 21 · **Perbaikan** — pakai order_number, bukan receipt_number, di orderan mitra (`ac85eec09`)
- 17 · **Baru** — tampilkan badge endorse pada riwayat orderan mitra (`4c75ea426`)
- 14 · **Perbaikan** — simpan splash lewat Supabase langsung, bukan server action (`3f5635eb3`)
- 14 · **Perbaikan** — simpan splash lewat Supabase langsung, bukan server action (`8470993b9`)
- 14 · **Perbaikan** — perbaiki scroll sidebar macet dan scrollbar kontras (`d1f9496b2`)
- 14 · **Baru** — duplikasi tab monitoring stok ke menu produk & stok (`8a0d57697`)
- 14 · **Baru** — set default outlet operating hours to 14:00-22:00 (`fd5e8b772`)
- 12 · **Baru** — integrasi prorata bonus crew, area manager, dan regional manager pada opex laba rugi (`665b5ecf2`)
- 12 · **Baru** — prorata beban operasional tetap (gaji, sewa, internet) pada laporan laba rugi (`35d981966`)
- 12 · **Perbaikan** — optimize reactive UI updates for petty cash balance adjustments (`8bca93b29`)
- 12 · **Baru** — allow Rp 0 menu price with confirmation guard and migration (`a7772fa12`)
- 10 · **Baru** — halaman Banner Aplikasi di App Retail (`620942576`)
- 10 · **Baru** — validasi & server action banner App Retail (`7d7097554`)
- 09 · **Baru** — menu Katalog Harga Vendor di grup Pembelian (`0a96a9fa9`)
- 09 · **Baru** — halaman katalog harga vendor (`d44d1277c`)
- 09 · **Baru** — hook baca & simpan katalog harga vendor (`5eae4150a`)
- 09 · **Baru** — pengelompokan & validasi katalog vendor (`170c6977c`)
- 08 · **Baru** — fungsi murni penyetaraan harga antar vendor (`25ec958ff`)
- 08 · **Baru** — aturan turunan faktor satuan PO (`0429f1126`)
- 09 · **Baru** — toggle 'Tampilkan di SukaShawarma APP' untuk menu (`df77b546e`)
- 08 · **Baru** — add full name to managed users (`aecf4e511`)
- 08 · **Perbaikan** — keep menu and promo actions visible on mobile (`40a750269`)
- 08 · **Perbaikan** — hitung kategori baru + abaikan petty cash yang di-void (`ffbc7ebfe`)
- 08 · **Perbaikan** — rapikan header Buku Kas (OPEX) (`379638db5`)
- 08 · **Perbaikan** — normalisasi alasan waste di grafik agregat (`45ca249bb`)
- 08 · **Perbaikan** — pesan/target tidak lagi diam-diam ter-broadcast ke semua cabang (`58d376c9d`)
- 08 · **Baru** — show promo badges in menu list (`3ba107d9b`)
- 07 · **Baru** — add per-date promo schedules (`900602d4b`)
- 07 · **Baru** — add per-date promo schedules (`09f1af0de`)
- 07 · **Perbaikan** — waste KPI trend accent and sort-button focus loss (`64d7f53f7`)
- 07 · **Perbaikan** — waste dashboard data-correctness fixes from final review (`4cd11c526`)
- 07 · **Baru** — rakit ulang halaman waste jadi composition root (`cc74f99df`)
- 07 · **Baru** — modal detail insiden waste (foto, jejak waktu, cek ledger) (`055ab7274`)
- 07 · **Baru** — tabel per-insiden waste dengan paginasi server (`ad3d31878`)
- 07 · **Baru** — breakdown alasan waste + ranking bahan dengan sebaran outlet (`2fa5e5764`)
- 07 · **Baru** — ranking outlet waste sortable dengan kolom % omzet (`89a2a7417`)
- 07 · **Baru** — baris KPI waste (total+delta, % omzet, gap BOM, insiden) (`6087c9d71`)
- 07 · **Baru** — hook agregat & insiden waste (`fd68309b2`)
- 07 · **Baru** — fungsi murni metrik waste (delta, % omzet, sebaran outlet) (`c79dbd27a`)
- 07 · **Baru** — tautan Petty Cash di rincian laba bersih ke Buku Kas (`c4f761a8c`)
- 07 · **Baru** — rinci Beban Bulanan Outlet di modal laba bersih (`6edd31779`)
- 07 · **Perbaikan** — sub-menu Laba Rugi terbuka saat induknya dibuka (`1f082fc4f`)
- 07 · **Perbaikan** — sub-menu Laba Rugi terbuka saat induknya dibuka (`3a2cf958a`)
- 07 · **Baru** — satukan klaster beban, lepas Selisih Stok dari nav (`0557a0140`)
- 07 · **Baru** — waste jadi satu kategori beban + tata ulang entri biaya (`c5b4ffdf3`)
- 07 · **Perbaikan** — hapus karakter rusak di kartu Beban Pokok (`48a02b91a`)
- 07 · **Baru** — rincian laba bersih + preset periode Bulan Lalu (`1ca4384ac`)
- 07 · **Baru** — pisah Laba Rugi jadi Internal & Mitra (`992400efc`)
- 03 · **Perbaikan** — keep user modal actions visible on mobile (`ce4746659`)
- 03 · **Perbaikan** — perbaiki modal manajemen pengguna responsif di mobile & type-check (`03ae4dd44`)
- 01 · **Perbaikan** — samakan Grand Total PDF/CSV dengan Gross Revenue di layar (`201598b0a`)
- 01 · **Perbaikan** — samakan Grand Total PDF/CSV dengan Gross Revenue di layar (`5a6f1be9f`)
- 01 · **Perbaikan** — buang tebakan diskon dari selisih subtotal sepenuhnya (`a5fde5ac2`)
- 01 · **Perbaikan** — urutan paginasi harus unik, bukan sekadar ada (`34ec755b4`)
- 01 · **Perbaikan** — pemecah seri unik untuk paginasi ecommerce_sales (`ea520304b`)
- 01 · **Perbaikan** — hentikan fee marketplace terhitung dua kali di gross (`219f78040`)
- 01 · **Perbaikan** — jangan tebak diskon dari selisih subtotal untuk SS Online (`87eba0c5c`)
- 01 · **Perbaikan** — kembalikan fromIso/toIso yang terhapus di useSalesDaily (`a5372aae1`)
- 01 · **Performa** — pakai split-range cache di Ringkasan Bisnis (`8969c1790`)
- 01 · **Perbaikan** — stop silent 1000-row truncation in financial reports (`bf6d03da6`)
- 01 · **Perbaikan** — buang tebakan diskon dari selisih subtotal sepenuhnya (`d3acda5c2`)
- 01 · **Perbaikan** — urutan paginasi harus unik, bukan sekadar ada (`87e8a9742`)
- 01 · **Perbaikan** — pemecah seri unik untuk paginasi ecommerce_sales (`6a82c0fba`)
- 01 · **Perbaikan** — hentikan fee marketplace terhitung dua kali di gross (`c2ecc9669`)
- 01 · **Perbaikan** — jangan tebak diskon dari selisih subtotal untuk SS Online (`3b3f87442`)
- 01 · **Perbaikan** — kembalikan fromIso/toIso yang terhapus di useSalesDaily (`4f10aa0bd`)
- 01 · **Performa** — pakai split-range cache di Ringkasan Bisnis (`ce85cca91`)
- 01 · **Perbaikan** — stop silent 1000-row truncation in financial reports (`780b95573`)
- 01 · **Perbaikan** — fix SS Online POS report items and CSV mapping (`737444aed`)
- 01 · **Perbaikan** — scope owner dashboard RPC to caller's accessible outlets (`b0ace9871`)

### db

- 28 · **Baru** — ambang match_face_mobile 1:1 turun ke 0.60 (`ec289613e`)
- 28 · **Perbaikan** — pesanan web memotong stok mulai 28 Sep 2026 (dimajukan dari 1 Okt) (`2a896cfa6`)
- 28 · **Perbaikan** — pesanan web memotong stok BOM mulai 1 Okt 2026 (`998ab94ba`)
- 28 · **Perbaikan** — isi menu_item_id pesanan web dari nama saat disimpan (`884f960fb`)
- 28 · **Perbaikan** — akses absen hanya untuk HR dan developer (`b18660237`)
- 28 · **Perbaikan** — developer boleh simpan aturan absensi pusat dan baca jadwal outlet (`11281c5f8`)
- 28 · **Baru** — izin absen per crew dan shift outlet dinamis 1–12 (`cff661435`)
- 26 · **Perbaikan** — timestamp migrasi sinyal stok ikut versi yang tercatat di produksi (`0e6751f16`)
- 26 · **Baru** — sinyal stok per outlet per transaksi lewat Broadcast from Database (`27be0b5a9`)
- 26 · **Baru** — app_pengaturan.menu_terlaris_ids untuk kurasi Menu Terlaris Beranda (`66769a603`)
- 26 · **Perbaikan** — menu_hpp_pada tak lagi membocorkan HPP baru ke tanggal lama (`94dff4cf3`)
- 25 · **Baru** — Owner Dashboard memakai HPP yang berlaku pada tanggal order (`168c16045`)
- 25 · **Baru** — HPP mitra memakai HPP yang berlaku pada tanggal order (`35ee804de`)
- 25 · **Baru** — riwayat HPP menu per tanggal berlaku + RPC ubah_hpp_menu (`b83b774c1`)
- 25 · **Baru** — skema voucher aplikasi (retail.vouchers, voucher_pemakaian) (`9bb32116c`)
- 25 · **Baru** — tolak kategori foto asing di ceklist harian + uji backend (`97de9fcfa`)
- 24 · **Perbaikan** — sinkron centang Master Supplier <-> katalog harga vendor (tab Vendor) (`2aae55104`)
- 24 · **Baru** — push notifikasi ceklist harian dikirim dan disetujui (`cde95aa78`)
- 24 · **Baru** — online review teks bebas dan foto temuan/perbaikan ceklist harian (`ea755a8ac`)
- 24 · **Baru** — kategori opsional online review pada ceklist harian (`5bffe87ea`)
- 24 · **Baru** — tabel, RPC, bucket foto, dan realtime ceklist harian area manager (`9dd4ab83b`)
- 24 · **Baru** — simpan_supplier terima bahan_baku_ids + view asal harga master (`9edec9069`)
- 23 · **Perbaikan** — perbaikan review akhir master bahan baku Tahap 1 (`9f9a580eb`)
- 23 · **Perbaikan** — tolak label satuan beli tak dikenal di simpan_harga_vendor (`5b47f7596`)
- 23 · **Baru** — RPC harga vendor & supplier dengan penjaga isi dan salah satuan (`f177dcb33`)
- 23 · **Perbaikan** — bypass_requests kembali ke publikasi realtime (`4de8d62b7`)
- 23 · **Perbaikan** — samakan kemasan_qty saat satuan bahan diubah; validasi UPDATE simpan_sku (`2e6a432f7`)
- 23 · **Baru** — RPC simpan/nonaktif/hapus bahan baku & SKU dengan cek peran (`c0e3b012b`)
- 23 · **Perbaikan** — tulis katalog vendor hanya admin/owner/purchasing aktif (K1) (`774f57a19`)
- 23 · **Performa** — RLS initplan untuk 196 policy dan buang 3 indeks duplikat (`d06e0aceb`)
- 23 · **Baru** — harga master diturunkan dari harga vendor terpercaya + pembekuan (`4c869968f`)
- 23 · **Perbaikan** — izinkan label distribusi kg untuk satuan kecil gram; _kanon_satuan setara hitung_faktor_po (`a9228dfe4`)
- 23 · **Baru** — tegakkan invarian faktor satuan & kemasan, helper peran master (`0ac01b8b3`)
- 23 · **Baru** — log perubahan master bahan baku + view riwayat (`8eb0137f0`)
- 23 · **Baru** — ambil alih migration peruntukan & is_opname bahan baku (idempoten) (`e7798e4a0`)
- 22 · **Perbaikan** — waste yang terserap opname tidak memotong stok lagi (`d3a84dff6`)
- 22 · **Perbaikan** — search_outlet_orders kembali SECURITY INVOKER, cabut anon (`a42616ac2`)
- 22 · **Perbaikan** — is_finance() & can_manage_po() benar-benar mengecek peran (`c11fc1ec0`)
- 22 · **Perbaikan** — gate peran untuk view pusat (PO, pembelian, tiktok) (`5b35e5c6b`)
- 22 · **Perbaikan** — tutup view definer dari anon & scope-kan per outlet (`dcafba264`)
- 22 · **Perbaikan** — tutup kebocoran view ledger_transaksi_ringkas (security_invoker) (`b63668c22`)
- 22 · **Performa** — calc_porsi_qty tanpa STRICT agar bisa di-inline planner (`2ead37f80`)
- 19 · **Perbaikan** — add self read policy for staff_location_trails and guard order UUID format (`e300aa03c`)
- 18 · **Perbaikan** — nyalakan RLS tiktok_transaksi + tutup view rekapnya dari anon (`17cb0f5a6`)
- 18 · **Perbaikan** — tutup pembacaan lokasi staf oleh anon (106rb titik GPS) (`70d8a4db8`)
- 18 · **Perbaikan** — batasi tulis menu_outlet_prices & sales_channels (`d7f30552e`)
- 18 · **Perbaikan** — batasi tulis cash_advance_payments, attendance_logs, discipline_records ke HR pusat (`95931ed44`)
- 18 · **Perbaikan** — persetujuan kasbon & cuti hanya HR pusat, tutup persetujuan-diri-sendiri (`39201a790`)
- 18 · **Perbaikan** — batasi tulis global_settings & menu_packages ke owner/admin (`3840483ff`)
- 18 · **Perbaikan** — batasi tulis bahan_baku ke admin/owner/purchasing (`ac19abef3`)
- 18 · **Perbaikan** — batasi tulis payroll_records ke role ber-akses HR (`acd74e3d8`)
- 18 · **Perbaikan** — cabut akses publik ke tiga fungsi intip (recon oracle) (`62fbb79d3`)
- 18 · **Perbaikan** — batasi hard_reset_outlet_data ke owner/admin, cabut dari anon (`e16c0a884`)
- 16 · **Perbaikan** — nolkan 42 saldo minus bahan hantu SAUS CABE/TOMAT (`4568af4e5`)
- 16 · **Perbaikan** — Extra Kentang 20 -> 50 gram per porsi (konfirmasi owner) (`e7004c8ea`)
- 16 · **Baru** — HPP dinamis teoritis menguraikan paket seperti trigger BOM (`0dbe9ab7c`)
- 15 · **Perbaikan** — PLASTIK BESAR kemasan_qty 100 -> 250, selaras faktor bahan (`a04e49d41`)
- 15 · **Perbaikan** — gabung SAUS CABE/TOMAT hantu ke SAOS CABE & SAOS TOMAT POUCH, gramasi baru menggantikan lama (`a924f9b47`)
- 15 · **Perbaikan** — katalog_tulis_dari_po tidak membuat baris yang ditolak penjaga isi kemasan (PLASTIK BESAR) (`94cf58a50`)
- 15 · **Baru** — RPC get_hpp_dinamis_bahan (aktual, ledger pemakaian) & get_hpp_dinamis_menu (teoritis) (`99be54c6b`)
- 15 · **Baru** — verifikasi PO menulis harga ke katalog vendor bila guard lolos (`8e947cf04`)
- 15 · **Baru** — harga_bahan_efektif bertingkat (kiriman > drop-ship > riwayat > master) + gate HPP dinamis (`172f54ac4`)
- 15 · **Perbaikan** — drop zombie po_on_verified, seragamkan pembagi hpp_kecil & snapshot ke kemasan_qty (`35bafe77b`)
- 15 · **Perbaikan** — geser timestamp migration BOM ke 20260915200000 (tabrakan versi dengan dev paralel) (`6122eef8f`)
- 15 · **Perbaikan** — nyalakan BOM Cicurug/Sentul/Cileungsi, Pamulang type=mitra (`5bd28dc2f`)
- 15 · **Perbaikan** — geser pilih shift absensi ke 20260915120000 (`7e11ae828`)
- 15 · **Perbaikan** — drop-ship hanya bahan bertanda (sayur); tolak bahan lain di RPC (`9d5337a90`)
- 15 · **Perbaikan** — geser timestamp pilih shift absensi ke 20260915110000 (`179a8f683`)
- 15 · **Perbaikan** — pisahkan timestamp kembar 20260912140000 (`46f1ad581`)
- 14 · **Perbaikan** — kunci sisa vendor saat kirim SJ & penyesuaian (tutup race) (`b72705cd9`)
- 14 · **Baru** — RPC laporan kiriman surat jalan per vendor (rincian + rekap) (`89c0e716a`)
- 12 · **Baru** — titik awal saldo per vendor Gudang Pusat (hitung fisik owner 12 Sep) (`c773f08a0`)
- 12 · **Perbaikan** — SAOS SAMYANG satuan tengah Kg -> Pack (20/Dus, 250 g) (`e2c0a1be0`)
- 12 · **Perbaikan** — harga katalog vendor dikonversi ke satuan besar di harga_snapshot (`9ef5cdda2`)
- 12 · **Perbaikan** — array_agg ORDER BY 1 di simpan_hitung_vendor tak berarti posisi kolom (`bccecd5be`)
- 12 · **Baru** — opname Gudang Pusat per vendor -> mutasi hitung_fisik (`f99026954`)
- 12 · **Baru** — surat jalan ber-vendor — pecah vendor, harga vendor, penjaga sisa saat kirim (`b6bd14d23`)
- 12 · **Baru** — mutasi saldo vendor dari penerimaan PO Gudang Pusat (`12124e473`)
- 12 · **Perbaikan** — buang klausul current_user tak efektif di guard saldo_vendor_gudang (`6b08870e8`)
- 12 · **Baru** — buku saldo per vendor Gudang Pusat — skema, helper, RPC saldo & koreksi (`cf817c018`)
- 11 · **Perbaikan** — byte UTF-8 tak sah di migration 20260908150000 (`c167a5a9d`)
- 11 · **Perbaikan** — pecah versi migration kembar + tahan trigger notifikasi status pesanan (`baf71df13`)
- 11 · **Perbaikan** — role 'purchase' salah ketik di 5 policy -> 'purchasing' (`0b9738449`)
- 11 · **Perbaikan** — pemantau Q1 — periode_tagihan() lewat LATERAL, tanggal WIB (`5dbdb9326`)
- 11 · **Baru** — view nilai masuk drop-ship + skrip pemantau (`f8f44f57d`)
- 11 · **Baru** — RPC pengesahan nota vendor drop-ship -> PO utang (`026ff9abf`)
- 11 · **Perbaikan** — catat_terima_vendor pakai tanggal WIB, bukan current_date UTC (`850191cc5`)
- 11 · **Baru** — trigger stok + RPC pencatatan terima vendor oleh crew (`307d25d76`)
- 11 · **Perbaikan** — lock_timeout 5s di migration skema drop-ship (`81dfdd3f5`)
- 11 · **Baru** — skema drop-ship vendor ke outlet (tabel, periode_tagihan, RLS, bucket) (`fa944a5cc`)
- 11 · **Perbaikan** — ganti timestamp migration app_banners — bentrok versi 20260910220000 (`864e42ace`)
- 10 · **Baru** — tabel app_banners untuk banner App Retail (belum di-apply) (`6cba309b3`)
- 10 · **Baru** — penjaga isi kemasan vendor saat terima PO — memblokir (`783000634`)
- 10 · **Baru** — fondasi multi-vendor — normalisasi satuan + detektor konflik spesifikasi (`7d00afe6a`)
- 10 · **Perbaikan** — lubang RLS surat_jalan DITUTUP & live (`14bd296e5`)
- 10 · **Perbaikan** — tutup lubang RLS surat_jalan & cabut akses anon ke penulis stok (`a9f9fb605`)
- 10 · **Baru** — migration tutup tunggakan SJ 10 September (belum di-apply) (`0bd02ab1a`)
- 10 · **Baru** — auto-verifikasi surat jalan HIDUP, mulai 11 September (`2f3c19a61`)
- 10 · **Baru** — fungsi auto-verifikasi surat jalan (belum dijadwalkan) (`2bae25412`)
- 10 · **Baru** — kolom penanda + tutup 39 tunggakan SJ 1-9 September sebagai dokumen (`7690a7431`)
- 09 · **Perbaikan** — waterfall lacak sisa potongan dalam satuan kecil (`29206d174`)
- 09 · **Perbaikan** — koreksi PO Toko Zein 042 - tempo 30 hari, belum dibayar (`61673a240`)
- 09 · **Perbaikan** — konsolidasi supplier Aziz & Agro, pulihkan baris beda termin (`82a8ec3a8`)
- 08 · **Baru** — seed katalog harga vendor dari riwayat PO (`f49209db3`)
- 08 · **Perbaikan** — perbaikan review Task 4 - bahan_baku_supplier RLS & audit (`3fc537e7b`)
- 08 · **Baru** — tabel katalog harga vendor bahan_baku_supplier (`3d0a32937`)
- 08 · **Perbaikan** — gabungkan supplier duplikat Lettuce (Pak Aziz) (`b197a9edd`)
- 08 · **Baru** — kolom bahan_baku.faktor_po + trigger sinkron (`6a832beb1`)
- 10 · **Baru** — RPC sunting pesan chat, hanya kolom body dan berbatas 15 menit (`481c472b1`)
- 10 · **Baru** — RPC daftar anggota chat, hanya kolom tampilan (`fdde4e874`)
- 10 · **Perbaikan** — push chat berhenti memakai broadcast send-push yang dibaca POS sebagai pesan owner (`6505743d1`)
- 10 · **Baru** — kolom foto grup pada chat_settings (`12c02469b`)
- 10 · **Baru** — chat gelombang 2 - reaksi emoji, pengaturan grup, snapshot foto kutipan, push broadcast (`8b623a470`)
- 10 · **Baru** — chat global 24 jam - tabel, trigger snapshot pengirim, RLS, bucket chat-media, job pembersih (`f5a40e06b`)
- 09 · **Perbaikan** — izinkan source/sales_source 'app' di orders (`e88817510`)
- 07 · **Perbaikan** — rename waste dashboard RPC migration off 2030 timestamp (`332d23651`)
- 07 · **Baru** — RPC agregat + insiden waste untuk dashboard yang dirombak (`aa68ad15e`)
- 04 · **Perbaikan** — geser timestamp 3 migration agar tak bentrok dengan main (`564f85cd4`)
- 03 · **Perbaikan** — hapus migration paid_amount duplikat yang menggagalkan db push (`ed1c7367f`)
- 03 · **Perbaikan** — geser timestamp migration saldo feed agar tak bentrok (`e9879f84a`)
- 03 · **Perbaikan** — izinkan role gudang & manajemen membaca harga beli bahan baku (`5d728ff16`)

### stok

- 29 · **Performa** — badge hemat, monitoring tak kelaparan, perbaiki truncation 1.000 baris (`c9bca3bff`)
- 26 · **Performa** — waste.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`6062a4633`)
- 26 · **Performa** — threshold.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`90b114181`)
- 26 · **Performa** — permintaan.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`64bcd3282`)
- 26 · **Performa** — opname.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`f3bc3a384`)
- 26 · **Performa** — ledgerDetailServer.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`3fdd623ac`)
- 26 · **Performa** — laporanPenjualan.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`2940ac15c`)
- 26 · **Performa** — jurnalMutasi.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`93f0f78c6`)
- 26 · **Performa** — hppMenu.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`fa95d3942`)
- 26 · **Performa** — hargaBahan.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`89d28e4f7`)
- 26 · **Performa** — budget.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`dafb16e55`)
- 26 · **Performa** — cache Laporan Penjualan tahan redeploy (sama dengan admin-dashboard) (`0bae057ae`)
- 26 · **Performa** — Laporan Penjualan pakai ringkasan per hari ber-cache (`13734125c`)
- 25 · **Baru** — izinkan 2x opname (Kamis 24 Sep dan Jumat 25 Sep) untuk outlet Pamulang (`14e08430a`)
- 25 · **Perbaikan** — seragamkan tampilan satuan inbound/outbound ke satuan distribusi (`8591391d0`)
- 25 · **Perbaikan** — cegah double-count stok antara opname dan auto-verifikasi surat jalan (`468b93a59`)
- 24 · **Perbaikan** — estimasi nilai approval permintaan ikut harga vendor yang dipilih (`8318781dd`)
- 24 · **Baru** — isBahanOpname membaca kolom is_opname bahan baku (fallback aturan lama) (`b50f720c0`)
- 24 · **Baru** — harga bahan stok hanya-baca; database supplier finance dipindah ke admin (`d71afdf1e`)
- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`38ef49113`)
- 22 · **Perbaikan** — sembunyikan kolom Dus opname HAND GLOVE di outlet (`4a923658e`)
- 22 · **Baru** — PDF rekonsiliasi - kolom Threshold & urut Bulk/Count per kategori (`715213b81`)
- 22 · **Baru** — header kategori Bulk/Count di detail opname lebih menonjol (`fc07f5c1f`)
- 22 · **Perbaikan** — Jurnal & Rekonsiliasi tertutup untuk leader & area_manager (`9fde2192a`)
- 22 · **Perbaikan** — tab dashboard monitoring bocor ke leader + harga master tanpa guard (`e92771073`)
- 22 · **Baru** — kartu detail opname menampilkan waste yang sudah & belum memotong Sistem (`2d3e3f867`)
- 22 · **Baru** — detail opname kembali ke tampilan kartu, tetap dikelompokkan Bulk & Count (`223aab83e`)
- 22 · **Baru** — detail opname dibagi Bulk & Count Material, toleransi bulk 20% (`10f49fb4a`)
- 22 · **Perbaikan** — PRINTER THERMAL & ID CARD tak pernah masuk opname (`39fff2baf`)
- 22 · **Performa** — daftar Ledger pakai RPC ledger_transaksi_page (`89ed7d300`)
- 22 · **Perbaikan** — rekonsiliasi Jurnal Mutasi tak lagi terpotong di 1000 baris (`8ec5c9d50`)
- 21 · **Baru** — blok Efisiensi Bahan (omzet kotor vs pemakaian aktual/resep) di PDF rekonsiliasi (`cd1c62ff0`)
- 21 · **Baru** — rekonsiliasi per kategori, menu terjual dari order (tanpa catatan) (`4ae8e2f50`)
- 21 · **Perbaikan** — rekonsiliasi tidak menampilkan kategori ASET & PERLENGKAPAN (`0df64f4f8`)
- 21 · **Baru** — keterangan vendor & estimasi FIFO di Jurnal Mutasi dan Rekonsiliasi (`0676800c1`)
- 21 · **Baru** — rincian bom per menu pos terjual dan auto-unpack menu paket pada jurnal mutasi (`e65a5de0f`)
- 21 · **Baru** — izinkan role admin dan purchasing mengakses menu inbound-outbound (`0665b066d`)
- 21 · **Perbaikan** — dukung auto_verified_at dan qty_terima pada modal bukti surat jalan jurnal mutasi (`259ed5885`)
- 21 · **Baru** — modul jurnal mutasi & audit rekonsiliasi bahan baku per sesi opname (`1629ff118`)
- 21 · **Perbaikan** — sinkronkan satuan harga kirim dan total nominal pada tab inbound-outbound (opsi A) (`2b7a87d3d`)
- 18 · **Perbaikan** — samakan tampilan leader dengan crew di Permintaan Bahan (`ae948b4a4`)
- 17 · **Perbaikan** — tampilkan PO FOIL Ekadharma dalam Roll, koreksi qty/harga salah satuan (`c58001a17`)
- 17 · **Perbaikan** — jangan peringatkan penerimaan sejumlah sisa pesanan (`23ed30c33`)
- 16 · **Perbaikan** — fix retur_stok_item alasan length constraint and safe server action error handling (`6704ef391`)
- 16 · **Perbaikan** — gerbang konfirmasi di form terima PO (`00c57154f`)
- 15 · **Baru** — implementasi modul retur & refund bahan baku core dengan auto-bundling pengiriman reguler (`5f8aa1313`)
- 15 · **Perbaikan** — panel HPP dinamis: selisih '—' tanpa HPP teoritis, banner tak kedip saat tanggal kosong (`ce2ae0d7d`)
- 15 · **Perbaikan** — panel HPP dinamis ikut outlet default, tanggal di useEffect (hydration), label a11y (`be927211a`)
- 15 · **Baru** — panel HPP Dinamis berdampingan dengan override di halaman HPP Menu (`96140243a`)
- 15 · **Baru** — server action & hook HPP dinamis (client ber-sesi, gate RPC berlaku) (`bbd7a3032`)
- 15 · **Baru** — fungsi murni ringkasan HPP dinamis (porsi sumber, selisih) (`d2ff51ba4`)
- 15 · **Baru** — terima vendor khusus sayur + tampilan form diperbarui (`edfe647b9`)
- 14 · **Baru** — halaman Kiriman per Vendor (rincian + rekap) dan menu sidebar (`7be8673b0`)
- 14 · **Baru** — fungsi murni laporan kiriman vendor (role, label, rentang, rekap) (`994994c53`)
- 14 · **Perbaikan** — purchasing boleh penyesuaian per vendor; tombol pecah vendor ganda (`be5ef6a49`)
- 14 · **Baru** — penyesuaian Gudang Pusat bahan multi-vendor wajib pilih vendor (`8f66dead4`)
- 12 · **Perbaikan** — pemilih vendor buntu, gerbang Gudang Pusat, galat vendor senyap (`c677676af`)
- 12 · **Perbaikan** — tunda resume input opname vendor sampai daftar vendor pasti (`6ccecb5d4`)
- 12 · **Baru** — opname Gudang Pusat per vendor untuk bahan multi-vendor (`d7a941ca6`)
- 12 · **Baru** — pilih vendor per bahan saat menyetujui permintaan (`40e258530`)
- 12 · **Baru** — fungsi murni alokasi vendor per bahan (`9b74ab7bf`)
- 11 · **Baru** — layar Cocokkan Nota Vendor untuk pengesah (`afd3c8105`)
- 11 · **Baru** — layar crew Terima dari Vendor + nav (`c57b98997`)
- 11 · **Baru** — hook data terima vendor sisi crew (`9644358ee`)
- 11 · **Baru** — fungsi murni & predikat peran drop-ship (`b0a9f574e`)
- 11 · **Baru** — periodeTagihan — periode tagihan tetap 10/20/akhir bulan (`ddb5d39ac`)
- 09 · **Perbaikan** — perbaiki otorisasi server action permintaan bahan dan penanganan error production Next.js (`589b16d2f`)
- 09 · **Perbaikan** — perbaiki Q2 verifikasi waterfall agar tak tenggelam oleh SAOS CABE (`1d2d256f3`)
- 08 · **Baru** — standardisasi satuan master, satuan po vendor, dan master dokumen (`d6a1132b8`)
- 08 · **Perbaikan** — peringatan ikut ke daftar item, tidak menguap saat ditambahkan (`a817d6380`)
- 08 · **Baru** — tambah badge notifikasi realtime pada tab mutasi stok (`23eebf1e8`)
- 08 · **Perbaikan** — form sebut satuannya dan tunjukkan hasilnya sebelum simpan (`9685307b3`)
- 08 · **Perbaikan** — koreksi saldo FOIL Gudang Pusat ke opname fisik 1.096 Roll (`4ab18149a`)
- 08 · **Perbaikan** — tutup POLYBAG & PLASTIK MERAH -- gantungan terakhir 1 September (`602a9cd42`)
- 08 · **Perbaikan** — tuntaskan jendela 1 September -- 35 baris terakhir pakai master (`a3c17332c`)
- 08 · **Perbaikan** — koreksi harga beku SAOS CABE & SAOS SAMYANG (9 baris) (`826cc9ebe`)
- 08 · **Perbaikan** — bersihkan harga beku surat jalan sejak 1 September (9 baris) (`3659516cf`)
- 08 · **Perbaikan** — tandai satuan asli dua baris PO FOIL tanpa mengubah angka (`83f17d8f3`)
- 08 · **Perbaikan** — tolak PO uji coba menulis harga ke master produksi (`542dded27`)
- 08 · **Baru** — FOIL bersatuan Dus + jalan keluar "belum dihitung" saat opname (`79235672c`)
- 08 · **Perbaikan** — keluarkan outlet uji dari HPP, waste, dan omzet (`ef69169c9`)
- 08 · **Perbaikan** — keluarkan lokasi non-operasional dari nilai persediaan (`41abd8c8e`)
- 08 · **Perbaikan** — tahan finalisasi opname saat stok turun drastis (`074a3a2f2`)
- 08 · **Perbaikan** — hentikan teks bebas bocor ke kolom kategori waste (`af14da117`)
- 07 · **Baru** — implement riwayat waste, nilai kerugian rupiah, dan restrukturisasi modul waste (`f97ac4f4a`)
- 06 · **Baru** — izinkan 2x opname (5 Sep dan 6 Sep) untuk Cibinong, Pekayon, BNR, Dramaga, dan Jatiwaringin (`250713dd2`)
- 06 · **Perbaikan** — izinkan seluruh staff berwenang mengisi dan finalisasi draft opname outlet (`d8fdb8d68`)
- 06 · **Perbaikan** — atasi error RLS opname via server action dan perbarui accessible_outlet_ids (`d54a4766c`)
- 04 · **Perbaikan** — tolak rebase harga master ke satuan salah saat penerimaan PO (`f6f0af84d`)
- 04 · **Perbaikan** — konversi satuan distribusi di estimasi nilai keranjang permintaan (`5fefb4caa`)
- 04 · **Perbaikan** — koreksi satuan TUTUP PACK & PLASTIK VACUUM JUMBO, nonaktifkan SABUN & SEDOTAN (`5107f1e4f`)
- 03 · **Baru** — halaman Nilai Persediaan — jujur soal yang belum pasti (`4c1396675`)
- 03 · **Perbaikan** — finalize_opname sadar skala — DITERAPKAN & TERVERIFIKASI (`cb6fa1ee7`)
- 03 · **Perbaikan** — finalize_opname sadar skala — BELUM DITERAPKAN, perlu persetujuan (`ca578e55b`)
- 03 · **Perbaikan** — syarat Langkah 4 keliru — 'tunggu surat jalan tuntas' tak akan terjadi (`54eaed35a`)
- 03 · **Perbaikan** — cast ::uuid di naskah gabung FOIL — UNION ALL memaksa literal jadi text (`95cd7e491`)
- 03 · **Perbaikan** — nomori ulang normalisasi_harga_batch1 agar tak bentrok timestamp (`db7ebd727`)
- 03 · **Baru** — tambah kolom Total Harga per baris di tab Inbound/Outbound (`e58bf6158`)
- 03 · **Baru** — tampilkan sisa stok setelah transaksi di tab Inbound/Outbound (`cffd60648`)
- 03 · **Perbaikan** — HPP periode pakai kemasan_qty, dan perbaiki satuan POLYBAG (`924576be0`)
- 03 · **Perbaikan** — backdate Cicurug first opname to Sep 2 and allow 2x opname on Sep 3 (`6dc80f575`)
- 03 · **Perbaikan** — tangani error auth/sesi submit waste dengan pesan informatif (`64ddf5165`)
- 03 · **Baru** — batasi tab Inbound/Outbound ke role kitchen (`ae775654d`)
- 03 · **Perbaikan** — normalisasi basis harga bahan baku ke satuan besar (`ff9d653d6`)
- 03 · **Perbaikan** — normalisasi basis harga bahan baku ke satuan besar (`2dae60b0c`)
- 03 · **Perbaikan** — jadikan tab Inbound/Outbound feed hidup dari ledger_stok (`369e6e497`)
- 02 · **Perbaikan** — fix @suka/design-system deep imports causing turbopack build failure (`9f306c29b`)
- 02 · **Perbaikan** — samakan gate Antrean Persetujuan dengan predikat server (`be78c4304`)
- 02 · **Perbaikan** — faktor konversi 14 bahan, satuan rincian waste, rekonsiliasi ledger waste (`6dbbc64b4`)

### absensi

- 30 · **Baru** — panel absen pribadi memakai jam jadwal khusus staf (`56aa003ba`)
- 30 · **Baru** — muat daftar jadwal khusus staf lewat RPC saat render (`b1bb12d11`)
- 30 · **Baru** — tampilkan panel Jadwal Khusus Staf di Pengaturan (`3e490a320`)
- 30 · **Baru** — panel Jadwal Khusus Staf di Pengaturan Absensi (`695a13f7b`)
- 30 · **Baru** — kiosk memakai config shift milik staf teridentifikasi (`6e2c01f4a`)
- 30 · **Baru** — papan kehadiran membaca jadwal khusus staf dalam satu query (`899aaf71e`)
- 30 · **Perbaikan** — status HTTP untuk forbidden_staff dan auth_required (`f4cefc99c`)
- 30 · **Baru** — server action simpan & hapus jadwal khusus staf (`5f9431a9a`)
- 30 · **Baru** — batas alfa papan kehadiran per staf mengikuti jadwal khusus (`6dbc675b7`)
- 30 · **Baru** — tipe, normalisasi, dan validasi jadwal khusus staf (`99c4f01bd`)
- 30 · **Baru** — helper jadwal khusus staf & gerbang penutup setara server (`d94ecc617`)
- 30 · **Perbaikan** — shift config tetap terisi di outlet beraturan tanpa jadwal outlet (`d3fc7af48`)
- 30 · **Baru** — jadwal khusus staf per outlet + kunci identitas submit_attendance (`35bd0917b`)
- 29 · **Baru** — form pengajuan cuti jadi bottom sheet seperti app native (`f36f48927`)
- 29 · **Baru** — nominal kasbon tampil format rupiah (Rp 500.000) (`ee56329f4`)
- 29 · **Baru** — ajukan cuti pilih jumlah hari dengan pratinjau tanggal (`535526f3e`)
- 29 · **Performa** — saldo cuti cukup 1 baris PK, riwayat tanpa select * (`f062dbf76`)
- 29 · **Baru** — logika rentang cuti dari tanggal mulai + jumlah hari (`10f3cc190`)
- 28 · **Perbaikan** — menu Checklist diganti Cuti untuk staf Kantor Pusat (`85799dc3c`)
- 28 · **Perbaikan** — staf Kantor Pusat tidak diarahkan ke checklist setelah absen (`691f862ec`)
- 28 · **Baru** — satu penanda Kantor Pusat untuk outlet dan staf (`9542019fd`)
- 28 · **Perbaikan** — pesan tolak Akses Absen menyebut HR dan developer (`55feb4b8d`)
- 28 · **Perbaikan** — halaman Akses Absen hanya untuk HR dan developer (`6dabd4e70`)
- 28 · **Baru** — instruksi berganti ke hadap kamera setelah tolehan terdeteksi (`f3be8bda4`)
- 28 · **Baru** — instruksi liveness mengajak kembali menghadap kamera (`938b5b491`)
- 28 · **Baru** — menu Akses Absen untuk admin dan developer (`23afcb22d`)
- 28 · **Baru** — daftar crew dan editor akses absen per crew maupun massal (`a93cd918f`)
- 28 · **Baru** — halaman akses absen untuk admin dan developer (`8bcb0295e`)
- 28 · **Baru** — aksi atur akses absen crew (`3fb00887e`)
- 28 · **Baru** — daftar peran pengatur akses absen (`80f10c28f`)
- 28 · **Baru** — jadwal khusus outlet mendukung banyak shift (`a4e22f906`)
- 28 · **Perbaikan** — aksi pengaturan cek peran dari header dan simpan shift atomik (`ccd8bff6a`)
- 28 · **Baru** — pengaturan memuat jadwal beserta shift dalam satu query (`758174648`)
- 28 · **Baru** — editor daftar shift jadwal khusus outlet (`bc157ade2`)
- 28 · **Baru** — panel absen memuat shift outlet lewat RPC (`93c920f4c`)
- 28 · **Baru** — kiosk memuat shift lewat RPC dan pesan izin outlet (`49f7880fe`)
- 28 · **Baru** — modal pilih shift menampilkan nama dan tata letak ringkas (`22b94220c`)
- 28 · **Baru** — papan membaca jam masuk semua shift outlet (`d18b9b7c8`)
- 28 · **Perbaikan** — pencocokan wajah mengenali crew berizin absen tambahan (`67bf34cda`)
- 28 · **Baru** — batas alpha papan memakai shift terakhir dari semua shift (`6b86bdd9b`)
- 28 · **Baru** — tipe, normalisasi, dan validasi jadwal shift outlet (`23b557541`)
- 28 · **Baru** — pilihan shift 1..N dan shift driver bernomor 99 (`4f416d731`)
- 28 · **Baru** — helper identitas tepercaya dan client sesi user di server (`34e5c3442`)
- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`17ae0a156`)
- 22 · **Perbaikan** — rekap gabung masuk & pulang lintas outlet dalam satu baris (`d51626716`)
- 19 · **Baru** — khusus role HR hanya monitoring checklist seluruh outlet dan bebas isi checklist (`8617c4e36`)
- 18 · **Perbaikan** — jangan tahan kamera saat Permissions API tak menjawab (`a493dc869`)
- 18 · **Perbaikan** — kecualikan Kantor Pusat dari gerbang shift kasir di server (`a9750cd93`)
- 18 · **Perbaikan** — lepaskan gerbang tutup outlet untuk absen pulang di Kantor Pusat (`3bd493979`)
- 18 · **Perbaikan** — perbaiki logika rekap telat, foto diam-diam, dan label pulang lambat (`d76605bb5`)
- 18 · **Baru** — tambah role driver dan pilihan shift 3 (09:00-18:00) (`f51cedc11`)
- 15 · **Baru** — hanya shift penutup yang wajib menunggu outlet ditutup (`eca66b974`)
- 15 · **Baru** — pilih shift saat halaman Absen dibuka + modal mobile-first (`687bfacae`)
- 15 · **Perbaikan** — outlet operasional menang saat jarak GPS seri (`3eaf4830d`)
- 15 · **Baru** — pilihan dua shift per outlet sebelum absen masuk (`5b50145e3`)
- 03 · **Perbaikan** — pertahankan radius_m saat menyimpan aturan pusat (`10e9f10f3`)

### retail-gateway

- 29 · **Performa** — hapus N+1 & query berurutan (`58739afbf`)
- 26 · **Baru** — /config mengirim menu_terlaris_ids (`c77e631d7`)
- 26 · **Baru** — label_nilai & label_sub untuk potongan kiri kartu voucher (`4e6abb88d`)
- 25 · **Perbaikan** — jepit potongan voucher jadi rupiah bulat (I1a) (`7885ac616`)
- 25 · **Perbaikan** — reject empty cart after voucher-item filter, harden voucher money-path tests (`dabae79d7`)
- 25 · **Baru** — voucher di validate, pembuatan pesanan (409 bila tak berlaku), dan lunas di webhook (`e3acb4d74`)
- 25 · **Perbaikan** — validasi ketat filter keamanan query voucher (`8765e522a`)
- 25 · **Baru** — endpoint daftar voucher publik (`8f98bc9a1`)
- 25 · **Baru** — baca voucher & konteks pelanggan dari DB (`3e8dd2b35`)
- 25 · **Baru** — logika voucher murni (5 jenis, 8 syarat, WIB) (`71a6e55e4`)
- 24 · **Baru** — tegakkan jam buka & tutup sementara di outlets, validate, dan orders (`736e5c9ef`)
- 24 · **Baru** — pengaturan aplikasi + GET /api/v1/config (`38c09d6f3`)
- 24 · **Perbaikan** — katalog hormati menu habis per outlet (kiosk_settings) & available_outlets (`7bd10479e`)
- 24 · **Baru** — statusOutlet -- jam buka, pesan terakhir, tutup sementara (WIB) (`a4df34bac`)
- 09 · **Perbaikan** — batas minimum nominal milik halaman Invoice, bukan QRIS (`2bf5da3f6`)
- 07 · **Baru** — /api/health menyebutkan commit yang sedang berjalan (`5c14978bc`)
- 07 · **Baru** — batasi pembayaran aplikasi ke QRIS saja (`0b7d3b352`)
- 07 · **Perbaikan** — terbitkan menu bersama DAN menu milik outlet (`f39cfac6d`)
- 05 · **Perbaikan** — katalog selalu kosong karena menyaring per outlet (`e289a944b`)
- 05 · **Baru** — kirim nama kategori bersama katalog (`7fde549be`)
- 01 · **Perbaikan** — gelombang perbaikan akhir tahap 1 (7 temuan review) (`992f1cb60`)
- 01 · **Perbaikan** — cek error pada update pickup_code & order_drafts pasca-RPC (`b173dfe7f`)
- 01 · **Baru** — webhook Xendit mendorong pesanan berbayar ke kasir secara idempoten (`7a989dc85`)
- 01 · **Perbaikan** — tolak draft mati sebagai sukses, validasi nomor hp, catat kegagalan update tagihan (`e92237a80`)
- 01 · **Perbaikan** — insert draft sebelum buat tagihan Xendit untuk atomisitas idempotensi (`5372cb69b`)
- 01 · **Baru** — pembuatan pesanan idempoten dan pembacaan status (`8793cbb3d`)
- 01 · **Baru** — endpoint daftar riwayat pesanan (`478590532`)
- 01 · **Perbaikan** — gelombang perbaikan akhir tahap 1 (7 temuan review) (`7e8c7b9cf`)
- 01 · **Perbaikan** — cek error pada update pickup_code & order_drafts pasca-RPC (`14747abdc`)
- 01 · **Baru** — webhook Xendit mendorong pesanan berbayar ke kasir secara idempoten (`b5c5c8120`)
- 01 · **Perbaikan** — tolak draft mati sebagai sukses, validasi nomor hp, catat kegagalan update tagihan (`b38e87f8b`)
- 01 · **Perbaikan** — insert draft sebelum buat tagihan Xendit untuk atomisitas idempotensi (`cbc655ebf`)
- 01 · **Baru** — pembuatan pesanan idempoten dan pembacaan status (`36d00b211`)
- 01 · **Perbaikan** — validasi tahan-waktu untuk CRON_SECRET di cron expire-drafts (`0bde4730e`)
- 01 · **Baru** — validasi nilai tagihan positif bulat pada adapter Xendit (`bf327ddf4`)
- 01 · **Baru** — cron penghangusan draft yang tidak dibayar (`0a3ce49cf`)
- 01 · **Baru** — adapter pembayaran Xendit (`70e079950`)
- 01 · **Perbaikan** — jangan sembunyikan kegagalan query outlet di balik 'outlet tidak melayani' (`4cef606fd`)
- 01 · **Baru** — validasi pra-bayar outlet, ketersediaan, dan harga (`87d839b3d`)
- 01 · **Perbaikan** — gagal-tertutup ketersediaan, buang harga tak sah, batasi umur cache basi (`3387ef9d5`)
- 01 · **Perbaikan** — kolom outlets salah nama (lat/lng, is_active bukan latitude/longitude/is_open) (`596619843`)
- 01 · **Perbaikan** — jangan timpa name/email pelanggan dengan null saat Google tak kirim full_name (`a62b82412`)
- 01 · **Baru** — login Google lewat gateway, aplikasi tanpa kunci database (`dab2ade38`)
- 01 · **Baru** — kode pengambilan 4 digit deterministik (`42f18edc8`)
- 01 · **Baru** — perhitungan harga dengan batas potongan 50 persen (`08ade0cee`)
- 01 · **Baru** — token sesi pelanggan berumur 30 hari (`9e11b32f1`)
- 01 · **Perbaikan** — declare SESSION_SECRET ARG+ENV di builder dan runner Dockerfile (`a679e74e1`)
- 01 · **Perbaikan** — selaraskan range dependency ke yarn.lock, buang anotasi tipe createRetailClient (`bb6dc717c`)
- 01 · **Baru** — scaffold app, client supabase, health check (`f2bf01422`)

### customer-app

- 26 · **Baru** — Menu Terlaris Beranda ikut kurasi admin dari /config (`61ecace25`)
- 26 · **Baru** — kartu voucher bergaya tiket (nilai di potongan kiri, masa berlaku, chip alasan) (`9ea000d60`)
- 25 · **Perbaikan** — total pra-voucher, voucher lintas outlet, alasan kunci ganda (I2, M1, M2) (`ba060e994`)
- 25 · **Baru** — halaman Voucher dari Beranda & Profil; versi 1.2 (`66f4a952f`)
- 25 · **Perbaikan** — sembunyikan subtotal lokal saat melanjutkan pesanan lama (`d3ca648ec`)
- 25 · **Perbaikan** — jangan tampilkan subtotal lokal untuk pesanan yang sudah ada (`cbadbdad7`)
- 25 · **Perbaikan** — perbaiki total tagihan lanjutan, race validasi voucher, dan gerbang bolehLanjut (`416ab3078`)
- 25 · **Baru** — pakai voucher di checkout, kunci bayar bila tak berlaku, item gratis (`0fb45435b`)
- 25 · **Baru** — kontrak API & penyimpanan voucher di keranjang (`9b5ce1fe0`)
- 25 · **Perbaikan** — detail pesanan tak lagi menulis 'QRIS Lunas' untuk pesanan yang belum/tidak dibayar (`cd392b91f`)
- 25 · **Perbaikan** — pesanan kedaluwarsa/gagal bayar tak lagi tampil 'Menunggu pembayaran'; versi Profil dari BuildConfig (`0991adc7a`)
- 24 · **Perbaikan** — ambil ulang config gateway tiap app kembali ke depan (`16b21d314`)
- 24 · **Perbaikan** — segarkan status outlet saat resume/buka layar & guard Play Store (`81ee5f7b6`)
- 24 · **Baru** — estimasi siap, WhatsApp CS, S&K & privasi dari pengaturan (`9a08e60b3`)
- 24 · **Baru** — tampilkan & tegakkan status outlet (jam, tutup sementara, pesan terakhir) (`b30a5ef7a`)
- 24 · **Baru** — config gateway + paksa update versi minimum (versionCode 2) (`40028239c`)
- 24 · **Perbaikan** — perbaiki UI/UX Beranda-Checkout, logo header, filter Pesanan (`3683bb86d`)
- 23 · **Perbaikan** — buang data palsu sebelum dipakai pelanggan nyata (`de252ddd7`)
- 23 · **Baru** — urutkan outlet berdasarkan lokasi pelanggan (`66122877b`)
- 23 · **Perbaikan** — pelanggan terjebak saat outlet tersimpan dicabut (`e177c2e8f`)
- 21 · **Baru** — Informasi Akun bisa ubah nama & No WhatsApp (`9a70f0285`)
- 21 · **Baru** — halaman Informasi Akun (sebelumnya tombol mati) (`9a728c1a6`)
- 21 · **Baru** — hapus layar perkenalan, belum login langsung ke Masuk (`1021d71dc`)
- 21 · **Baru** — desain ulang layar Masuk gaya ilustrasi (`4ebfd7dca`)
- 14 · **Perbaikan** — audit UX Beranda -- area sentuh, tombol tambah, teks, jarak (`4b7bf10c8`)
- 14 · **Baru** — banner carousel mentok sampai tepi layar (`36a4a956c`)
- 14 · **Baru** — banner carousel selebar layar, satu komponen bersama (`2fe15b061`)
- 12 · **Baru** — buang jalur "Lihat Menu Dulu" -- katalog wajib login (`48a416627`)
- 12 · **Baru** — rangka Beranda menggantikan spinner setelah splash (`bfb32f0b9`)
- 12 · **Baru** — splash screen 3 detik dengan logo Suka Shawarma (`08a83f3e9`)
- 10 · **Perbaikan** — teks_tombol empty → button not rendered, per spec (`11a50bf83`)
- 10 · **Baru** — banner dari gateway, cabut promo hardcoded & voucher SUKABARU (`6e5ec1b0a`)
- 10 · **Baru** — DTO, klien, dan logika tujuan banner (`e0bad8ceb`)
- 07 · **Perbaikan** — pelanggan tidak bisa membayar - dua sebab, keduanya senyap (`e1c8eecb2`)
- 07 · **Perbaikan** — jangan pantau percobaan pembayaran yang sudah mati (`9c839702b`)
- 07 · **Baru** — halaman bayar Xendit bergaya merek (`81df5b639`)
- 07 · **Perbaikan** — pakai Web client ID yang benar dan hormati inset navigasi (`92aed1b99`)
- 05 · **Baru** — pembayaran, sukses, status pesanan, riwayat, dan profil (`6c28cd40d`)
- 05 · **Baru** — login Google lewat Credential Manager (`d4efb67d0`)
- 05 · **Baru** — checkout dengan validasi pra-bayar dan pemulihan keranjang (`e517a0981`)
- 05 · **Baru** — detail item dan keranjang yang bertahan lintas proses (`44a33d239`)
- 05 · **Baru** — katalog, pilih outlet, dan keadaan outlet belum buka (`17f5ae291`)
- 05 · **Perbaikan** — pakai domain gateway produksi yang sudah terverifikasi (`a5c18ee61`)
- 01 · **Perbaikan** — jangan kirim Authorization Bearer null, jujurkan komentar gateway URL (`9150f946a`)
- 01 · **Baru** — klien gateway, pemetaan galat, penyimpanan sesi terenkripsi (`afc9b13c2`)
- 01 · **Baru** — sistem desain dengan kontras warna terkunci test (`36bca54d2`)
- 01 · **Baru** — scaffold aplikasi Android pelanggan (`88573912c`)

### marcom

- 30 · **Baru** — implement analytics view, monthly recap, and ads date range tracking (`08c064ede`)
- 30 · **Baru** — add ads budget, views before/after ads tracking in content planner (`3981cba8e`)
- 29 · **Baru** — add official & region views to content planner and optimize db resilience (`bcba05aa7`)
- 29 · **Baru** — add time filtering and dynamic metric cards to payment finance and video analytics tabs (`3b86111dc`)
- 29 · **Baru** — add time filtering and dynamic metric cards to ads and paid traffic dashboard (`5c37df9b3`)
- 26 · **Perbaikan** — perbarui pnpm-lock.yaml dan tambahkan fallback install di Dockerfile (`44e98924f`)
- 26 · **Baru** — tambah field lokasi take konten di cabang outlet pada content planner (`38fcd7ae0`)
- 26 · **Baru** — pisahkan endorsement agency HDA GO dari budget KOL reguler dan tambahkan filter tipe (`3056194d4`)
- 25 · **Baru** — rename Semua Cabang (Nasional) to Official, add Official & Outlet sub-tabs, and make metric cards dynamic (`2f651852b`)
- 24 · **Perbaikan** — izinkan nilai nominal bebas pada ad spend, budget, dan rate card (`f035e1d0c`)
- 24 · **Perbaikan** — tampilkan daftar harga food apps per kanal dengan fallback channel lengkap (`ff0d91fcb`)
- 24 · **Baru** — kartu analitik dinamis mengikuti filter outlet dan tampilkan total view serta interaksi (`389404522`)
- 24 · **Baru** — urutan navigasi sidebar baru dan pemisahan akses akun melani & putri hambali (`56c863737`)
- 24 · **Baru** — clone menu pos, distribusi outlet, kategori, dan promo ke dashboard marcom (`5d573da2d`)
- 23 · **Performa** — verifikasi JWT lokal via getClaims, tanpa getUser per request (`47fa83f4d`)
- 23 · **Baru** — integrasikan hpp menu kol ke opex dan tambahkan tombol edit aksi (`a7a713541`)
- 23 · **Baru** — tambah tab & sub-menu OPEX, filter target budget bulanan, dan sembunyikan entitas non-outlet (`e5d930b9b`)
- 23 · **Perbaikan** — perbaiki pemilihan katalog menu POS untuk jatah KOL endorsement (`b258a3ea7`)
- 22 · **Baru** — tambah pagination pada tabel endorsement dan optimasi query prisma (`d397fad3d`)
- 22 · **Baru** — sidebar collapsible & closable dengan mode mini rail, tutup penuh, dan perbaikan layout (`843a05231`)
- 22 · **Baru** — tambah filter tanggal & rentang kustom pada tab jadwal operasional endorsement (`6fdfb3bb5`)
- 22 · **Baru** — integrasi video multi-platform, penataan tabel endorsement & pembersihan metrik redundan (`fa4874bcf`)
- 21 · **Perbaikan** — optimasi fetch referensi-data, instant loading skeleton, dan sub-menu sidebar selalu aktif (`2d7b6a5c0`)
- 21 · **Baru** — master tipe konten dinamis dan cross-posting multi-platform di konten planner (`0851a224c`)
- 21 · **Perbaikan** — izinkan input nominal bebas pada target alokasi budget (`5e6b49e9a`)
- 18 · **Perbaikan** — tutup seluruh drift skema DB + jaring error global agar /dashboard tak balas 500 (`6ad168b7e`)
- 18 · **Perbaikan** — add schema auto-heal for facebook_url, run prisma migrate deploy on startup, and add error boundaries (`aebf93757`)
- 17 · **Baru** — allow MARCOM role to delete records, not just ADMIN (`124e0a356`)
- 17 · **Perbaikan** — make Aksi column sticky so delete/edit stays visible on laptop widths (`eb36c5d95`)
- 17 · **Baru** — integrasi otomatis pengeluaran marketing ke OPEX mulai September 2026 (`8dde53141`)
- 16 · **Perbaikan** — unexport non-async helper cleanOutletName from server action file (`f629a3faf`)
- 16 · **Baru** — integrasi menu endorsement kol dan sinkronisasi master outlet supabase (`0a5e091a4`)
- 16 · **Baru** — migrasi alur autentikasi ke SSO app.sukashawarma.com (`40d15ccbf`)
- 16 · **Perbaikan** — add binaryTargets debian-openssl-3.0.x and use explicit prisma generate in Dockerfile (`9723899dd`)
- 16 · **Perbaikan** — set build context to apps/marcom in GitHub Actions workflow (`6b13658db`)
- 16 · **Perbaikan** — remove --ignore-scripts so Prisma engine binaries are downloaded at build time (`37d8b77f3`)
- 16 · **Perbaikan** — remove turbopack, force no-cache docker build to fix prisma module hash bug (`1c97da6ea`)
- 16 · **Perbaikan** — add serverExternalPackages for prisma in next.config.ts (`cf94d2e85`)
- 16 · **Perbaikan** — fix container start CMD to use npx next start (`1d394cf97`)
- 16 · **Perbaikan** — upgrade to node:22-slim and pin pnpm@11.3.0 for compatibility (`73c4657e5`)
- 16 · **Perbaikan** — use --ignore-scripts + manual prisma generate to fix ERR_PNPM_IGNORED_BUILDS (`1aecd440e`)
- 16 · **Perbaikan** — pin pnpm to version 9 in Dockerfile to match lockfile format (`5f4062927`)
- 16 · **Perbaikan** — pin pnpm@9 and add onlyBuiltDependencies for docker build, add top pagination bar (`59221f885`)
- 16 · **Perbaikan** — copy prisma schema before pnpm install in Dockerfile (`77150fcc5`)
- 16 · **Perbaikan** — use pnpm with lockfile in Dockerfile (`0795889a3`)
- 16 · **Baru** — add Dockerfile, cron sync route, video engagement metrics, and scraper engine (`68e3b4cfc`)

### finance

- 30 · **Baru** — tampilkan payroll HR di card gaji & buku kas dengan badge draft/finalisasi (`c80e5a2b9`)
- 29 · **Performa** — throttle laporan, paging lengkap rekap & kandidat wajah (`e9d071dec`)
- 29 · **Baru** — enhance EOM kasir excel export and mass HPP cutoff detection (`d1bff64ab`)
- 28 · **Perbaikan** — filter out soft-deleted petty cash expenses in PettyCashExpensesTab (`dd64b5de9`)
- 28 · **Baru** — implement opex exemptions, excel export, and eom closing pdf updates (`f0df45f11`)
- 28 · **Perbaikan** — fallback array kosong pada flags export EOM PDF (`e0687ddb5`)
- 26 · **Performa** — authz.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`0a56815f2`)
- 26 · **Baru** — EOM Kasir — setoran terkonfirmasi Admin Finance tampil sebagai sudah disetor (`225a26d4f`)
- 26 · **Baru** — PDF EOM Kasir — logo channel & divider antar channel (`029323231`)
- 26 · **Baru** — PDF EOM Kasir — laporan per outlet, internal & mitra dipisah (`40154b10a`)
- 26 · **Baru** — EOM — halaman ringkasan, rincian lengkap di PDF (`bda00e693`)
- 26 · **Baru** — EOM tahap 1 — tab Kasir & Kas Toko dan OPEX dari data asli (`88b6caff6`)
- 26 · **Perbaikan** — setoran transfer bank tak pernah bisa tersimpan (`f9fcad852`)
- 26 · **Perbaikan** — gunakan 100% data real server-side untuk shift kasir, petty cash, dan pejabat penandatangan PDF EOM (`35745cf36`)
- 26 · **Baru** — integrasikan modul EOM closing kasir dengan live database Supabase (`0acc6846e`)
- 26 · **Baru** — tambahkan laporan audit per-outlet di PDF EOM closing kasir & aksi unduh per cabang (`d9c4fc6f4`)
- 26 · **Baru** — finalisasi PO sisa tanpa stok semu, tombol pembatalan PO, dan export EOM closing (`e48c92fde`)
- 26 · **Baru** — berikan akses app finance untuk role developer dan perbarui satelit EOM closing (`55bd744ef`)
- 25 · **Baru** — laporan HPP memakai HPP yang berlaku pada tanggal order (`9506f1d25`)
- 23 · **Performa** — debounce realtime 1 dtk dan batasi resync reconnect sekali per menit (`e722aaa7f`)
- 23 · **Performa** — badge sidebar pakai query count-only (`b3faa6c4d`)
- 23 · **Performa** — hook hitung PO pending count-only untuk badge (`ef64880f5`)
- 23 · **Performa** — hook hitung petty cash count-only untuk badge (`7576284ef`)
- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`657f1c8d3`)
- 23 · **Baru** — tambahkan tombol dan modal edit di kolom aksi opex (`9b1bff679`)
- 23 · **Perbaikan** — samakan logika Rangkuman Penjualan dengan admin-dashboard (`418a7e2da`)
- 22 · **Perbaikan** — tangani error Server Action getExpenses dan tampilkan pesan error di UI buku-kas (`2c0c2122c`)
- 21 · **Baru** — sort OPEX PDF report items by outlet and chronological date (`9b944b9a4`)
- 21 · **Perbaikan** — group outlet selector, date presets, and custom datepicker compactly without gap (`3f496fe42`)
- 21 · **Perbaikan** — optimize responsive breakpoints for laptop view and prevent data clipping in buku-kas (`b7d99750f`)
- 21 · **Perbaikan** — remove subtitle DOKUMEN RESMI KAS & BANK from header in OPEX PDF export (`52b198543`)
- 21 · **Perbaikan** — merge total row label across columns 0 to 4 in OPEX PDF export (`8414b4bb6`)
- 21 · **Perbaikan** — revise OPEX PDF export to portrait, fix logo aspect ratio, rename to Suka Shawarma, simplify columns (`d39f7d5db`)
- 21 · **Baru** — update modal opex, invoice proof upload, and export PDF with signatures (`442eb48f0`)
- 21 · **Perbaikan** — sembunyikan outlet non-fisik (gudang, global, shopee, dll) dari dropdown setoran (`4dd4bc066`)
- 21 · **Baru** — sederhanakan alur setoran (transfer vs langsung) dan hapus transfer kas (`081ecf923`)
- 15 · **Perbaikan** — tambah fallback service role key agar Server Actions tidak gagal di produksi (`915d033d6`)
- 10 · **Baru** — add guardrails for office expenses and auto-settlement reconciliation (`84536a49b`)
- 09 · **Perbaikan** — satukan kosakata payment_status & pulihkan alur pelunasan PO (`e7930f2bc`)
- 07 · **Perbaikan** — support Kantor Pusat UUID in PUSAT filter and accurately scope pusat salary (`84b32a60c`)
- 01 · **Baru** — add 'Semua Outlet (Khusus Cabang)' filter option and hide non-physical/test outlets from dropdown (`8a850c50f`)
- 01 · **Perbaikan** — apply COGS calculation fix to finance app POS report (`cf75aa8cc`)
- 01 · **Perbaikan** — dynamically import jspdf and jspdf-autotable to fix Turbopack build error (`079685465`)
- 01 · **Baru** — display pure OPEX expenses without petty cash/topup mixing in Buku Kas (`eaf1252bd`)
- 01 · **Baru** — add payment details tracking and XLS export to PO (`da2f559fa`)

### HR

- 30 · **Baru** — foto barang di dialog tindak lanjut Pengingat Aset (`4370a55cd`)
- 30 · **Baru** — ubah label outlet Rendy Irawan menjadi Kantor Pusat di dashboard HR (`9bea40c50`)
- 29 · **Perbaikan** — logo sidebar tidak termuat (`3947a739b`)
- 29 · **Baru** — HR boleh menyetujui ceklist harian AM (`6314e27be`)
- 29 · **Baru** — outlet switcher di halaman Ceklist Harian AM (`55807f22a`)
- 29 · **Baru** — konfirmasi ke Area Manager via WhatsApp sebelum tindak lanjut aset rusak (`19d5e07a8`)
- 29 · **Baru** — pengingat aset outlet + push HR untuk inventaris & ceklist AM (`1606bff9f`)
- 29 · **Baru** — menu monitoring laporan inventaris outlet (`9e28c07d5`)
- 29 · **Baru** — add waha anti-spam safeguards, test messaging, and session management (`1d2256bb4`)
- 29 · **Baru** — Minggu & tanggal merah hanya libur untuk role kantor (`ca190281c`)
- 29 · **Baru** — status izin/sakit/cuti & alfa otomatis, export Excel berwarna, kelola hari libur (`31f1d1d7f`)
- 29 · **Perbaikan** — saring kru reguler dari halaman onboarding & training (`310496202`)
- 29 · **Perbaikan** — absensi lengkap + query terpaginasi di database, tutup kebocoran data karyawan (`b629435c7`)
- 29 · **Baru** — cari nama/username, tombol Hari ini, dan kalender custom di Absensi & Log Foto (`ce318bb0b`)
- 29 · **Perbaikan** — tampilkan kembali role developer di dashboard HR (`46f92fcbc`)
- 28 · **Perbaikan** — hide owner, superadmin, admin dummy, and shared department accounts from HR dashboard (`1f3d8f986`)
- 28 · **Baru** — hide bot ai, kiosk, mitra owner, and testing accounts from HR dashboard (`f4046b9df`)
- 28 · **Baru** — standarisasi custom Select dropdown dengan searchbar dan badge All outlet (`92067552e`)
- 28 · **Baru** — tampilkan role developer dan semua kategori user di database staf (`580a6ea26`)
- 26 · **Performa** — authz.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`8a7716cd2`)
- 26 · **Performa** — app/layout.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`93eb1872f`)
- 26 · **Baru** — implementasi prorata bonus kru backup multi-outlet dan migrasi kehadiran (`0d768e50b`)
- 22 · **Baru** — add perizinan separation, crew trainee sub-role, and 3-month sp escalation logic (`c0af5fea8`)
- 21 · **Baru** — implementasi sub-role crew backup, onboarding 2 tahap, lock manager kantor pusat, dan optimasi tampilan tabel & form staf (`bd5120e50`)
- 21 · **Baru** — filter dan badge kategori akun staff (karyawan, bot, kiosk, mitra) (`ef4bf5342`)
- 21 · **Perbaikan** — tangani error Server Actions di production dan sinkronisasi form staff (`4dfd133b7`)
- 18 · **Perbaikan** — validasi NIK/NIP unik real-time, sanitasi nilai kosong, dan penanganan constraint outlet_staff_nik_key (`eaa6d7070`)
- 12 · **Baru** — implement complete HR suite (contracts, discipline, roster, performance, salary slips, WAHA integration) (`d39eac0d0`)
- 07 · **Baru** — implement revised salary components and financial fields (`1af2c9105`)
- 01 · **Baru** — hide developer, devai bot, and testing dummy accounts across all HR dashboard modules (`2ddd38f99`)
- 01 · **Baru** — integrate sales bonus auto calculation into payroll and add crew-bonus report page (`77663ca42`)
- 01 · **Perbaikan** — resolve selfie public url properly in useAttendance hook (`a0fc4f7e1`)

### pos-kasir

- 29 · **Performa** — kurangi query gerbang kasir, papan order, histori & polling (`5acd19cee`)
- 28 · **Baru** — crew di Kantor Pusat tidak membuka kasir (`f79e64702`)
- 26 · **Performa** — peringatan stok mendengar sinyal stok_berubah (`117735454`)
- 26 · **Performa** — authz.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`642447b90`)
- 26 · **Performa** — recommendations/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`3e12ed6d8`)
- 26 · **Performa** — app/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`df94fda3c`)
- 26 · **Performa** — [id]/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`f931fcfa9`)
- 26 · **Performa** — kasir/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`ab886e877`)
- 26 · **Performa** — menu/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`c4272e7fb`)
- 26 · **Performa** — users/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`9b9817553`)
- 26 · **Performa** — [id]/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`dc1107bdb`)
- 26 · **Performa** — settings/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`7ff0c20ff`)
- 26 · **Performa** — walk-in/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`ba1db6781`)
- 26 · **Performa** — update-status-internal/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`91d2098de`)
- 26 · **Performa** — offline-ingest/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`abc5a6726`)
- 26 · **Performa** — manual/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`acb874dc3`)
- 26 · **Performa** — checkout/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`32128e7d9`)
- 26 · **Performa** — guides/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`91d324635`)
- 25 · **Perbaikan** — izinkan role staf cabang (leader/spv/admin) kelola kiosk accounts dan qr login (`8795d3810`)
- 23 · **Performa** — polling shift blocker 120 dtk, jeda saat tab tersembunyi (`f15c38cda`)
- 23 · **Performa** — polling halaman shift 120 dtk, jeda saat tab tersembunyi (`8b550a8aa`)
- 23 · **Perbaikan** — ganti cache staff tanpa tanda tangan dengan cookie gerbang HMAC (`917d1c4e0`)
- 22 · **Perbaikan** — hapus badge Sisa Shawarma dan halaman Info Porsi (`cfd80991a`)
- 21 · **Perbaikan** — hentikan cron kalau anti-join order gagal (`e2483f143`)
- 21 · **Perbaikan** — upsert ON CONFLICT external_order_id saat tarik order online (`29c212fac`)
- 16 · **Baru** — jadikan tab endorsement selalu tampil, dukung jadwal mendatang, dan siapkan workflow deploy coolify (`01eb0358e`)
- 12 · **Perbaikan** — throttle realtime presence tracking to prevent rate limit exceeded (`c2d0e39a4`)
- 08 · **Baru** — 8 kategori petty cash untuk crew (`1a3348473`)
- 08 · **Perbaikan** — patch shift closing query, offline ingest deduplication & audit ghost orders cleanup (`19d41a53b`)
- 04 · **Perbaikan** — isi menu_item_id pada order dari web, jangan hardcode NULL (`3b8bf556b`)

### inventori

- 26 · **Performa** — submit/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`be3b7f03e`)
- 26 · **Performa** — photo/route.ts verifikasi sesi lokal tanpa GET /auth/v1/user (`4867208aa`)
- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`f4a1190f0`)
- 03 · **Perbaikan** — lewati optimasi sharp untuk foto yang sudah WebP (`60b325547`)
- 03 · **Performa** — autosave hanya menulis foto yang berubah (`a5af5a418`)
- 03 · **Perbaikan** — submit tidak lagi menumpuk 87 foto dalam satu request (`db9be841a`)
- 03 · **Performa** — kompresi foto di browser sebelum diunggah (`0db8a224b`)
- 02 · **Baru** — tampilkan kolom Kondisi di tabel laporan admin (`73f1fa162`)
- 02 · **Baru** — show input and last-edit time on report cards (`5184b6df6`)
- 02 · **Perbaikan** — stop empty local drafts from masking saved inventory (`7887c374c`)
- 02 · **Perbaikan** — search edit items across all areas (`0820d13c5`)
- 02 · **Baru** — add item search on edit page (`624ef1ecc`)
- 02 · **Baru** — beri regional manager akses hasil sidak (`79078c074`)
- 02 · **Baru** — allow regional managers to view reports (`e7ad32c4d`)
- 01 · **Baru** — add responsive inventory form stepper (`c2b6add18`)
- 01 · **Perbaikan** — add outlet report detail route (`2e1f0e7ef`)
- 01 · **Perbaikan** — use built-in admin sidebar emblem (`40bf0bc15`)
- 01 · **Perbaikan** — match admin dashboard navigation (`22d05892c`)
- 01 · **Perbaikan** — give admin report cards more room (`3d69de55d`)
- 01 · **Perbaikan** — keep admin out of AM entry page (`d0e76493d`)
- 01 · **Baru** — show completed inventory inspections (`9cb0dc793`)

### mitra

- 28 · **Perbaikan** — pisah outlet Sawangan internal dan Mitra Sawangan DTC beserta data operasionalnya (`e9cd655b5`)
- 26 · **Perbaikan** — cutoff date transisi kemitraan Sawangan per 26 Sept 2026 (`37ab61f7a`)
- 25 · **Performa** — optimasi query get_mitra_orders_summary dan perjelas label konsolidasi PnL (`7680e1720`)
- 14 · **Perbaikan** — matikan penimpaan omzet TikTok GO dari platform_settlements (`dac015b32`)
- 10 · **Perbaikan** — synchronize closing OPEX and standard Gross Profit math, format CSV export, and remove dead duplicate view (`e92f7789c`)
- 10 · **Baru** — refine BEP real profit calculation and test suite setup (`16ba83d0c`)
- 10 · **Baru** — add mitra_profiles to accessible_outlet_ids, fix waste isolation, and add PnL export (`c51d6cc5e`)
- 10 · **Perbaikan** — refine consolidated net profit and mitra share rounding for august closing (`3319791c9`)
- 10 · **Perbaikan** — synchronize august 2026 waste and PnL with latest excel (final bange banget) (`16915186f`)
- 10 · **Baru** — sync august 2026 pnl and roi with audited final excel (`0c3277810`)
- 10 · **Perbaikan** — cegah double counting opex kas kecil dan integrasikan waste sistem ke dashboard mitra (`68d318973`)
- 07 · **Perbaikan** — perjelas label kolom bagi hasil historis di form investasi (`91253b25f`)
- 07 · **Perbaikan** — benahi kebijakan bagi hasil, BEP, dan paginasi OPEX di dashboard mitra (`3287a8cef`)
- 04 · **Perbaikan** — HPP dicari lewat nama menu saat order_items.menu_item_id kosong (`d0440bfd5`)
- 04 · **Performa** — optimize kemitraan dashboard queries, parallelize fetches, and eliminate redundant order pagination (`3e0b1e5c1`)
- 04 · **Baru** — implement adaptive BEP profit sharing and management fee for September 2026 (`407749adf`)
- 03 · **Perbaikan** — samakan acuan Omzet Kotor dashboard mitra dengan dashboard Owner (`f5a155223`)
- 03 · **Perbaikan** — pisahkan order TikTok GO dari FoodApps dan update label card (`646f78ba6`)

### app-retail

- 24 · **Baru** — tabel pengaman operasional + trigger antrean refund (`35ccfc49a`)
- 23 · **Baru** — go-live 21 outlet di aplikasi pelanggan (`29309cc3b`)
- 14 · **Baru** — splash aplikasi pelanggan bisa diganti dari admin dashboard (`579e83728`)
- 10 · **Perbaikan** — tandai menu berlingkup & habis, jelaskan toggle, komentar nav (`4cae34d2a`)
- 10 · **Perbaikan** — angka yang jujur — hitungan gagal, marketplace, menu berlingkup (`037c06941`)
- 10 · **Perbaikan** — bucket foto & tulisan yang gagal senyap (`60b943942`)
- 10 · **Baru** — halaman Outlet Aplikasi dengan konfirmasi menyalakan & tanda kesiapan (`bff28cf15`)
- 09 · **Perbaikan** — panel edit - kolom harga kosong, toggle tayang, galat unggah (`659825a30`)
- 09 · **Baru** — panel edit menu - tayang, harga aplikasi, deskripsi, foto (`035507f35`)
- 09 · **Baru** — tabel menu aplikasi dengan penyaring tayang & peringatan cakupan (`bfd62752d`)
- 09 · **Baru** — server action - toggle tayang, simpan detail menu, toggle outlet (`b5583679c`)
- 09 · **Perbaikan** — bedakan query gagal dari nol sungguhan di Ringkasan (`c5301f5b9`)
- 09 · **Baru** — halaman Ringkasan - menu tayang, outlet melayani, pesanan hari ini (`b252421d8`)
- 09 · **Baru** — grup nav App Retail + tiga rute (`acbf296fc`)
- 09 · **Baru** — periksaKesiapanOutlet - tandai outlet menyala tanpa menu atau tanpa is_active (`2fd36dde6`)
- 09 · **Baru** — gabungHargaChannel - sisipkan harga aplikasi tanpa merusak kanal lain (`e8a0f9cda`)

### auth

- 28 · **Baru** — gerbang app membatasi staf pusat dan crew di Kantor Pusat (`e98fa3f97`)
- 28 · **Baru** — ekspor aturan Kantor Pusat (`498c510c8`)
- 28 · **Baru** — matriks akses app memperhitungkan lokasi Kantor Pusat (`a1a555583`)
- 28 · **Baru** — aturan app terbatas untuk staf pusat dan crew di Kantor Pusat (`8f6d9fba8`)
- 28 · **Baru** — ubah format password sementara jadi 6 digit angka random dan domain pseudo-email ke @ss.com (`ff6f88cbe`)
- 28 · **Baru** — admin boleh membuka app absensi (`8f7ca7478`)
- 26 · **Performa** — getVerifiedUserId, verifikasi sesi lokal tanpa GET /auth/v1/user (`64003836a`)
- 26 · **Baru** — role developer = superuser, akses semua app & fitur (`0c7cbf460`)
- 23 · **Performa** — cache hasil gerbang enforceAppAccess di cookie bertanda tangan (`b7c1692d1`)
- 23 · **Baru** — ekspor helper cookie gerbang dan hari WIB (`6a331f518`)
- 23 · **Perbaikan** — override outlet BKO pakai hari WIB dan query paralel (`2e524dd74`)
- 23 · **Baru** — cookie cache gerbang staff bertanda tangan HMAC (`2994101dd`)
- 23 · **Performa** — verifikasi JWT ES256 lokal via JWKS, tanpa getUser per request (`8ca1a6272`)
- 23 · **Baru** — helper batas hari kalender Asia/Jakarta (`2ecefc07c`)
- 14 · **Perbaikan** — fallback ke getUser saat JWT expired dan beri akses stok ke role developer (`2a1b10ce3`)

### profit

- 30 · **Baru** — add detail breakdown modals for PnL cards and channel brand logos (`5647234b2`)
- 30 · **Perbaikan** — sinkronisasi potongan diskon merchant food apps di laba rugi dan rpc (`36de9a901`)
- 28 · **Perbaikan** — tangani cutoff dates objek investasi mitra dan cegah error slice pada laba rugi internal (`a0e612b63`)
- 18 · **Perbaikan** — tutup identitas all = internal + mitra, fee & margin keluar dari Omzet Kotor (`901af1d3d`)
- 18 · **Perbaikan** — hilangkan pemilih outlet di Laba Rugi Global, paksa seluruh outlet (`bfe1a7863`)
- 18 · **Perbaikan** — kenali outlet mitra lewat outlets.type, satukan aturannya jadi satu fungsi (`e881792ca`)
- 18 · **Perbaikan** — margin pasokan bahan mitra dihitung dari HPP dasar, bukan dari HPP ber-markup (`b9a211fb0`)
- 18 · **Baru** — integrasi pendapatan management fee 3% dan margin pasokan bahan 10% kemitraan pada laba rugi global (`c04729a52`)
- 16 · **Baru** — tambahkan rincian per channel untuk omzet kotor dan potongan merchant (`5048cbc14`)
- 16 · **Perbaikan** — perjelas label durasi alokasi prorata opex agar tidak rancu (`e09ef0913`)
- 10 · **Perbaikan** — clean Joint Expense label to remove parenthetical notes (`491a6b274`)
- 01 · **Perbaikan** — force all channels filter and hide channel select dropdown in Profit page (`6e15e453c`)

### manager

- 29 · **Performa** — angka owner tak terpotong, badge approval hemat, throttle tim (`a086cb3cb`)
- 25 · **Baru** — ceklist harian area manager versi web (`b6d2bd15e`)
- 23 · **Performa** — polling petty cash 60 dtk, jeda saat tab tersembunyi (`4e1f3243d`)
- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`bae2bb8bf`)
- 09 · **Baru** — filter outlet untuk area manager dan regional manager (`d4bf208fa`)
- 03 · **Perbaikan** — align Dockerfile with Coolify monorepo runner pattern (`d484100c9`)
- 03 · **Baru** — tambah modul monitoring dan approval waste stok (`e669a624f`)
- 03 · **Perbaikan** — align omzet calculation with POS kasir using net total_amount (`c76fc1782`)
- 01 · **Baru** — preview sidak photos in modal (`70515f26a`)
- 01 · **Perbaikan** — resolve design system imports in production (`7993bcfba`)
- 01 · **Baru** — add inventory inspection checklist (`6575d38c7`)

### portal

- 28 · **Baru** — launcher hanya menampilkan app terbatas di Kantor Pusat (`ddc35e20c`)
- 26 · **Performa** — launcher/page.tsx verifikasi sesi lokal tanpa GET /auth/v1/user (`beeeef8a3`)
- 25 · **Perbaikan** — loop redirect / <-> /launcher saat sesi dicabut di server (`3a8338782`)
- 25 · **Perbaikan** — launcher 500 setelah logout — cookie write di Server Component (`e9d743ca8`)
- 24 · **Perbaikan** — tile Suka Review — kode bypass terpisah admin/owner, route baru (`f3ccb9d53`)
- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`e7de82225`)
- 23 · **Perbaikan** — re-declare REVIEW_BYPASS_CODE di stage runner Dockerfile (`7ee427215`)
- 23 · **Baru** — tile Suka Review pakai link bypass otomatis (`af5c10b11`)
- 21 · **Baru** — tambah tombol Suka Review khusus admin dan owner (`8c91efcc2`)
- 15 · **Perbaikan** — sesuaikan launcher untuk role purchasing langsung ke dashboard pembelian (`8e63cef69`)

### distribusi

- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`0c4d4581f`)
- 21 · **Baru** — badge & banner informasi auto-verifikasi sistem pada surat jalan (`9d5f22c44`)
- 16 · **Perbaikan** — gerbang terima PO + perbaiki default state yang menolkan qty (`d73ba51a0`)
- 14 · **Baru** — label vendor untuk bahan yang dipecah vendor di verifikasi terima (`37c08618d`)
- 12 · **Baru** — pemilihan vendor pada item surat jalan multi-vendor (`2728b842f`)
- 12 · **Baru** — pilih vendor per bahan di form surat jalan (`8d17bb6dc`)
- 08 · **Baru** — proteksi kode verifikasi surat jalan draft dan pengamanan alur verifikasi (`2e66a99e3`)
- 07 · **Baru** — tambahkan filter tanggal custom pada dashboard dan daftar surat jalan (`3103b4adb`)
- 05 · **Baru** — tambahkan action batalkan PO status draft untuk kitchen, purchasing dan admin (`5936ffdce`)

### hpp

- 28 · **Perbaikan** — HPP SS Online hanya untuk marketplace, paket mitra markup sekali (`0a3414023`)
- 25 · **Performa** — lepas search_path menu_hpp_pada agar bisa di-inline + kunci baris di ubah_hpp_menu (`9cc38712f`)
- 25 · **Perbaikan** — normalisasi perbandingan hpp_override & tolak nilai non-angka di ResepEditor (`d981347fa`)
- 25 · **Baru** — layar HPP menyimpan lewat ubah_hpp_menu dengan tanggal berlaku (`905b40122`)
- 25 · **Baru** — helper TS riwayat HPP per tanggal + batas tanggal berlaku (`c79cc569a`)
- 25 · **Perbaikan** — jadikan prosedur baseline owner per-periode skrip terkomit, luruskan komentar (`015048520`)
- 03 · **Perbaikan** — catat rumus kemasan_qty ke migration agar tak hilang lagi (`4b51ff5cc`)

### monitoring

- 23 · **Performa** — kecualikan aset statis dari matcher proxy (`7948991ff`)
- 22 · **Baru** — hapus fitur live camera monitoring (LiveKit) (`7b0da9fa5`)
- 15 · **Perbaikan** — perbaiki rute OSRM palsu, deteksi diam, dan sinkronisasi pin peta live (`82e20b321`)
- 14 · **Baru** — akurasi rute jalan nyata (road-snapping) & polling realtime trail (`eeddb8c73`)
- 05 · **Perbaikan** — logout jangan mengarah ke IP LAN (`6f542d782`)
- 02 · **Perbaikan** — matikan adaptiveStream & dynacast di viewer kamera (`3d76f9406`)
- 01 · **Baru** — add push-to-talk intercom and staff map (`2ac84ea80`)

### katalog-vendor

- 09 · **Baru** — isi harga FOIL kedua vendor, ukuran roll berbeda (`17d8952c3`)
- 09 · **Perbaikan** — selaraskan satuan beli dengan satuan_po + dokumen master v1.4 (`a9c99a219`)
- 09 · **Perbaikan** — satuan beli FOIL jadi roll, sesuai satuan PO (`b2b63f6aa`)
- 09 · **Perbaikan** — perbaiki 5 temuan review sebelum merge tahap 2 (`c41239c13`)
- 09 · **Perbaikan** — form tak boleh tertutup diam-diam saat gagal simpan + cegah nilai basi (`1c3290068`)
- 08 · **Perbaikan** — saring bahan nonaktif dari seed katalog + tutup dokumentasi faktor_po basi (`689fb0082`)

### opex

- 30 · **Baru** — sinkronisasi realtime, filter kategori, dan prorata gaji dinamis di finance & admin (`2dedea7f3`)
- 30 · **Perbaikan** — sinkronisasi 100% tampilan dan logika OPEX Admin Dashboard dengan Finance (`6b614f822`)
- 28 · **Perbaikan** — kas kecil hanya dilewati bila outlet-bulan punya rangkuman OPEX (`934524aab`)
- 28 · **Perbaikan** — blokir prorata rollover dan input pengeluaran untuk outlet nonaktif (`8361c4812`)
- 10 · **Perbaikan** — allocate gaji staff kantor to internal outlets only and exclude from mitra (`a690ff406`)
- 10 · **Baru** — sync and allocate august 2026 opex to respective outlets (`2601d2f8d`)

### realtime

- 26 · **Baru** — ekspor hub sinyal dan useSignalInvalidate (`da36bbcc2`)
- 26 · **Baru** — useSignalInvalidate untuk sinyal dari database (`97f23bcad`)
- 26 · **Baru** — hub sinyal broadcast privat yang dibagi antar-komponen (`f9a2738ac`)
- 25 · **Performa** — redam badai refetch saat channel putus-sambung (`17fd90363`)
- 23 · **Performa** — opsi batas frekuensi sinkron ulang saat reconnect (`bef87709f`)

### reports

- 29 · **Perbaikan** — include food app cashier promo deductions in pos report KPI and cards (`1652a0f25`)
- 10 · **Perbaikan** — exclude TikTok Go from Semua Food Apps filter (`c56fa00f7`)
- 04 · **Baru** — kartu Subsidi Platform + benahi label potongan yang menyesatkan (`663295100`)
- 04 · **Perbaikan** — kecualikan baris SS Online dari rumus potongan berbasis item (`62a474540`)
- 03 · **Perbaikan** — buat label kartu potongan dinamis untuk POS Kasir Internal (`1e7a3f06f`)

### ci

- 12 · **Perbaikan** — align internal Next dependencies (`395517c8a`)
- 12 · **Perbaikan** — use .com domain for automated smoke test health probe (`c18e35648`)
- 12 · **Perbaikan** — use correct Supabase URL and anon key in build args (`e134c2aee`)
- 12 · **Perbaikan** — lowercase GHCR image name and fix webhook conditional syntax (`613965018`)

### sukashawarma

- 22 · **Baru** — kontak resmi footer & tile peta OpenStreetMap (`d5b828c9a`)
- 16 · **Baru** — kartu keranjang melayang, motif batik & revisi copy Paket (`bf39cb53a`)
- 15 · **Baru** — bebaskan jumlah order Big Order, diskon hanya berlaku 50+ pcs (`7e9dbcfc2`)
- 15 · **Baru** — tambah halaman Paket Acara dengan keranjang & harga menu (`11934afab`)

### build

- 26 · **Perbaikan** — pulihkan yarn.lock — entri @tiptap hilang bikin dua versi @tiptap/core (`7876eb90d`)
- 22 · **Perbaikan** — @suka/cache bisa di-build di Docker stok & pos-kasir (`5d8b2ea03`)
- 03 · **Perbaikan** — pulihkan yarn.lock dan package.json agar frozen-lockfile valid di Coolify (`a508030a6`)

### customer-ios-app

- 22 · **Baru** — pasang iOS client ID Google + log diagnostik klaim token (`f4e3937c3`)
- 22 · **Perbaikan** — bilah status cokelat dengan ikon putih di semua layar (`4c8a654db`)
- 22 · **Baru** — aplikasi pelanggan versi iOS (SwiftUI), clone customer-app (`621873f1f`)

### gateway

- 10 · **Baru** — endpoint GET /api/v1/banners (`ac7fcfd5c`)
- 10 · **Baru** — fungsi murni pemetaan & pemilihan banner (`ca5439558`)
- 10 · **Perbaikan** — tipe klien retail di insertCustomerNotification (`3eb7a1748`)

### laporan

- 23 · **Perbaikan** — total ekspor PDF/CSV/Excel sama dengan kartu Gross Revenue (`ba18900ff`)
- 14 · **Baru** — kartu settlement SS Online muncul saat settlement diunggah, sama seperti TikTok GO (`6dab78886`)
- 14 · **Perbaikan** — kartu settlement hanya tampil bila ada data settlement yang diunggah (`552fa0a51`)

### attendance

- 18 · **Perbaikan** — add driver shift 3 support to submit_attendance rpc (`e351f6aaa`)
- 12 · **Baru** — unify native attendance reporting (`58d6f7203`)

### banner

- 12 · **Baru** — kompres gambar otomatis sebelum diunggah (`a568b3a26`)
- 12 · **Baru** — bucket app-banners + samakan gambar cadangan menu tanpa foto (`e04246c1e`)

### bom

- 14 · **Baru** — link 11 resep Online ke menu_item_ref (`cebebc754`)
- 14 · **Baru** — update gramasi racik per GRAMASI RACIK SS.xlsx 14-Sep-2026 (`df982b822`)

### cache

- 25 · **Performa** — migrasi ledger cache ke rpc ledger_transaksi_page dan update test (`6bd7f548a`)
- 22 · **Baru** — implementasi tier-caching Redis @suka/cache, smart caching ledger, pull-to-refresh fast-path, dan composite index (`87ca29dc3`)

### dashboard

- 20 · **Performa** — optimize get_owner_dashboard_summary to prevent statement timeout (`3960f0661`)
- 12 · **Perbaikan** — bust Next.js server cache and browser period cache on refresh (`f18523661`)

### endorsements

- 22 · **Perbaikan** — tidy table layout with fixed proportions, centered status, and modern badges (`f48a77b1d`)
- 18 · **Baru** — support 5 platforms scraping, 5 apps KOL profile info, and transfer date management (`72ec6bf7a`)

### functions

- 28 · **Baru** — kirim-push-update untuk rilis SUKA Kerja Superapps (`582f438b9`)
- 10 · **Baru** — send-chat-push, push chat hanya ke perangkat superapp (`823ef86c8`)

### owner-dashboard

- 28 · **Perbaikan** — OPEX Ringkasan Bisnis diselaraskan dengan halaman Profit (`ead57fea3`)
- 23 · **Performa** — kecualikan aset statis dari matcher middleware (`38ca9ef02`)

### payroll

- 30 · **Perbaikan** — preserve developer staff salaries to maintain 214m gapok and 89 staff count (`88f2a8f4d`)
- 30 · **Baru** — tambah fitur Sync Gaji dari DB untuk update basic_salary yang masih Rp 0 (`d3d6aa2a1`)

### permintaan

- 12 · **Perbaikan** — teruskan targetQty ke PilihVendorBahan dan cegah Next.js memaskir pesan error server action (`0dcf0c33e`)
- 03 · **Perbaikan** — allow crew to request BAWANG by exempting it from BUMBU filter (`3a204fe69`)

### purchasing

- 24 · **Baru** — konsolidasi alur PO ke finance dan proteksi aksi role purchasing (`e7e649853`)
- 03 · **Baru** — pisahkan kategori ASET & PERLENGKAPAN dari alur permintaan bahan outlet (`1690336a0`)

### resep

- 16 · **Perbaikan** — ubah porsi Extra Kentang menjadi 50g per konfirmasi owner (`c064674dc`)
- 14 · **Baru** — tambah kategori E-Commerce di Resep & HPP (`14b82c295`)

### security

- 22 · **Perbaikan** — buang fallback service role key literal di finance & marcom (`566881205`)
- 14 · **Perbaikan** — buang VALIDATION_API_KEY yang ditanam di script uji (`7cb66e733`)

### test

- 12 · **Perbaikan** — jangan tulis kolom generated selisih di fixture t4 (`29fe048dd`)
- 12 · **Perbaikan** — resolve appDir path in navConfig test for monorepo CI (`6bd0de467`)

### ux

- 17 · **Perbaikan** — ensure endorsement schedule and detail modals are scrollable on laptops (`d183125d3`)
- 17 · **Baru** — optimize responsive breakpoints and table ergonomics for laptop viewports (`f8834c597`)

### access

- 17 · **Perbaikan** — batasi scope outlet area manager, perbaiki RLS staff location, dan hindari integer overflow order void (`fe6f2c9eb`)

### app

- 09 · **Perbaikan** — samakan jendela tunggu bayar dengan umur QR (5 -> 15 menit) (`8122a87b2`)

### app-retail-banner

- 10 · **Perbaikan** — final review fixes — 5 findings (`c9aeb6a0d`)

### bahan-baku

- 23 · **Perbaikan** — harga bahan baru tak lagi hilang + tutup jalur tulis tanpa penjaga (`a1db5a857`)

### data

- 10 · **Perbaikan** — ralat waste SAPI Empang 1504 -> 1,5 Blok + netralkan koreksi ganda (`80834b9ef`)

### deps

- 30 · **Perbaikan** — pulihkan yarn.lock yang rusak — semua build yarn gagal (`91c43312f`)

### design-system

- 29 · **Perbaikan** — kursor CurrencyInput tidak lompat ke akhir saat edit (`ec53cfa64`)

### expenses

- 10 · **Baru** — support joint_expense category in finance and profit views (`087d5b241`)

### hrpayroll

- 30 · **Perbaikan** — filter non-employee test/bot accounts to show real employee count (`64e174160`)

### kanal

- 09 · **Baru** — APLIKASI jadi channel penuh - filter, harga sendiri, grup laporan (`cce08d09e`)

### lintas-app

- 08 · **Perbaikan** — kecualikan outlet tes dari daftar outlet sisi klien (`a37cba972`)

### menu

- 12 · **Perbaikan** — kirim available_outlets ke Order-Online saat sinkronisasi (`c45abf70b`)

### nav

- 05 · **Baru** — tentukan tab bottom-nav secara eksplisit (`12bdb0cbe`)

### orders

- 22 · **Perbaikan** — alokasikan ulang order_number saat created_at pindah tanggal bisnis (`03702989e`)

### outlets

- 14 · **Perbaikan** — match secondary order-online outlets by pos_outlet_id or id (`237a50a8a`)

### owner

- 25 · **Baru** — implementasi EOM Closing HUB multi-app dan export konsolidasi (`54c1a8d6a`)

### petty-cash

- 12 · **Baru** — default note 'Penyesuaian' di admin dan sinkronisasi saldo shift di pos-kasir (`0c72b5c15`)

### po

- 02 · **Perbaikan** — fix invoice photo preview and add paid_amount column to purchase_order (`37f05c774`)

### promo

- 21 · **Baru** — pengecualian menu pada Promo Semua Menu (admin-dashboard, pos-kasir) (`ee9c76ff4`)

### rekap-bulanan

- 28 · **Perbaikan** — HPP per kanal dikelompokkan dengan kunci yang sama seperti omzet (`3696e6079`)

### retail

- 01 · **Baru** — migration aditif untuk SukaShawarma APP tahap 1 (`e02e6a733`)

### sales-board

- 05 · **Baru** — implement sales performance dashboard with kiosk bento layout (`eaa19a220`)

### sidak

- 02 · **Perbaikan** — label condition statuses as baik or rusak (`4b8570bd2`)

### turbopack

- 01 · **Perbaikan** — configure outputFileTracingRoot and turbopack root for HR, finance, manager and fix attendance staff lookup (`536bc6e3b`)

### waterfall-review

- 09 · **Perbaikan** — fix wave dari whole-branch review final (`6771d4af6`)

### Umum

- 15 · **Perbaikan** — auth access matrix, login email resolution, and AuthGuard redirect fix (`9acdff4af`)
- 12 · **Baru** — update void self-approval, camera retry, and pos checkout validation (`ae8d03cae`)
- 07 · **Baru** — QRIS digambar di dalam aplikasi, bukan di halaman Xendit (`cb038fe7e`)
- 07 · **Baru** — sync sales-board theme, waste trigger migration, audit docs, and retail app verification (`a26b6e87e`)
- 05 · **Baru** — update marcom app, HR staff deletion handling, and stok permintaan (`ed57779ca`)
- 04 · **Perbaikan** — satu acuan Omzet Kotor untuk tujuh permukaan dashboard (`14457668f`)
- 03 · **Perbaikan** — allow outlet tes to do opname multiple times without limits (`e7826869f`)
- 01 · **Perbaikan** — totalHPP calculation in POS report using only completed orders (`bcdd427dd`)
- 01 · **Perbaikan** — resolve PeriodFilter calendar clipping and sync Gross Revenue calculation in ReportsView (`ebbd3adf9`)

## Agustus 2026 (619)

### stok

- 27 · **Perbaikan** — fetch mutasi detail directly by id to prevent not found error (`6f9fdcfa5`)
- 27 · **Perbaikan** — fix 404 in PO inbound verification and update scope typings (`e55d451d8`)
- 21 · **Perbaikan** — add live price fallback and sync missing price snapshots for master price updates (`954261ae9`)
- 21 · **Baru** — add Inbound/Outbound tracking module with synchronized historical data, date filter, and shipment batch grouping (`8c117d492`)
- 21 · **Perbaikan** — robust token extraction and validation for sso handoff (`e7ea54b09`)
- 21 · **Perbaikan** — support vercel preview and local ip origins in sso handoff (`261fa1979`)
- 21 · **Perbaikan** — sso handoff origin validation error (`e73e8fc9c`)
- 21 · **Perbaikan** — make native SSO handoff reliable (`fa527dc09`)
- 21 · **Perbaikan** — Use singleton auth client in SSO handoff to prevent lock contention on Chrome Android (`09ff379b1`)
- 20 · **Baru** — enable automatic master price synchronization upon PO verification (`b27b1d3b3`)
- 20 · **Baru** — add 'Tahap Developer (Bisa Diabaikan)' label to budget estimates and badges (`093b37e37`)
- 20 · **Perbaikan** — fallback to harga_master in Master Harga table and fetch prices via server action (`7fa1b6598`)
- 20 · **Baru** — add Master Harga Bahan Baku navigation tab and update labels across navbar/sidebar (`e1ad77e61`)
- 20 · **Perbaikan** — redesign mobile BottomNav with balanced 5-tab grid and secondary drawer sheet (`8fa44536d`)
- 20 · **Perbaikan** — avoid SSO session handoff race (`0283a05ef`)
- 20 · **Perbaikan** — format composite units in discrepancy modal and fix totalQty precision in permintaan list (`6afa3ed9a`)
- 19 · **Baru** — tampilkan saldo budget outlet di CrewDashboard (`3ef406587`)
- 19 · **Perbaikan** — unit scale mismatch on OpnameForm and negative UI formatting (`acff473c4`)
- 19 · **Perbaikan** — alamat temuan review akhir — RPC execute grants, migration rename, terpakai by approval date, dll (`27828fa03`)
- 19 · **Baru** — entry nav Budget khusus owner di BottomNav (`ead16d57b`)
- 19 · **Baru** — halaman owner /stok/budget-outlet untuk atur plafon per outlet (`0e851625c`)
- 19 · **Baru** — ringkasan nilai permintaan + badge budget di ApprovalModal (`5e3f65b39`)
- 19 · **Baru** — badge status budget per card di ApprovalList (`d7aa8302a`)
- 18 · **Perbaikan** — install @headlessui/react to fix build error (`7bd100dc1`)
- 18 · **Baru** — align HPP calculation with admin-dashboard kemasanQty and display unit breakdown (`e9571a82c`)
- 18 · **Perbaikan** — sync hpp calculation with admin-dashboard and clarify ui units (`d5dfac507`)
- 18 · **Baru** — implement HPP Setiap Menu module with BOM food cost calculations, gross margins, recipe breakdown modal, and sidebar navigation (`360c97d03`)
- 18 · **Baru** — remove horizontal tab bar from SPVDashboard and move live notification badges to sidebar and bottomnav (`73814aa3f`)
- 18 · **Baru** — add unified UserAvatarDropdown to page headers for easy portal navigation and logout on mobile (`80a8b0fae`)
- 18 · **Perbaikan** — completely remove mobile sidebar drawer and mobile top header for pure bottom nav experience (`e71afaed3`)
- 18 · **Perbaikan** — remove redundant header and bottomnav from CrewDashboard to resolve double header (`f9c02f5fd`)
- 18 · **Baru** — implement unified sidebar navigation, compact outlet filter, vendor price board, and role-based permissions (`f41af36ce`)
- 18 · **Baru** — komponen BudgetBadge (`bd07ae501`)
- 18 · **Baru** — hook useOutletBudgetStatus & useOutletBudgetAdmin (`334e8a80e`)
- 18 · **Baru** — server actions budget outlet (get/list/set status, estimate cart) (`9da1ce053`)
- 18 · **Baru** — restrukturisasi kategori, penyempurnaan UI visual validator & ux audit monitoring/ledger/opname (`84fa4c06c`)
- 18 · **Baru** — pure functions budget outlet (predikat owner + variant badge) (`ef3c8f7f4`)
- 18 · **Baru** — tambah laporan penjualan semua outlet untuk role kitchen (`6463e776a`)
- 13 · **Perbaikan** — add environment variable fallbacks for makeServiceClient to prevent supabaseKey error (`be542399e`)
- 13 · **Baru** — update bahan baku units, add FOIL (48), and deactivate unused items (`b08988f61`)
- 13 · **Baru** — add draft save/resume to opname form (`e5c2cde62`)
- 13 · **Baru** — allow 2x opname today (13/08/2026) for all outlets, ad_hoc then harian (`aba8eeb26`)
- 12 · **Perbaikan** — declare date-fns (phantom dep) — real cause of Coolify build failure (`4165f396b`)
- 12 · **Perbaikan** — resolve @/* alias with absolute path, not relative (`b69e97920`)
- 12 · **Perbaikan** — replace webpack() alias with turbopack.resolveAlias (`2ef2e4be5`)
- 12 · **Perbaikan** — fix @/* path alias and @suka/auth resolution for Next.js 16 (`ecb930dda`)
- 08 · **Baru** — terima serah-terima sesi dari app native POS (`c1a51f996`)
- 08 · **Perbaikan** — outlet SPV/kitchen hilang dari tabel monitoring (PostgREST 1000-row cap) (`a8ec572ef`)
- 08 · **Perbaikan** — laporan waste PENDING salah tampil & salah banding skala (`0ff3285f3`)
- 07 · **Perbaikan** — buka jatah 2x opname untuk Jatiasih pada 7 Agustus 2026 (`58ebdd28a`)
- 06 · **Perbaikan** — saran_qty di calculate_bahan_baku_request campur skala (`e21f286aa`)
- 06 · **Perbaikan** — §4 -- 8 fungsi ledger_stok dibuat scale-aware (saldo_is_gram) (`d00dcc0fa`)
- 06 · **Perbaikan** — 6 instance lagi bug gram/besar (systematic sweep) (`436a3ce38`)
- 06 · **Perbaikan** — ManualEntryForm salah skala delta ke baris gram-scale (`1c537a353`)
- 04 · **Baru** — grant admin_finance access to stok app with kitchen privileges (`e138957c8`)
- 04 · **Baru** — judul "Kirim SJ" di Ledger sebut nama outlet tujuan (`e8dd9a863`)
- 04 · **Baru** — tab Glosarium satuan bahan baku di halaman Ledger (`870ff8385`)
- 04 · **Perbaikan** — LedgerList salah kali ulang delta gram-scale (5296940 Gram) (`0d373bc46`)
- 04 · **Perbaikan** — ApprovalModal salah tampil & salah bandingkan stok gram-scale (`d72179232`)
- 04 · **Baru** — auto-batalkan permintaan lama saat diajukan ulang (>12 jam) (`a44d862a3`)
- 04 · **Perbaikan** — OpnameDetail tampilkan qty_fisik/sistem/selisih dalam satuan benar (`89a323c67`)
- 03 · **Perbaikan** — tulis qty opname dalam satuan besar, bukan satuan terkecil (`b450047a2`)
- 03 · **Baru** — nudge kirim batch di form permintaan bahan baku (`35ea013ca`)
- 03 · **Perbaikan** — area_manager dapat SPVDashboard multi-outlet, bukan CrewDashboard (`6198e0b4a`)
- 03 · **Perbaikan** — saldo_is_gram 'pernah diopname' bukan 'tulisan terakhir' (`d9773508a`)
- 03 · **Perbaikan** — saldo tampilan monitoring ikut satuan asli opname (gram vs besar) (`366de1e6c`)
- 02 · **Baru** — allow jatiasih 2 opnames on 2026-08-02 (`7625fa816`)
- 01 · **Baru** — implement dynamic multi-field inputs for stok opname based on db configuration and update ledger info (`087bfbcf5`)
- 01 · **Baru** — hide raw materials on ledger order and fetch menu items on-demand (`7f7e420e8`)

### admin-dashboard

- 31 · **Perbaikan** — resolve TDZ crash in ReportsView isPast useMemo (`28425c0d9`)
- 31 · **Perbaikan** — prefer canonical inventory photo paths (`99ccf50e7`)
- 31 · **Perbaikan** — serve inventory photos through secured route (`cda9f666a`)
- 31 · **Perbaikan** — prevent sales summary numbers truncation on laptop screens (`764764225`)
- 31 · **Baru** — make inventory accordion headers sticky (`be9cf6112`)
- 31 · **Baru** — improve inventory report filtering and photo preview (`9b26e931b`)
- 31 · **Baru** — redesign menu modal layout, optimize availability settings and fix mobile sticky save button (`48176aa90`)
- 29 · **Baru** — add global or per-outlet BxGy quotas (`853ccde57`)
- 29 · **Baru** — support global buy x get y promos (`bcfb3672c`)
- 29 · **Baru** — expose global promo settings (`1ff9d4ff1`)
- 26 · **Baru** — support SS Online filter, custom HPP by channel, and transaction history view adjustments (`360dfd04c`)
- 21 · **Baru** — Remove SPV and Korlap from allowed roles (`0cb11d6a4`)
- 21 · **Baru** — Add all database roles to UI and configure multi-outlet logic for missing roles (`d21e58c29`)
- 20 · **Perbaikan** — align POS report gross revenue, offline promo and food app subsidy display with pos-kasir (`2cfb334b7`)
- 19 · **Perbaikan** — allow admin role in budget outlet server actions (`5281a029b`)
- 19 · **Baru** — allow admin role to access budget outlet (`1c90e337e`)
- 19 · **Baru** — owner-only Budget Outlet settings page (`ec737cd90`)
- 19 · **Perbaikan** — Fix petty cash expense type mapping to support 'out' filter (`f2e7ed385`)
- 19 · **Perbaikan** — Include forwarded and approved topups in petty cash calculation, fix promo state batching bug (`ce7d35edb`)
- 19 · **Perbaikan** — import Check icon from lucide-react (`26ac28de2`)
- 15 · **Perbaikan** — pakai timezone Asia/Jakarta eksplisit di rekap absensi (`c4ce4566b`)
- 14 · **Baru** — promo terjadwal (start_date) + zona waktu WIB eksplisit (`72994e32c`)
- 14 · **Perbaikan** — jangan crash HTML 500 saat SERVICE_ROLE_KEY hilang di /api/users (`695224926`)
- 12 · **Perbaikan** — use createSupabaseServerClient to avoid missing SERVICE_ROLE_KEY env var in production causing 500 error (`a6fdb07e7`)
- 12 · **Perbaikan** — batch createSignedUrls to prevent 500 error on timeout (`8e277b5e6`)
- 12 · **Perbaikan** — resolve 500 error from undefined supabase eq parameter in owner dashboard pages (`ec299c62e`)
- 11 · **Perbaikan** — move supabase createClient from module-level to function-scope to prevent build-time crash (`520af26a9`)
- 11 · **Perbaikan** — remove invalid turbopack config and fix node: prefix on fs/path imports (`3835abe44`)
- 11 · **Perbaikan** — remove NODE_OPTIONS that may cause SIGKILL (`6ed425791`)
- 11 · **Perbaikan** — disable eslint and limit memory to prevent OOM on Coolify VPS (`0f9e05655`)
- 11 · **Perbaikan** — siapkan deploy VPS — bump @supabase/ssr ke ^0.5.1 (`dccb10987`)
- 10 · **Perbaikan** — stop dockerignore from excluding server.cjs and next.config.mjs (`4b6632036`)
- 10 · **Perbaikan** — copy root tsconfig.json in Docker build (`c1108808e`)
- 10 · **Perbaikan** — declare zustand and uuid as direct dependencies (`a82d1f0bd`)
- 10 · **Perbaikan** — use yarn instead of npm in Docker build (`91b6d451e`)
- 10 · **Baru** — add Dockerfile for Coolify VPS deployment (`fd64d4dbf`)
- 10 · **Perbaikan** — compute gross revenue in admin-analytics for consistency (`203d74590`)
- 08 · **Perbaikan** — add missing open_hour and close_hour to outlet payloads (`7521aee73`)
- 07 · **Perbaikan** — map suka duo favorit in tiktok go parser (`07ee57955`)
- 07 · **Perbaikan** — add indonesian column names support for XLSX parsing (`a8ef782d2`)
- 06 · **Perbaikan** — pisahkan kategori TikTok dari Food Apps di PDF & hapus Penyesuaian Sistem, update dashboard mitra (`fdaf9d184`)
- 05 · **Perbaikan** — label the SS Online dropdown by its own name (`4d211b024`)
- 05 · **Perbaikan** — correct marketplace channel grouping and exclude virtual outlets from operational hook (`2baf9378a`)
- 05 · **Baru** — wire SS Online marketplace filter into Rangkuman Penjualan (`e47c15735`)
- 05 · **Baru** — add MarketplaceFilter dropdown component (`6b94473de`)
- 05 · **Baru** — add pure helper to split physical vs marketplace outlets (`585fe4800`)
- 05 · **Baru** — add TikTok Shop and Shopee marketplace channel configs (`63ff8f9c7`)
- 05 · **Baru** — extend SalesSource with tiktok_shop and shopee_shop (`f0d52827e`)
- 04 · **Perbaikan** — drop output:'standalone' that broke prod auth gate (`dcfc652d5`)
- 02 · **Perbaikan** — add automatic typo mappings for POS DB menus to Google Sheets webhook script (`fd97e4e37`)

### finance

- 31 · **Baru** — add cash deposit history page with CSV and PDF export (`a30243092`)
- 29 · **Perbaikan** — fix OPEX/salary insert error - validate created_by FK and wrap server action in try-catch to prevent production masking (`c958ec3b5`)
- 27 · **Baru** — add delete transaction action and confirmation modal in Buku Kas (`8984e8f31`)
- 27 · **Baru** — add office OPEX workflow, report tables, PDF voucher generator, and CSV exports (`51137d917`)
- 21 · **Baru** — overhaul purchasing role layout, typography, and dedicated views (`ce580dbdc`)
- 15 · **Baru** — add download CSV option for petty cash history (`6b080e7f4`)
- 14 · **Perbaikan** — add missing date-fns dependency (`57d13dab0`)
- 14 · **Perbaikan** — fix table names and logic in usePurchasingDashboard (`9b4e62ea7`)
- 14 · **Baru** — add purchasing dashboard (`51cf28890`)
- 14 · **Baru** — filter sidebar and nav for purchasing role (`b68442638`)
- 14 · **Baru** — add penerimaan, invoice, and laporan pages for purchasing module (`a820b3431`)
- 13 · **Perbaikan** — add missing react-countup dependency (`4dd7bb5ea`)
- 13 · **Baru** — add petty cash PDF/CSV export, PO 3-date tracking & full-width layout (`ca1e25b1c`)
- 11 · **Perbaikan** — siapkan deploy VPS — bump @supabase/ssr ke ^0.5.1 (`eee0beb81`)
- 10 · **Perbaikan** — update pengeluaran page (`776fd0f89`)
- 10 · **Baru** — add Dockerfile for Coolify VPS deployment (`aa4a02533`)
- 06 · **Perbaikan** — fix sales table name typo, add count exact, and resolve ts errors (`09ce30c9d`)
- 06 · **Baru** — upgrade csv export to formatted excel with totals (`c31f4df5c`)
- 06 · **Performa** — replace framer-motion with native tables and client pagination for long lists (`e4f1cffd6`)
- 06 · **Baru** — custom dropdown for cash location in approval modal (`1095cfcea`)
- 05 · **Perbaikan** — fix petty cash realtime by replacing definer RLS with inline invoker policy (`30fbe6973`)
- 05 · **Baru** — move waiting for AM approval to review tab (`a7b06b1b8`)
- 05 · **Perbaikan** — add missing badge for forwarded_to_area_manager status (`78ee18d53`)
- 05 · **Perbaikan** — perbaiki binding realtime petty cash expenses (`b8d498c02`)
- 04 · **Perbaikan** — stop silent 1000-row truncation in omzet report (`46de5607e`)
- 04 · **Baru** — add omzet download, UI improvements for custom dates and outlet switcher (`90ee591ef`)
- 04 · **Perbaikan** — initialize supabase client safely inside server actions to prevent undefined env vars during build/init (`bb2607b14`)
- 04 · **Perbaikan** — use service role key in revenue server actions to bypass RLS and fetch data (`8d91170b4`)
- 04 · **Performa** — move outlet revenue aggregation to server action to fix client lagging (`e57f211fc`)
- 04 · **Perbaikan** — sync logic with admin dashboard, improve UI responsiveness, and add source combobox with logos (`b93eaae1c`)
- 04 · **Perbaikan** — hide outlet tes and citayam from petty cash filter (`01ddc4153`)
- 04 · **Perbaikan** — change default outlet to require selection (`1ff870e97`)
- 04 · **Perbaikan** — fix filter ui symmetry and set default period to today (`c8816c0b7`)
- 04 · **Perbaikan** — only show petty cash balance when an outlet is selected (`58476ae85`)
- 04 · **Baru** — add petty cash topups to expenses table (`22446cd2b`)
- 04 · **Baru** — display real petty cash balances per outlet via RPC (`08b6eb268`)
- 04 · **Perbaikan** — separate petty cash from main kas overview (`c3b633bd1`)
- 04 · **Perbaikan** — remove omzet and petty cash from overview tab, and fix default 10m saldo for outlet (`af16ee668`)
- 04 · **Perbaikan** — show all outlets in petty cash balance even if cash_location not seeded yet (`8e71df1fe`)
- 04 · **Baru** — add portal link and replace logout with avatar dropdown (`6d56fe674`)
- 04 · **Baru** — add channel filter to OutletRevenueTab (`a1f55b9b3`)
- 04 · **Baru** — add channel column to OutletRevenueTab tables and update sales_items_spv (`622a16efa`)
- 04 · **Perbaikan** — aggregate product item names by stripping ID/NOTE in OutletRevenueTab (`541d60265`)
- 04 · **Perbaikan** — add selectedOutletId to queryKeys in OutletRevenueTab so filter works (`1b57dda49`)
- 04 · **Baru** — remove Stok tab from finance dashboard (`a710afb1b`)
- 04 · **Baru** — add outlet dropdown filter to StokMonitoringTab (`52f58204e`)
- 04 · **Baru** — add outlet dropdown filter to OutletRevenueTab (`79407c8fd`)
- 04 · **Baru** — add stock tab, auto-approve petty cash, and notifications (`ffccd1859`)
- 03 · **Perbaikan** — hide approve buttons for maker and correct admin_finance role (`16053c923`)
- 03 · **Baru** — add sub-navigation and browser notifications for dashboard (`7a645933c`)

### pos-kasir

- 29 · **Perbaikan** — support VA for website orders (`aab3085e1`)
- 29 · **Perbaikan** — resolve scheduled push subscription outlet lookup (`c573450f7`)
- 27 · **Baru** — add configurable buy x get y promos (`23c192bc1`)
- 20 · **Perbaikan** — badge offline hanya untuk order native yang benar-benar dibuat offline (`f27c9a5ef`)
- 20 · **Perbaikan** — badge Offline Sync Native hanya untuk order offline dari POS native (`b4148c016`)
- 20 · **Baru** — tampilkan badge Sync POS Native pada order dari POS native (`eec31f3eb`)
- 20 · **Perbaikan** — remove offline promo note in reports (`bcbe3a4f6`)
- 20 · **Perbaikan** — hapus card ringkasan Potongan App dari Histori & Laporan (`375b9c443`)
- 20 · **Perbaikan** — order-manual entry masih memotong total food apps (`760d164cf`)
- 20 · **Perbaikan** — promo harus mengurangi omzet, bukan menambah (`69528b3b3`)
- 19 · **Perbaikan** — do not subtract promo subsidy from total amount for food apps (`b41efc7ac`)
- 18 · **Baru** — implement pos_client monitoring in dashboard (`8c536d626`)
- 18 · **Perbaikan** — implement internal promo calculation for food apps vs offline UI and receipt (`2e0ea3419`)
- 15 · **Perbaikan** — perbaiki notifikasi WA order-selesai/dibatalkan yang gagal diam-diam (`6a0dcbf8d`)
- 14 · **Baru** — tampilkan info promo di laporan & tanggal jadwal promo (`1d699be27`)
- 14 · **Perbaikan** — unblock broken thumbnail images in menu management (`6959de400`)
- 12 · **Perbaikan** — actually revert timeZone injection on number formats (`f9ef734e7`)
- 12 · **Perbaikan** — revert timeZone injection on number formats (`da118772c`)
- 12 · **Perbaikan** — move createClient from module-level to lazy getter in cancellation routes (`9640e5739`)
- 12 · **Perbaikan** — lengkapi transpilePackages & build-arg Docker untuk VPS (`1b2a1b034`)
- 10 · **Perbaikan** — compute gross revenue in admin-analytics for consistency (`6226c802e`)
- 10 · **Perbaikan** — calculate gross revenue for payment breakdown cards in histori and reports (`a1a8d3847`)
- 07 · **Perbaikan** — Pendapatan Lunas pakai omzet kotor (total + diskon + promo) (`3b547d1f1`)
- 07 · **Perbaikan** — update Omzet label to Omzet Kotor and correct gross revenue calculation in Histori and Reports (`7ac50a8c1`)
- 06 · **Baru** — change omzet display to gross revenue (`0c805cec8`)
- 05 · **Perbaikan** — change forwarded_by_leader amount color to blue (`0a5b9f903`)
- 05 · **Perbaikan** — change forwarded_by_leader status to blue and Selesai (`69ab942b3`)
- 05 · **Perbaikan** — remove PettyCashSpotlightTour for Terima Dana (`d6619ce2e`)
- 05 · **Perbaikan** — filter local orders by date to prevent old offline orders from inflating today's revenue (`e88b67e20`)
- 05 · **Perbaikan** — filter channel baca sales_source, bukan cuma channel (`3a1d59306`)
- 04 · **Baru** — switch cancellation alert to toast (`713c56f9c`)
- 04 · **Perbaikan** — treat pending_approval void orders as cancelled in all kasir reports (`f30e45106`)
- 04 · **Perbaikan** — show pending void orders in dibatalkan tab (`40fb16306`)
- 03 · **Perbaikan** — set updated_at to created_at on offline ingest to prevent shift mismatch (`8df7372d9`)
- 03 · **Perbaikan** — implement robust fallback for schema cache errors in manual and offline orders (`f66643883`)
- 03 · **Perbaikan** — handle PGRST204 on QRIS order creation due to missing amount_received in schema cache (`363ac72f7`)
- 03 · **Perbaikan** — restore flex col layout for kanban columns to fix squished ui cards (`a2f0aa797`)
- 03 · **Baru** — optimize performance in active orders, history, shift, and reports pages by implementing pagination and server actions (`a704c188d`)
- 03 · **Perbaikan** — add missing offline-ingest endpoint (`da1b564ed`)
- 03 · **Baru** — implement offline sync robustness and atomic order number generation (`4b6b347d5`)
- 03 · **Perbaikan** — prevent React Query deduplication from swallowing realtime updates by using refetchQueries with cancelRefetch and increasing debounce (`6968ac482`)
- 03 · **Baru** — tarik pesanan online dari cron server, tidak lagi bergantung tab kasir (`d0962ce87`)
- 01 · **Perbaikan** — Calculate interim topups and expenses for starting petty cash (`f995a81af`)

### reports

- 31 · **Perbaikan** — ensure 100% parity between admin dashboard and finance for timezone, pagination, and settlement cards (`aae2dedc4`)
- 31 · **Performa** — optimize postgresql queries in Ringkasan Penjualan with lean select, index alignment, and zero-redundancy fetching (`c7be42fdc`)
- 31 · **Perbaikan** — sync platform fee calculation, fix timezone pagination, and hide redundant settlement card for SS Online (`95da8f487`)
- 31 · **Perbaikan** — gunakan penanggalan lokal yang konsisten untuk filter rentang tanggal agar Gross Revenue 100% tepat (`87bfec2bf`)
- 31 · **Perbaikan** — sertakan raw_data pada OrderRow ecommerce agar card Total Settlement SS Online tampil akurat (`8f1ed2a39`)
- 31 · **Baru** — aktifkan card rekonsiliasi settlement untuk outlet SS Online (`ad2216bb2`)
- 29 · **Baru** — selaraskan perhitungan Gross Revenue & Beban Platform SS Online tepat dengan file penarikan TikTok (`3d8cf6eb9`)
- 29 · **Perbaikan** — tampilkan nama SS Online pada header outlet alih-alih Cabang Tidak Ditemukan (`c43f7fbac`)
- 27 · **Baru** — add Admin Platform and Gross Profit columns to CSV export (`3864fbb02`)
- 27 · **Perbaikan** — ensure complete gross revenue parity for all edge-case orders in PDF and CSV exports (`8b6667b95`)
- 27 · **Baru** — add Penyesuaian Sistem (Kode Unik QRIS) to analytics and PDF/CSV exports for exact gross revenue matching (`f968fb419`)
- 27 · **Perbaikan** — sync channel filtering and ecommerce categorization between PDF and CSV exports (`1454a435d`)
- 24 · **Performa** — lean select order columns and eliminate redundant 4-tier package joins (`c14e88cce`)
- 20 · **Baru** — ubah filter cabang dan channel menjadi multi-selection dengan checklist box (`191d8ab44`)
- 19 · **Perbaikan** — omit food app promo subsidy from gross revenue (`4c7fd98d6`)
- 19 · **Perbaikan** — strip notes from menu_item_name in actions.ts to prevent menu variation inflation (`ceea40a36`)
- 15 · **Baru** — update description text to include tiktok specific commissions (`c7c48df7c`)
- 15 · **Baru** — rename admin real and add metric descriptions (`fcd6d66d9`)
- 15 · **Baru** — move settlement date range inside cards (`9aafc04cb`)
- 15 · **Baru** — show date range for settlement data (`51cdf236b`)
- 15 · **Baru** — add Admin Real KPI card from settlement data (`095e1e870`)
- 15 · **Baru** — add Settlement Dana Terkonsiliasi KPI card for TikTok Go (`fd76ebf77`)
- 04 · **Perbaikan** — stop all-time fallback for incomplete custom date range (`6f84b0a34`)
- 04 · **Perbaikan** — guard stale response race in POS sales report date filter (`1a4e0f257`)
- 03 · **Baru** — group PDF categories by broad channels (internal, food apps, pawoon) (`67c37e9c8`)
- 03 · **Baru** — add grand total to categorized pdf (`88de82494`)
- 03 · **Baru** — add HPP, Harga Jual and Totals to categorized pdf (`92b3d0ea4`)
- 03 · **Baru** — add categorized all channels pdf export (`8c77765d6`)
- 03 · **Baru** — breakdown pdf bestsellers by channel (`5278b134b`)
- 03 · **Baru** — add channel column to executive PDF export (`c87e61453`)
- 02 · **Baru** — implement Executive PDF Export for Item Sales Breakdown with filter awareness (`bbd3faa49`)
- 02 · **Perbaikan** — exclude cancelled/void orders from Gross Revenue calculation per user instruction (`d86f843f5`)
- 02 · **Perbaikan** — ensure WEB ONLINE and imported items match offline HPP and outlet-specific markup (`55f13812a`)
- 01 · **Perbaikan** — use netRevenue for Omzet to match average order value and actual sales (`03836fd34`)

### manager

- 31 · **Baru** — responsive mobile bottom nav drawer and restrict recipe HPP from area_manager (`37189e651`)
- 31 · **Perbaikan** — strip brand prefixes from outlet filter label for compact mobile view (`e042c721d`)
- 31 · **Perbaikan** — display outlet filter label on mobile header (`395cb64a2`)
- 31 · **Baru** — add gold bonus KPI card and mobile-responsive zone performance view (`33ee1a549`)
- 31 · **Perbaikan** — align AM zone filtering, hide Lainnya zone, and resolve Abu Bakar mapping (`3fbf195f5`)
- 27 · **Perbaikan** — fix fluctuating omzet calculation and deterministic pagination in regional manager dashboard (`1dc38141c`)
- 20 · **Perbaikan** — tampilkan gross revenue di overview (`e4281af70`)
- 20 · **Perbaikan** — samakan logic Gross Profit dengan admin-dashboard (`fec55ab82`)
- 12 · **Baru** — add POS cashier bypass request approval queue for RM and AM (`841511750`)
- 12 · **Baru** — add Regional Manager zone performance dashboard with UI redesign (`396cb7e1c`)
- 12 · **Baru** — add date filter to approvals page (`b3b33df00`)
- 11 · **Performa** — stage runner pakai output standalone — buang salinan node_modules (`f872bef90`)
- 11 · **Perbaikan** — deklarasikan @supabase/supabase-js & framer-motion sebelum deploy VPS (`d7ab0b2b9`)
- 11 · **Perbaikan** — self-contained outlet picker for order force-cancel tab (`782ed4f43`)
- 11 · **Baru** — merge order force-cancel into Persetujuan page as tabs (`c59983ab5`)
- 11 · **Baru** — AM force-cancel completed orders per outlet (`f4ca415ef`)
- 04 · **Perbaikan** — add order_items to VoidRequest type in Context (`25d9b9f9e`)
- 04 · **Baru** — append AM name to cancellation user name on approval (`c1eb7b1e5`)
- 04 · **Baru** — show order items in void approval request UI (`0d6804de4`)
- 04 · **Baru** — replace native alert/confirm with custom UI and toasts (`4e8ccfd7d`)
- 04 · **Perbaikan** — switch realtime cancellations to purely websocket without polling (`5a854f1d3`)
- 04 · **Perbaikan** — fix mobile badge position and ensure realtime updates with polling fallback (`0b42e8805`)
- 04 · **Baru** — add realtime badge and auto-refresh for approvals (`54f4f2bf0`)
- 03 · **Perbaikan** — sort team dashboard crew list to show leaders first (`2fdc922ab`)
- 02 · **Baru** — implement petty cash feature for area manager (`f999073a1`)
- 01 · **Perbaikan** — remove localhost bypass in middleware to fix auth context (`b078a45b6`)
- 01 · **Perbaikan** — fix missing auth middleware & dynamic AM grouping (`9c60d988b`)
- 01 · **Perbaikan** — resolve deployment type errors and add transpilePackages (`ca66bd25d`)
- 01 · **Baru** — update area_manager scoping logic, add custom date filter, redesign dashboard UI (`37ae283ad`)
- 01 · **Baru** — add missing RankingList and team dashboard components (`d15a84674`)

### distribusi

- 24 · **Perbaikan** — expand print layout width to 240mm for standard 9.5 inch continuous form (`7b3ac7ca6`)
- 24 · **Perbaikan** — expand print width to 195mm and add 6mm top padding for Epson LX-310 (`dc52c412d`)
- 24 · **Perbaikan** — calibrate exact 134mm width to eliminate right-side clipping on Epson LX-310 (`7b6094ab8`)
- 24 · **Perbaikan** — optimize print CSS for full-width 100% scale on Epson LX-310 dot matrix (`a06878e5f`)
- 24 · **Baru** — add Epson LX-310 1-pass direct print and Windows driver setup guide (`581c6bec8`)
- 24 · **Baru** — overhaul Surat Jalan UI/UX, 3-ply continuous form PDF (14x12cm), and multi-page pagination (`986f213e7`)
- 22 · **Perbaikan** — rapikan cetak surat jalan (`8ad0a50e9`)
- 22 · **Perbaikan** — rapikan urutan sel XLSX untuk WPS (`d861a7e27`)
- 22 · **Perbaikan** — perbaiki border template Excel di WPS (`240cf0c73`)
- 22 · **Perbaikan** — samakan layout Excel surat jalan (`2904828e5`)
- 22 · **Perbaikan** — sesuaikan PDF ke continuous form penuh (`678bdb607`)
- 22 · **Perbaikan** — cegah Excel tercetak dua halaman (`5b894c3a9`)
- 22 · **Perbaikan** — sesuaikan Excel untuk half continuous form (`827423831`)
- 22 · **Perbaikan** — sesuaikan PDF ke half continuous form (`94b8c0e15`)
- 22 · **Perbaikan** — unduh surat jalan sebagai PDF asli (`02c8e51d9`)
- 22 · **Perbaikan** — pulihkan download PDF dari daftar surat jalan (`98753e813`)
- 22 · **Perbaikan** — rapikan layout cetak surat jalan A3 (`5dd5ec009`)
- 22 · **Perbaikan** — configure surat jalan for A3 page layout (`e819126df`)
- 22 · **Perbaikan** — rebuild printable surat jalan layout (`526f5e474`)
- 22 · **Perbaikan** — optimize surat jalan for monochrome printing (`8e112beee`)
- 22 · **Perbaikan** — improve surat jalan spreadsheet layout (`5d89653e1`)
- 22 · **Baru** — add printable surat jalan excel export (`64fac7bc3`)
- 22 · **Baru** — show explicit distribution unit badge and conversion hint in SuratJalanForm (`32920a0f0`)
- 21 · **Perbaikan** — persist verification draft and unlock state on mobile camera reload, update terminology to Tidak Sesuai (`d58d59672`)
- 11 · **Perbaikan** — deklarasikan 4 dependensi yang selama ini menumpang hoisting (`4eeb11074`)
- 11 · **Perbaikan** — bump @supabase/ssr ke ^0.5.1 — tuntas se-monorepo (`1157a7b09`)

### inventori

- 31 · **Baru** — move admin reports into inventory app (`8db1af350`)
- 31 · **Baru** — capture asset metadata per item (`b6cd8e497`)
- 31 · **Perbaikan** — preserve photo paths during optimization (`999f719e9`)
- 31 · **Performa** — cache reference data across route changes (`03c8b7177`)
- 31 · **Perbaikan** — deactivate duplicate freezer item (`fb02bfd5e`)
- 31 · **Perbaikan** — return to outlet list after submit (`559f5d287`)
- 31 · **Perbaikan** — allow submit while photo upload settles (`8164eba79`)
- 31 · **Perbaikan** — raise photo upload limit to 50mb (`00ddecc3d`)
- 31 · **Perbaikan** — reset photo input before async upload (`4d6c7c708`)
- 31 · **Perbaikan** — allow fast server-side photo processing (`3989f48b8`)
- 31 · **Performa** — optimize photos after upload (`a79f9170b`)
- 31 · **Perbaikan** — constrain photo previews to square (`79e0c7e87`)
- 31 · **Performa** — upload photos before final submit (`522ca8bdd`)
- 31 · **Performa** — speed up photo submission uploads (`78a1b0754`)
- 31 · **Perbaikan** — combine freezer size options (`6615c67f9`)
- 31 · **Perbaikan** — hide inventory form until edit (`9c9d0fb84`)
- 31 · **Perbaikan** — make production build deterministic (`bf3c1be94`)
- 31 · **Baru** — improve post-submit success experience (`a618366d3`)
- 31 · **Baru** — add portal navigation menu (`46b905316`)
- 31 · **Baru** — replace native dropdowns with custom selects (`c99d89b94`)
- 31 · **Performa** — process photo uploads in parallel batches (`a62d1bb90`)
- 31 · **Perbaikan** — remove unused area score section (`edadc78a6`)
- 31 · **Baru** — add completed outlet edit cards (`452998f85`)
- 31 · **Baru** — allow editable outlet inventory records (`260e8bacb`)
- 31 · **Perbaikan** — persist drafts across refreshes (`51b860c7f`)

### db

- 29 · **Baru** — add comprehensive PostgreSQL optimization migration script covering HR, Attendance, POS, and Realtime (`b3c4df35f`)
- 27 · **Performa** — optimize channel validation queries with PostgreSQL RPC aggregation and covering indexes (`7d4bcb5b2`)
- 26 · **Performa** — add database indexes, optimize views, and add migration files for SQL performance (`d0bb33f46`)
- 24 · **Performa** — massively optimize dashboard CTE with AS MATERIALIZED and pre-aggregation to prevent timeouts (`60c055c66`)
- 24 · **Performa** — add indexes + RPC get_owner_dashboard_summary + optimize target progress range (`6ce764202`)
- 19 · **Perbaikan** — add drop function before create in budget outlet custom period (`ef128d635`)
- 18 · **Baru** — RPC status budget outlet + approve_permintaan_svc snapshot harga (`4214b1872`)
- 18 · **Baru** — tambah outlet_budget_config + kolom harga_snapshot permintaan (`94e1becbf`)
- 14 · **Perbaikan** — allow purchasing role to add supplier & redirect to finance app on login (`f86fff597`)
- 13 · **Perbaikan** — deactivate PLASTIK BENING bahan baku (`cc513b880`)
- 13 · **Perbaikan** — rename MINYAK SAYUR to MINYAK, deactivate old broken MINYAK item (`8d625ca8d`)
- 06 · **Baru** — add migration v3 to hide 0 qty items from finance items view (`21f31f241`)
- 06 · **Baru** — add migration v2 to filter test items in notes and order items from finance revenue (`17e65d7f7`)
- 06 · **Baru** — add migration to filter out test orders and outlets from finance dashboard revenue (`6ce3217e1`)
- 05 · **Perbaikan** — migrate order_number to per-outlet trigger (`e139b0483`)
- 05 · **Perbaikan** — correct developer role migration to use CHECK constraint not ENUM (`e18893f7c`)
- 05 · **Baru** — add TikTok Shop & Shopee virtual outlets for marketplace sales (`22cf77813`)
- 03 · **Perbaikan** — rename 3 file bertimestamp bentrok, db push kini bersih (`c1d9c9aba`)
- 03 · **Perbaikan** — correct get_petty_cash_balance to include completed topups (`c7bc7fce7`)

### absensi

- 26 · **Perbaikan** — revert workspace:* back to * to fix docker yarn install (`0a59eb17a`)
- 26 · **Perbaikan** — include primary outlet in staff-outlets api and remove unused imports (`68e5b1492`)
- 22 · **Baru** — implement strict role RBAC for enrollment & settings with modernized UI/UX (`7eef0d674`)
- 22 · **Perbaikan** — support face_descriptor_mobile in submit-attendance route and edge function (`f5dd2569a`)
- 13 · **Perbaikan** — tuntaskan timezone Asia/Jakarta di sisa label & logika waktu (`60c8287b8`)
- 13 · **Perbaikan** — tampilkan label waktu pakai timezone Asia/Jakarta (`71ce1db05`)
- 11 · **Perbaikan** — bump @supabase/ssr ke ^0.5.1 agar cookie sesi terbaca di VPS (`aec95c9fc`)
- 11 · **Perbaikan** — add missing ua-parser-js runtime dependency (`3fb1ae226`)
- 11 · **Perbaikan** — use fallback for service role key in pengaturan page to prevent next build crash (`e280b22b8`)
- 11 · **Perbaikan** — opt-out /api/health from static generation to prevent build failure on missing secrets (`e1a8ee3bf`)
- 11 · **Perbaikan** — remove top-level supabase init from Server Actions to fix build (`24b8afd4f`)
- 11 · **Perbaikan** — initialize supabase service client inside route handlers to avoid build errors (`64934eca8`)
- 11 · **Perbaikan** — add missing sonner dependency (`5f16bb924`)
- 08 · **Perbaikan** — hide mitra role from enrollment list (`4cdc759fd`)
- 08 · **Perbaikan** — hide pengaturan absensi for leader role (`73f9341e2`)
- 05 · **Baru** — blokir absen pulang jika masih ada pesanan belum selesai (`28c401cb4`)
- 01 · **Baru** — add area_manager role to absensi route guards, switcher and kiosk (`ef087d653`)
- 01 · **Perbaikan** — allow multi-outlet staff to clock in and open kasir based on daily attendance location (`1cd61384e`)

### pawoon

- 02 · **Baru** — add BEJI to verified outlets list (`4b6e4fd75`)
- 02 · **Baru** — add EMPANG to verified outlets list (`1dd561500`)
- 02 · **Baru** — add SAWANGAN to verified outlets list (`bf1a0b491`)
- 02 · **Baru** — add PAJAJARAN to verified outlets list (`6d3de14be`)
- 02 · **Baru** — add JATIWARINGIN to verified outlets list (`e8ad4a139`)
- 02 · **Baru** — add JATIASIH to verified outlets list (`380e25a63`)
- 02 · **Baru** — add JAGAKARSA to verified outlets list (`aec8eeb6d`)
- 02 · **Baru** — add DRAMAGA to verified outlets list (`8d91ddfc8`)
- 02 · **Baru** — add DEPOK SUKMAJAYA to verified outlets list (`eebf309a1`)
- 02 · **Baru** — add CIRENDEU to verified outlets list (`c690c069a`)
- 02 · **Baru** — enable verified checkmark icon for both Cabang and Mitra outlets (`fdf5c1df9`)
- 02 · **Baru** — add CIMANGGU to verified outlets list (`2298e646d`)
- 02 · **Baru** — add PALEDANG to verified outlets list (`138bfcfac`)
- 02 · **Baru** — add CIBUBUR to verified outlets list with Food Apps promo note (`554a863f7`)
- 02 · **Perbaikan** — ensure force sync banner always displays for post-cutoff dates (`44fe8dbb1`)
- 02 · **Baru** — add KALISARI to verified outlets list (`3ad9ff6e1`)
- 02 · **Baru** — add date-specific force sync, channel HPP calculation, and update verified outlets (`e618b86af`)

### dashboard

- 31 · **Perbaikan** — rename ecData/ecPromise to ecommerceData to prevent SWC minifier TDZ collision (`daa026045`)
- 31 · **Perbaikan** — rename all ecommerce record parameters to avoid variable collision (`8d29151c3`)
- 31 · **Performa** — replace slow legacy getOwnerDashboardData with RPC and streamline ecommerce query (`7279d3bce`)
- 31 · **Baru** — pisahkan card COGS dan OPEX, optimasi responsivitas laptop, dan set default kemarin (`e3a162105`)
- 31 · **Baru** — optimize 30-day view, add outlet performance tiers, and replace order count with item quantity (`b51bbd148`)
- 29 · **Perbaikan** — optimize owner dashboard 30-day query performance and fix 500 error (`64de36d7c`)
- 29 · **Baru** — perjelas label & keterangan card beban platform P&L vs potongan kas settlement (`a1df56cbe`)
- 27 · **Perbaikan** — hide Promo Buy X Get Y banner from Owner and POS Reports views (`6b5170716`)
- 24 · **Performa** — switch Ringkasan Bisnis to getOwnerDashboardDataFast — 2 RPC calls instead of N paginated loops (`8e949a547`)
- 24 · **Perbaikan** — resolve data discrepancy between Rangkuman Penjualan and Ringkasan Bisnis with full query pagination (`40af086a0`)
- 24 · **Baru** — exclude test outlets from all financial, sales, HPP, waste, and expense calculations (`f8f01556a`)
- 15 · **Perbaikan** — improve date filter layout and custom date popover (`6742b7ce1`)
- 10 · **Baru** — refactor mitra investasi page to use global roi stats action and simplify cards (`46dfb53b0`)
- 06 · **Perbaikan** — integrate opex expenses to mitra profit-loss and resolve layout breaking syntax error (`6679ad3c6`)
- 06 · **Perbaikan** — resolve syntax error in MitraDashboardView and ensure all metrics use live data (`bdf57ae05`)
- 04 · **Perbaikan** — paginate supabase queries to handle 1000-row limit in admin and finance (`4b49cf083`)

### HR

- 29 · **Baru** — enable Supabase Realtime subscriptions across payroll, attendance, staff, and kasbon for live instant sync (`43189ed6e`)
- 29 · **Baru** — automate attendance late fee calculation across multi-source clock-in tables with 1-click sync and live lookup (`a7408e990`)
- 29 · **Baru** — implement standard THP components (Gapok, Overtime, Meal, Transport, Communication, Sales Bonus) and Deductions (Kasbon, Attendance Late Fee Rp 1.000/min) (`4738c4104`)
- 29 · **Baru** — add parsing and sync for Overtime, Meal Allowance, Cash Advance (Kasbon), and full payroll report breakdown (`abfe545ea`)
- 29 · **Baru** — add multi-column interactive sorting and sort dropdown to staff table and import preview modal (`da91d0b7f`)
- 29 · **Baru** — automatically assign staff_pusat role and office personnel to KANTOR PUSAT outlet (`8b0a07ed7`)
- 29 · **Baru** — integrate KNOWN_STAFF_MAPPINGS dictionary to link CSV payroll names with existing database user accounts (`a86653a9d`)
- 29 · **Perbaikan** — resolve basicSalary is not defined reference error in CSV staff parser (`8d8204845`)
- 29 · **Perbaikan** — map ADMIN and ADMINISTRASI positions to staff_pusat role in bulk import (`67fb5f6f9`)
- 29 · **Baru** — add Bulk Import Database Karyawan from CSV and Excel with smart position & outlet auto-mapping (`b84cf395e`)
- 29 · **Perbaikan** — add missing react-hook-form and @hookform/resolvers dependencies to HR package.json (`5c052f5e5`)
- 29 · **Baru** — build standalone HR dashboard app with 9 modules, WAHA WhatsApp bulk broadcast, and SSO integration (`f4276e432`)

### auth

- 21 · **Perbaikan** — stop client auth listener from clobbering server-verified staff (`8a3ba8224`)
- 20 · **Perbaikan** — prevent SSO handoff session race (`2a3218600`)
- 15 · **Perbaikan** — hide finance app for regional_manager in portal launcher (`241704cd4`)
- 15 · **Perbaikan** — hide admin-dashboard for regional_manager in portal launcher (`8a0f97cfa`)
- 14 · **Baru** — update purchasing role permissions (`f5e7c54a6`)
- 02 · **Perbaikan** — remove manager and finance apps from leader role access (`bb06634d2`)
- 02 · **Baru** — remove finance app access for area_manager (`b91653096`)
- 01 · **Perbaikan** — cabut akses admin-dashboard dari area_manager agar tidak nyasar ke dashboard lama (`dffdca2af`)
- 01 · **Perbaikan** — dynamically override outlet_id in OutletStaffProfile based on today's attendance (`292fd8415`)

### opname

- 20 · **Baru** — add BOM usage context to opname detail and clean up minus sign (`96eec33e4`)
- 20 · **Baru** — add progress tracker, unfilled item filter, and skipped items visibility in detail (`94b382342`)
- 18 · **Perbaikan** — add lie-fi timeout and localstorage auto-save to prevent data loss on unstable networks (`331780ec2`)
- 01 · **Perbaikan** — embed composite selisih and system qty to JSON in catatan (`5602ff2c6`)
- 01 · **Baru** — implement raw qty_fisik input display via catatan (`d9e66799f`)
- 01 · **Perbaikan** — remove displayUnit to match exact database units (`d68864372`)
- 01 · **Perbaikan** — adjust selisih calculation precision to match display precision based on unit (`d8cb88c3e`)
- 01 · **Perbaikan** — resolve floating point precision issue in opname differences (`e8ea86b74`)

### promo

- 19 · **Baru** — implement daily specific hour (Happy Hour) promo bounds separated from continuous date bounds (`16c2f54d0`)
- 19 · **Perbaikan** — enforce daily time window for scheduled promos (`2f8c1dd11`)
- 14 · **Perbaikan** — stop inactive item promos from blocking global promo save (`b4d085be2`)
- 14 · **Baru** — surface scheduled promo badge in overview KPI and voids report (`5f705e5bd`)
- 14 · **Baru** — label scheduled promotion orders (`91055be8b`)
- 14 · **Perbaikan** — enforce scheduled promotion windows (`5f25a0b1d`)
- 14 · **Perbaikan** — jadwal ketat - harga & badge realtime berbasis now state 5s (`80829fd9a`)
- 14 · **Perbaikan** — perbaiki jadwal promo tidak dihormati di kasir + flag badge terjadwal (`e662444e6`)

### docker

- 13 · **Perbaikan** — lock yarn BuildKit cache mount to stop concurrent-build corruption (`546883354`)
- 13 · **Perbaikan** — bust corrupted yarn BuildKit cache across all app Dockerfiles (`ce7608792`)
- 13 · **Perbaikan** — propagate server-only secrets to runner stage in all app Dockerfiles (`4778ca5e0`)
- 12 · **Perbaikan** — bust yarn cache by changing mount id to bypass EBUSY/corrupt cache issue on deployment (`f3669c81f`)
- 11 · **Perbaikan** — remove next.js cache mount that conflicts with next build rmdir (`9eb6ffc29`)
- 11 · **Performa** — add BuildKit cache mounts to significantly speed up yarn install and next build (`ad7ec1ce0`)
- 11 · **Perbaikan** — undo memory limit and update Dockerfiles (`02e460722`)

### mitra

- 31 · **Baru** — apply 50:50 profit sharing when outlet reaches 100% BEP (`b0a2d470c`)
- 31 · **Perbaikan** — restore deleted expense and waste fetching block (`e81b0d470`)
- 31 · **Performa** — fully optimize mitra P&L and ROI queries using PostgreSQL RPC and composite indexes (`5f047d9e4`)
- 27 · **Perbaikan** — query get_waste_periode RPC instead of non-existent waste_records table (`c4e6b7b09`)
- 27 · **Perbaikan** — hide biodata & pks button, scope outlet filters to owned outlets, and sync ROI calculation (`4eaefd0a8`)
- 10 · **Perbaikan** — update omzet to gross revenue, default riwayat to yesterday, hide card descriptions (`eae007d52`)

### monitoring

- 28 · **Baru** — add live outlet monitoring app (`5a30d2b80`)
- 28 · **Baru** — add live camera panel behind rollout flag (`1ea310f95`)
- 22 · **Perbaikan** — isolate opname detail query per outlet and treat Gudang HQ opname as baseline (`ef29681f6`)
- 20 · **Baru** — display daily BOM sales usage in flagged discrepancy detail (`b7f38c4a5`)

### opex

- 27 · **Baru** — default filter to all outlets and today with quick preset buttons (`691189cf7`)
- 27 · **Perbaikan** — require selecting outlet before loading/exporting Buku Kas transactions (`6abc8f244`)
- 27 · **Perbaikan** — update Excel export filename format to Laporan_OPEX_[Outlet]_[StartDate]_[EndDate].xlsx (`694f9afb2`)
- 27 · **Baru** — add custom date range filter, quick presets, KPI summary cards, and Excel export to Buku Kas (`8800727d4`)

### rls

- 18 · **Perbaikan** — use server action with service client to insert bahan_baku and bypass client RLS (`d1ceddc7f`)
- 03 · **Perbaikan** — area_manager pakai staff_outlets, bukan area_manager_outlets (`16ab477fd`)
- 03 · **Perbaikan** — daftarkan area_manager di accessible_outlet_ids (`b07c2e6ad`)
- 02 · **Perbaikan** — daftarkan regional_manager di accessible_outlet_ids (`5aa07e770`)

### ui

- 31 · **Baru** — implement last-updated timestamp and refresh triggers across all priority-1 dashboards (`a3ab2929a`)
- 31 · **Baru** — add last-updated timestamp badge and manual refresh button to owner dashboard (`a5fb368ab`)
- 01 · **Perbaikan** — Replace missing ClipboardCheck with ClipboardList icon (`c30a968ea`)
- 01 · **Baru** — Refine mobile layout for Opname modal with bottom-sheet and larger typography (`957a1a7ab`)

### api

- 15 · **Perbaikan** — fallback to direct db name matching for tiktok go settlement mapping (`601ecd79e`)
- 14 · **Baru** — add outlet filtering and return store_name for tiktok go validation routes (`7a145a5d2`)
- 14 · **Perbaikan** — update tiktok go validation query filter to match actual db values (`1498e444b`)

### portal

- 28 · **Baru** — add monitoring app launcher access (`f878784f7`)
- 01 · **Baru** — add absensi, stok, and distribusi to area_manager portal access (`9de55bd15`)
- 01 · **Perbaikan** — allow area_manager to access launcher portal instead of auto-redirecting to admin-dashboard (`41af083b6`)

### profit

- 31 · **Perbaikan** — unify gross revenue calculations, ecommerce sales, and test outlet filters (`715ba8935`)
- 31 · **Baru** — improve profit and loss reports, sync platform admin fee with sales summary, and add brand logo (`bac51adbb`)
- 21 · **Baru** — overhaul UI/UX layout for profit and loss dashboard (`aa9613d1f`)

### sukashawarma

- 27 · **Baru** — sync kemitraan redesign, sticky WA, testimonials, and FB Pixel updates (`0cc63911c`)
- 24 · **Baru** — sync kemitraan-v1/v2/v3 and conversion tracking (`74dc69ccb`)
- 24 · **Perbaikan** — update nixpacks.toml to nodejs_22, install Google Tag, and sync latest components (`77eefd1f9`)

### cache

- 31 · **Baru** — 100% live bypass for today and 1h smart cache for past ranges (`9bb6f28b8`)
- 31 · **Baru** — implement smart next.js unstable_cache for owner dashboard (`43908e0c6`)

### deps

- 12 · **Perbaikan** — relax node engine to >=23.0.0 in SUKASHAWARMA (`452048b8f`)
- 11 · **Perbaikan** — update yarn.lock for sonner in absensi (`9a6db4e22`)

### endorse

- 08 · **Baru** — map is_endorse flag to gift badge across all dashboards (`3f9c6ba42`)
- 08 · **Baru** — map is_endorse flag to gift badge across all dashboards (`5af9557e9`)

### kelola-mitra

- 08 · **Baru** — add delete capability to Kotak Saran (`6f7e06cbe`)
- 08 · **Baru** — add transfer proof list view and delete capability (`98da179d2`)

### kemitraan

- 31 · **Perbaikan** — show date filter in P&L empty state (`374e65151`)
- 30 · **Baru** — remove dummy testimonials section from kemitraan page (`23d76473c`)

### owner

- 31 · **Perbaikan** — eliminate TDZ reference error and hoist unstable_cache to module scope (`f2e0ea62d`)
- 26 · **Baru** — add SS Online support to Ringkasan Bisnis dashboard (`11a816ede`)

### owner-dashboard

- 26 · **Baru** — optimize SS ONLINE filter view, group outlet dropdown, and remove e-commerce tab (`de9aae43d`)
- 11 · **Perbaikan** — siapkan deploy VPS — bump @supabase/ssr ke ^0.5.1 (`b3773686e`)

### pembelian

- 27 · **Baru** — match Purchase Order PDF layout 1:1 with corporate template (`c26329e64`)
- 27 · **Baru** — add Draft & Official Purchase Order PDF exporter (`8ee93f3d4`)

### permintaan

- 20 · **Baru** — improve UX flow with confirmation guard modal, unit affordances, and post-submit tab redirect (`718f3c18f`)
- 20 · **Perbaikan** — fix Maximum update depth exceeded error in PermintaanForm (`62ddefe63`)

### realtime

- 06 · **Perbaikan** — reconnect + resync channel yang mati agar UI tetap live tanpa refresh (`2ba90b245`)
- 05 · **Perbaikan** — add fast path for finance/admin roles in petty cash select policies to fix realtime events dropping (`ae655f6ff`)

### resep

- 02 · **Perbaikan** — pindahkan 12 resep MAYONES ke MAYONAISE (`1d954f212`)
- 02 · **Perbaikan** — pindahkan 19 resep SAOS TOMAT ke SAOS TOMAT POUCH (`50e2718ee`)

### validation

- 15 · **Baru** — add settlement injection api for tiktok go hermes script (`36ca266ad`)
- 15 · **Perbaikan** — exclude cancelled/refunded orders from tiktokgo validation endpoints (`fb109d229`)

### all-apps

- 12 · **Perbaikan** — remove turbopack:{} from all next.config.mjs (`14b6f03b5`)

### all-dockerfiles

- 12 · **Perbaikan** — set NEXT_TURBOPACK=0 to force webpack on Next.js 16 builds (`2f29f7b10`)

### approvals

- 12 · **Perbaikan** — resolve timezone parsing issue for date filters on client and server (`73b0594d2`)

### bahan-baku

- 02 · **Perbaikan** — MINYAK SAYUR 1 kompan = 16 liter (`7da9fe31f`)

### bom

- 15 · **Perbaikan** — apply universal divisor for middle-tier factor and update documentations (`3f139e094`)

### bonus

- 26 · **Baru** — implement pcs-based bonus report for Crew, Leader, AM, and RM with HR bonus toggle (`348fd55ee`)

### budget-outlet

- 19 · **Baru** — tambah periode custom X hari (`baab97a7a`)

### build

- 31 · **Perbaikan** — add missing vite and jsonc-parser to sukashawarma to fix vercel monorepo deployment (`7c6dd8f35`)

### buku-kas

- 29 · **Perbaikan** — close ExpenseFormModal after successful save (`757f485c0`)

### cron

- 27 · **Perbaikan** — change receipt_number to order_number in check-scheduled-orders (`f2198e7c8`)

### ecommerce

- 26 · **Baru** — enhance ImportSalesView to auto-detect and parse Shopee Seller reports (`5553b44ba`)

### inventaris

- 31 · **Baru** — show notes and merge freezer variants (`bf98d47aa`)

### layout

- 15 · **Perbaikan** — add header z-index and click-outside listener to user dropdown (`4dcc6baab`)

### mitra-dashboard

- 06 · **Baru** — finalize opex integration and ui cleanup (`9e23ba725`)

### mobile

- 22 · **Baru** — implement role-gated face enrollment and modern attendance settings module (`ae48f2560`)

### petty-cash

- 05 · **Perbaikan** — hapus auto-approve, paksa tiap tahap lewat persetujuan manusia (`18ec3382d`)

### saran

- 18 · **Baru** — add hadiah_saran banner and update form styling (`ec9d7efa2`)

### security

- 02 · **Perbaikan** — tutup RPC process_waterfall_deduction dari anon (`dda1ec3b2`)

### sync

- 03 · **Perbaikan** — disable webhook-sync-order to prevent zombie duplicate orders (`2feee0fe2`)

### timezone

- 12 · **Perbaikan** — enforce Asia/Jakarta timezone globally (`d049b9945`)

### Umum

- 31 · **Perbaikan** — rename all remaining ec variables to prevent minifier collision (`0fef20f87`)
- 31 · **Perbaikan** — PDF export encoding issue and clarify table header (`b7162f9e8`)
- 31 · **Perbaikan** — Import Download and FileText from lucide-react (`520bcea79`)
- 31 · **Perbaikan** — Define missing isExporting and handler functions for PDF/CSV (`5dd87a41f`)
- 31 · **Baru** — Add PDF and CSV export buttons in profit dashboard (`055a1c1b8`)
- 31 · **Baru** — Add profitExport server action for breakdown (`70b23a47c`)
- 31 · **Baru** — Add PDF and CSV export buttons with top 5 breakdown (`da56c6051`)
- 31 · **Baru** — compress inventory photos on server as webp (`4ae55a562`)
- 31 · **Baru** — add outlet inventory workflow and SSO access (`a26130dbc`)
- 30 · **Perbaikan** — backdate Jatiwaringin first opname to Aug 29 (`3273d67c0`)
- 27 · **Perbaikan** — complete reverting package.jsons to yarn format (`e5a4568e0`)
- 27 · **Perbaikan** — revert back to yarn as package manager (`473991d02`)
- 27 · **Perbaikan** — update Dockerfiles to use pnpm for build (`bd2e94278`)
- 27 · **Baru** — sync mitra BEP progress and real-time PnL with POS sales reports (`f15ebc897`)
- 27 · **Baru** — sync menu publishing to order-online website (`756e9fae1`)
- 26 · **Perbaikan** — backdate Paledang first opname to Aug 25 (`920251316`)
- 24 · **Baru** — synchronize KPI metrics, reorder dashboard cards, add realtime support & fix profit calculations (`3f41b8b8e`)
- 24 · **Perbaikan** — backdate Empang first opname to Aug 23 (`dd9ed89d3`)
- 24 · **Baru** — add smart petty cash adjustment (`4331ff63e`)
- 24 · **Baru** — add admin petty cash balance override (`4da62186c`)
- 21 · **Perbaikan** — logic for Cileungsi backdated opname to check finalized status (`d9af8fe8d`)
- 21 · **Perbaikan** — backdate Cileungsi's first opname to Aug 20 (`3b1e9bf8e`)
- 21 · **Baru** — Update user API to support multiple staff outlets mapping (`b5bf107f4`)
- 21 · **Baru** — Add full role editing and multi-outlet selection UI (`52af2f865`)
- 21 · **Baru** — migrate HR data and staff outlet mapping on user branch edit (`29d193cd1`)
- 20 · **Perbaikan** — allow Jagakarsa and Ciseeng to opname twice today (`b8dabe134`)
- 20 · **Baru** — Implement Top-Up Ledger system for outlet budget with AM/Finance approvals and zero-balance handling (`9577bc2a5`)
- 18 · **Perbaikan** — resolve missing headlessui dependency in yarn.lock (`56726d9ac`)
- 18 · **Perbaikan** — change satuan besar, tengah, and kecil into standardized dropdowns matching database SATUAN_OPTIONS (`3eb4a8f3c`)
- 18 · **Perbaikan** — align category dropdown options with actual database categories (FOOD & BEVERAGE, BUMBU, PACKAGING, OPERASIONAL) (`3dbb1ae72`)
- 18 · **Baru** — add inputs for tiered units (satuan besar, tengah, kecil & faktor konversi) in Add Modal (`8175e7f77`)
- 18 · **Baru** — tambah kategori BUMBU ke semua component terkait (`fa05cd8eb`)
- 18 · **Baru** — implement Tambah Bahan Baku modal in admin-dashboard and stok apps (`4106e9cfe`)
- 15 · **Baru** — improve SPV dashboard UI, outlet search & categorize developer, enhance waste unit selection and approval formatting (`5cd7574cf`)
- 15 · **Perbaikan** — resolve typescript type errors (`94f33065d`)
- 15 · **Baru** — use official svg logos for food apps in menu dropdown (`8f179d00b`)
- 15 · **Perbaikan** — guard ledger_stamp_saldo jangan blokir penambahan stok (`272a92907`)
- 13 · **Perbaikan** — remove admin from direct redirect in login page (`07c1323b7`)
- 13 · **Baru** — update admin role access and launcher redirect, add finance modules (`888106d82`)
- 12 · **Perbaikan** — relax node engine constraint to allow node 24 for docker build (`6a78d46b5`)
- 12 · **Performa** — remove framer-motion and client directives for faster page load (`b5b602787`)
- 12 · **Baru** — add SARAN static website with index.html (`4de5060ad`)
- 12 · **Perbaikan** — rename LINKTREE SS to LINKTREE-SS to remove space for Coolify compatibility (`f6e2c852d`)
- 12 · **Perbaikan** — add real files for LINKTREE SS instead of submodule (`98edee515`)
- 12 · **Baru** — add LINKTREE SS static website (`af6467975`)
- 12 · **Perbaikan** — explicitly specify nodejs_23 in nixPkgs to invalidate docker cache (`b070efaca`)
- 12 · **Perbaikan** — set root node version to 23 and register SUKASHAWARMA workspace (`497759d29`)
- 12 · **Perbaikan** — add .nvmrc, .node-version, and nixpacks.toml for Node 23 (`73485a9fe`)
- 12 · **Perbaikan** — set node engine exactly to 23 (`a03d4c50f`)
- 12 · **Perbaikan** — set node version to >=22.12.0 in package.json (`99cf14c03`)
- 12 · **Baru** — add SUKASHAWARMA astro website (`1c4c2b827`)
- 11 · **Perbaikan** — handle corrupted yarn cache by adding clean fallback in all Dockerfiles (`72830ba03`)
- 11 · **Perbaikan** — copy unhoisted node_modules for local next.js binaries (`f62e775e9`)
- 11 · **Perbaikan** — copy root dir correctly and use exact package name for yarn workspace build (`4e1e06c19`)
- 11 · **Perbaikan** — update next.js binary path in dockerfiles (`d856ebe0f`)
- 11 · **Baru** — setup multi-stage dockerfiles for all apps (`ad691ac92`)
- 10 · **Baru** — hide export buttons for Mitra in ReportsView (`6e97cd6fb`)
- 10 · **Baru** — hide Rekap Rincian Item Terjual and Laporan Laci Cash for Mitra view (`5f709a49f`)
- 10 · **Perbaikan** — handle single outlet properly in ReportsView (Mitra mode) (`dfae1c304`)
- 10 · **Baru** — replace orderan view with pos reports analytics dashboard for mitra (`650e9f931`)
- 10 · **Baru** — match riwayat orderan UI with rangkuman penjualan and add profit mitra card to dashboard (`527db9491`)
- 10 · **Baru** — tambah modul Kelola Mitra + saldo historis investasi (`97896112e`)
- 08 · **Perbaikan** — CSV export sesuai filter channel yang aktif di UI (`e74152cf1`)
- 07 · **Baru** — restore buku kas opex features, petty cash topup merge, and salary category (`52a808ec9`)
- 06 · **Perbaikan** — correct date range off-by-one in Laporan (7days: -7 to -6, 30days: -30 to -29) to match Overview (`2358d8e95`)
- 06 · **Perbaikan** — use paginated range() to bypass Supabase PostgREST max-rows=1000 server limit (`b1fead84b`)
- 06 · **Perbaikan** — resolve syntax error in sales page (`bddac1d8c`)
- 06 · **Perbaikan** — unify outlet filter - remove duplicate in Laporan, sync to global outlet_id param (`489abbf7f`)
- 06 · **Baru** — add download laporan csv for semua channel (`7d9979761`)
- 06 · **Perbaikan** — add limit(10000) to overview order queries to prevent row truncation (`4094cbbfe`)
- 06 · **Perbaikan** — add limit(10000) to prevent Supabase row truncation in Laporan (`50aafb7ff`)
- 06 · **Perbaikan** — align overview revenue logic with reports page (`0b49e905e`)
- 06 · **Baru** — tambahkan label endorse di dashboard admin dan finance (`2866184b3`)
- 06 · **Perbaikan** — update petty cash categories to match new db OPEX schema (`da5e58c8b`)
- 06 · **Perbaikan** — resolve petty cash addition for area managers, and update absensi/finance features (`8eb0825db`)
- 05 · **Perbaikan** — atomic order insertion to prevent skipped order numbers (`9fa891bab`)
- 05 · **Baru** — hapus tombol Terima Dana di petty cash crew (`8335a3405`)
- 05 · **Perbaikan** — resolve unused imports and typescript errors (`520c38244`)
- 04 · **Perbaikan** — remove all references to non-existent cancellation_user_name column to fix DB errors (`c4bb3a8fb`)
- 04 · **Baru** — migrate void order flow to manager app (`089418c7f`)
- 04 · **Perbaikan** — resolve typecheck errors and missing packages in admin-dashboard (`0ebf33174`)
- 04 · **Baru** — move void order process to admin dashboard for area manager (`19c7aaa07`)
- 03 · **Perbaikan** — resolve kiosk-online order duplication race condition via soft match (`c16399f90`)
- 03 · **Perbaikan** — resolve duplicate kiosk order and realtime pull sync from xendit webhook (`85f5db21a`)
- 03 · **Baru** — add logo to PDF reports (`ba41a0d2f`)
- 03 · **Baru** — beautify PDF format and remove eksekutif PDF button (`e4920f833`)
- 03 · **Baru** — add Penyesuaian Sistem category in PDF to match official dashboard Gross Revenue (`72a637498`)
- 03 · **Baru** — add Gross Net row with description below PDF grand total (`748d7f2f0`)
- 03 · **Perbaikan** — use true base unit_price for PDF export to show round numbers (`0366cb81a`)
- 03 · **Perbaikan** — correctly separate Pawoon Food Apps from generic food apps (`131a58524`)
- 03 · **Perbaikan** — allow Authorization Bearer token for push order (`5c51904af`)
- 02 · **Baru** — flag unmatched menus and quantities during sync (`ead3ddab8`)
- 02 · **Baru** — update Google Sheets sync payload to use item-level channel mapping (`96ae833a2`)
- 01 · **Perbaikan** — add kru-checklist to spv nav items (`81ad02538`)
- 01 · **Baru** — display GPS location pin in owner dashboard attendance report (`2d888b8ed`)
- 01 · **Baru** — display check-in/out GPS coordinates in admin dashboard attendance table (`5d4baf507`)
- 01 · **Baru** — improve custom select UI and add search functionality for outlet switcher (`f548b10b0`)
- 01 · **Perbaikan** — fetch petty cash from all outlets in area manager dashboard (`cbc5dda9d`)
- 01 · **Baru** — Make Opname monitoring page and modal mobile-responsive (`b6a8f16a3`)
- 01 · **Baru** — Add Detail Opname Outlet page with modern card UI, search filter, and smart formatting (`81905db3e`)

## Juli 2026 (1094)

### admin-dashboard

- 31 · **Perbaikan** — Gross Revenue jadi gross beneran + Gross Profit ikut potong Admin Platform (`2a5daf1d2`)
- 31 · **Perbaikan** — relabel kartu omzet POS reports biar tak menyesatkan (`5879790b0`)
- 29 · **Perbaikan** — correct column names for platform_settlements fetch (`3be07ce78`)
- 29 · **Baru** — integrate platform settlements into P&L and add discrepancy tracking (`f679b48a4`)
- 29 · **Baru** — import settlement food apps (ShopeeFood/GrabFood/GoFood/TikTok Go) (`a708d58fc`)
- 28 · **Baru** — revamp global layout and business tabs to match SukaFinance aesthetics (`1e03e06f6`)
- 28 · **Baru** — add spv info to monitoring aktivitas (`f6a1addc9`)
- 27 · **Perbaikan** — bypass RLS for attendance data in owner dashboard using service role key (`608b406cb`)
- 24 · **Perbaikan** — tampilkan logo brand aktual (GoFood, GrabFood, dll) di form edit harga online alih-alih ikon toko bawaan (`9aed9c150`)
- 24 · **Perbaikan** — bungkus dropdown titik 3 di dalam portal agar posisi fixed tidak terganggu oleh efek animasi dari table row (`822fd932c`)
- 24 · **Baru** — tambahkan filter kategori berbentuk tombol (pills) & perbaiki posisi dropdown aksi agar mengambang (fixed position) (`cf9746ce0`)
- 24 · **Perbaikan** — cegah menu aksi (3 titik) tenggelam/terpotong pada tabel pendek & ubah label harga Online menjadi Food Apps (`19107e1b3`)
- 24 · **Perbaikan** — hapus bug dimana label channel tetap muncul jika tidak dicentang namun harga spesifiknya masih tersisa di database (`522dbd996`)
- 24 · **Perbaikan** — ubah grid per-app pricing dari 2 kolom ke 1 kolom agar tidak meluber pada layar sempit (`4afad0f28`)
- 24 · **Perbaikan** — perbaiki UI form input harga food apps yang terpotong (kurang responsif) (`e1ad37fa4`)
- 24 · **Perbaikan** — cegah timpaan harga channel online dengan harga dasar saat menyimpan menu (`feac0bb67`)
- 24 · **Perbaikan** — ubah label input harga dasar menjadi Harga Offline dan rapikan tata letak modal menu (`80d9cff41`)
- 24 · **Perbaikan** — tangani otomatis error stale Server Action ID dengan auto-reload browser (`37f22e811`)
- 24 · **Perbaikan** — tampilkan pilihan edit harga offline dan online (food apps - seragam & per app) pada modal menu (`7d656be2f`)
- 24 · **Baru** — tambahkan input harga offline dan online (food apps) pada modal menu (`52458030c`)
- 22 · **Perbaikan** — hide POS Kasir and irrelevant channel badges when filtering specific Food Apps (e.g. TikTok Go) (`1fe0af07f`)
- 22 · **Baru** — replace channel filter chips bar with custom dropdown (`c558f2818`)
- 22 · **Baru** — add interactive channel filter chips bar (POS Kasir, All Food Apps, TikTok Go, GoFood, GrabFood, ShopeeFood) with dynamic price headers and badges (`da16ad0e7`)
- 21 · **Baru** — change AdminHub to LeaderHub for leader role (`fcb0300fe`)
- 21 · **Perbaikan** — rename Dashboard Cabang to Leader Dashboard (`bd9d54ce6`)
- 21 · **Baru** — add Leader Dashboard UI with Petty Cash top up, sales monitoring, and stock features (`3d2bd66c1`)
- 21 · **Perbaikan** — fetch mitra users with correct lowercase role and fix username mapping (`de3184d15`)
- 21 · **Baru** — Make outlet selection toggle more intuitive and add selected outlets summary (`715a676f8`)
- 21 · **Perbaikan** — Include available_outlets array in menu payload (`5b0c117c2`)
- 21 · **Baru** — Update outlet selection to checkboxes (`898a048f7`)
- 20 · **Perbaikan** — fix menu package saving bug, add duplicate action, rename migrations (`1c4fc9cc7`)
- 20 · **Perbaikan** — paginate useSalesDaily, use consistent unknown-outlet fallback name (`e14f20822`)
- 20 · **Baru** — add Rekap Bulanan page (`fdfb54487`)
- 20 · **Baru** — add Rekap Bulanan nav item to Bisnis group (`3c1d7e950`)
- 20 · **Perbaikan** — paginate usePcsByChannel to avoid silent row-limit truncation (`42ce5e1a0`)
- 20 · **Baru** — add usePcsByChannel hook (`0ff836b81`)
- 20 · **Baru** — add useHppByChannel hook (`438bb9815`)
- 20 · **Baru** — add buildBusinessReportRows pure aggregation function (`f103468bc`)
- 20 · **Baru** — add monthRange helper for calendar-month periods (`759e3eed0`)
- 20 · **Baru** — add groupChannel pure function (`a81b5585c`)
- 20 · **Baru** — add get_hpp_periode_by_channel RPC for per-channel HPP (`a38184e91`)
- 20 · **Perbaikan** — improve menu modal responsiveness & other fixes (`f58b6ee96`)
- 18 · **Perbaikan** — remove original price strikethrough when channel price is active (`615cdc9a1`)
- 18 · **Perbaikan** — use slug for channel_prices keys instead of uuid (`d05e2c15e`)
- 18 · **Perbaikan** — use slug for channel_prices keys instead of uuid (`a4ac4b391`)
- 18 · **Baru** — add sort functionality to menu management table (`cbcc783d3`)
- 18 · **Perbaikan** — resolve setSkuImage ReferenceError in BahanBakuTable (`b0f61bc67`)
- 17 · **Perbaikan** — fix edit staff form not scrolling to top and silent validation errors (`bb7b92bb7`)
- 17 · **Perbaikan** — fix edit staff form not scrolling to top and silent validation errors (`41540754d`)
- 16 · **Baru** — implement tingkatan satuan and image per SKU (`e3647b037`)
- 16 · **Perbaikan** — mount useSalesRealtime so owner sales dashboard is live (`2b0f5183e`)
- 16 · **Baru** — redesign system health UI (`d5a1f6341`)
- 16 · **Baru** — exclude kiosk role from HR Payroll and Kasbon modules (`af9622cb8`)
- 16 · **Baru** — hard reset outlet data for beta launch (`26d3faddc`)
- 16 · **Baru** — uji cetak langsung ke thermal saat terhubung (logo/ukuran/bold) (`b4da6fbb0`)
- 16 · **Perbaikan** — uji cetak selalu pakai HTML (persis preview) + tunggu logo termuat (`c2821b165`)
- 16 · **Baru** — add UI to manage global upsells, bestsellers, and recommendations (`16fec05ec`)
- 16 · **Baru** — kontrol font, ukuran, tebal & margin di hub layout cetak (`c538ded59`)
- 16 · **Perbaikan** — preview pakai logo statis /logo.png saat brand_logo kosong (`4afa9db91`)
- 16 · **Baru** — tampilkan nomor order di preview & uji cetak struk customer + dapur (`f8cab7f3b`)
- 16 · **Baru** — preview printer pakai logo brand asli (fallback placeholder) (`493aa8963`)
- 15 · **Perbaikan** — drop unused vi import in printLayout test (`e40f9dab7`)
- 15 · **Baru** — hub layout cetak 3 tab + hapus config generik lama (`68d43fcbd`)
- 15 · **Baru** — builder uji-cetak per template (TDD) (`998ae4925`)
- 15 · **Baru** — reader printLayout (global_settings, merge+fallback, TDD) (`203ab9bd6`)
- 15 · **Baru** — nav item Pengaturan Printer di grup Sistem (TDD) (`745cacf24`)
- 15 · **Baru** — route /dashboard/printer (`b73b0dc1a`)
- 15 · **Baru** — UI PrinterSettingsView (koneksi + config + uji cetak) (`8b8de9972`)
- 15 · **Baru** — layer Web Bluetooth printer (connect/print/fallback) (`c8cf37510`)
- 15 · **Baru** — store koneksi printer via useSyncExternalStore (`a56adf079`)
- 15 · **Baru** — printer config localStorage + sample receipt (TDD) (`0034a0a5a`)
- 15 · **Baru** — port ESC/POS encoder untuk printer thermal (`07856e398`)
- 15 · **Perbaikan** — resolve mobile scroll issue and add create bahan baku feature (`ae0221571`)
- 14 · **Perbaikan** — define suka-primary theme color for recipe editor save button (`a6d9d055f`)
- 14 · **Perbaikan** — remove unused Link and rupiah imports in bahan-baku page (`f112f7b33`)
- 14 · **Baru** — add PO price alerts and update bahan baku table (`da8f440f0`)
- 13 · **Baru** — add bahan baku SKU/variant functionality (`3b23febc3`)
- 11 · **Perbaikan** — fix typescript errors blocking vercel deployment (`8f135c41a`)
- 10 · **Baru** — add inventory management and UI tweaks (`67b1384e5`)
- 09 · **Baru** — combine petty cash & monthly expenses in P&L and Expenses page (`d3e022c52`)
- 09 · **Perbaikan** — make Target Harian items collapsed by default (`150427f84`)
- 09 · **Baru** — consolidate reports to unified report hub (`23ee5518c`)
- 09 · **Perbaikan** — fix duplicate active state and move reports to Laporan group (`45fcd2112`)
- 08 · **Baru** — auto-populate PO items from master supplier (`d9c742f15`)
- 08 · **Perbaikan** — provide crypto.randomUUID() for new promo records to prevent bulk upsert heterogeneous array error (`d7b1cd498`)
- 08 · **Perbaikan** — deduplicate promos in savePromosAction to prevent ON CONFLICT DO UPDATE error (`6a9edc4d7`)
- 08 · **Perbaikan** — improve promo save error handling and fix RLS policy for owner (`b2cbf824f`)
- 08 · **Perbaikan** — fix SSR hydration mismatch on datetime input and null price handling in PromoView (`2c64108ed`)
- 08 · **Baru** — implement realtime and server-side optimizations (`cc509d4ee`)
- 08 · **Perbaikan** — improve error handling and UI notifications (`540a308fb`)
- 07 · **Perbaikan** — remove negative margins on sticky promo footer to prevent clipping on tablets (`7ebecb6d3`)
- 07 · **Baru** — kartu COGS lengkap di editor Resep (samain format kartu) (`86aaa0d05`)
- 07 · **Perbaikan** — halaman resep pakai server-client terautentikasi + fix kolom kategori (`0a8624c32`)
- 07 · **Baru** — tampilkan HPP per bahan + margin di editor Resep (`28807a3af`)
- 07 · **Baru** — fungsi hitung HPP resep (murni) + test (`15947b9e5`)
- 07 · **Perbaikan** — Manajemen Resep kosong — kolom menu_items salah (`2963cc48d`)
- 06 · **Baru** — update mitra dashboard, hide daily target, add pdf print report (`24f041295`)
- 06 · **Perbaikan** — correct back button link on guide creation page (`ed6174f54`)
- 06 · **Perbaikan** — pass system_code to savePanduan upsert (`cdb880052`)
- 06 · **Perbaikan** — resolve Next.js 15 params issue in panduan causing empty guide lists (`b959557f6`)
- 06 · **Baru** — implement correct system guide hierarchy and image upload (`2b61dde67`)
- 06 · **Baru** — make daily target dates collapsible, fix daily target backfill migration (`d83a66adc`)
- 06 · **Perbaikan** — restore missing .card component class (`bf16c2318`)
- 04 · **Perbaikan** — bypass open shift constraint for rekap expenses by setting transfer_pusat (`995a64ad9`)
- 04 · **Baru** — improve expenses input UI with custom select and feedback alerts (`297b47244`)
- 04 · **Perbaikan** — update BottomMenus to use pre-aggregated MenuSales data (`c422972ef`)
- 04 · **Perbaikan** — safely handle null menu_name in server action (`3c9880dd3`)
- 04 · **Perbaikan** — await cookies() in menuSales server action (`990f7d75e`)
- 04 · **Perbaikan** — pass cookieAdapter to createSupabaseServerClient in menuSales (`ed4174b7e`)
- 04 · **Perbaikan** — resolve over-fetching in useMenuSales via Server Action (`a90cfd21b`)
- 03 · **Baru** — add mobile swipe navigation and fix initial login lag (`22b8ef210`)
- 03 · **Performa** — lazy-load recharts on profit & expenses pages (`64e24620c`)
- 02 · **Baru** — form input pengeluaran rekap bulanan (upsert, pusat owner-only) (`9b2c9d7e0`)
- 02 · **Baru** — nav Input Pengeluaran (owner/admin) (`254bc3bff`)
- 02 · **Baru** — profit page laba outlet vs perusahaan (exclude pusat dari P&L outlet) (`374207b9f`)
- 02 · **Baru** — expenses page section outlet vs pusat + 14 kategori (`0e9b0b4dd`)
- 02 · **Baru** — replace markdown with tiptap RTE and image upload (`f91ae88ad`)
- 02 · **Baru** — badge angka dinamis untuk pengajuan petty cash pending (`4c9c01e54`)
- 01 · **Perbaikan** — remove date-fns dependency and use native datetime formatting to prevent server build errors (`f2ccb3641`)
- 01 · **Perbaikan** — add date-fns dependency for reports (`57de3ea68`)
- 01 · **Baru** — useExpenses dukung 14 kategori + scope + period_month (`73c12afc9`)
- 01 · **Baru** — computeOutletProfit + computeCompanyProfit (`983dccdcd`)
- 01 · **Baru** — kategori pengeluaran kanonik + deriveScope (`9bf52bb15`)
- 01 · **Performa** — server-side role redirect, remove client bounce (`14b59d11d`)
- 01 · **Baru** — admin role dapat akses penuh (Owner + HR + System) (`3555236af`)
- 01 · **Baru** — label sumber pesanan (Website Online + channel) di Laporan & Overview (`0a2538725`)

### pos-kasir

- 31 · **Baru** — catat diskon promo per-item ke orders.discount_amount (`cf2781d9f`)
- 31 · **Perbaikan** — stop double-subtracting discount/promo in laporan omzet (`e9cbf4c5a`)
- 30 · **Baru** — change void approver role from spv to regional_manager (`27095810e`)
- 30 · **Baru** — remove hard limit on order quantity and add soft limit UI confirmation (`26be77075`)
- 30 · **Perbaikan** — remove invalid column cancellation_user_name from report query and fix date bounds (`f302f627c`)
- 30 · **Perbaikan** — perbarui gambar QRIS statis dengan gambar QRIS Suka Shawarma yang benar (`6eebcb3f4`)
- 30 · **Baru** — tambahkan QRIS statis di modal pembayaran QRIS dan alur foto bukti (`2079cec06`)
- 30 · **Baru** — catat dan tampilkan nama kasir (cashier_name) saat membuat pesanan (`c92fd02ad`)
- 30 · **Baru** — tampilkan nama crew saat request void/batal pesanan (`1133a4ed2`)
- 28 · **Perbaikan** — remove forced petty cash notification modal (`d27232a83`)
- 28 · **Perbaikan** — require verified approver session for WA magic-link approvals (`6fde31d09`)
- 27 · **Perbaikan** — prevent duplicate online order insertion and enforce unique external_order_id constraint (`bedb998c6`)
- 25 · **Perbaikan** — restore await on printReceipt and cache fetchPrintLayout (`7887e9ea2`)
- 25 · **Perbaikan** — do not block UI while printing receipt to fix lag (`5be19d2b6`)
- 25 · **Perbaikan** — optimize thermal bluetooth printer logo raster, add whitespace auto-crop, ESC/POS reset, and Bluetooth filter UI (`56814c647`)
- 24 · **Perbaikan** — perbaiki filter menu food apps agar tampil di semua apps (termasuk TikTok) jika available_online_channels null (`aa876748f`)
- 24 · **Perbaikan** — perbaiki logika kalkulasi harga agar harga baru di admin dashboard tidak tertimpa strike_price lama saat refresh (`5ad20ed65`)
- 24 · **Perbaikan** — hapus tombol cetak ulang struk pada kartu pesanan selesai (`9c6f69fa7`)
- 24 · **Perbaikan** — petty cash balance calculation, clean system design modal alert, and non-overlapping spotlight tour (`71da277bf`)
- 23 · **Perbaikan** — replace close_shift_blind RPC with accurate API route for shift closing (`981bae013`)
- 23 · **Perbaikan** — sync petty cash calculation logic on shift close page (`6aa9671d2`)
- 22 · **Baru** — add RawBT Android Gateway integration & 60% faster Bluetooth chunk transmission (`48ea19822`)
- 22 · **Performa** — optimize database indexes, non-blocking dexie caching, parallelized shift state fetching, and query staleTime (`7ad2b3625`)
- 22 · **Perbaikan** — add missing 'use client' directives to KasirMenuClient, order-manual, useNetworkStatus, and usePromos to resolve build failure (`75501b790`)
- 22 · **Performa** — overhaul performance across order, reports, shift, history, and menu pages (`f921c560f`)
- 22 · **Performa** — add useDeferredValue to menu search input (`e4c36ad58`)
- 22 · **Perbaikan** — scope shift petty cash sales to current day (`a3b40eaed`)
- 22 · **Perbaikan** — filter petty cash sales to pure cash only (`5b42df7c9`)
- 21 · **Perbaikan** — prevent specific outlet menus from leaking globally by filtering available_outlets array (`ce8eec475`)
- 21 · **Perbaikan** — validasi token top-up sebelum cek status (`a18f74e26`)
- 21 · **Perbaikan** — bulatkan harga promo ke rupiah utuh (`6fc8e9f59`)
- 21 · **Perbaikan** — tutup stored XSS di halaman persetujuan bypass & top-up (`5a5d92c38`)
- 20 · **Perbaikan** — fix revenue chart overflowing layout (`4a7235d52`)
- 20 · **Perbaikan** — hide item unique db IDs on reports page (`5a162829c`)
- 18 · **Perbaikan** — destructure isFoodApp prop to fix ReferenceError (`62a4f71c8`)
- 18 · **Baru** — add 'Tandai Sudah Bayar' button for QRIS payment in Food Apps (`06a5a586d`)
- 18 · **Baru** — auto-delete stuck offline orders older than 12 hours (`789bb4bc7`)
- 18 · **Perbaikan** — resolve stuck offline sync by making 401 retryable and adding UI controls (`c68026232`)
- 18 · **Perbaikan** — resolve build error missingAmount duplicate and remove unused queryClient (`12166660b`)
- 18 · **Baru** — add printer connection status badge in briefing banner (`b72a98e8b`)
- 18 · **Perbaikan** — make customer name mandatory, setup numeric keyboard for promo apps, and remove debit button for food apps (`a9c2f70e1`)
- 18 · **Perbaikan** — render computed channel prices correctly and remove strikethrough (`4f7c6b53c`)
- 16 · **Perbaikan** — optimize page load, fix realtime message & sidebar UI (`dd28fac76`)
- 16 · **Perbaikan** — listen to all postgres_changes on attendance to support realtime lock on delete (`beecbbf9e`)
- 16 · **Perbaikan** — resolve realtime delay on attendance and checklist events by fixing RLS and date parsing (`fb941d1ca`)
- 16 · **Perbaikan** — prevent promo leaking to food apps when channel is not selected (`bda4228b5`)
- 16 · **Perbaikan** — make outlet branch text responsive in sidebar (`46878ac83`)
- 16 · **Perbaikan** — fix menu ekstra toggle by adding onConflict to upsert and allowing leader role in kiosk_settings (`82f505ef6`)
- 16 · **Baru** — show all menu portions in info-porsi page with color coding (`c02d665ed`)
- 16 · **Perbaikan** — enforce attendance lock for leader role and fix type errors (`005688191`)
- 16 · **Baru** — add kitchen receipt reprint modal (`58b0d17f2`)
- 16 · **Baru** — logo raster + ukuran/tebal di struk thermal (ESC/POS) (`a24047865`)
- 16 · **Perbaikan** — fix getSetting return type in KasirMenuClient (`5b1237a1a`)
- 16 · **Perbaikan** — use global admin settings strictly and fix realtime updates (`0f50e7488`)
- 16 · **Baru** — restore local overrides for upsells, bestsellers, recommendations (`7804fe292`)
- 16 · **Perbaikan** — make upsell, bestseller, and recommendation settings truly global and admin-only (`34db9da5b`)
- 16 · **Baru** — struk asli (window.print) hormati font/ukuran/tebal/margin terpusat (`4ef20193a`)
- 16 · **Perbaikan** — allow branches to inherit global kiosk settings (upsell, bestseller, etc) from admin (`e439203ab`)
- 15 · **Perbaikan** — jangan skala font struk dapur (default besar → no-regresi HTML) (`c43d6a292`)
- 15 · **Baru** — printReceipt & jalur Bluetooth pakai layout terpusat (fallback aman) (`33c308f7a`)
- 15 · **Baru** — buildReceiptHtml hormati layout terpusat (TDD) (`ed40d6122`)
- 15 · **Baru** — reader printLayout (global_settings, merge+fallback) (`45c0e8656`)
- 15 · **Perbaikan** — trigger bluetooth auto-connect on first user interaction (`667278a85`)
- 15 · **Perbaikan** — trigger bluetooth auto-connect on first user interaction (`c01db7b4b`)
- 15 · **Baru** — add direct web bluetooth printing support for thermal printers (`d4d4f1aa1`)
- 15 · **Perbaikan** — remove url and page number from printed receipt (`621457c97`)
- 15 · **Baru** — update user guide contents for pos kasir (`c6946c14d`)
- 14 · **Baru** — add leader magic-link cancellation approval and fix extra menu hierarchy (`3ee8e521b`)
- 14 · **Perbaikan** — apply auto unavail to local menu items too (`00a053471`)
- 14 · **Baru** — implement paksa aktif menu & realtime sync (`d25d61ef2`)
- 10 · **Baru** — add dev test order button (`c4229a0ce`)
- 10 · **Baru** — add custom modal for scheduled order alerts (`d6e319f70`)
- 10 · **Baru** — show relative ordered time on active cards (`2576307aa`)
- 10 · **Perbaikan** — case sensitivity for 'ambil' & future date parsing (`ab32817c8`)
- 10 · **Baru** — update terjadwal logic to 20m and dynamic cooking time (`872524f09`)
- 09 · **Perbaikan** — correct import path for postToNative (`9ac28bb59`)
- 09 · **Perbaikan** — safepost bridge to avoid crashes on old native shells (`3421f0c51`)
- 09 · **Baru** — offline mode 100% via IndexedDB — order board, order creation, status sync (`b659e6878`)
- 09 · **Baru** — implement offline fallback mode using IndexedDB (Dexie) (`8b4055d13`)
- 09 · **Perbaikan** — remove requested_by column from bypass insert as it doesn't exist in db schema (`0bf647e79`)
- 09 · **Perbaikan** — correct query to use outlet_staff and id column (`a96e3282a`)
- 09 · **Perbaikan** — correct table and column names for staff profile on bypass request (`91dd9b324`)
- 09 · **Baru** — implement bypass absensi via spv approval (`54102d0a5`)
- 08 · **Perbaikan** — integrate min_purchase validation into Kiosk UI and Menu Items (`badcb0708`)
- 08 · **Perbaikan** — refactor global promo to apply individually to each menu item for kiosk ui visibility (`24e92c5fc`)
- 08 · **Perbaikan** — fix promo syncing and global discount display in Kiosk UI (`64f86c7c3`)
- 08 · **Perbaikan** — centralize promo logic across API routes and client hook to enforce constraints (`0eaee6f4d`)
- 08 · **Performa** — move kiosk pages from client-fetch to server-rendered (`cf349629c`)
- 07 · **Perbaikan** — prevent duplicate realtime channel subscription error in usePromos hook (`7235340fb`)
- 07 · **Baru** — add realtime subscription and polling to promos hook so kiosk and manual order screens update instantly when admin changes promo settings (`0d7abc22a`)
- 07 · **Perbaikan** — petty cash real-time issue & spv close window button (`1e4e88b97`)
- 06 · **Perbaikan** — revert internal API usage and fallback to direct client update (`93bc5ce44`)
- 06 · **Perbaikan** — multiple images in guides, internal status update to bypass RLS, guide content update (`8fb0f8a39`)
- 06 · **Baru** — add toast notifications to kasir menu actions (`7b12b6850`)
- 03 · **Perbaikan** — prevent number input value changes on scroll (`9d14548e9`)
- 02 · **Baru** — rewrite Buku Panduan content & illustrations to match current UI (`5c5dcd642`)
- 02 · **Baru** — add dynamic and modern UI for 500, 404, and global errors (`bb10490e8`)
- 02 · **Perbaikan** — update petty cash top-up placeholder to match request context (`aea85c237`)
- 01 · **Baru** — petty cash anti-curang + otomatis + fix Invalid Date (`0068ef1f8`)
- 01 · **Perbaikan** — struk thermal pakai ukuran halaman dinamis (bukan A5) (`f6cd08060`)
- 01 · **Baru** — kasir walk-in — catat pesanan langsung (tunai+kembalian/QRIS, cetak struk) (`f6860465a`)
- 01 · **Baru** — implement security hardening for kasir and distribusi (`b32250931`)
- 01 · **Performa** — verify JWT locally in middleware instead of network getUser() (`4a40cd751`)
- 01 · **Baru** — add Shift Management and Petty Cash UI (`3e308c99b`)
- 01 · **Perbaikan** — logout admin & crew jadi cepat (hindari signOut global yang lambat) (`6e4eb7e52`)
- 01 · **Baru** — enhance stock warning UI with more prominent colors and animations (`7fadc9607`)

### stok

- 31 · **Perbaikan** — buang overload basi buat_permintaan_svc yang bikin submit permintaan gagal (`be42dd344`)
- 30 · **Baru** — allow jatiasih outlet to perform 2 opnames on 2026-07-30 (`1dfb67f81`)
- 29 · **Perbaikan** — use deep imports for @suka/design-system to fix Turbopack module-not-found warnings (`17a8a2a26`)
- 29 · **Baru** — allow 2nd opname today (29/07/2026) as compensation for bug (`89469aff6`)
- 29 · **Perbaikan** — clearer error message when opname already finalized today (`22ea21db4`)
- 29 · **Perbaikan** — stop sending selisih to opname_item upsert (generated column) (`3191e3b0a`)
- 29 · **Perbaikan** — return error from server action instead of throw to surface actual error in production (`48410900b`)
- 28 · **Perbaikan** — replace assertOutletAccessible with direct ownership check in upsertOpnameItems (`092eb1c09`)
- 28 · **Perbaikan** — use server action with service role for opname_item upsert to bypass RLS (`c28670918`)
- 28 · **Perbaikan** — use viewer guard for fetchCrosscheckStok so SPV/leader can open ApprovalModal (`40e1a8521`)
- 28 · **Perbaikan** — allow service_role in create_surat_jalan and format approval modal stock quantities (`8a8bf4579`)
- 28 · **Baru** — Add collapsible left and right sidebars to SPV Monitoring Dashboard (`9fd70cfc2`)
- 28 · **Baru** — split CUP+TUTUP into separate items, enrich ledger detail with waste report info (`5e1777ef7`)
- 27 · **Perbaikan** — close outlet-scope and unauthenticated read gaps in Server Actions (`221c981b6`)
- 22 · **Perbaikan** — resolve Satuan type annotation and pendingApproval state in stok app (`36ad600c7`)
- 22 · **Perbaikan** — resolve minor unused imports and type annotations in stok app (`2e7fa3e5e`)
- 22 · **Perbaikan** — fix ApprovalModal being cut off by bottom navbar (`eedfebfe2`)
- 21 · **Perbaikan** — pulihkan reversal idempoten & item_name di trigger BOM (`a29e3812d`)
- 20 · **Perbaikan** — selaraskan UI approval permintaan dengan gerbang server (`9d27d4ae0`)
- 20 · **Perbaikan** — update role check for kitchen approver in BottomNav (`b18b2ed86`)
- 18 · **Baru** — add frontend specific unit overrides for outlet opname (`3acd25c0a`)
- 18 · **Baru** — add frontend specific unit overrides for kitchen role (`7ceb7f3c2`)
- 18 · **Baru** — use satuan_tengah instead of satuan_kecil for kitchen role in stock opname (`6ea32eeb4`)
- 17 · **Baru** — add outlet filter for kitchen role in manual ledger entry and update rls (`6651db1ff`)
- 17 · **Baru** — implement mutasi antar outlet feature with approvals, courier tracking, and supervisor bypass (`868dc29ea`)
- 16 · **Baru** — implement satuan_distribusi conversion for Permintaan and Surat Jalan (`7ece3e81e`)
- 16 · **Baru** — sinkronisasi estimasi produksi dengan database resep (`050051a98`)
- 15 · **Baru** — refine UI layout for opname, ledger, and permintaan (`08b574502`)
- 14 · **Perbaikan** — fix missing closing div tag in OpnameForm (`292ab7fbf`)
- 14 · **Baru** — add opname logic for gram/ml and magic link approval (`e0838301e`)
- 13 · **Performa** — migrate usePermintaanList to react-query caching (`c1fc21dcc`)
- 13 · **Perbaikan** — debounce waste realtime invalidation, move useSaranItem error log to effect (`bc5c059bc`)
- 13 · **Performa** — narrow remaining select(*) on monitoring view queries (`f5e07fcc1`)
- 13 · **Performa** — narrow select(*) on ledger/opname/stockout query paths (`7ca24a52d`)
- 13 · **Performa** — add per-route loading skeletons (`4d7a64aa1`)
- 13 · **Performa** — add shared route loading skeletons (`c9b8ba2e2`)
- 13 · **Performa** — migrate waste-history page to react-query (`97fc95d19`)
- 13 · **Performa** — migrate waste-approval page to react-query (`bffdaf6ec`)
- 13 · **Performa** — migrate useApprovalList to react-query caching (`e906ce886`)
- 13 · **Performa** — migrate usePermintaanList to react-query caching (`c071cfb9a`)
- 13 · **Perbaikan** — restore error logging in useSaranItem after react-query migration (`12bdf6f7e`)
- 13 · **Performa** — migrate useSaranItem to react-query caching (`7d7fbae0a`)
- 13 · **Performa** — migrate useStokBalance to react-query caching (`bf8c926ee`)
- 13 · **Baru** — group order ingredients by menu item in ledger details (`b8fc64db3`)
- 13 · **Baru** — entry point Riwayat Waste Saya di dropdown CrewDashboard (`1946b98db`)
- 13 · **Baru** — halaman Riwayat Waste Saya dengan realtime + toast status (`1c482d0d2`)
- 13 · **Baru** — realtime subscribe antrian approval waste (`c09ba9de5`)
- 13 · **Baru** — ganti polling manual useStokBalance dengan realtime subscribe (`cecf00e78`)
- 13 · **Baru** — realtime subscribe antrian approval permintaan bahan (`7d7d0e0d8`)
- 13 · **Baru** — realtime invalidate daftar opname per outlet (`26f3238bc`)
- 13 · **Baru** — realtime invalidate riwayat ledger per outlet (`2927a832a`)
- 13 · **Baru** — realtime invalidate untuk monitoring dashboard (SPV/Leader/Crew/Live) (`bf4b0f167`)
- 13 · **Perbaikan** — mount Toaster sonner agar toast waste approval benar-benar tampil (`69ab36b7b`)
- 13 · **Baru** — tambahkan ledger_stok/opname/opname_item/stok_waste_reports ke publication realtime (`8bba48f45`)
- 13 · **Baru** — port useRealtimeChannel & useRealtimeInvalidate dari absensi (`b1a2dd99a`)
- 13 · **Baru** — port realtime debounce & signature primitives dari absensi (`9b6774f9a`)
- 13 · **Perbaikan** — perbaiki 19 test gagal & 10 error type-check pra-eksisting di baseline (`0a1760e53`)
- 11 · **Baru** — add BottomNav to SPVDashboard and optimize mobile layouts (`6c87c80ce`)
- 10 · **Baru** — implement waste approval feature and docs (`214a1b991`)
- 10 · **Baru** — update permintaan, approval, and monitoring SPV features (`d1742464a`)
- 10 · **Baru** — update permintaan UI grid, images, and sorting (`0bd0ffd2d`)
- 10 · **Baru** — fix SPVTable grouping, add manual qty inputs and image support to PermintaanForm (`26dcb84af`)
- 09 · **Baru** — pecah kolom stok aktual menjadi satuan besar & kecil di SPV Dashboard (`df20fad40`)
- 09 · **Perbaikan** — update outlet region categorization for kitchen role (`34d402664`)
- 09 · **Baru** — pecah kolom stok aktual menjadi satuan besar & kecil di SPV Dashboard (`46c13d9a6`)
- 09 · **Perbaikan** — update outlet region categorization for kitchen role (`fee2246aa`)
- 08 · **Baru** — remove opname type selector, default to harian (`a406c2605`)
- 08 · **Baru** — separate order and waste filters in ledger view (`f40635cbd`)
- 08 · **Baru** — display menu item names in ledger for completed orders (`47d40ccd2`)
- 08 · **Perbaikan** — hapus duplikasi label kategori di subtitle item CrewList (`0cd09c006`)
- 08 · **Perbaikan** — grouping 5 kategori baru di CrewList (item core, bumbu, minuman, kemasan, lainnya) (`f8cd4dc5c`)
- 08 · **Perbaikan** — sinkronisasi kategori bahan baku dengan admin-dashboard (`d58311695`)
- 08 · **Perbaikan** — composite unit formatter pakai Math.trunc untuk saldo negatif (`70e883025`)
- 08 · **Perbaikan** — restore no-negative guard + SECURITY DEFINER in ledger saldo migration (`ca5c13780`)
- 08 · **Perbaikan** — atomic saldo stamping + idempotent BOM void reversal (`f18421e6c`)
- 07 · **Baru** — implementasi kategori core untuk monitoring bahan baku (`2de94eff3`)
- 06 · **Perbaikan** — allow remainder >= faktor_tampilan in opname composite input (`9e1fb8fb5`)
- 06 · **Baru** — show composite unit format in SPV dashboard and table (`374a3085c`)
- 06 · **Baru** — show composite unit format in crew dashboard (`1ad86d738`)
- 06 · **Perbaikan** — collapse whitespace in monitoring-live low-item qty display (`873767596`)
- 06 · **Baru** — show composite unit format in monitoring-live board (`2cfcc0116`)
- 06 · **Baru** — batch-join satuan_kecil/faktor_tampilan into monitoring fetchers (`9128aee7d`)
- 04 · **Perbaikan** — clear stale fisik value when composite opname input is invalid (`312d4a5b3`)
- 04 · **Perbaikan** — restructure ledger accordion for a11y and reduce duplication (`305e7e757`)
- 04 · **Baru** — group ledger cards by transaction with inline expand (`5f456575a`)
- 04 · **Baru** — add useLedgerTransaksiList/Detail hooks for grouped ledger (`781225aa6`)
- 04 · **Baru** — add types for ledger transaction grouping (`a6f6b408f`)
- 04 · **Perbaikan** — update monitoring-detail-access test mock for bahan_baku query (`d7afa29e6`)
- 04 · **Baru** — show composite unit format in monitoring detail modal (`475910f76`)
- 04 · **Perbaikan** — reject negative container/remainder values in opname composite input (`b766e0bff`)
- 04 · **Baru** — two-field opname input for composite-unit bahan (`bdeea6830`)
- 04 · **Baru** — show composite unit format in ledger detail page (`c37416d94`)
- 04 · **Baru** — show composite unit format in ledger list cards (`78d6baa33`)
- 04 · **Perbaikan** — handle floating-point carry in formatCompositeSaldo (`74f0dd847`)
- 04 · **Baru** — add composite unit formatter (saldo/delta/opname combine) (`ec794b233`)
- 04 · **Baru** — add satuan_kecil/faktor_tampilan/ref_order_id to types (`ad8d3d1a2`)

### absensi

- 31 · **Perbaikan** — add regional_manager to spv role checks for outlet visibility (`4a09d693b`)
- 29 · **Perbaikan** — perbaiki perhitungan terlambat untuk mengabaikan detik (pembulatan menit ke bawah) (`e0797b9ee`)
- 28 · **Baru** — allow SPV to enroll themselves on the enroll page (`5caae8d26`)
- 28 · **Baru** — group rekap detail by day to show in and out clearly (`a29b260fa`)
- 28 · **Baru** — set default period filter to hari_ini in rekap (`f3162420a`)
- 28 · **Baru** — add custom date range and status filter to rekap (`779aa72f0`)
- 28 · **Baru** — show latest in/out times and delay minutes on staff list (`db520a2ee`)
- 28 · **Baru** — show latest selfie photo on staff list in rekap (`078d93106`)
- 28 · **Baru** — implement server-side face match with invisible env fallback (`f68982971`)
- 28 · **Performa** — implement optimistic UI updates for checklist items to eliminate sluggishness (`9de9f5022`)
- 28 · **Perbaikan** — fix timezone offset in checklist and attendance queries, resolve typescript errors (`3bff9858f`)
- 27 · **Baru** — tambah dukungan pemisahan & gerbang pilihan outlet eksplisit untuk peran SPV sebelum absensi (`c0999cf64`)
- 27 · **Perbaikan** — perbaiki sinkronisasi data absensi via API server-side Service Role & sertakan leader multi-outlet pada Rekap & Papan Kehadiran (`ca5d5a2aa`)
- 27 · **Perbaikan** — tampilkan kartu pilihan outlet seketika tanpa tertahan timeout GPS & tahan checkLocation otomatis sebelum konfirmasi leader (`6ad8dfe99`)
- 27 · **Perbaikan** — bersihkan record duplikat Reza & sertakan role leader/korlap pada pemuatan kandidat wajah di kiosk (`d5e88cde2`)
- 27 · **Perbaikan** — perbaiki relasi PostgREST pada endpoint /api/staff-outlets & pastikan seluruh leader terhubung ke seluruh outlet binaannya (`157eff9c2`)
- 27 · **Perbaikan** — perbaiki ReferenceError selectedOutletId pada AttendanceKioskPanel (`3cd8a0b84`)
- 27 · **Baru** — tambah gerbang konfirmasi pilihan outlet eksplisit sebelum pemindaian GPS & kamera untuk Leader multi-outlet (`feac2423b`)
- 27 · **Perbaikan** — tambah API endpoint /api/staff-outlets bypass RLS client-side & perbaiki header title mobile untuk Leader multi-outlet (`d7ac507bb`)
- 27 · **Perbaikan** — perbaiki cache koordinat outlet pada kiosk & tambah fitur Pintar Auto-Detect outlet terdekat berbasis GPS (`3ddbe2344`)
- 27 · **Baru** — tambah dukungan pemilih outlet (multi-outlet selection) untuk Leader sebelum absen (`c4ec6204b`)
- 27 · **Baru** — izinkan absen masuk sebelum buka outlet tanpa batasan jam (`3802a674c`)
- 22 · **Perbaikan** — panggil ulang izin browser kamera & lokasi pada tombol coba lagi (`5a00158e6`)
- 22 · **Perbaikan** — strictly defer camera stream and location probe until explicit user modal button click (`60245e029`)
- 22 · **Baru** — add custom permission onboarding UI modal and enforce camera & location access (`c7a76e1e1`)
- 22 · **Performa** — implement instant dual-probe geolocation strategy to eliminate timeouts and scanning delays (`bdf8f3f7d`)
- 22 · **Perbaikan** — increase geolocation timeout to 20s and add fallback for indoor satellite fixes (`656fd1c1a`)
- 22 · **Baru** — enhance client-side mock location telemetry detection for Fake GPS apps (`3c5312016`)
- 22 · **Baru** — implement multi-layer anti-fake gps protection, teleportation check, and SPV security alerts banner (`c7ec90bc2`)
- 18 · **Perbaikan** — offline queue tahan-gagal, klasifikasi error server vs offline, timeout HTTP (`cb9891a39`)
- 18 · **Perbaikan** — submit via API web absensi dengan atribusi nyata (outlet_staff_id, GPS device), hapus jalur insert langsung yang tak pernah jalan (`ac75105e5`)
- 17 · **Baru** — threshold tunggal MOBILE_MATCH_THRESHOLD, hapus bypass null-descriptor, guard dimensi & belum-enroll (`d7f69dbb3`)
- 16 · **Baru** — implement location lock and liveness 3s tolerance (`c3b789c98`)
- 13 · **Perbaikan** — stop writing invalid status into cash_advances.status (`9d334390a`)
- 11 · **Perbaikan** — make jam khusus outlet modal layout mobile friendly (`7484066db`)
- 10 · **Perbaikan** — realtime review fixes (cuti badge app-wide, drop dead installments sub, rekap config parity, migration notes) (`b65ba3898`)
- 10 · **Perbaikan** — guard pengaturan live-refresh dari menimpa edit belum tersimpan (`deb294cd0`)
- 10 · **Baru** — pengaturan realtime (config + global_settings) (`7435c3bc2`)
- 10 · **Baru** — manajemen kru (enroll) realtime via outlet_staff (`42925db3a`)
- 10 · **Baru** — rekap realtime (`3a55cc09e`)
- 10 · **Baru** — kasbon realtime (`f7d74bbc2`)
- 10 · **Baru** — cuti realtime + buang polling notifikasi 15s (`adf1763a6`)
- 10 · **Baru** — hook useRealtimeChannel + useRealtimeInvalidate (`7c2a758eb`)
- 10 · **Baru** — util debounce + subsSignature untuk lapisan realtime (`05e2cea30`)
- 10 · **Baru** — publication + replica identity untuk realtime penuh (`e04133a77`)
- 10 · **Perbaikan** — update UI lock, terminology, and fix delay issue (`304fbaeca`)
- 09 · **Baru** — add search bar to Select component (`cdf651990`)
- 09 · **Baru** — add generic loading.tsx for dashboard pages to optimize performance (`f99971c3d`)
- 09 · **Perbaikan** — format jarak ke kilometer jika di atas 1000m di error UI (`8f71896eb`)
- 09 · **Perbaikan** — perbaiki realtime sync jam global dan UX halaman pengaturan (`2d9ba2acd`)
- 09 · **Perbaikan** — parse global settings value JSON string to ensure time validation works (`49954e442`)
- 09 · **Baru** — add search bar for specific outlets (`cb6facccd`)
- 09 · **Baru** — implement global and specific outlet attendance settings (`78467106c`)
- 08 · **Baru** — reject clock-out server-side when outlet shift is open (`beb097bcf`)
- 08 · **Baru** — block clock-out while outlet shift is still open (`e3a680584`)
- 07 · **Baru** — polish Panduan page UI & readability (`bb3e8dc74`)
- 07 · **Baru** — add missing Panduan viewer page + nav link (`f235fc86c`)
- 03 · **Perbaikan** — show rejection note in cuti view when leave is rejected (`8daa6e121`)
- 02 · **Perbaikan** — rekap tampilkan Alpha untuk staff yang sudah absen (RLS embed bug) (`f88ee53a1`)
- 02 · **Perbaikan** — kembalikan pipeline face recognition + ringankan loading via SW cache (`7c30e6b98`)
- 02 · **Baru** — improve location scanning radar animation with MapPin and signal wave effect (`d15559c58`)

### finance

- 28 · **Perbaikan** — fix petty cash RLS violation by using authenticated client and custom RPC (`cb8075de0`)
- 27 · **Baru** — add search and outlet filters to petty cash list (`72ae18fcc`)
- 27 · **Perbaikan** — add image error fallback handler for proof of transfer lightbox (`b20c88b6e`)
- 27 · **Perbaikan** — process finance petty cash via native PostgreSQL SECURITY DEFINER RPC to bypass RLS restrictions (`09d23d301`)
- 27 · **Perbaikan** — enforce service role client and row update verification in processPettyCashFinanceCustomAmount (`c63559994`)
- 27 · **Perbaikan** — add toast notifications, router refresh, and handle null userId for FK constraint (`083ba14f1`)
- 27 · **Perbaikan** — authenticate server action via user cookies when service role key is absent (`67e4d4489`)
- 27 · **Perbaikan** — resolve petty cash disbursement server action error and proof image upload (`a3b2cedea`)
- 25 · **Performa** — add optimizePackageImports for lucide-react and memoize lists to fix lag (`637ddbdca`)
- 25 · **Baru** — antrean approval PO (approve/tolak komitmen) (`6706a9129`)
- 22 · **Perbaikan** — add explicit error handling and status updates for Finance petty cash disbursement approval (`a508040b1`)
- 22 · **Perbaikan** — add hardcoded fallback locations in FinanceApprovalModal to guarantee bank/cash account dropdown is never empty (`fb68d9634`)
- 22 · **Baru** — add lightweight relative date & time formatting to Area Manager, Leader, and Admin Finance dashboards (`473d9e274`)
- 22 · **Baru** — adopt design system brand colors, replace all filter emojis with Lucide icons, and implement photo upload for transfer proof (`ba4a336ff`)
- 22 · **Perbaikan** — add .env.local and fallback defaults in supabase-server to fix Supabase URL/Key runtime error (`9d03b58a2`)
- 22 · **Perbaikan** — resolve syntax error in AreaManager identifiers causing build failure (`4d4b6bdf4`)
- 13 · **Perbaikan** — Add SSR for Korlap and Leader Petty Cash to fix infinite loading (`ca7197ed0`)
- 13 · **Baru** — Mobile-first UI/UX redesign and Next.js SSR migration (`75bc8338b`)
- 13 · **Baru** — make leader dashboard data real (`85fa8d4a1`)
- 11 · **Perbaikan** — prevent korlap/leader from accessing finance layout and add petty cash count to admin dashboard (`ea5371181`)
- 11 · **Perbaikan** — fix korlap routing and layout (`e435bf82a`)
- 11 · **Perbaikan** — harden korlap petty-cash review + fix outlet-access regression (`04f1c77ee`)
- 11 · **Perbaikan** — fix petty cash topup join and mapping in usePettyCash hook (`ab1daa060`)
- 11 · **Perbaikan** — remove leader dashboard button again (`b640af7dd`)
- 11 · **Baru** — add edit functionality to cash locations (`650885b6d`)
- 11 · **Baru** — implement 2-step petty cash approval (Leader -> Finance) (`0e35fd6d2`)
- 11 · **Baru** — add dedicated LeaderLayout that matches finance style (`47c213a8b`)
- 11 · **Baru** — add confirm modal to setoran page (`4c12203ea`)
- 11 · **Baru** — implement setoran cross-check, admin_finance bypass approval, ui enhancements (`e8e3c7c99`)
- 11 · **Baru** — P4 cash deposit two-hop (outlet -> Kas Pusat -> bank) (`f660b357c`)
- 11 · **Baru** — P3 supplier settlement (pay received POs) (`1016a52e4`)
- 11 · **Baru** — P2 payroll disbursement (slips -> cash transactions) (`dd1be63f5`)
- 11 · **Baru** — cash foundation UI (dashboard, transaksi, transfer, rekening) (`f91a9834e`)
- 11 · **Baru** — add leader dashboard and petty cash approval (`3a71bdf98`)
- 10 · **Baru** — scaffold apps/finance (auth + role gate + shell) (`0bed123c2`)
- 10 · **Baru** — P1 treasury DB layer (role, tables, RPCs, RLS, test harness) (`c4f6b6079`)

### db

- 25 · **Perbaikan** — trigger gerbang transisi status PO (tutup lubang UI-only) (`bb19f7095`)
- 25 · **Perbaikan** — policy SELECT purchase_order untuk approver finance (`eb93b9886`)
- 25 · **Baru** — view purchase_suggestion_spv + policy payable purchase (`5f29e58f5`)
- 25 · **Baru** — guards pemisahan tugas + approval finance + riwayat harga (`1d6e37cca`)
- 25 · **Baru** — skema pengadaan — role purchase, PR, termin, riwayat harga (`908d376df`)
- 25 · **Perbaikan** — skip bom automation for historical pawoon import data (`0fa6bf500`)
- 22 · **Perbaikan** — exempt terima_kiriman from ledger no-negative-balance guard (`b9e0edff2`)
- 22 · **Perbaikan** — update migration-performance-indexes.sql to fallback to outlet_staff table (`d57e1d7a3`)
- 21 · **Perbaikan** — reassert ledger_stamp_saldo atomic setelah ranjau timestamp 2030 (`a9dfaab81`)
- 17 · **Baru** — kolom face descriptor mobile terpisah di outlet_staff (native-superapp fase 1) (`df01c92b9`)
- 16 · **Perbaikan** — correct mayones distribution unit and stiker base unit (`5d17c44ec`)
- 15 · **Baru** — seed print_layout defaults into global_settings (`98e670635`)
- 15 · **Baru** — update HR bonus logic to include item-based excess target (`06c5054fe`)
- 14 · **Perbaikan** — sync all menus and fix case-sensitivity in unit conversions (`5af4ca118`)
- 14 · **Perbaikan** — synchronous menu sync and unit conversion bug (`6a2f27abf`)
- 14 · **Perbaikan** — resolve record r is not assigned yet error (`d2b19fd13`)
- 14 · **Baru** — add get_budget_loss_periode RPC for BOM loss allocation (`8b213bfa4`)
- 14 · **Baru** — add get_waste_periode and get_waste_breakdown RPCs (`2612287ab`)
- 11 · **Perbaikan** — reconcile concurrent petty-cash bogor routing fixes (`5b8b765d3`)
- 09 · **Perbaikan** — correct unit conversion for calculate_bahan_baku_request (`4d925919f`)
- 08 · **Perbaikan** — set satuan_kecil to gram for all kg items (`c1926a9ce`)
- 08 · **Perbaikan** — drop kategori check constraint before data patch (`2637cb11e`)
- 08 · **Perbaikan** — migrate all legacy categories to 5 standard categories (`de49081c8`)
- 08 · **Perbaikan** — deactivate SAUS X HOT — item duplikat, hanya 3 saus valid (SAUS CABE/TOMAT, SAUS TOMAT, SAOS SAMYANG) (`275024d0a`)
- 07 · **Perbaikan** — add trigger to auto-sync harga_beli_display when harga_beli is updated (`cc49b6eb4`)
- 07 · **Baru** — seed harga bahan_baku_harga dari data COGS (per satuan-beli) (`de1fa1cf4`)
- 06 · **Baru** — rename SAPI unit from generic 'pcs' to explicit 'blok' (`f9c7931db`)
- 06 · **Baru** — rollout satuan_kecil/faktor_tampilan to KULIT/KEJU/SAPI/GAS (`1d4998b56`)
- 06 · **Perbaikan** — cast uuid columns to text before MAX() in ledger_transaksi_ringkas (`d2d55b318`)
- 04 · **Baru** — add ledger_transaksi_ringkas view for transaction grouping (`13822cc43`)
- 04 · **Baru** — add satuan_kecil/faktor_tampilan for composite unit display (`0a2ed13d7`)
- 04 · **Baru** — commit COGS/BOM automation migrations from 2026-07-04 session (`98c25e0f3`)
- 01 · **Baru** — expenses dua scope outlet vs pusat + upsert RPC (ADR-013) (`70749fc92`)
- 01 · **Perbaikan** — add NOT VALID to constraint to avoid failing on existing data (`14c2caef2`)

### ui

- 25 · **Perbaikan** — hide non-outlet entities (like gudang/kantor pusat) from synced summary (`453f75891`)
- 25 · **Baru** — display all active outlets in sync summary with a 'belum tersinkronisasi' badge for empty data (`977be8385`)
- 25 · **Baru** — split synced pawoon data summary into separate cards for cabang and mitra outlets (`f82a12c10`)
- 25 · **Perbaikan** — adjust date formatting to dd/mm/yyyy and fix timezone offset for pawoon sync summary (`f0c61ae31`)
- 25 · **Baru** — hide synced table when Semua Outlet is selected and show summary of synced outlets instead (`125ee2fb0`)
- 20 · **Perbaikan** — use absolute pointer-events-none wrapper hack to make collapsed sidebar scrollable without clipping popovers on small vertical heights (`8e14e4533`)
- 20 · **Perbaikan** — improve tablet header responsiveness and fix premature sidebar scroll (`d3cd373a1`)
- 20 · **Perbaikan** — ensure sidebar text is visible on mobile when hamburger menu is open (`716758701`)
- 20 · **Perbaikan** — make tablet UI fully responsive by forcing desktop layout and fixing sidebar scroll issue (`f3aaeafaa`)
- 14 · **Perbaikan** — responsive KasirOrderClient warning and format kitchen receipt (`8b36b8d8e`)
- 11 · **Baru** — add loading state to logout button to improve UX (`6f043222c`)
- 08 · **Baru** — update CrewList layout to explicit 5 columns (Nama, Threshold, Sat Besar, Sat Kecil, Status) (`bf7f8fc26`)
- 08 · **Baru** — sync 5 categories in distribusi & stok SPVTable (`19fb07770`)
- 04 · **Perbaikan** — make blinking animation smooth and slightly slower (`091187594`)
- 04 · **Perbaikan** — use inline style tags for blinking animation to guarantee injection (`4a10f3540`)
- 04 · **Perbaikan** — use global css for animate-blink-fast to bypass tailwind v4 config cache (`82f4c9c28`)
- 04 · **Perbaikan** — use custom sharp blink animation for red indicator (`47015bce6`)
- 04 · **Perbaikan** — use circle indicator and fix types (`0af58a3fb`)
- 04 · **Baru** — change default dashboard filter from 7 days to today (`b29f8bfc3`)
- 04 · **Baru** — use period filter for daily targets report (`f0a5fa617`)
- 04 · **Perbaikan** — remove escaped backticks in style attribute (`52f794481`)
- 04 · **Perbaikan** — add Laporan Target Harian to Sidebar menu (`a58d67630`)
- 04 · **Perbaikan** — match active card order details styling with completed card layout (tree design) (`3f79fc506`)
- 04 · **Perbaikan** — restore detailed order items and notes view in kasir cards (`5f7ea8f5d`)
- 04 · **Baru** — revamp kasir pos layout for better layman UX (`91725c34a`)
- 03 · **Perbaikan** — make custom date picker inputs stack responsively on mobile (`0c5c35b18`)
- 03 · **Perbaikan** — fix date picker and branch filter dropdown overflow on mobile (`60236cf69`)
- 03 · **Baru** — replace new tab link with prominent close button in receipt modal (`643ec7dab`)
- 03 · **Perbaikan** — redesign receipt modal for mobile-friendly full-screen layout (`576519123`)
- 03 · **Perbaikan** — increase z-index of receipt image modal to prevent overlapping (`9b98fde4f`)
- 03 · **Baru** — change receipt link to modal viewer (`911b3c1d4`)

### pawoon

- 31 · **Perbaikan** — tutup lubang otorisasi hapus, benerin bug agregasi & sync (`e0e415234`)
- 31 · **Baru** — add dynamic mapping UI for unmapped items during import preview (`2beb63674`)
- 31 · **Perbaikan** — add Custom Amount to mapping to prevent sync errors on adhoc cashier inputs (`773893974`)
- 29 · **Perbaikan** — unmark Ciseeng, awaiting user manual verification (`1951462ee`)
- 29 · **Baru** — mark Mitra Ciseeng as verified (`3a226e3bd`)
- 29 · **Baru** — add verified checkmark to sync status list and verify Mitra Cicurug (`5f15d18e7`)
- 29 · **Perbaikan** — correct tiktok sales_source tag to match DB constraint (`7a7c8f38b`)
- 28 · **Baru** — display inactive outlets with a 'Tutup' badge to allow importing historical data for closed outlets (`319545b56`)
- 28 · **Perbaikan** — use server client in synced page to fix RLS returning empty data (`968bae4e6`)
- 25 · **Perbaikan** — map 'DEPOK' outlet to 'DEPOK SUKMAJAYA' (`6f4ca10b5`)
- 25 · **Perbaikan** — split order_items quantities larger than 10 into chunks to bypass strict DB constraint (`49d39aebd`)
- 25 · **Perbaikan** — add missing mappings for various combo and mix cheese items (`82037a8af`)
- 25 · **Perbaikan** — map 'KOTA WISATA' outlet to 'CIBUBUR' (`01f7a38aa`)
- 25 · **Perbaikan** — add missing mappings for 'EXTRA KEJU' and 'EXTRA KENTANG' without 'FOOD APPS' prefix (`29aee4f4a`)
- 25 · **Perbaikan** — support mapping outlets correctly regardless of 'suka shawarma' or 'mitra' prefix mismatch (`53e0478d8`)
- 25 · **Perbaikan** — fetch all paginated records to accurately calculate the date summary for all outlets (`ce99482e8`)
- 25 · **Perbaikan** — accurately accumulate all item subtotals for receipt grand total calculation (`9cb9760d7`)
- 25 · **Perbaikan** — add alias for cirendeuu typo from pawoon export (`d6b93025c`)
- 25 · **Baru** — redesign summary cards, add synced data recap page, fix void deduction in reports (`a4414f14d`)
- 24 · **Perbaikan** — match total omset calculation, fix constraints (menu_item_name, qty, dates, source) for successful pawoon data sync (`19d9cfd3e`)

### distribusi

- 26 · **Perbaikan** — restrict leader access to assigned outlets only & view-only mode for shipments (`90049e617`)
- 22 · **Perbaikan** — hydrate item verification form from already-saved DB data (`7bba090ea`)
- 22 · **Perbaikan** — hydrate receipt signature state from DB to prevent stuck verification (`52d40b3e5`)
- 16 · **Perbaikan** — convert quantities to distribution unit before displaying in Surat Jalan PDF and Verification form (`29183587c`)
- 16 · **Baru** — scoped realtime for surat_jalan (pusat + outlet) and permintaan_bahan (`93dd1cafb`)
- 16 · **Baru** — REPLICA IDENTITY FULL on surat_jalan for filtered realtime (`57d1ec05e`)
- 16 · **Perbaikan** — default qty_terima to blank and add validations for over-limit and negative values (`cc529cf6d`)
- 16 · **Baru** — tambahkan kode verifikasi di bawah QR Surat Jalan (`ff32eb186`)
- 16 · **Perbaikan** — tangani QR url yang berisi UUID di QRScanner (`93af9c5bd`)
- 16 · **Baru** — print QR hormati font/ukuran/tebal/margin terpusat (`9525ec09b`)
- 16 · **Baru** — print QR hormati layout terpusat (TDD) (`26ce10495`)
- 16 · **Baru** — reader printLayout (global_settings, merge+fallback) (`ec0903529`)
- 15 · **Baru** — add print QR code option for surat jalan (`58920e944`)
- 15 · **Perbaikan** — comprehensive fixes for Surat Jalan UI, verification flow, and HQ stock DB triggers (`d453d872b`)
- 10 · **Baru** — validate qty and merge duplicate items in SuratJalanForm (`1f8b32c6a`)
- 06 · **Perbaikan** — use parseFloat for qty inputs to support decimal values (`544a43d19`)

### portal

- 27 · **Perbaikan** — trim whitespace from password on login (`d3ec762c5`)
- 27 · **Baru** — auto resolve email from username for seamless login (`3166082af`)
- 26 · **Perbaikan** — remove changelog modal and fix typescript compilation dependencies (`463745fcb`)
- 21 · **Perbaikan** — rename Dashboard Cabang to Leader Dashboard (`d7823d895`)
- 21 · **Baru** — grant leader access to admin-dashboard and dynamic module label (`35ee36bd9`)
- 15 · **Perbaikan** — remove hardcoded redirect for leader role so they can access the portal launcher (`be6776898`)
- 15 · **Perbaikan** — compress images before upload and convert to ArrayBuffer to fix SSR upload crash (`c9e010a45`)
- 15 · **Perbaikan** — resolve server component render error caused by require in use server action and unused imports (`126bd62f1`)
- 15 · **Perbaikan** — make form-bahan-baku scrollable within overflow-hidden layout (`776b85f08`)
- 15 · **Perbaikan** — sync form-bahan-baku updates (`1eaab98fd`)
- 11 · **Perbaikan** — bypass launcher for leader on login & remove nested finance sidebar on leader dashboard (`fd95249ca`)
- 11 · **Baru** — add finance app module to launcher for leader (`f1cf94735`)
- 08 · **Baru** — add password visibility toggle in login page (`387a79a6b`)
- 01 · **Performa** — next/image for logo, next/font for body font (`55fa8c014`)

### kasir

- 14 · **Baru** — add extra menu modal in manual order page (`3d07505d0`)
- 11 · **Baru** — Implement web push notification for scheduled orders and vercel cron (`6dbd53299`)
- 11 · **Perbaikan** — renderActiveCard buttons z-index & form submission prevention (`562eff4d5`)
- 07 · **Perbaikan** — fix invisible buttons in global dialogs by replacing undefined suka-orange color (`a21cdc966`)
- 07 · **Baru** — remove stock alert banner, add cancel button, realtime order manual (`acb2efe54`)
- 07 · **Baru** — add review page with approve/reject buttons for petty cash topup (`ba2fd8035`)
- 04 · **Perbaikan** — jamin buka shift reset Dana Operasional ke setoran awal, bukan sisa (`0be82704a`)
- 03 · **Perbaikan** — clear cart and forms on tab switch (`a5cc7f043`)
- 03 · **Baru** — update order manual and food apps logic and texts (`525934558`)
- 03 · **Perbaikan** — ensure logo loads in printReceipt with absolute URL and load wait (`bb951850b`)
- 03 · **Baru** — add logo to receipt (`4d0f0c747`)
- 02 · **Baru** — klik kartu menu berkali-kali untuk tambah quantity, tombol kurangi saja (`143a001cb`)
- 02 · **Perbaikan** — kunci nominal setoran awal Dana Operasional ke input terakhir (`7c8f8f8f3`)

### auth

- 31 · **Baru** — grant regional_manager parity with spv in distribusi and admin-dashboard (`5a88d289e`)
- 31 · **Baru** — grant regional_manager equivalent permissions to spv across modules (`a45927673`)
- 30 · **Baru** — add regional_manager role to replace spv (`6789cadc8`)
- 25 · **Perbaikan** — fix redirect loop for purchasing role (`502544d0e`)
- 25 · **Baru** — add purchasing role and dashboard access (`27b921363`)
- 25 · **Baru** — tambah role purchase (akses admin-dashboard) (`98fd4beeb`)
- 22 · **Perbaikan** — fix 503 error on production login by removing NODE_ENV===development from localhost host checks in portal and middleware (`ea297257b`)
- 22 · **Perbaikan** — dynamic getPortalUrl for middleware redirects on localhost to prevent redirect to production app.sukashawarma.com (`5ee5e9f42`)
- 11 · **Perbaikan** — redirect to portal after sign out (`7dd6464a0`)
- 10 · **Baru** — register admin_finance role + finance app access (`1149969e8`)

### purchase

- 25 · **Baru** — PO purchasing masuk antrean approval finance (`973c09780`)
- 25 · **Baru** — field termin_hari di Master Supplier (`9129affa9`)
- 25 · **Perbaikan** — buang useConvertPrToPo mati + wire riwayat harga per bahan (`1c4a4393c`)
- 25 · **Baru** — halaman Permintaan Pembelian + Harga (`de66f07bd`)
- 25 · **Baru** — halaman Perlu Dibeli (`7c79ae220`)
- 25 · **Baru** — hooks usulan beli, PR, riwayat harga (`af0679748`)
- 25 · **Baru** — role PURCHASE di nav + RoleContext guard (`7475093a1`)
- 25 · **Baru** — aritmetika usulan beli + test (`2cd153260`)
- 25 · **Baru** — computeDueDate + test (`3fe66397b`)
- 25 · **Baru** — predikat role pengadaan + test (`f8c48dfd5`)

### settlement

- 29 · **Baru** — combine shopeefood, grabfood, and gofood into a single Food Apps card in UI (`9ac899b22`)
- 29 · **Baru** — conditionally render 'voucher' instead of 'trx' for TikTok Go (`1cd10b2fb`)
- 29 · **Perbaikan** — count unique transactions using Store order ID instead of rows for TikTok Go (`51ecdc420`)
- 29 · **Baru** — display transaction count in per-platform summary cards (`e051a85a9`)
- 29 · **Perbaikan** — Pawoon comparison always includes food apps + tiktok go omzet (`d6b218d61`)
- 29 · **Baru** — add outlet selector to filter reconciliation per outlet (`44567eb4f`)
- 29 · **Perbaikan** — filter Pawoon comparison to only outlets in settlement files (`c297b08ab`)
- 29 · **Perbaikan** — query sales_daily_spv instead of scoped view for Pawoon comparison (`f3c631a53`)
- 29 · **Perbaikan** — use sales_daily_scoped with sales_source for Pawoon comparison (`548812ff2`)
- 29 · **Baru** — 4-in-1 multi-platform import with reconciliation vs Pawoon (`4ba1ee1c4`)

### mitra

- 21 · **Baru** — reorganize dashboard, separate tabs into pages with MitraOutletContext (`e13a67c50`)
- 21 · **Perbaikan** — add missing Activity icon import (`d7771c574`)
- 21 · **Baru** — add RevenueTrendChart and BEP progress bar for advanced UX (`4501cce60`)
- 20 · **Baru** — add admin page for kelola mitra (`b2023441b`)
- 20 · **Baru** — add outlet drawer with 6 tabs (`f21be86c2`)
- 20 · **Baru** — add /dashboard/mitra with outlet cards (`d4147d040`)
- 20 · **Baru** — add Portal Mitra nav group, update navConfig tests (`7596b0492`)
- 20 · **Baru** — redirect MITRA to /dashboard/mitra and update route guard (`fa0269ca7`)
- 20 · **Perbaikan** — fix RLS policy column outlet_staff.id (not user_id) (`3ac6fea1d`)

### profit

- 28 · **Perbaikan** — automatically calculate HPP for combo packages from components (`4e42eba4e`)
- 28 · **Baru** — add search and sort to item summary table (`4e8756026`)
- 28 · **Baru** — require outlet selection before loading heavy data (`e1500954d`)
- 28 · **Baru** — add loading ui for long queries (`058d44e5f`)
- 28 · **Performa** — use Promise.all to drastically speed up order items fetching (`ed741d1b9`)
- 28 · **Perbaikan** — correct unterminated template literal in router push (`ff1f9e723`)
- 14 · **Baru** — surface Kerugian Waste in headline, breakdown table, and net profit (`d26324ca1`)
- 14 · **Perbaikan** — add waste edge-case tests, dedupe OutletProfit interface (`74ca4086a`)
- 14 · **Baru** — add wasteValue param to computeProfit/computeOutletProfit (`5d455a586`)

### monitoring

- 21 · **Baru** — synthesize offline crews on map so all present staff are visible even without live connection (`a1a9ad19b`)
- 21 · **Baru** — track device type and show different map icons for KASIR vs PERSONAL devices (`4df854451`)
- 21 · **Perbaikan** — Fix dropdown z-index overlap issue (`34c163a13`)
- 21 · **Baru** — add advanced GPS telemetry with speed, heading, accuracy, and radar UI (`122c71665`)
- 21 · **Perbaikan** — remove truncation from outlet name in map popup and clean up imports (`75b3c490a`)
- 16 · **Perbaikan** — add synonyms (pcs/lembar/bungkus/pack) and satuan_tengah mapping for recipe projection (`4faadb318`)
- 16 · **Perbaikan** — fix unit conversion logic (gram to kg) and restore physical stock protection for crew view (`e49a2a084`)
- 16 · **Perbaikan** — fix threshold saving issue by introducing server action to save to outlet_reorder_point (`e8cda207a`)

### petty-cash

- 27 · **Perbaikan** — migrate finance forward action to server action to bypass RLS (`ca1a943e8`)
- 27 · **Perbaikan** — fix Server Action undefined serialization error in Finance app, implement petty cash void feature, and fix force modal overlay (`ea98d271d`)
- 27 · **Baru** — add always-visible finance note input and display finance note badge across AM, Leader, and Crew screens (`36a8e2187`)
- 22 · **Baru** — enable Finance transfer proof image upload and viewing across Leader, Area Manager, and Crew flow (`994e2cfeb`)
- 22 · **Baru** — refactor petty cash flow, add outlet bank details, leader outlet selector, and auto-formatted Rupiah input (`2aab7bbc6`)
- 11 · **Perbaikan** — fix korlap routing, add outlet column and fix UI TS errors (`bcb061429`)
- 03 · **Perbaikan** — drop existing add_petty_cash function before replacing to avoid return type error (`c61728a2f`)
- 03 · **Perbaikan** — separate petty cash expenses to avoid constraint conflict (`beb534699`)

### reports

- 25 · **Baru** — enhance petty cash modal with topup history and fix shift fetch query bug (`0e5cf228d`)
- 25 · **Perbaikan** — paginate orders fetch to avoid PostgREST 1000-row truncation (`df8a9b6cc`)
- 24 · **Baru** — implement 4-card flow Gross Revenue -> COGS -> Admin Platform -> Gross Profit (`bd5c3aac2`)
- 22 · **Perbaikan** — resolve double-counting of promo_subsidy and item subtotal difference so Admin and POS Kasir match 100% exactly (`883540962`)
- 22 · **Perbaikan** — ensure all menu discounts, manual discounts, and promo subsidies across all channels (POS Walk-in & Food Apps) are included in Total Potongan (`7672bc541`)
- 22 · **Baru** — add TikTok Go channel support, channel/payment/status filters, and search to POS Kasir and Admin reports (`9ef730403`)
- 22 · **Baru** — add Net Revenue and Total Deductions KPI cards and breakdown across POS Kasir and Owner Dashboard (`6188cf690`)
- 04 · **Perbaikan** — use total_amount instead of total for void queries (`d1ae87325`)

### diagram

- 10 · **Perbaikan** — klasifikasi 4-aliran — pakai anak langsung .edgeLabels (Mermaid 10 duplikasi label) (`ad1080037`)
- 10 · **Baru** — pan/zoom, search, dan filter 4-aliran (klasifikasi edge pasca-render) (`9f51ee337`)
- 10 · **Baru** — dashboard shell — rail kiri legenda+filter & toolbar kanvas (`0858809ce`)
- 10 · **Baru** — lengkapi nodeData non-absensi dgn status/aliran/objek DB/related (`6a54e2540`)
- 10 · **Baru** — drawer detail komprehensif (status, aliran, objek DB, path, node terkait) (`369e61877`)
- 10 · **Baru** — skema nodeData komprehensif untuk node absensi (fakta terkoreksi) (`b42a59120`)
- 10 · **Perbaikan** — perbaiki classDef absen, hidupkan GPSCheck, koreksi alur clock-in E2E (`d6035aef6`)

### enroll

- 20 · **Perbaikan** — hapus cross-outlet check yang terlalu ketat (`c0933fa61`)
- 20 · **Perbaikan** — kirim JWT via Authorization header ke API route (`5081cd609`)
- 20 · **Perbaikan** — pindah ke server-side API route untuk bypass RLS (`656706f00`)
- 20 · **Perbaikan** — 4 bug fixes pada flow enrollment (`8dc699611`)
- 20 · **Perbaikan** — deteksi RLS silent block dan error upload storage (`733785132`)
- 18 · **Perbaikan** — gunakan videoRef untuk saveAuto agar tidak stale closure (`205942496`)
- 17 · **Baru** — enrollment Android menulis kolom face_descriptor_mobile, kolom web tak disentuh (`081a12567`)

### waste

- 14 · **Baru** — surface Budget Loss (BOM) and Gap % on waste analytics page (`1f00b5898`)
- 14 · **Perbaikan** — move wasteGap doc comment to JSDoc above function (`3c1089a47`)
- 14 · **Baru** — add computeWasteGap pure function for BOM budget variance (`1ba16602e`)
- 14 · **Baru** — add waste analytics page for owner/admin (`17a18a11b`)
- 14 · **Perbaikan** — align WasteTrendChart styling with sibling chart conventions (`1dedd9cf5`)
- 14 · **Baru** — add WasteTrendChart component (`4cb627f66`)
- 14 · **Baru** — add pure aggregation functions for waste breakdown views (`f6dc6bd14`)

### area-manager

- 24 · **Baru** — tampilkan nama & role pengaju (misal: Diajukan oleh: Reza (Leader)) pada kartu & riwayat petty cash (`1f22c63a9`)
- 22 · **Performa** — optimize query performance with server-side SQL filters and add Supabase Realtime with 0ms optimistic UI updates (`b4207281d`)
- 22 · **Baru** — add top tabs navigation and status sub-filters for Area Manager petty cash (`aa1bb17af`)
- 22 · **Perbaikan** — use server action to bypass browser RLS when fetching petty cash topups (`a3052352a`)
- 22 · **Perbaikan** — update filter logic for BOGOR region and include pending status (`d03bf21e1`)
- 22 · **Perbaikan** — filter petty cash requests to BOGOR region outlets only (`eb65f1c0d`)

### dashboard

- 25 · **Perbaikan** — redirect superadmin & admin to rangkuman penjualan di pusat laporan (`fad75b09e`)
- 23 · **Baru** — redirect admin to reports, rename shift pos to rangkuman penjualan, and set default filter to thisMonth (`f94a06fae`)
- 18 · **Baru** — add OutletCombobox, sync daily target with date filter, and fix duplicate keys (`594151ee6`)
- 18 · **Perbaikan** — update sales channel labels and add outlet uppercase migration (`edfdc2fdf`)
- 18 · **Perbaikan** — link DailyTargetBoard to global filter and fix KpiCards shaking bug (`3c374531c`)
- 16 · **Perbaikan** — owner dashboard filter lag and strict crew bonus division (`6fb0864d4`)

### resep

- 28 · **Baru** — refactor hpp dashboard layout and implement auto-calc mitra hpp (`a05b09300`)
- 24 · **Baru** — add inline edit for selling prices per channel in HPPView (`e1fd92240`)
- 08 · **Baru** — auto-isi satuan resep_item dari kemasan_satuan bahan (`63bb9c38a`)
- 07 · **Perbaikan** — sort menu table by category sort_order and menu_item sort_order (`b19ca0b06`)
- 07 · **Baru** — add interactive margin slider and dynamic selling price calculation (`c225c1253`)
- 07 · **Perbaikan** — correct unit display to kemasan_satuan and align table columns to match design (`a245a13ca`)

### guides

- 15 · **Perbaikan** — revert accidental deletion of POS Kasir guides and restore from old guides table (`ad632c459`)
- 07 · **Baru** — seed script for absensi guide content + pos gaps (`39ba0271b`)
- 06 · **Perbaikan** — improve admin list ui, handle ts errors, remove modal, fix save return id (`8b7651456`)
- 06 · **Perbaikan** — install tailwind typography for html rendering (`e29aaaa54`)
- 06 · **Perbaikan** — merge POS guides into system_guides and render HTML (`0a71d95f8`)

### targets

- 22 · **Perbaikan** — reset per-outlet overrides when setting daily target for all outlets (`234cf2533`)
- 21 · **Perbaikan** — disable submit button if invalid, fix pos-kasir realtime subscription table name (`5888856df`)
- 21 · **Perbaikan** — add validation for message body and error alert (`4d12e110e`)
- 21 · **Perbaikan** — Use dummy UUID instead of empty array to prevent PostgREST type error for p_outlet_ids (`8f5fd8a41`)
- 21 · **Perbaikan** — Pass empty array instead of null for audienceAll message outlets (`0190fae6e`)

### bluetooth

- 21 · **Baru** — implement auto-retry mechanism for GATT connection to improve reliability (`a0f7a96e4`)
- 21 · **Perbaikan** — mitigate GATT discovery race condition on Android and prevent BLE buffer overflows (`e38944cc9`)
- 21 · **Perbaikan** — use acceptAllDevices and add Nordic UART UUID to support more generic thermal printers (`2a7ddd111`)
- 21 · **Perbaikan** — resolve auto-connect state lock and use secure requestDevice call without timeout (`cb14251c7`)

### hpp

- 01 · **Baru** — Profitabilitas tiga tingkat (HPP + Laba Kotor) (`e8a73c35c`)
- 01 · **Baru** — hook useHpp (baca get_hpp_periode) (`326b5122f`)
- 01 · **Baru** — helper computeProfit (laba kotor/bersih + margin) (`3788e12cd`)
- 01 · **Baru** — snapshot harga surat jalan + view/fungsi HPP periodik (`4abba868b`)

### realtime

- 16 · **Baru** — add useRealtimeChannel + useRealtimeInvalidate (stable channel name, @suka/auth client) (`4670b1c16`)
- 16 · **Baru** — scaffold @suka/realtime package + lift debounce/signature utils (`9801a964e`)
- 07 · **Perbaikan** — add kiosk and order items to realtime, fix topup reject ui, fix per-outlet queue (`39a7efb76`)
- 04 · **Perbaikan** — update target progress realtime logic in pos-kasir and admin-dashboard (`df55b5a97`)

### bom

- 25 · **Baru** — catat komponen paket di ledger + hitung bahan unik di kartu transaksi (`d580f81da`)
- 25 · **Perbaikan** — pulihkan logika paket/combo yang terbuang saat guard Pawoon ditambahkan (`039ae50df`)
- 01 · **Baru** — implement bill of materials automation and resep management ui (`62aa5ad59`)

### hooks

- 14 · **Baru** — add useBudgetLoss hook for BOM loss allocation totals (`5ade4ae5c`)
- 14 · **Baru** — add useWasteBreakdown hook for owner/admin waste analytics (`4bd1feed9`)
- 14 · **Baru** — add useWaste hook for scoped waste totals (`7031455fd`)

### pos-reports

- 22 · **Baru** — replace Kategori Produk card with Total Menu Terjual card following active filters (`ec67d8740`)
- 22 · **Perbaikan** — safeguard analytics arrays and objects to eliminate 500 runtime error (`a8b968e11`)
- 20 · **Baru** — add item breakdown table, promo discount distribution, filters, and sort (`5c53b1831`)

### attendance

- 09 · **Baru** — add overwrite_all option in global config (`3a23fdd79`)
- 09 · **Perbaikan** — fix telat_menit persistence and config fallback (`3fcddcc85`)

### bahan-baku

- 20 · **Baru** — add harga beli to sku badge in admin dashboard (`2b4a39a69`)
- 20 · **Baru** — update sku badge format to show nested hierarchy with arrows (`93ca37566`)

### build

- 17 · **Perbaikan** — tambah dependency kotlinx-coroutines-play-services yang hilang (LocationHelper.await) (`4dbe46229`)
- 07 · **Perbaikan** — update workspace build scripts in package.json to be compatible with yarn 1/npm (`6859508cb`)

### debug

- 17 · **Perbaikan** — request izin kamera + busy state tombol capture di FaceDebugScreen (`24dc32f81`)
- 17 · **Baru** — FaceDebugScreen untuk kalibrasi model & threshold (SPV/admin only) (`1a356a723`)

### design-system

- 22 · **Baru** — add browser-native compressImageToWebP utility and integrate into upload flows (`1646bcaa9`)
- 22 · **Perbaikan** — handle ChunkLoadError gracefully with auto reload (`060478fd8`)

### kiosk

- 21 · **Baru** — display device coordinates on location invalid error screen (`335d2fa50`)
- 08 · **Perbaikan** — resolve unauthenticated promo sync and checkout crash (`1189a47f3`)

### ledger

- 14 · **Baru** — include ingredient name in stock deduction error message (`9a70098ae`)
- 13 · **Baru** — group surat jalan items in list and fix inbound filter (`dddb1de30`)

### manager

- 31 · **Perbaikan** — stop double-subtracting discount/promo in laporan omzet (`6329762f9`)
- 30 · **Baru** — implement dashboard and reports for regional manager (`29e4fa03f`)

### nav

- 14 · **Baru** — add Kerugian Waste nav item for OWNER/ADMIN (`25015b7cf`)
- 01 · **Baru** — role-based admin menu + cross-app POS/admin links (`4c6939b0f`)

### owner-dashboard

- 22 · **Perbaikan** — query discount_amount and promo_subsidy directly from orders so Total Potongan and Net Revenue match POS Kasir exactly (`c41fecb31`)
- 22 · **Perbaikan** — expand KPI card grid layout and remove text truncation so large currency numbers are fully legible (`dad7de59b`)

### panduan

- 06 · **Baru** — support multiple images with optional titles in guides (`7f8e2ba22`)
- 03 · **Perbaikan** — change back button to route to /kasir instead of portal (`78d561a61`)

### permintaan

- 16 · **Perbaikan** — revert pembulatan calculation to use kebutuhan instead of saran_qty (`811c8391c`)
- 16 · **Perbaikan** — fix saos cabe DB mapping & unit formatting in PermintaanForm (`4cf7de8c7`)

### role

- 17 · **Perbaikan** — wire gate NavigationManager ke navigasi MainShell + test denial role non-operasional (`802875809`)
- 17 · **Baru** — sinkronkan gating ke role kanonik ekosistem (crew/kasir/spv/leader/... ganti manager/cashier) (`eccc9f4d4`)

### shift

- 22 · **Perbaikan** — update get_petty_cash_balance to strictly compute active shift balance (starting + topups - expenses) (`89e9c4b55`)
- 22 · **Baru** — update Buka Shift logic so starting petty cash automatically inherits the remaining ending petty cash balance of the last closed shift (`45fbfed4d`)

### types

- 18 · **Perbaikan** — fix remaining ts errors for DailyTargetBoard and Outlet (`8058d8e7e`)
- 04 · **Perbaikan** — resolve type errors in historical targets (`077f943e5`)

### all

- 31 · **Perbaikan** — auto-reload on Next.js ChunkLoadError 500 across all apps (`f4952220b`)

### api

- 07 · **Perbaikan** — map approve/reject actions to correct DB status enum (`d4e95218f`)

### ci

- 22 · **Perbaikan** — catch renamed migrations in timestamp lint, tidy shell quoting (`59985d54a`)

### config

- 17 · **Baru** — kredensial Supabase via BuildConfig (override lewat local.properties) (`60e5f18e0`)

### cron

- 14 · **Baru** — add cancel-expired orders cron job (`60dfccfce`)

### data

- 17 · **Baru** — profil staff Android membaca face_descriptor_mobile (bukan kolom web) (`3ce6c5126`)

### docs

- 07 · **Perbaikan** — escape </script> literal di kasus SEC-09 (`0ef9c7d3c`)

### expenses

- 14 · **Baru** — add read-only Kerugian Waste summary card (`c932c04d5`)

### leader

- 22 · **Perbaikan** — make Serahkan ke Crew button interactive directly in status column and aksi column (`0c2767310`)

### mapping

- 31 · **Perbaikan** — map Custom Amount to Ice Tea (`3eebfa9eb`)

### menu

- 21 · **Perbaikan** — pass unfiltered items to MenuView and handle search filter on client side to prevent combo options disappearing (`cdc75ac6e`)

### mobile

- 09 · **Perbaikan** — use Linking.openURL to handle external webview intents like whatsapp (`c3e4c0932`)

### multi-outlet

- 27 · **Baru** — sertakan leader multi-outlet pada pendaftaran wajah enroll, monitor checklist, dan API pos-kasir (`6cf27a83a`)

### order-manual

- 21 · **Perbaikan** — fix reversed strike price and filter online-only menus (`2726a2b23`)

### outlet-switcher

- 16 · **Perbaikan** — allow SPV to view all outlets in OutletSwitcher (`ed1b76da2`)

### papan-order

- 21 · **Baru** — tampilkan isi menu combo/paket dengan hierarki parent-child di papan order dan struk cetak (`457e002d0`)

### pawoon-profit

- 29 · **Baru** — add Food Apps + TikTok Go combined channel filter (`16c8ab133`)

### print

- 16 · **Perbaikan** — logo diperkecil, judul outlet ikut setelan ukuran, hapus subtitle 'Suka Shawarma' (`713ed8dfe`)

### print-layout

- 16 · **Perbaikan** — parse nilai string JSON dari kolom TEXT global_settings (`e021e4aef`)

### prod

- 17 · **Perbaikan** — hapus mock embedding, fallback client mock, nama dummy, bottom nav dekoratif & tombol bypass debug (`dc8e94b1f`)

### promo

- 17 · **Baru** — add sync to order online toggle (`732c036db`)

### pwa

- 29 · **Perbaikan** — allow /~offline route in middleware public paths to fix SW precache fetch error (`e44c5b245`)

### rls

- 20 · **Perbaikan** — tambah admin/admin_hr/owner ke auth_is_supervisor() (`4abe75d18`)

### rpc

- 29 · **Perbaikan** — fix get_my_target_progress 500 error for null outlet staff and multi-outlet users (`83642a55c`)

### security

- 01 · **Baru** — implement blind opname and add reports dashboard for shrinkage and voided orders (`148c188d7`)

### sw

- 18 · **Perbaikan** — only cache GET requests to prevent POST failure; don't break sync queue on network error (`6cb8a7453`)

### sync-pos-sales

- 01 · **Perbaikan** — apply smart detection for online orders and restore edge function (`e11aeebbe`)

### targetsview

- 21 · **Perbaikan** — Bypass PostgREST RPC empty array/null bug by inserting directly for audienceAll (`936bcb4c5`)

### treasury

- 22 · **Perbaikan** — resolve empty bank/cash account dropdown in Finance approval modal with fallback data and updated RLS read policy (`25ee63054`)

### trigger

- 21 · **Perbaikan** — fix negative stock check for order cancellation (`27cafb942`)

### Umum

- 31 · **Baru** — show overlapping system data in Pawoon preview UI (`b143abda6`)
- 30 · **Perbaikan** — update staff outlet_id dynamically based on check-in location (`e0d2b64d9`)
- 30 · **Baru** — bypass qris modal and add debit card for food apps (`086b1ad75`)
- 30 · **Perbaikan** — correctly add cashier_name to POS reports table without destroying file (`b44f7ce9d`)
- 30 · **Baru** — tambahkan cashier_name di dashboard kasir dan laporan POS admin (`2742228c4`)
- 30 · **Baru** — show pending void request info and crew name in histori (`3f5e60780`)
- 29 · **Baru** — leave request image upload, popup viewer, and query relations fix (`57d375551`)
- 29 · **Baru** — add channel filter to Laba Kotor + custom menu display order (`85ba6ea3b`)
- 29 · **Perbaikan** — correct item.channel bug in Pawoon tracker + switch profit report to NET methodology (`531e74c97`)
- 29 · **Perbaikan** — update voided order status on re-import instead of skipping - ensures cancelled orders in Pawoon Excel update existing DB records (`1c65f1511`)
- 29 · **Perbaikan** — exclude cancelled/void orders from profit report, only count completed orders (`9d03a728e`)
- 29 · **Baru** — channel-aware sales tracking - add channel to order_items, backfill, update import & profit report (`c336b556e`)
- 29 · **Baru** — implement toleransi absensi and sync outlet test coordinate (`6426e029a`)
- 28 · **Baru** — add pawoon gross profit reconciliation report with auto +10% mitra HPP calculation (`51c27466b`)
- 28 · **Perbaikan** — resolve type-check errors across finance, pos-kasir, and stok modules (`ac2db9a5e`)
- 28 · **Baru** — exclude outlet tes from admin dashboard reports and filters (`d44f335b8`)
- 28 · **Perbaikan** — remove unused supabaseUrl (`877398814`)
- 28 · **Perbaikan** — remove unused makeServiceClient imports after authedClient refactor (`268609da0`)
- 28 · **Perbaikan** — refactor requireRole and getRequestStaff to use authed client to bypass missing SUPABASE_SERVICE_ROLE_KEY (`c05787450`)
- 28 · **Perbaikan** — add fallback env vars for supabase server actions to prevent supabaseKey is required error in production (`3fd1dfe91`)
- 28 · **Perbaikan** — refactor finance petty cash proof upload to Server Action using FormData (`0f5a5de2d`)
- 28 · **Perbaikan** — date picker clipping UI in period filter and resolve TS errors (`e613e4e07`)
- 28 · **Perbaikan** — close server-action authz gaps and RLS holes found in cross-app audit (`986792b5f`)
- 27 · **Baru** — HPP & Distribusi Mitra dashboard with Auto +10% bulk update (`ce1d14f02`)
- 27 · **Baru** — add multi-outlet leader monitoring, cross-outlet attendance badges, website order mode POS, and clean UI enhancements (`7e2e66bd1`)
- 25 · **Perbaikan** — resolve duplicated return statement in supplier page (`04b2ac2fd`)
- 25 · **Baru** — custom petty cash approval amount for finance with note (`bae04a9d7`)
- 25 · **Perbaikan** — include completed petty cash topups in owner dashboard report (`37389dd3f`)
- 25 · **Perbaikan** — exclude kiosk role from enrollment list (`c63d9e81a`)
- 25 · **Perbaikan** — correct syntax error caused by overly broad regex replacement (`458901455`)
- 25 · **Perbaikan** — resolve stale closure in ActiveOrderCard handlers preventing order completion without refresh (`f2b53e21a`)
- 25 · **Perbaikan** — preserve time component in petty cash expenses by merging created_at time with expense_date (`64d5b7021`)
- 25 · **Perbaikan** — format petty cash time correctly in Asia/Jakarta timezone (`71fdf2580`)
- 25 · **Baru** — route all void verification requests to central number 085885497377 (`57b60fe9d`)
- 25 · **Perbaikan** — clear pos_gate_bypassed_types from sessionStorage on logout so bypass doesn't bleed to other outlets on same browser (`cbdc5412d`)
- 25 · **Baru** — set default open hour 13:00 and close hour 22:00 for new outlets (`ec77500a8`)
- 25 · **Baru** — add open and close hours to outlet form in admin (`4d217822d`)
- 25 · **Baru** — sort menu items by price ascending then alphabetically (`73123d71d`)
- 24 · **Baru** — tampilkan nama user & role (misal: Reza - Leader) dan batasi pengajuan topup petty cash hanya untuk leader (`73c4d626d`)
- 24 · **Baru** — Pengetatan POS Kasir - Pesanan Wajib Cetak Struk Pelanggan Sebelum Status Selesai (`092200372`)
- 24 · **Perbaikan** — Hapus border garis hitam pada box informasi pelanggan di POS Kasir (`aaf933ac9`)
- 24 · **Baru** — Tampilkan nama pelanggan (customer_name) secara menonjol pada setiap kartu pesanan di POS Kasir (`8f2a232cd`)
- 24 · **Baru** — Ubah status pesanan #3 ke diproses & tambahkan tombol Cetak Struk Ulang pada kolom Selesai / Lunas (`cc7249823`)
- 24 · **Perbaikan** — Format teks kolom Alasan / Keperluan Petty Cash agar dapat dibaca utuh tanpa terpotong (wrap multi-line) (`2b65d45a6`)
- 24 · **Perbaikan** — Update Koordinat Lokasi Outlet SUKA SHAWARMA CICURUG & Perjelas Toleransi Geofence Absensi (`3b988ccfd`)
- 24 · **Baru** — Jadikan Form Rekening Bank Outlet (Nama Bank, No Rekening, Atas Nama) Wajib Diisi Saat Pengajuan Top Up Petty Cash (`ece11274d`)
- 24 · **Perbaikan** — Sinkronkan Harga Dasar dan Harga Channel Online (PAKET MOOD) pada Form Edit & Tabel Admin Menu (`c50a4fb23`)
- 24 · **Perbaikan** — Tampilkan harga coret dan harga dasar bersih tanpa badge label ONLINE pada channel TikTok Go / Khusus Online (`22111a13f`)
- 24 · **Perbaikan** — Sembunyikan Pill Badge 'Offline: Nonaktif' pada Kolom Harga Menu Khusus Online (`75d923a1c`)
- 24 · **Perbaikan** — Sembunyikan Badge Offline dari Menu Khusus Online (TikTok Go) pada Tabel Admin Menu (`41174369f`)
- 24 · **Baru** — Ubah Label Tab Mode 'Order Manual' Menjadi 'Order Offline' pada Sistem POS Kasir (`9242b1585`)
- 24 · **Perbaikan** — Sembunyikan Menu Tanpa Harga TikTok Go dari Tab TikTok pada POS Kasir & Admin Dashboard (`f2b4191a4`)
- 24 · **Perbaikan** — Tambahkan import Globe icon dari lucide-react pada MenuView.tsx untuk menyelesaikan 500 error (`b7e7e855d`)
- 24 · **Perbaikan** — Filter Presisi Menu Channel Online (TikTok Go) & Offline Kasir pada POS Kasir serta Tambahkan Filter Khusus Online pada Admin Menu (`b60dab6f2`)
- 24 · **Perbaikan** — Selesaikan SyntaxError duplicate variable declaration pada MenuView.tsx (`369f86be2`)
- 24 · **Perbaikan** — Sembunyikan Teks Harga Offline pada Filter Online jika Menu Tidak Dijual di Kasir Offline Toko (`1c51cc277`)
- 24 · **Perbaikan** — Pisahkan Status Stok (Tersedia/Habis) dari Pilihan Channel & Tambahkan Checkbox Kasir Toko Offline di Form Menu (`7af21d8c7`)
- 24 · **Baru** — Tambahkan Pengaturan Opsi Menu Khusus Online (Nonaktif di Kasir Offline) pada Form Edit & Tambah Menu Admin (`d6a467247`)
- 24 · **Perbaikan** — Sesuaikan Tampilan Harga Berdasarkan Konteks Filter Channel & Sembunyikan Badge Online jika Tidak Ada Harga Online (`b8db72b82`)
- 24 · **Baru** — Tampilkan Informasi Harga Offline (Kasir Toko) & Harga Online (Food Apps) Berdampingan pada Daftar Menu POS (`43864404d`)
- 24 · **Perbaikan** — resolve pos-admin menu channel filter and search dependency, and pawoon sync (`21b01833a`)
- 24 · **Perbaikan** — Perbaiki Alur Approval Bypass POS Kasir (Multi-Row Support, Polling Fallback & Realtime Listener) (`73184e382`)
- 24 · **Baru** — Pembebasan Gate Kuncian POS untuk Outlet BNR (Development & Approved Bypass Testing) (`5750dfa84`)
- 24 · **Baru** — Tambahkan Informasi Jam Opname WIB, Jam Buka Shift, dan Jam Tutup Shift pada Kartu Monitoring Aktivitas (`5d5dadf43`)
- 24 · **Baru** — Gunakan Logo Resmi Brand Channel (GoFood, GrabFood, ShopeeFood, TikTok Go) & Tambahkan Vector Interaktif saat Hasil Pencarian Kosong (`22b637bd6`)
- 24 · **Perbaikan** — Perbaiki Pencarian Menu POS agar Mendukung Multi-Field (Nama, Kategori, Deskripsi, Harga, Tipe) & Tambahkan Fitur Reset & Shortcut Esc (`103f41ef8`)
- 24 · **Baru** — Tambahkan Pengelompokkan Kartu Berdasarkan Tanggal & Hari serta Jam WIB Presensi saat Filter Multi-Hari (`35df37750`)
- 24 · **Perbaikan** — resolve remaining merge conflicts by accepting ours for UI files (`cbf31fcea`)
- 24 · **Baru** — Tambahkan Filter Periode Tanggal (Kemarin, Hari Ini, 7 Hari, 30 Hari, Kustom) pada Monitoring Aktivitas (`015b1f965`)
- 24 · **Baru** — Perbarui Judul KPI Petty Cash menjadi TOTAL MODAL KAS MASUK (`4b2083d5a`)
- 24 · **Baru** — Lokalisasi Bahasa Rekap Absensi (Jam Masuk, Jam Pulang, Masuk, Pulang, Audit Presensi) (`2f9a936db`)
- 24 · **Baru** — Tambahkan Laporan Petty Cash (Khusus), Rekap Absensi (Stealth), Signed Storage URL, dan Eliminasi Duplikasi Order Online (`cf617543e`)
- 23 · **Perbaikan** — correct omzet kotor and net revenue calculation logic (`a4b5f6681`)
- 23 · **Perbaikan** — prevent cash variance from deducting omzet kotor (`450aa2fe3`)
- 22 · **Performa** — eliminate network waterfalls and lag on Info Porsi, Management Menu, and Petty Cash pages (`2c908f01e`)
- 22 · **Baru** — implement google sheets real-time sync with pivot format (`66d12f178`)
- 22 · **Baru** — add order source channel filtering to transaction history detail and command menu (`5e4001782`)
- 22 · **Baru** — make apps script template multi-outlet dynamic tab selector and dynamic section locator (`3f3082a4c`)
- 22 · **Baru** — fine-tune apps script row indexes based on live SS Empang spreadsheet (`0414ce7cd`)
- 22 · **Baru** — update apps script template to match matrix sheet layout (dates 1-31 and channel sections) (`844ddb8e1`)
- 22 · **Perbaikan** — proxy google sheets test requests via server route to bypass browser CORS (`81df83bbb`)
- 22 · **Baru** — add triggerGoogleSheetsSyncIfActive fire-and-forget helper (`26a50877d`)
- 22 · **Baru** — add google sheets settings modal and report view integration (`2549e3f6a`)
- 22 · **Baru** — add google sheets config database settings helper and tests (`c21fe4766`)
- 22 · **Baru** — add google sheets webhook helper and unit tests (`4f845ad16`)
- 22 · **Performa** — optimize database indexes, realtime channels, cart store, and face AI model caching (`ec322612f`)
- 22 · **Baru** — add lintFiles aggregator and CLI entrypoint to migration lint (`349a8a297`)
- 22 · **Baru** — add checkTimestamp pure function for migration lint (`f82262dca`)
- 21 · **Baru** — completely remove pending_approval flow for all opnames (`65876812b`)
- 21 · **Baru** — bypass pending_approval for Gudang opname (`62be76cda`)
- 21 · **Baru** — migrate korlap role to area_manager across all apps and db (`c7b675b26`)
- 21 · **Perbaikan** — restrict pending_approval logic to kitchen role only (`a12be2dc2`)
- 21 · **Perbaikan** — timezone-safe reuse check and block all non-rejected statuses from duplicate insert (`109013848`)
- 21 · **Perbaikan** — explicitly set status=draft on opname insert to satisfy check constraint (`119390349`)
- 21 · **Perbaikan** — reuse existing draft opname to prevent duplicate key violation (`d3d0bc82b`)
- 21 · **Perbaikan** — ambiguous FK hint for opname-outlet_staff relation in OpnameDetail (`f113867f0`)
- 21 · **Baru** — add real-time crew GPS tracking and live location map in admin dashboard (`0f1202ffa`)
- 21 · **Baru** — add real-time bluetooth printer status monitoring via Supabase Presence (`0c21ed619`)
- 21 · **Baru** — add 'Belum Opname' badge indicator for outlets without daily opname records (`85932501e`)
- 21 · **Baru** — remove live cashflow monitoring feature per request (`c90936010`)
- 21 · **Perbaikan** — make outlet name responsive and wrap naturally in monitoring cards (`43e3f8936`)
- 21 · **Baru** — group outlets by region and add realtime daily opname badges in monitoring dashboard (`5b7f4e926`)
- 21 · **Baru** — add real-time trading style Live Cashflow stream with light/dark mode toggle (`14efe5125`)
- 21 · **Perbaikan** — realtime updates for owner messages and targets in pos-kasir (`0c68a1757`)
- 21 · **Baru** — implement system activity monitoring and real-time dashboard (`3f7e1e667`)
- 20 · **Perbaikan** — filter menu items by channel and show strike price in POS admin (`9c348287d`)
- 20 · **Baru** — show strike_price in pos-kasir (`e8d0dbde2`)
- 20 · **Baru** — add strike_price (harga coret) input in menu crud (`e57b446f2`)
- 20 · **Perbaikan** — endorse total validation and update icon (`9d5ca2a4c`)
- 20 · **Baru** — add info text for endorse tab (`441ff6c8a`)
- 20 · **Baru** — add endorse tab and fix types (`3a9aee51c`)
- 20 · **Baru** — sinkronisasi otomatis nama dan qty SKU dari master bahan baku saat Konversi Satuan diubah (`3ed7c384f`)
- 20 · **Perbaikan** — ubah placeholder teks pada form tambah kemasan menjadi lebih eksplisit (Isi berapa kemasan Tengah?) untuk mencegah kebingungan user yang menyebabkan input 1, 6, 12 (`099cf835c`)
- 20 · **Perbaikan** — ubah form SKU agar input qty_isi menggunakan sistem faktor konversi bertingkat (Berapa Tengah dalam 1 Besar, Berapa Kecil dalam 1 Tengah) untuk mempermudah perhitungan otomatis harga dan qty_isi ke gram (`8e9767f4f`)
- 20 · **Perbaikan** — remove hardcoded redirect for leader role on portal login (`1323423a3`)
- 20 · **Baru** — autofill nilai qty_isi di form SKU berdasarkan nilai Konversi Satuan Bertingkat (faktor_tampilan dan faktor_tengah) serta perbaiki layout card SKU di halaman public (`faeaa4642`)
- 20 · **Perbaikan** — gabungkan kemasan dalam 1 card container di modal (`cf902b61e`)
- 20 · **Baru** — satukan input harga beli menjadi 1 field (Harga Master) dan hitung otomatis harga tiap tingkatan (`51123e5b7`)
- 20 · **Baru** — ubah input teks Nama Kemasan menjadi dropdown satuan bawaan (`d2a5be526`)
- 20 · **Baru** — ubah form Tambah Kemasan SKU menjadi multi-row form (Besar/Tengah/Kecil sekaligus) (`5a68a8a88`)
- 20 · **Baru** — improve combo menu dropdown picker UI (`d8f02f93d`)
- 20 · **Baru** — render variasi SKU dalam bentuk rantai (Besar -> Tengah -> Kecil) seperti konversi utama (`9e2ab2e9e`)
- 20 · **Perbaikan** — hanya tampilkan nama kemasan tanpa keterangan gram di badge SKU (`bbf7c67cc`)
- 20 · **Perbaikan** — hapus icon box di badge SKU agar persis sama dengan badge utama (`70a27df00`)
- 20 · **Perbaikan** — samakan format warna dan style badge variasi SKU dengan konversi satuan utama (`000a50227`)
- 20 · **Baru** — tampilkan variasi SKU di kolom Konversi tabel utama bahan baku (`2dcbfe3cb`)
- 20 · **Perbaikan** — tampilkan semua opsi tingkatan SKU secara permanen (`3d45c4e78`)
- 20 · **Perbaikan** — hapus keterangan nama satuan di dropdown Tingkatan SKU agar tidak membingungkan saat membuat variasi satuan lain (`3f8c12538`)
- 20 · **Perbaikan** — dropdown tingkatan selalu tampil semua opsi sesuai satuan bahan baku (`512ffbd93`)
- 18 · **Baru** — dropdown tingkatan SKU tampilkan nama satuan asli dan hanya satu per tingkatan (`41f10288a`)
- 18 · **Perbaikan** — selalu tampilkan semua opsi tingkatan (Besar, Tengah, Kecil) tanpa batasan (`a3958ebc9`)
- 18 · **Perbaikan** — perbolehkan pilih tingkatan sama untuk beberapa SKU dan hide tingkatan yg tidak aktif (`be176b422`)
- 18 · **Baru** — sembunyikan pilihan tingkatan SKU yang sudah terpakai (`676bae0fe`)
- 18 · **Perbaikan** — samakan wrapper dan form Variasi Kemasan dengan Konversi Satuan (`28271fbbd`)
- 18 · **Baru** — ubah tampilan tabel SKU menjadi card list (`7d2b55057`)
- 18 · **Baru** — Add custom specific channel selection for Food Apps integration (`71c9e3a22`)
- 18 · **Baru** — Add is_available_online toggle for Food Apps integration (`aa599ba72`)
- 18 · **Perbaikan** — Use item.image_url directly instead of wrapping in getPublicUrl to prevent double URLs (`877a83e94`)
- 18 · **Perbaikan** — Define supabase client in MenuView component scope to prevent ReferenceError (`1dd613840`)
- 18 · **Baru** — Add searchable, image-enabled MenuPicker for Package Builder (`498350f43`)
- 18 · **Perbaikan** — resolve merge conflicts in bukti-qris page (`2ea5a68cc`)
- 18 · **Perbaikan** — Handle full HTTP URLs for QRIS payment proofs in Admin Dashboard (`d184ce4eb`)
- 18 · **Perbaikan** — Add fallback query if menu_packages table or relation is missing (`f44aa750a`)
- 18 · **Perbaikan** — Resolve ambiguous relation in menu_packages fetch query (`6b0d10f1b`)
- 18 · **Baru** — tambahkan image modal lightbox untuk fitur bukti qris di admin dashboard (`8344e710a`)
- 18 · **Baru** — tambahkan validasi jam operasional untuk tutup petty cash (`468232b80`)
- 18 · **Baru** — Add Package (Combo) Menu feature for Admin Dashboard and POS Kasir (`efed906bc`)
- 18 · **Perbaikan** — qris page filter source (`94433f216`)
- 18 · **Perbaikan** — qris modal preview and type errors (`2ce6c29c8`)
- 18 · **Perbaikan** — CORS for manifest.webmanifest and 406 error on global_settings (`dfad089e0`)
- 18 · **Perbaikan** — always render video element to prevent infinite loading in camera (`5d038146f`)
- 18 · **Perbaikan** — resolve camera infinite loading and add front/back toggle (`37dee3c67`)
- 18 · **Baru** — auto-start camera in QrisPaymentModal (`3dd5c008e`)
- 18 · **Perbaikan** — checklist RLS for SPV and global checklist access (`ea99800ec`)
- 18 · **Performa** — compress QRIS camera captures as WebP (`725c91024`)
- 18 · **Baru** — Add WebRTC camera for QRIS proof to support Windows devices natively (`1d1632224`)
- 18 · **Perbaikan** — default QRIS tab to transfer, disable static QRIS, emphasize camera button (`68989c0e0`)
- 18 · **Baru** — Add Bukti QRIS gallery to admin dashboard and fix missingAmount bug in pos-kasir (`e975419ec`)
- 18 · **Baru** — update target harian layout and outlet naming (`e47773f61`)
- 18 · **Perbaikan** — map webhook fields and outlet ids for order-online sync (`125aa1aa1`)
- 18 · **Baru** — implement multi-channel pricing in pos-kasir (`9dc7b5cd2`)
- 18 · **Baru** — add multi-channel prices and inline table editing for POS menu (`81acba766`)
- 17 · **Baru** — hide Kantor Pusat, Global Outlet, and Gudang HQ from daily sales targets (`3d7cb2feb`)
- 17 · **Baru** — integrate AI receipt scanner in manual order page (`ee84cedc9`)
- 17 · **Baru** — add parse-receipt API route via OpenRouter (`dc1e8b529`)
- 17 · **Perbaikan** — resolve TypeError by replacing catch on supabase builder with async try-catch (`a53695e47`)
- 17 · **Perbaikan** — change promo subsidy to apply to all food apps instead of just shopeefood (`a69aeeb68`)
- 17 · **Perbaikan** — safeguard all order online sync actions with null checks to prevent crashing when unconfigured (`3677277d5`)
- 17 · **Baru** — add promo subsidy input specifically for shopeefood channel (`a54d8242a`)
- 17 · **Perbaikan** — gracefully handle missing Order Online env vars to prevent 500 server error (`4f958dfd9`)
- 17 · **Perbaikan** — prevent channel name conflict in OwnerDashboardView realtime refresher (`e98c2b04b`)
- 17 · **Baru** — sync outlets, users, menus, and promos to order online database (`51852183c`)
- 17 · **Perbaikan** — make CartPanel QRIS button consistent with WalkInCartPanel (`07f727004`)
- 17 · **Perbaikan** — active dropdown menu KasirNav and TS error inside order manual (`ec7b5c26c`)
- 17 · **Baru** — complete UI separation for shift closing and update terminology (`e64ec0078`)
- 16 · **Perbaikan** — set rounding to 0 decimals for distribution quantities and fix missing qty_terima_base in VerifikasiForm (`f33fdf9d5`)
- 16 · **Perbaikan** — make OutletSwitcher auto-select first outlet and always render to allow SPV enrollment (`cd5f88fa2`)
- 16 · **Baru** — enable global absensi access for SPV and Admin roles (`276479fd2`)
- 16 · **Perbaikan** — update faktor_tampilan and RPC calculation for SAOS CABE (`e3b8460d2`)
- 16 · **Perbaikan** — remove null outlet_id from KasirMenuClient upsert (`40a4763e2`)
- 16 · **Baru** — add super cool bluetooth scanning radar animation UI (`0adc0058a`)
- 16 · **Baru** — add temporary close button to printer modal for development (`eef263a6d`)
- 16 · **Baru** — add mandatory printer bluetooth connection wizard (`9608faff5`)
- 16 · **Baru** — implement dynamic per-item bonus logic (`f4b684ae0`)
- 16 · **Perbaikan** — change admin outlet_id from null to PUSAT_OUTLET_ID to satisfy db constraint (`aed9b482b`)
- 16 · **Baru** — add date and destination outlet to distribution QR code print layout (`d7790141f`)
- 16 · **Baru** — force global settings override on save to fix sync issues (`5951ba8f3`)
- 16 · **Perbaikan** — update kitchen receipt default layout to normal font without logo (`369caac79`)
- 16 · **Baru** — sync menu extra logic and add reset outlet settings button (`e04ae1114`)
- 15 · **Baru** — make bonus per person card dynamic based on simulated crew count (`d5dc0054b`)
- 15 · **Perbaikan** — include additional_items extra bonus in Total Terkumpul and daily breakdown table (`28448945c`)
- 15 · **Baru** — reset order number daily based on jakarta timezone (`07fb82b91`)
- 15 · **Perbaikan** — resolve sql syntax error on keyword do in monthly crew bonus logic migration (`8721ea966`)
- 15 · **Baru** — split print and complete flow for customer receipt on kasir dashboard (`0fbbaacbe`)
- 15 · **Perbaikan** — bluetooth printer robust chunking, LF newline, remove TOTAL size bug, remove duplicate EXTRA text (`930558bff`)
- 15 · **Perbaikan** — adjust modal display logic for category and make tablet scrollbars visible (`d3f3eb650`)
- 15 · **Perbaikan** — adjust bluetooth printer layout for extra menu and notes (`bb24a7acf`)
- 15 · **Perbaikan** — adjust manual order modal for kebab, fix receipt hierarchy layout and formatRupiah NBSP (`54d0127d4`)
- 15 · **Perbaikan** — responsive manual order modal, dynamic quick cash, and solid receipt child lines (`e06876cb1`)
- 15 · **Perbaikan** — manual order kitchen receipt button logic and remove print link footer (`a58862874`)
- 15 · **Baru** — refactor bonus simulation logic to item-based calculation with toggle (`5988348c6`)
- 15 · **Perbaikan** — make BonusSimulationCard responsive tablet-first and prevent layout overlap (`6f37c7b7d`)
- 15 · **Baru** — integrate BonusSimulationCard into BonusTab page (`b3f92f611`)
- 15 · **Baru** — implement interactive slider and auto-calculation in BonusSimulationCard (`313ab4977`)
- 15 · **Baru** — add BonusSimulationCard component structure (`5d21f7f70`)
- 15 · **Performa** — optimize orders memoization in KasirOrderClient to fix rendering lag (`37eacc378`)
- 15 · **Baru** — improve cancellation approval page with order summary and crew blocking (`15d2d0a42`)
- 15 · **Baru** — add cancel button to preparing orders in POS kasir (`efb71bd81`)
- 15 · **Perbaikan** — wrap useSearchParams in Suspense boundary (`cf51fe8f4`)
- 14 · **Baru** — kiosk cart logic & order_number no reset (`aedd6834a`)
- 14 · **Perbaikan** — user friendly error message, fix kasir nav click, fix menu sync delete, update migrations (`df77bcd5d`)
- 14 · **Baru** — implement Crew Bonus feature (`83947a92d`)
- 14 · **Baru** — implement dynamic marquee warning threshold and remove auto-disable menu (`9c0e468f4`)
- 14 · **Baru** — move form gudang to portal app (app.sukashawarma.com/public/form-bahan-baku) - bypass auth in portal middleware for /public/ routes (`aa4537d98`)
- 14 · **Perbaikan** — explicit NextResponse.next() bypass for /public/ routes in admin-dashboard middleware (`190170253`)
- 14 · **Perbaikan** — wrap useSearchParams with Suspense to fix 500 error on public form page (`c045fbb89`)
- 14 · **Perbaikan** — bypass auth for /public/ routes in enforceAppAccess so form gudang can open without login (`c3ca4bb48`)
- 14 · **Baru** — add merek column and editable fields for nama and merek in bahan baku modal; setup SKU public form (`1e6a8550f`)
- 14 · **Perbaikan** — resolve PL/pgSQL variable shadowing issue in auto_toggle_menu_queue (`a1f5713d0`)
- 14 · **Perbaikan** — update schema sql with kitchen_receipt_printed (`7d57fdd44`)
- 14 · **Perbaikan** — add missing kitchen_receipt_printed column to orders table (`1a74129b2`)
- 14 · **Baru** — auto toggle kiosk menus based on stock balance via async pg_net queue (`0908660ee`)
- 13 · **Baru** — add kitchen_receipt_printed flag to intercept auto-preparing orders (`70e766901`)
- 13 · **Perbaikan** — customer receipt change calculation and kitchen receipt layout (`5c85f6cf4`)
- 13 · **Baru** — unified dual receipt printing flow and styling (`b2929eda8`)
- 13 · **Baru** — make customer name mandatory on manual order page (`c1a826ed6`)
- 13 · **Perbaikan** — resolve duplicate migration timestamp 20260713100000 (`f49aa367e`)
- 13 · **Baru** — real-time notification for petty cash approval on kasir screen (`95c53c185`)
- 13 · **Baru** — redesign master bahan baku UI/UX and add hierarchical units support (`9ee30a209`)
- 13 · **Baru** — add skeleton loading for instant navigation on kasir and kiosk (`208164f75`)
- 13 · **Perbaikan** — validate balance in frontend and set status to paid in petty cash backend rpc (`73f651e46`)
- 13 · **Baru** — migrate expense input to finance app and show time in petty cash table (`815e4a9a9`)
- 13 · **Performa** — switch kasir orders to CSR for instant navigation (`1f1934f6d`)
- 13 · **Baru** — add brand logo to center of qr code (`3da69eda0`)
- 13 · **Perbaikan** — resolve broken logo in print receipt by embedding as base64 (`7d2061470`)
- 13 · **Perbaikan** — infinite loading loop in all apps caused by react-query client recreation and rapid realtime invalidations (`738ea549b`)
- 13 · **Baru** — implement global realtime architecture using cache invalidation across all apps (`f02847367`)
- 13 · **Perbaikan** — kitchen role akses ledger semua outlet + estimasi produksi di dashboard (`9e4f66c22`)
- 13 · **Baru** — live thousand-separator formatting for Rupiah inputs (`bc9cd468c`)
- 11 · **Baru** — show specific holder of petty cash in kasir based on region (`2b44d5705`)
- 11 · **Baru** — show who holds funds for pending petty cash top up (`26371e034`)
- 11 · **Baru** — show disbursement method on completed petty cash in kasir (`d2a9d5bc7`)
- 11 · **Perbaikan** — count completed topups in petty cash balance calculation (`22d6e28ce`)
- 11 · **Perbaikan** — import useForwardPettyCash hooks in leader and korlap dashboard (`ae1a33797`)
- 11 · **Baru** — complete petty cash reverse flow and add Karyawan & Outlet info (`3a1fd87a4`)
- 11 · **Perbaikan** — clear Turbopack cache before build in deploy.sh (`1dc7fc552`)
- 11 · **Perbaikan** — revert explicit extensions that broke Turbopack module resolution (`f5ebc6847`)
- 11 · **Perbaikan** — explicit file extensions for Turbopack module resolution (`1fae09b7c`)
- 11 · **Perbaikan** — rename Skeleton to SkeletonBase to resolve build cache issue (`ab81abe0f`)
- 11 · **Baru** — add korlap role and region to outlets (`7a0fd6337`)
- 11 · **Perbaikan** — include all bogor branches in petty cash approval check (`1800e3d44`)
- 11 · **Baru** — fast logout and korlap dashboard updates (`ef8aaccb7`)
- 11 · **Baru** — add korlap dashboard for petty cash and update approval flow (`eb6286636`)
- 11 · **Perbaikan** — redirect leader directly to leader dashboard from launcher and finance root (`6f6c0d891`)
- 11 · **Baru** — redirect petty cash top-up to admin dashboard (`5fc0c861d`)
- 11 · **Baru** — redirect to checklist after clock-in and optimize checklist page with react-query (`fd60b0abd`)
- 10 · **Perbaikan** — correct column name qty to saldo in fetchCrosscheckStok (`dac18da5c`)
- 10 · **Baru** — add real-time stock crosscheck to approval modal (`e4f85a34a`)
- 10 · **Perbaikan** — return properly initialized object on error in fetchCrosscheckStok (`9307a5339`)
- 10 · **Perbaikan** — resolve review findings for fetchCrosscheckStok (`cd9061e42`)
- 10 · **Baru** — add fetchCrosscheckStok server action (`9c478e65b`)
- 10 · **Perbaikan** — make Dapur Sibuk calculation global and ignore UI source filters (`532353169`)
- 10 · **Perbaikan** — change Dapur Sibuk logic to trigger per menu item > 7 portions instead of total items (`46f4b40a9`)
- 10 · **Baru** — revamp Dapur Sibuk indicator with batch cooking summary and smart portion counting (`81f4b4cca`)
- 10 · **Baru** — add 10-minute urgent escalation popup with auto-complete status update (`e31c57077`)
- 10 · **Baru** — revamp Kasir scheduled order notification modal with queue card layout and menu photos (`9516a6e6c`)
- 10 · **Perbaikan** — hardcode SS_ORDER credentials for test order API to prevent deployment issues (`e29d99ad2`)
- 10 · **Perbaikan** — move dev test order logic to API route to bypass RLS and adjust pickup time to 21m (`7b9838f30`)
- 10 · **Perbaikan** — change test order query from 'test' to 'tes' (`edc6689e4`)
- 10 · **Perbaikan** — hardcode fallback credentials for SS_ORDER so DEV testing works directly in production without Vercel config (`283641427`)
- 10 · **Perbaikan** — enforce 20 minutes lead time and set dev test order pickup to 21 mins for easier notification testing (`612968cde`)
- 10 · **Perbaikan** — load is_active from outlet when editing exception (`21b76aa3e`)
- 10 · **Baru** — use order system db for test order to simulate real sync flow (`ca041ac39`)
- 10 · **Baru** — smart kitchen dashboard integration with auto-release, queues and alarms (`f242c1837`)
- 10 · **Perbaikan** — default emergency lock to unlocked (is_active: true) (`a6deecd85`)
- 10 · **Perbaikan** — handle missing postMessage gracefully using postToNative and location.href fallback for deep links (`447803de8`)
- 10 · **Perbaikan** — editable branch exceptions and realtime replica identity for attendance dashboard (`388b3f40e`)
- 10 · **Perbaikan** — use react-native-webview postMessage for WA links (`d97c877f9`)
- 10 · **Perbaikan** — reliable WhatsApp link opening for WebView via physical link (`90e8d0ba8`)
- 10 · **Perbaikan** — make POS kasir 100% accessible offline via Service Worker & Dexie (`725dd75b7`)
- 10 · **Perbaikan** — remove close button from owner messages so it cannot be dismissed manually (`e19cbd750`)
- 10 · **Perbaikan** — resolve WA bypass linking and unused variables (`334389676`)
- 10 · **Baru** — update distribusi providers and owner dashboard targets (`439b9271d`)
- 10 · **Baru** — complete all menus from database for production estimate (`5a85af520`)
- 10 · **Baru** — match actual menu names and sizing from database (`b2e0e18ef`)
- 10 · **Baru** — expand production estimate variants for ayam, sapi, sedang, and bowl (`3ebe0724d`)
- 10 · **Perbaikan** — simplify production estimate to calculate in main unit directly (`a94f30cc7`)
- 10 · **Perbaikan** — multiply current_qty by faktor_tampilan for correct production estimate (`385fc0efe`)
- 10 · **Perbaikan** — exclude static js and css files from middleware for Turbopack compatibility (`c7a9fd773`)
- 10 · **Perbaikan** — update recipe mapping to match real database item names (`93653120d`)
- 10 · **Baru** — add crew production estimate widget (`26aa15760`)
- 09 · **Perbaikan** — use webview postmessage bridge for opening external wa link (`ccfd618ac`)
- 09 · **Perbaikan** — update bypass whatsapp button for webview and other improvements (`3dbaf8013`)
- 09 · **Baru** — revamp Pengaturan Absensi UI/UX for better mobile UX and server actions (`5faef6a0b`)
- 09 · **Perbaikan** — correct supabase client import in PengaturanClient (`c960c5b73`)
- 09 · **Baru** — real-time attendance config UI with telat_menit support (`4a084a61e`)
- 09 · **Perbaikan** — make bypass_requests migration idempotent and fix duplicate migration timestamp (`7e87b8b8e`)
- 09 · **Baru** — permintaan berbasis target menu (`4b3d9b1cf`)
- 09 · **Baru** — complete robust offline mode with fetchWithTimeout and dexie caching for all POS operations (`4769ae133`)
- 09 · **Perbaikan** — add offline fallback for pos system (`f31186c10`)
- 09 · **Perbaikan** — report layout consolidation, fix target harian recording, collapse form by default (`5150358aa`)
- 08 · **Baru** — add apply_to_food_apps toggle for promos (`7ccca669e`)
- 08 · **Perbaikan** — subtotal crossout and 0 discount global promo display (`991fc5843`)
- 08 · **Perbaikan** — change promo card backgrounds to solid white (`c7dbc6a4b`)
- 08 · **Baru** — add usage limit and current usage to promos for per-outlet quotas (`49ee8ecfd`)
- 08 · **Perbaikan** — ignore cartBaseSubtotal for promo display on menu list (`8d654393c`)
- 08 · **Baru** — complete silent offline fallback and POS manual order (`fe57a0405`)
- 08 · **Perbaikan** — make NetworkIndicator less intrusive and remove PWA/Serwist dependencies (`65a6c01bf`)
- 08 · **Baru** — complete realtime integration for PettyCash and Void, fix fallback ID (`24a8aadac`)
- 08 · **Perbaikan** — offline fallback logic for manual orders and middleware redirect bug (`ee227ce09`)
- 08 · **Baru** — add konversi satuan column in bahan baku table (`f498e8ddd`)
- 08 · **Performa** — move heavy promo upsert logic to server action (`6dd61971a`)
- 08 · **Perbaikan** — clock sync in promo view & perf optimizations (`b473ba567`)
- 07 · **Baru** — implement real-time updates for kasir dashboard (petty cash and manual order) (`3fa297aa8`)
- 07 · **Perbaikan** — make order queue number per outlet and reset daily (`a598b8b4b`)
- 07 · **Baru** — implement SSR and Realtime WebSockets for Kasir and Kiosk (`00bdb52e3`)
- 07 · **Baru** — Add Magic Link approval for petty cash top up (`d0bb5fc62`)
- 07 · **Baru** — parse and beautify online order notes UI; chore: update db stock script (`f929fd156`)
- 07 · **Baru** — add topup modal with nominal and description before sending to WA (`5219ee7f6`)
- 07 · **Baru** — set spv whatsapp number in shift page and slow down marquee (`b72a088d2`)
- 07 · **Baru** — ubah pengajuan top up petty cash ke wa dan perbaiki auto-scroll panduan (`6281a46d1`)
- 07 · **Perbaikan** — change title to Panduan and auto-scroll to top on category change (`e0d3d388e`)
- 07 · **Baru** — add confetti animation when target is reached (`c9b7f542a`)
- 07 · **Perbaikan** — hydration mismatch error, refactor promo UI and fix settings save API (`5a0c277d2`)
- 06 · **Baru** — modul Purchase Order supplier → kitchen (`418a0f690`)
- 04 · **Baru** — add daily targets history report and cron archiving (`abfb02167`)
- 03 · **Baru** — show owner message banner in admin dashboard and pos-kasir (`4dd371710`)
- 03 · **Performa** — lighten bundles & cache queries across apps (no feature changes) (`86931cda9`)
- 03 · **Baru** — add notification badges and toasts for leave requests in absensi and admin-dashboard (`35469dddd`)
- 03 · **Performa** — optimize absensi load & add native swipe tracking (`beb3732e6`)
- 03 · **Baru** — native-like 1:1 swipe tracking with peek background (`ebf723469`)
- 03 · **Perbaikan** — apply prevent-scroll to all number inputs across admin pages (`000f973e3`)
- 03 · **Baru** — implement petty cash receipt viewing in admin and owner dashboards, fix tiptap build errors, fix design-system typescript imports (`7b02c0b89`)
- 02 · **Baru** — add panduan sistem and draft guides (`33bc296b5`)
- 02 · **Perbaikan** — add missing date-fns dependency to admin-dashboard (`84250d846`)
- 02 · **Baru** — implement global error ui with dynamic server error component across monorepo (`3cd534c04`)
- 02 · **Baru** — complete POS cashier UI updates, petty cash workflow, and SSO redirection (`3ef461194`)
- 01 · **Performa** — dynamic-import ChangelogModal and RevenueTrendChart (recharts) to shrink initial bundle (`9f146a947`)
- 01 · **Performa** — remove redundant useMemo wrapper around singleton Supabase client (`5a55bd9fc`)

## Juni 2026 (631)

### stok

- 30 · **Perbaikan** — channel realtime unik per instance usePermintaanList (`24549c5bd`)
- 30 · **Perbaikan** — perbaiki React error #310 di SPVTable & CrewList (hooks setelah early-return) (`a2822d78f`)
- 30 · **Perbaikan** — cegah duplikat permintaan bahan saat item masih pending (`870c17aab`)
- 27 · **Baru** — implement skeleton loading strategy, robust webview detection, and safe-area layouts (`396092043`)
- 26 · **Perbaikan** — allow admin and admin_hr to access global SPV dashboard (`67f1f7a82`)
- 25 · **Baru** — SPV dashboard — tab Approval, hapus Compliance, fix region (`6145a7fc0`)
- 25 · **Baru** — tampilkan saldo tersedia di form entri ledger manual (`8bfa63fbf`)
- 25 · **Perbaikan** — tambah FK opname_created_by_fkey + nama pembuat di list opname (`debe5f88f`)
- 25 · **Perbaikan** — hapus join outlet_staff dari useOpnameList — FK tidak ada di DB (`6ae0bf4ab`)
- 25 · **Perbaikan** — FK hint outlet_staff di useOpnameList — PGRST200 (`56be075b9`)
- 25 · **Perbaikan** — tambah tombol back di halaman permintaan bahan (`ecccc3b8e`)
- 25 · **Perbaikan** — izinkan qty negatif pada penyesuaian ledger (`60c3a0592`)
- 25 · **Perbaikan** — serve detail routes dynamically + button Permintaan Bahan (`ae9af3d51`)
- 25 · **Perbaikan** — detail item modal crash + opname_item 400 (`efe7386e4`)
- 23 · **Performa** — cache bahan_baku reference data via react-query (staleTime 5m) (`b01325421`)
- 23 · **Perbaikan** — support local IP and loopback addresses dynamically in cross-app navigation (`6fbcb31b2`)
- 23 · **Baru** — add username, notification dropdown, and approval widget in sidebar (`c707d8792`)
- 23 · **Baru** — redesign dashboard SPV & leader, fix layout, integrate pro-active hooks (`631d04360`)
- 23 · **Perbaikan** — permintaan list real-time refresh & UX improvements (`d8ba695b3`)
- 22 · **Perbaikan** — authorize outlet detail drill-down against accessible_outlet_ids() (`978578866`)
- 22 · **Perbaikan** — scope leader monitoring data server-side via accessible_outlet_ids() (`a20b55c8c`)
- 22 · **Perbaikan** — scope leader monitoring to bound outlets unconditionally, not just multi-outlet leaders (`74a015e0b`)
- 22 · **Baru** — scope leader monitoring dashboard to bound outlets (`2565f7ecf`)
- 22 · **Baru** — scope ledger/opname/permintaan pages to selected outlet (`703b0348c`)
- 22 · **Baru** — add OutletSwitcher dropdown component (`d86b5aece`)
- 22 · **Baru** — mount OutletScopeProvider in app providers tree (`513c0ba3a`)
- 22 · **Perbaikan** — revert global notifyManager override, fix test timing properly (`4fbc1137c`)
- 22 · **Baru** — add OutletScopeProvider for leader multi-outlet selection (`a85625b38`)
- 20 · **Perbaikan** — exclude /api/health from auth middleware so collector can poll unauthenticated (`6a85d62ac`)
- 20 · **Baru** — add /api/health endpoint for system health monitoring (`1eb70a708`)
- 20 · **Performa** — faster tab switching via prefetch + React Query caching (`c66860470`)
- 17 · **Perbaikan** — limit max height of items list inside ApprovalModal and make it scrollable internally to prevent viewport overflow (`a2390fb54`)
- 17 · **Perbaikan** — browser client must use cookieOptions factory so RPC carries user token (`578ba03b4`)
- 17 · **Performa** — replace N+1 query with batch ledger fetch in fetchOutletItemsDetail (`71e545b3c`)
- 15 · **Perbaikan** — resolve all type-check errors & hydration issues (`ad581697f`)
- 15 · **Baru** — route /stok/permintaan + link navigasi (`c84e6b747`)
- 15 · **Perbaikan** — ApprovalModal escape key, click-outside, ARIA labels, error reset (`aa68952d2`)
- 15 · **Baru** — layar approval kitchen (list + modal edit qty) (`a16402488`)
- 15 · **Baru** — PermintaanList dengan status realtime (`a1ec5b53d`)
- 15 · **Perbaikan** — accessibility labels on PermintaanForm checkbox & qty input (`a4e1559a4`)
- 15 · **Baru** — PermintaanForm dengan saran item threshold (`5561319a6`)
- 15 · **Baru** — hook usePermintaan (list, approval, saran, actions) (`3f41a0fe2`)
- 15 · **Baru** — tipe permintaan bahan (`b65e1931a`)
- 13 · **Perbaikan** — add explicit type for useOpnameActions flush callback (`dbcc99f93`)
- 13 · **Baru** — integrasi @suka/auth — AuthProvider + SSO middleware guard (`6904d1d35`)
- 12 · **Perbaikan** — remove dynamicParams=false so detail routes serve dynamic ids on Vercel (`f15165fd2`)
- 11 · **Baru** — add threshold data next to quantity in live monitoring page (`1d680cf6c`)
- 11 · **Baru** — polish layouts, margins, and paddings; add ingredient search filter and SPV back button (`c2b331989`)
- 11 · **Perbaikan** — use shared SSR client in monitoring queries (`e8d0636c9`)
- 10 · **Baru** — make opname history cards informative with creator name and discrepancy stats (`aaccb9070`)
- 10 · **Baru** — redesign ledger, opname list, fix test types, and update completion docs (`6ecc2313b`)
- 10 · **Perbaikan** — resolve critical RLS & ledger bugs, add UAT checklist (`a938291d5`)
- 09 · **Perbaikan** — remove phantom resep seed (FK constraint violation) (`16a04231d`)
- 09 · **Perbaikan** — resolve 7 code review findings — error handling, missing deps, validation (`4c93c97a7`)
- 09 · **Baru** — replace sample bahan_baku with real 33 ingredients from outlet master (`11ed89d5f`)
- 09 · **Perbaikan** — unify monorepo Tailwind on v3.4 so PostCSS plugin resolves (`9f913dc14`)
- 09 · **Perbaikan** — make Tailwind actually compile (pin v3 + postcss config) (`0ea3e6141`)
- 09 · **Perbaikan** — fetch outlet_staff profile on auth state change (`a925fa2d8`)
- 09 · **Perbaikan** — replace broken middleware with client-side AuthGuard (`1a2af3153`)
- 09 · **Baru** — implement proper Supabase auth login flow (`978189dd8`)
- 09 · **Baru** — add stok modules to sidebar nav (`bdd0577c5`)
- 09 · **Baru** — edge function for M3 shipment->ledger integration (`3bd2ca8f2`)
- 09 · **Baru** — monitoring dashboard (sorted, auto-refresh, alerts) (`9dd66b7b6`)
- 09 · **Baru** — manual ledger entry + ledger detail (`1669a720e`)
- 09 · **Baru** — ledger list view with pagination (`afce8a2b0`)
- 09 · **Baru** — opname detail view (`85ca13481`)
- 09 · **Baru** — opname form (count, live selisih flag, finalize) (`ebb87beaa`)
- 09 · **Baru** — opname list view (`cbebf5794`)
- 09 · **Baru** — StokStatusBadge (icon+text, no color-only) (`2da38507c`)
- 09 · **Baru** — useLedger list + manual entry hooks (`f85dbe291`)
- 09 · **Baru** — useOpname hooks with offline retry on finalize (`f88beb8ac`)
- 09 · **Baru** — useBahanBaku + useStokBalance hooks (`c87a9080f`)
- 09 · **Baru** — BOM expected-usage engine, built for M4 wiring (TDD) (`0381ca81f`)
- 09 · **Baru** — stok status color + opname overdue logic (TDD) (`845e1deb3`)
- 09 · **Baru** — selisih compute + flag logic (TDD) (`96f3099b7`)
- 09 · **Baru** — domain TypeScript types (`73669f6d7`)
- 09 · **Baru** — RLS policies for stok domain (`2dda3a31c`)
- 09 · **Baru** — atomic finalize_opname RPC (`c7534191f`)
- 09 · **Baru** — opname + opname_item with generated selisih (`9d162d962`)
- 09 · **Baru** — ledger_stok with signed-balance triggers (`a26a87e59`)
- 09 · **Baru** — stok_balance materialized table (`22e8bd09d`)
- 09 · **Baru** — bahan_baku master + resep/BOM tables (`25b0a974d`)

### absensi

- 29 · **Baru** — cari alamat di peta kalibrasi (Nominatim/OSM, gratis) (`c1aba6ae6`)
- 29 · **Perbaikan** — perluas akses kalibrasi lokasi ke role leader (`a4f7d57a7`)
- 29 · **Perbaikan** — sembunyikan menu Lokasi Outlet dari leader/admin_hr (`2e968a51f`)
- 29 · **Baru** — halaman kalibrasi lokasi outlet via peta (SPV-only) + nav (`92a6c9733`)
- 29 · **Baru** — komponen OutletMapPicker (Leaflet OSM+satelit, pin draggable) (`2456c1f21`)
- 29 · **Baru** — tolak absen client-side bila akurasi GPS > 75m + pesan jelas (`18842abb7`)
- 29 · **Baru** — tolak absen server-side bila akurasi GPS > 75m (`b3e82eb7a`)
- 29 · **Perbaikan** — kunci /api/calibrate-outlet ke SPV (verifikasi token+role) + validasi koordinat (`61e9f8bcd`)
- 29 · **Baru** — radius geofence 30m + helper toleransi & ambang akurasi GPS (`72ac88ab1`)
- 27 · **Perbaikan** — unify & widen attendance geofence radius (`fe19e28b9`)
- 27 · **Perbaikan** — add missing @tanstack/react-query dependency to resolve tsc and build error (`53a75a1c1`)
- 26 · **Perbaikan** — fix HR/Admin access bug and revoke kitchen app access (`08f2dda72`)
- 26 · **Perbaikan** — overlay shift selesai + manual mode kamera tetap buka (`bdfb4d687`)
- 26 · **Perbaikan** — overlay setelah clock-in — teks & jam buka kamera pulang (`58a8098df`)
- 26 · **Baru** — tutup kamera setelah clock-in, buka lagi 30 mnt sebelum clock-out (`8951ab249`)
- 26 · **Baru** — mode absensi per-outlet — otomatis vs manual toggle SPV (`283605a48`)
- 26 · **Baru** — time window absen — buka 1 jam sebelum masuk, 30 mnt sebelum pulang (`748a0a1e4`)
- 26 · **Performa** — React Query caching + supabase memo — perbaiki nav lambat (`3ecde6261`)
- 24 · **Perbaikan** — liveness verifikasi di frame frontal, bukan saat menoleh (`20c9b60a5`)
- 24 · **Perbaikan** — threshold cosine final 0.725 (`f786d961e`)
- 24 · **Perbaikan** — kalibrasi threshold cosine 0.88 -> 0.80 (`8fb39ca12`)
- 24 · **Perbaikan** — akurasi face match - cosine metric, enrollment frontal-only, guard dimensi (`d1154447d`)
- 24 · **Baru** — mode 1:1 absen pribadi (kunci ke akun login) (`3c1d7e19f`)
- 24 · **Perbaikan** — unenroll debug null-kan enrolled_at + ref_photo_url (hindari state terjebak) (`c580a1178`)
- 24 · **Baru** — re-enroll wajah - dua section, konfirmasi, audit (`ccf4e9092`)
- 24 · **Baru** — helper splitByEnrollment + test (`12b127186`)
- 24 · **Baru** — migration kolom audit re-enroll outlet_staff (`73b550e48`)
- 24 · **Perbaikan** — naikkan threshold face match 0.25 -> 0.45 (`eadae2775`)
- 23 · **Perbaikan** — resolve PostgREST schema cache issue with checklist ticks (`4ef7502fb`)
- 23 · **Perbaikan** — handle duplicate checklist tick race condition (`0dc47d085`)
- 23 · **Perbaikan** — checklist auth vulnerability & timezone mismatch (`8124cbaf7`)
- 22 · **Baru** — implement export CSV in dashboard rekap and fix tsc warnings (`7d292b189`)
- 22 · **Perbaikan** — remove hardcoded webgl to allow wasm fallback on mobile and add camera/model error visibility (`ba22d6820`)
- 22 · **Perbaikan** — face recognition code review & enrollment architecture (`9295a57bf`)
- 22 · **Baru** — rename role kepala_outlet to leader (`62d2bc693`)
- 20 · **Perbaikan** — lower face match threshold to 0.25 for real-world reliability (`16769daae`)
- 20 · **Baru** — print face similarity score to ui for debugging (`0fc8a9831`)
- 20 · **Perbaikan** — exclude /api/health from auth middleware so collector can poll unauthenticated (`f011d0f0d`)
- 20 · **Baru** — add /api/health endpoint for system health monitoring (`375029c84`)
- 20 · **Perbaikan** — use @vladmandic/human match.similarity instead of custom euclidean distance (`f50472a31`)
- 20 · **Baru** — show enrollment status in enroll page dropdown (`a7cebf2e1`)
- 20 · **Perbaikan** — ignore @vladmandic/human in next.js ssr to fix build error (`ba1577bfa`)
- 19 · **Perbaikan** — resolve undefined supabase crash in kru-checklist & sync stale tests (`7cda9d641`)
- 17 · **Perbaikan** — root redirect ke /dashboard bukan /login (`316f116fa`)
- 17 · **Perbaikan** — resolve 50+ type errors and tsconfig path resolution (`b5d85c6a0`)
- 17 · **Perbaikan** — drop static export, aktifkan middleware SSO (ADR-008) (`d62e07480`)
- 13 · **Baru** — integrasi @suka/auth — AuthProvider + SSO middleware (kiosk exempted) (`ed8085132`)
- 12 · **Perbaikan** — update checklist RLS to allow kiosk profiles to access outlet checklists using auth_outlet_id() (`7fad6abdd`)
- 12 · **Perbaikan** — upload selfies via server API to completely bypass Storage RLS (`257ae439c`)
- 12 · **Perbaikan** — simplify selfies bucket RLS to prevent 403 StorageApiError on upsert (`c3c3cdfde`)
- 12 · **Perbaikan** — add UPDATE RLS for storage.objects and allow alpha status insertion (`df3e5ab64`)
- 11 · **Baru** — jadikan absen wajah halaman utama SVP (`622d9fc64`)
- 10 · **Baru** — rekap + ringkasan + spot-check selfie + export CSV (`2e010cf8e`)
- 10 · **Baru** — dashboard jadi Papan Kehadiran Hari Ini (`a3173adb5`)
- 10 · **Perbaikan** — timeout liveness, error kamera, stabilkan loop deteksi, kirim match_distance (`52098c546`)
- 10 · **Baru** — layar clock jadi kiosk auto-identify + liveness (tanpa GPS) (`e84cbdae8`)
- 10 · **Baru** — hook kiosk absensi (identify 1:N + liveness + state IN/OUT) (`97a4d19e3`)
- 10 · **Baru** — navbar pakai ikon lucide (hapus emoji) (`a96b004eb`)
- 10 · **Baru** — Toast + bunyi konfirmasi global (`a3e080c61`)
- 10 · **Baru** — export CSV rekap kehadiran (`21972111c`)
- 10 · **Baru** — computeBoard untuk papan kehadiran (`a570519c0`)
- 10 · **Baru** — liveness acak (blink/turn/nod) detektor murni (`58417c7b1`)
- 10 · **Baru** — identifikasi wajah 1:N (identifyStaff) (`6625da09a`)

### distribusi

- 26 · **Perbaikan** — include admin and admin_hr in isPusat checks to prevent outlet bug (`9fa45d865`)
- 26 · **Perbaikan** — tampilkan PDF hasil verifikasi untuk role leader/kitchen (`490a5aacc`)
- 25 · **Perbaikan** — disable click on completed activities for crew (`f4f70eaaf`)
- 25 · **Perbaikan** — item selesai/diterima tidak bisa diklik di daftar penerimaan (`984d6eb74`)
- 25 · **Perbaikan** — foto inline di card verifikasi + lampiran PDF halaman terpisah (`b0d530f41`)
- 25 · **Baru** — foto bukti penerimaan barang per item (`4982e9636`)
- 23 · **Performa** — cache outlets/bahan_baku reference data with TTL memo (`b4a6e25eb`)
- 22 · **Baru** — rename role kepala_outlet to leader (`5428fa78b`)
- 20 · **Perbaikan** — exclude /api/health from auth middleware so collector can poll unauthenticated (`66850ff42`)
- 20 · **Baru** — add /api/health endpoint for system health monitoring (`8e2635efc`)
- 17 · **Baru** — replace static dashboard stats and checklist with dynamic metrics and SOP guides (`6f59fc4be`)
- 17 · **Perbaikan** — configure Tailwind v4 correctly in globals.css to fix broken layout (`5c1b08dcc`)
- 17 · **Baru** — redesign distribution dashboard to match premium desktop hub (`6837badc4`)
- 17 · **Perbaikan** — resolve partial goods receipt, dynamic status updates and flagged columns (`12e75f2dd`)
- 17 · **Baru** — redesign old dashboard boilerplate to match premium design system (`b4f3b5f08`)
- 17 · **Perbaikan** — hapus next.config.js duplikat (lama, tanpa ignoreBuildErrors/transpilePackages) (`573038332`)
- 17 · **Performa** — replace N+1 query with batch bahan_baku fetch (`8d7d97e14`)
- 17 · **Perbaikan** — client-only date formatting via useFormattedDate (hydration-safe) (`14377d021`)
- 17 · **Perbaikan** — use @suka/auth browser client everywhere, delete local supabase.ts (cookie-domain SSO + service-role footgun) (`a132cf009`)
- 17 · **Perbaikan** — add tsconfig baseUrl + annotate Supabase callback types, refactor to async/await (type-check 0) (`6aa4b9cf0`)
- 17 · **Perbaikan** — single clean next.config, remove output:export per ADR-008 (`7c9c1f1a7`)
- 13 · **Baru** — integrasi @suka/auth — AuthProvider + SSO middleware guard (`3d6f2b5fd`)
- 12 · **Baru** — restore card-by-card stepper for verifikasi (one item per screen) (`8c92319d4`)
- 12 · **Perbaikan** — signature canvas works on touch + accurate coordinates (`59574cfa3`)
- 12 · **Perbaikan** — add jsQR fallback so QR scanner works on iOS/Safari/Firefox (`c377b42c0`)
- 12 · **Perbaikan** — remove unsupported eslint key from next.config.ts (`2545cd735`)
- 12 · **Baru** — implement secure two-way verification flow with QR scanner lockout and unique OTP-style verification code (`5d6caf332`)
- 11 · **Perbaikan** — add idempotency guard to prevent double-ledger entries (`9fd89ee65`)
- 11 · **Baru** — global account bar with logout on all protected pages (`abd733dab`)
- 11 · **Baru** — auto-fill crew name in receipt signature step (`1fba717e9`)
- 11 · **Perbaikan** — null-guard receipt sig + prevent unfiltered riwayat query (`5a39b2355`)
- 11 · **Baru** — role-based dashboard navigation (`be001c1ff`)
- 11 · **Baru** — add cross-outlet Pengiriman view for SPV Pusat (`f17d915c0`)
- 11 · **Baru** — add Riwayat detail with all signatures (`eeef706c8`)
- 11 · **Baru** — add Riwayat penerimaan page (`071fdb3f5`)
- 11 · **Baru** — gate finalize behind receipt signatures (`45096bf86`)
- 11 · **Baru** — add ReceiptSignatureStep component (`c937ec111`)
- 11 · **Baru** — add receipt_signatures column + sign_receipt RPC (`223491410`)
- 11 · **Perbaikan** — enable outlet_id filter on terima list (`c19c5a301`)
- 11 · **Perbaikan** — include dikirim_lengkap status + add account header (`b63201b84`)
- 11 · **Baru** — add logout button + RLS filter terima list (`333b5536f`)
- 11 · **Baru** — implement Supabase auth (login form + AuthGuard) (`bed71867f`)
- 10 · **Perbaikan** — router.refresh → router.push for proper navigation after send (`973336b1a`)
- 10 · **Baru** — surat jalan, terima, verifikasi + RLS migrations (`26bbca16e`)
- 10 · **Perbaikan** — correct Postgres INDEX syntax in migration (`119187e86`)
- 10 · **Perbaikan** — add error handling & fix race condition in hooks + forms (`5c770d01e`)
- 10 · **Baru** — add distribusi nav to sidebar + cleanup unused imports (`1256b8b44`)
- 10 · **Baru** — outlet pages (terima list & verify) (`1bf0fbf66`)
- 10 · **Baru** — VerifikasiForm component (item-by-item verification) (`321f41524`)
- 10 · **Baru** — TerimaList component (outlet incoming view) (`160f82641`)
- 10 · **Baru** — pusat pages (list, new, detail) (`a3d361b17`)
- 10 · **Baru** — SuratJalanDetail component (`58c7507c4`)
- 10 · **Baru** — SignatureFlow component (3-signature approval) (`5e7c242fd`)
- 10 · **Baru** — SuratJalanForm component (create new shipment) (`7d4416263`)
- 10 · **Baru** — SuratJalanList component (pusat view) (`62b234bd2`)
- 10 · **Baru** — useFileUpload hook for Supabase Storage (`100a4a2af`)
- 10 · **Baru** — useSuratJalan hooks (list, detail, actions) (`74801b7d1`)
- 10 · **Baru** — domain TypeScript types (`dc456cbe6`)
- 10 · **Baru** — RLS policies for surat_jalan domain (`836c1bf44`)
- 10 · **Baru** — surat_jalan RPC functions (create, send, verify, finalize) (`9229e0fe3`)
- 10 · **Baru** — surat_jalan + surat_jalan_item schema (`27b80ab89`)

### admin-dashboard

- 30 · **Perbaikan** — hapus test debug Dummy.test.tsx yang gagal di CI (`9df2d91cf`)
- 30 · **Perbaikan** — password sementara acak, ganti default hardcoded (#3 security) (`1fa574e4d`)
- 29 · **Perbaikan** — owner page surface error hourly/menu, bukan hanya cur (`597c214e4`)
- 29 · **Performa** — agregasi System Health di DB (#4) (`97b8e6af6`)
- 29 · **Performa** — view agregat harian untuk halaman Profit (#3) (`c0d899c15`)
- 29 · **Performa** — dedup fetch sales hourly & rapikan query dashboard (`dda8a1704`)
- 29 · **Perbaikan** — bereskan type errors HR & bug fungsional terkait (`14b29f2bd`)
- 29 · **Perbaikan** — validasi staff berantai + routing fallback semua role (`2e7937fa9`)
- 29 · **Baru** — move promo management from kasir to admin (`16fed6e95`)
- 29 · **Baru** — auto-assign Kantor Pusat for staff_pusat (`cb557eb29`)
- 29 · **Perbaikan** — add mitra to StaffForm + StaffFilters role lists (`15d3a7765`)
- 29 · **Baru** — read-only target views for mitra (`e148317c6`)
- 29 · **Baru** — lock period filter to mitra outlet (`53ec00498`)
- 29 · **Baru** — land mitra on /dashboard/owner (`fca1f21f1`)
- 29 · **Baru** — Dashboard Mitra nav group (4 read-only pages) (`ed155447c`)
- 29 · **Baru** — MITRA role in RoleContext with outlet scope + route guard (`5e138bd64`)
- 29 · **Perbaikan** — declare recharts + react-countup deps (used but undeclared) (`c2fa89a96`)
- 29 · **Baru** — read from scoped views so mitra is outlet-isolated (`a996918cf`)
- 26 · **Perbaikan** — add route guard for ADMIN_HR to prevent accessing owner/admin routes (`b6f5ecccb`)
- 23 · **Baru** — view sales_hourly_spv + hook pakai agregasi DB (Fase 3) (`0ddbe73b5`)
- 23 · **Performa** — migrasi hook agregat ke React Query + reuse useOutlets (Fase 2) (`9f7176d46`)
- 23 · **Performa** — caching policy QueryClient + staleTime master (Fase 1) (`c0998643c`)
- 23 · **Perbaikan** — kirim apikey saat health check Supabase di collector (`bc633dd0b`)
- 22 · **Baru** — restrict owner dashboard visibility & block crew role access (`2e6c204f0`)
- 22 · **Baru** — remove mock HR role and simulator dropdown, make role context strictly resolved from authenticated profile (`d34503c23`)
- 22 · **Baru** — grant owner access to admin-dashboard, sync RoleContext and redirect /dashboard root (`03d2c087f`)
- 22 · **Perbaikan** — update @testing-library/react to 16 and remove optimizePackageImports to prevent useContext null error during next build (`84b6ba5f6`)
- 22 · **Perbaikan** — resolve next.js 16 chunking issues by aligning react/next versions and removing pages dir (`d3a79a6e9`)
- 22 · **Baru** — add /dashboard/system-health page and sidebar nav (`8a4975c92`)
- 22 · **Baru** — add IncidentTimeline component (`4ad779117`)
- 22 · **Baru** — add AppHealthCard and InfraHealthCard components (`a0ac53135`)
- 22 · **Baru** — add latestPerTarget and detectTransitions helpers (`210396f50`)
- 22 · **Baru** — add useSystemHealth hook (`6e6c8bd5c`)
- 22 · **Baru** — rename role kepala_outlet to leader (`844d947a4`)
- 20 · **Baru** — Outlet master page, filters, table, delete dialog + sidebar nav (Fase 2) (`2139cea78`)
- 19 · **Baru** — OutletForm (auto-slug, paste coords, required lat/lng) (`ee0426bca`)
- 19 · **Baru** — update outlet fields and add useOutletMutations hook (`5df2c0fe9`)
- 19 · **Baru** — useOutletMutations hook (TDD) (`93519f629`)
- 19 · **Baru** — filterOutlets util (TDD) (`926062af4`)
- 19 · **Baru** — parseLatLng paste helper (TDD) (`f2c0680a1`)
- 19 · **Baru** — slugify util (TDD) (`397fb5a54`)
- 19 · **Baru** — extend Outlet type + outlet form/filter value types (`46389b51d`)
- 19 · **Perbaikan** — disambiguate outlets embed in useStaff (PGRST201) (`269cba414`)
- 19 · **Perbaikan** — React 18 compat, build success, access matrix corrections (`b0239e633`)
- 19 · **Baru** — assemble Staff Management page (`3471a0d0a`)
- 19 · **Baru** — dashboard shell (sidebar, header, summary) (`14fbbf9a4`)
- 19 · **Baru** — ResetPasswordDialog, StatusToggle, StaffTable (`9ce21ed08`)
- 19 · **Baru** — StaffForm + OutletMultiSelect (conditional, TDD) (`1d0c1d5e3`)
- 19 · **Baru** — StaffFilters + filterStaff (TDD) (`c9fcc35a0`)
- 19 · **Baru** — useStaffMutations hook (TDD) (`ba630d4e8`)
- 19 · **Baru** — useOutlets + useStaff read hooks (`c2e291791`)
- 19 · **Baru** — app types + admin API client (`749592004`)
- 19 · **Perbaikan** — resolve port conflict + add middleware comment (`1727f52c8`)
- 19 · **Baru** — scaffold app shell + config (`a1d8fbb97`)

### db

- 29 · **Baru** — add Kantor Pusat dummy outlet for staff_pusat (`aa74aa2f8`)
- 29 · **Baru** — mitra role constraint, scoped views, scoped targets RPC, scoped expenses RLS (`d796961bb`)
- 25 · **Perbaikan** — reset saldo negatif di stok_balance ke 0 (`7feba88fe`)
- 25 · **Perbaikan** — tolak ledger insert jika saldo_sesudah < 0 (`9982103a8`)
- 22 · **Baru** — update is_admin and RLS on outlet_staff to permit admin_hr and owner (`6feacd77e`)
- 22 · **Baru** — Method 2 leader seeding — edge function + scripts (`2b16c9b0b`)
- 22 · **Baru** — schedule system-health-collector via pg_cron + pg_net (`5222495f7`)
- 20 · **Baru** — rename role kepala_outlet to leader (`2dca40682`)
- 20 · **Baru** — add system_health_log table for admin health monitoring (`f1cd918d4`)
- 19 · **Baru** — is_admin() helper + admin read-all RLS on outlet_staff & staff_outlets (`eaf7e2411`)
- 19 · **Baru** — menu_sales_spv top-menu view (normalized name join) (`1178eb0c2`)
- 19 · **Baru** — sales_summary_spv aggregate view (`f78d0c794`)
- 19 · **Baru** — add orders.sales_source for revenue source split (`82a3a655f`)
- 15 · **Baru** — realtime untuk permintaan_bahan (`e54270960`)
- 15 · **Baru** — RPC buat/approve/tolak permintaan + auto draft surat jalan (`7f040b51e`)
- 15 · **Perbaikan** — Task 2 RLS — document kitchen create restriction, add kitchen bypass to item insert (`291eeece9`)
- 15 · **Perbaikan** — is_kitchen_staff() syntax IN → = ANY (`9dd3c02b1`)
- 15 · **Baru** — RLS permintaan_bahan + is_kitchen_staff helper (`1ddaf38f6`)
- 15 · **Baru** — tabel permintaan_bahan & item (`3566b0967`)
- 13 · **Baru** — RLS kepala_outlet multi-outlet via accessible_outlet_ids (`73b7a98f0`)
- 13 · **Baru** — profiles jadi view kompat di atas outlet_staff (`15456164e`)
- 13 · **Baru** — migrasi data profiles ke outlet_staff (by id) (`7f09d482b`)
- 13 · **Baru** — fungsi accessible_outlet_ids untuk resolusi scope role (`20ce97595`)
- 13 · **Baru** — tabel staff_outlets untuk kepala_outlet multi-outlet (`3423750ad`)
- 13 · **Baru** — perluas role outlet_staff jadi 7 role kanonik (`e835133ec`)
- 10 · **Baru** — create monitoring views for SPV and crew dashboards (`e7a9b5bb7`)

### m1

- 09 · **Baru** — route protection + logout benar-benar keluar (`f685e92c4`)
- 09 · **Baru** — tambah Navbar global dengan tombol logout + navigasi (`9307c1ba1`)
- 09 · **Perbaikan** — gunakan session dari AuthContext untuk Edge Function token (`28c29d625`)
- 09 · **Perbaikan** — CORS preflight + login page real auth (`45e1f786f`)
- 09 · **Perbaikan** — restore vitest + fix package configs, Tailwind 4 setup (`da8454a3a`)
- 09 · **Baru** — job pg_cron mark-alpha (tandai mangkir harian) (`81cdd4af2`)
- 09 · **Baru** — halaman rekap kehadiran (SPV) (`b19c5f596`)
- 09 · **Baru** — halaman enroll wajah (SPV) + consent (`1ab9074c6`)
- 09 · **Baru** — halaman clock-in/out (face match + GPS + selfie + offline) (`d1575a380`)
- 09 · **Baru** — komponen CameraCapture + captureFrame (`a567205f1`)
- 09 · **Baru** — wrapper face-api.js (load model + extract descriptor) (`274605dca`)
- 09 · **Baru** — hook antrian absensi (replay offline via @suka/offline-queue) (`2938dc2dd`)
- 09 · **Baru** — client submitAttendance + tipe payload (`1943f0b3b`)
- 09 · **Baru** — util kompres & estimasi ukuran selfie (`b1eb8892e`)
- 09 · **Perbaikan** — submit-attendance enforce role, validate GPS, wrap try/catch, pin supabase ver (`0127b5f6c`)
- 09 · **Baru** — Edge Function submit-attendance (validasi radius, ts_server, status, idempoten) (`0015809a3`)
- 09 · **Baru** — logika status absensi (tepat/telat) untuk Edge Function (`0778d7f7a`)
- 09 · **Baru** — shared haversine untuk Edge Function (`6f45ceee2`)
- 09 · **Baru** — storage buckets selfie/face-refs + retensi 90 hari (pg_cron) (`d8cd38aee`)
- 09 · **Baru** — RLS attendance + outlet_attendance_config (pola M0) (`a7c10b78d`)
- 09 · **Baru** — migration outlet_attendance_config + seed default (`fb0a59bf2`)
- 09 · **Baru** — migration tabel attendance (`3a4197076`)
- 09 · **Baru** — migration kolom enroll wajah di outlet_staff (`5b65cee46`)
- 09 · **Baru** — scaffold apps/absensi + lib utilities M0-independent (TDD) (`4082dd41d`)

### portal

- 29 · **Baru** — redirect mitra langsung ke admin-dashboard saat login (`3dcc0c852`)
- 27 · **Baru** — render ChangelogModal on both login and launcher pages to support auto-logged in users (`aef2ce3d5`)
- 27 · **Baru** — add ChangelogModal update announcement trigger for v2.7.0 features (`8776a8a55`)
- 27 · **Perbaikan** — remove duplicate transitioning loading spinner to let destination app skeletons handle load states directly (`5fa1b3b2a`)
- 27 · **Baru** — implement launcher and surat jalan list skeleton loading strategy (`591b61238`)
- 26 · **Perbaikan** — center login card vertically on mobile (`b0ff8ed34`)
- 26 · **Baru** — cream fade+spinner transition on app navigate, fade-in on all apps (`1d96cdffe`)
- 26 · **Baru** — add mobile-only Install PWA button on launcher app tiles (`8f784eb6f`)
- 25 · **Baru** — redirect owner directly to admin-dashboard (`81129b3c9`)
- 23 · **Perbaikan** — lock body viewport scroll and enable native page container scrolling (`b6ce6d21f`)
- 23 · **Perbaikan** — disable elastic overscroll bounce on mobile login screen when content fits (`6e0e93644`)
- 23 · **Perbaikan** — resolve mobile white space gaps and ensure scrollable layouts (`067614a56`)
- 23 · **Baru** — redesign distribution layout, unify portal launcher layout, add attendance status and operational alerts (`ffda87698`)
- 23 · **Performa** — verify identity via local JWT, drop network getUser per request (`9c77d8c16`)
- 19 · **Perbaikan** — balance login page padding, update subtitle and add trademark footer (`c2d7b4003`)
- 19 · **Perbaikan** — redirect admin to admin-dashboard from launcher RSC (single chokepoint) (`276a42c32`)
- 19 · **Baru** — surface admin-dashboard in launcher for admin role (`fafed53de`)
- 17 · **Perbaikan** — ignoreBuildErrors true untuk lewati type-check @suka/auth peerdep di Next build (`f223b176f`)
- 15 · **Perbaikan** — resolve font decoding errors by importing Google Fonts correctly in globals.css (`eac8330a1`)
- 15 · **Perbaikan** — exclude logo.png from auth middleware to fix broken image rendering on login screen (`432db2f30`)
- 15 · **Baru** — change login header icon to Suka Shawarma logo asset (`326eed854`)
- 15 · **Baru** — redesign login & launcher portal using Suka Kitchen design system and fix type compilation (`8312eb6de`)
- 13 · **Baru** — login page + middleware guard + app launcher (`07f016662`)
- 13 · **Baru** — scaffold apps/portal — Next.js 15 + @suka/auth (`d194d1504`)

### pos-kasir

- 27 · **Baru** — integrate postToNative haptics and sounds in kasir app (`8689e1b4c`)
- 26 · **Perbaikan** — also handle 'ready' status from order system (`b38418b7b`)
- 26 · **Perbaikan** — correct supabase client import for client-side components (`8821d1cfd`)
- 26 · **Baru** — implement client-side realtime sync and direct DB updates for online orders (`bebd1e05d`)
- 23 · **Performa** — migrate reports page to react-query, drop duplicate outlet-name fetch (`e19a3ea57`)
- 23 · **Performa** — migrate histori page to react-query (`30e1486b7`)
- 23 · **Performa** — migrate order page to react-query with realtime invalidation (`75dc322fd`)
- 23 · **Performa** — migrate menu page to react-query, drop duplicate outlet fetch (`35422b545`)
- 23 · **Perbaikan** — clear cached outlet identity on logout to prevent cross-user leak on shared devices (`62dacf508`)
- 23 · **Performa** — cache outlet identity for session via react-query (`75de2cd0f`)
- 23 · **Baru** — mount QueryClientProvider at root layout (`69b70a9cc`)
- 22 · **Baru** — redesign cashier dashboard and sidebar with Suka Kitchen System theme, add collapsible sidebar (`b6e1ba4d9`)
- 22 · **Perbaikan** — allow crew role into /kasir route (`74976b01e`)
- 22 · **Baru** — input order manual dari channel eksternal (`6f610c512`)
- 22 · **Perbaikan** — unlock notifikasi suara order sedini mungkin di root layout (`44e032064`)
- 22 · **Baru** — rename role kepala_outlet to leader (`93f1c1f27`)
- 20 · **Baru** — add /api/health endpoint for system health monitoring (`934a811b2`)
- 17 · **Perbaikan** — seragamkan cookie sesi ke @suka/auth untuk SSO gerbang tunggal (`5225d2063`)
- 13 · **Baru** — integrasi @suka/auth — cookie domain + SSO guard, profiles compat view (`6105e51e8`)
- 12 · **Baru** — add migration for menu-images storage bucket (`e8fca2d64`)
- 12 · **Perbaikan** — force session persistence with 1-year maxAge on cookies to fix login loss on new tab and device reboot (`ee8fdcc12`)
- 12 · **Perbaikan** — change dev server port to 3001 to prevent conflicts with absensi (`9aadb609f`)
- 12 · **Perbaikan** — ignore alpha records in get_outlet_presence to allow pos locking (`f2f16e969`)
- 12 · **Perbaikan** — perbaiki gagal "Tambah Cabang" (HTTP 400) akibat skema outlets (`5f9d399d4`)

### auth

- 29 · **Baru** — add mitra role to Role type and app-access matrix (`bfe163767`)
- 23 · **Performa** — memoize browser Supabase client as singleton (`66b7a4796`)
- 23 · **Performa** — warn loudly on missing SUPABASE_JWT_SECRET in prod (`2357ce84f`)
- 23 · **Baru** — add withTiming slow-query logger (PERF_LOG gated) (`7a72e3aec`)
- 22 · **Baru** — grant crew role access to pos-kasir and stok apps (`037ceb060`)
- 20 · **Baru** — rename Role kepala_outlet to leader (`887442817`)
- 19 · **Baru** — register admin-dashboard app in access matrix (`e3404d975`)
- 19 · **Perbaikan** — correct crew access matrix - remove stok per ROLE-JOBDESK spec (`6c7006c5e`)
- 19 · **Baru** — register admin-dashboard app in access matrix (`281827d58`)
- 17 · **Perbaikan** — verifikasi JWT pakai WebCrypto, hapus dependency jose (`25d61122d`)
- 17 · **Baru** — AuthProvider terima initialStaff + fix race INITIAL_SESSION (`4a812a5e5`)
- 17 · **Baru** — enforceAppAccess pakai JWT lokal + teruskan staff via header + rewrite root (`fe3e471f6`)
- 17 · **Perbaikan** — hapus duplikat Role/AppName di types.ts (bad merge) (`3683fd37d`)
- 17 · **Baru** — helper serialize/parse header staff (anti-spoof) (`4eb1fa531`)
- 17 · **Baru** — verifyAccessToken untuk verifikasi JWT lokal (`425aa2ec2`)
- 15 · **Perbaikan** — disambiguate outlets embed in getOutletStaff (`ffe3d99bc`)
- 13 · **Baru** — AuthProvider & useAuth terpadu (supabase di-inject) (`afb80dd13`)
- 13 · **Baru** — getOutletStaff & getAccessibleOutletIds (`a372a9d03`)
- 13 · **Baru** — Supabase clients browser+server dengan cookie-domain configurable (`f1eb26e89`)
- 13 · **Baru** — tipe role/app + matriks ROLE_APP_ACCESS (tested) (`8395d425a`)
- 13 · **Perbaikan** — tsconfig extends root + dist output config + build script (`ac6261023`)
- 13 · **Baru** — scaffold package @suka/auth (`12d1f1aa5`)
- 09 · **Perbaikan** — ganti .single() → .maybeSingle() cegah 406 saat outlet_staff kosong (`6de475139`)

### m3

- 10 · **Baru** — QR encode full URL, move to bottom of PDF, barcode download, action by status (`49fa7aede`)
- 10 · **Perbaikan** — fetch kategori in useSuratJalanDetail, fix QR scan race condition (`e98f38ece`)
- 10 · **Baru** — add Scan QR button to TerimaList page (`2733969f6`)
- 10 · **Perbaikan** — add null guards for verifications map in VerifikasiForm (`c2f3e87e0`)
- 10 · **Baru** — redesign VerifikasiForm as card-by-card stepper with Baik/Jelek flow (`5b98a0dc8`)
- 10 · **Baru** — add QR scanner page for surat jalan lookup (`0a8379ed9`)
- 10 · **Baru** — embed QR code in Surat Jalan PDF (`163edb25f`)
- 10 · **Baru** — add catatan column to surat_jalan_item for rejection notes (`4dd974eb5`)
- 10 · **Perbaikan** — implement all code review findings - add size validation, fix CSS conflicts, improve signature capture (`c17c69659`)
- 10 · **Perbaikan** — switch signature format from JPEG to PNG to eliminate rendering issues (`572c91991`)
- 10 · **Perbaikan** — reduce canvas size and increase JPEG compression to prevent black blocks in PDF (`91385fdbd`)
- 10 · **Perbaikan** — compress signature images to JPEG, add detailed error logging (`a8319ed7c`)
- 10 · **Perbaikan** — enable dropdown to select other role even if one role signed (`b6af6f443`)
- 10 · **Perbaikan** — hardcode KITCHEN as outlet code in document number generation (`ea4ed594c`)
- 10 · **Perbaikan** — use formatted document number RPC, remove duplicate SURAT JALAN header (`ecc94435d`)
- 10 · **Baru** — implement formatted document numbering (SJ/OUTLET/DATE/SEQ), add sender/receiver info, remove qty_terima/kondisi from shipment view (`d01f9914a`)
- 10 · **Baru** — improve UI - add SURAT JALAN header, document number, disable duplicate role signing (`fc191b1a0`)
- 10 · **Baru** — store signature images in database and display in PDF (`4bb35ad14`)
- 10 · **Perbaikan** — fetch full detail data for PDF generation (`741a870db`)
- 10 · **Baru** — add signature canvas, date filters, and PDF generation for surat jalan (`ccbcd6453`)
- 10 · **Baru** — update signature flow - require Kitchen SPV + Supir (both required) (`9d14250dc`)
- 10 · **Baru** — add SPV signature approval flow for surat jalan (`f50818b4a`)
- 10 · **Baru** — auto-create ledger entries on surat jalan verification (M2 integration) (`501e63b1d`)

### owner-dashboard

- 27 · **Baru** — realtime ingestion + display for POS sales (`6a12d4d13`)
- 20 · **Perbaikan** — exclude /api/health from auth middleware so collector can poll unauthenticated (`484b80f5a`)
- 20 · **Baru** — add /api/health endpoint for system health monitoring (`84d683b6f`)
- 20 · **Perbaikan** — add react-is dep + sync stale lockfile (`d031bae36`)
- 19 · **Baru** — assemble sales dashboard page (`27a9b1c38`)
- 19 · **Baru** — period filter + range utils (TDD) (`908370306`)
- 19 · **Baru** — outlet leaderboard with period delta (TDD) (`05b08c59e`)
- 19 · **Baru** — revenue trend chart + top menus (`ce979bf06`)
- 19 · **Baru** — KpiCards + SourceBreakdown (`845f766ee`)
- 19 · **Baru** — sales & menu data hooks (`a6219bc81`)
- 19 · **Baru** — format & metric helpers (TDD) (`3dd9e03e5`)
- 19 · **Baru** — sales view + filter types (`0102a69ef`)
- 13 · **Baru** — integrasi @suka/auth — SSO guard + role gate owner/admin (`8936d56cd`)

### threshold

- 13 · **Perbaikan** — use o.nama (not o.name) for outlet dropdown labels (`aa45e7836`)
- 13 · **Baru** — add Threshold Stok menu to sidebar (`65acfc548`)
- 13 · **Baru** — add route page with admin guard (`a9ff0a2da`)
- 13 · **Perbaikan** — fix retry button, inline toast to fix useCallback deps (`641bac25a`)
- 13 · **Baru** — add ThresholdPage orchestrator (`77647d80a`)
- 13 · **Baru** — add ThresholdTable with kategori filter (`de14fe782`)
- 13 · **Perbaikan** — fix double-save, stale error, escape clear, edit-on-failure UX (`cd490a303`)
- 13 · **Baru** — add ThresholdRow inline edit component (`61d1cc719`)
- 13 · **Perbaikan** — replace row:any with typed RawThresholdRow (`6d15e9def`)
- 13 · **Baru** — add supabase query functions (`5b3f4674e`)

### monitoring-live

- 11 · **Baru** — make Kitchen panel clickable → detail page (`e0efc7ed9`)
- 11 · **Baru** — compact grid for detail page — all items 1 screen (`ae7280c9b`)
- 11 · **Perbaikan** — fetch outlet detail client-side via definer views (`0e40634d5`)
- 11 · **Perbaikan** — simplify API query — split to separate queries (`b6681d650`)
- 11 · **Perbaikan** — query items directly from stok_balance + join (`0434c2129`)
- 11 · **Baru** — show ALL items in detail page (inventory lengkap) (`c1a29cda8`)
- 11 · **Perbaikan** — await params in detail page (Next.js 13+ requirement) (`01cd0dcac`)
- 11 · **Baru** — add detail drill-down per outlet (`5868ec845`)
- 11 · **Baru** — priority board + activity feed + predictive signals (`7d2387334`)

### design-system

- 30 · **Perbaikan** — tambah ekstensi file eksplisit di barrel export components (`7312686c2`)
- 15 · **Perbaikan** — add .tsx extensions to component imports (`90383a306`)
- 12 · **Perbaikan** — perbaiki build tsc yang gagal + auto-regenerate dist saat install (`ad4c266e3`)
- 12 · **Perbaikan** — restore compiled dist entrypoints to fix build and tailwind compilation (`161be9771`)
- 12 · **Baru** — standardise brand typography in absensi and owner-dashboard layouts (`0d7b566d0`)
- 10 · **Baru** — Avatar, EmptyState, Spinner (`ee03adc1a`)
- 10 · **Baru** — StatusPill untuk status absensi (`06a85fd60`)

### edge

- 19 · **Baru** — admin-reset-password + admin-set-status (`7f4af7d4b`)
- 19 · **Baru** — admin-update-staff (+ staff_outlets sync) (`910c78673`)
- 19 · **Baru** — admin-create-staff (any role/outlet + kepala_outlet mapping) (`c453e0cca`)
- 19 · **Baru** — shared admin-guard + input validation helpers (TDD) (`f1d021914`)
- 10 · **Baru** — hapus validasi GPS/radius dari submit-attendance (`f484a7d25`)
- 09 · **Perbaikan** — validasi JWT pakai admin.auth.getUser(token) eksplisit (`a734a6c44`)

### hpp

- 30 · **Baru** — halaman /dashboard/bahan-baku kelola harga (`474b88a29`)
- 30 · **Baru** — hooks read + upsert harga bahan baku (`9014321ea`)
- 30 · **Baru** — nav Master Bahan Baku (ADMIN-only) (`93cd69b5d`)
- 30 · **Baru** — helper normalisasi/filter/parse harga bahan baku (`6bff6ac50`)
- 30 · **Baru** — tabel bahan_baku_harga + RLS admin-only (`cacc90095`)

### pwa

- 26 · **Perbaikan** — correctly exclude PWA routes across all remaining apps (`bec7dd4de`)
- 26 · **Perbaikan** — exclude PWA routes from auth middleware matcher (`39e4ac456`)
- 26 · **Perbaikan** — generate and add missing PWA icons to public directories (`0f2f3190c`)
- 26 · **Baru** — support target_roles filter in send-push edge function (`023c513f2`)
- 26 · **Baru** — implement PWA, background sync, and push notifications across all apps (`5e500127f`)

### collector

- 22 · **Perbaikan** — add missing Authorization header to cPanel UAPI check (`1e018677d`)
- 22 · **Baru** — add system-health-collector Edge Function (`43c240120`)
- 20 · **Perbaikan** — remove premature deno.json from Task 7 (`fb506e228`)
- 20 · **Baru** — add deriveStatus pure function with Deno tests (`f6c77d8d7`)

### deploy

- 24 · **Perbaikan** — use standard passenger restart trigger tmp/restart.txt (`66d500468`)
- 22 · **Perbaikan** — use yarn run build instead of npm in deploy.sh to prevent workspace resolution conflicts (`4fe8624a7`)
- 17 · **Baru** — tambah mode 'all' (build semua serial) + '--changed' (build hanya app yg berubah sejak pull) (`a1ce35c80`)
- 17 · **Perbaikan** — pos-kasir subdomain ke pos.sukashawarma.com (`e6b50c7ab`)

### gps

- 29 · **Baru** — change radius to 20m as requested (`8ec880a49`)
- 29 · **Baru** — update radius to 30m as requested (`2f0993c5c`)
- 29 · **Perbaikan** — remove client gps cache to ensure realtime coords are sent (`9cb73d2f9`)
- 29 · **Perbaikan** — increase geofence radius and accuracy limit, enhance error message (`65c6d1943`)

### kiosk

- 29 · **Perbaikan** — fix temporal dead zone error for clockInWindowOpen (`05b57964b`)
- 29 · **Perbaikan** — do not show idle instruction when clock window is closed (`7ba0f94ca`)
- 29 · **Baru** — add outlet and user name on idle screen (`f11b80be8`)
- 29 · **Baru** — close camera after clock-in until clock-out window (`b123b1b9e`)

### stok-dashboard

- 12 · **Baru** — integrate opname status and mobile sticky bottom nav (`a8cc01532`)
- 12 · **Baru** — optimize layout responsiveness with two-column desktop grid (`241410fc2`)
- 12 · **Baru** — redesign crew dashboard view using Stitch specifications and live data (`91ddeb132`)
- 12 · **Baru** — add logout button to crew dashboard header (`dc16e9522`)

### transfer-suggestion

- 12 · **Baru** — surface suggestion panel in SPV dashboard (`876cff308`)
- 12 · **Baru** — add TransferSuggestionPanel component (`7ddd71b5e`)
- 12 · **Perbaikan** — deterministic output ordering by severity then item (`969886a15`)
- 12 · **Baru** — add cross-outlet suggestion engine (`8b20e73c1`)

### attendance

- 27 · **Baru** — add helpful GPS calibration warning for approximate location detection (`9ae9bbc65`)
- 27 · **Baru** — implement continuous watchPosition GPS tracking and bypass location checks when database coordinates are NULL (`d5d5dd5b0`)
- 27 · **Baru** — optimize face matching threshold, implement strict 4m GPS geofencing with dynamic accuracy tolerance, radar scanning and blocked UIs, and unified checkout statuses (`afb504cfd`)

### native-superapp

- 27 · **Baru** — resize app icon and adaptive icon to add safe zone padding preventing Android clipping (`33bbee892`)
- 27 · **Baru** — implement native push notifications and webview bridge (`923022219`)
- 27 · **Baru** — implement smooth zoom-in & fade-out animation for splash screen transition (`72c5fb0a0`)

### navigation

- 23 · **Perbaikan** — add production fallback URLs for stok and distribusi (`e0da0e636`)
- 12 · **Perbaikan** — only externalize OTHER app's routes, keep own routes relative (`4d9858e7b`)
- 12 · **Perbaikan** — support absolute cross-app URLs via env vars for Vercel staging (`40e44c0b3`)

### promo

- 29 · **Baru** — fix conflicts or apply stash (`2bc901737`)
- 29 · **Baru** — add min_purchase to item promos (`043d85aae`)
- 29 · **Baru** — add min_purchase and end_date conditions to promos (`898cca599`)

### permintaan

- 17 · **Perbaikan** — ensure session loaded before RPC/queries (`4b28070af`)
- 17 · **Baru** — tambah fitur manual item + fix outlet_reorder_point di monitoring views (`80269034f`)

### sync-pos-sales

- 27 · **Perbaikan** — map payment_method to orders CHECK constraint (`7d848301d`)
- 27 · **Perbaikan** — remove invalid source value to fix constraint violation (`e7067efbe`)

### all-apps

- 17 · **Perbaikan** — tambah transpilePackages @suka/auth + drop output:export owner-dashboard (`f0f7408dd`)

### apps

- 17 · **Baru** — konsumsi initialStaff via header + rewrite root, hapus redirect (`89f19e2b1`)

### build

- 12 · **Perbaikan** — hapus yarn.lock — standarkan ke npm agar workspace symlink jalan di Vercel (`08761fc48`)

### customer-kiosk

- 29 · **Perbaikan** — show promo label and crossed price on customer kiosk UI (`7657dac69`)

### deps

- 26 · **Perbaikan** — replace pnpm workspace syntax with yarn v1 wildcard syntax for packages (`85514bf6c`)

### functions

- 22 · **Baru** — rename role kepala_outlet to leader (`31166d853`)

### kalibrasi

- 29 · **Baru** — reject kalibrasi if distance > 50m (`980b30277`)

### kasir

- 29 · **Perbaikan** — fix promo calculation missing syntax error in order-manual (`ce81c3b01`)

### layout

- 22 · **Baru** — implement handleLogout portal redirection in admin-dashboard, stok and distribusi app headers (`9a9e4ce11`)

### ledger

- 11 · **Perbaikan** — add rejected_kiriman audit trail for rusak items (`ce7355c9a`)

### mitra

- 29 · **Baru** — hide leaderboard for read-only role (`e258d6de8`)

### mobile

- 26 · **Baru** — initialize Sukashawarma Superapp (React Native WebView) with splash screen, camera permissions, back button handling, and error screen (`3d588e845`)

### offline-queue

- 27 · **Perbaikan** — per-item flush contract + close poison-pill wedge & reconnect regression (`992f78f77`)

### realtime

- 23 · **Perbaikan** — add orders to supabase_realtime publication (`08d13640a`)

### stok-ledger

- 12 · **Baru** — apply global brand font and redesign ledger modules with premium theme (`6449326ff`)

### sync

- 19 · **Baru** — add webhook edge function to sync orders from Ecosystem in real-time (`52b3e4400`)

### vercel

- 12 · **Perbaikan** — build design-system before app to resolve @suka/design-system dist (`712854cce`)

### webview

- 27 · **Baru** — wire web↔native bridge — onMessage keystone, detection helpers, clock-in haptic (`48fbf4b0c`)

### Umum

- 29 · **Baru** — integrate leave and cash advance between crew app and HR dashboard (`b7aca3cd1`)
- 29 · **Baru** — add bulk import for staff and recent hr activity (`df40de074`)
- 29 · **Baru** — complete hr dashboard tabs (attendance, leave, payroll) (`a06f3258b`)
- 29 · **Baru** — Global calibration with nearest outlet auto-match (`944aa08d8`)
- 29 · **Perbaikan** — unwrap params using React.use for Next.js 15+ (`ce738ada7`)
- 29 · **Perbaikan** — make kalibrasi routes public in middleware (`b3f16e138`)
- 29 · **Perbaikan** — duplicate variable declaration in delete-saved api (`9523b67e2`)
- 29 · **Perbaikan** — imports in kalibrasi API (`a600cf7b4`)
- 29 · **Baru** — Add public link outlet calibration with ArcGIS reverse geocoding (`ed362060c`)
- 29 · **Baru** — allow creating mitra accounts (StaffForm + create-staff guard) (`9ede86b70`)
- 29 · **Baru** — add staff_pusat role & seed script (`3d21f72b3`)
- 27 · **Baru** — restrict changelog tooltip to login page only (`4e01c8236`)
- 27 · **Perbaikan** — lock vertical scroll by applying strict overflow-hidden and 100dvh on portal login page (`a8363f066`)
- 27 · **Perbaikan** — resolve horizontal scroll leak on login page and move changelog tooltip to top right (`3ab705979`)
- 27 · **Baru** — restore custom animated splash screen using icon.png to avoid Android 12 jump (`a26d166e7`)
- 27 · **Baru** — implement 12-hour GPS caching to completely eliminate repeated drift checks (`7980a514b`)
- 27 · **Perbaikan** — bypass RLS for outlet calibration using secure backend route (`04e40e124`)
- 27 · **Perbaikan** — increase geofencing radius to 25m to handle GPS multipath drift (`4aaea9de9`)
- 27 · **Perbaikan** — Implement outlet location calibration and update geofence radius to 10m (`19f013ec7`)
- 27 · **Perbaikan** — use mascot logo from icon for splash screen instead of expo default (`527e5545f`)
- 27 · **Baru** — resize splash image and implement shimmer skeleton loading screens for pos-kasir and stok dashboards (`15acd11b2`)
- 27 · **Baru** — implement native haptics and synthetic audio feedback for pos cashier and face verification (`a14feccbc`)
- 27 · **Perbaikan** — add active order count badge to Offline tab in cashier dashboard (`bda5f83ae`)
- 27 · **Perbaikan** — make push notification trigger functions robust against missing db settings (`b7aefc584`)
- 27 · **Perbaikan** — change pos-kasir redirect fallback from localhost to production domain (`165f2a8bd`)
- 27 · **Baru** — implement kiosk qr login scanner & fix tablet responsive layout (`57ad8f745`)
- 27 · **Baru** — real-time sales sync integration for dashboard owner and pos-kasir fixes (`56c1db35b`)
- 26 · **Perbaikan** — update kasir role to crew across pos-kasir APIs and RLS (`031d2f4fa`)
- 23 · **Baru** — add user-friendly rupiah formatting to target inputs (`8a4574142`)
- 23 · **Baru** — improve target management UI, add realtime sync, and add pagination (`bf2736708`)
- 23 · **Baru** — grant 'crew' role access to 'distribusi' app (`b0394eed2`)
- 23 · **Baru** — implement 'kitchen' role with supervisor-level privileges across auth, absensi, stok, admin-dashboard, and distribusi (`72cd1eead`)
- 23 · **Baru** — add back to portal redirection button to all apps (`eb3cd500a`)
- 22 · **Baru** — extend employee database and integrate HR features into admin-dashboard (`81ac84eb7`)
- 22 · **Perbaikan** — update UI order manual, channel badge, offline order badge, and responsive tablet layout for pos-kasir (`3a31f5f9c`)
- 22 · **Baru** — add admin_hr role and restrict access to HR Dashboard (`20984e68f`)
- 22 · **Baru** — merge owner-dashboard and hr features into admin-dashboard with RBAC and update ADR 009 (`dad72c639`)
- 22 · **Perbaikan** — normalisasi line ending layout.tsx ke LF (konsisten dgn repo) (`5f031e5eb`)
- 20 · **Perbaikan** — remove package-lock.json and update yarn.lock (`4068fd8d4`)
- 20 · **Perbaikan** — ubah next.config.ts ke next.config.mjs untuk cPanel (`5386ca920`)
- 20 · **Performa** — database query optimization across all apps (`12befa599`)
- 19 · **Baru** — kasir online order integration & default open hour 13:00 (`650a3c100`)
- 17 · **Perbaikan** — resolve undefined product name and unit on surat jalan details and prints (`015cb684f`)
- 17 · **Perbaikan** — resolve migration history drift and update permintaan server actions to call _svc RPCs (`20c3330fd`)
- 17 · **Perbaikan** — semua permintaan server actions pakai service role — bypass RLS (SPV tidak ada di outlet_staff) (`a222d6337`)
- 17 · **Perbaikan** — migrasi permintaan ke Server Actions — bypass refresh-token race condition browser Supabase (`4db36db95`)
- 17 · **Perbaikan** — hapus guard session di useApprovalList + tampilkan nama bahan di ApprovalModal (`e1c3bc67e`)
- 17 · **Perbaikan** — hapus guard session di usePermintaanList + join nama bahan baku di riwayat (`9b8a70b05`)
- 17 · **Baru** — add absen pulang labels, filters, and face AI optimizations (`0633d5864`)
- 17 · **Perbaikan** — router.push ke halaman yg sama tidak trigger apa-apa — ganti ke refresh + success banner + reset form (`e44a76d8f`)
- 17 · **Perbaikan** — gunakan getSession() live di usePermintaanActions + debug log RPC (`b2e9a2987`)
- 17 · **Perbaikan** — stale supabase client di usePermintaanActions menyebabkan RPC tidak ter-trigger (`d7e766413`)
- 17 · **Perbaikan** — set session on client before RPC calls (`1531a8940`)
- 17 · **Baru** — improve absensi and pos-kasir (`81dd54c6a`)
- 17 · **Perbaikan** — explicitly attach user access token to RPC requests (`502c262f3`)
- 17 · **Perbaikan** — correct production urls for pos domain (`c422c02b2`)
- 17 · **Perbaikan** — redirect kasir and admin correctly away from kiosk in pos-kasir middleware (`7dec3e70f`)
- 17 · **Baru** — deploy.sh — script otomasi pull+build+restart per app (`4fc00f7ff`)
- 17 · **Baru** — complete attendance system enhancements, sso integration, and bugfixes (`160b974ed`)
- 15 · **Perbaikan** — add baseUrl to portal tsconfig for proper path resolution (`3fe6f324f`)
- 15 · **Perbaikan** — remove dead code - old AuthContext.tsx in absensi (`b81de6980`)
- 15 · **Perbaikan** — add staff.status check to all app middleware (`aae79fdae`)
- 15 · **Perbaikan** — apply 12 critical code review findings before cPanel deploy (`cd8d0ef5b`)
- 15 · **Perbaikan** — remove dummy placeholder migrations (`298db6c48`)
- 15 · **Perbaikan** — remove duplicate profiles migration (000100 handles it) (`683cf19c6`)
- 13 · **Perbaikan** — handle null username in pos-kasir admin users page (`f7b7a8397`)
- 13 · **Perbaikan** — resolve cross-app auth session collision and pos auto-logout (`ff2d01f4f`)
- 12 · **Perbaikan** — handle missing outlet_staff record — prevent infinite loading on SPV login (`24147e583`)
- 12 · **Perbaikan** — upgrade pos-kasir ke Next 16 + React 19 agar selaras dengan workspace (`cc233b23a`)
- 12 · **Perbaikan** — nuke cached node_modules before install to eliminate stale @next/swc@16 (`7871b336c`)
- 12 · **Perbaikan** — add vercel.json with explicit nested install command to prevent swc mismatch (`0c9c852aa`)
- 12 · **Perbaikan** — use nested install strategy to prevent @next/swc version mismatch across workspaces (`da18544a4`)
- 12 · **Perbaikan** — rewrite auto-lock with outlet filtering + fix corrupt realtime publication (`bda3b61d2`)
- 12 · **Perbaikan** — add RLS policies for outlets table to allow admin CRUD (`3fec9530f`)
- 12 · **Perbaikan** — expand middleware matcher to all routes - prevent kiosk logout on refresh (`53e5415bd`)
- 12 · **Perbaikan** — auto-lock POS when all staff clock out - remove optimistic unblock (`d2efd168b`)
- 12 · **Perbaikan** — add react-is dependency for recharts to fix vercel build (`379128f71`)
- 12 · **Perbaikan** — add react to root package.json to fix vercel module resolution (`55a61f93d`)
- 12 · **Baru** — merge pos kasir database schema and refactor auto-unlock to use realtime pg changes (`e0af0d8f8`)
- 12 · **Baru** — integrate POS kasir auto-unlock with attendance system (`c48758823`)
- 12 · **Perbaikan** — remove nested .git from pos-kasir to track its files in main repo (`136412119`)
- 12 · **Perbaikan** — next.config.ts export issue to fix API routes and other absensi updates (`1398e89ec`)
- 11 · **Baru** — redesign checklist and update attendance kiosk UI (`c02a713fe`)
- 11 · **Baru** — Redesign Distribusi Dashboard page with premium visual styles (`9a01f99a9`)
- 11 · **Baru** — complete M2/M3 flow implementation, E2E test scripts, and display units in crew monitoring (`83dc988ee`)
- 10 · **Perbaikan** — add QueryClientProvider for React Query (monitoring dashboard) (`8863b3171`)
- 10 · **Baru** — add detail modal, main page, integration tests, and error handling (`3d9b26da2`)
- 10 · **Baru** — create crew dashboard with item list (`00327e420`)
- 10 · **Baru** — create SPV dashboard with tabs and table (`4ddc94182`)
- 10 · **Perbaikan** — address race conditions and improve error handling in monitoring hooks (`6af4120b6`)
- 10 · **Baru** — add auto-refresh hooks with error handling (`83adcbfa5`)
- 10 · **Baru** — add status badge component with styling (`2056f753a`)
- 10 · **Perbaikan** — address data correctness and RLS issues in monitoring views (`9f3db0020`)
- 10 · **Baru** — add monitoring data queries and types (`95b6494f6`)
- 09 · **Perbaikan** — handle undefined outletId in useOpnameList hook (`184db312b`)
- 09 · **Baru** — add login pages + fix dashboard (no auth required for M0 testing) (`ab4e0fc56`)
- 09 · **Baru** — add dashboard pages untuk semua 4 apps (M0 basic UI) (`901275b0c`)
- 09 · **Perbaikan** — update app imports and Tailwind CSS directives (`12f0ddc45`)
- 09 · **Perbaikan** — correct RLS policy syntax (WITH CHECK for INSERT, split FOR ALL) (`0c9f9aec0`)
- 09 · **Perbaikan** — change workspace:* to * for yarn 1.x compat, fix .yarnrc.yml YAML syntax (`8f6a57d67`)
- 09 · **Baru** — add Supabase seed data and M0 verification script (`042f9077f`)
- 09 · **Baru** — replicate app shell to stok, distribusi, owner-dashboard apps (`21c663317`)
- 09 · **Baru** — setup absensi app shell with Next.js, auth, and config (`1c30b1bf5`)
- 09 · **Baru** — create app shell layout components (offline indicator, error boundary, header, sidebar) (`f0eb5acf0`)
- 09 · **Baru** — setup Supabase client and auth context for absensi app (`daf9c603b`)
- 09 · **Baru** — create sync-outlets Edge Function for Ecosystem→Suite outlet sync (`02b5112cf`)
- 09 · **Baru** — create Supabase schema migrations (outlets, outlet_staff, RLS) (`18c0c0286`)
- 09 · **Baru** — create @suka/offline-queue package with localStorage persistence (`af21b160a`)
- 09 · **Baru** — add design-system export barrels (`39b1f8c73`)
- 09 · **Baru** — add Button, Card, Input, Badge components (`19448c8a8`)
- 09 · **Baru** — add SUKA design tokens and classname utility (`0a6e4fbfb`)
- 09 · **Baru** — setup @suka/design-system package structure (`4738d152b`)
- 09 · **Baru** — setup Yarn monorepo with TypeScript and Tailwind v4 config (`60cdca226`)
- 09 · **Perbaikan** — ganti tanda < di label Mermaid agar render aman di GitHub (`9f5b32c41`)
