import SwiftUI

/// Padanan `ui/voucher/VoucherScreen.kt` — dibuka dari Beranda ("Voucher
/// untukmu") dan Profil ("Voucher Saya"). Menampilkan SEMUA voucher publik,
/// bukan hanya yang cocok dengan keranjang (itu tugas pemilih di checkout).
///
/// Redesign v2: `PageBrandHeader`, kartu tiket putih berbayangan hangat
/// (`KartuVoucher`), dan kondisi kosong berikon lingkaran lembut.
struct VoucherView: View {
    @State var vm: VoucherViewModel
    let onKembali: () -> Void
    let onSetelahPakai: () -> Void
    let onMasuk: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            PageBrandHeader(judul: "Voucher", subjudul: "Promo yang bisa kamu pakai", onKembali: onKembali)
            isi.frame(maxHeight: .infinity)
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .task { await vm.muatUlang() }
    }

    @ViewBuilder private var isi: some View {
        if vm.memuat {
            MemuatState()
        } else if case .sesiTidakSah? = vm.galat {
            // Daftar voucher bergantung pada akun (kuota per pelanggan).
            VoucherKosong(ikon: "person.crop.circle", judul: "Masuk dulu",
                          penjelasan: "Voucher terhubung ke akunmu. Masuk untuk melihatnya.",
                          tombol: ("Masuk", onMasuk))
        } else if let g = vm.galat {
            ErrorState(galat: g) { Task { await vm.muatUlang() } }
        } else if vm.vouchers.isEmpty {
            VoucherKosong(ikon: "tag.fill", judul: "Belum ada voucher",
                          penjelasan: "Voucher baru akan muncul di sini.")
        } else {
            ScrollView {
                LazyVStack(spacing: 14) {
                    ForEach(vm.vouchers) { v in
                        KartuVoucher(voucher: v) {
                            vm.pakai(v)
                            onSetelahPakai()
                        }
                    }
                }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
            }
            .refreshable { await vm.muatUlang() }
        }
    }
}

/// Kondisi kosong: ikon di lingkaran lembut besar, judul, penjelasan, dan
/// tombol pil opsional — padanan `VoucherKosong` Android.
private struct VoucherKosong: View {
    /// Nama SF Symbol.
    let ikon: String
    let judul: String
    let penjelasan: String
    var tombol: (label: String, aksi: () -> Void)?

    var body: some View {
        VStack(spacing: 0) {
            IkonBulatLembut(ikon: ikon, ukuran: 104)
            Text(judul)
                .font(SukaFont.jakarta(20, weight: .bold, relativeTo: .title2))
                .foregroundStyle(Color.sukaInk)
                .multilineTextAlignment(.center)
                .padding(.top, 20)
                .accessibilityAddTraits(.isHeader)
            Text(penjelasan)
                .font(SukaFont.jakarta(14, weight: .medium))
                .foregroundStyle(Color.sukaMuted)
                .multilineTextAlignment(.center)
                .padding(.top, 6)
            if let tombol {
                TombolUtamaPenuh(teks: tombol.label, aksi: tombol.aksi)
                    .frame(width: 220)
                    .padding(.top, 24)
            }
        }
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .masukBertahap(0)
    }
}
