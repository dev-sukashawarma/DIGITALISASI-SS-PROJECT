package com.sukashawarma.customer.ui.orders

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.data.uraiWaktuIso
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

/*
 * Potongan tampilan bersama layar Riwayat, Status Pesanan, dan gerbang tamu
 * tab Pesanan (Redesign v2 tahap 3). Tampilan saja -- tidak ada logika status
 * di sini; pemetaan status tetap di StatusPesanan.kt.
 */

/** Latar & teks pil status yang lembut. Teks selalu lolos kontras di latarnya. */
internal val HijauLembut = Color(0xFFE8F5E9)
internal val MerahLembut = Color(0xFFFEF2F2)
internal val MerahTeks = Color(0xFFB91C1C)

private val NAMA_BULAN = listOf("Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des")

/**
 * Waktu singkat kartu riwayat, selalu WIB dan berbahasa Indonesia (padanan
 * `formatWaktuPendek` iOS): "7 Sep 2026, 10.23". Null bila cap waktu tak
 * terbaca -- kartu cukup tak menampilkan waktu.
 */
internal fun waktuPendekPesanan(iso: String?): String? {
    if (iso == null) return null
    val ms = uraiWaktuIso(iso) ?: return null
    val kal = Calendar.getInstance(TimeZone.getTimeZone("Asia/Jakarta"), Locale.US).apply {
        timeInMillis = ms
    }
    val jam = kal.get(Calendar.HOUR_OF_DAY).toString().padStart(2, '0')
    val menit = kal.get(Calendar.MINUTE).toString().padStart(2, '0')
    return "${kal.get(Calendar.DAY_OF_MONTH)} ${NAMA_BULAN[kal.get(Calendar.MONTH)]} ${kal.get(Calendar.YEAR)}, $jam.$menit"
}

/**
 * Pil status berwarna lembut. Pesanan yang sedang berjalan diberi penekanan:
 * pil SukaBrown, teks putih, titik berdenyut ([alphaDenyut]).
 */
@Composable
internal fun PilStatusPesanan(
    tampil: TampilanStatus,
    modifier: Modifier = Modifier,
    alphaDenyut: Float = 1f
) {
    val berjalan = tampil.tahap != null && !tampil.berakhir
    val (latar, teks) = when {
        berjalan -> SukaBrown to Color.White
        tampil.selesai -> HijauLembut to SukaGreen
        tampil.dibatalkan || tampil.tidakDiproses -> MerahLembut to MerahTeks
        // Menunggu pembayaran.
        else -> SukaTint to SukaBrown
    }
    Row(
        modifier = modifier
            .clip(CircleShape)
            .background(latar)
            .padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        if (berjalan) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .alpha(alphaDenyut)
                    .clip(CircleShape)
                    .background(Color.White)
            )
        }
        Text(
            text = tampil.judul,
            style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = FontWeight.ExtraBold,
                color = teks,
                fontSize = 11.sp
            ),
            maxLines = 1
        )
    }
}

/**
 * Kartu keadaan (kosong, galat, gerbang masuk): ikon bulat lembut besar,
 * judul Lilita, penjelasan, dan tombol pil cokelat opsional. Dipusatkan oleh
 * pemanggil.
 */
@Composable
fun KeadaanPesanan(
    ikon: ImageVector,
    judul: String,
    penjelasan: String,
    modifier: Modifier = Modifier,
    teksTombol: String? = null,
    onTombol: (() -> Unit)? = null
) {
    KartuPutih(modifier = modifier, padding = 24.dp) {
        IkonBulatLembut(
            ikon = ikon,
            ukuran = 80.dp,
            modifier = Modifier.align(Alignment.CenterHorizontally)
        )
        Spacer(modifier = Modifier.height(16.dp))
        Text(
            text = judul,
            fontFamily = LilitaOne,
            fontSize = 22.sp,
            lineHeight = 26.sp,
            color = SukaInk,
            textAlign = TextAlign.Center,
            modifier = Modifier.align(Alignment.CenterHorizontally)
        )
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = penjelasan,
            style = MaterialTheme.typography.bodyMedium.copy(
                color = SukaMuted,
                fontSize = 14.sp,
                lineHeight = 20.sp,
                fontWeight = FontWeight.Medium
            ),
            textAlign = TextAlign.Center,
            modifier = Modifier.align(Alignment.CenterHorizontally)
        )
        if (teksTombol != null && onTombol != null) {
            Spacer(modifier = Modifier.height(20.dp))
            TombolUtamaPenuh(teks = teksTombol, onClick = onTombol)
        }
    }
}
