import SwiftUI

/// Padanan `SuccessScreen.kt`: pesanan dibayar, tampilkan nomor pengambilan POS
/// (Redesign v2 tahap 3, Des 2026): lingkaran SukaGreen bercentang putih yang
/// "meletup" masuk, judul Lilita, kartu nomor pengambilan besar, kartu outlet
/// pengambilan, lalu aksi pil di bilah bawah.
struct SuccessView: View {
    @Environment(\.configApp) private var config
    let nomorPesanan: Int?
    let namaOutlet: String?
    let onLihatStatus: () -> Void
    let onKembaliKeMenu: () -> Void
    @State private var tampil = false

    /// Ukuran nomor menyusut mengikuti panjangnya (sama dengan Android).
    private var ukuranNomor: CGFloat {
        switch String(nomorPesanan ?? 0).count {
        case 0...4: 54
        case 5: 44
        case 6: 36
        default: 28
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                TombolIkonBundar(ikon: "xmark", keterangan: "Tutup", aksi: onKembaliKeMenu)
                Text("ORDER-AHEAD & PICK-UP")
                    .font(SukaFont.jakarta(11, weight: .bold)).tracking(0.5)
                    .foregroundStyle(Color.sukaBrown)
                    .lineLimit(1)
                    .padding(.horizontal, 12).padding(.vertical, 5)
                    .background(Color.sukaTint, in: Capsule())
                    .frame(maxWidth: .infinity)
                Color.clear.frame(width: 48, height: 48)
            }
            .padding(.horizontal, 8).padding(.vertical, 6)
            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)

            ScrollView {
                VStack(spacing: 14) {
                    // 1. Lingkaran sukses
                    ZStack {
                        Circle()
                            .fill(Color.sukaGreen.opacity(0.14))
                            .frame(width: 116, height: 116)
                            .scaleEffect(tampil ? 1.08 : 0.9)
                            .animation(.easeInOut(duration: 1.2).repeatForever(autoreverses: true), value: tampil)
                        Image(systemName: "checkmark")
                            .font(.system(size: 40, weight: .heavy))
                            .foregroundStyle(.white)
                            .frame(width: 88, height: 88)
                            .background(Color.sukaGreen, in: Circle())
                            .bayanganHangat(10)
                    }
                    .frame(width: 124, height: 124)
                    .scaleEffect(tampil ? 1 : 0.5)
                    .opacity(tampil ? 1 : 0)
                    .accessibilityHidden(true)
                    .padding(.top, 8)

                    // 2. Judul & subjudul
                    VStack(spacing: 6) {
                        Text("Pesanan Berhasil!").font(SukaFont.lilita(28)).foregroundStyle(Color.sukaInk)
                            .accessibilityAddTraits(.isHeader)
                        Text("Pembayaran terkonfirmasi. Dapur Suka sedang menyiapkan pesanan lezatmu.")
                            .font(SukaFont.jakarta(13, weight: .medium)).foregroundStyle(Color.sukaMuted)
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, 16)
                    }

                    // 3. Kartu nomor pengambilan
                    VStack(spacing: 8) {
                        Text("KODE PENGAMBILAN KASIR").font(SukaFont.jakarta(11, weight: .bold)).tracking(1.0)
                            .foregroundStyle(Color.sukaBrown)
                            .padding(.horizontal, 12).padding(.vertical, 4)
                            .background(Color.sukaTint, in: Capsule())
                        Text(nomorPesanan.map(String.init) ?? "-")
                            .font(SukaFont.lilita(ukuranNomor))
                            .tracking(2)
                            .foregroundStyle(Color.sukaBrown)
                            .lineLimit(1)
                            .accessibilityIdentifier("nomor-pesanan")
                        Text("Sebutkan nomor ini di kasir saat mengambil pesanan.")
                            .font(SukaFont.jakarta(12, weight: .medium)).foregroundStyle(Color.sukaMuted)
                            .multilineTextAlignment(.center)
                    }
                    .padding(20)
                    .frame(maxWidth: .infinity)
                    .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
                    .bayanganHangat(6)

                    // 4. Kartu outlet pengambilan
                    KartuPutih {
                        HStack(spacing: 12) {
                            IkonBulatLembut(ikon: "storefront.fill", ukuran: 44)
                            VStack(alignment: .leading, spacing: 1) {
                                Text("Outlet Pengambilan").font(SukaFont.jakarta(12, weight: .medium)).foregroundStyle(Color.sukaMuted)
                                Text(namaOutlet ?? "Suka Shawarma").font(SukaFont.jakarta(15, weight: .bold)).foregroundStyle(Color.sukaInk)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                        .accessibilityElement(children: .combine)
                        BarisRingkasan(label: "Estimasi Siap", nilai: config.estimasiSiap, warnaNilai: .sukaBrown)
                            .padding(.top, 14)
                        BarisRingkasan(label: "Metode Ambil", nilai: "Ambil Mandiri (Self-Pickup)", warnaNilai: .sukaGreen)
                            .padding(.top, 8)
                    }

                    // 5. Tips pengambilan
                    KartuPutih(padding: 14) {
                        HStack(alignment: .top, spacing: 12) {
                            IkonBulatLembut(ikon: "lightbulb.fill", ukuran: 36)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Tips Pengambilan di Outlet:").font(SukaFont.jakarta(13, weight: .bold)).foregroundStyle(Color.sukaInk)
                                Text("Kamu bisa langsung menuju counter khusus Online Pickup tanpa perlu ikut antrean kasir.")
                                    .font(SukaFont.jakarta(12, weight: .medium)).foregroundStyle(Color.sukaBody)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
            }

            BilahAksiBawah {
                TombolUtamaPenuh(teks: "Lihat Status Pesanan", aksi: onLihatStatus)
                TombolPilGarisSukses(teks: "Kembali ke Menu", aksi: onKembaliKeMenu)
            }
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .latarBilahStatus()
        .toolbar(.hidden, for: .navigationBar)
        .navigationBarBackButtonHidden()
        .onAppear {
            withAnimation(.spring(response: 0.45, dampingFraction: 0.55)) { tampil = true }
            UINotificationFeedbackGenerator().notificationOccurred(.success)
        }
    }
}

/// Tombol aksi kedua: pil bergaris cokelat 1,5pt, teks cokelat, tinggi 52pt.
private struct TombolPilGarisSukses: View {
    let teks: String
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            Text(teks)
                .font(SukaFont.jakarta(15, weight: .bold))
                .foregroundStyle(Color.sukaBrown)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
                .padding(.horizontal, 20)
                .frame(maxWidth: .infinity, minHeight: 52)
                .overlay(Capsule().stroke(Color.sukaBrown, lineWidth: 1.5))
                .contentShape(Capsule())
        }
        .buttonStyle(.mentul(0.97))
    }
}
