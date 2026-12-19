package com.sukashawarma.customer.ui.home

import org.junit.Assert.assertEquals
import org.junit.Test

class LabelKategoriTest {
    @Test
    fun `awalan Original Shawarma dibuang`() {
        assertEquals("Sapi", labelKategoriSingkat("Original Shawarma Sapi"))
        assertEquals("Ayam", labelKategoriSingkat("Original Shawarma Ayam"))
        assertEquals("Mix", labelKategoriSingkat("  original shawarma  mix "))
        assertEquals("AYAM", labelKategoriSingkat("ORIGINAL SHAWARMA AYAM"))
    }

    @Test
    fun `nama tanpa awalan dipakai utuh`() {
        assertEquals("Suka Suka", labelKategoriSingkat("Suka Suka"))
        assertEquals("Chick N Chips", labelKategoriSingkat(" Chick N Chips "))
        assertEquals("Original Shawarma", labelKategoriSingkat("Original Shawarma"))
        assertEquals("Shawarma Original Sapi", labelKategoriSingkat("Shawarma Original Sapi"))
    }
}
