import SwiftUI

/// Tinggi foto pahlawan (termasuk area status bar yang ditembusnya).
private let tinggiFotoPahlawan: CGFloat = 320
/// Seberapa jauh lembar konten menumpuk di atas foto.
private let tumpukanLembar: CGFloat = 28

/// Padanan `ItemDetailScreen.kt` (Redesign v2 tahap 3, Des 2026): foto pahlawan
/// selebar layar menembus status bar dengan tombol Kembali & Bagikan
/// mengambang, lalu lembar putih bersudut atas 28pt yang menumpuk di atas foto
/// dan ikut tergulir -- nama, harga + stepper, topping, catatan. Aksi utama di
/// `BilahAksiBawah`.
/// Tombol "Bagikan" membagikan teks menu lewat lembar bagikan sistem
/// (padanan `Intent.ACTION_SEND` Android sejak 15 Okt).
struct ItemDetailView: View {
    let item: MenuItemDto
    let toppingTersedia: [MenuItemDto]
    let cart: CartStore
    /// Outlet tak bisa menerima pesanan (jam tutup / tutup sementara): menu
    /// tetap bisa dilihat, hanya tombol tambah yang dikunci. Default true = perilaku lama.
    var outletBolehPesan = true
    var labelOutletTutup: String? = nil
    /// Lencana "Terlaris" hanya untuk menu yang memang tampil di Menu Terlaris
    /// Beranda (lihat `termasukMenuTerlaris`), bukan untuk semua menu.
    var adalahTerlaris = false
    let onLihatKeranjang: () -> Void
    let onKembali: () -> Void

    @State private var vm = ItemDetailViewModel()
    /// Pengaman klik ganda (padanan `sudahDitambah` Android): sekali ditambah,
    /// tombol terkunci sampai layar ditutup.
    @State private var sudahDitambah = false

    private var toppingDipilih: [MenuItemDto] { toppingTersedia.filter { vm.toppingTerpilih.contains($0.id) } }
    private var totalItem: Int64 {
        bulatkanRupiah((item.price + toppingDipilih.reduce(0) { $0 + $1.price }) * Double(vm.jumlah))
    }

    var body: some View {
        VStack(spacing: 0) {
            ZStack(alignment: .top) {
                ScrollView {
                    VStack(spacing: 0) {
                        fotoPahlawan
                        lembarKonten
                            // Menumpuk di atas foto; padding negatif (bukan offset)
                            // supaya tak menyisakan celah di ujung gulir.
                            .padding(.top, -tumpukanLembar)
                    }
                }
                .scrollDismissesKeyboard(.interactively)
                // Foto menembus status bar.
                .ignoresSafeArea(.container, edges: .top)

                // Tombol mengambang, bertaut ke status bar (tidak ikut tergulir).
                tombolMengambang
            }
            bilahBawah
        }
        // Lembar konten putih dan ikut tergulir: latar putih supaya tak ada
        // tepi krem di bawah lembar saat isinya pendek.
        .background(Color.white.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
    }

    // MARK: - Foto & tombol mengambang

    private var fotoPahlawan: some View {
        // Wadah bertinggi tetap; foto di overlay supaya gambar `scaledToFill`
        // tidak ikut melebarkan tata letak.
        Color.sukaTint
            .frame(maxWidth: .infinity)
            .frame(height: tinggiFotoPahlawan)
            .overlay {
                GambarJarak(url: item.imageUrl, ikonCadangan: "fork.knife", ukuranIkon: 56)
            }
            .overlay(alignment: .top) {
                // Selubung terang tipis di tepi atas: ikon status bar (gelap)
                // tetap terbaca di atas foto yang gelap.
                LinearGradient(colors: [Color.white.opacity(0.45), Color.white.opacity(0)],
                               startPoint: .top, endPoint: .bottom)
                    .frame(height: 110)
                    .allowsHitTesting(false)
            }
            .clipped()
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(item.name)
            .accessibilityAddTraits(.isImage)
    }

    private var tombolMengambang: some View {
        HStack(spacing: 0) {
            TombolIkonBundar(ikon: "chevron.left", keterangan: "Kembali", aksi: onKembali)
            Spacer(minLength: 0)
            // Padanan `TombolIkonBundar` Android; ShareLink sendiri yang
            // jadi tombolnya, jadi dipakai tampilan `IkonBundar`.
            ShareLink(item: teksBagikanMenu(item), subject: Text(item.name)) {
                IkonBundar(ikon: "square.and.arrow.up")
            }
            .buttonStyle(.mentul(0.92))
            .accessibilityLabel("Bagikan menu")
        }
        .padding(.horizontal, 8)
        .padding(.top, 4)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    // MARK: - Lembar konten

    private var lembarKonten: some View {
        VStack(alignment: .leading, spacing: 24) {
            seksiInfo
            if !toppingTersedia.isEmpty { seksiTopping }
            seksiCatatan
        }
        .padding(.horizontal, 20).padding(.top, 24).padding(.bottom, 28)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white, in: UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28))
    }

