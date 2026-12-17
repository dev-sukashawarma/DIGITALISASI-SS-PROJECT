import SwiftUI

/// Padanan `MenuCard.kt`: satu baris menu di katalog. Menu habis tetap tampil
/// (diredupkan + label "Habis"), tidak disembunyikan.
struct MenuCard: View {
    let item: MenuItemDto
    let onKlik: (MenuItemDto) -> Void

    var body: some View {
        Button { onKlik(item) } label: {
            HStack(spacing: 14) {
                ZStack(alignment: .bottom) {
                    GambarJarak(url: item.imageUrl, ikonCadangan: "fork.knife")
                        .frame(width: 92, height: 92)
                        .clipShape(RoundedRectangle(cornerRadius: 16))

                    if !item.isAvailable {
                        Text("Habis")
                            .font(SukaFont.jakarta(10, weight: .bold))
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 3)
                            .background(Color.black.opacity(0.7))
                            .clipShape(UnevenRoundedRectangle(bottomLeadingRadius: 16, bottomTrailingRadius: 16))
                    }
                }
                .frame(width: 92, height: 92)

                VStack(alignment: .leading, spacing: 3) {
                    Text(item.name)
                        .font(SukaFont.jakarta(15, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)

                    if let d = item.description, !d.trimmingCharacters(in: .whitespaces).isEmpty {
                        Text(d)
                            .font(SukaFont.jakarta(12))
                            .foregroundStyle(Color.sukaMuted)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                    }

                    Spacer(minLength: 2)

                    HStack {
                        Text(rupiah(item.price))
                            .font(SukaFont.lilita(17))
                            .foregroundStyle(Color.sukaInk)
                        Spacer()
                        if item.isAvailable {
                            // Tampilan saja: seluruh kartu adalah tombolnya
                            // (aksinya sama), jadi keduanya membal bersama.
                            TombolTambahBundar()
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(12)
            .opacity(item.isAvailable ? 1 : 0.55)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
            .bayanganHangat(6)
        }
        .buttonStyle(.mentul(0.97))
        .disabled(!item.isAvailable)
        .accessibilityIdentifier("kartu-menu")
        .accessibilityLabel("\(item.name), \(rupiah(item.price))\(item.isAvailable ? "" : ", habis")")
    }
}
