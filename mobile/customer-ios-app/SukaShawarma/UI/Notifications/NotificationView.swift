import SwiftUI

/// Padanan `NotificationScreen.kt` (Redesign v2): `PageBrandHeader` dengan aksi
/// "tandai semua dibaca" di kanan dan filter kategori di dalam kepala; tiap
/// notifikasi berupa kartu putih berikon lingkaran lembut. Yang belum dibaca
/// berlatar sedikit SukaTint dan bertitik cokelat.
struct NotificationView: View {
    @State var vm: NotificationViewModel
    let onBukaStatusPesanan: (String) -> Void
    let onBukaMenu: () -> Void
    let onKembali: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            PageBrandHeader(judul: "Notifikasi",
                            subjudul: vm.unreadCount > 0 ? "\(vm.unreadCount) belum dibaca" : "Kotak Masuk & Promo",
                            onKembali: onKembali) {
                // Slot kanan selalu ada (48pt) supaya judul tetap di tengah.
                if vm.unreadCount > 0 {
                    TombolIkonBundar(ikon: "checkmark.circle", keterangan: "Tandai semua dibaca") {
                        Task { await vm.tandaiSemuaDibaca() }
                    }
                }
            } bawah: {
                ScrollView(.horizontal) {
                    HStack(spacing: 8) {
                        ForEach(KategoriNotifikasi.allCases, id: \.self) { k in
                            HeaderChip(label: k.label, dipilih: vm.tab == k) { vm.tab = k }
                        }
                    }
                    .padding(.horizontal, 16).padding(.vertical, 2)
                }
                .scrollIndicators(.hidden)
            }
            isi.frame(maxHeight: .infinity)
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .task { await vm.muat() }
    }

    @ViewBuilder private var isi: some View {
        if vm.memuat {
            MemuatState()
        } else if let g = vm.galat, vm.semua.isEmpty {
            ErrorState(galat: g) { Task { await vm.muat() } }
        } else if vm.tampil.isEmpty {
            switch vm.tab {
            case .semua: NotifikasiKosong(judul: "Belum Ada Notifikasi",
                                          penjelasan: "Semua pembaruan status pesanan dan promosi spesial akan masuk ke sini.",
                                          onLihatMenu: onBukaMenu)
            case .pesanan: NotifikasiKosong(judul: "Tidak Ada Info Pesanan",
                                            penjelasan: "Notifikasi proses pembuatan dan siap ambil akan tampil saat kamu memesan.",
                                            onLihatMenu: onBukaMenu)
            case .promo: NotifikasiKosong(judul: "Belum Ada Promo Aktif",
                                          penjelasan: "Nantikan voucher diskon dan penawaran menarik berikutnya!",
                                          onLihatMenu: onBukaMenu)
            }
        } else {
            ScrollView {
                LazyVStack(spacing: 12) {
                    ForEach(vm.tampil) { n in
                        KartuNotifikasi(notif: n) {
                            Task { await vm.tandaiDibaca(n.id) }
                            if let id = n.orderId { onBukaStatusPesanan(id) } else if n.type == "promo" { onBukaMenu() }
                        }
                    }
                }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
            }
            .refreshable { await vm.muat() }
        }
    }
}

/// Kosong: ikon lonceng di lingkaran lembut besar, judul, dan pil "Lihat Menu".
private struct NotifikasiKosong: View {
    let judul: String
    let penjelasan: String
    let onLihatMenu: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            IkonBulatLembut(ikon: "bell", ukuran: 104)
            Text(judul)
                .font(SukaFont.jakarta(20, weight: .bold, relativeTo: .title2))
                .foregroundStyle(Color.sukaInk)
                .multilineTextAlignment(.center)
                .padding(.top, 20)
                .accessibilityAddTraits(.isHeader)
            Text(penjelasan)
                .font(SukaFont.jakarta(14, weight: .medium))
                .foregroundStyle(Color.sukaMuted)
                .multilineTextAlignment(.center)
                .padding(.top, 6)
            TombolUtamaPenuh(teks: "Lihat Menu", aksi: onLihatMenu)
                .frame(width: 220)
                .padding(.top, 24)
        }
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// Satu baris notifikasi: kartu bersudut 20 berbayangan hangat (gaya
/// `KartuPutih`), ikon sesuai jenis di lingkaran lembut, judul tebal, isi,
/// waktu muted, dan tautan kontekstual. Belum dibaca = latar sedikit SukaTint
/// + titik cokelat.
private struct KartuNotifikasi: View {
    let notif: NotificationDto
    let onKlik: () -> Void

