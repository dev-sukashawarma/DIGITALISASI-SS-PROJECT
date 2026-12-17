import SwiftUI

/// Padanan `ui/components/SukaUi.kt` — komponen dasar Redesign v2 (Des 2026):
/// permukaan krem terang, kartu putih dengan bayangan hangat (bukan hitam),
/// tombol ikon bundar putih, dan aksi utama SukaBrown dengan ikon/teks putih.
/// Satu sistem sudut: kartu 20pt, gambar di dalam kartu 16pt, elemen
/// interaktif bundar penuh.
///
/// `FotoMenu` Android = `GambarJarak(url:ikonCadangan:)` yang sudah ada;
/// `skalaLompatan` = modifier `.skalaLompatan(_:)` di `SukaGaya.swift`.

extension View {
    /// Padanan `Modifier.bayanganHangat`: bayangan bernuansa cokelat — bayangan
    /// hitam terlihat kotor di atas krem. `compositingGroup` membuat bayangan
    /// mengikuti siluet kartu, bukan tiap teks di dalamnya. Elevasi 0 = tanpa bayangan.
    func bayanganHangat(_ elevasi: CGFloat = 10) -> some View {
        compositingGroup()
            .shadow(color: Color.sukaBrown.opacity(elevasi > 0 ? 0.06 : 0), radius: elevasi * 0.3, x: 0, y: elevasi * 0.1)
            .shadow(color: Color.sukaBrown.opacity(elevasi > 0 ? 0.12 : 0), radius: elevasi * 0.8, x: 0, y: elevasi * 0.4)
    }
}

/// Lencana angka kecil (keranjang, notifikasi). Kosong bila `jumlah` <= 0.
/// Angkanya sudah dibacakan oleh tombol induknya, jadi disembunyikan dari VoiceOver.
struct LencanaAngka: View {
    let jumlah: Int

    var body: some View {
        if jumlah > 0 {
            Text(jumlah > 99 ? "99+" : "\(jumlah)")
                .font(SukaFont.jakarta(10, weight: .bold))
                .foregroundStyle(.white)
                .lineLimit(1)
                .fixedSize()
                .padding(.horizontal, 4)
                .frame(minWidth: jumlah > 9 ? 24 : 18, minHeight: 18)
                .background(Color.sukaBrown, in: Capsule())
                .overlay(Capsule().stroke(Color.white, lineWidth: 1.5))
                .dynamicTypeSize(...DynamicTypeSize.large)
                .accessibilityHidden(true)
        }
    }
}

/// Lingkaran ikon putih berbayangan hangat (tampilan `TombolIkonBundar`).
/// Area sentuh minimal 48pt; lingkaran yang terlihat `ukuran`. Dipakai
/// langsung sebagai label `ShareLink` (bagikan menu).
struct IkonBundar: View {
    /// Nama SF Symbol.
    let ikon: String
    var lencana = 0
    var ukuran: CGFloat = 44

    var body: some View {
        Image(systemName: ikon)
            .font(.system(size: 17, weight: .semibold))
            .foregroundStyle(Color.sukaInk)
            .frame(width: ukuran, height: ukuran)
            .background(Color.white, in: Circle())
            .bayanganHangat(6)
            .frame(width: max(48, ukuran), height: max(48, ukuran))
            .overlay(alignment: .topTrailing) {
                LencanaAngka(jumlah: lencana).offset(x: -2, y: 2)
            }
            .contentShape(Circle())
    }
}

/// Tombol ikon bundar putih ber-bayangan hangat (kembali, voucher,
/// notifikasi, segarkan).
struct TombolIkonBundar: View {
    /// Nama SF Symbol.
    let ikon: String
    let keterangan: String
    var lencana = 0
    var ukuran: CGFloat = 44
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            IkonBundar(ikon: ikon, lencana: lencana, ukuran: ukuran)
        }
        .buttonStyle(.mentul(0.92))
        .accessibilityLabel(lencana > 0 ? "\(keterangan), \(lencana) baru" : keterangan)
    }
}

/// Judul seksi + tautan "Lihat Semua →" opsional.
struct JudulSeksi: View {
    let judul: String
    var teksAksi = "Lihat Semua"
    var onAksi: (() -> Void)?

