import SwiftUI

/// Rasio lebar:tinggi banner carousel (gambar admin sebaiknya 1280×776).
/// Dulu 2 (1280×640); 18 Des 2026 dibuat lebih tinggi mengikuti acuan desain
/// owner — gambar 2:1 lama terpotong rata tengah di sisi kiri-kanan.
let rasioBanner: CGFloat = 1.65

/// Padanan `BannerCarousel.kt`: carousel bergeser otomatis tiap 4,5 detik.
/// Dipanggil hanya saat `slides` tidak kosong.
///
/// Redesign v2 (Des 2026): kartu hero membulat 24pt dengan jarak 16pt
/// kiri-kanan dan bayangan hangat, menggantikan banner mentok tepi
/// (keputusan owner 2026-09-14) sesuai rancangan baru.
struct BannerCarousel: View {
    let slides: [BannerDto]
    let onKetuk: (BannerDto) -> Void
    @State private var halaman = 0

    var body: some View {
        VStack(spacing: 10) {
            TabView(selection: $halaman) {
                ForEach(Array(slides.enumerated()), id: \.element.id) { i, slide in
                    Button { onKetuk(slide) } label: {
                        KartuBanner(slide: slide)
                            .padding(.horizontal, 16)
                            // Ruang bayangan (TabView memotong isinya). Halaman
                            // W × W/2 dikurangi 16pt kiri-kanan & 8pt atas-bawah
                            // = kartu (W−32) × (W−32)/2: tepat rasio 2:1.
                            .padding(.vertical, 8)
                    }
                    .buttonStyle(.mentul(0.98))
                    .tag(i)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .aspectRatio(rasioBanner, contentMode: .fit)

            HStack(spacing: 4) {
                ForEach(slides.indices, id: \.self) { i in
                    Capsule()
                        .fill(i == halaman ? Color.sukaBrown : Color.sukaBorder)
                        .frame(width: i == halaman ? 20 : 6, height: 6)
                        .animation(.easeInOut(duration: 0.25), value: halaman)
                }
            }
            .padding(.top, 2)
            .accessibilityHidden(true)
        }
        .task(id: slides.count) {
            guard slides.count > 1 else { return }
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(4.5))
                withAnimation(.easeInOut(duration: 0.35)) {
                    halaman = (halaman + 1) % slides.count
                }
            }
        }
    }
}

private struct KartuBanner: View {
    let slide: BannerDto

    var body: some View {
        // Latar cokelat terlihat selama gambar dimuat / bila tanpa gambar,
        // jadi kartu tak pernah putih kosong.
        GambarJarak(url: slide.gambarUrl, latar: .sukaBrown)
            .overlay {
                // Gradasi gelap di bawah supaya teks tetap terbaca di atas gambar terang.
                LinearGradient(
                    stops: [
                        .init(color: .clear, location: 0.35),
                        .init(color: .black.opacity(0.72), location: 1.0)
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
            }
            .clipShape(RoundedRectangle(cornerRadius: 24))
            .overlay(alignment: .bottomLeading) {
                VStack(alignment: .leading, spacing: 4) {
                    if let badge = slide.badge, !badge.trimmingCharacters(in: .whitespaces).isEmpty {
                        Text(badge)
                            .font(SukaFont.jakarta(11, weight: .bold))
                            .foregroundStyle(Color.sukaInk)
                            .padding(.horizontal, 8).padding(.vertical, 2)
                            .background(Color.sukaOrange, in: RoundedRectangle(cornerRadius: 8))
                    }
                    Text(slide.judul)
                        .font(SukaFont.jakarta(18, weight: .bold))
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    if let sub = slide.subjudul, !sub.trimmingCharacters(in: .whitespaces).isEmpty {
                        Text(sub)
                            .font(SukaFont.jakarta(11))
                            .foregroundStyle(.white.opacity(0.88))
                            .lineLimit(1)
                    }
                    if let tombol = slide.teksTombol, !tombol.trimmingCharacters(in: .whitespaces).isEmpty {
                        // CTA pil putih berteks cokelat + lingkaran panah cokelat.
                        HStack(spacing: 8) {
                            Text(tombol)
                                .font(SukaFont.jakarta(12, weight: .bold))
                                .foregroundStyle(Color.sukaBrown)
                            Image(systemName: "arrow.right")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundStyle(.white)
                                .frame(width: 22, height: 22)
                                .background(Color.sukaBrown, in: Circle())
                        }
                        .padding(.leading, 14).padding(.trailing, 4).padding(.vertical, 4)
                        .background(Color.white, in: Capsule())
                        .padding(.top, 6)
                    }
                }
                .padding(.horizontal, 18).padding(.vertical, 16)
                .dynamicTypeSize(...DynamicTypeSize.xxLarge)
            }
            .bayanganHangat(10)
            .accessibilityElement(children: .combine)
    }
}