    private var siap: Bool { notif.title.localizedCaseInsensitiveContains("Siap") }
    private var ikon: String {
        switch notif.type {
        case "order_status": siap ? "checkmark.circle.fill" : "fork.knife"
        case "reminder": "alarm.fill"
        case "promo": "tag.fill"
        default: "bell.fill"
        }
    }
    private var tautan: String? {
        if notif.orderId != nil { return "Lihat detail pesanan" }
        if notif.type == "promo" { return "Buka katalog menu" }
        return nil
    }

    var body: some View {
        Button(action: onKlik) {
            HStack(alignment: .top, spacing: 14) {
                IkonBulatLembut(ikon: ikon, ukuran: 44)
                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .center, spacing: 8) {
                        Text(notif.title)
                            .font(SukaFont.jakarta(14, weight: .bold))
                            .foregroundStyle(Color.sukaInk)
                            .lineLimit(2)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        if !notif.isRead {
                            Circle().fill(Color.sukaBrown).frame(width: 9, height: 9)
                                .accessibilityHidden(true)
                        }
                    }
                    Text(notif.body).font(SukaFont.jakarta(13)).foregroundStyle(Color.sukaBody)
                    if let w = formatWaktuPendek(notif.createdAt) {
                        Text(w).font(SukaFont.jakarta(11, weight: .medium)).foregroundStyle(Color.sukaMuted)
                    }
                    if let tautan {
                        HStack(spacing: 4) {
                            Text(tautan).font(SukaFont.jakarta(12, weight: .bold))
                            Image(systemName: "arrow.right").font(.system(size: 11, weight: .bold))
                                .accessibilityHidden(true)
                        }
                        .foregroundStyle(Color.sukaBrown)
                        .padding(.top, 2)
                    }
                }
                .multilineTextAlignment(.leading)
            }
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background {
                RoundedRectangle(cornerRadius: 20)
                    .fill(Color.white)
                    .overlay(RoundedRectangle(cornerRadius: 20).fill(Color.sukaTint.opacity(notif.isRead ? 0 : 0.7)))
            }
            .bayanganHangat(6)
            .contentShape(RoundedRectangle(cornerRadius: 20))
        }
        .buttonStyle(.mentul(0.98))
        .accessibilityHint(notif.isRead ? "" : "Belum dibaca")
    }
}

/// Padanan `NotificationSettingsDialog.kt` — sebagai lembar bawah (idiom iOS),
/// bersudut 28 dengan judul Lilita One dan sakelar bertema cokelat.
struct PengaturanNotifikasiSheet: View {
    @State var statusPesanan: Bool
    @State var promo: Bool
    let onSimpan: (Bool, Bool) -> Void
    @Environment(\.dismiss) private var tutup

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack(alignment: .center, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Pengaturan Notifikasi").font(SukaFont.lilita(20)).foregroundStyle(Color.sukaInk)
                        .accessibilityAddTraits(.isHeader)
                    Text("Kelola notifikasi yang ingin kamu terima")
                        .font(SukaFont.jakarta(12, weight: .medium)).foregroundStyle(Color.sukaMuted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                TombolIkonBundar(ikon: "xmark", keterangan: "Tutup", ukuran: 40) { tutup() }
            }
            baris(ikon: "bell.badge.fill", nilai: $statusPesanan,
                  judul: "Status Pesanan & Pengambilan",
                  sub: "Pemberitahuan saat pesanan sedang dibuat, siap diambil di kasir, dan pengingat.")
            Rectangle().fill(Color.sukaBorder.opacity(0.6)).frame(height: 1).padding(.leading, 52)
            baris(ikon: "percent", nilai: $promo,
                  judul: "Promo & Penawaran Spesial",
                  sub: "Diskon eksklusif, voucher reward, dan informasi menu musiman.")
            Spacer(minLength: 0)
            TombolUtamaPenuh(teks: "Simpan Perubahan") {
                onSimpan(statusPesanan, promo)
                tutup()
            }
        }
        .tint(Color.sukaBrown)
        .padding(.horizontal, 24).padding(.top, 24).padding(.bottom, 16)
        .presentationDetents([.medium])
        .presentationCornerRadius(28)
        .presentationBackground(Color.white)
    }

    private func baris(ikon: String, nilai: Binding<Bool>, judul: String, sub: String) -> some View {
        HStack(spacing: 12) {
            IkonBulatLembut(ikon: ikon, ukuran: 40)
            Toggle(isOn: nilai) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(judul).font(SukaFont.jakarta(14, weight: .bold)).foregroundStyle(Color.sukaInk)
                    Text(sub).font(SukaFont.jakarta(11)).foregroundStyle(Color.sukaMuted)
                }
            }
        }
    }
}
