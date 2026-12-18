package com.sukashawarma.customer.ui.payment

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.ui.components.BarisRingkasan
import com.sukashawarma.customer.ui.components.BilahAksiBawah
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.config.LocalConfigApp
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBody
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

/**
 * Layar 12 - Pesanan Berhasil (Redesign v2 tahap 3, Des 2026): lingkaran
 * SukaGreen bercentang putih yang "meletup" masuk, judul Lilita, kartu nomor
 * pengambilan besar, kartu outlet pengambilan, lalu aksi pil di bilah bawah.
 */
@Composable
fun SuccessScreen(
    nomorPesanan: Int?,
    namaOutlet: String?,
    onLihatStatus: () -> Unit,
    onKembaliKeKatalog: () -> Unit,
    modifier: Modifier = Modifier
) {
    val scrollState = rememberScrollState()

    // Animasi masuk ringan: lingkaran membesar dari 0,5 dengan pegas.
    var tampil by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { tampil = true }
    val skalaMasuk by animateFloatAsState(
        targetValue = if (tampil) 1f else 0.5f,
        animationSpec = spring(
            dampingRatio = 0.55f,
            stiffness = Spring.StiffnessLow
        ),
        label = "skalaMasuk"
    )
    val alphaMasuk by animateFloatAsState(
        targetValue = if (tampil) 1f else 0f,
        animationSpec = tween(250),
        label = "alphaMasuk"
    )

    // Denyut lembut lingkaran luar
    val infiniteTransition = rememberInfiniteTransition(label = "pulseGlow")
    val glowScale by infiniteTransition.animateFloat(
        initialValue = 0.9f,
        targetValue = 1.08f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200),
            repeatMode = RepeatMode.Reverse
        ),
        label = "glowScale"
    )

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        topBar = {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(SukaCream)
                    .statusBarsPadding()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TombolIkonBundar(
                    ikon = Icons.Filled.Close,
                    keterangan = "Tutup",
                    onClick = onKembaliKeKatalog
                )
                Box(
                    modifier = Modifier.weight(1f),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "ORDER-AHEAD & PICK-UP",
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(SukaTint)
                            .padding(horizontal = 12.dp, vertical = 5.dp),
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = SukaBrown,
                            fontSize = 11.sp,
                            letterSpacing = 0.5.sp
                        ),
                        maxLines = 1
                    )
                }
                Spacer(modifier = Modifier.size(48.dp))
            }
        },
        bottomBar = {
            BilahAksiBawah {
                TombolUtamaPenuh(
                    teks = "Lihat Status Pesanan",
                    onClick = onLihatStatus
                )
                TombolPilGarisSukses(
                    teks = "Kembali ke Menu",
                    onClick = onKembaliKeKatalog
                )
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // 1. Lingkaran sukses
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .padding(top = 8.dp)
                    .size(124.dp)
                    .graphicsLayer {
                        scaleX = skalaMasuk
                        scaleY = skalaMasuk
                        alpha = alphaMasuk
                    }
            ) {
                Box(
                    modifier = Modifier
                        .size(116.dp)
                        .graphicsLayer {
                            scaleX = glowScale
                            scaleY = glowScale
                        }
                        .clip(CircleShape)
                        .background(SukaGreen.copy(alpha = 0.14f))
                )
                Box(
                    modifier = Modifier
                        .size(88.dp)
                        .bayanganHangat(elevasi = 10.dp, bentuk = CircleShape)
                        .clip(CircleShape)
                        .background(SukaGreen),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Filled.Check,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(48.dp)
                    )
                }
            }

            // 2. Judul & subjudul
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "Pesanan Berhasil!",
                    fontFamily = LilitaOne,
                    color = SukaInk,
                    fontSize = 28.sp,
                    lineHeight = 32.sp,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = "Pembayaran terkonfirmasi. Dapur Suka sedang menyiapkan pesanan lezatmu.",
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = SukaMuted,
                        fontWeight = FontWeight.Medium,
                        fontSize = 13.sp,
                        lineHeight = 18.sp
                    ),
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(horizontal = 16.dp)
                )
            }

            // 3. Kartu nomor pengambilan
            KartuPutih(padding = 20.dp) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "KODE PENGAMBILAN KASIR",
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(SukaTint)
                            .padding(horizontal = 12.dp, vertical = 4.dp),
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = SukaBrown,
                            fontSize = 11.sp,
                            letterSpacing = 1.sp
                        )
                    )
                    Text(
                        text = nomorPesanan?.toString() ?: "-",
                        fontFamily = LilitaOne,
                        color = SukaBrown,
                        fontSize = ukuranNomor(nomorPesanan),
                        letterSpacing = 2.sp,
                        textAlign = TextAlign.Center,
                        maxLines = 1
                    )
                    Text(
                        text = "Sebutkan nomor ini di kasir saat mengambil pesanan.",
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = SukaMuted,
                            fontWeight = FontWeight.Medium,
                            fontSize = 12.sp
                        ),
                        textAlign = TextAlign.Center
                    )
                }
            }

            // 4. Kartu outlet pengambilan
            KartuPutih {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    IkonBulatLembut(ikon = Icons.Filled.Storefront, ukuran = 44.dp)
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Outlet Pengambilan",
                            style = MaterialTheme.typography.labelSmall.copy(
                                color = SukaMuted,
                                fontWeight = FontWeight.Medium,
                                fontSize = 12.sp
                            )
                        )
                        Text(
                            text = namaOutlet ?: "Suka Shawarma",
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontWeight = FontWeight.ExtraBold,
                                color = SukaInk,
                                fontSize = 15.sp
                            )
                        )
                    }
                }
                Spacer(modifier = Modifier.height(14.dp))
                BarisRingkasan(
                    label = "Estimasi Siap",
                    nilai = LocalConfigApp.current.estimasiSiap,
                    warnaNilai = SukaBrown
                )
                Spacer(modifier = Modifier.height(8.dp))
                BarisRingkasan(
                    label = "Metode Ambil",
                    nilai = "Ambil Mandiri (Self-Pickup)",
                    warnaNilai = SukaGreen
                )
            }

            // 5. Tips pengambilan
            KartuPutih(padding = 14.dp) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    IkonBulatLembut(ikon = Icons.Filled.Lightbulb, ukuran = 36.dp)
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Tips Pengambilan di Outlet:",
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontWeight = FontWeight.ExtraBold,
                                color = SukaInk,
                                fontSize = 13.sp
                            )
                        )
                        Text(
                            text = "Kamu bisa langsung menuju counter khusus Online Pickup tanpa perlu ikut antrean kasir.",
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = SukaBody,
                                fontWeight = FontWeight.Medium,
                                fontSize = 12.sp,
                                lineHeight = 16.sp
                            ),
                            modifier = Modifier.padding(top = 2.dp)
                        )
                    }
                }
            }
        }
    }
}

/** Tombol aksi kedua: pil bergaris cokelat 1,5dp, teks cokelat, tinggi 52dp. */
@Composable
private fun TombolPilGarisSukses(
    teks: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(52.dp)
            .clip(CircleShape)
            .border(1.5.dp, SukaBrown, CircleShape)
            .bounceClick(scaleDown = 0.97f, onClick = onClick)
            .semantics(mergeDescendants = true) { role = Role.Button }
            .padding(horizontal = 20.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = teks,
            color = SukaBrown,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 15.sp,
            maxLines = 1
        )
    }
}

/**
 * Ukuran font nomor pesanan, menyusut mengikuti panjangnya.
 */
private fun ukuranNomor(nomor: Int?): TextUnit = when ((nomor?.toString()?.length ?: 1)) {
    in 0..4 -> 54.sp
    5 -> 44.sp
    6 -> 36.sp
    else -> 28.sp
}
