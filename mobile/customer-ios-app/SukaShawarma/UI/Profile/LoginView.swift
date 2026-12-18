import AuthenticationServices
import SwiftUI

/// Padanan `LoginScreen.kt`: masuk dengan Google, dan (khusus iOS) Apple.
/// Redesign v2: maskot chef dalam lingkaran SukaTint, sapaan Lilita One, lalu
/// pil cokelat "Masuk dengan Google" — sama dengan tombol masuk cokelat di
/// Profil. Teks & ikon di atas SukaBrown selalu putih; logo G di lingkaran
/// putihnya sendiri.
struct LoginView: View {
    @State var vm: LoginViewModel
    let googleClientID: String
    let onBerhasil: () -> Void
    var onKembali: (() -> Void)?

    @Environment(\.webAuthenticationSession) private var sesiWeb
    @Environment(AppContainer.self) private var container
    @Environment(\.configApp) private var configApp
    @Environment(\.openURL) private var bukaUrl
    /// Tinggi pil masuk — sama dengan `TombolUtamaPenuh` (56pt).
    private let tinggiTombol: CGFloat = 56
    @State private var nonceApple = ""
    @State private var animasiMasuk = false

    var body: some View {
        ZStack(alignment: .topLeading) {
            Color.sukaCream.ignoresSafeArea()

            ScrollView {
                VStack(spacing: 0) {
                    Spacer().frame(height: 20)

                    // Hero Ilustrasi Bersih & Berkelas
                    HeroIlustrasiLogin()
                        .scaleEffect(animasiMasuk ? 1.0 : 0.94)
                        .opacity(animasiMasuk ? 1.0 : 0.0)
                        .animation(.spring(response: 0.6, dampingFraction: 0.78), value: animasiMasuk)

                    // Judul & Subjudul Sambutan
                    VStack(spacing: 8) {
                        Text("Selamat Datang!")
                            .font(SukaFont.lilita(32))
                            .foregroundStyle(Color.sukaInk)
                            .accessibilityAddTraits(.isHeader)

                        Text("Masuk untuk memesan tanpa antre dan memantau pesananmu secara langsung.")
                            .font(SukaFont.jakarta(14, weight: .medium))
                            .foregroundStyle(Color.sukaMuted)
                            .multilineTextAlignment(.center)
                            .lineSpacing(4)
                            .padding(.horizontal, 16)
                    }
                    .padding(.top, 12)

                    // Tombol masuk: pil cokelat Google, lalu Apple (khas iOS).
                    VStack(spacing: 14) {
                        tombolGoogle
                        tombolApple
                        #if DEBUG
                        tombolDemo
                        #endif
                    }
                    .padding(.top, 32)
                    .disabled(vm.memuat != nil)

                    // Kotak Galat jika ada
                    if let pesan = vm.pesanGalat {
                        KotakGalat(pesan: pesan, onTutup: vm.bersihkanGalat)
                            .padding(.top, 14)
                            .transition(.opacity.combined(with: .scale(scale: 0.96)))
                    }

                    // Persetujuan: kedua dokumen bisa dibuka (halaman resmi
                    // gateway bila admin belum mengisi tautannya).
                    persetujuan
                        .padding(.top, 16)

                    // Keterangan pembuatan akun otomatis. Cokelat, bukan oranye:
                    // teks oranye di atas krem tak terbaca.
                    (Text("Belum punya akun? ").foregroundStyle(Color.sukaMuted)
                     + Text("Akun dibuat otomatis").foregroundStyle(Color.sukaBrown).bold()
                     + Text(" saat kamu masuk pertama kali.").foregroundStyle(Color.sukaMuted))
                        .font(SukaFont.jakarta(12))
                        .multilineTextAlignment(.center)
                        .lineSpacing(3)
                        .padding(.horizontal, 8)
                        .padding(.top, 20)
                        .padding(.bottom, 24)
                }
                .padding(.horizontal, 24)
            }

            // Tombol kembali bundar putih melayang di kiri atas (area 48pt).
            if let onKembali {
                TombolIkonBundar(ikon: "chevron.left", keterangan: "Kembali", aksi: onKembali)
                    .padding(.leading, 8)
                    .padding(.top, 6)
            }
        }
        .toolbar(.hidden, for: .navigationBar)
        .onAppear {
            withAnimation { animasiMasuk = true }
        }
        .onChange(of: vm.berhasil) { _, ok in if ok { onBerhasil() } }
    }

    // MARK: - Persetujuan

