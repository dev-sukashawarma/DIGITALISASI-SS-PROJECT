package com.sukashawarma.customer.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.sukashawarma.customer.R
import com.sukashawarma.customer.data.api.MenuItemDto
import com.sukashawarma.customer.ui.format.rupiah
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.PlusJakartaSans
import com.sukashawarma.customer.ui.theme.SukaAbuLembut
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaGaris
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaOrange
import com.sukashawarma.customer.ui.theme.SukaTint

/*
 * Komponen dasar Redesign v2 (Des 2026): permukaan krem terang, kartu putih
 * dengan bayangan hangat (bukan hitam), tombol ikon bundar putih, dan aksi
 * utama SukaBrown dengan ikon/teks putih. Satu sistem sudut: kartu 20dp,
 * gambar di dalam kartu 16dp, elemen interaktif bundar penuh.
 */

/** Bayangan bernuansa cokelat -- bayangan hitam terlihat kotor di atas krem. */
fun Modifier.bayanganHangat(
    elevasi: Dp = 10.dp,
    bentuk: Shape = RoundedCornerShape(20.dp)
): Modifier = this.shadow(
    elevation = elevasi,
    shape = bentuk,
    clip = false,
    // Dipertegas 18 Des 2026 (dulu 0,10/0,16): bayangan nyaris tak terlihat
    // di layar HP sehingga kartu terasa menempel di latar.
    ambientColor = SukaBrown.copy(alpha = 0.16f),
    spotColor = SukaBrown.copy(alpha = 0.30f)
)

/**
 * Permukaan putih standar (18 Des 2026): bayangan halus + garis tepi tipis
 * [SukaGaris]. Latar kini nyaris putih, jadi garis tepilah yang memisahkan
 * kartu/tombol dari latar -- bayangan saja membuatnya tampak menyatu.
 */
fun Modifier.permukaanPutih(
    bentuk: Shape = RoundedCornerShape(20.dp),
    elevasi: Dp = 4.dp
): Modifier = this
    .bayanganHangat(elevasi = elevasi, bentuk = bentuk)
    .clip(bentuk)
    .background(Color.White)
    .border(1.dp, SukaGaris, bentuk)

/** Bentuk tombol ikon header & tombol saring: kotak bersudut bundar. */
val BENTUK_TOMBOL_IKON = RoundedCornerShape(14.dp)

/** Lencana angka kecil (keranjang, notifikasi). Kosong bila [jumlah] <= 0. */
@Composable
fun LencanaAngka(jumlah: Int, modifier: Modifier = Modifier) {
    if (jumlah <= 0) return
    Box(
        modifier = modifier
            .heightIn(min = 18.dp)
            .width(if (jumlah > 9) 24.dp else 18.dp)
            .clip(CircleShape)
            .background(SukaBrown)
            .border(1.5.dp, Color.White, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = if (jumlah > 99) "99+" else jumlah.toString(),
            color = Color.White,
            fontSize = 10.sp,
            fontWeight = FontWeight.ExtraBold,
            maxLines = 1
        )
    }
}

/**
 * Tombol ikon putih kotak-bundar ([BENTUK_TOMBOL_IKON]) bergaris tipis. Area
 * sentuh 48dp; kotak yang terlihat [ukuran]. Nama tetap "Bundar" agar
 * pemanggil di semua layar tak perlu diubah.
 */
@Composable
fun TombolIkonBundar(
    ikon: ImageVector,
    keterangan: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    lencana: Int = 0,
    ukuran: Dp = 44.dp
) {
    Box(
        modifier = modifier
            .size(maxOf(48.dp, ukuran))
            .bounceClick(scaleDown = 0.92f, onClick = onClick)
            .semantics {
                contentDescription = if (lencana > 0) "$keterangan, $lencana baru" else keterangan
            },
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .size(ukuran)
                .permukaanPutih(BENTUK_TOMBOL_IKON, elevasi = 3.dp),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = ikon,
                contentDescription = null,
                tint = SukaInk,
                modifier = Modifier.size(20.dp)
            )
        }
        LencanaAngka(
            jumlah = lencana,
            modifier = Modifier
                .align(Alignment.TopEnd)
                .offset(x = (-2).dp, y = 2.dp)
        )
    }
}

