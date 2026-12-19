import SwiftUI

/// Jumlah rel kategori di bawah Menu Terlaris; sisanya ada di tab Menu.
private let jumlahRelKategori = 3

/// Batas kartu per rel kategori, supaya Beranda tetap ringan digulir.
private let kartuPerRel = 8

/// Jarak TAMBAHAN di atas judul seksi (di luar jarak 16 antar-blok), supaya
/// judul menempel ke kartunya sendiri, bukan melayang di antara dua seksi.
private let jarakAtasSeksi: CGFloat = 12

/// Sapaan untuk pelanggan yang belum masuk.
let sapaanTamu = "Hai, Pencinta Shawarma!"

/// "Hai, Rizky!" dari nama sesi (kata pertama, huruf depan kapital);
/// tamu/nama kosong memakai `sapaanTamu`. Padanan `sapaanPelanggan` (HomeScreen.kt).
func sapaanPelanggan(_ nama: String?) -> String {
    guard let depan = nama?.split(whereSeparator: \.isWhitespace).first, !depan.isEmpty else {
        return sapaanTamu
    }
    let kecil = depan.lowercased()
    return "Hai, \(kecil.prefix(1).uppercased())\(kecil.dropFirst())!"
}

private let awalanKategoriPanjang = "original shawarma "

/// Label singkat untuk lingkaran kategori Beranda: awalan "Original Shawarma"
/// dibuang ("Original Shawarma Sapi" -> "Sapi"). Lingkarannya sempit, jadi nama
/// utuh selalu terpotong, padahal konteksnya sudah jelas. Nama tanpa awalan itu,
/// atau yang sisanya kosong, dipakai utuh. Padanan `labelKategoriSingkat`
/// (LabelKategori.kt).
func labelKategoriSingkat(_ nama: String) -> String {
    let rapi = nama.trimmingCharacters(in: .whitespacesAndNewlines)
    guard rapi.lowercased().hasPrefix(awalanKategoriPanjang) else { return rapi }
    let sisa = rapi.dropFirst(awalanKategoriPanjang.count).trimmingCharacters(in: .whitespacesAndNewlines)
    guard let pertama = sisa.first else { return rapi }
    return pertama.uppercased() + sisa.dropFirst()
}

/// Padanan `ui/home/HomeScreen.kt` — tab Beranda (Redesign v2, Des 2026).
///
/// Urutan: kepala → spanduk info → kolom cari → hero (banner admin, atau
/// kartu merek) → kategori bulat → Menu Terlaris → kartu Voucher → rel per
/// kategori. Kategori dihitung dari `semuaItem`, BUKAN `vm.kategori` (yang
/// ikut tersaring kata kunci pencarian di tab Menu).
struct HomeView: View {
    let vm: CatalogViewModel
    var unreadCount = 0
    var sapaan = sapaanTamu
    let onGantiOutlet: () -> Void
    let onBukaMenu: () -> Void
    /// Ketukan lingkaran kategori / "Lihat Semua" rel: tab Menu digulir ke
    /// kategori itu (`KategoriMenu.kunci`).
    let onBukaKategori: (String) -> Void
    let onPilihItem: (MenuItemDto) -> Void
    /// Tombol "+" kartu: tambah cepat 1 porsi. nil = sama dengan `onPilihItem`.
    var onTambahItem: ((MenuItemDto) -> Void)? = nil
    let onBukaNotifikasi: () -> Void
    var onBukaVoucher: () -> Void = {}
    /// Ketukan banner carousel. Popup promo ditangani shell (`AppShell`) agar
    /// latar gelapnya menutupi SELURUH layar termasuk bilah bawah, seperti
    /// `Dialog` di Android.
    let onKetukBanner: (TujuanBanner) -> Void

    @Environment(\.configApp) private var config

    var body: some View {
        ZStack {
            Color.sukaCream.ignoresSafeArea()
            isi
        }
        // Kepala ikut tergulir: pita krem menjaga jam & baterai tetap terbaca.
        .latarBilahStatus()
    }

