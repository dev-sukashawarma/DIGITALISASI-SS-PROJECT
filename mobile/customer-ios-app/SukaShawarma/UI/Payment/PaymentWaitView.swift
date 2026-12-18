import SwiftUI

/// Padanan `PaymentWaitScreen.kt` — menunggu pembayaran QRIS (Redesign v2
/// tahap 3, Des 2026). Satu kartu putih besar memuat total tagihan, hitung
/// mundur, dan kode QR berbingkai putih; keadaan akhir memakai kartu berikon
/// dengan aksi utama pil cokelat + aksi kedua pil garis cokelat.
struct PaymentWaitView: View {
    @State var vm: PaymentViewModel
    let onSelesai: (_ orderId: String, _ nomor: Int?) -> Void
    let onKembaliKeRingkasan: () -> Void
    let onLihatRiwayat: () -> Void

    @State private var halamanBayar: AlamatWeb?
    @State private var dibukaPada = Date()
    @State private var tampilInfoQris = false

    var body: some View {
        VStack(spacing: 0) {
            PageBrandHeader(judul: "Pembayaran QRIS", subjudul: "Order-Ahead & Ambil di Outlet",
                            onKembali: onKembaliKeRingkasan) {
                TombolIkonBundar(ikon: "info.circle", keterangan: "Bantuan") { tampilInfoQris = true }
            }
            ScrollView {
                VStack(spacing: 14) { isi }
                    .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
            }
            if tampilMenunggu {
                BilahAksiBawah {
                    TombolUtamaPenuh(teks: "Cek Status Pembayaran", ikonDepan: "arrow.clockwise") {
                        Task { await vm.cekSekarang() }
                    }
                    .accessibilityIdentifier("tombol-cek-status")
                    // Benar-benar membatalkan draft di gateway (sejak 19 Okt,
                    // sama dengan Android), lalu kembali ke ringkasan.
                    TombolPilGarisBayar(teks: "Batalkan Pembayaran") {
                        vm.batalkanPercobaan()
                        onKembaliKeRingkasan()
                    }
                    .accessibilityIdentifier("tombol-batalkan-pembayaran")
                }
            }
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .latarBilahStatus()
        .toolbar(.hidden, for: .navigationBar)
        .task { await vm.mulai() }
        .onChange(of: vm.dibayar) { _, dibayar in
            if dibayar, let id = vm.orderId { onSelesai(id, vm.nomorPesanan) }
        }
        .onChange(of: vm.paymentUrl) { _, url in
            // Halaman web HANYA dibuka otomatis bila tidak ada QR.
            if vm.qrString == nil, let url, let alamat = URL(string: url) {
                halamanBayar = AlamatWeb(url: alamat)
                vm.urlOtomatisDibuka()
            }
        }
        .sheet(item: $halamanBayar) { SafariView(url: $0.url).ignoresSafeArea() }
        .alert("Informasi Pembayaran QRIS", isPresented: $tampilInfoQris) {
            Button("Mengerti", role: .cancel) {}
        } message: {
            Text("Kode QRIS ini berlaku untuk satu transaksi pesanan Suka Shawarma dan dapat dipindai dari seluruh aplikasi mobile banking maupun e-wallet berstandar QRIS nasional.\n\nStatus pembayaran diperiksa secara otomatis setiap beberapa detik, atau tekan tombol 'Cek Status Pembayaran' setelah berhasil membayar.")
        }
    }

    /// Keadaan akhir (gagal / kedaluwarsa / waktu habis / galat) MENANG atas
    /// mode menunggu: QR yang masih tersisa tak boleh menyembunyikan kartu
    /// statusnya, dan tombol "Cek Status" tak lagi relevan di sana.
    private var keadaanAkhir: Bool { vm.gagalBayar || vm.kadaluarsa || vm.waktuHabis || vm.pesanGalat != nil }
    private var tampilMenunggu: Bool {
        (vm.memuat || vm.menungguKonfirmasi || vm.qrString != nil) && !keadaanAkhir
    }

    @ViewBuilder private var isi: some View {
        if vm.gagalBayar {
            KartuStatus(ikon: "xmark",
                        judul: "Pembayaran Tidak Berhasil",
                        keterangan: "Pembayaran ditolak atau dibatalkan. Keranjangmu masih tersimpan.",
                        labelUtama: "Coba Bayar Lagi", aksiUtama: { Task { await vm.bayar() } },
                        labelKedua: "Kembali ke Ringkasan", aksiKedua: onKembaliKeRingkasan)
        } else if vm.kadaluarsa {
            KartuStatus(ikon: "timer",
                        judul: "Batas Waktu Habis",
                        keterangan: "Batas waktu pesanan ini sudah lewat. Tekan di bawah untuk membuat pembayaran baru.",
                        labelUtama: "Buat Pembayaran Baru", aksiUtama: { Task { await vm.bayar() } },
                        labelKedua: "Kembali ke Ringkasan", aksiKedua: onKembaliKeRingkasan)
        } else if vm.waktuHabis {
            KartuStatus(ikon: "hourglass",
                        judul: "Belum Ada Kabar dari Bank",
                        keterangan: "Kalau kamu sudah membayar, pesananmu sedang diproses di kasir — cek riwayat beberapa saat lagi. Kalau belum, coba bayar lagi.",
                        labelUtama: "Cek Riwayat Pesanan", aksiUtama: onLihatRiwayat,
                        labelKedua: "Coba Bayar Lagi", aksiKedua: { Task { await vm.bayar() } })
        } else if let pesan = vm.pesanGalat {
            KartuStatus(ikon: "exclamationmark.triangle.fill",
                        judul: "Terjadi Kendala", keterangan: pesan,
                        labelUtama: "Coba Lagi", aksiUtama: { Task { await vm.bayar() } },
                        labelKedua: "Kembali ke Ringkasan", aksiKedua: onKembaliKeRingkasan)
        } else if tampilMenunggu {
            kartuMenunggu
            kartuVerifikasi
            kartuPanduan
        } else {
            TombolUtamaPenuh(teks: "Mulai Pembayaran") { Task { await vm.bayar() } }
        }
    }

    /// Batas bayar: dari `expires_at` gateway bila terbaca (dihitung ulang dari
    /// jam tiap detik, bukan dikurangi satu-satu — tetap benar setelah aplikasi
    /// ke latar), kalau tidak 15 menit sejak layar dibuka. Sama dengan Android.
    private var batasBayar: Date {
        if let e = vm.expiresAt, let ms = uraiWaktuIso(e) { return Date(timeIntervalSince1970: Double(ms) / 1000) }
        return dibukaPada.addingTimeInterval(15 * 60)
    }

    /// 1. Kartu utama: status, total, hitung mundur, QRIS.
    private var kartuMenunggu: some View {
        VStack(spacing: 0) {
            // Pil status dengan titik berdenyut
            HStack(spacing: 6) {
                Circle().fill(Color.sukaOrange).frame(width: 8, height: 8)
                    .phaseAnimator([0.4, 1.0]) { v, a in v.opacity(a) } animation: { _ in .easeInOut(duration: 1) }
                Text("Menunggu Pembayaran").font(SukaFont.jakarta(12, weight: .bold)).foregroundStyle(Color.sukaBrown)
            }
            .padding(.horizontal, 12).padding(.vertical, 6)
            .background(Color.sukaTint, in: Capsule())

            // Total bayar — nominal Lilita besar cokelat
            if vm.totalTagihan > 0 {
                Text("Total Tagihan Pembayaran").font(SukaFont.jakarta(12, weight: .semibold)).foregroundStyle(Color.sukaMuted)
                    .padding(.top, 14)
                Text(rupiah(vm.totalTagihan)).font(SukaFont.lilita(34)).foregroundStyle(Color.sukaBrown)
                    .lineLimit(1).minimumScaleFactor(0.7)
            }

            // Hitung mundur dalam pil SukaTint
            Text("Selesaikan pembayaran dalam waktu").font(SukaFont.jakarta(12, weight: .medium)).foregroundStyle(Color.sukaMuted)
                .padding(.top, 12)
            TimelineView(.periodic(from: .now, by: 1)) { konteks in
                let sisa = max(0, Int(batasBayar.timeIntervalSince(konteks.date)))
                HStack(spacing: 8) {
                    Image(systemName: "clock").font(.system(size: 16, weight: .bold))
                    Text(String(format: "%02d:%02d", sisa / 60, sisa % 60)).font(SukaFont.lilita(24)).monospacedDigit()
                }
                .foregroundStyle(Color.sukaBrown)
                .padding(.horizontal, 18).padding(.vertical, 6)
                .background(Color.sukaTint, in: Capsule())
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Sisa waktu \(sisa / 60) menit \(sisa % 60) detik")
            }
            .padding(.top, 6)

            // Label QRIS
            HStack(spacing: 12) {
                IkonBulatLembut(ikon: "qrcode", ukuran: 40)
                VStack(alignment: .leading, spacing: 0) {
                    Text("QRIS").font(SukaFont.jakarta(15, weight: .bold)).foregroundStyle(Color.sukaInk)
                    Text("STANDAR PEMBAYARAN NASIONAL").font(SukaFont.jakarta(10, weight: .bold)).tracking(0.4)
                        .foregroundStyle(Color.sukaMuted)
                }
                Spacer(minLength: 0)
            }
            .padding(.top, 20)

            // Kode QR dalam bingkai putih bersudut 20 + bayangan hangat
            Group {
                if let qr = vm.qrString {
                    KartuQris(qrString: qr)
                        .padding(8)
                        .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
                        .bayanganHangat(8)
                } else {
                    ProgressView().tint(Color.sukaBrown)
                        .frame(maxWidth: .infinity, minHeight: 220)
                        .background(Color.sukaTint, in: RoundedRectangle(cornerRadius: 20))
                }
            }
            .padding(.top, 14)

            // Merchant resmi
            VStack(spacing: 1) {
                Text("MERCHANT RESMI").font(SukaFont.jakarta(10, weight: .bold)).tracking(0.5).foregroundStyle(Color.sukaMuted)
                Text("SUKA SHAWARMA INDONESIA").font(SukaFont.jakarta(14, weight: .bold)).foregroundStyle(Color.sukaInk)
                HStack(spacing: 4) {
                    Image(systemName: "checkmark.seal.fill").font(.system(size: 11))
                    Text("Merchant QRIS Terverifikasi").font(SukaFont.jakarta(11, weight: .bold))
                }
                .foregroundStyle(Color.sukaGreen)
                .padding(.top, 2)
            }
            .padding(.top, 14)

            Text("Kode QR otomatis kedaluwarsa setelah batas waktu habis.")
                .font(SukaFont.jakarta(11)).foregroundStyle(Color.sukaMuted).multilineTextAlignment(.center)
                .padding(.top, 10)

            // Jalan lain bila QR tak ada
            if vm.qrString == nil, let url = vm.urlBayarTersimpan ?? vm.paymentUrl, let alamat = URL(string: url) {
                TombolPilGarisBayar(teks: "Buka Ulang Halaman Pembayaran") { halamanBayar = AlamatWeb(url: alamat) }
                    .padding(.top, 14)
            }
        }
        .multilineTextAlignment(.center)
        .padding(20)
        .frame(maxWidth: .infinity)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
        .bayanganHangat(6)
    }

    /// 2. Verifikasi otomatis.
    private var kartuVerifikasi: some View {
        KartuPutih(padding: 14) {
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: "checkmark.circle.fill")
                    .font(.system(size: 18))
                    .foregroundStyle(Color.sukaGreen)
                    .frame(width: 36, height: 36)
                    .background(Color.sukaGreen.opacity(0.12), in: Circle())
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Verifikasi Pembayaran Otomatis").font(SukaFont.jakarta(13, weight: .bold)).foregroundStyle(Color.sukaInk)
                    Text("Setelah membayar, status pesanan diperbarui otomatis. Kamu tidak perlu mengirim bukti transfer kasir.")
                        .font(SukaFont.jakarta(12)).foregroundStyle(Color.sukaMuted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }

    /// 3. Cara membayar: daftar bernomor + bank/e-wallet yang diterima.
    private var kartuPanduan: some View {
        KartuPutih {
            HStack(spacing: 8) {
                JudulKartu("Cara Membayar dengan QRIS")
                Spacer(minLength: 0)
                Text("4 Langkah").font(SukaFont.jakarta(11, weight: .bold)).foregroundStyle(Color.sukaBrown)
                    .padding(.horizontal, 10).padding(.vertical, 3).background(Color.sukaTint, in: Capsule())
            }
            VStack(alignment: .leading, spacing: 10) {
                ForEach(Array([
                    "Buka aplikasi mobile banking (BCA, Mandiri, BRI, Livin) atau e-Wallet (GoPay, OVO, ShopeePay, DANA).",
                    "Pilih menu \"Scan\" atau \"Bayar\" lalu arahkan kamera ke kode QR di atas.",
                    "Periksa nama merchant SUKA SHAWARMA dan pastikan nominal sesuai total pesanan.",
                    "Masukkan PIN keamanan Anda dan konfirmasi pembayaran hingga selesai.",
                ].enumerated()), id: \.offset) { i, langkah in
                    HStack(alignment: .top, spacing: 10) {
                        Text("\(i + 1)").font(SukaFont.jakarta(11, weight: .bold)).foregroundStyle(Color.sukaBrown)
                            .frame(width: 24, height: 24).background(Color.sukaTint, in: Circle())
                        Text(langkah).font(SukaFont.jakarta(12, weight: .medium)).foregroundStyle(Color.sukaBody)
                            .padding(.top, 3)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding(.top, 12)
            Text("MENERIMA SEMUA E-WALLET & MOBILE BANKING").font(SukaFont.jakarta(10, weight: .bold)).tracking(0.5)
                .foregroundStyle(Color.sukaMuted)
                .padding(.top, 16)
            ScrollView(.horizontal) {
                HStack(spacing: 6) {
                    ForEach(["BCA", "Mandiri", "GoPay", "OVO", "ShopeePay", "DANA"], id: \.self) {
                        Text($0).font(SukaFont.jakarta(11, weight: .bold)).foregroundStyle(Color.sukaInk)
                            .padding(.horizontal, 10).padding(.vertical, 5)
                            .background(Color.sukaTint, in: Capsule())
                    }
                }
            }
            .scrollIndicators(.hidden)
            .padding(.top, 8)
        }
    }
}

/// Kartu keadaan akhir (gagal / kedaluwarsa / waktu habis / galat).
private struct KartuStatus: View {
    /// Nama SF Symbol.
    let ikon: String
    let judul: String
    let keterangan: String
    let labelUtama: String
    let aksiUtama: () -> Void
    let labelKedua: String
    let aksiKedua: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            IkonBulatLembut(ikon: ikon, ukuran: 64)
            Text(judul).font(SukaFont.lilita(22)).foregroundStyle(Color.sukaInk).multilineTextAlignment(.center)
                .accessibilityAddTraits(.isHeader)
            Text(keterangan).font(SukaFont.jakarta(13, weight: .medium)).foregroundStyle(Color.sukaMuted)
                .multilineTextAlignment(.center)
            TombolUtamaPenuh(teks: labelUtama, aksi: aksiUtama)
                .padding(.top, 4)
            TombolPilGarisBayar(teks: labelKedua, aksi: aksiKedua)
        }
        .padding(24)
        .frame(maxWidth: .infinity)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
        .bayanganHangat(6)
    }
}

/// Tombol aksi kedua: pil bergaris cokelat 1,5pt, teks cokelat, tinggi 52pt.
private struct TombolPilGarisBayar: View {
    let teks: String
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            Text(teks)
                .font(SukaFont.jakarta(15, weight: .bold))
                .foregroundStyle(Color.sukaBrown)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
                .padding(.horizontal, 20)
                .frame(maxWidth: .infinity, minHeight: 52)
                .overlay(Capsule().stroke(Color.sukaBrown, lineWidth: 1.5))
                .contentShape(Capsule())
        }
        .buttonStyle(.mentul(0.97))
    }
}
