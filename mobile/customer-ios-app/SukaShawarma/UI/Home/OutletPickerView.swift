import SwiftUI

/// Padanan `OutletPickerScreen.kt`. Tampil sebagai lembar layar penuh.
///
/// Urutan & jarak dari lokasi pelanggan (bila diizinkan); tanpa izin daftar
/// jatuh ke A-Z. Jam buka tidak ditampilkan di kartu — status "Buka/Tutup"
/// datang dari gateway (`bisa_pesan`/`pesan_status`).
struct OutletPickerView: View {
    @State var vm: OutletPickerViewModel
    /// Outlet yang sedang dipakai pelanggan; hanya kartunya yang diberi centang.
    var terpilihId: String?
    let onPilih: (OutletDto) -> Void
    let onTutup: () -> Void

    @Environment(\.scenePhase) private var fase
    @Environment(\.openURL) private var bukaUrl

    var body: some View {
        VStack(spacing: 0) {
            kepala
            VStack(spacing: 0) {
                bannerLokasi
                HStack {
                    Text(vm.posisi != nil ? "OUTLET TERDEKAT" : "SEMUA OUTLET").font(SukaFont.jakarta(12, weight: .bold)).tracking(0.6).foregroundStyle(Color.sukaInk)
                    Spacer()
                    Text("\(vm.tampil.count) Outlet").font(SukaFont.jakarta(12, weight: .medium)).foregroundStyle(Color.sukaMuted)
                }
                .padding(.horizontal, 20).padding(.top, 6).padding(.bottom, 2)

                daftar.frame(maxHeight: .infinity)
            }
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .latarBilahStatus()
        .task { await vm.muat() }
        .task { await vm.mulaiLokasi() }
        .onChange(of: fase) { _, baru in
            if baru == .active { Task { await vm.cekIzinUlang() } }
        }
    }

    private func mintaLokasi() {
        Task {
            // Ditolak permanen: dialog sistem tak akan muncul lagi, satu-satunya
            // jalan adalah halaman izin aplikasi di Pengaturan.
            if await vm.mintaLokasi(), let url = URL(string: UIApplication.openSettingsURLString) {
                bukaUrl(url)
            }
        }
    }

    /// Kepala: tombol tutup bundar kiri, judul Lilita + subjudul di tengah,
    /// tombol lokasi bundar kanan, lalu kolom cari pil putih. Sengaja tidak
    /// memakai `PageBrandHeader`: tombol kirinya "Tutup" (X), bukan "Kembali".
    private var kepala: some View {
        VStack(spacing: 10) {
            HStack(spacing: 0) {
                TombolIkonBundar(ikon: "xmark", keterangan: "Tutup", aksi: onTutup)
                VStack(spacing: 0) {
                    Text("Pilih Outlet")
                        .font(SukaFont.lilita(20))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(1)
                        .accessibilityAddTraits(.isHeader)
                    Text("Khusus Ambil Sendiri (Self-Pickup)")
                        .font(SukaFont.jakarta(12, weight: .medium))
                        .foregroundStyle(Color.sukaMuted)
                        .lineLimit(1)
                }
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.horizontal, 8)
                TombolIkonBundar(ikon: "location.fill", keterangan: "Gunakan lokasiku", aksi: { mintaLokasi() })
            }
            .padding(.horizontal, 8)

            // Kolom cari pil putih ber-bayangan hangat, tanpa garis tepi.
            HStack(spacing: 10) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(Color.sukaInk)
                    .accessibilityHidden(true)
                TextField("", text: $vm.kueri,
                          prompt: Text("Cari outlet, nama jalan, atau area...").foregroundStyle(Color.sukaMuted))
                    .font(SukaFont.jakarta(14)).foregroundStyle(Color.sukaInk).autocorrectionDisabled()
                    .tint(Color.sukaBrown)
                if !vm.kueri.isEmpty {
                    Button { vm.kueri = "" } label: {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 17))
                            .foregroundStyle(Color.sukaMuted)
                            .frame(width: 44, height: 44)
                            .contentShape(Rectangle())
                    }
                    .accessibilityLabel("Hapus pencarian")
                }
            }
            .padding(.leading, 18).padding(.trailing, vm.kueri.isEmpty ? 18 : 4)
            .frame(minHeight: 52)
            .background(Color.white, in: Capsule())
            .bayanganHangat(6)
            .padding(.horizontal, 16)
        }
        .padding(.top, 6).padding(.bottom, 10)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .background(Color.sukaCream.ignoresSafeArea(edges: .top))
    }

    /// Spanduk lokasi: kartu SukaTint, ikon bulat lembut di cincin putih
    /// (lingkaran SukaTint polos tak terlihat di atas kartu SukaTint), status,
    /// dan tombol pil cokelat. Area sentuh tombol 44pt walau pil terlihat 36pt.
    private var bannerLokasi: some View {
        HStack(spacing: 12) {
            IkonBulatLembut(ikon: "location.fill", ukuran: 40)
                .frame(width: 48, height: 48)
                .background(Color.white, in: Circle())
            VStack(alignment: .leading, spacing: 1) {
                Text("LOKASIMU SAAT INI").font(SukaFont.jakarta(10, weight: .bold)).tracking(0.6)
                    .foregroundStyle(Color.sukaMuted)
                Text(teksStatusLokasi).font(SukaFont.jakarta(13, weight: .bold)).foregroundStyle(Color.sukaInk)
                    .lineLimit(2)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Button(action: mintaLokasi) {
                Text(labelTombolLokasi).font(SukaFont.jakarta(13, weight: .bold)).foregroundStyle(.white)
                    .lineLimit(1)
                    .padding(.horizontal, 16)
                    .frame(height: 36)
                    .background(Color.sukaBrown, in: Capsule())
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.mentul(0.94))
        }
        .padding(.leading, 12).padding(.trailing, 8).padding(.vertical, 6)
        .background(Color.sukaTint, in: RoundedRectangle(cornerRadius: 20))
        .padding(.horizontal, 16).padding(.vertical, 8)
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }

    private var teksStatusLokasi: String {
        switch vm.statusLokasi {
        case .mencari: "Mencari lokasimu…"
        case .aktif: "Aktif • urut dari yang terdekat"
        case .tanpaIzin: "Belum diizinkan"
        case .tidakTersedia: "Tidak terdeteksi • nyalakan lokasi"
        }
    }

    private var labelTombolLokasi: String {
        switch vm.statusLokasi {
        case .tanpaIzin: "Izinkan"
        case .tidakTersedia: "Coba lagi"
        default: "Perbarui"
        }
    }

    @ViewBuilder private var daftar: some View {
        if vm.memuat {
            MemuatState().frame(maxHeight: .infinity)
        } else if let galat = vm.galat {
            ErrorState(galat: galat) { Task { await vm.muat() } }.frame(maxHeight: .infinity)
        } else if vm.tampil.isEmpty && !vm.kueri.trimmingCharacters(in: .whitespaces).isEmpty {
            EmptyState(judul: "Tidak Ditemukan", penjelasan: "Tidak ada outlet yang cocok dengan \"\(vm.kueri)\".")
                .frame(maxHeight: .infinity)
        } else if vm.tampil.isEmpty {
            EmptyState(judul: "Belum Ada Outlet", penjelasan: "Pemesanan lewat aplikasi belum dibuka di outlet mana pun.")
                .frame(maxHeight: .infinity)
        } else {
            ScrollViewReader { proksi in
                ScrollView {
                    LazyVStack(spacing: 12) {
                        ForEach(vm.tampil) { o in
                            KartuOutlet(outlet: o, jarak: vm.posisi.flatMap { jarakOutlet(o, $0) },
                                        terpilih: o.id == terpilihId) { onPilih(o) }
                        }
                    }
                    .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
                }
                .scrollDismissesKeyboard(.immediately)
                // Setelah lokasi masuk urutan berubah; kembali ke puncak supaya
                // pelanggan melihat outlet terdekat, bukan tengah daftar.
                .onChange(of: vm.posisi) { _, baru in
                    if baru != nil, let pertama = vm.tampil.first { proksi.scrollTo(pertama.id, anchor: .top) }
                }
            }
        }
    }
}

