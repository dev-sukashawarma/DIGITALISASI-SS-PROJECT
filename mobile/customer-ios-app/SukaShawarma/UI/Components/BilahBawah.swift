import SwiftUI

/// Bilah putih melengkung yang menempel di bawah layar (tombol bayar, dst.) —
/// pola `bottomBar = { Surface(shape = RoundedCornerShape(top = 24.dp)) }` di Android.
struct BilahBawah<Isi: View>: View {
    @ViewBuilder var isi: () -> Isi

    var body: some View {
        isi()
            .dynamicTypeSize(...DynamicTypeSize.accessibility1)
            .padding(.horizontal, 20).padding(.vertical, 14)
            .frame(maxWidth: .infinity)
            .background {
                UnevenRoundedRectangle(topLeadingRadius: 24, topTrailingRadius: 24)
                    .fill(Color.white)
                    .overlay(UnevenRoundedRectangle(topLeadingRadius: 24, topTrailingRadius: 24)
                        .stroke(Color.sukaBorder.opacity(0.6), lineWidth: 1))
                    .shadow(color: .black.opacity(0.10), radius: 12, y: -3)
                    .ignoresSafeArea(edges: .bottom)
            }
    }
}

/// Tombol aksi utama di bilah bawah. Bawaan oranye berteks ink; `cokelat`
/// = SukaBrown berteks putih — Redesign v2 (Des 2026) untuk CTA alur pesan
/// ("Lanjut Pembayaran", "Bayar Sekarang"), sama dengan Android.
struct TombolAksi: View {
    let label: String
    var ikonKiri: String?
    var ikonKanan: String?
    var aktif = true
    var cokelat = false
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            HStack(spacing: 6) {
                if let ikonKiri { Image(systemName: ikonKiri).font(.system(size: 14, weight: .bold)) }
                Text(label).font(SukaFont.jakarta(13, weight: .bold))
                    .lineLimit(1).minimumScaleFactor(0.75)
                if let ikonKanan { Image(systemName: ikonKanan).font(.system(size: 14, weight: .bold)) }
            }
            .foregroundStyle(aktif ? (cokelat ? Color.white : Color.sukaInk) : Color(white: 0.35))
            .padding(.horizontal, 20).padding(.vertical, 14)
            .background {
                if aktif && cokelat {
                    Capsule().fill(Color.sukaBrown).bayanganHangat(6)
                } else if aktif {
                    Capsule().fill(SukaGradien.oranyePrimer)
                        .shadow(color: Color.sukaOrange.opacity(0.35), radius: 6, y: 2)
                } else {
                    Capsule().fill(Color(white: 0.88))
                }
            }
        }
        .buttonStyle(.mentul(0.94))
        .disabled(!aktif)
    }
}

/// Padanan `BarisRingkasan` (SukaUi.kt, Redesign v2 tahap 2): satu baris
/// label–nilai di kartu ringkasan — label muted 13 kiri, nilai tebal 13 kanan.
/// Baris total memakai `KotakTotal` (SukaUi.swift), bukan baris ini.
struct BarisRingkasan: View {
    let label: String
    let nilai: String
    var warnaLabel: Color = .sukaMuted
    var warnaNilai: Color = .sukaInk

    var body: some View {
        HStack(spacing: 12) {
            Text(label).font(SukaFont.jakarta(13))
                .foregroundStyle(warnaLabel)
            Spacer(minLength: 0)
            Text(nilai).font(SukaFont.jakarta(13, weight: .bold)).foregroundStyle(warnaNilai)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }
}

/// Alasan tombol pesan dikunci (jam tutup, tutup sementara) — tampil persis di
/// atas tombol. Menu/keranjang tetap bisa dilihat; hanya aksi pesan yang dikunci.
struct KeteranganOutletTutup: View {
    let teks: String?

    var body: some View {
        Text(teks ?? "Outlet sedang tidak menerima pesanan.")
            .font(SukaFont.jakarta(11, weight: .medium)).foregroundStyle(Color.sukaMuted)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityIdentifier("keterangan-outlet-tutup")
    }
}
