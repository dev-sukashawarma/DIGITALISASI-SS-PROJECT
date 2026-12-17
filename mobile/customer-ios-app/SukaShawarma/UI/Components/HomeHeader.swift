import SwiftUI

/// Padanan `ui/components/HomeHeader.kt`.
///
/// Redesign v2 (Des 2026): semua kepala kini terang di atas SukaCream — blok
/// cokelat melengkung lama terasa berat dan memotong konten. Identitas dibawa
/// oleh wordmark Lilita One, tombol ikon bundar putih, dan aksi utama SukaBrown.
/// Ikon bilah status ikut gelap (lihat `SukaShawarmaApp`).

/// Jarak bawah kepala SAAT ada baris tambahan (kategori/filter) di bawahnya.
private let jarakBawahKepalaDenganKonten: CGFloat = 12

/// Latar krem kepala, menerus sampai ke balik bilah status.
private struct LatarKepala: ViewModifier {
    func body(content: Content) -> some View {
        content.background(Color.sukaCream.ignoresSafeArea(edges: .top))
    }
}

/// Chip filter/kategori — dipakai bersama kategori Menu & filter status
/// Pesanan supaya keduanya terlihat sebagai satu sistem.
struct HeaderChip: View {
    let label: String
    let dipilih: Bool
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            Text(label)
                .font(SukaFont.jakarta(13, weight: dipilih ? .bold : .medium))
                .foregroundStyle(dipilih ? Color.white : Color.sukaInk)
                .lineLimit(1)
                .padding(.horizontal, 16)
                .frame(minHeight: 40)
                .background(dipilih ? Color.sukaBrown : Color.white, in: Capsule())
                .overlay(Capsule().stroke(dipilih ? Color.sukaBrown : Color.sukaBorder, lineWidth: 1))
                .bayanganHangat(dipilih ? 4 : 0)
        }
        .buttonStyle(.mentul(0.94))
        .accessibilityAddTraits(dipilih ? .isSelected : [])
    }
}

/// Logo bundar-persegi berbayangan, dipakai di kiri kepala.
private struct LogoHeader: View {
    var ukuran: CGFloat = 48

    var body: some View {
        Image("LogoSuka")
            .resizable().scaledToFit()
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .padding(4)
            .frame(width: ukuran, height: ukuran)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 16))
            .bayanganHangat(6)
            .accessibilityLabel("Logo Suka Shawarma")
    }
}

/// Baris "Ambil sendiri di <outlet> ▾" + status buka/tutup. Dipakai Beranda &
/// Menu supaya pelanggan selalu tahu outlet mana yang sedang dipesan.
struct BarisOutlet: View {
    let namaOutlet: String
    let buka: Bool
    /// Keterangan saat TIDAK bisa pesan (jam tutup, tutup sementara) —
    /// `labelStatusOutlet(outlet)`. Nil = "Tidak menerima pesanan".
    var keteranganTutup: String?
    let onGantiOutlet: () -> Void

    var body: some View {
        Button(action: onGantiOutlet) {
            HStack(spacing: 8) {
                Image(systemName: "mappin.and.ellipse")
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(Color.sukaBrown)
                    .frame(width: 32, height: 32)
                    .background(Color.sukaBrown.opacity(0.08), in: Circle())

                VStack(alignment: .leading, spacing: 0) {
                    Text(buka ? "Ambil sendiri di" : (keteranganTutup ?? "Tidak menerima pesanan"))
                        .font(SukaFont.jakarta(11, weight: .medium))
                        .foregroundStyle(buka ? Color.sukaMuted : Color.sukaBrown)
                        .lineLimit(1)
                    HStack(spacing: 2) {
                        Text(namaOutlet)
                            .font(SukaFont.jakarta(14, weight: .bold))
                            .foregroundStyle(Color.sukaInk)
                            .lineLimit(1)
                        Image(systemName: "chevron.down")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(Color.sukaInk)
                    }
                }
                .multilineTextAlignment(.leading)

                Text(buka ? "Buka" : "Tutup")
                    .font(SukaFont.jakarta(11, weight: .bold))
                    .foregroundStyle(buka ? Color.sukaGreen : Color.sukaInk)
                    .padding(.horizontal, 10).padding(.vertical, 4)
                    .background(buka ? Color.sukaGreen.opacity(0.10) : Color.sukaMuted.opacity(0.14), in: Capsule())
                    .fixedSize()
            }
            .padding(4)
            .frame(minHeight: 48)
            .contentShape(Rectangle())
        }
        .buttonStyle(.mentul(0.98))
        .accessibilityHint("Ganti outlet")
        .accessibilityIdentifier("ganti-outlet")
    }
}

/// 1. Kepala Beranda: logo, sapaan + wordmark, tombol Voucher & Notifikasi,
/// lalu baris outlet. Profil sudah ada di navigasi bawah, jadi avatar tidak diulang.
struct HomeBrandHeader: View {
    let sapaan: String
    let namaOutlet: String
    let buka: Bool
    var keteranganTutup: String?
    var unreadCount = 0
    let onGantiOutlet: () -> Void
    let onBukaNotifikasi: () -> Void
    let onBukaVoucher: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 0) {
                LogoHeader()
                VStack(alignment: .leading, spacing: 0) {
                    Text(sapaan)
                        .font(SukaFont.jakarta(13, weight: .medium))
                        .foregroundStyle(Color.sukaMuted)
                        .lineLimit(1)
                    Text("SUKA SHAWARMA")
                        .font(SukaFont.lilita(24))
                        .foregroundStyle(Color.sukaBrown)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                        .accessibilityAddTraits(.isHeader)
                    Text("Besar dan Nikmat")
                        .font(SukaFont.jakarta(12, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(1)
                }
                .padding(.leading, 12)
                .frame(maxWidth: .infinity, alignment: .leading)

                TombolIkonBundar(ikon: "tag.fill", keterangan: "Voucher", aksi: onBukaVoucher)
                    .accessibilityIdentifier("tombol-voucher")
                TombolIkonBundar(ikon: "bell.fill", keterangan: "Notifikasi", lencana: unreadCount,
                                 aksi: onBukaNotifikasi)
                    .accessibilityIdentifier("tombol-notifikasi")
            }

            BarisOutlet(namaOutlet: namaOutlet, buka: buka, keteranganTutup: keteranganTutup,
                        onGantiOutlet: onGantiOutlet)
                .padding(.trailing, 8)
        }
        .padding(.leading, 16).padding(.trailing, 8).padding(.top, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }
}

