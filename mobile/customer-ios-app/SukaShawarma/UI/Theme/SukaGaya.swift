import SwiftUI
import UIKit

/// Padanan `ui/theme/Shape.kt` + `MotionModifier.kt` (`MentulStyle` = `bounceClick`,
/// `masukBertahap`) + warna pelengkap dan efek kartu modern yang elegan.
extension Color {
    /// Teks krem di atas latar cokelat (0xFFFFF4EB di Android).
    static let sukaCreamTeks = Color(hex: 0xFFF7F0)
    /// Tepi gelap kartu cokelat (0xFF8A1D07).
    static let sukaBrownTepi = Color(hex: 0x8A1D07)
}

enum SukaGradien {
    /// Gradien oranye untuk tombol aksi primer dan highlight.
    static let oranyePrimer = LinearGradient(
        colors: [Color.sukaOrange, Color(hex: 0xEA580C)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    /// Gradien peach hangat halus untuk latar atas.
    static let peachHalus = LinearGradient(
        colors: [Color(hex: 0xFCEFE4), Color(hex: 0xFAF8F5)],
        startPoint: .top,
        endPoint: .bottom
    )
}

extension View {
    /// Pita krem (97%) di belakang bilah status (jam, sinyal, baterai). Sejak
    /// Redesign v2 (Des 2026) semua kepala terang dengan ikon bilah status
    /// GELAP; pita ini menutupi isi yang digulir ke bawah bilah status
    /// (Beranda menggulir kepalanya sendiri) supaya jam tetap terbaca.
    func latarBilahStatus() -> some View {
        overlay {
            Color.sukaCream.opacity(0.97)
                .frame(height: tinggiBilahStatus())
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .ignoresSafeArea()
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }

    /// Bayangan lembut berlapis gaya Apple iOS.
    func bayangan(_ elevasi: CGFloat) -> some View {
        shadow(color: .black.opacity(0.04), radius: elevasi * 1.5, x: 0, y: elevasi * 0.75)
    }

    /// Kartu putih bertepi halus — bersih, simpel, tidak bertumpuk.
    func kartuSuka(sudut: CGFloat = 18, elevasi: CGFloat = 2, latar: Color = .sukaCard,
                    tepi: Color = .sukaBorder.opacity(0.75)) -> some View {
        background(latar, in: RoundedRectangle(cornerRadius: sudut))
            .overlay(RoundedRectangle(cornerRadius: sudut).stroke(tepi, lineWidth: 0.8))
            .shadow(color: .black.opacity(0.035), radius: elevasi * 2, x: 0, y: elevasi)
    }

    /// Kartu berkelas premium dengan bayangan bertingkat dan garis rambut ultra-halus.
    func kartuElegan(sudut: CGFloat = 20, elevasi: CGFloat = 3, latar: Color = .white) -> some View {
        background(latar, in: RoundedRectangle(cornerRadius: sudut))
            .overlay(
                RoundedRectangle(cornerRadius: sudut)
                    .stroke(Color.black.opacity(0.05), lineWidth: 0.7)
            )
            .shadow(color: Color.black.opacity(0.03), radius: elevasi * 2, x: 0, y: elevasi)
            .shadow(color: Color.black.opacity(0.02), radius: elevasi * 0.5, x: 0, y: 1)
    }
}

/// Animasi pegas taktil saat ditekan (tactile spring physics).
struct MentulStyle: ButtonStyle {
    var skala: CGFloat = 0.96

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(Rectangle())
            .scaleEffect(configuration.isPressed ? skala : 1.0)
            .opacity(configuration.isPressed ? 0.94 : 1.0)
            .animation(.spring(response: 0.26, dampingFraction: 0.68), value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == MentulStyle {
    static func mentul(_ skala: CGFloat = 0.96) -> MentulStyle { MentulStyle(skala: skala) }
}

/// Padanan `Modifier.masukBertahap` (MotionModifier.kt): memudar + naik 16pt
/// saat pertama tampil. `urutan` menunda 60 md per langkah supaya kartu
/// bersebelahan muncul berurutan. Dilewati bila "Kurangi Gerakan" menyala
/// (padanan animasi sistem dimatikan di Android).
private struct MasukBertahap: ViewModifier {
    let urutan: Int
    @Environment(\.accessibilityReduceMotion) private var kurangiGerak
    @State private var tampil = false

    func body(content: Content) -> some View {
        let selesai = tampil || kurangiGerak
        content
            .opacity(selesai ? 1 : 0)
            .offset(y: selesai ? 0 : 16)
            .onAppear {
                guard !tampil, !kurangiGerak else { return }
                withAnimation(.timingCurve(0.4, 0, 0.2, 1, duration: 0.42).delay(Double(urutan) * 0.06)) {
                    tampil = true
                }
            }
    }
}

/// Padanan `skalaLompatan` (SukaUi.kt): lencana "melompat" setiap `kunci`
/// berubah -- umpan balik bahwa ketukan "+" berhasil, terlihat dari mana pun.
/// Perubahan pertama (nilai awal) tidak memicu lompatan.
private struct SkalaLompatan: ViewModifier {
    let kunci: Int
    @Environment(\.accessibilityReduceMotion) private var kurangiGerak
    @State private var lompat = false

    func body(content: Content) -> some View {
        content
            .scaleEffect(lompat ? 1.18 : 1)
            .onChange(of: kunci) { _, _ in
                guard !kurangiGerak else { return }
                withAnimation(.spring(response: 0.25, dampingFraction: 0.5)) { lompat = true }
                Task { @MainActor in
                    try? await Task.sleep(for: .milliseconds(140))
                    withAnimation(.spring(response: 0.3, dampingFraction: 0.5)) { lompat = false }
                }
            }
    }
}

extension View {
    func masukBertahap(_ urutan: Int) -> some View { modifier(MasukBertahap(urutan: urutan)) }
    func skalaLompatan(_ kunci: Int) -> some View { modifier(SkalaLompatan(kunci: kunci)) }
}

/// Bentuk sudut lengkung fleksibel untuk pojok tertentu.
public struct CustomCornerShape: Shape {
    public var radius: CGFloat
    public var corners: UIRectCorner

    public init(radius: CGFloat, corners: UIRectCorner = .allCorners) {
        self.radius = radius
        self.corners = corners
    }

    public func path(in rect: CGRect) -> Path {
        let path = UIBezierPath(
            roundedRect: rect,
            byRoundingCorners: corners,
            cornerRadii: CGSize(width: radius, height: radius)
        )
        return Path(path.cgPath)
    }
}

/// Tinggi bilah status sungguhan, dibaca dari jendela aktif.
@MainActor
private func tinggiBilahStatus() -> CGFloat {
    let jendela = UIApplication.shared.connectedScenes
        .compactMap { ($0 as? UIWindowScene)?.windows.first { $0.isKeyWindow } ?? ($0 as? UIWindowScene)?.windows.first }
        .first
    return jendela?.safeAreaInsets.top ?? 0
}

/// Menjaga gestur geser-kembali (interactive pop gesture) tetap aktif.
extension UINavigationController: @retroactive UIGestureRecognizerDelegate {
    override open func viewDidLoad() {
        super.viewDidLoad()
        interactivePopGestureRecognizer?.delegate = self
    }

    public func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        viewControllers.count > 1
    }
}
