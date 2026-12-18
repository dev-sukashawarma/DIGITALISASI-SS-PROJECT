package com.sukashawarma.customer.ui.orders

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.SearchOff
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.BiasAlignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.data.api.OrderDetailDto
import com.sukashawarma.customer.ui.components.HeaderChip
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.MemuatState
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.components.pesanGalat
import com.sukashawarma.customer.ui.format.rupiah
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

enum class FilterRiwayat { SEMUA, BERJALAN, SELESAI, BATAL }

/** Keadaan kosong/galat sedikit di atas tengah supaya seimbang dengan bilah bawah. */
private val PosisiKeadaan = BiasAlignment(horizontalBias = 0f, verticalBias = -0.2f)

@Composable
fun HistoryScreen(
    viewModel: HistoryViewModel,
    onBukaPesanan: (String) -> Unit,
    onKembali: () -> Unit,
    onBukaProfil: () -> Unit = {},
    inisial: String = "?",
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var selectedFilter by remember { mutableStateOf(FilterRiwayat.SEMUA) }

    // Segarkan tiap kali tab Pesanan kembali tampil agar pesanan yang baru dibayar langsung muncul.
    var pertamaResume by remember { mutableStateOf(true) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (pertamaResume) {
            pertamaResume = false
        } else {
            viewModel.muat()
        }
    }

    val infiniteTransition = rememberInfiniteTransition(label = "pulseActive")
    val pulseAlpha by infiniteTransition.animateFloat(
        initialValue = 0.4f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(900),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulseAlpha"
    )

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        // Status bar diurus header, navigation bar diurus Scaffold induk.
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            PageBrandHeader(
                judul = "Riwayat Pesanan",
                subjudul = "Pantau status & riwayat pesananmu",
                onKembali = null,
                aksiKanan = {
                    TombolIkonBundar(
                        ikon = Icons.Filled.Refresh,
                        keterangan = "Segarkan riwayat",
                        onClick = { viewModel.muat() }
                    )
                },
                // Kategori "Semua / Sedang Berjalan / Selesai / Dibatalkan"
                // menyatu di dalam header -- sama seperti kategori menu di
                // halaman Menu, bukan baris terpisah di latar krem.
                bawahContent = {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        item {
                            HeaderChip(
                                label = "Semua",
                                isSelected = selectedFilter == FilterRiwayat.SEMUA,
                                onClick = { selectedFilter = FilterRiwayat.SEMUA }
                            )
                        }
                        item {
                            HeaderChip(
                                label = "Sedang Berjalan",
                                isSelected = selectedFilter == FilterRiwayat.BERJALAN,
                                onClick = { selectedFilter = FilterRiwayat.BERJALAN }
                            )
                        }
                        item {
                            HeaderChip(
                                label = "Selesai",
                                isSelected = selectedFilter == FilterRiwayat.SELESAI,
                                onClick = { selectedFilter = FilterRiwayat.SELESAI }
                            )
                        }
                        item {
                            HeaderChip(
                                label = "Dibatalkan",
                                isSelected = selectedFilter == FilterRiwayat.BATAL,
                                onClick = { selectedFilter = FilterRiwayat.BATAL }
                            )
                        }
                    }
                }
            )
        }
    ) { padding ->
        when {
            state.memuat -> {
                Box(
                    modifier = Modifier
                        .padding(padding)
                        .fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    MemuatState()
                }
            }

            state.galat != null -> {
                KotakKeadaan(padding) {
                    KeadaanPesanan(
                        ikon = Icons.Filled.CloudOff,
                        judul = "Gagal memuat",
                        penjelasan = pesanGalat(state.galat!!),
                        teksTombol = "Coba lagi",
                        onTombol = viewModel::muat
                    )
                }
            }

            state.pesanan.isEmpty() -> {
                KotakKeadaan(padding) {
                    KeadaanPesanan(
                        ikon = Icons.Filled.ReceiptLong,
                        judul = "Belum Ada Pesanan",
                        penjelasan = "Pesanan yang sudah kamu bayar akan muncul di sini."
                    )
                }
            }

            else -> {
                val filteredList = remember(state.pesanan, selectedFilter) {
                    when (selectedFilter) {
                        FilterRiwayat.SEMUA -> state.pesanan
                        FilterRiwayat.BERJALAN -> state.pesanan.filter {
                            val t = tampilanStatus(it.statusDapur, it.status)
                            !t.berakhir
                        }
                        FilterRiwayat.SELESAI -> state.pesanan.filter {
                            tampilanStatus(it.statusDapur, it.status).selesai
                        }
                        FilterRiwayat.BATAL -> state.pesanan.filter {
                            tampilanStatus(it.statusDapur, it.status).let { t -> t.dibatalkan || t.tidakDiproses }
                        }
                    }
                }

                if (filteredList.isEmpty()) {
                    KotakKeadaan(padding) {
                        KeadaanPesanan(
                            ikon = Icons.Filled.SearchOff,
                            judul = "Tidak Ada Pesanan",
                            penjelasan = "Tidak ada pesanan untuk kategori filter ini."
                        )
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .padding(padding)
                            .fillMaxSize(),
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        items(filteredList, key = { it.id }) { pesanan ->
                            val statusTampil = tampilanStatus(pesanan.statusDapur, pesanan.status)
                            KartuRiwayat(
                                pesanan = pesanan,
                                statusTampil = statusTampil,
                                aktif = statusTampil.tahap != null && !statusTampil.berakhir,
                                pulseAlpha = pulseAlpha,
                                onKlik = { onBukaPesanan(pesanan.id) }
                            )
                        }
                    }
                }
            }
        }
    }
}

