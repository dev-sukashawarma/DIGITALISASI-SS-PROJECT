package com.sukashawarma.customer.ui.home

private const val AWALAN_KATEGORI_PANJANG = "original shawarma "

/**
 * Label singkat untuk lingkaran kategori Beranda: awalan "Original Shawarma"
 * dibuang ("Original Shawarma Sapi" -> "Sapi"). Lingkarannya hanya 84dp, jadi
 * nama utuh selalu terpotong ("Original Shawarma S..."), padahal konteksnya
 * sudah jelas. Nama tanpa awalan itu, atau yang sisanya kosong, dipakai utuh.
 * Padanan iOS: `labelKategoriSingkat` (HomeView.swift).
 */
fun labelKategoriSingkat(nama: String): String {
    val rapi = nama.trim()
    if (!rapi.lowercase().startsWith(AWALAN_KATEGORI_PANJANG)) return rapi
    val sisa = rapi.substring(AWALAN_KATEGORI_PANJANG.length).trim()
    return if (sisa.isEmpty()) rapi else sisa.replaceFirstChar { it.uppercase() }
}
