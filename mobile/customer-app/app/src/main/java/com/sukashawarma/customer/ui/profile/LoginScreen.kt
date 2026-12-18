package com.sukashawarma.customer.ui.profile

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.R
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.config.LocalConfigApp
import com.sukashawarma.customer.ui.config.urlKebijakanPrivasi
import com.sukashawarma.customer.ui.config.urlSyaratKetentuan
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaOrange
import com.sukashawarma.customer.ui.theme.SukaTint

/** Merah galat (teks) dan latarnya -- sama dengan kotak galat layar lain. */
private val MerahGalat = Color(0xFFB91C1C)
private val LatarGalat = Color(0xFFFEF2F2)

/**
 * Layar Masuk (Redesign v2): latar krem, maskot chef dalam lingkaran SukaTint
 * dengan hiasan kecil, sapaan Lilita One, lalu satu tombol pil cokelat
 * "Masuk dengan Google" -- sama dengan tombol masuk cokelat di Profil, jadi
 * pelanggan mengenali aksi yang sama di dua tempat.
 *
 * Sengaja TIDAK meniru kolom email & kata sandi dari referensi desainnya.
 * Gateway hanya mengenal masuk lewat Google (`/v1/auth/google`); kolom yang
 * tampak bisa diisi tapi tidak berfungsi akan menjadi jebakan bagi pelanggan.
 *
 * Teks & ikon di atas SukaBrown selalu PUTIH (kontras 11,6:1, lihat
 * ColorContrastTest). Logo G tetap di lingkaran putihnya sendiri.
 */
@Composable
fun LoginScreen(
    viewModel: LoginViewModel,
    onBerhasil: () -> Unit,
    onKembali: (() -> Unit)?,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val config = LocalConfigApp.current

    fun bukaTautan(url: String) {
        try {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (_: ActivityNotFoundException) {
            // Tidak ada browser tersedia; diamkan, jangan crash.
        }
    }

    LaunchedEffect(state.berhasil) {
        if (state.berhasil) onBerhasil()
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(SukaCream)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            IlustrasiSambutan()

            Text(
                text = "Selamat Datang!",
                fontFamily = LilitaOne,
                fontSize = 32.sp,
                lineHeight = 38.sp,
                color = SukaInk,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(8.dp))
            Text(
                text = "Masuk untuk memesan tanpa antre dan memantau pesananmu.",
                style = MaterialTheme.typography.bodyMedium.copy(
                    color = SukaMuted,
                    fontSize = 14.sp,
                    lineHeight = 21.sp,
                    fontWeight = FontWeight.Medium,
                ),
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 12.dp),
            )

            Spacer(Modifier.height(32.dp))

            TombolMasukGoogle(
                memuat = state.memuat,
                onKlik = { viewModel.masukDenganGoogle(context) },
            )

            state.pesanGalat?.let { pesan ->
                Spacer(Modifier.height(14.dp))
                KotakGalat(pesan = pesan, onTutup = viewModel::bersihkanGalat)
            }

            Spacer(Modifier.height(16.dp))

            PersetujuanDokumen(
                onBukaSyarat = { bukaTautan(urlSyaratKetentuan(config.urlSyarat)) },
                onBukaPrivasi = { bukaTautan(urlKebijakanPrivasi(config.urlPrivasi)) },
            )

            Spacer(Modifier.height(20.dp))

            Text(
                text = buildAnnotatedString {
                    append("Belum punya akun? ")
                    // SukaBrown, bukan oranye: teks oranye di atas krem tak terbaca.
                    withStyle(SpanStyle(color = SukaBrown, fontWeight = FontWeight.ExtraBold)) {
                        append("Akun dibuat otomatis")
                    }
                    append(" saat kamu masuk dengan Google.")
                },
                style = MaterialTheme.typography.bodySmall.copy(
                    color = SukaMuted,
                    fontSize = 12.sp,
                    lineHeight = 18.sp,
                ),
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 8.dp),
            )

            Spacer(Modifier.height(24.dp))
        }

        // Tombol kembali bundar putih di atas ilustrasi (area sentuh 48dp).
        // Tidak tampil bila layar Masuk adalah layar pertama.
        if (onKembali != null) {
            TombolIkonBundar(
                ikon = Icons.AutoMirrored.Filled.ArrowBack,
                keterangan = "Kembali",
                onClick = onKembali,
                modifier = Modifier
                    .statusBarsPadding()
                    .padding(start = 8.dp, top = 6.dp),
            )
        }
    }
}