    @ViewBuilder private var isi: some View {
        if vm.memuat {
            ScrollView { RangkaBeranda() }.scrollDisabled(true)
        } else if vm.tidakAdaOutlet {
            EmptyState(judul: "Belum ada outlet",
                       penjelasan: "Pemesanan lewat aplikasi belum dibuka di outlet mana pun. Coba lagi nanti.")
        } else if let galat = vm.galat {
            ErrorState(galat: galat) { Task { await vm.muat() } }
        } else if vm.perluPilihOutlet {
            // Tidak ada padanannya di Android (lihat RANCANGAN.md §8, Fase 2).
            EmptyState(judul: "Pilih outlet dulu",
                       penjelasan: "Pilih outlet tempat kamu akan mengambil pesanan untuk melihat menunya.",
                       tombol: ("Pilih Outlet", onGantiOutlet))
        } else if let outlet = vm.outlet, !outlet.isActive {
            OutletClosedView(namaOutlet: outlet.name, pesanStatus: outlet.pesanStatus, onGantiOutlet: onGantiOutlet)
        } else {
            daftar
        }
    }

    private var daftar: some View {
        let terlaris = pilihMenuTerlaris(vm.semuaItem, kurasiIds: config.menuTerlarisIds)
        let kategori = kelompokkanPerKategori(vm.semuaItem)
        return ScrollView {
            LazyVStack(spacing: 16) {
                if let outlet = vm.outlet {
                    HomeBrandHeader(sapaan: sapaan, namaOutlet: outlet.name, buka: outlet.bolehPesan,
                                    keteranganTutup: labelOutletTutup(outlet),
                                    unreadCount: unreadCount,
                                    onGantiOutlet: onGantiOutlet,
                                    onBukaNotifikasi: onBukaNotifikasi,
                                    onBukaVoucher: onBukaVoucher)

                    // Pengingat ringan bila outlet dipilih otomatis (onboarding tanpa cegat).
                    if vm.outletOtomatis {
                        SpandukInfo(teks: "Menampilkan menu \(outlet.name). Pilih outlet terdekatmu.",
                                    teksAksi: "Ganti", labelAksi: "Ganti outlet", onAksi: onGantiOutlet)
                    }
                }

                if vm.keranjangDikosongkan {
                    SpandukInfo(teks: "Keranjang dikosongkan karena kamu berpindah outlet.",
                                teksAksi: "Tutup", labelAksi: "Tutup pemberitahuan",
                                onAksi: { vm.akuiKeranjangDikosongkan() })
                }

                KolomCariBeranda(onKetuk: onBukaMenu)

                // Hero: banner dari admin bila ada; tanpa banner aktif, kartu
                // merek supaya puncak Beranda tidak langsung jatuh ke daftar menu.
                if !vm.bannerCarousel.isEmpty {
                    BannerCarousel(slides: vm.bannerCarousel) { b in
                        onKetukBanner(tujuanBanner(aksi: b.aksi, targetMenuItemId: b.targetMenuItemId))
                    }
                } else {
                    HeroMerek(fotoUrl: terlaris.first(where: { !($0.imageUrl ?? "").trimmingCharacters(in: .whitespaces).isEmpty })?.imageUrl,
                              onPesan: onBukaMenu)
                        .masukBertahap(0)
                }

                if kategori.count > 1 {
                    BarisKategoriBulat(kategori: kategori, onSemua: onBukaMenu, onPilih: onBukaKategori)
                }

                if !terlaris.isEmpty {
                    VStack(spacing: 0) {
                        JudulSeksi(judul: "Menu Terlaris", onAksi: onBukaMenu)
                        HStack(alignment: .top, spacing: 12) {
                            ForEach(Array(terlaris.enumerated()), id: \.element.id) { i, item in
                                KartuMenuTegak(item: item, lencana: "TERLARIS", onKlik: onPilihItem, onTambah: onTambahItem)
                                    .frame(maxWidth: .infinity)
                                    .masukBertahap(i + 1)
                            }
                            if terlaris.count == 1 { Color.clear.frame(maxWidth: .infinity) }
                        }
                        .padding(.horizontal, 16).padding(.top, 2)
                    }
                    // Tanpa jarakAtasSeksi: tepat di bawah lingkaran kategori.
                }

                KartuPromoVoucher(onBukaVoucher: onBukaVoucher)

                // Rel per kategori: isi nyata dari katalog outlet ini, bukan
                // ajakan kosong ke tab Menu.
                ForEach(kategori.prefix(jumlahRelKategori), id: \.kunci) { kat in
                    RelKategori(kategori: kat, onLihatSemua: { onBukaKategori(kat.kunci) }, onPilih: onPilihItem, onTambah: onTambahItem)
                }
            }
            .padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .refreshable { await vm.muat() }
    }
}

/// Spanduk informasi ringan (outlet otomatis, keranjang dikosongkan).
private struct SpandukInfo: View {
    let teks: String
    let teksAksi: String
    /// Label VoiceOver tombol aksi ("Ganti" saja kurang jelas tanpa konteks).
    let labelAksi: String
    let onAksi: () -> Void

