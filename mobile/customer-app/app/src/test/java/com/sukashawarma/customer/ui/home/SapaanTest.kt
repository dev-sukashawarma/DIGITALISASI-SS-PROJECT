package com.sukashawarma.customer.ui.home

import org.junit.Assert.assertEquals
import org.junit.Test

class SapaanTest {

    @Test
    fun `tanpa nama memakai sapaan tamu`() {
        assertEquals(SAPAAN_TAMU, sapaanPelanggan(null))
        assertEquals(SAPAAN_TAMU, sapaanPelanggan(""))
        assertEquals(SAPAAN_TAMU, sapaanPelanggan("   "))
    }

    @Test
    fun `nama depan dikapitalkan`() {
        assertEquals("Hai, Rizky!", sapaanPelanggan("rizky"))
    }

    @Test
    fun `hanya kata pertama, spasi berlebih diabaikan`() {
        assertEquals("Hai, Rizky!", sapaanPelanggan("  RIZKY akbar "))
    }
}
