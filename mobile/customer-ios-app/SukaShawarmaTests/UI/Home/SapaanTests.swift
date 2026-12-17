import Testing
@testable import SukaShawarma

/// Porting `SapaanTest.kt`: sapaan kepala Beranda dari nama sesi.
struct SapaanTests {
    @Test func tamuTanpaNama() {
        #expect(sapaanPelanggan(nil) == sapaanTamu)
        #expect(sapaanTamu == "Hai, Pencinta Shawarma!")
    }

    @Test func namaKosongAtauSpasiJadiTamu() {
        #expect(sapaanPelanggan("") == sapaanTamu)
        #expect(sapaanPelanggan("   ") == sapaanTamu)
    }

    @Test func namaTunggalDikapitalkan() {
        #expect(sapaanPelanggan("rizky") == "Hai, Rizky!")
    }

    @Test func hanyaKataPertamaDanHurufDepanKapital() {
        #expect(sapaanPelanggan("  RIZKY akbar ") == "Hai, Rizky!")
    }
}
