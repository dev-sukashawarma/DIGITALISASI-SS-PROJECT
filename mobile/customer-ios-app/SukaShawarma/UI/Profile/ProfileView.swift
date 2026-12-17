import SwiftUI

/// Padanan `ui/profile/ProfileScreen.kt` — tab Profil (Redesign v2, Des 2026):
/// kartu identitas, tiga ubin pintasan (Pesanan, Voucher, Notifikasi) saat
/// sudah masuk, grup "Akun" dan "Bantuan & Informasi", lalu tombol Keluar.
///
/// Bagian bantuan SELALU ada (sama dengan Android sejak 15 Okt): FAQ, Hubungi
/// CS (bila nomor diisi admin), dan Kebijakan Privasi / Syarat & Ketentuan —
/// jatuh ke halaman resmi gateway bila tautannya belum diisi.
///
/// Statistik "Pesanan Selesai / Outlet Pilihan" yang dulu khas iOS dibuang
/// bersama Android di Redesign v2: tempatnya kini ubin pintasan.
struct ProfileView: View {
    let sesi: SessionData?
    let notificationStore: NotificationStore
    let onSimpanPreferensi: (Bool, Bool) -> Void
    let onBukaInfoAkun: () -> Void
    let onBukaVoucher: () -> Void
    let onLihatRiwayat: () -> Void
    let onMasuk: () -> Void
    let onKeluar: () -> Void

    @Environment(\.configApp) private var config
    @Environment(\.openURL) private var bukaUrl
    @Environment(AppContainer.self) private var container
    @State private var tampilPengaturan = false
    @State private var tampilFaq = false
    @State private var konfirmasiKeluar = false

