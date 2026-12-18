package com.sukashawarma.customer.ui.notifications

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Percent
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

/**
 * Dialog pengaturan notifikasi (Redesign v2): kartu putih bersudut 28dp,
 * judul Lilita One, ikon lingkaran lembut, sakelar bertema cokelat, dan
 * tombol utama pil cokelat.
 */
@Composable
fun NotificationSettingsDialog(
    statusPesananAwal: Boolean,
    promoAwal: Boolean,
    onSimpan: (statusPesanan: Boolean, promo: Boolean) -> Unit,
    onDismiss: () -> Unit
) {
    var statusPesanan by remember { mutableStateOf(statusPesananAwal) }
    var promo by remember { mutableStateOf(promoAwal) }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(28.dp),
            color = Color.White,
            shadowElevation = 12.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier.padding(start = 20.dp, end = 12.dp, top = 16.dp, bottom = 20.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Header Dialog
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f).padding(top = 4.dp)) {
                        Text(
                            text = "Pengaturan Notifikasi",
                            fontFamily = LilitaOne,
                            fontSize = 20.sp,
                            lineHeight = 24.sp,
                            color = SukaInk
                        )
                        Text(
                            text = "Kelola notifikasi yang ingin kamu terima",
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = SukaMuted,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium
                            )
                        )
                    }

                    TombolIkonBundar(
                        ikon = Icons.Filled.Close,
                        keterangan = "Tutup",
                        onClick = onDismiss,
                        ukuran = 40.dp
                    )
                }

                Column(
                    modifier = Modifier.padding(end = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // Item 1: Status Pesanan
                    NotificationSettingItem(
                        icon = Icons.Filled.NotificationsActive,
                        judul = "Status Pesanan & Pengambilan",
                        subjudul = "Pemberitahuan saat pesanan sedang dibuat, siap diambil di kasir, dan pengingat.",
                        checked = statusPesanan,
                        onCheckedChange = { statusPesanan = it }
                    )

                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 52.dp)
                            .height(1.dp)
                            .background(SukaBorder.copy(alpha = 0.6f))
                    )

                    // Item 2: Promo & Pemasaran
                    NotificationSettingItem(
                        icon = Icons.Filled.Percent,
                        judul = "Promo & Penawaran Spesial",
                        subjudul = "Diskon eksklusif, voucher reward, dan informasi menu musiman.",
                        checked = promo,
                        onCheckedChange = { promo = it }
                    )

                    Spacer(modifier = Modifier.height(2.dp))

                    TombolUtamaPenuh(
                        teks = "Simpan Perubahan",
                        onClick = {
                            onSimpan(statusPesanan, promo)
                            onDismiss()
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun NotificationSettingItem(
    icon: ImageVector,
    judul: String,
    subjudul: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IkonBulatLembut(ikon = icon, ukuran = 40.dp)

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = judul,
                style = MaterialTheme.typography.titleSmall.copy(
                    fontWeight = FontWeight.ExtraBold,
                    color = SukaInk,
                    fontSize = 13.sp
                )
            )
            Text(
                text = subjudul,
                style = MaterialTheme.typography.bodySmall.copy(
                    color = SukaMuted,
                    fontSize = 11.sp,
                    lineHeight = 15.sp
                )
            )
        }

        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color.White,
                checkedTrackColor = SukaBrown,
                checkedBorderColor = SukaBrown,
                uncheckedThumbColor = SukaMuted,
                uncheckedTrackColor = SukaTint,
                uncheckedBorderColor = SukaMuted
            )
        )
    }
}