    private var seksiInfo: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(item.name)
                .font(SukaFont.lilita(26))
                .foregroundStyle(Color.sukaInk)
                .accessibilityAddTraits(.isHeader)
            if adalahTerlaris {
                HStack(spacing: 4) {
                    Image(systemName: "flame.fill").font(.system(size: 11, weight: .bold))
                    Text("Terlaris").font(SukaFont.jakarta(12, weight: .bold))
                }
                .foregroundStyle(Color.sukaInk)
                .padding(.horizontal, 12).padding(.vertical, 5)
                .background(Color.sukaOrange, in: Capsule())
                .accessibilityElement(children: .combine)
            }
            if let d = item.description, !d.trimmingCharacters(in: .whitespaces).isEmpty {
                Text(d)
                    .font(SukaFont.jakarta(14, weight: .medium))
                    .foregroundStyle(Color.sukaBody)
                    .lineSpacing(3)
                    .fixedSize(horizontal: false, vertical: true)
            }
            HStack(spacing: 8) {
                Text(rupiah(item.price))
                    .font(SukaFont.lilita(24))
                    .foregroundStyle(Color.sukaBrown)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                Spacer(minLength: 0)
                stepper
            }
            .padding(.top, 4)
        }
    }

    /// Stepper "− 1 +": minus lingkaran SukaTint berikon cokelat, plus lingkaran
    /// SukaBrown berikon putih. Lingkaran 36pt, area sentuh 48pt.
    private var stepper: some View {
        HStack(spacing: 0) {
            Button { vm.ubahJumlah(-1) } label: {
                Image(systemName: "minus")
                    .font(.system(size: 14, weight: .bold))
                    .foregroundStyle(Color.sukaBrown.opacity(vm.jumlah > 1 ? 1 : 0.35))
                    .frame(width: 36, height: 36)
                    .background(Color.sukaTint, in: Circle())
                    .frame(width: 48, height: 48)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.mentul(0.88))
            .disabled(vm.jumlah <= 1)
            .accessibilityLabel("Kurangi")

            Text("\(vm.jumlah)")
                .font(SukaFont.jakarta(17, weight: .bold))
                .foregroundStyle(Color.sukaInk)
                .frame(minWidth: 28)
                .multilineTextAlignment(.center)
                .contentTransition(.numericText())

            Button { vm.ubahJumlah(1) } label: {
                Image(systemName: "plus")
                    .font(.system(size: 14, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: 36, height: 36)
                    .background(Color.sukaBrown, in: Circle())
                    .bayanganHangat(3)
                    .opacity(vm.jumlah < jumlahMaksPerItem ? 1 : 0.45)
                    .frame(width: 48, height: 48)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.mentul(0.88))
            .disabled(vm.jumlah >= jumlahMaksPerItem)
            .accessibilityLabel("Tambah")
        }
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Jumlah \(vm.jumlah)")
    }

    private var seksiTopping: some View {
        VStack(alignment: .leading, spacing: 6) {
            JudulSeksiDetail(judul: "Tambahan Topping",
                             subjudul: "Pilih topping ekstra favoritmu",
                             labelKanan: "Opsional")
                .padding(.bottom, 4)
            ForEach(toppingTersedia) { t in
                barisTopping(t)
            }
        }
    }

    private func barisTopping(_ t: MenuItemDto) -> some View {
        let dipilih = vm.toppingTerpilih.contains(t.id)
        return Button { vm.toggleTopping(t.id) } label: {
            HStack(spacing: 12) {
                TandaCentangBundar(terpilih: dipilih)
                VStack(alignment: .leading, spacing: 1) {
                    Text(t.name)
                        .font(SukaFont.jakarta(14, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                    if let d = t.description, !d.trimmingCharacters(in: .whitespaces).isEmpty {
                        Text(d)
                            .font(SukaFont.jakarta(12))
                            .foregroundStyle(Color.sukaMuted)
                            .lineLimit(2)
                    }
                }
                Spacer(minLength: 8)
                Text("+\(rupiah(t.price))")
                    .font(SukaFont.jakarta(13, weight: .bold))
                    .foregroundStyle(Color.sukaBrown)
            }
            .multilineTextAlignment(.leading)
            .padding(.horizontal, 12).padding(.vertical, 10)
            .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
            .background(dipilih ? Color.sukaTint : Color.clear, in: RoundedRectangle(cornerRadius: 16))
            .contentShape(RoundedRectangle(cornerRadius: 16))
        }
        .buttonStyle(.mentul(0.98))
        .accessibilityAddTraits(dipilih ? .isSelected : [])
    }

    private var seksiCatatan: some View {
        VStack(alignment: .leading, spacing: 10) {
            JudulSeksiDetail(judul: "Catatan Tambahan")
            TextField("", text: $vm.catatan,
                      prompt: Text("Contoh: Jangan terlalu pedas, saus garlic dipisah...").foregroundStyle(Color.sukaMuted),
                      axis: .vertical)
                .lineLimit(1...3)
                .font(SukaFont.jakarta(14)).foregroundStyle(Color.sukaInk)
                .tint(Color.sukaBrown)
                .padding(.horizontal, 16).padding(.vertical, 14)
                .background(Color.sukaTint, in: RoundedRectangle(cornerRadius: 18))
            Text("\(vm.catatan.count)/\(panjangMaksCatatan) karakter")
                .font(SukaFont.jakarta(11))
                .foregroundStyle(Color.sukaMuted)
                .padding(.leading, 16)
        }
    }

    // MARK: - Bilah bawah

    private var bilahBawah: some View {
        let porsiKeranjang = cart.jumlahPorsi()
        let subtotalKeranjang = cart.subtotal()
        // Outlet tak bisa menerima pesanan sekarang -- menu tetap bisa dilihat,
        // hanya tombol tambah yang dikunci, dengan alasannya di atas tombol.
        return BilahAksiBawah(catatan: outletBolehPesan
                              ? nil
                              : (labelOutletTutup ?? "Outlet sedang tidak menerima pesanan.")) {
            if porsiKeranjang > 0 {
                BarisIsiKeranjang(porsi: porsiKeranjang,
                                  subtotal: subtotalKeranjang,
                                  totalDenganItemIni: subtotalKeranjang + totalItem,
                                  aksi: onLihatKeranjang)
            }
            TombolUtamaPenuh(teks: labelTombol,
                             nilai: bolehTambah ? rupiah(totalItem) : nil,
                             aktif: bolehTambah && !sudahDitambah,
                             aksi: tambah)
                .accessibilityIdentifier("tombol-tambah-keranjang")
        }
    }

    private var labelTombol: String {
        if !item.isAvailable { return "Habis" }
        if !outletBolehPesan { return "Outlet Tutup" }
        return "Tambah ke Keranjang"
    }

    private var bolehTambah: Bool { item.isAvailable && outletBolehPesan }

    private func tambah() {
        guard bolehTambah, !sudahDitambah else { return }
        sudahDitambah = true
        let catatan = vm.catatan.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : vm.catatan
        cart.tambah(
            menuItemId: item.id,
            nama: item.name,
            // Rupiah tak punya pecahan; dibulatkan SEKALI di sini (kesamaan persis di gateway).
            hargaSatuan: bulatkanRupiah(item.price),
            jumlah: vm.jumlah,
            catatan: catatan,
            toppings: toppingDipilih.map {
                CartTopping(menuItemId: $0.id, nama: $0.name, hargaSatuan: bulatkanRupiah($0.price))
            })
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        onKembali()
    }
}

// MARK: - Komponen privat Detail Menu

/// Judul seksi di lembar Detail Menu, dengan subjudul dan pil label kanan opsional.
private struct JudulSeksiDetail: View {
    let judul: String
    var subjudul: String?
    var labelKanan: String?

    var body: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 1) {
                Text(judul)
                    .font(SukaFont.jakarta(16, weight: .bold, relativeTo: .headline))
                    .foregroundStyle(Color.sukaInk)
                    .accessibilityAddTraits(.isHeader)
                if let subjudul {
                    Text(subjudul)
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaMuted)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if let labelKanan {
                Text(labelKanan)
                    .font(SukaFont.jakarta(11, weight: .bold))
                    .foregroundStyle(Color.sukaBrown)
                    .padding(.horizontal, 10).padding(.vertical, 4)
                    .background(Color.sukaTint, in: Capsule())
            }
        }
    }
}