    var body: some View {
        HStack(spacing: 0) {
            Text(judul)
                .font(SukaFont.jakarta(18, weight: .bold, relativeTo: .title3))
                .foregroundStyle(Color.sukaInk)
                .lineLimit(1)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityAddTraits(.isHeader)
            if let onAksi {
                Button(action: onAksi) {
                    HStack(spacing: 4) {
                        Text(teksAksi).font(SukaFont.jakarta(13, weight: .bold))
                        Image(systemName: "arrow.right").font(.system(size: 13, weight: .bold))
                    }
                    .foregroundStyle(Color.sukaBrown)
                    .padding(.horizontal, 12)
                    .frame(minHeight: 48)
                }
                .buttonStyle(.mentul(0.95))
                .accessibilityLabel("\(teksAksi) \(judul)")
            }
        }
        .padding(.leading, 20).padding(.trailing, 8)
    }
}

/// Kolom cari palsu di Beranda: mengetuknya membuka tab Menu (yang punya kolom
/// cari sungguhan). Tombol saring di kanannya membuka tempat yang sama.
struct KolomCariBeranda: View {
    let onKetuk: () -> Void

    var body: some View {
        HStack(spacing: 10) {
            Button(action: onKetuk) {
                HStack(spacing: 10) {
                    Image(systemName: "magnifyingglass")
                        .font(.system(size: 17, weight: .semibold))
                        .foregroundStyle(Color.sukaInk)
                    Text("Cari shawarma favoritmu...")
                        .font(SukaFont.jakarta(14))
                        .foregroundStyle(Color.sukaMuted)
                        .lineLimit(1)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 18)
                .frame(minHeight: 52)
                .background(Color.white, in: Capsule())
                .bayanganHangat(6)
            }
            .buttonStyle(.mentul(0.98))
            .accessibilityLabel("Cari menu")
            .accessibilityHint("Membuka tab Menu")

            Button(action: onKetuk) {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(Color.sukaInk)
                    .frame(width: 52, height: 52)
                    .background(Color.white, in: Circle())
                    .bayanganHangat(6)
            }
            .buttonStyle(.mentul(0.92))
            .accessibilityLabel("Saring menu")
        }
        .padding(.horizontal, 16)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }
}

/// Satu kategori bulat di Beranda. `pakaiLogo` = lingkaran "Semua" berlogo;
/// tanpa logo & tanpa foto = huruf pertama nama kategori. Label selalu 2 baris
/// (nama kategori bisa panjang, mis. "Original Shawarma Ayam") supaya deretan
/// lingkaran sejajar.
struct KategoriBulat: View {
    let nama: String
    let gambarUrl: String?
    let terpilih: Bool
    var pakaiLogo = false
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            VStack(spacing: 8) {
                isiLingkaran
                    .padding(terpilih ? 4 : 2)
                    .frame(width: 66, height: 66)
                    .background(Color.white, in: Circle())
                    .overlay(Circle().stroke(terpilih ? Color.sukaBrown : Color.clear, lineWidth: 2))
                    .bayanganHangat(5)
                Text(nama)
                    .font(SukaFont.jakarta(12, weight: terpilih ? .bold : .medium))
                    .foregroundStyle(terpilih ? Color.sukaBrown : Color.sukaInk)
                    .multilineTextAlignment(.center)
                    .lineLimit(2, reservesSpace: true)
                    .lineSpacing(1)
            }
            .frame(width: 84)
            .dynamicTypeSize(...DynamicTypeSize.xLarge)
        }
        .buttonStyle(.mentul(0.93))
        .accessibilityLabel(nama == "Semua" ? "Semua menu" : "Kategori \(nama)")
    }

    @ViewBuilder private var isiLingkaran: some View {
        if pakaiLogo {
            Image("LogoSuka")
                .resizable().scaledToFit()
                .padding(8)
                .clipShape(Circle())
        } else if let gambarUrl, !gambarUrl.trimmingCharacters(in: .whitespaces).isEmpty {
            GambarJarak(url: gambarUrl)
                .clipShape(Circle())
        } else {
            ZStack {
                Circle().fill(Color.sukaTint)
                Text(nama.prefix(1).uppercased())
                    .font(SukaFont.lilita(24))
                    .foregroundStyle(Color.sukaBrown)
            }
        }
    }
}

/// Lingkaran "+" SukaBrown dengan ikon putih, area 48pt. Di iOS ia selalu
/// berada di dalam kartu yang seluruhnya tombol (aksinya sama: buka detail),
/// jadi ia hanya tampilan — padanan `interactionSource` yang dibagi dengan
/// kartu induk di Android: keduanya membal bersama.
struct TombolTambahBundar: View {
    var ukuran: CGFloat = 34

