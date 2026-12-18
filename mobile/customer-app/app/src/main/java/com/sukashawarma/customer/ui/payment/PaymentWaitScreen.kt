package com.sukashawarma.customer.ui.payment

import android.content.ActivityNotFoundException
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.HourglassEmpty
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.TimerOff
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.data.uraiWaktuIso
import com.sukashawarma.customer.ui.components.BilahAksiBawah
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.JudulKartu
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.KartuQris
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.format.rupiah
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBody
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaOrange
import com.sukashawarma.customer.ui.theme.SukaTint
import kotlinx.coroutines.delay

/**
 * Layar 11 - Menunggu Pembayaran QRIS (Redesign v2 tahap 3, Des 2026).
 *
 * Satu kartu putih besar memuat semua yang dibutuhkan saat membayar: total
 * tagihan, hitung mundur, dan kode QR berbingkai putih. Keadaan akhir
 * (gagal / kedaluwarsa / waktu habis / galat) memakai kartu berikon dengan
 * aksi utama pil cokelat + aksi kedua pil garis cokelat.
 */
@Composable
fun PaymentWaitScreen(
    viewModel: PaymentViewModel,
    onSelesai: (nomorPesanan: Int?) -> Unit,
    onKembaliKeRingkasan: () -> Unit,
    onLihatRiwayat: () -> Unit,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val scrollState = rememberScrollState()

    var urlTerbuka by remember { mutableStateOf<String?>(null) }
    var tampilkanInfoQris by remember { mutableStateOf(false) }
    var qrisGagalDigambar by remember { mutableStateOf(false) }

    BackHandler(enabled = state.sedangMembatalkan) {}

    LaunchedEffect(state.paymentUrl, state.qrString) {
        val url = state.paymentUrl
        if (state.qrString == null && url != null && url != urlTerbuka) {
            urlTerbuka = url
            bukaHalamanBayar(context, url)
        }
    }

    LaunchedEffect(state.dibayar) {
        if (state.dibayar) onSelesai(state.nomorPesanan)
    }

    // Countdown Timer berdasarkan expiresAt dari server (fallback 15 menit)
    var detikTersisa by remember(state.expiresAt) {
        val batasEpoch = state.expiresAt?.let { uraiWaktuIso(it) }
        val sisaAwal = if (batasEpoch != null) {
            (((batasEpoch - System.currentTimeMillis()) / 1000L).coerceAtLeast(0L)).toInt()
        } else {
            15 * 60
        }
        mutableIntStateOf(sisaAwal)
    }
    LaunchedEffect(state.expiresAt) {
        val batasEpoch = state.expiresAt?.let { uraiWaktuIso(it) }
        while (detikTersisa > 0) {
            delay(1000L)
            detikTersisa = if (batasEpoch != null) {
                (((batasEpoch - System.currentTimeMillis()) / 1000L).coerceAtLeast(0L)).toInt()
            } else {
                (detikTersisa - 1).coerceAtLeast(0)
            }
        }
        if (batasEpoch != null && detikTersisa == 0) {
            viewModel.waktuTimerHabis()
        }
    }
    val menit = detikTersisa / 60
    val detik = detikTersisa % 60
    val formatWaktu = "%02d:%02d".format(menit, detik)

    // Animasi denyut titik status "Menunggu Pembayaran"
    val infiniteTransition = rememberInfiniteTransition(label = "pulse")
    val dotAlpha by infiniteTransition.animateFloat(
        initialValue = 0.4f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(1000),
            repeatMode = RepeatMode.Reverse
        ),
        label = "dotAlpha"
    )

    if (tampilkanInfoQris) {
        AlertDialog(
            onDismissRequest = { tampilkanInfoQris = false },
            containerColor = Color.White,
            shape = RoundedCornerShape(24.dp),
            title = {
                Text(
                    text = "Informasi Pembayaran QRIS",
                    style = MaterialTheme.typography.titleMedium.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaInk
                    )
                )
            },
            text = {
                Text(
                    text = "Kode QRIS ini berlaku untuk satu transaksi pesanan Suka Shawarma dan dapat dipindai dari seluruh aplikasi mobile banking maupun e-wallet berstandar QRIS nasional.\n\nStatus pembayaran diperiksa secara otomatis setiap beberapa detik, atau tekan tombol 'Cek Status Pembayaran' setelah berhasil membayar.",
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = SukaBody,
                        lineHeight = 18.sp
                    )
                )
            },
            confirmButton = {
                TextButton(onClick = { tampilkanInfoQris = false }) {
                    Text(
                        text = "Mengerti",
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaBrown
                    )
                }
            }
        )
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        topBar = {
            PageBrandHeader(
                judul = "Pembayaran QRIS",
                subjudul = "Order-Ahead & Ambil di Outlet",
                onKembali = { if (!state.sedangMembatalkan) onKembaliKeRingkasan() },
                aksiKanan = {
                    TombolIkonBundar(
                        ikon = Icons.Filled.Info,
                        keterangan = "Bantuan",
                        onClick = { tampilkanInfoQris = true }
                    )
                }
            )
        },
        bottomBar = {
            val sedangMenunggu = (state.memuat || state.menungguKonfirmasi || state.qrString != null) &&
                !state.gagalBayar && !state.kadaluarsa && !state.waktuHabis && state.pesanGalat == null
            if (sedangMenunggu) {
                BilahAksiBawah {
                    TombolUtamaPenuh(
                        teks = "Cek Status Pembayaran",
                        onClick = viewModel::periksaStatusSekarang,
                        aktif = !state.memuat && !state.sedangMembatalkan,
                        ikonDepan = Icons.Filled.Refresh
                    )
                    TombolPilGarisBayar(
                        teks = if (state.sedangMembatalkan) "Membatalkan..." else "Batalkan Pembayaran",
                        onClick = {
                            viewModel.batalkanPercobaan(onSelesaiBatal = onKembaliKeRingkasan)
                        },
                        aktif = !state.sedangMembatalkan
                    )
                }
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            when {
                state.gagalBayar -> {
                    KartuKeadaanBayar(
                        ikon = Icons.Filled.Close,
                        judul = "Pembayaran Tidak Berhasil",
                        keterangan = "Pembayaran ditolak atau dibatalkan. Keranjangmu masih tersimpan.",
                        onAksiUtama = viewModel::bayar,
                        labelUtama = "Coba Bayar Lagi",
                        onAksiKedua = onKembaliKeRingkasan,
                        labelKedua = "Kembali ke Ringkasan"
                    )
                }

                state.kadaluarsa -> {
                    KartuKeadaanBayar(
                        ikon = Icons.Filled.TimerOff,
                        judul = "Batas Waktu Habis",
                        keterangan = "Batas waktu pesanan ini sudah lewat. Tekan di bawah untuk membuat pembayaran baru.",
                        onAksiUtama = viewModel::bayar,
                        labelUtama = "Buat Pembayaran Baru",
                        onAksiKedua = onKembaliKeRingkasan,
                        labelKedua = "Kembali ke Ringkasan"
                    )
                }

                state.waktuHabis -> {
                    KartuKeadaanBayar(
                        ikon = Icons.Filled.HourglassEmpty,
                        judul = "Belum Ada Kabar dari Bank",
                        keterangan = "Kalau kamu sudah membayar, pesananmu sedang diproses di kasir — cek riwayat beberapa saat lagi. Kalau belum, coba bayar lagi.",
                        onAksiUtama = onLihatRiwayat,
                        labelUtama = "Cek Riwayat Pesanan",
                        onAksiKedua = viewModel::bayar,
                        labelKedua = "Coba Bayar Lagi"
                    )
                }

                state.pesanGalat != null -> {
                    KartuKeadaanBayar(
                        ikon = Icons.Filled.Warning,
                        judul = "Terjadi Kendala",
                        keterangan = state.pesanGalat!!,
                        onAksiUtama = viewModel::bayar,
                        labelUtama = "Coba Lagi",
                        onAksiKedua = onKembaliKeRingkasan,
                        labelKedua = "Kembali ke Ringkasan"
                    )
                }

                state.memuat || state.menungguKonfirmasi || state.qrString != null -> {
                    // 1. Kartu utama: status, total, hitung mundur, QRIS.
                    KartuPutih(padding = 20.dp) {
                        Column(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            // Pil status dengan titik berdenyut
                            Row(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(SukaTint)
                                    .padding(horizontal = 12.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(8.dp)
                                        .alpha(dotAlpha)
                                        .clip(CircleShape)
                                        .background(SukaOrange)
                                )
                                Text(
                                    text = "Menunggu Pembayaran",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = FontWeight.ExtraBold,
                                        color = SukaBrown,
                                        fontSize = 12.sp
                                    )
                                )
                            }

                            // Total bayar -- nominal Lilita besar cokelat
                            if (state.totalTagihan > 0) {
                                Spacer(modifier = Modifier.height(14.dp))
                                Text(
                                    text = "Total Tagihan Pembayaran",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        color = SukaMuted,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 12.sp
                                    )
                                )
                                Text(
                                    text = rupiah(state.totalTagihan),
                                    fontFamily = LilitaOne,
                                    color = SukaBrown,
                                    fontSize = 34.sp,
                                    lineHeight = 40.sp,
                                    maxLines = 1
                                )
                            }

                            // Hitung mundur dalam pil SukaTint
                            Spacer(modifier = Modifier.height(12.dp))
                            Text(
                                text = "Selesaikan pembayaran dalam waktu",
                                style = MaterialTheme.typography.bodySmall.copy(
                                    color = SukaMuted,
                                    fontWeight = FontWeight.Medium,
                                    fontSize = 12.sp
                                )
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Row(
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(SukaTint)
                                    .padding(horizontal = 18.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Schedule,
                                    contentDescription = null,
                                    tint = SukaBrown,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = formatWaktu,
                                    fontFamily = LilitaOne,
                                    color = SukaBrown,
                                    fontSize = 24.sp,
                                    letterSpacing = 1.sp
                                )
                            }

                            // Label QRIS
                            Spacer(modifier = Modifier.height(20.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                IkonBulatLembut(ikon = Icons.Filled.QrCode2, ukuran = 40.dp)
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "QRIS",
                                        style = MaterialTheme.typography.titleSmall.copy(
                                            fontWeight = FontWeight.ExtraBold,
                                            color = SukaInk,
                                            fontSize = 15.sp
                                        )
                                    )
                                    Text(
                                        text = "STANDAR PEMBAYARAN NASIONAL",
                                        style = MaterialTheme.typography.labelSmall.copy(
                                            fontWeight = FontWeight.Bold,
                                            color = SukaMuted,
                                            fontSize = 10.sp,
                                            letterSpacing = 0.4.sp
                                        )
                                    )
                                }
                            }

                            // Kode QR dalam bingkai putih bersudut 20 + bayangan hangat
                            Spacer(modifier = Modifier.height(14.dp))
                            state.qrString?.let { qr ->
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .bayanganHangat(elevasi = 8.dp)
                                        .clip(RoundedCornerShape(20.dp))
                                        .background(Color.White)
                                        .padding(8.dp)
                                ) {
                                    KartuQris(
                                        qrString = qr,
                                        onStatusGambar = { berhasil -> qrisGagalDigambar = !berhasil }
                                    )
                                }
                            } ?: run {
                                qrisGagalDigambar = false
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(220.dp)
                                        .clip(RoundedCornerShape(20.dp))
                                        .background(SukaTint),
                                    contentAlignment = Alignment.Center
                                ) {
                                    CircularProgressIndicator(color = SukaBrown)
                                }
                            }

                            // Merchant resmi
                            Spacer(modifier = Modifier.height(14.dp))
                            Text(
                                text = "MERCHANT RESMI",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = FontWeight.Bold,
                                    color = SukaMuted,
                                    fontSize = 10.sp,
                                    letterSpacing = 0.5.sp
                                )
                            )
                            Text(
                                text = "SUKA SHAWARMA INDONESIA",
                                style = MaterialTheme.typography.titleSmall.copy(
                                    fontWeight = FontWeight.ExtraBold,
                                    color = SukaInk,
                                    fontSize = 14.sp
                                )
                            )
                            Row(
                                modifier = Modifier.padding(top = 2.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Verified,
                                    contentDescription = null,
                                    tint = SukaGreen,
                                    modifier = Modifier.size(13.dp)
                                )
                                Text(
                                    text = "Merchant QRIS Terverifikasi",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = FontWeight.Bold,
                                        color = SukaGreen,
                                        fontSize = 11.sp
                                    )
                                )
                            }

                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = "Kode QR otomatis kedaluwarsa setelah batas waktu habis.",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    color = SukaMuted,
                                    fontSize = 11.sp
                                ),
                                textAlign = TextAlign.Center
                            )

                            // Jalan lain bila QR tak ada / gagal digambar
                            val urlCadangan = state.urlBayarTersimpan ?: state.paymentUrl
                            if ((state.qrString == null || qrisGagalDigambar) && urlCadangan != null) {
                                Spacer(modifier = Modifier.height(14.dp))
                                TombolPilGarisBayar(
                                    teks = "Buka Ulang Halaman Pembayaran",
                                    onClick = { bukaHalamanBayar(context, urlCadangan) }
                                )
                            }
                        }
                    }

                    // 2. Verifikasi otomatis
                    KartuPutih(padding = 14.dp) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(SukaGreen.copy(alpha = 0.12f)),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.CheckCircle,
                                    contentDescription = null,
                                    tint = SukaGreen,
                                    modifier = Modifier.size(20.dp)
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Verifikasi Pembayaran Otomatis",
                                    style = MaterialTheme.typography.titleSmall.copy(
                                        fontWeight = FontWeight.ExtraBold,
                                        color = SukaInk,
                                        fontSize = 13.sp
                                    )
                                )
                                Text(
                                    text = "Setelah membayar, status pesanan diperbarui otomatis. Kamu tidak perlu mengirim bukti transfer kasir.",
                                    style = MaterialTheme.typography.bodySmall.copy(
                                        color = SukaMuted,
                                        fontSize = 12.sp,
                                        lineHeight = 16.sp
                                    ),
                                    modifier = Modifier.padding(top = 2.dp)
                                )
                            }
                        }
                    }

                    // 3. Cara membayar: daftar bernomor + bank/e-wallet yang diterima
                    KartuPutih {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            JudulKartu(
                                teks = "Cara Membayar dengan QRIS",
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = "4 Langkah",
                                modifier = Modifier
                                    .clip(CircleShape)
                                    .background(SukaTint)
                                    .padding(horizontal = 10.dp, vertical = 3.dp),
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = FontWeight.Bold,
                                    color = SukaBrown,
                                    fontSize = 11.sp
                                )
                            )
                        }
                        Spacer(modifier = Modifier.height(12.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            LangkahBayar(
                                no = "1",
                                deskripsi = "Buka aplikasi mobile banking (BCA, Mandiri, BRI, Livin) atau e-Wallet (GoPay, OVO, ShopeePay, DANA)."
                            )
                            LangkahBayar(
                                no = "2",
                                deskripsi = "Pilih menu \"Scan\" atau \"Bayar\" lalu arahkan kamera ke kode QR di atas."
                            )
                            LangkahBayar(
                                no = "3",
                                deskripsi = "Periksa nama merchant SUKA SHAWARMA dan pastikan nominal sesuai total pesanan."
                            )
                            LangkahBayar(
                                no = "4",
                                deskripsi = "Masukkan PIN keamanan Anda dan konfirmasi pembayaran hingga selesai."
                            )
                        }
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = "MENERIMA SEMUA E-WALLET & MOBILE BANKING",
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = FontWeight.Bold,
                                color = SukaMuted,
                                fontSize = 10.sp,
                                letterSpacing = 0.5.sp
                            )
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            listOf("BCA", "Mandiri", "GoPay", "OVO", "ShopeePay", "DANA").forEach { bank ->
                                Text(
                                    text = bank,
                                    modifier = Modifier
                                        .clip(CircleShape)
                                        .background(SukaTint)
                                        .padding(horizontal = 10.dp, vertical = 5.dp),
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = FontWeight.Bold,
                                        color = SukaInk,
                                        fontSize = 11.sp
                                    )
                                )
                            }
                        }
                    }
                }

                else -> {
                    TombolUtamaPenuh(
                        teks = "Mulai Pembayaran",
                        onClick = viewModel::bayar
                    )
                }
            }
        }
    }
}

