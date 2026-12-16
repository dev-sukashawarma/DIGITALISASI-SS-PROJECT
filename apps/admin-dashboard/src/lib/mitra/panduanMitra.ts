/* Satu sumber teks istilah & FAQ dashboard mitra. Dipakai tombol "?" di kartu
 * laba rugi (InfoIstilah) dan halaman /dashboard/mitra/panduan.
 *
 * JANGAN memuat catatan internal manajemen (rugi yang ditangguhkan, label
 * closing internal) atau rumus markup HPP — dijaga panduanMitra.test.ts. */

export type IdIstilah =
  | 'omzet' | 'hpp' | 'admin-fee' | 'promo-merchant' | 'diskon-kasir' | 'opex' | 'waste'
  | 'laba-kotor' | 'laba-bersih' | 'fee-manajemen' | 'bagi-hasil' | 'bep' | 'estimasi' | 'settlement'

export interface Istilah {
  id: IdIstilah
  nama: string
  /** Nama lain yang mungkin dikenal mitra (istilah laporan / bahasa Inggris). */
  namaLain?: string
  artiSingkat: string
  penjelasan: string
  contoh?: string
}

export type KelompokFaq = 'Membaca Laporan' | 'Potongan Aplikasi' | 'Bagi Hasil & BEP' | 'Waktu & Status Data'

export interface ItemFaq {
  id: string
  kelompok: KelompokFaq
  tanya: string
  jawab: string
  istilahTerkait?: IdIstilah[]
  tautan?: { href: string; label: string }
}

export const URUTAN_KELOMPOK: KelompokFaq[] = ['Membaca Laporan', 'Potongan Aplikasi', 'Bagi Hasil & BEP', 'Waktu & Status Data']

