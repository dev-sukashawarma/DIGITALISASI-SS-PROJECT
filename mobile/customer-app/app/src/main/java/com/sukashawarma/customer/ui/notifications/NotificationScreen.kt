package com.sukashawarma.customer.ui.notifications

import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Alarm
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.NotificationsNone
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.data.api.NotificationDto
import com.sukashawarma.customer.data.uraiWaktuIso
import com.sukashawarma.customer.ui.components.ErrorState
import com.sukashawarma.customer.ui.components.HeaderChip
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.MemuatState
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.theme.SukaBody
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private val FORMAT_WAKTU: DateTimeFormatter =
    DateTimeFormatter.ofPattern("d MMM yyyy, HH.mm", Locale.forLanguageTag("id-ID"))
private val WIB: ZoneId = ZoneId.of("Asia/Jakarta")

/**
 * Waktu singkat kartu notifikasi, selalu WIB: "7 Sep 2026, 10.23". Padanan
 * `formatWaktuPendek` iOS. Null bila cap waktu tak terbaca -- kartu cukup
 * tak menampilkan waktu.
 */
private fun waktuPendek(iso: String): String? =
    uraiWaktuIso(iso)?.let { Instant.ofEpochMilli(it).atZone(WIB).format(FORMAT_WAKTU) }

/**
 * Kotak masuk notifikasi (Redesign v2): `PageBrandHeader` dengan aksi
 * "tandai semua dibaca" di kanan dan filter kategori di dalam header; tiap
 * notifikasi berupa kartu putih berikon lingkaran lembut. Yang belum dibaca
 * berlatar sedikit SukaTint dan bertitik cokelat.
 */