    var body: some View {
        HStack(spacing: 0) {
            Text(teks)
                .font(SukaFont.jakarta(12, weight: .medium))
                .foregroundStyle(Color.sukaInk)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: onAksi) {
                Text(teksAksi)
                    .font(SukaFont.jakarta(13, weight: .bold))
                    .foregroundStyle(Color.sukaBrown)
                    .padding(.horizontal, 12)
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.mentul(0.95))
            .accessibilityLabel(labelAksi)
        }
        .padding(.leading, 14).padding(.trailing, 4)
        .background(Color.white, in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.sukaBorder, lineWidth: 1))
        .padding(.horizontal, 16)
    }
}

/// Kartu hero merek, tampil saat admin belum memasang banner. Teksnya hanya
/// tagline & cara pesan (tanpa klaim promo/diskon karangan).
private struct HeroMerek: View {
    let fotoUrl: String?
    let onPesan: () -> Void

    var body: some View {
        Button(action: onPesan) {
            Color.sukaBrown
                .aspectRatio(rasioBanner, contentMode: .fit)
                .overlay {
                    GeometryReader { g in
                        let diameter = g.size.height * 0.95
                        ZStack(alignment: .leading) {
                            // Foto menu terlaris menyembul dari kanan.
                            if let fotoUrl {
                                GambarJarak(url: fotoUrl, ikonCadangan: "fork.knife")
                                    .frame(width: diameter, height: diameter)
                                    .clipShape(Circle())
                                    .overlay(Circle().stroke(Color.white.opacity(0.14), lineWidth: 6))
                                    .position(x: g.size.width - diameter / 2 + 40, y: g.size.height / 2)
                                    .accessibilityHidden(true)
                            }
                            teks
                                .padding(.leading, 20).padding(.trailing, 8)
                                .frame(width: fotoUrl == nil ? g.size.width : g.size.width * 0.62, alignment: .leading)
                        }
                        .frame(width: g.size.width, height: g.size.height, alignment: .leading)
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 24))
                .bayanganHangat(10)
                .dynamicTypeSize(...DynamicTypeSize.large)
        }
        .buttonStyle(.mentul(0.98))
        .padding(.horizontal, 16)
        .accessibilityLabel("Pesan Sekarang")
        .accessibilityHint("Besar dan nikmat. Pesan dari aplikasi, tinggal ambil di outlet.")
    }

    private var teks: some View {
        VStack(alignment: .leading, spacing: 6) {
            VStack(alignment: .leading, spacing: 0) {
                Text("BESAR")
                    .font(SukaFont.lilita(34))
                    .foregroundStyle(.white)
                // Oranye membawa teks besar di atas cokelat (bukan teks putih di atas oranye).
                Text("DAN NIKMAT.")
                    .font(SukaFont.lilita(34))
                    .foregroundStyle(Color.sukaOrange)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            Text("Pesan dari aplikasi, tinggal ambil di outlet.")
                .font(SukaFont.jakarta(12))
                .foregroundStyle(.white.opacity(0.88))
                .lineLimit(2)
                .multilineTextAlignment(.leading)
            HStack(spacing: 8) {
                Text("Pesan Sekarang")
                    .font(SukaFont.jakarta(13, weight: .bold))
                    .foregroundStyle(Color.sukaBrown)
                    .lineLimit(1)
                Image(systemName: "arrow.right")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: 28, height: 28)
                    .background(Color.sukaBrown, in: Circle())
            }
            .padding(.leading, 16).padding(.trailing, 4).padding(.vertical, 4)
            .background(Color.white, in: Capsule())
            .padding(.top, 4)
        }
    }
}

