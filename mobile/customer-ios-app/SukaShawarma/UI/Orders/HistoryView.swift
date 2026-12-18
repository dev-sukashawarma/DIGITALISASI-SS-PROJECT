import SwiftUI

/// Padanan `ui/orders/HistoryScreen.kt` — tab Pesanan.
struct HistoryView: View {
    @State var vm: HistoryViewModel
    let onBukaPesanan: (String) -> Void
    /// Avatar profil sudah dibuang dari kepala (Profil ada di navigasi bawah);
    /// `inisial` & `onBukaProfil` dipertahankan seperti Android, tak dipakai.
    var inisial = "?"
    let onBukaProfil: () -> Void
    let onMasuk: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            PageBrandHeader(judul: "Riwayat Pesanan", subjudul: "Pantau status & riwayat pesananmu") {
                TombolIkonBundar(ikon: "arrow.clockwise", keterangan: "Segarkan riwayat") {
                    Task { await vm.muat() }
                }
            } bawah: {
                // Filter menyatu di dalam kepala — sama seperti kategori di tab Menu.
                ScrollView(.horizontal) {
                    HStack(spacing: 8) {
                        ForEach(FilterRiwayat.allCases, id: \.self) { f in
                            HeaderChip(label: f.label, dipilih: vm.filter == f) { vm.filter = f }
                        }
                    }
                    .padding(.horizontal, 16).padding(.vertical, 2)
                }
                .scrollIndicators(.hidden)
            }
            isi.frame(maxHeight: .infinity)
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .task { await vm.muat() }
    }

    @ViewBuilder private var isi: some View {
        if vm.memuat {
            MemuatState()
        } else if case .sesiTidakSah? = vm.galat {
            // Padanan `GuestMasukGate` Android (AppNavigation.kt). Di iOS tamu
            // sampai ke sini lewat galat sesi, bukan gerbang di AppShell.
            // Tombol tidak menyebut Google: layar Masuk iOS juga punya
            // Sign in with Apple (sama seperti Profil).
            KeadaanPesanan(ikon: "list.bullet.rectangle.portrait",
                           judul: "Masuk untuk Melihat Pesanan",
                           penjelasan: "Riwayat pesanan dan status dapur tersimpan aman di akunmu.",
                           teksTombol: "Masuk Sekarang", aksi: onMasuk)
                .posisiKeadaanPesanan()
        } else if let g = vm.galat, vm.pesanan.isEmpty {
            KeadaanPesanan(ikon: "wifi.slash", judul: "Gagal memuat", penjelasan: pesanGalat(g),
                           teksTombol: "Coba lagi") { Task { await vm.muat() } }
                .posisiKeadaanPesanan()
        } else if vm.pesanan.isEmpty {
            KeadaanPesanan(ikon: "list.bullet.rectangle.portrait", judul: "Belum Ada Pesanan",
                           penjelasan: "Pesanan yang sudah kamu bayar akan muncul di sini.")
                .posisiKeadaanPesanan()
        } else if vm.tampil.isEmpty {
            KeadaanPesanan(ikon: "magnifyingglass", judul: "Tidak Ada Pesanan",
                           penjelasan: "Tidak ada pesanan untuk kategori filter ini.")
                .posisiKeadaanPesanan()
        } else {
            ScrollView {
                LazyVStack(spacing: 14) {
                    ForEach(vm.tampil) { p in
                        KartuRiwayat(pesanan: p, tampil: p.tampilan) { onBukaPesanan(p.id) }
                    }
                }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 96)
            }
            .refreshable { await vm.muat() }
        }
    }
}

extension View {
    /// Kartu keadaan di tengah ruang yang terlihat — bawahnya dikurangi
    /// tinggi bilah navigasi bawah supaya tidak tampak turun.
    fileprivate func posisiKeadaanPesanan() -> some View {
        padding(.horizontal, 20)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .padding(.bottom, 96)
    }
}

/// Padanan `KeadaanPesanan` (KomponenPesanan.kt): kartu keadaan kosong/galat/
/// gerbang masuk — ikon bulat lembut besar, judul Lilita, penjelasan, tombol
/// pil cokelat opsional. Dipakai juga oleh `OrderStatusView`.
struct KeadaanPesanan: View {
    /// Nama SF Symbol.
    let ikon: String
    let judul: String
    let penjelasan: String
    var teksTombol: String?
    var aksi: (() -> Void)?

    var body: some View {
        KartuPutih(padding: 24) {
            VStack(spacing: 0) {
                IkonBulatLembut(ikon: ikon, ukuran: 80)
                Text(judul)
                    .font(SukaFont.lilita(22))
                    .foregroundStyle(Color.sukaInk)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 16)
                    .accessibilityAddTraits(.isHeader)
                Text(penjelasan)
                    .font(SukaFont.jakarta(14, weight: .medium))
                    .foregroundStyle(Color.sukaMuted)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 8)
                if let teksTombol, let aksi {
                    TombolUtamaPenuh(teks: teksTombol, aksi: aksi)
                        .padding(.top, 20)
                }
            }
            .frame(maxWidth: .infinity)
        }
    }
}