/// Kartu outlet (Redesign v2): kartu putih bersudut 20 ber-bayangan hangat,
/// ikon toko bulat lembut, nama tebal, alamat 2 baris, pil status dan jarak.
/// Seluruh kartu bisa diketuk. Outlet terpilih: garis cokelat 2pt + centang.
private struct KartuOutlet: View {
    let outlet: OutletDto
    /// Jarak garis lurus, hanya kalau lokasi pelanggan DAN koordinat outlet
    /// sama-sama diketahui — tak pernah ditebak.
    let jarak: Double?
    let terpilih: Bool
    let onPilih: () -> Void

    var body: some View {
        let buka = outlet.bolehPesan
        Button(action: onPilih) {
            HStack(alignment: .top, spacing: 12) {
                IkonBulatLembut(ikon: "storefront.fill", ukuran: 48)
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 8) {
                        Text(outlet.name)
                            .font(SukaFont.jakarta(15, weight: .bold))
                            .foregroundStyle(Color.sukaInk)
                            .lineLimit(1)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        if terpilih {
                            Image(systemName: "checkmark")
                                .font(.system(size: 12, weight: .bold))
                                .foregroundStyle(.white)
                                .frame(width: 24, height: 24)
                                .background(Color.sukaBrown, in: Circle())
                                .accessibilityHidden(true)
                        }
                    }
                    if let alamat = outlet.address, !alamat.trimmingCharacters(in: .whitespaces).isEmpty {
                        Text(alamat)
                            .font(SukaFont.jakarta(12, weight: .medium))
                            .foregroundStyle(Color.sukaMuted)
                            .lineLimit(2)
                    }
                    HStack(spacing: 6) {
                        // Pil status dari gateway ("Buka", "Buka · pesan terakhir …", "Tutup").
                        HStack(spacing: 6) {
                            Circle().fill(buka ? Color.sukaGreen : Color.sukaMuted).frame(width: 7, height: 7)
                            Text(labelStatusOutlet(outlet))
                                .font(SukaFont.jakarta(11, weight: .bold))
                                .foregroundStyle(buka ? Color.sukaGreen : Color.sukaBody)
                                .lineLimit(2)
                        }
                        .padding(.horizontal, 10).padding(.vertical, 5)
                        .background(buka ? Color.sukaGreen.opacity(0.10) : Color.sukaBody.opacity(0.08), in: Capsule())
                        if let jarak {
                            HStack(spacing: 3) {
                                Image(systemName: "location.fill").font(.system(size: 10, weight: .bold))
                                Text(labelJarak(jarak)).font(SukaFont.jakarta(11, weight: .bold)).lineLimit(1)
                            }
                            .foregroundStyle(Color.sukaBrown)
                            .padding(.leading, 8).padding(.trailing, 10).padding(.vertical, 5)
                            .background(Color.sukaTint, in: Capsule())
                            .fixedSize()
                        }
                    }
                    .padding(.top, 4)
                }
            }
            .multilineTextAlignment(.leading)
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
            .overlay {
                if terpilih {
                    RoundedRectangle(cornerRadius: 20).strokeBorder(Color.sukaBrown, lineWidth: 2)
                }
            }
            .bayanganHangat(6)
            .contentShape(RoundedRectangle(cornerRadius: 20))
        }
        .buttonStyle(.mentul(0.98))
        .accessibilityLabel("\(outlet.name), \(labelStatusOutlet(outlet))\(jarak.map { ", \(labelJarak($0))" } ?? "")\(terpilih ? ", outlet saat ini" : "")")
    }
}
