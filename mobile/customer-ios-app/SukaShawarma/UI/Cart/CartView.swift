import SwiftUI

/// Padanan `ui/cart/CartScreen.kt` (Redesign v2, Des 2026): kartu item berfoto
/// dengan stepper dan tombol hapus, kartu ringkasan dengan kotak total, dan
/// satu tombol pil selebar layar "Lanjut Pembayaran • Rp…" di bilah bawah.
///
/// Membaca `CartStore` langsung — ia `@Observable`, jadi tak perlu
/// `CartViewModel.segarkan()` seperti Android: setiap layar otomatis mengikuti
/// satu sumber kebenaran yang sama.
///
/// `fotoMenu` memetakan `menuItemId` ke URL foto dari katalog outlet aktif;
/// `CartLine` sendiri tidak menyimpan foto. Nil = ikon pengganti.
struct CartView: View {
    let cart: CartStore
    let onKembali: () -> Void
    let onLanjutBayar: () -> Void
    var namaOutlet: String? = nil
    /// Outlet tak bisa menerima pesanan sekarang: keranjang tetap bisa dilihat,
    /// hanya "Lanjut Pembayaran" yang dikunci. Default true = perilaku lama.
    var outletBolehPesan = true
    var labelOutletTutup: String? = nil
    var fotoMenu: (String) -> String? = { _ in nil }
    /// Membuka tab Menu ("Tambah Menu", "Lihat Menu"). Nil = tautan disembunyikan.
    var onTambahMenu: (() -> Void)? = nil

    var body: some View {
        let baris = cart.isi()
        let porsi = cart.jumlahPorsi()
        VStack(spacing: 0) {
            PageBrandHeader(judul: "Keranjang",
                            subjudul: porsi > 0 ? "\(porsi) item dipilih" : nil,
                            onKembali: onKembali)
            if baris.isEmpty {
                KeranjangKosong(onTambahMenu: onTambahMenu)
                    .frame(maxHeight: .infinity)
            } else {
                ScrollView {
                    LazyVStack(spacing: 12) {
                        KartuAmbilDiOutlet(namaOutlet: namaOutlet)
                        judulPesanan
                        ForEach(Array(baris.enumerated()), id: \.offset) { i, b in
                            KartuItemKeranjang(baris: b,
                                               fotoUrl: fotoMenu(b.menuItemId),
                                               onKurang: { cart.ubahJumlah(index: i, delta: -1) },
                                               onTambah: { cart.ubahJumlah(index: i, delta: 1) },
                                               onHapus: { cart.hapus(index: i) },
                                               onHapusTopping: { cart.hapusTopping(index: i, toppingMenuItemId: $0) })
                                .masukBertahap(i)
                        }
                        kartuRingkasan(porsi: porsi).padding(.top, 4)
                    }
                    .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 24)
                    .animation(.easeOut(duration: 0.2), value: baris)
                }
                // Outlet tak bisa menerima pesanan sekarang -- keranjang tetap
                // bisa dilihat, hanya "Lanjut Pembayaran" yang dikunci.
                BilahAksiBawah(catatan: outletBolehPesan
                               ? nil
                               : (labelOutletTutup ?? "Outlet sedang tidak menerima pesanan.")) {
                    TombolUtamaPenuh(teks: "Lanjut Pembayaran", nilai: rupiah(cart.subtotal()),
                                     aktif: outletBolehPesan, aksi: onLanjutBayar)
                        .accessibilityIdentifier("tombol-lanjut-bayar")
                }
            }
        }
        .background(Color.sukaCream.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
    }

    private var judulPesanan: some View {
        HStack(spacing: 0) {
            Text("Pesananmu")
                .font(SukaFont.jakarta(18, weight: .bold, relativeTo: .title3))
                .foregroundStyle(Color.sukaInk)
                .accessibilityAddTraits(.isHeader)
            Spacer(minLength: 8)
            if let onTambahMenu {
                Button(action: onTambahMenu) {
                    HStack(spacing: 4) {
                        Image(systemName: "plus").font(.system(size: 13, weight: .bold))
                        Text("Tambah Menu").font(SukaFont.jakarta(13, weight: .bold))
                    }
                    .foregroundStyle(Color.sukaBrown)
                    .padding(.horizontal, 8)
                    .frame(minHeight: 48)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.mentul(0.95))
                .accessibilityLabel("Tambah Menu")
                .accessibilityHint("Membuka tab Menu")
            }
        }
        .padding(.leading, 4).padding(.top, 6)
    }