    var body: some View {
        Image(systemName: "plus")
            .font(.system(size: 16, weight: .bold))
            .foregroundStyle(.white)
            .frame(width: ukuran, height: ukuran)
            .background(Color.sukaBrown, in: Circle())
            .bayanganHangat(4)
            .frame(width: 48, height: 48)
            .accessibilityHidden(true)
    }
}

/// Kartu menu tegak (Beranda): foto di atas, nama, deskripsi tepat 2 baris,
/// harga dan tombol "+". `lencana` mis. "TERLARIS"; nil = tanpa lencana.
/// Menu habis: lencana "HABIS", foto diredupkan, kartu tak bisa diketuk.
///
/// Rating & tombol favorit sengaja tidak ada: aplikasi belum punya ulasan
/// maupun daftar favorit, dan angka/ikon karangan menyesatkan pelanggan.
struct KartuMenuTegak: View {
    let item: MenuItemDto
    var lencana: String?
    let onKlik: (MenuItemDto) -> Void

    var body: some View {
        let tersedia = item.isAvailable
        Button { onKlik(item) } label: {
            VStack(alignment: .leading, spacing: 0) {
                // Wadah beraspek tetap; foto ditaruh di overlay supaya gambar
                // `scaledToFill` tidak ikut melebarkan tata letak kartu.
                Color.clear
                    .aspectRatio(1.15, contentMode: .fit)
                    .overlay {
                        GambarJarak(url: item.imageUrl, ikonCadangan: "fork.knife")
                            .opacity(tersedia ? 1 : 0.45)
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 16))
                    .overlay(alignment: .topLeading) {
                        if let teks = tersedia ? lencana : "HABIS" {
                            Text(teks)
                                .font(SukaFont.jakarta(10, weight: .bold))
                                .tracking(0.4)
                                .foregroundStyle(.white)
                                .padding(.horizontal, 10).padding(.vertical, 4)
                                .background(tersedia ? Color.sukaBrown : Color.sukaInk.opacity(0.8), in: Capsule())
                                .padding(8)
                        }
                    }

                VStack(alignment: .leading, spacing: 4) {
                    Text(item.name)
                        .font(SukaFont.jakarta(14, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(1)
                    // Selalu 2 baris supaya kartu bersebelahan sama tinggi.
                    Text(item.description ?? "")
                        .font(SukaFont.jakarta(11))
                        .foregroundStyle(Color.sukaMuted)
                        .lineLimit(2, reservesSpace: true)
                }
                .multilineTextAlignment(.leading)
                .padding(.horizontal, 6).padding(.top, 10)

                HStack(spacing: 4) {
                    Text(rupiah(item.price))
                        .font(SukaFont.lilita(17))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                    Spacer(minLength: 0)
                    if tersedia {
                        TombolTambahBundar()
                    } else {
                        Color.clear.frame(width: 1, height: 48)
                    }
                }
                .padding(.leading, 6)
            }
            .padding(8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
            .bayanganHangat(8)
            .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        }
        .buttonStyle(.mentul(0.97))
        .disabled(!tersedia)
        .accessibilityLabel(labelAksesibilitas)
        .accessibilityHint(tersedia ? "Buka detail untuk menambah ke keranjang" : "")
        .accessibilityIdentifier("kartu-menu-beranda")
    }

    private var labelAksesibilitas: String {
        var bagian = [item.name, rupiah(item.price)]
        if !item.isAvailable {
            bagian.append("habis")
        } else if let lencana {
            bagian.append(lencana.lowercased())
        }
        return bagian.joined(separator: ", ")
    }
}

// MARK: - Redesign v2 tahap 2: Keranjang, Checkout, Profil

/// Padanan `KartuPutih`: kartu putih standar — sudut 20pt, bayangan hangat,
/// tanpa garis tepi. `jarak` = spasi antar-anak (Compose `Column` tanpa
/// `spacedBy` = 0, jarak diatur per anak).
struct KartuPutih<Isi: View>: View {
    var padding: CGFloat = 16
    var jarak: CGFloat = 0
    @ViewBuilder var isi: () -> Isi

    var body: some View {
        VStack(alignment: .leading, spacing: jarak) { isi() }
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
            .bayanganHangat(6)
    }
}

/// Padanan `IkonBulatLembut`: ikon SukaBrown di lingkaran SukaTint, ikon
/// separuh diameter — penanda baris/kartu. Dekoratif (disembunyikan dari VoiceOver).
struct IkonBulatLembut: View {
    /// Nama SF Symbol.
    let ikon: String
    var ukuran: CGFloat = 40

    var body: some View {
        Image(systemName: ikon)
            .resizable()
            .scaledToFit()
            .fontWeight(.semibold)
            .foregroundStyle(Color.sukaBrown)
            .frame(width: ukuran * 0.5, height: ukuran * 0.5)
            .frame(width: ukuran, height: ukuran)
            .background(Color.sukaTint, in: Circle())
            .accessibilityHidden(true)
    }
}

/// Padanan `JudulKartu`: judul kecil di dalam kartu ("Rincian Pesanan").
struct JudulKartu: View {
    let teks: String

    init(_ teks: String) { self.teks = teks }

    var body: some View {
        Text(teks)
            .font(SukaFont.jakarta(15, weight: .bold, relativeTo: .headline))
            .foregroundStyle(Color.sukaInk)
            .accessibilityAddTraits(.isHeader)
    }
}

/// Padanan `KotakTotal`: kotak SukaTint — label tebal kiri, nominal Lilita
/// cokelat kanan.
struct KotakTotal: View {
    let label: String
    let nilai: String

    var body: some View {
        HStack(spacing: 12) {
            Text(label)
                .font(SukaFont.jakarta(15, weight: .bold))
                .foregroundStyle(Color.sukaInk)
            Spacer(minLength: 0)
            Text(nilai)
                .font(SukaFont.lilita(20))
                .foregroundStyle(Color.sukaBrown)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .contentTransition(.numericText())
        }
        .padding(.horizontal, 14).padding(.vertical, 12)
        .frame(maxWidth: .infinity)
        .background(Color.sukaTint, in: RoundedRectangle(cornerRadius: 14))
        .accessibilityElement(children: .combine)
    }
}

/// Padanan `TombolUtamaPenuh`: aksi utama selebar layar — pil SukaBrown 56pt,
/// teks putih. `nilai` (mis. total rupiah) tampil setelah titik pemisah.
/// Nonaktif = abu-abu (#D9D2CC, teks #6B5F57) dan tidak bisa diketuk;
/// `.disabled` membuat VoiceOver/XCUITest membacanya "tidak aktif".
struct TombolUtamaPenuh: View {
    let teks: String
    var nilai: String?
    var aktif = true
    /// Nama SF Symbol di depan teks.
    var ikonDepan: String?
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            HStack(spacing: 8) {
                if let ikonDepan {
                    Image(systemName: ikonDepan).font(.system(size: 16, weight: .bold))
                }
                Text(nilai.map { "\(teks)  •  \($0)" } ?? teks)
                    .font(SukaFont.jakarta(15, weight: .bold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
            }
            .foregroundStyle(aktif ? Color.white : Color(hex: 0x6B5F57))
            .padding(.horizontal, 24)
            .frame(maxWidth: .infinity, minHeight: 56)
            .background {
                if aktif {
                    Capsule().fill(Color.sukaBrown).bayanganHangat(8)
                } else {
                    Capsule().fill(Color(hex: 0xD9D2CC))
                }
            }
            .contentShape(Capsule())
        }
        .buttonStyle(.mentul(0.97))
        .disabled(!aktif)
        .accessibilityLabel(nilai.map { "\(teks), \($0)" } ?? teks)
    }
}

/// Padanan `BilahAksiBawah`: bilah putih bersudut atas 28pt untuk aksi utama
/// layar (Keranjang, Checkout). `catatan` = alasan tombol terkunci (outlet
/// tutup), tampil di tengah di atas tombol.
struct BilahAksiBawah<Isi: View>: View {
    var catatan: String?
    @ViewBuilder var isi: () -> Isi

    var body: some View {
        VStack(spacing: 10) {
            if let catatan {
                Text(catatan)
                    .font(SukaFont.jakarta(12, weight: .medium))
                    .foregroundStyle(Color.sukaMuted)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                    .accessibilityIdentifier("keterangan-outlet-tutup")
            }
            isi()
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .padding(.horizontal, 20).padding(.vertical, 16)
        .frame(maxWidth: .infinity)
        .background {
            // Bayangan hangat MENGARAH KE ATAS: bilah menempel di tepi bawah.
            UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28)
                .fill(Color.white)
                .shadow(color: Color.sukaBrown.opacity(0.10), radius: 14, x: 0, y: -4)
                .ignoresSafeArea(edges: .bottom)
        }
    }
}
