package com.sukashawarma.customer.ui.voucher

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.data.api.VoucherDto
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBody
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

private val LEBAR_POTONGAN = 96.dp
private val JARI_LEKUK = 9.dp
private val SUDUT_KARTU = 20.dp
private val LatarPudar = Color(0xFFF1EBE6)

/**
 * Kartu voucher bergaya tiket kupon (Redesign v2): kartu putih bersudut 20dp
 * berbayangan hangat tanpa garis tepi. Potongan kiri SukaTint/SukaBrown berisi
 * nilai (Rp5rb, 20%, Gratis) dalam Lilita One, sobekan putus-putus, lalu nama,
 * syarat, masa berlaku, dan tombol pil "Pakai" cokelat. Dipakai halaman
 * Voucher dan pemilih voucher di checkout supaya keduanya seragam.
 */
@Composable
fun KartuVoucher(
    voucher: VoucherDto,
    onPakai: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bolehDipakai = voucher.status == "berlaku"
    val (nilai, sub) = nilaiKartu(voucher)
    val berlakuSampai = labelBerlakuSampai(voucher.selesai)
    val syarat = syaratTanpaTanggal(voucher.kalimatSyarat, berlakuSampai)
    // Teks di atas SukaBrown/SukaGreen selalu putih; di atas SukaTint cokelat/hijau.
    val (latarPotongan, teksPotongan) = when (warnaKartu(voucher)) {
        WarnaKartu.ORANYE -> SukaTint to SukaBrown
        WarnaKartu.COKELAT -> SukaBrown to Color.White
        WarnaKartu.HIJAU -> SukaTint to SukaGreen
        WarnaKartu.PUDAR -> LatarPudar to SukaMuted
    }
    val bentuk = remember { BentukTiket(LEBAR_POTONGAN, JARI_LEKUK, SUDUT_KARTU) }

    Row(
        modifier = modifier
            .fillMaxWidth()
            .alpha(if (bolehDipakai) 1f else 0.7f)
            // Bayangan mengikuti bentuk tiket. Di Android < 11 bentuk cekung
            // tak bisa berbayangan -- kartu tetap tampil, hanya tanpa bayangan.
            .bayanganHangat(elevasi = 6.dp, bentuk = bentuk)
            .clip(bentuk)
            .background(Color.White)
            .height(IntrinsicSize.Min)
    ) {
        Column(
            modifier = Modifier
                .width(LEBAR_POTONGAN)
                .fillMaxHeight()
                .background(latarPotongan)
                .padding(horizontal = 8.dp, vertical = 16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = nilai,
                color = teksPotongan,
                fontFamily = LilitaOne,
                fontSize = if (nilai.length > 6) 19.sp else 24.sp,
                lineHeight = 28.sp,
                textAlign = TextAlign.Center,
                maxLines = 1
            )
            if (sub.isNotBlank()) {
                Text(
                    text = sub,
                    color = teksPotongan.copy(alpha = 0.9f),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    lineHeight = 14.sp,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        GarisSobek()

        Column(
            modifier = Modifier
                .weight(1f)
                .padding(start = 14.dp, end = 12.dp, top = 14.dp, bottom = 10.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Text(
                text = voucher.nama,
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.ExtraBold,
                    color = SukaInk,
                    fontSize = 15.sp,
                    lineHeight = 19.sp
                ),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            if (syarat.isNotBlank()) {
                Text(
                    text = syarat,
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = SukaMuted,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium
                    ),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
            voucher.deskripsi?.takeIf { it.isNotBlank() }?.let { deskripsi ->
                Text(
                    text = deskripsi,
                    style = MaterialTheme.typography.bodySmall.copy(color = SukaBody, fontSize = 12.sp),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    if (berlakuSampai != null) {
                        Icon(
                            imageVector = Icons.Filled.Schedule,
                            contentDescription = null,
                            tint = SukaMuted,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = berlakuSampai,
                            color = SukaMuted,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1
                        )
                    }
                }

                if (bolehDipakai) {
                    TombolPakai(onClick = onPakai)
                } else {
                    // Jaga tinggi baris sama dengan kartu yang punya tombol.
                    Box(modifier = Modifier.heightIn(min = 48.dp))
                }
            }

            if (!bolehDipakai && voucher.alasan != null) {
                Text(
                    text = voucher.alasan,
                    color = SukaBody,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .padding(bottom = 4.dp)
                        .clip(CircleShape)
                        .background(SukaTint)
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                )
            }
        }
    }
}

/** Pil "Pakai" cokelat berteks putih; area sentuh 48dp, pil terlihat 36dp. */
@Composable
private fun TombolPakai(onClick: () -> Unit) {
    val interaksi = remember { MutableInteractionSource() }
    Box(
        modifier = Modifier
            .heightIn(min = 48.dp)
            .bounceClick(scaleDown = 0.92f, interactionSource = interaksi, onClick = onClick)
            .semantics(mergeDescendants = true) { role = Role.Button },
        contentAlignment = Alignment.Center
    ) {
        Box(
            modifier = Modifier
                .height(36.dp)
                .bayanganHangat(elevasi = 4.dp, bentuk = CircleShape)
                .clip(CircleShape)
                .background(SukaBrown)
                .padding(horizontal = 20.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = "Pakai",
                color = Color.White,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 13.sp
            )
        }
    }
}

/** Garis putus-putus di antara potongan kiri dan isi kartu. */
@Composable
private fun GarisSobek() {
    Canvas(
        modifier = Modifier
            .width(1.dp)
            .fillMaxHeight()
            .padding(vertical = 14.dp)
    ) {
        drawLine(
            color = SukaBorder,
            start = Offset(0f, 0f),
            end = Offset(0f, size.height),
            strokeWidth = 1.5.dp.toPx(),
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(6.dp.toPx(), 4.dp.toPx()))
        )
    }
}

/**
 * Persegi panjang bersudut bulat dengan dua lekukan setengah lingkaran di
 * tepi atas dan bawah, tepat di garis sobek -- kesan tiket yang bisa dirobek.
 */
private class BentukTiket(
    private val posisiLekuk: Dp,
    private val jariLekuk: Dp,
    private val sudut: Dp
) : Shape {
    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density): Outline {
        val x = with(density) { posisiLekuk.toPx() }
        val r = with(density) { jariLekuk.toPx() }
        val c = with(density) { sudut.toPx() }
        val dasar = Path().apply {
            addRoundRect(RoundRect(0f, 0f, size.width, size.height, CornerRadius(c)))
        }
        val lekuk = Path().apply {
            addOval(Rect(center = Offset(x, 0f), radius = r))
            addOval(Rect(center = Offset(x, size.height), radius = r))
        }
        return Outline.Generic(Path.combine(PathOperation.Difference, dasar, lekuk))
    }
}