    private func kartuRingkasan(porsi: Int) -> some View {
        KartuPutih {
            JudulKartu("Ringkasan Pembayaran")
            BarisRingkasan(label: "Subtotal (\(porsi) item)", nilai: rupiah(cart.subtotal()))
                .padding(.top, 12)
            BarisRingkasan(label: "Biaya pengambilan", nilai: "GRATIS", warnaNilai: .sukaGreen)
                .padding(.top, 8)
            KotakTotal(label: "Total", nilai: rupiah(cart.subtotal()))
                .padding(.top, 12)
            // Voucher dipasang di Checkout (gateway yang memvalidasi); baris ini
            // hanya memberi tahu supaya pelanggan tak mencari.
            HStack(spacing: 8) {
                Image(systemName: "tag.fill")
                    .font(.system(size: 14))
                    .foregroundStyle(Color.sukaBrown)
                    .accessibilityHidden(true)
                Text("Punya voucher? Pasang di langkah berikutnya.")
                    .font(SukaFont.jakarta(12))
                    .foregroundStyle(Color.sukaMuted)
            }
            .padding(.top, 12)
        }
    }
}

private struct KartuAmbilDiOutlet: View {
    let namaOutlet: String?

    var body: some View {
        KartuPutih(padding: 14) {
            HStack(spacing: 12) {
                IkonBulatLembut(ikon: "storefront.fill", ukuran: 44)
                VStack(alignment: .leading, spacing: 1) {
                    Text("Ambil sendiri di")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaMuted)
                    // Nama outlet wajib terlihat sebelum bayar: pelanggan memilih dari
                    // puluhan outlet dan salah outlet berarti datang ke tempat yang salah.
                    Text(namaOutlet ?? "Outlet pilihanmu")
                        .font(SukaFont.jakarta(15, weight: .bold))
                        .foregroundStyle(Color.sukaInk)
                        .lineLimit(2)
                    Text("Siap diambil tanpa antre")
                        .font(SukaFont.jakarta(12, weight: .semibold))
                        .foregroundStyle(Color.sukaGreen)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .accessibilityElement(children: .combine)
        }
    }
}

private struct KartuItemKeranjang: View {
    let baris: CartLine
    let fotoUrl: String?
    let onKurang: () -> Void
    let onTambah: () -> Void
    let onHapus: () -> Void
    let onHapusTopping: (String) -> Void

    private var totalBaris: Int64 {
        (baris.hargaSatuan + baris.toppings.reduce(0) { $0 + $1.hargaSatuan }) * Int64(baris.jumlah)
    }

    var body: some View {
        KartuPutih(padding: 12) {
            HStack(alignment: .top, spacing: 12) {
                GambarJarak(url: fotoUrl, ikonCadangan: "fork.knife")
                    .frame(width: 84, height: 84)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    HStack(alignment: .top, spacing: 0) {
                        Text(baris.nama)
                            .font(SukaFont.jakarta(15, weight: .bold))
                            .foregroundStyle(Color.sukaInk)
                            .lineLimit(2)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.top, 2)
                        // Hapus seluruh baris -- tak perlu menekan "-" berkali-kali.
                        Button(action: onHapus) {
                            Image(systemName: "trash")
                                .font(.system(size: 16, weight: .medium))
                                .foregroundStyle(Color.sukaMuted)
                                .frame(width: 36, height: 36)
                                .contentShape(Circle())
                        }
                        .buttonStyle(.mentul(0.88))
                        .accessibilityLabel("Hapus \(baris.nama)")
                    }
                    if let c = baris.catatan, !c.trimmingCharacters(in: .whitespaces).isEmpty {
                        Text("\"\(c)\"")
                            .font(SukaFont.jakarta(12)).italic()
                            .foregroundStyle(Color.sukaMuted)
                            .lineLimit(2)
                    }
                    Text("\(rupiah(baris.hargaSatuan)) / porsi")
                        .font(SukaFont.jakarta(12))
                        .foregroundStyle(Color.sukaMuted)
                }
            }