@Composable
fun NotificationScreen(
    viewModel: NotificationViewModel,
    onBukaStatusPesanan: (String) -> Unit,
    onBukaMenu: () -> Unit,
    onKembali: () -> Unit,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        topBar = {
            PageBrandHeader(
                judul = "Notifikasi",
                subjudul = if (state.unreadCount > 0) "${state.unreadCount} belum dibaca" else "Kotak Masuk & Promo",
                onKembali = onKembali,
                // Slot kanan selalu ada (lebar 48dp) supaya judul tetap di
                // tengah; tombolnya hanya muncul bila ada yang belum dibaca.
                aksiKanan = {
                    if (state.unreadCount > 0) {
                        TombolIkonBundar(
                            ikon = Icons.Filled.DoneAll,
                            keterangan = "Tandai semua dibaca",
                            onClick = { viewModel.tandaiSemuaDibaca() }
                        )
                    }
                },
                bawahContent = {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        items(KategoriNotifikasi.values().toList()) { tab ->
                            HeaderChip(
                                label = tab.label,
                                isSelected = state.tabTerpilih == tab,
                                onClick = { viewModel.gantiTab(tab) }
                            )
                        }
                    }
                }
            )
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
        ) {
            when {
                state.memuat -> MemuatState(modifier = Modifier.align(Alignment.Center))

                state.galat != null -> ErrorState(
                    error = state.galat!!,
                    onCobaLagi = viewModel::muat,
                    modifier = Modifier.align(Alignment.Center)
                )

                state.notifikasiTampil.isEmpty() -> {
                    NotifikasiKosong(
                        judul = when (state.tabTerpilih) {
                            KategoriNotifikasi.SEMUA -> "Belum Ada Notifikasi"
                            KategoriNotifikasi.PESANAN -> "Tidak Ada Info Pesanan"
                            KategoriNotifikasi.PROMO -> "Belum Ada Promo Aktif"
                        },
                        penjelasan = when (state.tabTerpilih) {
                            KategoriNotifikasi.SEMUA -> "Semua pembaruan status pesanan dan promosi spesial akan masuk ke sini."
                            KategoriNotifikasi.PESANAN -> "Notifikasi proses pembuatan dan siap ambil akan tampil saat kamu memesan."
                            KategoriNotifikasi.PROMO -> "Nantikan voucher diskon dan penawaran menarik berikutnya!"
                        },
                        onLihatMenu = onBukaMenu,
                        modifier = Modifier.align(Alignment.Center)
                    )
                }

                else -> {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        items(state.notifikasiTampil, key = { it.id }) { notif ->
                            KartuNotifikasi(
                                notif = notif,
                                onKlik = {
                                    viewModel.tandaiDibaca(notif.id)
                                    if (notif.orderId != null) {
                                        onBukaStatusPesanan(notif.orderId)
                                    } else if (notif.type == "promo") {
                                        onBukaMenu()
                                    }
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}

/** Kosong: ikon lonceng di lingkaran lembut besar, judul, dan pil "Lihat Menu". */
@Composable
private fun NotifikasiKosong(
    judul: String,
    penjelasan: String,
    onLihatMenu: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier.padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        IkonBulatLembut(ikon = Icons.Filled.NotificationsNone, ukuran = 104.dp)
        Spacer(modifier = Modifier.height(20.dp))
        Text(
            text = judul,
            style = MaterialTheme.typography.titleLarge.copy(
                fontWeight = FontWeight.ExtraBold,
                color = SukaInk,
                fontSize = 20.sp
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
        Spacer(modifier = Modifier.height(24.dp))
        TombolUtamaPenuh(
            teks = "Lihat Menu",
            onClick = onLihatMenu,
            modifier = Modifier.width(220.dp)
        )
    }
}

/**
 * Satu baris notifikasi: kartu bersudut 20dp berbayangan hangat (gaya
 * `KartuPutih`), ikon sesuai jenis di lingkaran lembut, judul ExtraBold, isi,
 * waktu muted, dan tautan kontekstual. Belum dibaca = latar sedikit SukaTint
 * + titik cokelat.
 */
@Composable
private fun KartuNotifikasi(
    notif: NotificationDto,
    onKlik: () -> Unit
) {
    val belumDibaca = !notif.isRead
    val siap = notif.title.contains("Siap", ignoreCase = true)
    val ikon: ImageVector = when (notif.type) {
        "order_status" -> if (siap) Icons.Filled.CheckCircle else Icons.Filled.Restaurant
        "reminder" -> Icons.Filled.Alarm
        "promo" -> Icons.Filled.LocalOffer
        else -> Icons.Filled.Notifications
    }
    val waktu = remember(notif.createdAt) { waktuPendek(notif.createdAt) }
    val tautan = when {
        notif.orderId != null -> "Lihat detail pesanan"
        notif.type == "promo" -> "Buka katalog menu"
        else -> null
    }
    val interaksi = remember { MutableInteractionSource() }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .bayanganHangat(elevasi = 6.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(Color.White)
            .background(if (belumDibaca) SukaTint.copy(alpha = 0.7f) else Color.Transparent)
            .bounceClick(scaleDown = 0.98f, interactionSource = interaksi, onClick = onKlik)
            .semantics(mergeDescendants = true) {
                role = Role.Button
                if (belumDibaca) stateDescription = "Belum dibaca"
            }
            .padding(16.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp),
        verticalAlignment = Alignment.Top
    ) {
        IkonBulatLembut(ikon = ikon, ukuran = 44.dp)

        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = notif.title,
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaInk,
                        fontSize = 14.sp,
                        lineHeight = 18.sp
                    ),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                if (belumDibaca) {
                    Spacer(modifier = Modifier.width(8.dp))
                    Box(
                        modifier = Modifier
                            .size(9.dp)
                            .clip(CircleShape)
                            .background(SukaBrown)
                    )
                }
            }

            Text(
                text = notif.body,
                style = MaterialTheme.typography.bodySmall.copy(
                    color = SukaBody,
                    fontSize = 13.sp,
                    lineHeight = 18.sp
                )
            )

            if (waktu != null) {
                Text(
                    text = waktu,
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = SukaMuted,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium
                    )
                )
            }

            if (tautan != null) {
                Row(
                    modifier = Modifier.padding(top = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        text = tautan,
                        style = MaterialTheme.typography.labelSmall.copy(
                            color = SukaBrown,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 12.sp
                        )
                    )
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        tint = SukaBrown,
                        modifier = Modifier.size(14.dp)
                    )
                }
            }
        }
    }
}
