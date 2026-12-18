package com.sukashawarma.customer.ui.orders

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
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
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.ui.components.BarisRingkasan
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.JudulKartu
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.KotakTotal
import com.sukashawarma.customer.ui.components.MemuatState
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.pesanGalat
import com.sukashawarma.customer.ui.config.LocalConfigApp
import com.sukashawarma.customer.ui.config.tautanWa
import com.sukashawarma.customer.ui.format.rupiah
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

/** Abu-abu hangat untuk tahap yang belum tercapai (lingkaran & garis). */
private val AbuTahap = Color(0xFFEDE6DF)

/** Satu tahap di garis waktu. Datanya tetap dari [TahapPesanan] & [tahapTercapai]. */
private data class LangkahTahap(
    val tahap: TahapPesanan,
    val judul: String,
    val keterangan: String,
    val ikon: ImageVector
)

private val DAFTAR_LANGKAH = listOf(
    LangkahTahap(
        TahapPesanan.DITERIMA,
        "Pesanan Diterima",
        "Kasir telah menerima & memvalidasi pesananmu",
        Icons.Filled.ReceiptLong
    ),
    LangkahTahap(
        TahapPesanan.DIBUAT,
        "Sedang Dimasak",
        "Dapur sedang memanggang ayam & menggulung segar",
        Icons.Filled.Restaurant
    ),
    LangkahTahap(
        TahapPesanan.SIAP,
        "Siap Diambil",
        "Langsung menuju counter Online Pickup tanpa antre",
        Icons.Filled.ShoppingBag
    )
)

