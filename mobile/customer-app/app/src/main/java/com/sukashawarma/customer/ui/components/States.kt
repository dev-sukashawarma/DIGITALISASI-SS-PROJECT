package com.sukashawarma.customer.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Inbox
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.data.api.GatewayError
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

/*
 * Keadaan layar (Redesign v2, Des 2026): komposisi tengah yang seimbang --
 * medali ikon, judul ExtraBold, penjelasan muted, dan tombol pil cokelat bila
 * ada aksi. Tanda tangan fungsi publik sengaja tetap; dipakai banyak layar.
 */

/** Medali ikon: cakram putih ber-bayangan hangat berisi ikon bulat lembut. */
@Composable
private fun MedaliIkon(ikon: ImageVector) {
    Box(
        modifier = Modifier
            .size(104.dp)
            .bayanganHangat(elevasi = 8.dp, bentuk = CircleShape)
            .clip(CircleShape)
            .background(Color.White),
        contentAlignment = Alignment.Center
    ) {
        IkonBulatLembut(ikon = ikon, ukuran = 80.dp)
    }
}

/** Judul + penjelasan di tengah, dipakai bersama oleh semua keadaan. */
@Composable
private fun JudulDanPenjelasan(judul: String, penjelasan: String) {
    Spacer(modifier = Modifier.height(20.dp))
    Text(
        text = judul,
        style = MaterialTheme.typography.titleLarge.copy(
            fontWeight = FontWeight.ExtraBold,
            color = SukaInk,
            fontSize = 19.sp,
            lineHeight = 24.sp
        ),
        textAlign = TextAlign.Center
    )
    Spacer(modifier = Modifier.height(6.dp))
    Text(
        text = penjelasan,
        style = MaterialTheme.typography.bodyMedium.copy(
            color = SukaMuted,
            fontSize = 14.sp,
            lineHeight = 20.sp,
            fontWeight = FontWeight.Medium
        ),
        textAlign = TextAlign.Center
    )
}

@Composable
fun MemuatState(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.fillMaxWidth().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        CircularProgressIndicator(
            color = SukaBrown,
            trackColor = SukaTint,
            strokeWidth = 3.5.dp,
            modifier = Modifier.size(40.dp)
        )
    }
}

@Composable
fun EmptyState(
    judul: String,
    penjelasan: String,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier.fillMaxWidth().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        MedaliIkon(Icons.Filled.Inbox)
        JudulDanPenjelasan(judul = judul, penjelasan = penjelasan)
    }
}

/**
 * Belum ada outlet terpilih dan aplikasi tidak bisa menentukannya sendiri --
 * pemasangan baru dengan >1 outlet, atau outlet tersimpan sudah dicabut dari
 * aplikasi. Tombolnya wajib: tanpa itu layar jatuh ke katalog kosong tanpa
 * kepala outlet, dan pelanggan tak punya jalan keluar.
 */
@Composable
fun PerluPilihOutletState(
    onPilihOutlet: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier.fillMaxWidth().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        MedaliIkon(Icons.Filled.Storefront)
        JudulDanPenjelasan(
            judul = "Pilih outlet dulu",
            penjelasan = "Pilih outlet Suka Shawarma terdekat untuk melihat menu dan memesan."
        )
        Spacer(modifier = Modifier.height(24.dp))
        TombolUtamaPenuh(
            teks = "Pilih Outlet",
            onClick = onPilihOutlet,
            modifier = Modifier.width(220.dp)
        )
    }
}

/**
 * Menerjemahkan galat gateway jadi kalimat yang bisa ditindak pelanggan.
 *
 * Fungsi murni supaya bisa diuji tanpa menyalakan Compose, dan supaya tidak
 * ada layar yang diam-diam mengarang kalimatnya sendiri.
 */
fun pesanGalat(error: GatewayError): String = when (error) {
    is GatewayError.Jaringan ->
        "Tidak bisa terhubung. Periksa koneksi internetmu, lalu coba lagi."
    is GatewayError.Server ->
        "Layanan sedang bermasalah. Coba lagi sebentar lagi."
    GatewayError.SesiTidakSah ->
        "Sesimu sudah berakhir. Masuk lagi untuk melanjutkan."
    is GatewayError.Kode -> error.pesan
}

@Composable
fun ErrorState(
    error: GatewayError,
    onCobaLagi: () -> Unit,
    modifier: Modifier = Modifier,
    onMasukLagi: (() -> Unit)? = null
) {
    val masukLagi = error is GatewayError.SesiTidakSah && onMasukLagi != null
    Column(
        modifier = modifier.fillMaxWidth().padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        MedaliIkon(if (error is GatewayError.SesiTidakSah) Icons.Filled.Lock else Icons.Filled.CloudOff)
        JudulDanPenjelasan(judul = "Gagal memuat", penjelasan = pesanGalat(error))
        Spacer(modifier = Modifier.height(24.dp))
        if (masukLagi) {
            TombolUtamaPenuh(
                teks = "Masuk Lagi",
                onClick = onMasukLagi!!,
                modifier = Modifier.width(220.dp)
            )
        } else {
            TombolUtamaPenuh(
                teks = "Coba lagi",
                onClick = onCobaLagi,
                modifier = Modifier.width(220.dp)
            )
        }
    }
}
