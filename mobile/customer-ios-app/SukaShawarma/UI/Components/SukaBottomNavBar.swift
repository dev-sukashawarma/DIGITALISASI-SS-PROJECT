import SwiftUI

/// Padanan `BottomNavTab` + `SukaBottomNavBar.kt`.
enum TabUtama: CaseIterable, Hashable {
    case beranda, menu, pesanan, profil

    var label: String {
        switch self {
        case .beranda: "Beranda"
        case .menu: "Menu"
        case .pesanan: "Pesanan"
        case .profil: "Profil"
        }
    }

    /// Ikon terisi (tab aktif).
    var ikon: String {
        switch self {
        case .beranda: "house.fill"
        case .menu: "fork.knife"
        case .pesanan: "list.bullet.rectangle.portrait.fill"
        case .profil: "person.fill"
        }
    }

    /// Ikon garis (tab tidak aktif).
    var ikonGaris: String {
        switch self {
        case .beranda: "house"
        case .menu: "fork.knife"
        case .pesanan: "list.bullet.rectangle.portrait"
        case .profil: "person"
        }
    }
}

/// Seberapa jauh tombol Keranjang menyembul di atas bilah putih.
private let tonjolanTengah: CGFloat = 22

/// Navigasi bawah Redesign v2: empat tab + tombol Keranjang bundar SukaBrown
/// di tengah yang menyembul ke atas, dengan lencana jumlah porsi.
///
/// Keranjang bukan tab (ia layar yang ditumpuk, tanpa navigasi bawah), jadi
/// tombolnya tidak pernah "terpilih" — ia aksi, bukan tujuan.
struct SukaBottomNavBar: View {
    let terpilih: TabUtama
    var porsiKeranjang = 0
    var onBukaKeranjang: () -> Void = {}
    let onPilih: (TabUtama) -> Void

    var body: some View {
        HStack(alignment: .bottom, spacing: 0) {
            item(.beranda)
            item(.menu)
            // Slot tengah: hanya label; lingkarannya digambar di atas bilah.
            // Gaya tab TIDAK aktif: Keranjang bukan tab, label coklat tebal
            // membuatnya tampak terpilih berdampingan dengan tab yang aktif.
            Text("Keranjang")
                .font(SukaFont.jakarta(11, weight: .semibold))
                .foregroundStyle(Color.sukaBody)
                .lineLimit(1)
                .padding(.bottom, 4)
                .frame(maxWidth: .infinity, minHeight: 56, alignment: .bottom)
                .accessibilityHidden(true)
            item(.pesanan)
            item(.profil)
        }
        .padding(.horizontal, 6).padding(.vertical, 6)
        // Bilah dibatasi seperti UITabBar bawaan iOS; isi layar tetap membesar
        // penuh. Tanpa batas ini label terpotong jadi "Beran/da".
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .background {
            UnevenRoundedRectangle(topLeadingRadius: 28, topTrailingRadius: 28)
                .fill(Color.white)
                // Bayangan hangat ke ATAS — ke bawah tertutup tepi layar.
                .shadow(color: Color.sukaBrown.opacity(0.10), radius: 14, x: 0, y: -3)
                .ignoresSafeArea(edges: .bottom)
        }
        .overlay(alignment: .top) {
            TombolKeranjangTengah(porsi: porsiKeranjang, aksi: onBukaKeranjang)
                .offset(y: -tonjolanTengah)
        }
        // Tombol yang menyembul tetap di dalam ruang tata letak bilah, supaya
        // isi layar di atasnya tidak tertutup (padanan padding(top) Android).
        .padding(.top, tonjolanTengah)
    }

    private func item(_ tab: TabUtama) -> some View {
        ItemNav(tab: tab, aktif: tab == terpilih) { onPilih(tab) }
            .frame(maxWidth: .infinity)
    }
}

private struct TombolKeranjangTengah: View {
    let porsi: Int
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            Image(systemName: "bag.fill")
                .font(.system(size: 23, weight: .semibold))
                .foregroundStyle(.white)
                .frame(width: 56, height: 56)
                .background(Color.sukaBrown, in: Circle())
                .padding(5)
                .background(Color.white, in: Circle())
                .bayanganHangat(12)
                .overlay(alignment: .topTrailing) {
                    LencanaAngka(jumlah: porsi)
                        .skalaLompatan(porsi)
                        .offset(x: 2, y: 2)
                }
        }
        .buttonStyle(.mentul(0.92))
        .accessibilityLabel(porsi > 0 ? "Keranjang, \(porsi) item" : "Keranjang, kosong")
        .accessibilityIdentifier("tombol-keranjang-tengah")
    }
}

private struct ItemNav: View {
    let tab: TabUtama
    let aktif: Bool
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            VStack(spacing: 3) {
                ZStack {
                    // Pil lembut di belakang ikon tab aktif.
                    Capsule()
                        .fill(Color.sukaBrown.opacity(0.09))
                        .frame(width: 52, height: 30)
                        .scaleEffect(x: aktif ? 1 : 0.6, y: 1)
                        .opacity(aktif ? 1 : 0)
                    Image(systemName: aktif ? tab.ikon : tab.ikonGaris)
                        .font(.system(size: 19, weight: aktif ? .semibold : .regular))
                        .scaleEffect(aktif ? 1.08 : 1.0)
                }
                .frame(height: 30)

                Text(tab.label)
                    .font(SukaFont.jakarta(11, weight: aktif ? .bold : .medium))
                    .lineLimit(1)
            }
            .foregroundStyle(aktif ? Color.sukaBrown : Color.sukaBody)
            .frame(maxWidth: .infinity, minHeight: 56)
            .contentShape(Rectangle())
            .animation(.spring(response: 0.3, dampingFraction: 0.65), value: aktif)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(tab.label)
        .accessibilityIdentifier("tab-\(tab)")
        .accessibilityAddTraits(aktif ? .isSelected : [])
    }
}