/** Judul seksi + tautan "Lihat Semua" opsional. */
@Composable
fun JudulSeksi(
    judul: String,
    modifier: Modifier = Modifier,
    teksAksi: String = "Lihat Semua",
    onAksi: (() -> Unit)? = null
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(start = 20.dp, end = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Huruf biasa tebal (18 Des 2026, mengikuti acuan desain owner):
        // Lilita One kini hanya untuk harga & judul besar.
        Text(
            text = judul,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 18.sp,
            lineHeight = 22.sp,
            color = SukaInk,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f)
        )
        if (onAksi != null) {
            Row(
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .bounceClick(scaleDown = 0.95f, onClick = onAksi)
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = teksAksi,
                    style = MaterialTheme.typography.labelLarge.copy(
                        fontWeight = FontWeight.Bold,
                        color = SukaBrown,
                        fontSize = 13.sp
                    )
                )
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = null,
                    tint = SukaBrown,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}

/**
 * Kolom cari palsu di Beranda + tombol saring; keduanya membuka tab Menu
 * (kolom cari sungguhan & daftar per kategori). Fitur saring belum ada --
 * tombolnya dipasang lagi 18 Des 2026 atas permintaan owner (acuan desain).
 */
@Composable
fun KolomCariBeranda(
    onKetuk: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(
            modifier = Modifier
                .weight(1f)
                .height(52.dp)
                .permukaanPutih(CircleShape, elevasi = 3.dp)
                .bounceClick(scaleDown = 0.98f, onClick = onKetuk)
                .padding(horizontal = 18.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = Icons.Filled.Search,
                contentDescription = null,
                tint = SukaInk,
                modifier = Modifier.size(20.dp)
            )
            Text(
                text = "Cari shawarma favoritmu...",
                style = MaterialTheme.typography.bodyMedium.copy(color = SukaMuted, fontSize = 14.sp),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Box(
            modifier = Modifier
                .size(52.dp)
                .permukaanPutih(RoundedCornerShape(16.dp), elevasi = 3.dp)
                .bounceClick(scaleDown = 0.92f, onClick = onKetuk)
                .semantics { contentDescription = "Saring menu" },
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.Tune,
                contentDescription = null,
                tint = SukaInk,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

/**
 * Satu kategori bulat di Beranda. [gambarUrl] null + [pakaiLogo] = lingkaran
 * "Semua" berlogo; null tanpa logo = huruf pertama nama kategori.
 */
@Composable
fun KategoriBulat(
    nama: String,
    gambarUrl: String?,
    terpilih: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    pakaiLogo: Boolean = false
) {
    Column(
        modifier = modifier
            .width(84.dp)
            .bounceClick(scaleDown = 0.93f, onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Box(
            modifier = Modifier
                .size(66.dp)
                .clip(CircleShape)
                .background(SukaAbuLembut)
                .border(
                    width = if (terpilih) 2.dp else 0.dp,
                    color = if (terpilih) SukaBrown else Color.Transparent,
                    shape = CircleShape
                )
                .padding(if (terpilih) 4.dp else 3.dp),
            contentAlignment = Alignment.Center
        ) {
            when {
                pakaiLogo -> Image(
                    painter = painterResource(id = R.drawable.logo_suka),
                    contentDescription = null,
                    contentScale = ContentScale.Fit,
                    // logo_suka.png menyisakan margin ~20% tiap sisi; diperbesar
                    // supaya lencana logo mengisi lingkaran.
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(CircleShape)
                        .background(Color.White)
                        .skala(1.5f)
                )
                !gambarUrl.isNullOrBlank() -> AsyncImage(
                    model = gambarUrl,
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(CircleShape)
                )
                else -> Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .clip(CircleShape)
                        .background(SukaTint),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = nama.take(1).uppercase(),
                        fontFamily = LilitaOne,
                        fontSize = 24.sp,
                        color = SukaBrown
                    )
                }
            }
        }
        Text(
            text = nama,
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = if (terpilih) FontWeight.ExtraBold else FontWeight.SemiBold,
                color = if (terpilih) SukaBrown else SukaInk,
                fontSize = 12.sp,
                lineHeight = 15.sp
            ),
            textAlign = TextAlign.Center,
            // Label kini singkat ("Sapi", lihat labelKategoriSingkat), jadi
            // tidak memesan baris kedua kosong; nama panjang tetap boleh dua
            // baris. Lingkaran tetap sejajar karena baris rata atas.
            minLines = 1,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/**
 * Tombol "+" bundar SukaBrown dengan ikon putih. Area sentuh 48dp.
 * [interactionSource] dibagi dengan kartu induk supaya keduanya membal bersama.
 */
@Composable
fun TombolTambahBundar(
    keterangan: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    ukuran: Dp = 34.dp
) {
    val interaksi = remember { MutableInteractionSource() }
    Box(
        modifier = modifier
            .size(48.dp)
            .bounceClick(scaleDown = 0.88f, interactionSource = interaksi, onClick = onClick)
            .semantics { contentDescription = keterangan },
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .size(ukuran)
                .bayanganHangat(elevasi = 4.dp, bentuk = CircleShape)
                .clip(CircleShape)
                .background(SukaBrown),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.Add,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(20.dp)
            )
        }
    }
}

/** Foto menu (atau ikon pengganti di atas SukaTint bila tak ada foto). */
@Composable
fun FotoMenu(
    url: String?,
    keterangan: String,
    modifier: Modifier = Modifier,
    bentuk: Shape = RoundedCornerShape(16.dp)
) {
    Box(
        modifier = modifier
            .clip(bentuk)
            .background(SukaTint),
        contentAlignment = Alignment.Center
    ) {
        if (!url.isNullOrBlank()) {
            AsyncImage(
                model = url,
                contentDescription = keterangan,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        } else {
            Icon(
                imageVector = Icons.Filled.Restaurant,
                contentDescription = null,
                tint = SukaOrange,
                modifier = Modifier.size(32.dp)
            )
        }
    }
}

/**
 * Kartu menu tegak (Beranda): foto, nama (2 baris), deskripsi singkat
 * (2 baris), harga dan tombol "+". [lencana] mis. "TERLARIS"; null = tanpa.
 * Nama & deskripsi selalu memesan 2 baris supaya kartu sebaris sama tinggi.
 *
 * Rating & tombol favorit sengaja tidak ada: aplikasi belum punya ulasan
 * maupun daftar favorit, dan angka/ikon karangan menyesatkan pelanggan.
 */
@Composable
fun KartuMenuTegak(
    item: MenuItemDto,
    onKlik: (MenuItemDto) -> Unit,
    modifier: Modifier = Modifier,
    lencana: String? = null,
    // "+" menambah 1 porsi langsung (lihat tambahCepat di AppNavigation);
    // ketukan kartu tetap membuka detail untuk topping & catatan.
    onTambah: (MenuItemDto) -> Unit = onKlik
) {
    val tersedia = item.isAvailable
    val interaksi = remember { MutableInteractionSource() }
    Column(
        modifier = modifier
            .permukaanPutih(RoundedCornerShape(16.dp))
            .bounceClick(
                scaleDown = 0.97f,
                interactionSource = interaksi,
                onClick = if (tersedia) ({ onKlik(item) }) else null
            )
            .padding(8.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(1.15f)
        ) {
            FotoMenu(
                url = item.imageUrl,
                keterangan = item.name,
                // 10 ~ radius kartu 16 - padding 8: sudut foto sejajar kartu.
                bentuk = RoundedCornerShape(10.dp),
                modifier = Modifier
                    .fillMaxSize()
                    .alpha(if (tersedia) 1f else 0.45f)
            )
            val teksLencana = if (!tersedia) "HABIS" else lencana
            if (teksLencana != null) {
                Box(
                    modifier = Modifier
                        .padding(6.dp)
                        .clip(CircleShape)
                        // Oranye = aksen; oranye selalu membawa teks SukaInk.
                        .background(if (tersedia) SukaOrange else SukaInk.copy(alpha = 0.8f))
                        .padding(horizontal = 8.dp, vertical = 3.dp)
                ) {
                    Text(
                        text = teksLencana,
                        color = if (tersedia) SukaInk else Color.White,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = 0.4.sp
                    )
                }
            }
        }

        Column(
            modifier = Modifier.padding(start = 4.dp, end = 4.dp, top = 8.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Text(
                text = item.name,
                style = MaterialTheme.typography.titleSmall.copy(
                    fontWeight = FontWeight.ExtraBold,
                    color = SukaInk,
                    fontSize = 13.sp,
                    lineHeight = 17.sp
                ),
                minLines = 2,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = item.description?.trim().orEmpty(),
                style = MaterialTheme.typography.bodySmall.copy(
                    color = SukaMuted,
                    fontSize = 11.sp,
                    lineHeight = 14.sp
                ),
                minLines = 2,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 4.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = rupiah(item.price),
                fontFamily = LilitaOne,
                fontSize = 16.sp,
                color = SukaInk,
                maxLines = 1
            )
            if (tersedia) {
                TombolTambahBundar(
                    keterangan = "Tambah ${item.name} ke keranjang",
                    onClick = { onTambah(item) },
                    ukuran = 30.dp
                )
            } else {
                Spacer(modifier = Modifier.height(48.dp))
            }
        }
    }
}

/**
 * Lencana keranjang yang "melompat" setiap jumlahnya berubah -- umpan balik
 * bahwa ketukan "+" berhasil, terlihat dari mana pun di layar.
 */
@Composable
fun skalaLompatan(kunci: Int): Float {
    var lompat by remember { mutableStateOf(false) }
    var pertama by remember { mutableStateOf(true) }
    LaunchedEffect(kunci) {
        if (pertama) {
            pertama = false
            return@LaunchedEffect
        }
        lompat = true
        kotlinx.coroutines.delay(140)
        lompat = false
    }
    val skala by animateFloatAsState(
        targetValue = if (lompat) 1.18f else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "skalaLompatan"
    )
    return skala
}

/** Skala visual tanpa mengubah ukuran tata letak. */
fun Modifier.skala(s: Float): Modifier = this.graphicsLayer { scaleX = s; scaleY = s }

/* ---------- Redesign v2 tahap 2: Keranjang, Checkout, Profil ---------- */

/** Kartu putih standar: sudut 20dp, bayangan halus, garis tepi tipis. */
@Composable
fun KartuPutih(
    modifier: Modifier = Modifier,
    padding: Dp = 16.dp,
    konten: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .permukaanPutih()
            .padding(padding),
        content = konten
    )
}

/** Ikon cokelat di lingkaran SukaTint -- penanda baris/kartu. */
@Composable
fun IkonBulatLembut(
    ikon: ImageVector,
    modifier: Modifier = Modifier,
    ukuran: Dp = 40.dp
) {
    Box(
        modifier = modifier
            .size(ukuran)
            .clip(CircleShape)
            .background(SukaTint),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = ikon,
            contentDescription = null,
            tint = SukaBrown,
            modifier = Modifier.size(ukuran * 0.5f)
        )
    }
}

/** Judul kecil di dalam kartu ("Rincian Pesanan", "Metode Pembayaran"). */
@Composable
fun JudulKartu(teks: String, modifier: Modifier = Modifier) {
    Text(
        text = teks,
        style = MaterialTheme.typography.titleMedium.copy(
            fontWeight = FontWeight.ExtraBold,
            color = SukaInk,
            fontSize = 15.sp
        ),
        modifier = modifier
    )
}

/** Satu baris ringkasan biaya: label kiri, nilai kanan. */
@Composable
fun BarisRingkasan(
    label: String,
    nilai: String,
    modifier: Modifier = Modifier,
    warnaNilai: Color = SukaInk,
    warnaLabel: Color = SukaMuted
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium.copy(color = warnaLabel, fontSize = 13.sp),
            modifier = Modifier.weight(1f, fill = false)
        )
        Spacer(modifier = Modifier.width(12.dp))
        Text(
            text = nilai,
            style = MaterialTheme.typography.bodyMedium.copy(
                fontWeight = FontWeight.Bold,
                color = warnaNilai,
                fontSize = 13.sp
            )
        )
    }
}

/** Kotak total bernuansa SukaTint: "Total" kiri, nominal Lilita cokelat kanan. */
@Composable
fun KotakTotal(label: String, nilai: String, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(SukaTint)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.titleSmall.copy(
                fontWeight = FontWeight.ExtraBold,
                color = SukaInk,
                fontSize = 15.sp
            )
        )
        Text(
            text = nilai,
            fontFamily = LilitaOne,
            fontSize = 20.sp,
            color = SukaBrown,
            maxLines = 1
        )
    }
}