    private var persetujuan: some View {
        let base = container.config.gatewayBaseURL
        return VStack(spacing: 0) {
            Text("Dengan masuk, kamu menyetujui:")
                .font(SukaFont.jakarta(12, weight: .medium))
                .foregroundStyle(Color.sukaMuted)
            HStack(spacing: 0) {
                tautanDokumen("Ketentuan Layanan", urlSyaratKetentuan(configApp.urlSyarat, baseURL: base))
                Text("&").font(SukaFont.jakarta(12)).foregroundStyle(Color.sukaMuted)
                tautanDokumen("Kebijakan Privasi", urlKebijakanPrivasi(configApp.urlPrivasi, baseURL: base))
            }
        }
        .multilineTextAlignment(.center)
    }

    private func tautanDokumen(_ judul: String, _ url: URL) -> some View {
        Button { bukaUrl(url) } label: {
            Text(judul)
                .font(SukaFont.jakarta(12, weight: .bold))
                .underline()
                .foregroundStyle(Color.sukaBrown)
                .padding(.horizontal, 8)
                .frame(minHeight: 44)
                .contentShape(Capsule())
        }
        .buttonStyle(.mentul(0.95))
        .accessibilityAddTraits(.isLink)
    }

    // MARK: - Google Button

    private var tombolGoogle: some View {
        Button { Task { await masukGoogle() } } label: {
            HStack(spacing: 12) {
                if vm.memuat == .google {
                    Spacer(minLength: 0)
                    ProgressView().tint(.white)
                    Text("Menghubungkan akun…")
                        .font(SukaFont.jakarta(15, weight: .bold))
                        .lineLimit(1)
                    Spacer(minLength: 0)
                } else {
                    ZStack {
                        Circle()
                            .fill(Color.white)
                            .frame(width: 38, height: 38)
                        Text("G")
                            .font(.system(size: 19, weight: .black, design: .rounded))
                            .foregroundStyle(Color(hex: 0x4285F4))
                    }
                    .accessibilityHidden(true)
                    // Teks di tengah pil; penyeimbang kanan = lebar lingkaran logo.
                    Text("Masuk dengan Google")
                        .font(SukaFont.jakarta(15, weight: .bold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                        .frame(maxWidth: .infinity)
                    Color.clear.frame(width: 26, height: 1)
                }
            }
            .foregroundStyle(.white)
            .padding(.leading, 9).padding(.trailing, 12)
            .frame(maxWidth: .infinity, minHeight: tinggiTombol)
            .background {
                Capsule().fill(Color.sukaBrown).bayanganHangat(8)
            }
            .contentShape(Capsule())
        }
        .buttonStyle(.mentul(0.97))
        .accessibilityIdentifier("tombol-masuk-google")
    }

    private func masukGoogle() async {
        guard !googleClientID.isEmpty else {
            vm.gagalSebelumGateway("Masuk dengan Google belum diaktifkan di versi iOS ini.")
            return
        }
        vm.mulai(.google)
        let pkce = MasukGoogle.PKCE.baru()
        let state = MasukApple.nonceBaru()
        do {
            let url = MasukGoogle.urlOtorisasi(clientID: googleClientID, pkce: pkce, state: state)
            let callback = try await sesiWeb.authenticate(using: url,
                                                          callbackURLScheme: MasukGoogle.skemaBalik(googleClientID),
                                                          preferredBrowserSession: .shared)
            let kode = try MasukGoogle.kodeDari(callback: callback, stateDiharapkan: state)
            let token = try await MasukGoogle.tukarKode(kode, clientID: googleClientID, pkce: pkce)
            await vm.tukarGoogle(idToken: token)
        } catch let e as ASWebAuthenticationSessionError where e.code == .canceledLogin {
            vm.dibatalkan()
        } catch MasukGoogle.Galat.ditolak("access_denied") {
            vm.dibatalkan()
        } catch {
            vm.gagalSebelumGateway("Gagal membuka akun Google. Coba lagi sebentar lagi.")
        }
    }

    // MARK: - Apple Button

    private var tombolApple: some View {
        SignInWithAppleButton(.signIn) { req in
            let nonce = MasukApple.nonceBaru()
            nonceApple = nonce
            req.requestedScopes = [.fullName, .email]
            req.nonce = MasukApple.sha256Hex(nonce)
            vm.mulai(.apple)
        } onCompletion: { hasil in
            switch hasil {
            case .success(let auth):
                guard let kredensial = auth.credential as? ASAuthorizationAppleIDCredential,
                      let data = kredensial.identityToken, let token = String(data: data, encoding: .utf8)
                else { vm.gagalSebelumGateway("Apple tidak mengirim identitas. Coba lagi."); return }
                let nama = MasukApple.namaLengkap(kredensial.fullName)
                Task { await vm.tukarApple(idToken: token, nonce: nonceApple, nama: nama) }
            case .failure(let e as ASAuthorizationError) where e.code == .canceled:
                vm.dibatalkan()
            case .failure:
                vm.gagalSebelumGateway("Gagal membuka Apple ID. Coba lagi sebentar lagi.")
            }
        }
        .signInWithAppleButtonStyle(.black)
        .frame(height: tinggiTombol)
        .clipShape(Capsule())
        .bayanganHangat(6)
        .overlay {
            if vm.memuat == .apple {
                Capsule().fill(.black.opacity(0.65))
                ProgressView().tint(.white)
            }
        }
        .accessibilityIdentifier("tombol-masuk-apple")
    }

    #if DEBUG
    // MARK: - Demo Button (Untuk Pengujian & Simulator)

    private var tombolDemo: some View {
        Button {
            vm.masukModeDemo()
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "person.crop.circle.badge.checkmark")
                    .font(.system(size: 15, weight: .bold))
                    .foregroundStyle(Color.sukaBrown)
                Text("Masuk Akun Pengujian (Demo)")
                    .font(SukaFont.jakarta(14, weight: .bold))
                    .foregroundStyle(Color.sukaInk)
            }
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(Color.white, in: Capsule())
            .bayanganHangat(6)
            .contentShape(Capsule())
        }
        .buttonStyle(.mentul(0.97))
        .accessibilityIdentifier("tombol-masuk-demo")
    }
    #endif
}