/// 2. Kepala tab Menu: judul + baris outlet, kolom cari sungguhan, lalu
/// (opsional) chip kategori.
///
/// Avatar inisial di kanan sudah dibuang (tamu melihat "?"; Profil ada di
/// navigasi bawah). `inisial` & `onBukaProfil` dipertahankan seperti Android,
/// tapi tidak dipakai.
struct MenuBrandHeader<Kategori: View>: View {
    let namaOutlet: String
    let buka: Bool
    @Binding var kueri: String
    var inisial = "?"
    let onGantiOutlet: () -> Void
    let onBukaProfil: () -> Void
    @ViewBuilder var kategori: () -> Kategori

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Menu")
                    .font(SukaFont.lilita(28))
                    .foregroundStyle(Color.sukaInk)
                    .accessibilityAddTraits(.isHeader)
                BarisOutlet(namaOutlet: namaOutlet, buka: buka, onGantiOutlet: onGantiOutlet)
            }
            .padding(.leading, 16).padding(.trailing, 8)
            .frame(maxWidth: .infinity, alignment: .leading)

            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(Color.sukaInk)
                    .accessibilityHidden(true)
                TextField("", text: $kueri, prompt: Text("Cari shawarma, kombo, minuman...").foregroundStyle(Color.sukaMuted))
                    .font(SukaFont.jakarta(14, weight: .medium))
                    .foregroundStyle(Color.sukaInk)
                    .tint(Color.sukaBrown)
                    .submitLabel(.search)
                    .autocorrectionDisabled()
                    .accessibilityLabel("Cari menu")
                if !kueri.isEmpty {
                    Button { kueri = "" } label: {
                        Image(systemName: "xmark")
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(Color.sukaMuted)
                            .frame(width: 44, height: 44)
                            .contentShape(Circle())
                    }
                    .accessibilityLabel("Hapus pencarian")
                } else {
                    Spacer().frame(width: 12)
                }
            }
            .padding(.leading, 18).padding(.trailing, 4)
            .frame(minHeight: 52)
            .background(Color.white, in: Capsule())
            .bayanganHangat(6)
            .padding(.horizontal, 16)

            kategori()
        }
        .padding(.top, 8)
        .padding(.bottom, Kategori.self != EmptyView.self ? jarakBawahKepalaDenganKonten : 8)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .modifier(LatarKepala())
    }
}

/// 3. Kepala halaman (Pesanan, Profil, Keranjang, dst.): tombol kembali bundar
/// putih ATAU logo, judul Lilita One di tengah, aksi kanan opsional.
struct PageBrandHeader<AksiKanan: View, Bawah: View>: View {
    let judul: String
    var subjudul: String?
    var onKembali: (() -> Void)?
    @ViewBuilder var aksiKanan: () -> AksiKanan
    /// Baris tambahan di bawah judul (mis. filter status Pesanan).
    @ViewBuilder var bawah: () -> Bawah

    var body: some View {
        VStack(spacing: 8) {
            barisJudul
            if Bawah.self != EmptyView.self { bawah() }
        }
        .padding(.top, 6)
        .padding(.bottom, Bawah.self != EmptyView.self ? jarakBawahKepalaDenganKonten : 6)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .modifier(LatarKepala())
    }

    private var barisJudul: some View {
        HStack(spacing: 0) {
            if let onKembali {
                TombolIkonBundar(ikon: "chevron.left", keterangan: "Kembali", aksi: onKembali)
            } else {
                LogoHeader(ukuran: 40).frame(width: 48, height: 48)
            }

            VStack(spacing: 0) {
                Text(judul)
                    .font(SukaFont.lilita(20))
                    .foregroundStyle(Color.sukaInk)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
                if let subjudul {
                    Text(subjudul)
                        .font(SukaFont.jakarta(12, weight: .medium))
                        .foregroundStyle(Color.sukaMuted)
                        .lineLimit(1)
                }
            }
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .padding(.horizontal, 8)

            aksiKanan().frame(minWidth: 48, minHeight: 48)
        }
        .padding(.horizontal, 8)
    }
}

extension PageBrandHeader where Bawah == EmptyView {
    init(judul: String, subjudul: String? = nil, onKembali: (() -> Void)? = nil,
         @ViewBuilder aksiKanan: @escaping () -> AksiKanan) {
        self.init(judul: judul, subjudul: subjudul, onKembali: onKembali, aksiKanan: aksiKanan) { EmptyView() }
    }
}

extension PageBrandHeader where AksiKanan == EmptyView, Bawah == EmptyView {
    init(judul: String, subjudul: String? = nil, onKembali: (() -> Void)? = nil) {
        self.init(judul: judul, subjudul: subjudul, onKembali: onKembali) { EmptyView() } bawah: { EmptyView() }
    }
}
