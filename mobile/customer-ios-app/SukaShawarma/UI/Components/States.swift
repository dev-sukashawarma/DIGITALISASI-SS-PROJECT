import SwiftUI

/// Padanan `ui/components/States.kt` (Redesign v2, Des 2026): komposisi tengah
/// yang seimbang — medali ikon, judul tebal, penjelasan muted, dan tombol pil
/// cokelat bila ada aksi. Tanda tangan sengaja tetap; dipakai banyak layar.
struct MemuatState: View {
    var body: some View {
        ProgressView()
            .controlSize(.large)
            .tint(.sukaBrown)
            .frame(maxWidth: .infinity)
            .padding(32)
            .accessibilityLabel("Memuat")
    }
}

/// Medali ikon: cakram putih ber-bayangan hangat berisi ikon bulat lembut
/// (lingkaran SukaTint polos nyaris hilang di atas latar krem).
private struct MedaliIkon: View {
    /// Nama SF Symbol.
    let ikon: String

    var body: some View {
        IkonBulatLembut(ikon: ikon, ukuran: 80)
            .frame(width: 104, height: 104)
            .background(Color.white, in: Circle())
            .bayanganHangat(8)
            .accessibilityHidden(true)
    }
}

/// Judul + penjelasan di tengah, dipakai bersama oleh semua keadaan.
private struct JudulDanPenjelasan: View {
    let judul: String
    let penjelasan: String

    var body: some View {
        VStack(spacing: 6) {
            Text(judul)
                .font(SukaFont.jakarta(19, weight: .bold, relativeTo: .title3))
                .foregroundStyle(Color.sukaInk)
                .accessibilityAddTraits(.isHeader)
            Text(penjelasan)
                .font(SukaFont.jakarta(14, weight: .medium))
                .foregroundStyle(Color.sukaMuted)
                .lineSpacing(3)
        }
        .multilineTextAlignment(.center)
        .padding(.top, 20)
    }
}

struct EmptyState: View {
    let judul: String
    let penjelasan: String
    var tombol: (label: String, aksi: () -> Void)?

    var body: some View {
        VStack(spacing: 0) {
            MedaliIkon(ikon: "tray.fill")
            JudulDanPenjelasan(judul: judul, penjelasan: penjelasan)
            if let tombol {
                TombolUtamaPenuh(teks: tombol.label, aksi: tombol.aksi)
                    .frame(width: 220)
                    .padding(.top, 24)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(32)
    }
}

/// Menerjemahkan galat gateway jadi kalimat yang bisa ditindak pelanggan.
/// Satu-satunya tempat kalimat ini dikarang — layar tidak boleh membuat sendiri.
func pesanGalat(_ galat: GatewayError) -> String {
    switch galat {
    case .jaringan: "Tidak bisa terhubung. Periksa koneksi internetmu, lalu coba lagi."
    case .server: "Layanan sedang bermasalah. Coba lagi sebentar lagi."
    case .sesiTidakSah: "Sesimu sudah berakhir. Masuk lagi untuk melanjutkan."
    case .kode(_, let pesan): pesan
    }
}

struct ErrorState: View {
    let galat: GatewayError
    let onCobaLagi: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            MedaliIkon(ikon: ikonGalat)
            JudulDanPenjelasan(judul: "Gagal memuat", penjelasan: pesanGalat(galat))
            TombolUtamaPenuh(teks: "Coba lagi", aksi: onCobaLagi)
                .frame(width: 220)
                .padding(.top, 24)
        }
        .frame(maxWidth: .infinity)
        .padding(32)
    }

    private var ikonGalat: String {
        if case .sesiTidakSah = galat { return "lock.fill" }
        return "icloud.slash.fill"
    }
}

/// Tombol pil cokelat — padanan `Button` Material3 dengan tema Suka.
struct TombolUtama: View {
    let label: String
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            Text(label)
                .font(SukaFont.jakarta(14, weight: .bold))
                .foregroundStyle(.white)
                .padding(.horizontal, 24).padding(.vertical, 12)
                .background(Color.sukaBrown, in: Capsule())
        }
        .buttonStyle(.mentul())
    }
}