/// Maskot chef dalam lingkaran SukaTint bercincin putih, dengan beberapa
/// hiasan kecil — padanan `IlustrasiSambutan` Android.
private struct HeroIlustrasiLogin: View {
    @State private var bernapas = false

    var body: some View {
        ZStack {
            Circle()
                .fill(Color.sukaTint)
                .overlay(Circle().stroke(Color.white, lineWidth: 4))
                .frame(width: 240, height: 240)
                .scaleEffect(bernapas ? 1.03 : 0.98)
                .animation(.easeInOut(duration: 2.8).repeatForever(autoreverses: true), value: bernapas)
                .offset(y: 14)

            // Hiasan kecil (dekoratif).
            Circle().stroke(Color.sukaOrange, lineWidth: 4).frame(width: 28, height: 28).offset(x: -125, y: -45)
            Circle().fill(Color.sukaOrange).frame(width: 12, height: 12).offset(x: 130, y: 10)
            Circle().fill(Color.sukaGreen.opacity(0.6)).frame(width: 10, height: 10).offset(x: -135, y: 40)
            Circle().fill(Color.sukaBrown.opacity(0.3)).frame(width: 8, height: 8).offset(x: -70, y: -110)
            RoundedRectangle(cornerRadius: 3).fill(Color.sukaOrange.opacity(0.75))
                .frame(width: 12, height: 12).rotationEffect(.degrees(20)).offset(x: 115, y: 95)

            Image("IlustrasiLogin")
                .resizable()
                .scaledToFit()
                .frame(width: 220, height: 220)
                .offset(y: 16)
        }
        .frame(height: 280)
        .accessibilityHidden(true)
        .onAppear { bernapas = true }
    }
}

/// Kotak galat merah lembut bersudut 16 (tanpa garis tepi).
private struct KotakGalat: View {
    let pesan: String
    let onTutup: () -> Void

    var body: some View {
        HStack(alignment: .center, spacing: 10) {
            Image(systemName: "exclamationmark.circle.fill")
                .font(.system(size: 16))
                .foregroundStyle(Color(hex: 0xB91C1C))

            Text(pesan)
                .font(SukaFont.jakarta(12, weight: .medium))
                .foregroundStyle(Color(hex: 0x991B1B))
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityIdentifier("pesan-galat-masuk")

            Button(action: onTutup) {
                Image(systemName: "xmark")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(Color(hex: 0xB91C1C))
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityLabel("Tutup pesan")
        }
        .padding(.leading, 14)
        .padding(.vertical, 2)
        .background(Color(hex: 0xFEF2F2), in: RoundedRectangle(cornerRadius: 16))
    }
}