/** Maskot chef dalam lingkaran SukaTint, dengan beberapa hiasan kecil. */
@Composable
private fun IlustrasiSambutan() {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(300.dp),
        contentAlignment = Alignment.Center,
    ) {
        // Hiasan murni dekoratif, digambar di belakang maskot.
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height

            // Lingkaran lembut di belakang maskot + cincin putih tipis.
            drawCircle(color = SukaTint, radius = h * 0.40f, center = Offset(w * 0.5f, h * 0.56f))
            drawCircle(
                color = Color.White,
                radius = h * 0.40f,
                center = Offset(w * 0.5f, h * 0.56f),
                style = Stroke(width = 4.dp.toPx()),
            )

            // Cincin oranye kiri atas.
            drawCircle(
                color = SukaOrange,
                radius = 14.dp.toPx(),
                center = Offset(w * 0.17f, h * 0.30f),
                style = Stroke(width = 4.dp.toPx()),
            )

            // Garis bergelombang kanan atas.
            val gelombang = Path().apply {
                val x0 = w * 0.74f
                val y0 = h * 0.20f
                val seg = 12.dp.toPx()
                moveTo(x0, y0)
                for (i in 0 until 4) {
                    val dy = if (i % 2 == 0) -7.dp.toPx() else 7.dp.toPx()
                    relativeQuadraticTo(seg / 2, dy, seg, 0f)
                }
            }
            drawPath(
                path = gelombang,
                color = SukaBrown.copy(alpha = 0.45f),
                style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round),
            )

            // Titik-titik bulat.
            drawCircle(color = SukaOrange, radius = 6.dp.toPx(), center = Offset(w * 0.87f, h * 0.52f))
            drawCircle(color = SukaGreen.copy(alpha = 0.6f), radius = 5.dp.toPx(), center = Offset(w * 0.12f, h * 0.62f))
            drawCircle(color = SukaBrown.copy(alpha = 0.3f), radius = 4.dp.toPx(), center = Offset(w * 0.30f, h * 0.13f))

            // Kotak kecil miring.
            rotate(degrees = 20f, pivot = Offset(w * 0.83f, h * 0.80f)) {
                drawRoundRect(
                    color = SukaOrange.copy(alpha = 0.75f),
                    topLeft = Offset(w * 0.83f - 6.dp.toPx(), h * 0.80f - 6.dp.toPx()),
                    size = Size(12.dp.toPx(), 12.dp.toPx()),
                    cornerRadius = CornerRadius(3.dp.toPx()),
                )
            }
        }

        Image(
            painter = painterResource(R.drawable.ilustrasi_login),
            contentDescription = "Maskot chef Suka Shawarma",
            contentScale = ContentScale.Fit,
            modifier = Modifier
                .padding(top = 32.dp)
                .size(230.dp),
        )
    }
}

/**
 * Pil cokelat 56dp selebar kolom: lingkaran putih berlogo G, lalu teks putih
 * ExtraBold. Saat memuat, berganti indikator putih dan tidak bisa diketuk.
 */
@Composable
private fun TombolMasukGoogle(memuat: Boolean, onKlik: () -> Unit) {
    val interaksi = remember { MutableInteractionSource() }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(56.dp)
            .bayanganHangat(elevasi = 8.dp, bentuk = CircleShape)
            .clip(CircleShape)
            .background(SukaBrown)
            .bounceClick(
                scaleDown = 0.97f,
                interactionSource = interaksi,
                onClick = if (memuat) null else onKlik,
            )
            .semantics(mergeDescendants = true) {
                role = Role.Button
                if (memuat) disabled()
            }
            .padding(start = 10.dp, end = 24.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (memuat) {
            Spacer(Modifier.weight(1f))
            CircularProgressIndicator(
                color = Color.White,
                strokeWidth = 2.dp,
                modifier = Modifier.size(20.dp),
            )
            Spacer(Modifier.width(12.dp))
            Text(
                text = "Menghubungkan akun…",
                color = Color.White,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 15.sp,
                maxLines = 1,
            )
            Spacer(Modifier.weight(1f))
        } else {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(Color.White),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "G",
                    color = Color(0xFF4285F4),
                    fontWeight = FontWeight.Black,
                    fontSize = 18.sp,
                )
            }
            // Teks di tengah pil; penyeimbang kanan = lebar lingkaran logo.
            Text(
                text = "Masuk dengan Google",
                color = Color.White,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 15.sp,
                maxLines = 1,
                textAlign = TextAlign.Center,
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(14.dp))
        }
    }
}

/**
 * "Dengan masuk, kamu menyetujui" + dua tautan dokumen. Tiap tautan berbentuk
 * pil dengan area sentuh 48dp supaya mudah diketuk.
 */
@Composable
private fun PersetujuanDokumen(onBukaSyarat: () -> Unit, onBukaPrivasi: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(
            text = "Dengan masuk, kamu menyetujui:",
            style = MaterialTheme.typography.labelSmall.copy(
                color = SukaMuted,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
            ),
            textAlign = TextAlign.Center,
        )
        Row(
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TautanDokumen(teks = "Ketentuan Layanan", onKlik = onBukaSyarat)
            Text(
                text = "&",
                style = MaterialTheme.typography.labelSmall.copy(color = SukaMuted, fontSize = 12.sp),
            )
            TautanDokumen(teks = "Kebijakan Privasi", onKlik = onBukaPrivasi)
        }
    }
}

@Composable
private fun TautanDokumen(teks: String, onKlik: () -> Unit) {
    Box(
        modifier = Modifier
            .heightIn(min = 48.dp)
            .clip(CircleShape)
            .bounceClick(scaleDown = 0.95f, onClick = onKlik)
            .semantics { role = Role.Button }
            .padding(horizontal = 8.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = teks,
            style = MaterialTheme.typography.labelSmall.copy(
                color = SukaBrown,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 12.sp,
                textDecoration = TextDecoration.Underline,
            ),
        )
    }
}

@Composable
private fun KotakGalat(pesan: String, onTutup: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(LatarGalat)
            .padding(start = 14.dp, top = 4.dp, bottom = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Icon(
            imageVector = Icons.Filled.ErrorOutline,
            contentDescription = null,
            tint = MerahGalat,
            modifier = Modifier.size(18.dp),
        )
        Text(
            text = pesan,
            style = MaterialTheme.typography.bodySmall.copy(
                color = MerahGalat,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                lineHeight = 17.sp,
            ),
            modifier = Modifier.weight(1f),
        )
        IconButton(onClick = onTutup) {
            Icon(
                Icons.Filled.Close,
                contentDescription = "Tutup pesan",
                tint = MerahGalat,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}