/// Padanan `PilStatusPesanan` (KomponenPesanan.kt): pil status berwarna
/// lembut. Pesanan berjalan diberi penekanan — pil SukaBrown, teks putih,
/// titik berdenyut.
struct PilStatusPesanan: View {
    let tampil: TampilanStatus

    private var warna: (latar: Color, teks: Color) {
        if tampil.berjalan { return (.sukaBrown, .white) }
        if tampil.selesai { return (.sukaGreenSoft, .sukaGreen) }
        if tampil.dibatalkan || tampil.tidakDiproses { return (.sukaRedSoft, Color(hex: 0xB91C1C)) }
        // Menunggu pembayaran.
        return (.sukaTint, .sukaBrown)
    }

    var body: some View {
        HStack(spacing: 6) {
            if tampil.berjalan {
                Circle().fill(Color.white).frame(width: 7, height: 7)
                    .phaseAnimator([0.4, 1.0]) { v, a in v.opacity(a) } animation: { _ in .easeInOut(duration: 0.9) }
            }
            Text(tampil.judul)
                .font(SukaFont.jakarta(11, weight: .bold))
                .foregroundStyle(warna.teks)
                .lineLimit(1)
        }
        .padding(.horizontal, 10).padding(.vertical, 5)
        .background(warna.latar, in: Capsule())
    }
}

/// Satu pesanan di riwayat: kartu putih tanpa garis tepi. Pesanan berjalan
/// diberi penekanan — nomor besar, pil status cokelat, pil "Lihat status".
///
/// Ringkasan item ("2 item • nama…") belum bisa ditampilkan: `OrderDetailDto`
/// dari gateway tidak memuat daftar item. Penggantinya label pembayaran.
///
/// Teks "Pesanan #40" (selesai) dan "#43" (berjalan) dicari oleh
/// `PerjalananPelangganUITests` — jangan digabung jadi satu elemen.
private struct KartuRiwayat: View {
    let pesanan: OrderDetailDto
    let tampil: TampilanStatus
    let onKlik: () -> Void

    private var bayar: (teks: String, lunas: Bool) {
        labelPembayaran(statusDapur: pesanan.statusDapur, statusDraft: pesanan.status)
    }

    var body: some View {
        Button(action: onKlik) {
            KartuPutih {
                HStack(alignment: .top, spacing: 10) {
                    VStack(alignment: .leading, spacing: 2) {
                        if tampil.berjalan {
                            Text("Nomor pesanan")
                                .font(SukaFont.jakarta(11, weight: .semibold))
                                .foregroundStyle(Color.sukaMuted)
                            Text(pesanan.posOrderNumber.map { "#\($0)" } ?? "#SS")
                                .font(SukaFont.lilita(28))
                                .foregroundStyle(Color.sukaBrown)
                                .lineLimit(1)
                        } else {
                            Text(pesanan.posOrderNumber.map { "Pesanan #\($0)" } ?? "Pesanan")
                                .font(SukaFont.lilita(18))
                                .foregroundStyle(Color.sukaInk)
                                .lineLimit(1)
                        }
                        if let w = formatWaktuPendek(pesanan.createdAt) {
                            Text(w)
                                .font(SukaFont.jakarta(12, weight: .medium))
                                .foregroundStyle(Color.sukaMuted)
                        }
                    }
                    Spacer(minLength: 0)
                    PilStatusPesanan(tampil: tampil)
                }

                if let outlet = pesanan.outletName {
                    HStack(spacing: 12) {
                        IkonBulatLembut(ikon: "storefront.fill", ukuran: 40)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(outlet)
                                .font(SukaFont.jakarta(14, weight: .bold))
                                .foregroundStyle(Color.sukaInk)
                                .lineLimit(1)
                            Text("Ambil di outlet")
                                .font(SukaFont.jakarta(12))
                                .foregroundStyle(Color.sukaMuted)
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(.top, 14)
                }

                Rectangle().fill(Color.sukaTint).frame(height: 1).padding(.top, 14)

                HStack(spacing: 10) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(bayar.teks)
                            .font(SukaFont.jakarta(11, weight: .bold))
                            .foregroundStyle(bayar.lunas ? Color.sukaGreen : Color.sukaMuted)
                        Text(rupiah(pesanan.totalAmount))
                            .font(SukaFont.lilita(20))
                            .foregroundStyle(Color.sukaBrown)
                            .lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    if tampil.berjalan {
                        // Hanya tampilan: seluruh kartu sudah tombol.
                        HStack(spacing: 6) {
                            Text("Lihat status").font(SukaFont.jakarta(13, weight: .bold))
                            Image(systemName: "arrow.right").font(.system(size: 12, weight: .bold))
                        }
                        .foregroundStyle(.white)
                        .padding(.horizontal, 16)
                        .frame(minHeight: 40)
                        .background(Color.sukaBrown, in: Capsule())
                    } else {
                        Image(systemName: "chevron.right")
                            .font(.system(size: 13, weight: .bold))
                            .foregroundStyle(Color.sukaBrown)
                            .frame(width: 36, height: 36)
                            .background(Color.sukaTint, in: Circle())
                    }
                }
                .padding(.top, 12)
            }
            .multilineTextAlignment(.leading)
        }
        .buttonStyle(.mentul(0.98))
    }
}