/** Satu langkah bayar: nomor di lingkaran SukaTint + keterangan. */
@Composable
private fun LangkahBayar(no: String, deskripsi: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.Top
    ) {
        Box(
            modifier = Modifier
                .size(24.dp)
                .clip(CircleShape)
                .background(SukaTint),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = no,
                style = MaterialTheme.typography.labelSmall.copy(
                    fontWeight = FontWeight.ExtraBold,
                    color = SukaBrown,
                    fontSize = 11.sp
                )
            )
        }
        Text(
            text = deskripsi,
            style = MaterialTheme.typography.bodySmall.copy(
                color = SukaBody,
                fontWeight = FontWeight.Medium,
                fontSize = 12.sp,
                lineHeight = 17.sp
            ),
            modifier = Modifier
                .weight(1f)
                .padding(top = 3.dp)
        )
    }
}

/**
 * Tombol aksi kedua: pil bergaris cokelat 1,5dp, teks cokelat, tinggi 52dp.
 * Nonaktif = garis & teks pudar, tak bisa diketuk.
 */
@Composable
private fun TombolPilGarisBayar(
    teks: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    aktif: Boolean = true
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(52.dp)
            .clip(CircleShape)
            .border(1.5.dp, if (aktif) SukaBrown else SukaBorder, CircleShape)
            .bounceClick(scaleDown = 0.97f, onClick = if (aktif) onClick else null)
            .semantics(mergeDescendants = true) {
                role = Role.Button
                if (!aktif) disabled()
            }
            .padding(horizontal = 20.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = teks,
            color = if (aktif) SukaBrown else SukaMuted,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 15.sp,
            maxLines = 1
        )
    }
}

