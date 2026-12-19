import SwiftUI

/// Padanan `navigation/AppNavigation.kt` (`CustomerAppRoot`).
///
/// SATU `NavigationStack` dengan isi akar berganti per tab, bilah bawah
/// kustom hanya tampil di akar — meniru Android persis (satu NavHost, bilah
/// bawah hanya di rute tingkat atas). Sengaja bukan `TabView`: TabView
/// menyimpan tumpukan terpisah per tab, perilaku yang tidak ada di Android.
///
/// `CatalogViewModel` dibuat di sini, BUKAN per layar: katalog tidak hilang
/// saat berpindah tab, dan keranjang punya satu sumber kebenaran (`CartStore`).
struct AppShell: View {
    @Environment(AppContainer.self) private var container
    @State private var tab: TabUtama = .beranda
    @State private var jalur: [Rute] = []
    @State private var tampilPilihOutlet = false
    @State private var konfirmasiOutletOtomatis = false
    @State private var catalog: CatalogViewModel?
    @State private var popupDilihat: Set<String> = []
    /// `GET /config`. nil = belum/gagal dimuat -> bawaan dipakai, tak memaksa update.
    @State private var config: ConfigDto?
    @Environment(\.scenePhase) private var fase

    var body: some View {
        Group {
            if perluUpdate(versiTerpasang: versiBuildTerpasang(), config: config) {
                LayarPerbaruiAplikasi()
            } else if let catalog {
                shell(catalog)
            } else {
                Color.sukaCream.ignoresSafeArea()
            }
        }
        .environment(\.configApp, config ?? ConfigDto())
        // Diambil ulang tiap app kembali ke depan, bukan sekali saat start:
        // perubahan di Pengaturan Aplikasi (WA CS, estimasi, versi minimum)
        // harus sampai ke app yang dibiarkan terbuka. Status outlet (jam buka,
        // tutup sementara) juga bergantung waktu. Sama dengan ON_RESUME Android.
        .onChange(of: fase, initial: true) { _, baru in
            guard baru == .active else { return }
            Task {
                if case .sukses(let c) = await container.repository.config() { config = c }
                await catalog?.segarkanStatusOutlet()
            }
        }
        .task {
            // Fase 2: selalu mulai di Beranda. Di Android, tanpa sesi aplikasi
            // mulai di layar Masuk — gerbang itu dipasang di Fase 3 (login).
            guard catalog == nil else { return }
            let vm = CatalogViewModel(repository: container.repository,
                                      outletStore: container.outletStore, cart: container.cartStore,
                                      lokasi: container.lokasiPelanggan)
            catalog = vm
            // Titik di lonceng Beranda: hanya bila ada sesi (sama dengan Android).
            if container.sesiBerlaku(), case .sukses(let n) = await container.repository.ambilNotifikasi() {
                container.notificationStore.setUnreadCount(n.unreadCount)
            }
            await vm.muat()
        }
    }

