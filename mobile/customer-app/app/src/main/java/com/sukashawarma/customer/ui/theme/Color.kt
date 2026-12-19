package com.sukashawarma.customer.ui.theme

import androidx.compose.ui.graphics.Color

/**
 * Palet terkunci. Angka kontrasnya sudah dihitung dan dikunci oleh
 * ColorContrastTest — jangan ubah tanpa menjalankan test itu.
 *
 * Aturan yang tidak boleh dilanggar: teks putih TIDAK PERNAH di atas
 * SukaOrange (kontras 2,3:1). Oranye selalu membawa SukaInk.
 */
val SukaBrown = Color(0xFF701604)   // tombol utama, teks putih  — 11,6:1
val SukaOrange = Color(0xFFF29744)  // aksen & harga, teks ink   —  7,3:1
val SukaInk = Color(0xFF400A07)     // teks utama
// Latar putih keabuan (18 Des 2026, permintaan owner: krem F8EEE2 terasa
// hampa; acuan gaya: kartu putih bergaris tipis di atas latar nyaris putih).
// Nama token dipertahankan agar 20-an layar tak berubah. Kartu dipisahkan
// dari latar oleh SukaGaris + bayangan halus, bukan oleh beda warna.
val SukaCream = Color(0xFFF6F5F3)   // latar
val SukaGreen = Color(0xFF0A7D2C)   // sukses, outlet buka

val SukaCard = Color(0xFFFFFFFF)
val SukaGaris = Color(0xFFEAE6E2)   // garis tepi tipis kartu & tombol putih
val SukaAbuLembut = Color(0xFFEFEDEA) // isi lingkaran kategori
val SukaBorder = Color(0xFFF1DDC9)
val SukaMuted = Color(0xFF8F705A)   // dulu 9A7A63; digelapkan bersama latar baru
val SukaBody = Color(0xFF6B5548)
val SukaTint = Color(0xFFFDF0E2)
