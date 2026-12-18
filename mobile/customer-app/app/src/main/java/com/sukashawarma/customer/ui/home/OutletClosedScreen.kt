package com.sukashawarma.customer.ui.home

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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBody
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaTint

/**
 * Layar 16 — Outlet belum melayani pesanan aplikasi (Redesign v2, Des 2026).
 * Komposisi tengah: medali ikon besar, judul Lilita, pil status dari gateway
 * ([pesanStatus]), penjelasan, lalu tombol pil cokelat "Pilih Outlet Lain".
 * Tanpa jam buka hardcode atau tombol mati.
 */
@Composable
fun OutletClosedScreen(
    namaOutlet: String,
    onGantiOutlet: () -> Unit,
    modifier: Modifier = Modifier,
    pesanStatus: String? = null
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(SukaCream),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 32.dp, vertical = 24.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Medali: cakram putih ber-bayangan hangat, di dalamnya ikon bulat
            // lembut -- lingkaran SukaTint polos nyaris hilang di atas krem.
            Box(
                modifier = Modifier
                    .size(120.dp)
                    .bayanganHangat(elevasi = 8.dp, bentuk = CircleShape)
                    .clip(CircleShape)
                    .background(Color.White),
                contentAlignment = Alignment.Center
            ) {
                IkonBulatLembut(ikon = Icons.Filled.Storefront, ukuran = 92.dp)
            }

            Spacer(modifier = Modifier.height(22.dp))

            Text(
                text = "Outlet Sedang Tutup",
                fontFamily = LilitaOne,
                fontSize = 26.sp,
                lineHeight = 30.sp,
                color = SukaInk,
                textAlign = TextAlign.Center
            )

            if (!pesanStatus.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(10.dp))
                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(SukaTint)
                        .padding(horizontal = 14.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.Schedule,
                        contentDescription = null,
                        tint = SukaBrown,
                        modifier = Modifier.size(15.dp)
                    )
                    Text(
                        text = pesanStatus,
                        style = MaterialTheme.typography.labelMedium.copy(
                            fontWeight = FontWeight.Bold,
                            color = SukaBrown,
                            fontSize = 12.sp
                        ),
                        textAlign = TextAlign.Center
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Text(
                text = "$namaOutlet belum melayani pesanan aplikasi saat ini. Pilih outlet lain yang sedang buka untuk tetap memesan.",
                style = MaterialTheme.typography.bodyMedium.copy(
                    color = SukaBody,
                    fontSize = 14.sp,
                    lineHeight = 20.sp,
                    fontWeight = FontWeight.Medium
                ),
                textAlign = TextAlign.Center
            )

            Spacer(modifier = Modifier.height(28.dp))

            TombolUtamaPenuh(
                teks = "Pilih Outlet Lain",
                onClick = onGantiOutlet,
                ikonDepan = Icons.Filled.Storefront,
                modifier = Modifier.widthIn(max = 320.dp)
            )
        }
    }
}
