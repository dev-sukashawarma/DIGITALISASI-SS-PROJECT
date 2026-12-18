import SwiftUI

/// Padanan `ui/orders/OrderStatusScreen.kt`: status dapur langsung + nomor kasir.
struct OrderStatusView: View {
    @State var vm: OrderStatusViewModel
    let onKembali: () -> Void
    @Environment(\.configApp) private var config

    var body: some View {
        VStack(spacing: 0) {
            PageBrandHeader(judul: "Status Pesanan", subjudul: "Ambil Mandiri di Outlet", onKembali: onKembali) {
                TombolIkonBundar(ikon: "arrow.clockwise", keterangan: "Muat ulang") {
                    Task { await vm.ambil() }
                }
            }
            isi.frame(maxHeight: .infinity)
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .latarBilahStatus()
        .toolbar(.hidden, for: .navigationBar)
        .task { await vm.pantau() }
    }

    @ViewBuilder private var isi: some View {
        if vm.memuat && vm.pesanan == nil {
            MemuatState()
        } else if let p = vm.pesanan {
            konten(p, p.tampilan)
        } else if let g = vm.galat {
            KeadaanPesanan(ikon: "wifi.slash", judul: "Gagal memuat", penjelasan: pesanGalat(g),
                           teksTombol: "Coba lagi") { Task { await vm.ambil() } }
                .padding(.horizontal, 20)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private func judulBesar(_ t: TampilanStatus) -> String {
        switch t.tahap {
        case .diterima: "Pesanan Diterima!"
        case .dibuat: "Shawarma Kamu Sedang Dibuat!"
        case .siap: t.selesai ? "Pesanan Sudah Diambil" : "Pesanan Siap Diambil!"
        case nil: t.judul
        }
    }

    private func estimasi(_ t: TampilanStatus) -> String {
        switch t.tahap {
        case .diterima: "Estimasi Siap: ~\(config.estimasiSiap)"
        case .dibuat: "Estimasi Siap: ~5-10 mnt"
        case .siap: t.selesai ? "Selesai" : "Siap Diambil Sekarang!"
        case nil: "Menunggu"
        }
    }

    private func konten(_ p: OrderDetailDto, _ t: TampilanStatus) -> some View {
        let siap = t.tahap == .siap && !t.selesai
        return ScrollView {
            VStack(spacing: 14) {
                kartuUtama(p, t, siap: siap)

                if !t.dibatalkan && !t.tidakDiproses {
                    KartuTahapan(tampil: t)
                }

                kartuAmbil(p)

                kartuRincian(p, t)

                // Pesanan dibatalkan: jalur tanya pengembalian dana ke CS.
                if t.dibatalkan, let tautan = tautanWa(config.waCs, teks:
                    "Pesanan #\(p.posOrderNumber.map(String.init) ?? "-") dibatalkan, saya ingin menanyakan pengembalian dana.") {
                    Link(destination: tautan) {
                        Label("Hubungi CS", systemImage: "headphones")
                            .font(SukaFont.jakarta(15, weight: .bold)).foregroundStyle(Color.sukaBrown)
                            .frame(maxWidth: .infinity, minHeight: 52)
                            .overlay(Capsule().stroke(Color.sukaBrown, lineWidth: 1.5))
                            .contentShape(Capsule())
                    }
                    .buttonStyle(.mentul(0.98))
                    .accessibilityIdentifier("tombol-hubungi-cs")
                }
            }
            .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
        }
        .refreshable { await vm.ambil() }
    }

    /// Kartu besar: nomor pesanan kasir, status saat ini, penjelasan, dan pil
    /// estimasi. Siap diambil = penekanan SukaGreen.
    private func kartuUtama(_ p: OrderDetailDto, _ t: TampilanStatus, siap: Bool) -> some View {
        KartuPutih(padding: 20) {
            VStack(spacing: 0) {
                // "Live dari dapur" hanya untuk pesanan yang sudah masuk dapur & masih berjalan.
                if t.berjalan {
                    HStack(spacing: 6) {
                        Circle().fill(siap ? Color.sukaGreen : Color.sukaBrown).frame(width: 7, height: 7)
                            .phaseAnimator([0.4, 1.0]) { v, a in v.opacity(a) } animation: { _ in .easeInOut(duration: 0.8) }
                        Text("LIVE DARI DAPUR")
                            .font(SukaFont.jakarta(10, weight: .bold)).tracking(0.6)
                            .foregroundStyle(siap ? Color.sukaGreen : Color.sukaBrown)
                    }
                    .padding(.horizontal, 12).padding(.vertical, 5)
                    .background(siap ? Color.sukaGreenSoft : Color.sukaTint, in: Capsule())
                    .padding(.bottom, 14)
                }

                // Nomor pesanan kasir — yang disebut pelanggan di depan kasir.
                VStack(spacing: 0) {
                    Text("NOMOR PESANAN KASIR")
                        .font(SukaFont.jakarta(10, weight: .bold)).tracking(1.0)
                        .foregroundStyle(siap ? Color.sukaGreen : Color.sukaMuted)
                    Text(p.posOrderNumber.map { "#\($0)" } ?? "#-")
                        .font(SukaFont.lilita(48)).tracking(1)
                        .foregroundStyle(siap ? Color.sukaGreen : Color.sukaBrown)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                .padding(.vertical, 14).padding(.horizontal, 12)
                .frame(maxWidth: .infinity)
                .background(siap ? Color.sukaGreenSoft : Color.sukaTint, in: RoundedRectangle(cornerRadius: 16))
                .accessibilityElement(children: .combine)

                Text(judulBesar(t))
                    .font(SukaFont.lilita(22))
                    .foregroundStyle(siap ? Color.sukaGreen : t.dibatalkan ? Color.sukaMerah : Color.sukaInk)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("judul-status")
                    .padding(.top, 16)
                Text(t.penjelasan)
                    .font(SukaFont.jakarta(13, weight: .medium))
                    .foregroundStyle(Color.sukaMuted)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 6)

                if !t.dibatalkan && !t.tidakDiproses {
                    HStack(spacing: 6) {
                        Image(systemName: siap || t.selesai ? "checkmark.circle.fill" : "clock")
                            .font(.system(size: 14, weight: .bold))
                        Text(estimasi(t)).font(SukaFont.jakarta(12, weight: .bold))
                    }
                    .foregroundStyle(siap ? Color.white : Color.sukaBrown)
                    .padding(.horizontal, 14).padding(.vertical, 8)
                    .background(siap ? Color.sukaGreen : Color.sukaTint, in: Capsule())
                    .accessibilityElement(children: .combine)
                    .padding(.top, 14)
                }
            }
            .frame(maxWidth: .infinity)
        }
    }

    private func kartuAmbil(_ p: OrderDetailDto) -> some View {
        KartuPutih {
            JudulKartu("Ambil di Outlet")
            HStack(spacing: 12) {
                IkonBulatLembut(ikon: "storefront.fill", ukuran: 44)
                VStack(alignment: .leading, spacing: 1) {
                    Text(p.outletName ?? "Outlet pilihanmu")
                        .font(SukaFont.jakarta(15, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(2)
                    Text("Sebutkan nomor pesananmu di kasir")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaMuted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .accessibilityElement(children: .combine)
            .padding(.top, 12)
        }
    }

    private func kartuRincian(_ p: OrderDetailDto, _ t: TampilanStatus) -> some View {
        let bayar = labelPembayaran(statusDapur: p.statusDapur, statusDraft: p.status)
        return KartuPutih {
            JudulKartu("Rincian Pesanan")
            VStack(spacing: 10) {
                BarisRingkasan(label: "Nomor pesanan", nilai: p.posOrderNumber.map { "#\($0)" } ?? "-")
                if let w = formatWaktuPendek(p.createdAt) {
                    BarisRingkasan(label: "Waktu pesan", nilai: w)
                }
                BarisRingkasan(label: "Status", nilai: t.judul)
                BarisRingkasan(label: "Pembayaran", nilai: bayar.teks,
                               warnaNilai: bayar.lunas ? .sukaGreen : .sukaMuted)
            }
            .padding(.top, 12)
            KotakTotal(label: "Total Pembayaran", nilai: rupiah(p.totalAmount))
                .padding(.top, 14)
        }
    }
}

/// Abu-abu hangat untuk tahap yang belum tercapai (lingkaran & garis).
private let abuTahap = Color(hex: 0xEDE6DF)

/// Satu tahap di garis waktu. Datanya tetap dari `TahapPesanan` & `tahapTercapai`.
private struct LangkahTahap {
    let tahap: TahapPesanan
    let judul: String
    let keterangan: String
    /// Nama SF Symbol.
    let ikon: String

    static var semua: [LangkahTahap] {
        [
            LangkahTahap(tahap: .diterima, judul: "Pesanan Diterima",
                         keterangan: "Kasir telah menerima & memvalidasi pesananmu",
                         ikon: "list.bullet.rectangle.portrait"),
            LangkahTahap(tahap: .dibuat, judul: "Sedang Dimasak",
                         keterangan: "Dapur sedang memanggang ayam & menggulung segar",
                         ikon: "fork.knife"),
            LangkahTahap(tahap: .siap, judul: "Siap Diambil",
                         keterangan: "Langsung menuju counter Online Pickup tanpa antre",
                         ikon: "bag.fill"),
        ]
    }
}

/// Kartu "Tahapan Pesanan": garis waktu horizontal + keterangan tahap aktif.
private struct KartuTahapan: View {
    let tampil: TampilanStatus

    private var langkahAktif: LangkahTahap? {
        tampil.selesai ? nil : LangkahTahap.semua.first { $0.tahap == tampil.tahap }
    }

    var body: some View {
        KartuPutih {
            JudulKartu("Tahapan Pesanan")
            HStack(alignment: .top, spacing: 0) {
                ForEach(0..<LangkahTahap.semua.count, id: \.self) { i in
                    LangkahTahapView(indeks: i, tampil: tampil)
                }
            }
            .padding(.top, 16)
            if let aktif = langkahAktif {
                HStack(spacing: 10) {
                    Image(systemName: aktif.ikon)
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(Color.sukaBrown)
                    Text(aktif.keterangan)
                        .font(SukaFont.jakarta(12, weight: .medium))
                        .foregroundStyle(Color.sukaInk)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 14).padding(.vertical, 12)
                .frame(maxWidth: .infinity)
                .background(Color.sukaTint, in: RoundedRectangle(cornerRadius: 14))
                .accessibilityElement(children: .combine)
                .padding(.top, 14)
            }
        }
    }
}

/// Satu lingkaran tahap: lewat = cokelat bercentang, aktif = cokelat bercincin,
/// belum = abu. Garis di kiri/kanan menyambung ke tahap tetangga.
private struct LangkahTahapView: View {
    let indeks: Int
    let tampil: TampilanStatus

    private var langkah: LangkahTahap { LangkahTahap.semua[indeks] }
    private var aktif: Bool { tampil.tahap == langkah.tahap && !tampil.selesai }
    private var tercapai: Bool { tahapTercapai(tampil.tahap, langkah.tahap) }
    private var lewat: Bool { tercapai && !aktif }
    private var terakhir: Bool { indeks == LangkahTahap.semua.count - 1 }

    /// Segmen yang MENUJU tahap ke-`i` berwarna cokelat bila tahap itu tercapai.
    private func warnaSegmen(_ i: Int) -> Color {
        tahapTercapai(tampil.tahap, LangkahTahap.semua[i].tahap) ? Color.sukaBrown : abuTahap
    }

    var body: some View {
        VStack(spacing: 8) {
            ZStack {
                HStack(spacing: 0) {
                    Rectangle().fill(indeks == 0 ? Color.clear : warnaSegmen(indeks)).frame(height: 3)
                    Color.clear.frame(width: 40, height: 3)
                    Rectangle().fill(terakhir ? Color.clear : warnaSegmen(indeks + 1)).frame(height: 3)
                }
                if aktif {
                    Circle().fill(Color.sukaBrown.opacity(0.16)).frame(width: 52, height: 52)
                }
                Image(systemName: lewat ? "checkmark" : langkah.ikon)
                    .font(.system(size: 17, weight: .bold))
                    .foregroundStyle(tercapai ? Color.white : Color.sukaMuted)
                    .frame(width: 40, height: 40)
                    .background(tercapai ? Color.sukaBrown : abuTahap, in: Circle())
            }
            .frame(height: 52)
            Text(langkah.judul)
                .font(SukaFont.jakarta(12, weight: tercapai ? .bold : .medium))
                .foregroundStyle(tercapai ? Color.sukaInk : Color.sukaMuted)
                .multilineTextAlignment(.center)
                .lineLimit(2, reservesSpace: true)
                .padding(.horizontal, 4)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
        .accessibilityValue(lewat ? "selesai" : aktif ? "sedang berjalan" : "belum")
    }
}