export const ISTILAH: Record<IdIstilah, Istilah> = {
  omzet: {
    id: 'omzet', nama: 'Uang Masuk (Omzet)', namaLain: 'Omzet Kotor / Gross Sales',
    artiSingkat: 'Total nilai penjualan outlet dari semua kanal sebelum dipotong apa pun.',
    penjelasan: 'Jumlah seluruh penjualan di kasir, QRIS, GoFood, GrabFood, ShopeeFood, dan TikTok GO pada periode yang dipilih. Angka ini belum dikurangi biaya bahan, potongan aplikasi, maupun biaya operasional.',
  },
  hpp: {
    id: 'hpp', nama: 'Biaya Bahan (HPP)', namaLain: 'HPP / COGS',
    artiSingkat: 'Modal bahan baku untuk semua menu yang terjual.',
    penjelasan: 'HPP (Harga Pokok Penjualan) dihitung dari jumlah setiap menu yang terjual dikali HPP menu tersebut sesuai daftar HPP kemitraan yang berlaku pada tanggal penjualan.',
    contoh: 'Terjual 100 porsi menu dengan HPP Rp 12.000 → biaya bahan Rp 1.200.000.',
  },
  'admin-fee': {
    id: 'admin-fee', nama: 'Admin Fee & Potongan', namaLain: 'Potongan Merchant',
    artiSingkat: 'Uang yang dipotong aplikasi ojek online (admin fee & promo) ditambah diskon di kasir.',
    penjelasan: 'Setiap aplikasi memotong komisi (admin fee) dari setiap pesanan, dan sebagian promo di aplikasi ditanggung outlet. Kartu ini menjumlahkan semua potongan itu ditambah diskon di kasir. Ketuk kartunya untuk melihat rincian per aplikasi.',
  },
  'promo-merchant': {
    id: 'promo-merchant', nama: 'Promo Ditanggung Outlet', namaLain: 'Promo Merchant',
    artiSingkat: 'Bagian promo di aplikasi yang dibayar outlet, bukan oleh aplikasi.',
    penjelasan: 'Saat ada promo seperti diskon atau gratis ongkir, sebagian biayanya ditanggung aplikasi dan sebagian ditanggung outlet. Yang tercatat di sini hanya bagian outlet, sesuai laporan pencairan dari aplikasi.',
  },
  'diskon-kasir': {
    id: 'diskon-kasir', nama: 'Diskon Kasir (POS)',
    artiSingkat: 'Potongan harga yang diberikan langsung di kasir outlet.',
    penjelasan: 'Diskon atau promo yang diberikan saat pembeli membayar di kasir, misalnya promo beli 1 gratis 1. Nilainya mengurangi uang yang benar-benar diterima outlet.',
  },
  opex: {
    id: 'opex', nama: 'Biaya Operasional', namaLain: 'OPEX',
    artiSingkat: 'Biaya menjalankan outlet: gaji, listrik, air, internet, kas kecil, dan lain-lain.',
    penjelasan: 'Terdiri dari kas kecil outlet (belanja harian, perlengkapan) dan biaya bulanan (gaji & bonus crew, bagian gaji manajer area, PLN, PDAM, internet, promosi). Setiap kategori bisa diketuk untuk melihat daftar notanya.',
  },
  waste: {
    id: 'waste', nama: 'Bahan Terbuang (Waste)', namaLain: 'Waste',
    artiSingkat: 'Nilai bahan baku yang rusak, kedaluwarsa, atau terbuang.',
    penjelasan: 'Bahan yang tidak bisa dijual karena rusak atau kedaluwarsa dicatat crew sebagai waste dan disetujui atasan. Nilainya dihitung dari harga bahan tersebut.',
  },
  'laba-kotor': {
    id: 'laba-kotor', nama: 'Laba Kotor', namaLain: 'Gross Profit',
    artiSingkat: 'Uang masuk dikurangi biaya bahan dan potongan.',
    penjelasan: 'Laba Kotor = Omzet − Admin Fee & Potongan − Biaya Bahan (HPP). Biaya operasional belum dikurangi di tahap ini.',
  },
  'laba-bersih': {
    id: 'laba-bersih', nama: 'Laba Bersih', namaLain: 'Net Profit',
    artiSingkat: 'Sisa uang setelah semua biaya dikurangi.',
    penjelasan: 'Laba Bersih = Laba Kotor − Biaya Operasional − Waste − Fee Manajemen (bila ada). Bagi hasil dihitung dari angka ini.',
  },
  'fee-manajemen': {
    id: 'fee-manajemen', nama: 'Fee Manajemen Pusat', namaLain: 'Management Fee',
    artiSingkat: 'Biaya pengelolaan pusat, persen dari omzet, hanya selama outlet belum balik modal.',
    penjelasan: 'Selama outlet belum mencapai BEP, pusat memotong fee sesuai tarif di kontrak kemitraan (umumnya 3% dari omzet). Bila outlet sedang rugi (atau akan jadi rugi setelah dipotong fee), fee manajemen tidak dipotong (Rp 0). Setelah BEP tercapai, fee tidak dipotong lagi.',
  },
  'bagi-hasil': {
    id: 'bagi-hasil', nama: 'Bagian Anda (Bagi Hasil)', namaLain: 'Profit Sharing',
    artiSingkat: 'Bagian laba bersih yang menjadi hak mitra.',
    penjelasan: 'Sebelum BEP, 100% laba bersih menjadi bagian mitra untuk mempercepat kembalinya modal. Setelah BEP, laba bersih dibagi 50% untuk mitra dan 50% untuk pusat. Bila laba bersih minus, tidak ada bagi hasil pada periode itu.',
  },
  bep: {
    id: 'bep', nama: 'BEP (Balik Modal)', namaLain: 'Break Even Point',
    artiSingkat: 'Titik saat total bagi hasil yang diterima sudah sama dengan modal investasi.',
    penjelasan: 'Persentase BEP menunjukkan berapa bagian modal investasi yang sudah kembali melalui bagi hasil. Saat mencapai 100%, skema bagi hasil berubah menjadi 50:50 dan fee manajemen berhenti.',
  },
  estimasi: {
    id: 'estimasi', nama: 'Estimasi Berjalan', namaLain: 'Belum Final',
    artiSingkat: 'Angka bulan berjalan yang masih bisa berubah sampai tutup buku.',
    penjelasan: 'Selama bulan belum ditutup, sebagian tagihan (listrik, internet, gaji) dan laporan pencairan aplikasi belum masuk semua. Setelah tutup buku, label berubah menjadi Laporan Final.',
  },
  settlement: {
    id: 'settlement', nama: 'Laporan Pencairan Aplikasi', namaLain: 'Settlement',
    artiSingkat: 'Laporan resmi dari aplikasi tentang uang yang dicairkan dan potongannya.',
    penjelasan: 'GoFood, GrabFood, ShopeeFood, dan TikTok GO mengirim laporan pencairan per hari. Admin fee per aplikasi diambil dari laporan ini, jadi bila laporan suatu hari belum masuk, admin fee hari itu menyusul.',
  },
}