/// Terpilih: lingkaran SukaBrown dengan centang putih; belum: cincin tipis.
private struct TandaCentangBundar: View {
    let terpilih: Bool

    var body: some View {
        ZStack {
            if terpilih {
                Circle().fill(Color.sukaBrown)
                Image(systemName: "checkmark")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(.white)
            } else {
                Circle().stroke(Color.sukaMuted.opacity(0.45), lineWidth: 1.5)
            }
        }
        .frame(width: 24, height: 24)
        .accessibilityHidden(true)
    }
}

/// Baris tipis isi keranjang di atas tombol: "N item di keranjang • Rp X" dan
/// total bila item ini ikut ditambahkan. Seluruh baris bisa diketuk -> Keranjang.
private struct BarisIsiKeranjang: View {
    let porsi: Int
    let subtotal: Int64
    let totalDenganItemIni: Int64
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            HStack(spacing: 10) {
                Image(systemName: "bag.fill")
                    .font(.system(size: 15))
                    .foregroundStyle(Color.sukaBrown)
                VStack(alignment: .leading, spacing: 1) {
                    Text("\(porsi) item di keranjang • \(rupiah(subtotal))")
                        .font(SukaFont.jakarta(12, weight: .bold))
                        .foregroundStyle(Color.sukaBrown)
                        .lineLimit(1)
                    Text("Total dengan item ini: \(rupiah(totalDenganItemIni))")
                        .font(SukaFont.jakarta(11, weight: .medium))
                        .foregroundStyle(Color.sukaMuted)
                        .lineLimit(1)
                        .contentTransition(.numericText())
                }
                Spacer(minLength: 0)
                HStack(spacing: 2) {
                    Text("Lihat").font(SukaFont.jakarta(12, weight: .bold))
                    Image(systemName: "arrow.right").font(.system(size: 11, weight: .bold))
                }
                .foregroundStyle(Color.sukaBrown)
            }
            .multilineTextAlignment(.leading)
            .padding(.horizontal, 16).padding(.vertical, 6)
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(Color.sukaTint, in: Capsule())
            .contentShape(Capsule())
        }
        .buttonStyle(.mentul(0.98))
        .accessibilityLabel("Lihat Keranjang, \(porsi) item, \(rupiah(subtotal))")
    }
}

/// Teks yang dibagikan dari detail menu — sama persis dengan Android.
func teksBagikanMenu(_ item: MenuItemDto) -> String {
    var teks = "Cobain \(item.name) (\(rupiah(item.price))) di Suka Shawarma!"
    if let d = item.description, !d.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
        teks += "\n\(d)"
    }
    return teks
}
