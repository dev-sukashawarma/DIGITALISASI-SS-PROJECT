package com.sukashawarma.customer.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.sukashawarma.customer.data.api.BannerDto
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaOrange
import kotlinx.coroutines.delay

/**
 * Rasio lebar:tinggi banner carousel. Gambar yang diunggah admin sebaiknya
 * mengikuti rasio ini (mis. 1280x776); bagian yang tidak pas terpotong rata
 * tengah, bukan diregangkan. Dulu 2 (1280x640); 18 Des 2026 dibuat lebih
 * tinggi mengikuti acuan desain owner -- gambar 2:1 lama terpotong di sisi.
 */
const val RASIO_BANNER = 1.65f

/**
 * Carousel banner selebar layar: gambar mengisi seluruh kartu.
 *
 * Hanya tampil di Beranda. Tab Menu (MenuScreen) tidak punya carousel.
 * CatalogScreen juga memanggil komponen ini, tapi layar itu tidak dipasang di
 * navigasi mana pun (Rute.KATALOG hanyalah alias "beranda"), jadi tidak pernah
 * terlihat pelanggan.
 *
 * Dipanggil hanya saat [slides] tidak kosong.
 */
@Composable
fun BannerCarousel(
    slides: List<BannerDto>,
    onKetuk: (BannerDto) -> Unit,
    modifier: Modifier = Modifier,
) {
    val pagerState = rememberPagerState(pageCount = { slides.size })

    LaunchedEffect(pagerState, slides.size) {
        while (true) {
            delay(4500)
            if (!pagerState.isScrollInProgress && slides.size > 1) {
                pagerState.animateScrollToPage((pagerState.currentPage + 1) % slides.size)
            }
        }
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        HorizontalPager(state = pagerState, modifier = Modifier.fillMaxWidth()) { page ->
            val slide = slides[page]
            Box(
                modifier = Modifier
                    // Redesign v2 (Des 2026): kartu hero membulat 24dp dengan
                    // jarak 16dp kiri-kanan, menggantikan banner mentok tepi
                    // (keputusan owner 2026-09-14) sesuai rancangan baru.
                    .padding(horizontal = 16.dp)
                    .fillMaxWidth()
                    .aspectRatio(RASIO_BANNER)
                    .bayanganHangat(elevasi = 10.dp, bentuk = RoundedCornerShape(24.dp))
                    .clip(RoundedCornerShape(24.dp))
                    // Latar cokelat terlihat selama gambar dimuat atau bila
                    // banner tak punya gambar, jadi kartu tak pernah putih kosong.
                    .background(SukaBrown)
                    .bounceClick(scaleDown = 0.98f) { onKetuk(slide) },
            ) {
                if (slide.gambarUrl != null) {
                    AsyncImage(
                        model = slide.gambarUrl,
                        contentDescription = slide.judul,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                    )
                }

                // Gradasi gelap di bagian bawah supaya teks tetap terbaca di
                // atas gambar terang sekalipun.
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.verticalGradient(
                                0.35f to Color.Transparent,
                                1f to Color.Black.copy(alpha = 0.72f),
                            )
                        ),
                )

                Column(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(horizontal = 18.dp, vertical = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    if (!slide.badge.isNullOrBlank()) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(SukaOrange)
                                .padding(horizontal = 8.dp, vertical = 2.dp),
                        ) {
                            Text(
                                text = slide.badge,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = FontWeight.ExtraBold,
                                    color = SukaInk,
                                    fontSize = 11.sp,
                                ),
                            )
                        }
                    }
                    Text(
                        text = slide.judul,
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = Color.White,
                            fontSize = 18.sp,
                            lineHeight = 22.sp,
                        ),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    if (!slide.subjudul.isNullOrBlank()) {
                        Text(
                            text = slide.subjudul,
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = Color.White.copy(alpha = 0.88f),
                                fontSize = 11.sp,
                                lineHeight = 14.sp,
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (!slide.teksTombol.isNullOrBlank()) {
                        Row(
                            modifier = Modifier
                                .padding(top = 6.dp)
                                .clip(CircleShape)
                                .background(Color.White)
                                .padding(start = 14.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Text(
                                text = slide.teksTombol,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 12.sp,
                                color = SukaBrown,
                            )
                            Box(
                                modifier = Modifier
                                    .size(22.dp)
                                    .clip(CircleShape)
                                    .background(SukaBrown),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                                    contentDescription = null,
                                    tint = Color.White,
                                    modifier = Modifier.size(14.dp),
                                )
                            }
                        }
                    }
                }
            }
        }

        Row(
            modifier = Modifier.padding(top = 10.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            repeat(slides.size) { index ->
                val aktif = pagerState.currentPage == index
                val lebar by animateDpAsState(
                    targetValue = if (aktif) 20.dp else 6.dp,
                    animationSpec = tween(250),
                    label = "lebarTitik",
                )
                val warna by animateColorAsState(
                    targetValue = if (aktif) SukaBrown else SukaBorder,
                    animationSpec = tween(250),
                    label = "warnaTitik",
                )
                Box(
                    modifier = Modifier
                        .padding(horizontal = 2.dp)
                        .height(6.dp)
                        .width(lebar)
                        .clip(CircleShape)
                        .background(warna),
                )
            }
        }
    }
}