    var body: some View {
        VStack(spacing: 0) {
            PageBrandHeader(judul: "Profil")
            ScrollView {
                VStack(spacing: 16) {
                    kartuIdentitas.masukBertahap(0)

                    if sesi != nil {
                        HStack(spacing: 12) {
                            UbinPintas(ikon: "list.bullet.rectangle.portrait.fill", label: "Pesanan", aksi: onLihatRiwayat)
                            UbinPintas(ikon: "tag.fill", label: "Voucher", aksi: onBukaVoucher)
                            UbinPintas(ikon: "bell.fill", label: "Notifikasi") { tampilPengaturan = true }
                        }
                        .masukBertahap(1)

                        GrupMenu(judul: "Akun") {
                            ItemMenu(ikon: "person.fill", judul: "Informasi Akun",
                                     sub: "Ubah nama & nomor WhatsApp, hapus akun", aksi: onBukaInfoAkun)
                        }
                        .masukBertahap(2)
                    }

                    GrupMenu(judul: "Bantuan & Informasi") {
                        ItemMenu(ikon: "questionmark.circle.fill", judul: "Pusat Bantuan & FAQ",
                                 sub: "Pertanyaan seputar order & ambil pesanan") { tampilFaq = true }
                        ForEach(Array(tautanBantuan.enumerated()), id: \.offset) { _, t in
                            PemisahMenu()
                            ItemMenu(ikon: t.ikon, judul: t.judul, sub: t.sub) { bukaUrl(t.url) }
                        }
                    }
                    .masukBertahap(3)

                    if sesi != nil { tombolKeluar }

                    VStack(spacing: 2) {
                        Text("Suka Shawarma v\(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0")")
                            .font(SukaFont.jakarta(11, weight: .bold)).foregroundStyle(Color.sukaMuted)
                        Text("Besar dan Nikmat").font(SukaFont.jakarta(10)).foregroundStyle(Color.sukaMuted.opacity(0.7))
                    }
                    .frame(maxWidth: .infinity)
                }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
            }
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .sheet(isPresented: $tampilPengaturan) {
            let p = notificationStore.bacaPreferensi()
            PengaturanNotifikasiSheet(statusPesanan: p.statusPesanan, promo: p.promo, onSimpan: onSimpanPreferensi)
        }
        .sheet(isPresented: $tampilFaq) { FaqBantuanSheet() }
        .confirmationDialog("Keluar dari akun?", isPresented: $konfirmasiKeluar, titleVisibility: .visible) {
            Button("Keluar", role: .destructive, action: onKeluar)
        } message: {
            Text("Keranjang yang belum dibayar akan dikosongkan. Kamu tetap bisa melihat menu dan masuk lagi kapan saja.")
        }
    }

    /// Hubungi CS hanya bila nomor diisi admin (tombol mati terbaca rusak);
    /// Privasi & Syarat selalu ada, dengan halaman resmi gateway sebagai cadangan.
    private var tautanBantuan: [(ikon: String, judul: String, sub: String, url: URL)] {
        var hasil: [(ikon: String, judul: String, sub: String, url: URL)] = []
        if let wa = tautanWa(config.waCs, teks: "Halo CS Suka Shawarma") {
            hasil.append(("headphones", "Hubungi CS", "Chat lewat WhatsApp", wa))
        }
        let base = container.config.gatewayBaseURL
        hasil.append(("lock.shield.fill", "Kebijakan Privasi", "Keamanan data pelanggan Suka Shawarma",
                      urlKebijakanPrivasi(config.urlPrivasi, baseURL: base)))
        hasil.append(("doc.text.fill", "Syarat & Ketentuan", "Ketentuan pemesanan & pengambilan",
                      urlSyaratKetentuan(config.urlSyarat, baseURL: base)))
        return hasil
    }

    // MARK: - Kartu identitas

    private var kartuIdentitas: some View {
        KartuPutih(padding: 18) {
            if let sesi {
                // Sudah masuk: seluruh baris membuka Informasi Akun.
                Button(action: onBukaInfoAkun) { barisIdentitas(sesi) }
                    .buttonStyle(.mentul(0.98))
                    .accessibilityHint("Ubah informasi akun")
                if InformasiAkun.teksAtauNil(sesi.telepon) == nil {
                    Text("Nomor HP belum ditambahkan. Tidak wajib untuk memesan; nanti diperlukan saat program referral dibuka.")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaInk)
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.sukaTint, in: RoundedRectangle(cornerRadius: 12))
                        .padding(.top, 12)
                }
            } else {
                barisIdentitas(nil)
                Text("Masuk untuk melihat riwayat pesanan, klaim voucher, dan mempercepat pembayaran.")
                    .font(SukaFont.jakarta(13))
                    .foregroundStyle(Color.sukaInk)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 14)
                // Android: "Masuk dengan Google" (satu-satunya cara masuk di sana).
                // iOS membuka layar Masuk yang juga punya Sign in with Apple, jadi
                // labelnya tidak menyebut Google.
                TombolUtamaPenuh(teks: "Masuk Sekarang", aksi: onMasuk)
                    .padding(.top, 14)
            }
        }
    }

    private func barisIdentitas(_ s: SessionData?) -> some View {
        HStack(spacing: 14) {
            ZStack {
                Circle().fill(s != nil ? Color.sukaBrown : Color.sukaTint)
                if let s {
                    Text(inisialNama(s.nama, email: s.email))
                        .font(SukaFont.lilita(24))
                        .foregroundStyle(.white)
                } else {
                    Image(systemName: "person.fill")
                        .font(.system(size: 28))
                        .foregroundStyle(Color.sukaBrown)
                }
            }
            .frame(width: 64, height: 64)
            .bayanganHangat(6)
            .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 2) {
                Text(s.map { InformasiAkun.teksAtauNil($0.nama) ?? "Pelanggan Suka" } ?? "Hai, Tamu!")
                    .font(SukaFont.jakarta(18, weight: .bold, relativeTo: .title3))
                    .foregroundStyle(Color.sukaInk)
                    .lineLimit(1)
                Text(s == nil ? "Belum masuk" : (s?.email ?? "Belum ada email"))
                    .font(SukaFont.jakarta(13))
                    .foregroundStyle(Color.sukaMuted)
                    .lineLimit(1)
                if let tel = InformasiAkun.teksAtauNil(s?.telepon) {
                    HStack(spacing: 6) {
                        Image(systemName: "phone.fill").font(.system(size: 12)).accessibilityHidden(true)
                        Text(ProfilForm.untukIsian(tel)).font(SukaFont.jakarta(12, weight: .bold))
                    }
                    .foregroundStyle(Color.sukaGreen)
                    .padding(.top, 2)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            if s != nil {
                Image(systemName: "chevron.right")
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(Color.sukaMuted)
                    .accessibilityHidden(true)
            }
        }
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    // MARK: - Keluar

    private var tombolKeluar: some View {
        Button { konfirmasiKeluar = true } label: {
            HStack(spacing: 8) {
                Image(systemName: "rectangle.portrait.and.arrow.right").font(.system(size: 16, weight: .semibold))
                Text("Keluar dari Akun").font(SukaFont.jakarta(14, weight: .bold))
            }
            .foregroundStyle(Color(hex: 0xDC2626))
            .frame(maxWidth: .infinity, minHeight: 52)
            .background(Color.white, in: Capsule())
            .overlay(Capsule().stroke(Color(hex: 0xFCA5A5), lineWidth: 1.5))
            .contentShape(Capsule())
        }
        .buttonStyle(.mentul(0.97))
        .accessibilityIdentifier("tombol-keluar")
    }
}

/// Isi "Pusat Bantuan & FAQ" — teks sama dengan `FaqBantuanDialog` Android.
let faqBantuan: [(tanya: String, jawab: String)] = [
    ("1. Bagaimana cara mengambil pesanan?",
     "Pilih outlet terdekat, pesan & bayar dengan QRIS, lalu tunjukkan Nomor Antrean di layar Status Pesanan kepada kasir saat status berubah menjadi Siap Diambil."),
    ("2. Berapa lama batas waktu pembayaran QRIS?",
     "Kode QRIS berlaku selama 15 menit sejak pesanan dibuat. Setelah membayar, status akan terverifikasi otomatis tanpa perlu kirim bukti transfer."),
    ("3. Bisakah saya mengubah atau menghapus akun?",
     "Buka menu Informasi Akun untuk mengubah Nama/No WhatsApp atau menghapus akun beserta data pribadimu secara permanen."),
]

/// Padanan `FaqBantuanDialog` (AlertDialog Android). Lembar, bukan `.alert`:
/// alert iOS tak bisa memuat judul-jawaban berformat yang bisa digulir.
private struct FaqBantuanSheet: View {
    @Environment(\.dismiss) private var tutup

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Pusat Bantuan & FAQ").font(SukaFont.jakarta(18, weight: .bold)).foregroundStyle(Color.sukaBrown)
                .accessibilityAddTraits(.isHeader)
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    ForEach(Array(faqBantuan.enumerated()), id: \.offset) { _, f in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(f.tanya).font(SukaFont.jakarta(13, weight: .bold)).foregroundStyle(Color.sukaInk)
                            Text(f.jawab).font(SukaFont.jakarta(12)).foregroundStyle(Color.sukaMuted)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
            }
            TombolUtama(label: "Mengerti") { tutup() }
        }
        .padding(24)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .background(Color.white.ignoresSafeArea())
    }
}