/** Wadah keadaan kosong/galat: kartu di tengah, sedikit di atas pusat. */
@Composable
private fun KotakKeadaan(padding: PaddingValues, isi: @Composable () -> Unit) {
    Box(
        modifier = Modifier
            .padding(padding)
            .fillMaxSize()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        contentAlignment = PosisiKeadaan
    ) {
        isi()
    }
}

/**
 * Satu pesanan di riwayat: kartu putih tanpa garis tepi. Pesanan yang sedang
 * berjalan diberi penekanan -- nomor besar, pil status cokelat berdenyut, dan
 * pil "Lihat status".
 *
 * Ringkasan item ("2 item • nama…") belum bisa ditampilkan: `OrderDetailDto`
 * dari gateway tidak memuat daftar item. Penggantinya label pembayaran.
 */
@Composable
private fun KartuRiwayat(
    pesanan: OrderDetailDto,
    statusTampil: TampilanStatus,
    aktif: Boolean,
    pulseAlpha: Float,
    onKlik: () -> Unit
) {
    KartuPutih(
        modifier = Modifier.bounceClick(scaleDown = 0.98f, onClick = onKlik)
    ) {
        // Baris 1: nomor pesanan + tanggal | pil status
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.Top
        ) {
            Column(modifier = Modifier.weight(1f)) {
                if (aktif) {
                    Text(
                        text = "Nomor pesanan",
                        style = MaterialTheme.typography.labelSmall.copy(
                            color = SukaMuted,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    )
                    Text(
                        text = pesanan.posOrderNumber?.let { "#$it" } ?: "#SS",
                        fontFamily = LilitaOne,
                        fontSize = 28.sp,
                        lineHeight = 32.sp,
                        color = SukaBrown,
                        maxLines = 1
                    )
                } else {
                    Text(
                        text = pesanan.posOrderNumber?.let { "Pesanan #$it" } ?: "Pesanan",
                        fontFamily = LilitaOne,
                        fontSize = 18.sp,
                        lineHeight = 22.sp,
                        color = SukaInk,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                waktuPendekPesanan(pesanan.createdAt)?.let { waktu ->
                    Text(
                        text = waktu,
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = SukaMuted,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        modifier = Modifier.padding(top = 2.dp)
                    )
                }
            }
            Spacer(modifier = Modifier.width(10.dp))
            PilStatusPesanan(tampil = statusTampil, alphaDenyut = pulseAlpha)
        }

        // Baris 2: outlet
        pesanan.outletName?.let { outlet ->
            Spacer(modifier = Modifier.height(14.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                IkonBulatLembut(ikon = Icons.Filled.Storefront, ukuran = 40.dp)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = outlet,
                        style = MaterialTheme.typography.titleSmall.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = SukaInk,
                            fontSize = 14.sp
                        ),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "Ambil di outlet",
                        style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp)
                    )
                }
            }
        }

        // Baris 3: garis halus, lalu total + aksi
        Spacer(modifier = Modifier.height(14.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(SukaTint)
        )
        Spacer(modifier = Modifier.height(12.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                val bayar = labelPembayaran(pesanan.statusDapur, pesanan.status)
                Text(
                    text = bayar.teks,
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = if (bayar.lunas) SukaGreen else SukaMuted,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold
                    )
                )
                Text(
                    text = rupiah(pesanan.totalAmount),
                    fontFamily = LilitaOne,
                    fontSize = 20.sp,
                    color = SukaBrown,
                    maxLines = 1
                )
            }
            if (aktif) {
                // Hanya tampilan: seluruh kartu sudah bisa diketuk.
                Row(
                    modifier = Modifier
                        .heightIn(min = 40.dp)
                        .clip(CircleShape)
                        .background(SukaBrown)
                        .padding(horizontal = 16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "Lihat status",
                        color = Color.White,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 13.sp
                    )
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(16.dp)
                    )
                }
            } else {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(CircleShape)
                        .background(SukaTint),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Filled.ChevronRight,
                        contentDescription = null,
                        tint = SukaBrown,
                        modifier = Modifier.size(20.dp)
                    )
                }
            }
        }
    }
}