/**
 * Tombol aksi utama selebar layar: pil SukaBrown, teks putih. [nilai] (mis.
 * total rupiah) tampil di kanan setelah titik pemisah. Nonaktif = abu-abu.
 */
@Composable
fun TombolUtamaPenuh(
    teks: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    nilai: String? = null,
    aktif: Boolean = true,
    ikonDepan: ImageVector? = null
) {
    val interaksi = remember { MutableInteractionSource() }
    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(56.dp)
            .then(if (aktif) Modifier.bayanganHangat(elevasi = 8.dp, bentuk = CircleShape) else Modifier)
            .clip(CircleShape)
            .background(if (aktif) SukaBrown else Color(0xFFD9D2CC))
            .bounceClick(
                scaleDown = 0.97f,
                interactionSource = interaksi,
                onClick = if (aktif) onClick else null
            )
            .semantics(mergeDescendants = true) {
                role = Role.Button
                if (!aktif) disabled()
            }
            .padding(horizontal = 24.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically
    ) {
        val warnaIsi = if (aktif) Color.White else Color(0xFF6B5F57)
        if (ikonDepan != null) {
            Icon(ikonDepan, contentDescription = null, tint = warnaIsi, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.width(8.dp))
        }
        Text(
            text = teks,
            color = warnaIsi,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 15.sp,
            maxLines = 1
        )
        if (nilai != null) {
            Text(
                text = "  •  $nilai",
                color = warnaIsi,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 15.sp,
                maxLines = 1
            )
        }
    }
}

/**
 * Bilah bawah putih bersudut atas 28dp untuk aksi utama layar (Keranjang,
 * Checkout). [catatan] = alasan tombol terkunci, tampil di atas tombol.
 */
@Composable
fun BilahAksiBawah(
    modifier: Modifier = Modifier,
    catatan: String? = null,
    konten: @Composable () -> Unit
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .bayanganHangat(elevasi = 16.dp, bentuk = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp))
            .clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp))
            .background(Color.White)
            .navigationBarsPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        if (catatan != null) {
            Text(
                text = catatan,
                style = MaterialTheme.typography.bodySmall.copy(
                    color = SukaMuted,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium
                ),
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth()
            )
        }
        konten()
    }
}