/// Padanan `UbinPintas`: ubin pintasan sama lebar — ikon di lingkaran lembut + label.
private struct UbinPintas: View {
    /// Nama SF Symbol.
    let ikon: String
    let label: String
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            VStack(spacing: 8) {
                IkonBulatLembut(ikon: ikon, ukuran: 44)
                Text(label)
                    .font(SukaFont.jakarta(13, weight: .bold))
                    .foregroundStyle(Color.sukaInk)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            .padding(.vertical, 16)
            .frame(maxWidth: .infinity)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
            .bayanganHangat(6)
            .contentShape(RoundedRectangle(cornerRadius: 20))
        }
        .buttonStyle(.mentul(0.95))
        .accessibilityLabel(label)
        .accessibilityIdentifier("pintasan-\(label)")
    }
}

/// Padanan `GrupMenu`: judul grup 16 tebal di atas kartu putih berisi baris menu.
private struct GrupMenu<Isi: View>: View {
    let judul: String
    @ViewBuilder var isi: () -> Isi

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(judul)
                .font(SukaFont.jakarta(16, weight: .bold, relativeTo: .headline))
                .foregroundStyle(Color.sukaInk)
                .padding(.leading, 4)
                .accessibilityAddTraits(.isHeader)
            KartuPutih(padding: 0) { isi() }
        }
    }
}

/// Garis pemisah antar-baris menu, menjorok 68pt (sejajar teks, melewati ikon).
private struct PemisahMenu: View {
    var body: some View {
        Rectangle()
            .fill(Color.sukaBorder.opacity(0.5))
            .frame(height: 1)
            .padding(.leading, 68).padding(.trailing, 16)
    }
}

/// Padanan `ProfileMenuItem`.
private struct ItemMenu: View {
    let ikon: String
    let judul: String
    let sub: String
    let aksi: () -> Void

    var body: some View {
        Button(action: aksi) {
            HStack(spacing: 12) {
                IkonBulatLembut(ikon: ikon, ukuran: 40)
                VStack(alignment: .leading, spacing: 1) {
                    Text(judul).font(SukaFont.jakarta(14, weight: .bold)).foregroundStyle(Color.sukaInk)
                    Text(sub).font(SukaFont.jakarta(12)).foregroundStyle(Color.sukaMuted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .multilineTextAlignment(.leading)
                Image(systemName: "chevron.right")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(Color.sukaMuted)
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, 16).padding(.vertical, 14)
            .contentShape(Rectangle())
        }
        .buttonStyle(.mentul(0.98))
        .accessibilityIdentifier("menu-\(judul)")
    }
}