            if !baris.toppings.isEmpty {
                VStack(spacing: 0) {
                    ForEach(baris.toppings, id: \.menuItemId) { t in
                        HStack(spacing: 6) {
                            Text("+ \(t.nama)")
                                .font(SukaFont.jakarta(12, weight: .semibold))
                                .foregroundStyle(Color.sukaInk)
                                .lineLimit(1)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            Text(rupiah(t.hargaSatuan * Int64(baris.jumlah)))
                                .font(SukaFont.jakarta(12, weight: .bold))
                                .foregroundStyle(Color.sukaBrown)
                            Button { onHapusTopping(t.menuItemId) } label: {
                                Image(systemName: "xmark")
                                    .font(.system(size: 12, weight: .bold))
                                    .foregroundStyle(Color.sukaMuted)
                                    .frame(width: 40, height: 40)
                                    .contentShape(Circle())
                            }
                            .buttonStyle(.mentul(0.85))
                            .accessibilityLabel("Hapus topping \(t.nama)")
                        }
                    }
                }
                .padding(.leading, 12).padding(.trailing, 4).padding(.vertical, 2)
                .background(Color.sukaTint.opacity(0.6), in: RoundedRectangle(cornerRadius: 14))
                .padding(.top, 10)
            }

            Rectangle()
                .fill(Color.sukaBorder.opacity(0.5))
                .frame(height: 1)
                .padding(.top, 10)

            HStack(spacing: 8) {
                Text(rupiah(totalBaris))
                    .font(SukaFont.lilita(18))
                    .foregroundStyle(Color.sukaBrown)
                    .lineLimit(1)
                    .contentTransition(.numericText())
                Spacer(minLength: 0)
                StepperJumlah(jumlah: baris.jumlah, nama: baris.nama, onKurang: onKurang, onTambah: onTambah)
            }
            .padding(.top, 8)
        }
    }
}

/// Stepper "− 1 +": minus putih bercincin SukaBorder, plus SukaBrown berikon
/// putih. Lingkaran terlihat 32pt, area sentuh 44pt. Minus SELALU ikon "−"
/// (juga di jumlah 1, yang menghapus baris): kartu sudah punya tombol hapus
/// di pojok kanan atas, dua ikon tempat sampah dalam satu kartu membingungkan.
private struct StepperJumlah: View {
    let jumlah: Int
    let nama: String
    let onKurang: () -> Void
    let onTambah: () -> Void

    var body: some View {
        HStack(spacing: 2) {
            Button(action: onKurang) {
                Image(systemName: "minus")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(Color.sukaInk)
                    .frame(width: 32, height: 32)
                    .background(Color.white, in: Circle())
                    .overlay(Circle().stroke(Color.sukaBorder, lineWidth: 1))
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.mentul(0.88))
            // Jumlah 1: turun ke 0 = baris dihapus.
            .accessibilityLabel(jumlah <= 1 ? "Hapus \(nama)" : "Kurangi \(nama)")

            Text("\(jumlah)")
                .font(SukaFont.jakarta(15, weight: .bold))
                .foregroundStyle(Color.sukaInk)
                .frame(width: 24)
                .multilineTextAlignment(.center)
                .contentTransition(.numericText())
                .accessibilityLabel("Jumlah \(jumlah)")

            Button(action: onTambah) {
                Image(systemName: "plus")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundStyle(.white)
                    .frame(width: 32, height: 32)
                    .background(Color.sukaBrown, in: Circle())
                    .bayanganHangat(3)
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.mentul(0.88))
            .disabled(jumlah >= jumlahMaksPerItem)
            .accessibilityLabel("Tambah \(nama)")
        }
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }
}

private struct KeranjangKosong: View {
    let onTambahMenu: (() -> Void)?

    var body: some View {
        VStack(spacing: 0) {
            Image(systemName: "bag.fill")
                .font(.system(size: 44))
                .foregroundStyle(Color.sukaBrown)
                .frame(width: 112, height: 112)
                .background(Color.white, in: Circle())
                .bayanganHangat(8)
                .accessibilityHidden(true)
            Text("Keranjang masih kosong")
                .font(SukaFont.jakarta(20, weight: .bold, relativeTo: .title2))
                .foregroundStyle(Color.sukaInk)
                .multilineTextAlignment(.center)
                .padding(.top, 20)
                .accessibilityAddTraits(.isHeader)
            Text("Pilih shawarma favoritmu dari menu untuk mulai memesan.")
                .font(SukaFont.jakarta(14))
                .foregroundStyle(Color.sukaMuted)
                .multilineTextAlignment(.center)
                .padding(.top, 6)
            if let onTambahMenu {
                TombolUtamaPenuh(teks: "Lihat Menu", aksi: onTambahMenu)
                    .frame(width: 220)
                    .padding(.top, 24)
            }
        }
        .padding(32)
        .frame(maxWidth: .infinity)
    }
}
