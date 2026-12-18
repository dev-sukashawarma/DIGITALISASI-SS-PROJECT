import SwiftUI

/// Padanan `OutletClosedScreen.kt` — outlet belum melayani pesanan aplikasi
/// (Redesign v2, Des 2026). Komposisi tengah: medali ikon besar, judul Lilita,
/// pil status dari gateway (`pesanStatus`), penjelasan, lalu tombol pil cokelat
/// "Pilih Outlet Lain". Tanpa jam buka hardcode atau tombol mati (sama dengan
/// Android).
struct OutletClosedView: View {
    let namaOutlet: String
    /// Kalimat status dari gateway (`pesan_status`); nil = pil tidak tampil.
    /// Dideklarasikan sebelum `onGantiOutlet` supaya urutan init bawaan
    /// (memberwise) cocok dengan pemanggil di HomeView & MenuView.
    var pesanStatus: String? = nil
    let onGantiOutlet: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            // Medali: cakram putih ber-bayangan hangat, di dalamnya ikon bulat
            // lembut — lingkaran SukaTint polos nyaris hilang di atas krem.
            IkonBulatLembut(ikon: "storefront.fill", ukuran: 92)
                .frame(width: 120, height: 120)
                .background(Color.white, in: Circle())
                .bayanganHangat(8)

            Text("Outlet Sedang Tutup")
                .font(SukaFont.lilita(26))
                .foregroundStyle(Color.sukaInk)
                .multilineTextAlignment(.center)
                .padding(.top, 22)
                .accessibilityAddTraits(.isHeader)

            if let pesanStatus, !pesanStatus.trimmingCharacters(in: .whitespaces).isEmpty {
                HStack(spacing: 6) {
                    Image(systemName: "clock.fill").font(.system(size: 13, weight: .bold))
                        .accessibilityHidden(true)
                    Text(pesanStatus).font(SukaFont.jakarta(12, weight: .bold))
                        .multilineTextAlignment(.center)
                }
                .foregroundStyle(Color.sukaBrown)
                .padding(.horizontal, 14).padding(.vertical, 7)
                .background(Color.sukaTint, in: Capsule())
                .padding(.top, 10)
            }

            Text("\(namaOutlet) belum melayani pesanan aplikasi saat ini. Pilih outlet lain yang sedang buka untuk tetap memesan.")
                .font(SukaFont.jakarta(14, weight: .medium))
                .foregroundStyle(Color.sukaBody)
                .multilineTextAlignment(.center)
                .lineSpacing(3)
                .padding(.top, 12)

            TombolUtamaPenuh(teks: "Pilih Outlet Lain", ikonDepan: "storefront.fill", aksi: onGantiOutlet)
                .frame(maxWidth: 320)
                .padding(.top, 28)
        }
        .padding(.horizontal, 32).padding(.vertical, 24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.sukaCream)
    }
}
