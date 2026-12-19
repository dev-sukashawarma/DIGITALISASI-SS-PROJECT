package com.sukashawarma.customer.ui.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.R
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted

/*
 * Redesign v2 (Des 2026): semua header kini terang di atas SukaCream --
 * blok cokelat melengkung lama terasa berat dan memotong konten (lihat
 * UI_UX_AUDIT_REPORT.md). Identitas dibawa oleh wordmark Lilita One,
 * tombol ikon bundar putih, dan aksi utama SukaBrown.
 */

/** Jarak bawah header saat ada baris tambahan (kategori/filter) di bawahnya. */
private val JARAK_BAWAH_HEADER_DENGAN_KONTEN = 12.dp

/**
 * Chip filter/kategori -- dipakai bersama oleh kategori Menu & filter status
 * Pesanan supaya keduanya terlihat sebagai satu sistem.
 */
@Composable
fun HeaderChip(
    label: String,
    isSelected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .heightIn(min = 40.dp)
            .then(
                if (isSelected) Modifier.bayanganHangat(elevasi = 4.dp, bentuk = CircleShape)
                else Modifier
            )
            .clip(CircleShape)
            .background(if (isSelected) SukaBrown else Color.White)
            .border(1.dp, if (isSelected) SukaBrown else SukaBorder, CircleShape)
            .bounceClick(scaleDown = 0.94f, onClick = onClick)
            .padding(horizontal = 16.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = if (isSelected) FontWeight.ExtraBold else FontWeight.SemiBold,
                color = if (isSelected) Color.White else SukaInk,
                fontSize = 13.sp
            )
        )
    }
}

/** Logo bundar-persegi berbayangan, dipakai di kiri header. */
@Composable
private fun LogoHeader(ukuran: Int = 48) {
    Box(
        modifier = Modifier
            .size(ukuran.dp)
            .permukaanPutih(RoundedCornerShape(16.dp), elevasi = 3.dp),
        contentAlignment = Alignment.Center
    ) {
        Image(
            painter = painterResource(id = R.drawable.logo_suka),
            contentDescription = "Logo Suka Shawarma",
            contentScale = ContentScale.Fit,
            // logo_suka.png menyisakan margin ~20% tiap sisi; diperbesar
            // supaya logo mengisi kotak (lihat juga KategoriBulat).
            modifier = Modifier
                .fillMaxSize()
                .clip(RoundedCornerShape(15.dp))
                .skala(1.45f)
        )
    }
}

/**
 * Baris "Ambil di <outlet> ▾" + status buka/tutup di header tab Menu, supaya
 * pelanggan selalu tahu outlet mana yang sedang dipesan. Beranda memakai blok
 * outlet sendiri di dalam [HomeBrandHeader].
 */
