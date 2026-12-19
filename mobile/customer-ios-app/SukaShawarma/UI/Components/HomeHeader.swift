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
        // LogoSuka menyisakan margin ~20% tiap sisi; diperbesar supaya logo
        // mengisi kotak (lihat juga KategoriBulat).
        Image("LogoSuka")
            .resizable().scaledToFit()
            .scaleEffect(1.45)
            .frame(width: ukuran, height: ukuran)
            .clipShape(RoundedRectangle(cornerRadius: 15))
            .permukaanPutih(RoundedRectangle(cornerRadius: 16), elevasi: 3)
            .accessibilityLabel("Logo Suka Shawarma")
    }
}

/// Baris "Ambil sendiri di <outlet> ▾" + status buka/tutup di kepala tab Menu,
/// supaya pelanggan selalu tahu outlet mana yang sedang dipesan. Beranda memakai
/// blok outlet sendiri di dalam `HomeBrandHeader`.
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

/// 1. Kepala Beranda (18 Des 2026, mengikuti acuan desain owner): logo, lalu
/// tiga baris — sapaan, nama outlet (besar, sukaBrown; ketuk = ganti outlet) dan
/// status "Buka · Ambil sendiri" — serta tombol Voucher & Notifikasi. Outlet jadi
/// isi utama (bukan wordmark) karena pelanggan wajib tahu ambil di mana.
struct HomeBrandHeader: View {
    var sapaan = sapaanTamu
    let namaOutlet: String
    let buka: Bool
    var keteranganTutup: String?
    var unreadCount = 0
    let onGantiOutlet: () -> Void
    let onBukaNotifikasi: () -> Void
    let onBukaVoucher: () -> Void

    var body: some View {
        HStack(spacing: 0) {
            LogoHeader(ukuran: 48)

            Button(action: onGantiOutlet) {
                VStack(alignment: .leading, spacing: 1) {
                    Text("\(sapaan) 🌯")
                        .font(SukaFont.jakarta(13, weight: .medium))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(1)
                    HStack(spacing: 2) {
                        // Dua baris: nama terpanjang (SUKA SHAWARMA JATIWARINGIN)
                        // tidak boleh terpotong di bagian yang membedakan outlet.
                        Text(namaOutlet)
                            .font(SukaFont.jakarta(17, weight: .heavy))
                            .foregroundStyle(Color.sukaBrown)
                            .lineLimit(2)
                            .accessibilityAddTraits(.isHeader)
                        Image(systemName: "chevron.down")
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(Color.sukaBrown)
                    }
                    HStack(spacing: 5) {
                        Circle()
                            .fill(buka ? Color.sukaGreen : Color.sukaMuted)
                            .frame(width: 7, height: 7)
                        Text(buka ? "Buka · Ambil sendiri di outlet" : (keteranganTutup ?? "Tidak menerima pesanan"))
                            .font(SukaFont.jakarta(11, weight: .bold))
                            .foregroundStyle(buka ? Color.sukaGreen : Color.sukaBrown)
                            .lineLimit(1)
                    }
                }
                .multilineTextAlignment(.leading)
                .padding(.horizontal, 6).padding(.vertical, 2)
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.mentul(0.98))
            .padding(.leading, 8).padding(.trailing, 4)
            .accessibilityHint("Ganti outlet")
            .accessibilityIdentifier("ganti-outlet")

            TombolIkonBundar(ikon: "tag.fill", keterangan: "Voucher", aksi: onBukaVoucher)
                .accessibilityIdentifier("tombol-voucher")
            TombolIkonBundar(ikon: "bell.fill", keterangan: "Notifikasi", lencana: unreadCount,
                             aksi: onBukaNotifikasi)
                .accessibilityIdentifier("tombol-notifikasi")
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
            .permukaanPutih(Capsule(), elevasi: 3)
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