export const FAQ: ItemFaq[] = [
  // ── Membaca Laporan
  {
    id: 'cara-membaca', kelompok: 'Membaca Laporan',
    tanya: 'Bagaimana cara membaca laporan ini dari atas ke bawah?',
    jawab: 'Ikuti nomor kartu dari kiri ke kanan: 1) uang masuk dari penjualan, 2) dikurangi biaya bahan (HPP), 3) dikurangi admin fee aplikasi & diskon, 4) dikurangi biaya operasional & bahan terbuang, 5) sisanya adalah laba bersih, dan dari situ bagian Anda dihitung. Kotak "Ringkasnya" di bawah kartu menuliskan alur yang sama dalam kalimat.',
    istilahTerkait: ['omzet', 'hpp', 'admin-fee', 'opex', 'bagi-hasil'],
  },
  {
    id: 'omzet-besar-bagian-kecil', kelompok: 'Membaca Laporan',
    tanya: 'Kenapa omzet besar tapi bagian saya kecil?',
    jawab: 'Omzet adalah uang masuk sebelum dipotong apa pun. Dari situ masih ada biaya bahan, potongan aplikasi (yang untuk penjualan online bisa cukup besar), gaji crew, listrik, dan biaya lain. Ketuk kartu Admin Fee & Potongan serta Biaya Operasional untuk melihat ke mana saja uangnya.',
    istilahTerkait: ['omzet', 'admin-fee', 'opex'],
  },
  {
    id: 'laba-kotor-vs-bersih', kelompok: 'Membaca Laporan',
    tanya: 'Apa beda laba kotor dan laba bersih?',
    jawab: 'Laba kotor adalah penjualan dikurangi biaya bahan dan potongan. Laba bersih adalah laba kotor dikurangi lagi biaya operasional, bahan terbuang, dan fee manajemen bila ada. Bagi hasil selalu dihitung dari laba bersih.',
    istilahTerkait: ['laba-kotor', 'laba-bersih'],
  },
  {
    id: 'isi-opex', kelompok: 'Membaca Laporan',
    tanya: 'Apa saja yang termasuk biaya operasional?',
    jawab: 'Kas kecil outlet (belanja harian dan perlengkapan), gaji dan bonus crew, bagian gaji manajer area, PLN, PDAM, internet, serta promosi. Di bagian "Rincian Biaya Operasional" setiap kategori bisa diketuk untuk melihat daftar notanya.',
    istilahTerkait: ['opex'],
  },
  // ── Potongan Aplikasi
  {
    id: 'apa-admin-fee', kelompok: 'Potongan Aplikasi',
    tanya: 'Apa itu admin fee aplikasi?',
    jawab: 'Admin fee adalah komisi yang dipotong GoFood, GrabFood, ShopeeFood, atau TikTok GO dari setiap pesanan online. Besarnya mengikuti laporan pencairan resmi dari masing-masing aplikasi, bukan perkiraan.',
    istilahTerkait: ['admin-fee', 'settlement'],
  },
  {
    id: 'potongan-beda', kelompok: 'Potongan Aplikasi',
    tanya: 'Kenapa potongan GoFood, Grab, dan Shopee berbeda-beda?',
    jawab: 'Setiap aplikasi punya tarif komisi dan program promo sendiri. Jumlah pesanan di tiap aplikasi juga berbeda. Karena itu potongannya dirinci per aplikasi, lengkap dengan omzet dan jumlah ordernya, supaya mudah dibandingkan.',
    istilahTerkait: ['admin-fee', 'promo-merchant'],
  },
  {
    id: 'apa-promo-merchant', kelompok: 'Potongan Aplikasi',
    tanya: 'Apa itu "promo ditanggung outlet"?',
    jawab: 'Saat aplikasi menjalankan promo, sebagian biayanya bisa ditanggung outlet. Bagian outlet itu dicatat terpisah dari admin fee agar terlihat berapa yang benar-benar untuk komisi dan berapa untuk promo.',
    istilahTerkait: ['promo-merchant'],
  },
  {
    id: 'admin-fee-menyusul', kelompok: 'Potongan Aplikasi',
    tanya: 'Kenapa ada tulisan "Admin fee menyusul"?',
    jawab: 'Artinya laporan pencairan dari aplikasi untuk sebagian hari belum masuk ke sistem. Admin fee hari itu baru tercatat setelah laporannya masuk, jadi angka potongan bisa sedikit bertambah. Setelah tutup buku bulanan, semuanya sudah lengkap.',
    istilahTerkait: ['settlement', 'estimasi'],
  },
  {
    id: 'bulan-lalu-tidak-terinci', kelompok: 'Potongan Aplikasi',
    tanya: 'Kenapa bulan yang sudah tutup buku tidak dirinci per aplikasi?',
    jawab: 'Laporan tutup buku bulanan mencatat potongan per kanal (kasir, Food Apps, TikTok GO), bukan per aplikasi. Totalnya tetap sama persis dengan laporan final; hanya rinciannya yang ditampilkan sebagai "Food Apps (gabungan)".',
    istilahTerkait: ['admin-fee'],
  },
  // ── Bagi Hasil & BEP
  {
    id: 'persen-bagian', kelompok: 'Bagi Hasil & BEP',
    tanya: 'Berapa persen bagian saya?',
    jawab: 'Sebelum outlet balik modal (BEP), 100% laba bersih menjadi bagian mitra untuk mempercepat kembalinya modal. Setelah BEP, laba bersih dibagi 50% untuk mitra dan 50% untuk pusat. Persentase yang berlaku tertulis di kartu Bagi Hasil. Skema ini berlaku sejak September 2026; periode sebelumnya mengikuti pembagian di kontrak masing-masing.',
    istilahTerkait: ['bagi-hasil', 'bep'],
  },
  {
    id: 'apa-bep', kelompok: 'Bagi Hasil & BEP',
    tanya: 'Apa itu BEP dan bagaimana menghitung persennya?',
    jawab: 'BEP (balik modal) tercapai saat total bagi hasil yang sudah Anda terima sama dengan modal investasi. Persen BEP = total bagi hasil yang sudah kembali ÷ modal investasi.',
    istilahTerkait: ['bep'],
  },
  {
    id: 'kapan-fee-manajemen', kelompok: 'Bagi Hasil & BEP',
    tanya: 'Apa itu fee manajemen dan kapan tidak dipotong?',
    jawab: 'Fee manajemen adalah biaya pengelolaan dari pusat, sebesar persen omzet sesuai kontrak (umumnya 3%), dan hanya dipotong selama outlet belum BEP. Setelah BEP tidak dipotong lagi. Manajemen juga bisa membebaskan fee pada bulan tertentu.',
    istilahTerkait: ['fee-manajemen', 'bep'],
  },
  {
    id: 'tidak-ada-bagi-hasil', kelompok: 'Bagi Hasil & BEP',
    tanya: 'Kenapa periode ini tidak ada bagi hasil?',
    jawab: 'Bagi hasil hanya ada bila laba bersih positif. Bila biaya pada periode itu lebih besar dari laba kotor, laba bersihnya minus dan belum ada yang dibagikan. Lihat kotak "Ringkasnya" untuk melihat pos biaya yang paling besar.',
    istilahTerkait: ['laba-bersih', 'bagi-hasil'],
  },
  // ── Waktu & Status Data
  {
    id: 'estimasi-vs-final', kelompok: 'Waktu & Status Data',
    tanya: 'Apa beda "Estimasi Berjalan" dan "Laporan Final"?',
    jawab: 'Estimasi Berjalan berarti bulan itu belum ditutup: tagihan bulanan dan laporan pencairan aplikasi mungkin belum lengkap, jadi angkanya masih bisa berubah. Laporan Final berarti bulan itu sudah ditutup oleh tim keuangan dan angkanya tidak berubah lagi.',
    istilahTerkait: ['estimasi', 'settlement'],
  },
  {
    id: 'kapan-final', kelompok: 'Waktu & Status Data',
    tanya: 'Kapan angka bulan ini menjadi final?',
    jawab: 'Setelah tim keuangan menutup buku bulan tersebut, biasanya pada minggu kedua bulan berikutnya. Setelah itu label di laporan berubah menjadi Laporan Final.',
    istilahTerkait: ['estimasi'],
  },
  {
    id: 'kapan-transfer', kelompok: 'Waktu & Status Data',
    tanya: 'Kapan bagi hasil ditransfer dan di mana buktinya?',
    jawab: 'Bagi hasil ditransfer setelah laporan bulan itu final. Bukti transfernya bisa dilihat di menu Transfer Bagi Hasil.',
    istilahTerkait: ['bagi-hasil'],
    tautan: { href: '/dashboard/mitra/transfer', label: 'Buka Transfer Bagi Hasil' },
  },
  {
    id: 'angka-terasa-salah', kelompok: 'Waktu & Status Data',
    tanya: 'Angka saya terasa salah, harus bagaimana?',
    jawab: 'Catat periode dan kartu yang menurut Anda keliru, lalu kirim lewat menu Saran & Kritik. Tim pusat akan mengecek dan membalas. Untuk bulan yang masih Estimasi Berjalan, tunggu juga sampai laporan final karena angkanya masih bisa bergerak.',
    tautan: { href: '/dashboard/mitra/saran', label: 'Kirim lewat Saran & Kritik' },
  },
]