@Composable
fun BarisOutlet(
    namaOutlet: String,
    buka: Boolean,
    onGantiOutlet: () -> Unit,
    modifier: Modifier = Modifier,
    keteranganTutup: String? = null
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onGantiOutlet)
            .heightIn(min = 48.dp)
            .padding(horizontal = 4.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(CircleShape)
                .background(SukaBrown.copy(alpha = 0.08f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.LocationOn,
                contentDescription = null,
                tint = SukaBrown,
                modifier = Modifier.size(18.dp)
            )
        }
        Column(modifier = Modifier.weight(1f, fill = false)) {
            Text(
                text = if (buka) "Ambil sendiri di" else (keteranganTutup ?: "Tidak menerima pesanan"),
                style = MaterialTheme.typography.labelSmall.copy(
                    color = if (buka) SukaMuted else SukaBrown,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold
                ),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = namaOutlet,
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaInk,
                        fontSize = 14.sp
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                Icon(
                    imageVector = Icons.Filled.KeyboardArrowDown,
                    contentDescription = "Ganti outlet",
                    tint = SukaInk,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
        Box(
            modifier = Modifier
                .clip(CircleShape)
                .background(if (buka) SukaGreen.copy(alpha = 0.10f) else SukaMuted.copy(alpha = 0.14f))
                .padding(horizontal = 10.dp, vertical = 4.dp)
        ) {
            Text(
                text = if (buka) "Buka" else "Tutup",
                style = MaterialTheme.typography.labelSmall.copy(
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = if (buka) SukaGreen else SukaInk
                )
            )
        }
    }
}

/**
 * Header Beranda (18 Des 2026, mengikuti acuan desain owner): logo, lalu tiga
 * baris -- sapaan, nama outlet (besar, SukaBrown; ketuk = ganti outlet) dan
 * status "Buka · Ambil sendiri" -- serta tombol Voucher & Notifikasi.
 * Outlet jadi isi utama (bukan wordmark) karena pelanggan wajib tahu ambil
 * di mana; identitas brand sudah dibawa logo.
 */
@Composable
fun HomeBrandHeader(
    sapaan: String,
    namaOutlet: String,
    buka: Boolean,
    onGantiOutlet: () -> Unit,
    onBukaNotifikasi: () -> Unit,
    onBukaVoucher: () -> Unit,
    unreadCount: Int = 0,
    keteranganTutup: String? = null,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(SukaCream)
            .statusBarsPadding()
            .padding(start = 16.dp, end = 8.dp, top = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        LogoHeader(ukuran = 48)
        Column(
            modifier = Modifier
                .weight(1f)
                .padding(start = 8.dp, end = 4.dp)
                .clip(RoundedCornerShape(14.dp))
                .clickable(onClick = onGantiOutlet)
                .heightIn(min = 48.dp)
                .padding(horizontal = 6.dp, vertical = 2.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = "$sapaan 🌯",
                style = MaterialTheme.typography.labelMedium.copy(
                    color = SukaInk,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium
                ),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = namaOutlet,
                    style = MaterialTheme.typography.titleMedium.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaBrown,
                        fontSize = 17.sp,
                        lineHeight = 20.sp
                    ),
                    // Dua baris: nama terpanjang (SUKA SHAWARMA JATIWARINGIN)
                    // tidak boleh terpotong di bagian yang membedakan outlet.
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                Icon(
                    imageVector = Icons.Filled.KeyboardArrowDown,
                    contentDescription = "Ganti outlet",
                    tint = SukaBrown,
                    modifier = Modifier.size(20.dp)
                )
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(if (buka) SukaGreen else SukaMuted)
                )
                Text(
                    text = if (buka) "Buka · Ambil sendiri di outlet"
                    else (keteranganTutup ?: "Tidak menerima pesanan"),
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = if (buka) SukaGreen else SukaBrown,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
        TombolIkonBundar(
            ikon = Icons.Filled.LocalOffer,
            keterangan = "Voucher",
            onClick = onBukaVoucher
        )
        TombolIkonBundar(
            ikon = Icons.Filled.Notifications,
            keterangan = "Notifikasi",
            onClick = onBukaNotifikasi,
            lencana = unreadCount
        )
    }
}

/**
 * Header tab Menu: judul + outlet, kolom cari sungguhan, lalu kategori.
 */
@Composable
fun MenuBrandHeader(
    namaOutlet: String,
    buka: Boolean,
    kueriPencarian: String,
    onUbahKueri: (String) -> Unit,
    onGantiOutlet: () -> Unit,
    onBukaProfil: () -> Unit,
    inisial: String = "?",
    modifier: Modifier = Modifier,
    kategoriContent: (@Composable () -> Unit)? = null
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(SukaCream)
            .statusBarsPadding()
            .padding(top = 8.dp, bottom = if (kategoriContent != null) JARAK_BAWAH_HEADER_DENGAN_KONTEN else 8.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 16.dp, end = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Menu",
                    fontFamily = LilitaOne,
                    fontSize = 28.sp,
                    lineHeight = 30.sp,
                    color = SukaInk
                )
                BarisOutlet(
                    namaOutlet = namaOutlet,
                    buka = buka,
                    onGantiOutlet = onGantiOutlet,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
            // Profil ada di navigasi bawah; avatar tidak diulang di sini
            // (untuk tamu ia hanya menampilkan "?").
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .height(52.dp)
                .permukaanPutih(CircleShape, elevasi = 3.dp)
                .padding(start = 18.dp, end = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = Icons.Filled.Search,
                contentDescription = null,
                tint = SukaInk,
                modifier = Modifier.size(20.dp)
            )
            BasicTextField(
                value = kueriPencarian,
                onValueChange = onUbahKueri,
                modifier = Modifier.weight(1f),
                singleLine = true,
                cursorBrush = SolidColor(SukaBrown),
                textStyle = TextStyle(
                    fontSize = 14.sp,
                    color = SukaInk,
                    fontWeight = FontWeight.Medium
                ),
                decorationBox = { innerTextField ->
                    if (kueriPencarian.isEmpty()) {
                        Text(
                            text = "Cari shawarma, kombo, minuman...",
                            color = SukaMuted,
                            fontSize = 14.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    innerTextField()
                }
            )
            if (kueriPencarian.isNotEmpty()) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .clickable { onUbahKueri("") },
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.Filled.Close,
                        contentDescription = "Hapus pencarian",
                        tint = SukaMuted,
                        modifier = Modifier.size(18.dp)
                    )
                }
            } else {
                Spacer(modifier = Modifier.size(12.dp))
            }
        }

        if (kategoriContent != null) {
            kategoriContent()
        }
    }
}

/**
 * Header halaman (Pesanan, Profil, Keranjang, dst.): tombol kembali bundar
 * putih ATAU logo, judul Lilita One di tengah, aksi kanan opsional.
 */
@Composable
fun PageBrandHeader(
    judul: String,
    subjudul: String? = null,
    onKembali: (() -> Unit)? = null,
    aksiKanan: (@Composable () -> Unit)? = null,
    // Baris tambahan di bawah judul -- mis. filter status Pesanan.
    bawahContent: (@Composable () -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = SukaCream
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(
                    top = 6.dp,
                    bottom = if (bawahContent != null) JARAK_BAWAH_HEADER_DENGAN_KONTEN else 6.dp
                ),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                if (onKembali != null) {
                    TombolIkonBundar(
                        ikon = Icons.AutoMirrored.Filled.ArrowBack,
                        keterangan = "Kembali",
                        onClick = onKembali
                    )
                } else {
                    Box(modifier = Modifier.size(48.dp), contentAlignment = Alignment.Center) {
                        LogoHeader(ukuran = 40)
                    }
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier
                        .weight(1f)
                        .padding(horizontal = 8.dp)
                ) {
                    Text(
                        text = judul,
                        fontFamily = LilitaOne,
                        fontSize = 20.sp,
                        lineHeight = 24.sp,
                        color = SukaInk,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        textAlign = TextAlign.Center
                    )
                    if (subjudul != null) {
                        Text(
                            text = subjudul,
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = SukaMuted,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            textAlign = TextAlign.Center
                        )
                    }
                }

                Box(
                    modifier = Modifier.widthIn(min = 48.dp),
                    contentAlignment = Alignment.CenterEnd
                ) {
                    aksiKanan?.invoke()
                }
            }

            if (bawahContent != null) {
                bawahContent()
            }
        }
    }
}
