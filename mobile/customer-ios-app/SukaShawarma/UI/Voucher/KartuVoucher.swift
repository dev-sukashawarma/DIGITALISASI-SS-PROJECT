import SwiftUI

/// Padanan `ui/voucher/KartuVoucher.kt`: kartu voucher bergaya tiket kupon
/// (Redesign v2) — kartu putih bersudut 20 berbayangan hangat tanpa garis
/// tepi; potongan kiri SukaTint/SukaBrown berisi nilai (Rp5rb, 20%, Gratis)
/// dalam Lilita One, sobekan putus-putus, lalu nama, syarat, masa berlaku, dan
/// pil "Pakai" cokelat. Dipakai halaman Voucher dan pemilih voucher di
/// checkout supaya keduanya seragam.
struct KartuVoucher: View {
    let voucher: VoucherDto
    let onPakai: () -> Void

    private static let lebarPotongan: CGFloat = 96
    private static let jariLekuk: CGFloat = 9
    private static let latarPudar = Color(hex: 0xF1EBE6)

    var body: some View {
        let (nilai, sub) = nilaiKartu(voucher)
        let berlakuSampai = labelBerlakuSampai(voucher.selesai)
        let syarat = syaratTanpaTanggal(voucher.kalimatSyarat, berlakuSampai: berlakuSampai)
        let (latar, teks) = warnaPotongan
        let bentuk = BentukTiket(posisiLekuk: Self.lebarPotongan, jariLekuk: Self.jariLekuk, sudut: 20)

        HStack(spacing: 0) {
            VStack(spacing: 2) {
                Text(nilai).font(SukaFont.lilita(nilai.count > 6 ? 19 : 24))
                    .foregroundStyle(teks).lineLimit(1).minimumScaleFactor(0.7)
                if !sub.trimmingCharacters(in: .whitespaces).isEmpty {
                    Text(sub).font(SukaFont.jakarta(11, weight: .bold)).foregroundStyle(teks.opacity(0.9))
                        .lineLimit(2).multilineTextAlignment(.center)
                }
            }
            .padding(.horizontal, 8).padding(.vertical, 16)
            .frame(width: Self.lebarPotongan)
            .frame(maxHeight: .infinity)
            .background(latar)

            GarisSobek().frame(width: 1).padding(.vertical, 14)

            VStack(alignment: .leading, spacing: 3) {
                Text(voucher.nama).font(SukaFont.jakarta(15, weight: .bold)).foregroundStyle(Color.sukaInk).lineLimit(2)
                if !syarat.trimmingCharacters(in: .whitespaces).isEmpty {
                    Text(syarat).font(SukaFont.jakarta(12, weight: .medium)).foregroundStyle(Color.sukaMuted).lineLimit(2)
                }
                if let d = voucher.deskripsi, !d.trimmingCharacters(in: .whitespaces).isEmpty {
                    Text(d).font(SukaFont.jakarta(12)).foregroundStyle(Color.sukaBody).lineLimit(2)
                }
                HStack(spacing: 8) {
                    if let berlakuSampai {
                        Label(berlakuSampai, systemImage: "clock")
                            .font(SukaFont.jakarta(11, weight: .medium)).foregroundStyle(Color.sukaMuted).lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    if voucher.bolehDipakai {
                        // Pil cokelat 36pt berteks putih, area sentuh 44pt.
                        Button(action: onPakai) {
                            Text("Pakai").font(SukaFont.jakarta(13, weight: .bold)).foregroundStyle(.white)
                                .padding(.horizontal, 20).frame(height: 36)
                                .background(Capsule().fill(Color.sukaBrown).bayanganHangat(4))
                                .frame(minHeight: 44)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.mentul(0.92))
                        .accessibilityIdentifier("pakai-\(voucher.id)")
                    } else {
                        // Jaga tinggi baris sama dengan kartu yang punya tombol.
                        Color.clear.frame(width: 1, height: 44)
                    }
                }
                if !voucher.bolehDipakai, let alasan = voucher.alasan {
                    Text(alasan).font(SukaFont.jakarta(11, weight: .medium)).foregroundStyle(Color.sukaBody)
                        .padding(.horizontal, 10).padding(.vertical, 4)
                        .background(Color.sukaTint, in: Capsule())
                        .padding(.bottom, 4)
                }
            }
            .padding(.leading, 14).padding(.trailing, 12).padding(.top, 14).padding(.bottom, 10)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .fixedSize(horizontal: false, vertical: true)
        .background(Color.white)
        .clipShape(bentuk)
        // Bayangan hangat mengikuti siluet tiket (termasuk lekukannya).
        .bayanganHangat(6)
        .opacity(voucher.bolehDipakai ? 1 : 0.7)
        .accessibilityElement(children: .contain)
    }

    /// Teks di atas SukaBrown/SukaGreen selalu putih; di atas SukaTint cokelat/hijau.
    private var warnaPotongan: (Color, Color) {
        switch warnaKartu(voucher) {
        case .oranye: (.sukaTint, .sukaBrown)
        case .cokelat: (.sukaBrown, .white)
        case .hijau: (.sukaTint, .sukaGreen)
        case .pudar: (Self.latarPudar, .sukaMuted)
        }
    }
}

/// Garis putus-putus di antara potongan kiri dan isi kartu.
private struct GarisSobek: View {
    var body: some View {
        GeometryReader { g in
            Path { p in
                p.move(to: .zero)
                p.addLine(to: CGPoint(x: 0, y: g.size.height))
            }
            .stroke(Color.sukaBorder, style: StrokeStyle(lineWidth: 1.5, dash: [6, 4]))
        }
    }
}

/// Persegi bersudut bulat dengan dua lekukan setengah lingkaran di tepi atas
/// dan bawah, tepat di garis sobek — kesan tiket yang bisa dirobek.
private struct BentukTiket: Shape {
    let posisiLekuk: CGFloat
    let jariLekuk: CGFloat
    let sudut: CGFloat

    func path(in rect: CGRect) -> Path {
        let dasar = Path(roundedRect: rect, cornerRadius: sudut)
        var lekuk = Path()
        lekuk.addEllipse(in: CGRect(x: posisiLekuk - jariLekuk, y: -jariLekuk, width: jariLekuk * 2, height: jariLekuk * 2))
        lekuk.addEllipse(in: CGRect(x: posisiLekuk - jariLekuk, y: rect.height - jariLekuk,
                                    width: jariLekuk * 2, height: jariLekuk * 2))
        return dasar.subtracting(lekuk)
    }
}
