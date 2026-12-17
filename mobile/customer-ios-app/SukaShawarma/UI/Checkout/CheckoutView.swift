import SwiftUI

/// Padanan `ui/checkout/CheckoutScreen.kt` (Redesign v2, Des 2026): ringkasan
/// + validasi gateway. Tombol bayar hanya aktif bila gateway meloloskan
/// pesanan (`bolehLanjut`) dan outlet sedang menerima pesanan.
///
/// `fotoMenu` memetakan `menuItemId` ke URL foto dari katalog outlet aktif
/// (nil = ikon pengganti) — `CartLine` tidak menyimpan foto.
struct CheckoutView: View {
    @State var vm: CheckoutViewModel
    let onKembali: () -> Void
    let onBayar: () -> Void
    var namaOutlet: String? = nil
    /// Outlet tak bisa menerima pesanan sekarang. Default true = perilaku lama.
    var outletBolehPesan = true
    var labelOutletTutup: String? = nil
    var fotoMenu: (String) -> String? = { _ in nil }
    /// Dipanggil saat gateway menjawab 401 — sesi habis, pelanggan harus masuk lagi.
    let onSesiHabis: () -> Void

    @State private var tampilPemilihVoucher = false
    @Environment(\.scenePhase) private var fase

    var body: some View {
        VStack(spacing: 0) {
            PageBrandHeader(judul: "Checkout", subjudul: "Periksa sebelum membayar", onKembali: onKembali)
            isi.frame(maxHeight: .infinity)
            if !vm.keranjangKosong && !vm.memuat && vm.galat == nil {
                // Outlet tak bisa menerima pesanan sekarang -- ringkasan tetap
                // bisa dilihat, hanya "Bayar Sekarang" yang dikunci.
                let bolehBayar = vm.bolehLanjut && outletBolehPesan
                BilahAksiBawah(catatan: outletBolehPesan
                               ? nil
                               : (labelOutletTutup ?? "Outlet sedang tidak menerima pesanan.")) {
                    TombolUtamaPenuh(teks: !outletBolehPesan ? "Outlet Tutup"
                                         : vm.bolehLanjut ? "Bayar Sekarang" : "Periksa Pesanan",
                                     nilai: bolehBayar ? vm.total.map(rupiah) : nil,
                                     aktif: bolehBayar,
                                     ikonDepan: "lock.fill",
                                     aksi: onBayar)
                        .accessibilityIdentifier("tombol-bayar")
                }
            }
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .task { await vm.validasi() }
        // Pelanggan bisa pergi sebentar (cek saldo di aplikasi bank) lalu kembali
        // dengan voucher yang sudah habis kuota/kedaluwarsa di server — validasi
        // ulang supaya Bayar terkunci lagi bila memang tak berlaku.
        .onChange(of: fase) { _, baru in
            if baru == .active { Task { await vm.validasi() } }
        }
        .sheet(isPresented: $tampilPemilihVoucher) {
            PemilihVoucherSheet(muatDaftar: vm.daftarVoucher) { pilihan in
                tampilPemilihVoucher = false
                Task { await vm.pasangVoucher(pilihan) }
            }
        }
    }

    @ViewBuilder private var isi: some View {
        if vm.keranjangKosong {
            EmptyState(judul: "Keranjang masih kosong", penjelasan: "Pilih menu dari katalog untuk mulai memesan.")
        } else if vm.memuat {
            MemuatState()
        } else if case .sesiTidakSah? = vm.galat {
            EmptyState(judul: "Sesi berakhir", penjelasan: pesanGalat(.sesiTidakSah),
                       tombol: ("Masuk lagi", onSesiHabis))
        } else if let galat = vm.galat {
            ErrorState(galat: galat) { Task { await vm.validasi() } }
        } else {
            ScrollView {
                LazyVStack(spacing: 14) {
                    kartuAmbil

                    if let pesan = vm.pesanPenolakan {
                        HStack(alignment: .top, spacing: 10) {
                            Image(systemName: "exclamationmark.triangle.fill")
                                .font(.system(size: 16))
                                .foregroundStyle(Color(hex: 0xDC2626))
                                .accessibilityHidden(true)
                            Text(pesan).font(SukaFont.jakarta(13)).foregroundStyle(Color(hex: 0x991B1B))
                            Spacer(minLength: 0)
                        }
                        .padding(14)
                        .background(Color(hex: 0xFEE2E2), in: RoundedRectangle(cornerRadius: 16))
                        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: 0xFCA5A5), lineWidth: 1))
                    }

                    // Pakai index agar aman walau gateway lama mengirim duplikat menuItemId.
                    ForEach(Array(vm.masalah.enumerated()), id: \.offset) { _, m in
                        KartuMasalah(masalah: m) { Task { await vm.perbaiki(m) } }
                    }
                    if vm.masalah.count > 1 {
                        Button { Task { await vm.perbaikiSemua() } } label: {
                            Text("Perbaiki semuanya").font(SukaFont.jakarta(14, weight: .bold)).foregroundStyle(Color.sukaBrown)
                                .frame(maxWidth: .infinity, minHeight: 48)
                                .overlay(Capsule().stroke(Color.sukaBrown, lineWidth: 1.5))
                                .contentShape(Capsule())
                        }
                        .buttonStyle(.mentul(0.97))
                    }

                    kartuRincian
                    KartuPutih(padding: 14) { barisVoucher }
                    kartuMetode
                    kartuTotal
                }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
            }
        }
    }

    /// 1. Ambil di outlet + waktu pengambilan.
    private var kartuAmbil: some View {
        KartuPutih {
            JudulKartu("Ambil di Outlet")
            HStack(spacing: 12) {
                IkonBulatLembut(ikon: "storefront.fill", ukuran: 44)
                VStack(alignment: .leading, spacing: 1) {
                    // Nama outlet wajib terlihat sebelum bayar: pelanggan memilih dari
                    // puluhan outlet dan salah outlet berarti datang ke tempat yang salah.
                    Text(namaOutlet ?? "Outlet pilihanmu")
                        .font(SukaFont.jakarta(15, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                    Text("Ambil sendiri, tanpa biaya antar")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaMuted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .accessibilityElement(children: .combine)
            .padding(.top, 12)

            // Satu-satunya pilihan waktu saat ini; ditampilkan sebagai pilihan
            // terpilih supaya jelas kapan pesanan disiapkan.
            HStack(spacing: 10) {
                Image(systemName: "clock")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(Color.sukaBrown)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 1) {
                    Text("Secepatnya")
                        .font(SukaFont.jakarta(14, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                    Text("Disiapkan begitu pembayaran terkonfirmasi")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaMuted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "checkmark.circle.fill")
                    .font(.system(size: 20))
                    .foregroundStyle(Color.sukaBrown)
                    .accessibilityHidden(true)
            }
            .kotakPilihanTerpilih()
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isSelected)
            .padding(.top, 12)
        }
    }

    /// 4. Rincian pesanan (berfoto) + item gratis voucher.
    private var kartuRincian: some View {
        KartuPutih {
            JudulKartu("Rincian Pesanan")
                .padding(.bottom, 4)
            ForEach(Array(vm.baris.enumerated()), id: \.offset) { _, b in
                BarisRincian(nama: b.nama, jumlah: b.jumlah, catatan: b.catatan,
                             harga: rupiah(b.hargaSatuan * Int64(b.jumlah)),
                             fotoUrl: fotoMenu(b.menuItemId),
                             toppings: b.toppings.map { (nama: $0.nama, harga: rupiah($0.hargaSatuan * Int64(b.jumlah))) })
            }
            // Item gratis dari voucher — tanpa ubah jumlah/hapus: pelanggan
            // tidak "memesan" item ini, voucher yang memberikannya.
            ForEach(Array((vm.blokVoucher?.itemGratis ?? []).enumerated()), id: \.offset) { _, g in
                BarisRincian(nama: g.name, jumlah: g.quantity, catatan: nil, harga: nil,
                             fotoUrl: fotoMenu(g.menuItemId), toppings: [])
            }
        }
    }

    /// 6. Metode pembayaran. Hanya QRIS yang didukung gateway saat ini —
    /// ditampilkan sebagai pilihan tunggal terpilih.
    private var kartuMetode: some View {
        KartuPutih {
            JudulKartu("Metode Pembayaran")
            HStack(spacing: 12) {
                Image(systemName: "qrcode")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(.white)
                    .frame(width: 40, height: 40)
                    .background(Color.sukaBrown, in: Circle())
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 1) {
                    Text("QRIS")
                        .font(SukaFont.jakarta(14, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                    Text("Semua e-wallet & m-banking, terverifikasi otomatis")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaMuted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                TandaRadio(terpilih: true)
            }
            .kotakPilihanTerpilih()
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isSelected)
            .padding(.top, 12)
        }
    }

    /// 7. Ringkasan pembayaran.
    private var kartuTotal: some View {
        KartuPutih {
            JudulKartu("Ringkasan Pembayaran")
                .padding(.bottom, 4)
            if let s = vm.subtotal {
                BarisRingkasan(label: "Subtotal", nilai: rupiah(s)).padding(.top, 8)
            }
            if let p = vm.potongan, p > 0 {
                BarisRingkasan(label: labelPotonganVoucher(vm.blokVoucher), nilai: "- \(rupiah(p))",
                               warnaLabel: .sukaGreen, warnaNilai: .sukaGreen)
                    .padding(.top, 8)
            }
            BarisRingkasan(label: "Biaya layanan & pengambilan", nilai: "GRATIS", warnaNilai: .sukaGreen)
                .padding(.top, 8)
            if let t = vm.total {
                KotakTotal(label: "Total Bayar", nilai: rupiah(t)).padding(.top, 12)
            }
        }
    }
}

extension CheckoutView {
    /// 5. Baris "Pakai voucher": belum ada voucher (ketuk untuk memilih),
    /// voucher terpasang (nama + Lepas), atau terpasang tapi terkunci (+ alasan
    /// merah). Voucher yang terkunci TIDAK dilepas otomatis — pelanggan yang
    /// memutuskan. Alasan kunci memakai `alasanKunciVoucherTampil` (aturan M2:
    /// disembunyikan bila Bayar terkunci oleh sebab lain).
    fileprivate var barisVoucher: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 12) {
                IkonBulatLembut(ikon: "tag.fill", ukuran: 40)
                VStack(alignment: .leading, spacing: 1) {
                    // Nama dari gateway menang: kode manual disimpan mentah sampai gateway membalas nama aslinya.
                    Text(vm.blokVoucher?.nama ?? vm.voucher?.nama ?? "Pakai voucher")
                        .font(SukaFont.jakarta(14, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(1)
                    Text(vm.voucher == nil ? "Pilih voucher atau masukkan kode" : "Voucher terpasang")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(vm.voucher == nil ? Color.sukaMuted : Color.sukaGreen)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                if vm.voucher == nil {
                    Image(systemName: "chevron.right")
                        .font(.system(size: 14, weight: .bold))
                        .foregroundStyle(Color.sukaMuted)
                        .accessibilityHidden(true)
                } else {
                    Button { Task { await vm.lepasVoucher() } } label: {
                        Text("Lepas")
                            .font(SukaFont.jakarta(13, weight: .bold))
                            .foregroundStyle(Color.sukaBrown)
                            .padding(.horizontal, 12)
                            .frame(minWidth: 48, minHeight: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.mentul(0.94))
                    .accessibilityIdentifier("tombol-lepas-voucher")
                }
            }
            .frame(minHeight: 48)
            .contentShape(Rectangle())
            .onTapGesture { if vm.voucher == nil { tampilPemilihVoucher = true } }
            .accessibilityElement(children: vm.voucher == nil ? .combine : .contain)
            .accessibilityAddTraits(vm.voucher == nil ? .isButton : [])
            .accessibilityIdentifier("baris-voucher")

            if let alasan = vm.alasanKunciVoucherTampil {
                Text(alasan).font(SukaFont.jakarta(12)).foregroundStyle(Color(hex: 0xDC2626))
                    .padding(.leading, 52)
                    .accessibilityIdentifier("alasan-kunci-voucher")
            }
        }
    }
}

extension View {
    /// Kotak "pilihan terpilih" (waktu ambil, metode bayar): latar SukaTint,
    /// garis SukaBrown 1,5pt, sudut 14pt.
    fileprivate func kotakPilihanTerpilih() -> some View {
        padding(.horizontal, 14).padding(.vertical, 12)
            .frame(maxWidth: .infinity)
            .background(Color.sukaTint, in: RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color.sukaBrown, lineWidth: 1.5))
    }
}

/// Satu baris di kartu Rincian Pesanan. `harga` nil = item gratis voucher.
private struct BarisRincian: View {
    let nama: String
    let jumlah: Int
    let catatan: String?
    let harga: String?
    let fotoUrl: String?
    let toppings: [(nama: String, harga: String)]

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            GambarJarak(url: fotoUrl, ikonCadangan: "fork.knife", ukuranIkon: 22)
                .frame(width: 52, height: 52)
                .clipShape(RoundedRectangle(cornerRadius: 14))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                HStack(alignment: .top, spacing: 8) {
                    Text("\(jumlah)× \(nama)")
                        .font(SukaFont.jakarta(14, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    if let harga {
                        Text(harga)
                            .font(SukaFont.jakarta(14, weight: .bold))
                            .foregroundStyle(Color.sukaInk)
                    } else {
                        Text("Gratis")
                            .font(SukaFont.jakarta(11, weight: .bold))
                            .foregroundStyle(Color.sukaGreen)
                            .padding(.horizontal, 10).padding(.vertical, 3)
                            .background(Color.sukaGreen.opacity(0.12), in: Capsule())
                    }
                }
                if let catatan, !catatan.trimmingCharacters(in: .whitespaces).isEmpty {
                    Text("\"\(catatan)\"")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaMuted)
                }
                ForEach(Array(toppings.enumerated()), id: \.offset) { _, t in
                    HStack(spacing: 8) {
                        Text("+ \(t.nama)")
                            .frame(maxWidth: .infinity, alignment: .leading)
                        Text(t.harga)
                    }
                    .font(SukaFont.jakarta(12))
                    .foregroundStyle(Color.sukaMuted)
                    .padding(.top, 2)
                }
            }
        }
        .padding(.top, 12)
        .accessibilityElement(children: .combine)
    }
}

/// Lingkaran radio: cincin cokelat 2pt dengan titik 11pt di tengah saat terpilih.
private struct TandaRadio: View {
    let terpilih: Bool

    var body: some View {
        ZStack {
            Circle().stroke(terpilih ? Color.sukaBrown : Color.sukaBorder, lineWidth: 2)
            if terpilih {
                Circle().fill(Color.sukaBrown).frame(width: 11, height: 11)
            }
        }
        .frame(width: 22, height: 22)
        .accessibilityHidden(true)
    }
}

private struct KartuMasalah: View {
    let masalah: CartProblemDto
    let onPerbaiki: () -> Void

    var body: some View {
        HStack(spacing: 10) {
            Text(pesanUntukMasalah(masalah)).font(SukaFont.jakarta(13)).foregroundStyle(Color(hex: 0x92400E))
                .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: onPerbaiki) {
                Text(labelTindakan(masalah)).font(SukaFont.jakarta(12, weight: .bold)).foregroundStyle(Color.sukaBrown)
                    .padding(.horizontal, 14)
                    .frame(minHeight: 40)
                    .overlay(Capsule().stroke(Color.sukaBrown, lineWidth: 1.5))
                    .contentShape(Capsule())
            }
            .buttonStyle(.mentul())
        }
        .padding(.leading, 14).padding(.trailing, 8).padding(.vertical, 10)
        .background(Color(hex: 0xFEF3C7), in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color(hex: 0xFCD34D), lineWidth: 1))
    }
}