/** Kartu keadaan akhir (gagal / kedaluwarsa / waktu habis / galat). */
@Composable
private fun KartuKeadaanBayar(
    ikon: ImageVector,
    judul: String,
    keterangan: String,
    onAksiUtama: () -> Unit,
    labelUtama: String,
    onAksiKedua: () -> Unit,
    labelKedua: String
) {
    KartuPutih(padding = 24.dp) {
        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            IkonBulatLembut(ikon = ikon, ukuran = 64.dp)
            Text(
                text = judul,
                fontFamily = LilitaOne,
                color = SukaInk,
                fontSize = 22.sp,
                lineHeight = 26.sp,
                textAlign = TextAlign.Center
            )
            Text(
                text = keterangan,
                style = MaterialTheme.typography.bodyMedium.copy(
                    color = SukaMuted,
                    fontWeight = FontWeight.Medium,
                    fontSize = 13.sp,
                    lineHeight = 19.sp
                ),
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.width(1.dp).height(4.dp))
            TombolUtamaPenuh(teks = labelUtama, onClick = onAksiUtama)
            TombolPilGarisBayar(teks = labelKedua, onClick = onAksiKedua)
        }
    }
}

private fun bukaHalamanBayar(context: android.content.Context, url: String) {
    val bersih = url.trim()
    if (!bersih.startsWith("https://") && !bersih.startsWith("http://")) return
    val warnaKustom = CustomTabColorSchemeParams.Builder()
        .setToolbarColor(SukaBrown.toArgb())
        .build()
    val intent = CustomTabsIntent.Builder()
        .setDefaultColorSchemeParams(warnaKustom)
        .setShowTitle(true)
        .build()
    try {
        intent.launchUrl(context, Uri.parse(bersih))
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(context, "Tidak ada peramban untuk membuka halaman pembayaran.", Toast.LENGTH_SHORT).show()
    }
}