/// Baris kategori bulat: "Semua" berlogo (→ tab Menu), lalu tiap kategori
/// (→ tab Menu, tergulir ke kategori itu).
private struct BarisKategoriBulat: View {
    let kategori: [KategoriMenu]
    let onSemua: () -> Void
    let onPilih: (String) -> Void

    var body: some View {
        ScrollView(.horizontal) {
            HStack(alignment: .top, spacing: 4) {
                // Ditandai terpilih mengikuti acuan desain owner (18 Des 2026):
                // "Semua" = seluruh katalog outlet.
                KategoriBulat(nama: "Semua", gambarUrl: nil, terpilih: true, pakaiLogo: true, aksi: onSemua)
                ForEach(kategori, id: \.kunci) { kat in
                    KategoriBulat(nama: labelKategoriSingkat(kat.nama), gambarUrl: fotoPertama(kat), terpilih: false) {
                        onPilih(kat.kunci)
                    }
                }
            }
            // Ruang bayangan: ScrollView memotong isinya.
            .padding(.horizontal, 12).padding(.vertical, 6)
        }
        .scrollIndicators(.hidden)
    }

    private func fotoPertama(_ kat: KategoriMenu) -> String? {
        kat.items.first { !($0.imageUrl ?? "").trimmingCharacters(in: .whitespaces).isEmpty }?.imageUrl
    }
}

/// Satu rel kategori: judul + "Lihat Semua", lalu kartu tegak bergulir menyamping.
private struct RelKategori: View {
    let kategori: KategoriMenu
    let onLihatSemua: () -> Void
    let onPilih: (MenuItemDto) -> Void
    var onTambah: ((MenuItemDto) -> Void)? = nil

    var body: some View {
        VStack(spacing: 0) {
            JudulSeksi(judul: kategori.nama, onAksi: onLihatSemua)
            ScrollView(.horizontal) {
                LazyHStack(alignment: .top, spacing: 12) {
                    ForEach(kategori.items.prefix(kartuPerRel)) { menu in
                        KartuMenuTegak(item: menu, onKlik: onPilih, onTambah: onTambah)
                            // ~2,3 kartu terlihat: potongan kartu ketiga menandai rel bisa digeser.
                            .frame(width: 152)
                    }
                }
                .padding(.horizontal, 16).padding(.top, 2).padding(.bottom, 12)
            }
            .scrollIndicators(.hidden)
        }
        .padding(.top, jarakAtasSeksi)
    }
}

/// Pintu masuk layar Voucher, berbentuk kartu promo.
private struct KartuPromoVoucher: View {
    let onBukaVoucher: () -> Void

    var body: some View {
        Button(action: onBukaVoucher) {
            HStack(spacing: 8) {
                VStack(alignment: .leading, spacing: 4) {
                    Text("PROMO APLIKASI")
                        .font(SukaFont.jakarta(10, weight: .heavy))
                        .tracking(0.6)
                        .foregroundStyle(Color.sukaBrown)
                    Text("Voucher untukmu")
                        .font(SukaFont.jakarta(19, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                    Text("Cek promo yang bisa kamu pakai saat bayar.")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaInk.opacity(0.75))
                    HStack(spacing: 6) {
                        Text("Lihat Voucher").font(SukaFont.jakarta(12, weight: .bold))
                        Image(systemName: "arrow.right").font(.system(size: 12, weight: .bold))
                    }
                    .foregroundStyle(.white)
                    .padding(.horizontal, 14).padding(.vertical, 8)
                    .background(Color.sukaBrown, in: Capsule())
                    .padding(.top, 6)
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)

                // Ikon ink di atas oranye (teks/ikon putih di atas oranye dilarang).
                Image(systemName: "tag.fill")
                    .font(.system(size: 32))
                    .foregroundStyle(Color.sukaInk)
                    .frame(width: 76, height: 76)
                    .background(Color.sukaOrange, in: Circle())
                    .accessibilityHidden(true)
            }
            .padding(.leading, 18).padding(.trailing, 14).padding(.vertical, 16)
            .background(Color.sukaTint, in: RoundedRectangle(cornerRadius: 16))
        }
        .buttonStyle(.mentul(0.98))
        .padding(.horizontal, 16)
        .accessibilityLabel("Voucher untukmu. Cek promo yang bisa kamu pakai saat bayar.")
        .accessibilityHint("Membuka daftar voucher")
        .accessibilityIdentifier("kartu-voucher-beranda")
    }
}