@Composable
fun OrderStatusScreen(
    viewModel: OrderStatusViewModel,
    onKembali: () -> Unit,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val scrollState = rememberScrollState()
    val konteks = LocalContext.current
    val config = LocalConfigApp.current

    // Animasi denyut lencana "live"
    val infiniteTransition = rememberInfiniteTransition(label = "pulseLive")
    val liveAlpha by infiniteTransition.animateFloat(
        initialValue = 0.4f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(1000),
            repeatMode = RepeatMode.Reverse
        ),
        label = "liveAlpha"
    )

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        topBar = {
            PageBrandHeader(
                judul = "Status Pesanan",
                subjudul = "Ambil Mandiri di Outlet",
                onKembali = onKembali,
                aksiKanan = {
                    TombolIkonBundar(
                        ikon = Icons.Filled.Refresh,
                        keterangan = "Segarkan",
                        onClick = viewModel::muat
                    )
                }
            )
        }
    ) { padding ->
        val pesanan = state.pesanan

        when {
            state.memuat && pesanan == null -> {
                Box(
                    modifier = Modifier
                        .padding(padding)
                        .fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    MemuatState()
                }
            }

            pesanan == null && state.galat != null -> {
                Box(
                    modifier = Modifier
                        .padding(padding)
                        .fillMaxSize()
                        .padding(horizontal = 20.dp, vertical = 16.dp),
                    contentAlignment = Alignment.Center
                ) {
                    KeadaanPesanan(
                        ikon = Icons.Filled.CloudOff,
                        judul = "Gagal memuat",
                        penjelasan = pesanGalat(state.galat!!),
                        teksTombol = "Coba lagi",
                        onTombol = viewModel::muat
                    )
                }
            }

            pesanan != null -> {
                val tampil = tampilanStatus(pesanan.statusDapur, pesanan.status)
                val berjalan = tampil.tahap != null && !tampil.berakhir
                val siapDiambil = tampil.tahap == TahapPesanan.SIAP && !tampil.selesai

                Column(
                    modifier = Modifier
                        .padding(padding)
                        .fillMaxSize()
                        .verticalScroll(scrollState)
                        .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // 1. Kartu besar: nomor pesanan + status saat ini
                    KartuPutih(padding = 20.dp) {
                        // "Live dari dapur" hanya untuk pesanan yang sudah masuk dapur & masih berjalan.
                        if (berjalan) {
                            Row(
                                modifier = Modifier
                                    .align(Alignment.CenterHorizontally)
                                    .clip(CircleShape)
                                    .background(if (siapDiambil) HijauLembut else SukaTint)
                                    .padding(horizontal = 12.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(7.dp)
                                        .alpha(liveAlpha)
                                        .clip(CircleShape)
                                        .background(if (siapDiambil) SukaGreen else SukaBrown)
                                )
                                Text(
                                    text = "LIVE DARI DAPUR",
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        fontWeight = FontWeight.ExtraBold,
                                        color = if (siapDiambil) SukaGreen else SukaBrown,
                                        fontSize = 10.sp,
                                        letterSpacing = 0.6.sp
                                    )
                                )
                            }
                            Spacer(modifier = Modifier.height(14.dp))
                        }

                        // Nomor pesanan kasir -- yang disebut pelanggan di depan kasir.
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (siapDiambil) HijauLembut else SukaTint)
                                .padding(vertical = 14.dp, horizontal = 12.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = "NOMOR PESANAN KASIR",
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = FontWeight.ExtraBold,
                                    color = if (siapDiambil) SukaGreen else SukaMuted,
                                    fontSize = 10.sp,
                                    letterSpacing = 1.sp
                                )
                            )
                            Text(
                                text = pesanan.posOrderNumber?.let { "#$it" } ?: "#-",
                                fontFamily = LilitaOne,
                                fontSize = 48.sp,
                                lineHeight = 54.sp,
                                letterSpacing = 1.sp,
                                color = if (siapDiambil) SukaGreen else SukaBrown,
                                maxLines = 1
                            )
                        }

                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = when (tampil.tahap) {
                                TahapPesanan.DITERIMA -> "Pesanan Diterima!"
                                TahapPesanan.DIBUAT -> "Shawarma Kamu Sedang Dibuat!"
                                TahapPesanan.SIAP -> if (tampil.selesai) "Pesanan Sudah Diambil" else "Pesanan Siap Diambil!"
                                null -> tampil.judul
                            },
                            fontFamily = LilitaOne,
                            fontSize = 22.sp,
                            lineHeight = 27.sp,
                            color = when {
                                siapDiambil -> SukaGreen
                                tampil.dibatalkan -> MerahTeks
                                else -> SukaInk
                            },
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = tampil.penjelasan,
                            style = MaterialTheme.typography.bodyMedium.copy(
                                color = SukaMuted,
                                fontSize = 13.sp,
                                lineHeight = 18.sp,
                                fontWeight = FontWeight.Medium
                            ),
                            textAlign = TextAlign.Center,
                            modifier = Modifier.fillMaxWidth()
                        )

                        // Pil estimasi / siap diambil
                        if (!tampil.dibatalkan && !tampil.tidakDiproses) {
                            Spacer(modifier = Modifier.height(14.dp))
                            Row(
                                modifier = Modifier
                                    .align(Alignment.CenterHorizontally)
                                    .clip(CircleShape)
                                    .background(if (siapDiambil) SukaGreen else SukaTint)
                                    .padding(horizontal = 14.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    imageVector = if (siapDiambil || tampil.selesai) Icons.Filled.CheckCircle else Icons.Filled.Schedule,
                                    contentDescription = null,
                                    tint = if (siapDiambil) Color.White else SukaBrown,
                                    modifier = Modifier.size(16.dp)
                                )
                                Text(
                                    text = when (tampil.tahap) {
                                        TahapPesanan.DITERIMA -> "Estimasi Siap: ~${config.estimasiSiap}"
                                        TahapPesanan.DIBUAT -> "Estimasi Siap: ~${config.estimasiSiap}"
                                        TahapPesanan.SIAP -> if (tampil.selesai) "Selesai" else "Siap Diambil Sekarang!"
                                        null -> "Menunggu"
                                    },
                                    style = MaterialTheme.typography.labelMedium.copy(
                                        fontWeight = FontWeight.ExtraBold,
                                        color = if (siapDiambil) Color.White else SukaBrown,
                                        fontSize = 12.sp
                                    )
                                )
                            }
                        }
                    }

                    // 2. Garis waktu tahap pesanan (horizontal)
                    if (!tampil.dibatalkan && !tampil.tidakDiproses) {
                        KartuPutih {
                            JudulKartu("Tahapan Pesanan")
                            Spacer(modifier = Modifier.height(16.dp))
                            GarisWaktuTahap(tampil = tampil)
                            // Keterangan tahap yang sedang berjalan.
                            val langkahAktif = DAFTAR_LANGKAH.firstOrNull {
                                it.tahap == tampil.tahap && !tampil.selesai
                            }
                            if (langkahAktif != null) {
                                Spacer(modifier = Modifier.height(14.dp))
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(SukaTint)
                                        .padding(horizontal = 14.dp, vertical = 12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        imageVector = langkahAktif.ikon,
                                        contentDescription = null,
                                        tint = SukaBrown,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Text(
                                        text = langkahAktif.keterangan,
                                        style = MaterialTheme.typography.bodySmall.copy(
                                            color = SukaInk,
                                            fontSize = 12.sp,
                                            lineHeight = 16.sp,
                                            fontWeight = FontWeight.Medium
                                        )
                                    )
                                }
                            }
                        }
                    }

                    // 3. Ambil di Outlet
                    KartuPutih {
                        JudulKartu("Ambil di Outlet")
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            IkonBulatLembut(ikon = Icons.Filled.Storefront, ukuran = 44.dp)
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = pesanan.outletName ?: "Outlet pilihanmu",
                                    style = MaterialTheme.typography.titleSmall.copy(
                                        fontWeight = FontWeight.ExtraBold,
                                        color = SukaInk,
                                        fontSize = 15.sp
                                    ),
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "Sebutkan nomor pesananmu di kasir",
                                    style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp)
                                )
                            }
                        }
                    }

                    // 4. Rincian Pesanan
                    KartuPutih {
                        JudulKartu("Rincian Pesanan")
                        Spacer(modifier = Modifier.height(12.dp))
                        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            BarisRingkasan(
                                label = "Nomor pesanan",
                                nilai = pesanan.posOrderNumber?.let { "#$it" } ?: "-"
                            )
                            waktuPendekPesanan(pesanan.createdAt)?.let { waktu ->
                                BarisRingkasan(label = "Waktu pesan", nilai = waktu)
                            }
                            BarisRingkasan(label = "Status", nilai = tampil.judul)
                            val bayar = labelPembayaran(pesanan.statusDapur, pesanan.status)
                            BarisRingkasan(
                                label = "Pembayaran",
                                nilai = bayar.teks,
                                warnaNilai = if (bayar.lunas) SukaGreen else SukaMuted
                            )
                        }
                        Spacer(modifier = Modifier.height(14.dp))
                        KotakTotal(label = "Total Pembayaran", nilai = rupiah(pesanan.totalAmount))
                    }

                    // 5. Hubungi CS bila pesanan dibatalkan
                    if (tampil.dibatalkan) {
                        val teksCs = "Pesanan #${pesanan.posOrderNumber ?: "-"} dibatalkan, saya ingin menanyakan pengembalian dana."
                        val tautan = tautanWa(config.waCs, teksCs)
                        if (tautan != null) {
                            OutlinedButton(
                                onClick = {
                                    try {
                                        konteks.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(tautan)))
                                    } catch (e: ActivityNotFoundException) {
                                        // Tidak ada aplikasi WhatsApp terpasang; diamkan, jangan crash.
                                    }
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(52.dp),
                                shape = CircleShape,
                                border = BorderStroke(1.5.dp, SukaBrown)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.SupportAgent,
                                    contentDescription = null,
                                    tint = SukaBrown,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "Hubungi CS",
                                    color = SukaBrown,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 15.sp
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Garis waktu horizontal: lingkaran berikon tersambung garis. Tahap lewat =
 * cokelat bertanda centang, aktif = cokelat dengan cincin, belum = abu.
 */
@Composable
private fun GarisWaktuTahap(tampil: TampilanStatus) {
    val terakhir = DAFTAR_LANGKAH.lastIndex
    // Segmen yang MENUJU tahap ke-i berwarna cokelat bila tahap itu tercapai.
    fun warnaSegmen(i: Int): Color =
        if (tahapTercapai(tampil.tahap, DAFTAR_LANGKAH[i].tahap)) SukaBrown else AbuTahap

    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Top
    ) {
        DAFTAR_LANGKAH.forEachIndexed { i, langkah ->
            val aktif = tampil.tahap == langkah.tahap && !tampil.selesai
            val tercapai = tahapTercapai(tampil.tahap, langkah.tahap)
            val lewat = tercapai && !aktif
            Column(
                modifier = Modifier
                    .weight(1f)
                    .semantics(mergeDescendants = true) {
                        stateDescription = when {
                            lewat -> "selesai"
                            aktif -> "sedang berjalan"
                            else -> "belum"
                        }
                    },
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(3.dp)
                                .background(if (i == 0) Color.Transparent else warnaSegmen(i))
                        )
                        Spacer(modifier = Modifier.width(40.dp))
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .height(3.dp)
                                .background(if (i == terakhir) Color.Transparent else warnaSegmen(i + 1))
                        )
                    }
                    if (aktif) {
                        // Cincin tahap aktif.
                        Box(
                            modifier = Modifier
                                .size(52.dp)
                                .clip(CircleShape)
                                .background(SukaBrown.copy(alpha = 0.16f))
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(if (tercapai) SukaBrown else AbuTahap),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (lewat) Icons.Filled.Check else langkah.ikon,
                            contentDescription = null,
                            tint = if (tercapai) Color.White else SukaMuted,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = langkah.judul,
                    style = MaterialTheme.typography.labelMedium.copy(
                        fontWeight = if (tercapai) FontWeight.ExtraBold else FontWeight.SemiBold,
                        color = if (tercapai) SukaInk else SukaMuted,
                        fontSize = 12.sp,
                        lineHeight = 15.sp
                    ),
                    textAlign = TextAlign.Center,
                    minLines = 2,
                    maxLines = 2,
                    modifier = Modifier.padding(horizontal = 4.dp)
                )
            }
        }
    }
}