    private func shell(_ catalog: CatalogViewModel) -> some View {
        NavigationStack(path: $jalur) {
            akar(catalog)
                .toolbar(.hidden, for: .navigationBar)
                .navigationDestination(for: Rute.self) { tujuan(catalog, $0) }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if jalur.isEmpty {
                VStack(spacing: 10) {
                    let porsi = container.cartStore.jumlahPorsi()
                    // Hanya di tab Menu: di Beranda tombol Keranjang tengah
                    // (berlencana) sudah cukup, dan bilah ini menutupinya.
                    if tab == .menu && porsi > 0 {
                        FloatingCartBar(porsi: porsi, subtotal: container.cartStore.subtotal()) {
                            jalur.append(.keranjang)
                        }
                        .padding(.horizontal, 16)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                    SukaBottomNavBar(terpilih: tab, porsiKeranjang: porsi,
                                     onBukaKeranjang: { jalur.append(.keranjang) }) { tab = $0 }
                }
                .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .overlay {
            if let popup = popupAktif(catalog) {
                PromoPopup(banner: popup) {
                    tandaiPopup(popup)
                } onKlaim: {
                    tandaiPopup(popup)
                    bukaTujuan(catalog, tujuanBanner(aksi: popup.aksi, targetMenuItemId: popup.targetMenuItemId))
                }
                .transition(.opacity.combined(with: .scale(scale: 0.95)))
            }
        }
        .animation(.easeOut(duration: 0.2), value: popupAktif(catalog)?.id)
        .onAppear { popupDilihat = container.bannerDilihatStore.sudahDilihat() }
        .animation(.easeOut(duration: 0.25), value: jalur.isEmpty)
        .animation(.easeOut(duration: 0.24), value: container.cartStore.jumlahPorsi() > 0)
        .fullScreenCover(isPresented: $tampilPilihOutlet) {
            OutletPickerView(vm: OutletPickerViewModel(repository: container.repository,
                                                       lokasi: container.lokasiPelanggan)) { o in
                tampilPilihOutlet = false
                Task { await catalog.pilihOutlet(o) }
            } onTutup: {
                tampilPilihOutlet = false
            }
        }
        .alert("Konfirmasi Outlet Ambil", isPresented: $konfirmasiOutletOtomatis) {
            Button("Benar, Lanjut") {
                catalog.konfirmasiOutletSaatIni()
                jalur.append(container.sesiBerlaku() ? .checkout : .masuk(tujuan: .checkout))
            }
            Button("Ganti Outlet", role: .cancel) {
                tampilPilihOutlet = true
            }
        } message: {
            Text("Pesanan ini akan disiapkan untuk diambil di \(namaOutletKeranjang() ?? catalog.outlet?.name ?? "outlet ini"). Pastikan lokasinya sesuai sebelum lanjut membayar.")
        }
    }

    /// Popup tampil di Beranda saja, sekali per banner per pelanggan (K3),
    /// dan hanya setelah katalog outlet aktif berhasil dimuat.
    private func popupAktif(_ catalog: CatalogViewModel) -> BannerDto? {
        guard tab == .beranda, jalur.isEmpty, !tampilPilihOutlet,
              let p = catalog.bannerPopup, popupBolehTampil(popupId: p.id, sudahDilihat: popupDilihat),
              catalog.outlet?.isActive == true, !catalog.memuat, catalog.galat == nil else { return nil }
        return p
    }

    private func tandaiPopup(_ popup: BannerDto) {
        container.bannerDilihatStore.tandai(popup.id)
        popupDilihat = container.bannerDilihatStore.sudahDilihat()
    }

    /// Menu tujuan yang tak ada di katalog outlet ini jatuh ke tab Menu —
    /// ketukan yang tidak melakukan apa pun terbaca sebagai aplikasi rusak.
    private func bukaTujuan(_ catalog: CatalogViewModel, _ tujuan: TujuanBanner) {
        switch tujuan {
        case .tidakAda: break
        case .menu: tab = .menu
        case .item(let id):
            if catalog.semuaItem.contains(where: { $0.id == id }) {
                jalur.append(.detail(menuItemId: id))
            } else {
                tab = .menu
            }
        }
    }

    /// Tombol "+" di kartu menu: tambah 1 porsi dasar tanpa topping (semua
    /// topping opsional, aplikasi tak punya pilihan paket). Outlet tutup →
    /// buka detail, yang menjelaskan kenapa belum bisa memesan.
    /// Padanan `tambahCepat` di AppNavigation.kt.
    private func tambahCepat(_ catalog: CatalogViewModel, _ item: MenuItemDto) {
        if catalog.outlet?.bolehPesan == false {
            jalur.append(.detail(menuItemId: item.id))
            return
        }
        container.cartStore.tambah(menuItemId: item.id, nama: item.name,
                                   hargaSatuan: bulatkanRupiah(item.price),
                                   jumlah: 1, catatan: nil)
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
    }

    @ViewBuilder private func akar(_ catalog: CatalogViewModel) -> some View {
        switch tab {
        case .beranda:
            HomeView(vm: catalog, unreadCount: container.notificationStore.unreadCount,
                     sapaan: sapaanPelanggan(container.sesiBerlaku() ? container.sessionStore.baca()?.nama : nil),
                     onGantiOutlet: { tampilPilihOutlet = true },
                     onBukaMenu: { tab = .menu },
                     onBukaKategori: { kunci in
                         catalog.bukaKategori(kunci)
                         tab = .menu
                     },
                     onPilihItem: { jalur.append(.detail(menuItemId: $0.id)) },
                     onTambahItem: { tambahCepat(catalog, $0) },
                     onBukaNotifikasi: { jalur.append(.notifikasi) },
                     onBukaVoucher: { jalur.append(.voucher) },
                     onKetukBanner: { bukaTujuan(catalog, $0) })
        case .menu:
            MenuView(vm: catalog, inisial: inisialPelanggan(),
                     onGantiOutlet: { tampilPilihOutlet = true },
                     onBukaProfil: { tab = .profil },
                     onPilihItem: { jalur.append(.detail(menuItemId: $0.id)) },
                     onTambahItem: { tambahCepat(catalog, $0) })
        case .pesanan:
            HistoryView(vm: HistoryViewModel(repository: container.repository),
                        onBukaPesanan: { jalur.append(.status(orderId: $0)) },
                        onBukaProfil: { tab = .profil },
                        onMasuk: { jalur.append(.masuk(tujuan: .katalog)) })
        case .profil:
            ProfilTab(onBukaInfoAkun: { jalur.append(.infoAkun) },
                      onBukaVoucher: { jalur.append(.voucher) },
                      onLihatRiwayat: { tab = .pesanan },
                      onMasuk: { jalur.append(.masuk(tujuan: .katalog)) }) {
                container.sessionStore.hapus()
                container.cartStore.kosongkan()
                container.orderAttemptStore.selesai()
                container.notificationStore.bersihkan()
                jalur = []
                tab = .beranda
            }
        }
    }

    @ViewBuilder private func tujuan(_ catalog: CatalogViewModel, _ rute: Rute) -> some View {
        let kembali = { _ = jalur.popLast() }
        switch rute {
        case .detail(let id):
            // Item bisa hilang kalau katalog dimuat ulang selagi detail terbuka.
            if let item = catalog.semuaItem.first(where: { $0.id == id }) {
                ItemDetailView(item: item, toppingTersedia: toppingUntuk(item, semua: catalog.semuaItem),
                               cart: container.cartStore,
                               outletBolehPesan: catalog.outlet?.bolehPesan != false,
                               labelOutletTutup: labelOutletTutup(catalog.outlet),
                               adalahTerlaris: termasukMenuTerlaris(item.id, semua: catalog.semuaItem,
                                                                    kurasiIds: (config ?? ConfigDto()).menuTerlarisIds),
                               onLihatKeranjang: { jalur.append(.keranjang) },
                               onKembali: kembali)
                .task { await catalog.segarkanStatusOutlet() }
            } else {
                VStack(spacing: 0) {
                    PageBrandHeader(judul: "Detail Menu", onKembali: kembali)
                    EmptyState(judul: "Menu tidak ditemukan",
                               penjelasan: "Menu ini sudah tidak ada di katalog outlet.")
                        .frame(maxHeight: .infinity)
                }
                .background(Color.sukaCream.ignoresSafeArea())
                .toolbar(.hidden, for: .navigationBar)
            }
        case .keranjang:
            let foto = fotoPerMenu(catalog.semuaItem)
            CartView(cart: container.cartStore, onKembali: kembali, onLanjutBayar: {
                if catalog.outletOtomatis {
                    konfirmasiOutletOtomatis = true
                } else {
                    jalur.append(container.sesiBerlaku() ? .checkout : .masuk(tujuan: .checkout))
                }
            }, namaOutlet: namaOutletKeranjang(),
               outletBolehPesan: catalog.outlet?.bolehPesan != false,
               labelOutletTutup: labelOutletTutup(catalog.outlet),
               fotoMenu: { foto[$0] },
               // "Tambah Menu" / "Lihat Menu": kembali ke akar, tab Menu.
               onTambahMenu: { jalur = []; tab = .menu })
            .task { await catalog.segarkanStatusOutlet() }
        case .checkout:
            let foto = fotoPerMenu(catalog.semuaItem)
            CheckoutView(vm: CheckoutViewModel(repository: container.repository, cart: container.cartStore),
                         onKembali: kembali,
                         onBayar: { jalur.append(.bayar) },
                         namaOutlet: namaOutletKeranjang(),
                         outletBolehPesan: catalog.outlet?.bolehPesan != false,
                         labelOutletTutup: labelOutletTutup(catalog.outlet),
                         fotoMenu: { foto[$0] },
                         onSesiHabis: {
                             container.sessionStore.hapus()
                             jalur.removeLast()
                             jalur.append(.masuk(tujuan: .checkout))
                         })
            .task { await catalog.segarkanStatusOutlet() }
        case .masuk(let tujuan):
            LoginView(vm: LoginViewModel(repository: container.repository, sessionStore: container.sessionStore),
                      googleClientID: container.config.googleIOSClientID,
                      onBerhasil: {
                          // Masuk dari titik bayar kembali ke titik bayar, bukan ke katalog.
                          _ = jalur.popLast()
                          if tujuan == .checkout { jalur.append(.checkout) }
                          Task {
                              if case .sukses(let n) = await container.repository.ambilNotifikasi() {
                                  container.notificationStore.setUnreadCount(n.unreadCount)
                              }
                          }
                      },
                      onKembali: kembali)
        case .bayar:
            PaymentWaitView(vm: PaymentViewModel(repository: container.repository, cart: container.cartStore,
                                                 percobaan: container.orderAttemptStore),
                            onSelesai: { id, nomor in
                                // Riwayat navigasi diganti: tombol kembali dari layar
                                // sukses tak boleh membawa ke halaman bayar lagi.
                                jalur = [.sukses(orderId: id, nomor: nomor)]
                            },
                            onKembaliKeRingkasan: kembali,
                            onLihatRiwayat: { jalur = []; tab = .pesanan })
        case .sukses(let id, let nomor):
            SuccessView(nomorPesanan: nomor, namaOutlet: catalog.outlet?.name,
                        // Layar sukses DIGANTI status (Android: popUpTo SUKSES
                        // inclusive) — kembali dari status tak membawa ke sukses lagi.
                        onLihatStatus: { jalur = [.status(orderId: id)] },
                        onKembaliKeMenu: { jalur = []; tab = .beranda })
        case .status(let id):
            OrderStatusView(vm: OrderStatusViewModel(repository: container.repository, orderId: id), onKembali: kembali)
        case .infoAkun:
            InformasiAkunView(vm: InformasiAkunViewModel(repository: container.repository,
                                                         sessionStore: container.sessionStore),
                              onKembali: kembali,
                              onAkunDihapus: {
                                  // Sesi sudah dibuang ViewModel; sisa data pelanggan di HP ini
                                  // ikut dibersihkan, lalu ke layar Masuk (sama dengan Android).
                                  container.sessionStore.hapus()
                                  container.cartStore.kosongkan()
                                  container.orderAttemptStore.selesai()
                                  container.notificationStore.bersihkan()
                                  tab = .beranda
                                  jalur = []
                              })
        case .notifikasi:
            NotificationView(vm: NotificationViewModel(repository: container.repository, store: container.notificationStore),
                             onBukaStatusPesanan: { jalur.append(.status(orderId: $0)) },
                             onBukaMenu: { jalur = []; tab = .menu },
                             onKembali: kembali)
        case .voucher:
            VoucherView(vm: VoucherViewModel(muat: { await container.repository.vouchers() }, cart: container.cartStore),
                        onKembali: kembali,
                        // Voucher terpasang di keranjang -- kembali ke Menu supaya
                        // checkout (yang memvalidasinya) sudah membawanya.
                        onSetelahPakai: { jalur = []; tab = .menu },
                        onMasuk: { jalur.append(.masuk(tujuan: .katalog)) })
        }
    }

    /// Foto menu untuk kartu Keranjang & Checkout: `CartLine` tak menyimpan foto,
    /// jadi dicari dari katalog outlet aktif (tak ada = ikon pengganti).
    /// Padanan `fotoPerMenu` di AppNavigation.kt.
    private func fotoPerMenu(_ semua: [MenuItemDto]) -> [String: String] {
        var hasil: [String: String] = [:]
        for item in semua {
            if let url = item.imageUrl, hasil[item.id] == nil { hasil[item.id] = url }
        }
        return hasil
    }

    private func inisialPelanggan() -> String {
        let s = container.sessionStore.baca()
        return inisialNama(s?.nama, email: s?.email)
    }

    /// Nama outlet keranjang. Hanya dipakai bila outlet tersimpan memang outlet
    /// keranjang -- lebih baik tidak menyebut nama daripada menyebut nama yang
    /// salah di titik bayar.
    private func namaOutletKeranjang() -> String? {
        guard let id = container.cartStore.outletId() else { return nil }
        if catalog?.outlet?.id == id { return catalog?.outlet?.name }
        if container.outletStore.idTerpilih() == id { return container.outletStore.namaTerpilih() }
        return nil
    }
}

/// Tab Profil: membaca sesi setiap kali tampil (nama bisa baru diubah di
/// Informasi Akun). Statistik pesanan selesai dibuang di Redesign v2 tahap 2
/// (sama dengan Android), jadi riwayat tak lagi diambil di sini.
private struct ProfilTab: View {
    @Environment(AppContainer.self) private var container
    let onBukaInfoAkun: () -> Void
    let onBukaVoucher: () -> Void
    let onLihatRiwayat: () -> Void
    let onMasuk: () -> Void
    let onKeluar: () -> Void

    @State private var sesi: SessionData?

    var body: some View {
        ProfileView(sesi: sesi,
                    notificationStore: container.notificationStore,
                    onSimpanPreferensi: { pesanan, promo in
                        container.notificationStore.simpanPreferensi(statusPesanan: pesanan, promo: promo)
                        Task { _ = await container.repository.simpanPreferensiNotifikasi(pesanan: pesanan, promo: promo) }
                    },
                    onBukaInfoAkun: onBukaInfoAkun, onBukaVoucher: onBukaVoucher, onLihatRiwayat: onLihatRiwayat, onMasuk: onMasuk,
                    onKeluar: {
                        onKeluar()
                        sesi = nil
                    })
            .task {
                sesi = container.sesiBerlaku() ? container.sessionStore.baca() : nil
            }
    }
}
