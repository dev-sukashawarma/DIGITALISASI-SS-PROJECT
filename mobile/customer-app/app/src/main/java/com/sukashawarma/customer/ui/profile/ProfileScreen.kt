package com.sukashawarma.customer.ui.profile

import com.sukashawarma.customer.BuildConfig
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import androidx.compose.material.icons.automirrored.filled.HelpOutline
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.SupportAgent
import androidx.compose.material.icons.filled.Verified
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import com.sukashawarma.customer.ui.components.inisialNama
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import com.sukashawarma.customer.ui.notifications.NotificationSettingsDialog
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.data.SessionData
import com.sukashawarma.customer.ui.components.BottomNavTab
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.SukaBottomNavBar
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.masukBertahap
import com.sukashawarma.customer.ui.config.LocalConfigApp
import com.sukashawarma.customer.ui.config.tautanWa
import com.sukashawarma.customer.ui.config.urlKebijakanPrivasi
import com.sukashawarma.customer.ui.config.urlSyaratKetentuan
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaOrange
import com.sukashawarma.customer.ui.theme.SukaTint

/**
 * Layar 15 - Profil & Pengaturan Akun ala Stitch Design System.
 */
@Composable
fun ProfileScreen(
    sesi: SessionData?,
    onKeluar: () -> Unit,
    onLihatRiwayat: () -> Unit,
    onBukaInfoAkun: () -> Unit,
    onKembali: () -> Unit,
    onMasuk: () -> Unit = {},
    onBukaVoucher: () -> Unit = {},
    statusPesananAktif: Boolean = true,
    promoAktif: Boolean = true,
    onSimpanPreferensiNotifikasi: (statusPesanan: Boolean, promo: Boolean) -> Unit = { _, _ -> },
    modifier: Modifier = Modifier
) {
    val scrollState = rememberScrollState()
    val konteks = LocalContext.current
    val config = LocalConfigApp.current
    var tampilkanDialogNotifikasi by remember { mutableStateOf(false) }
    var tampilkanDialogFaq by remember { mutableStateOf(false) }
    var konfirmasiKeluar by remember { mutableStateOf(false) }

    if (konfirmasiKeluar) {
        AlertDialog(
            onDismissRequest = { konfirmasiKeluar = false },
            containerColor = Color.White,
            title = {
                Text(
                    text = "Keluar dari Akun?",
                    style = MaterialTheme.typography.titleMedium.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaBrown
                    )
                )
            },
            text = {
                Text(
                    text = "Keranjang yang belum dibayar akan dikosongkan. Kamu tetap bisa melihat menu dan masuk lagi kapan saja.",
                    style = MaterialTheme.typography.bodySmall.copy(color = SukaInk, lineHeight = 18.sp)
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        konfirmasiKeluar = false
                        onKeluar()
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFFDC2626),
                        contentColor = Color.White
                    )
                ) {
                    Text("Keluar", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { konfirmasiKeluar = false }) {
                    Text("Batal", color = SukaMuted, fontWeight = FontWeight.Bold)
                }
            }
        )
    }

    if (tampilkanDialogNotifikasi) {
        NotificationSettingsDialog(
            statusPesananAwal = statusPesananAktif,
            promoAwal = promoAktif,
            onSimpan = onSimpanPreferensiNotifikasi,
            onDismiss = { tampilkanDialogNotifikasi = false }
        )
    }

    if (tampilkanDialogFaq) {
        FaqBantuanDialog(
            onTutup = { tampilkanDialogFaq = false }
        )
    }

    val inisial = remember(sesi?.nama, sesi?.email) { inisialNama(sesi?.nama, sesi?.email) }
    val tautanCs = tautanWa(config.waCs, "Halo CS Suka Shawarma")
    val tautanPrivasi = urlKebijakanPrivasi(config.urlPrivasi)
    val tautanSyarat = urlSyaratKetentuan(config.urlSyarat)

    fun bukaTautan(url: String) {
        try {
            konteks.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (e: ActivityNotFoundException) {
            // Tidak ada aplikasi/browser yang bisa membuka; diamkan, jangan crash.
        }
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        // Status bar diurus header, navigation bar diurus Scaffold induk.
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            PageBrandHeader(
                judul = "Profil",
                subjudul = null,
                onKembali = onKembali
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // 1. Kartu identitas
            KartuPutih(
                modifier = Modifier.masukBertahap(0),
                padding = 18.dp
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .let { if (sesi != null) it.clickable(onClick = onBukaInfoAkun) else it },
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .bayanganHangat(elevasi = 6.dp, bentuk = CircleShape)
                            .clip(CircleShape)
                            .background(if (sesi != null) SukaBrown else SukaTint),
                        contentAlignment = Alignment.Center
                    ) {
                        if (sesi != null) {
                            Text(
                                text = inisial,
                                fontFamily = LilitaOne,
                                color = Color.White,
                                fontSize = 24.sp
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Filled.Person,
                                contentDescription = null,
                                tint = SukaBrown,
                                modifier = Modifier.size(32.dp)
                            )
                        }
                    }

                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = sesi?.nama ?: "Hai, Tamu!",
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontWeight = FontWeight.ExtraBold,
                                color = SukaInk,
                                fontSize = 18.sp
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = when {
                                sesi == null -> "Belum masuk"
                                else -> sesi.email ?: "Belum ada email"
                            },
                            style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 13.sp),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        if (sesi != null && !sesi.telepon.isNullOrBlank()) {
                            Row(
                                modifier = Modifier.padding(top = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Phone,
                                    contentDescription = null,
                                    tint = SukaGreen,
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    text = sesi.telepon,
                                    style = MaterialTheme.typography.bodySmall.copy(
                                        fontWeight = FontWeight.Bold,
                                        color = SukaGreen,
                                        fontSize = 12.sp
                                    )
                                )
                            }
                        }
                    }

                    if (sesi != null) {
                        Icon(
                            imageVector = Icons.Filled.ChevronRight,
                            contentDescription = "Ubah informasi akun",
                            tint = SukaMuted,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }

                if (sesi == null) {
                    Spacer(modifier = Modifier.height(14.dp))
                    Text(
                        text = "Masuk untuk melihat riwayat pesanan, klaim voucher, dan mempercepat pembayaran.",
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = SukaInk,
                            fontSize = 13.sp,
                            lineHeight = 18.sp
                        )
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    TombolUtamaPenuh(teks = "Masuk dengan Google", onClick = onMasuk)
                } else if (sesi.telepon.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "Nomor HP belum ditambahkan. Tidak wajib untuk memesan; nanti diperlukan saat program referral dibuka.",
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = SukaInk,
                            fontSize = 12.sp,
                            lineHeight = 16.sp
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(SukaTint)
                            .padding(12.dp)
                    )
                }
            }

            // 2. Pintasan (hanya saat sudah masuk)
            if (sesi != null) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .masukBertahap(1),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    UbinPintas(
                        ikon = Icons.AutoMirrored.Filled.ReceiptLong,
                        label = "Pesanan",
                        onClick = onLihatRiwayat,
                        modifier = Modifier.weight(1f)
                    )
                    UbinPintas(
                        ikon = Icons.Filled.LocalOffer,
                        label = "Voucher",
                        onClick = onBukaVoucher,
                        modifier = Modifier.weight(1f)
                    )
                    UbinPintas(
                        ikon = Icons.Filled.Notifications,
                        label = "Notifikasi",
                        onClick = { tampilkanDialogNotifikasi = true },
                        modifier = Modifier.weight(1f)
                    )
                }

                GrupMenu(judul = "Akun", modifier = Modifier.masukBertahap(2)) {
                    ProfileMenuItem(
                        icon = Icons.Filled.Person,
                        title = "Informasi Akun",
                        subtitle = "Ubah nama & nomor WhatsApp, hapus akun",
                        onClick = onBukaInfoAkun
                    )
                }
            }

            // 3. Bantuan & Informasi
            GrupMenu(judul = "Bantuan & Informasi", modifier = Modifier.masukBertahap(3)) {
                ProfileMenuItem(
                    icon = Icons.AutoMirrored.Filled.HelpOutline,
                    title = "Pusat Bantuan & FAQ",
                    subtitle = "Pertanyaan seputar order & ambil pesanan",
                    onClick = { tampilkanDialogFaq = true }
                )
                if (tautanCs != null) {
                    PemisahMenu()
                    ProfileMenuItem(
                        icon = Icons.Filled.SupportAgent,
                        title = "Hubungi CS",
                        subtitle = "Chat lewat WhatsApp",
                        onClick = { bukaTautan(tautanCs) }
                    )
                }
                PemisahMenu()
                ProfileMenuItem(
                    icon = Icons.Filled.Security,
                    title = "Kebijakan Privasi",
                    subtitle = "Keamanan data pelanggan Suka Shawarma",
                    onClick = { bukaTautan(tautanPrivasi) }
                )
                PemisahMenu()
                ProfileMenuItem(
                    icon = Icons.Filled.Description,
                    title = "Syarat & Ketentuan",
                    subtitle = "Ketentuan pemesanan & pengambilan",
                    onClick = { bukaTautan(tautanSyarat) }
                )
            }

            // 4. Keluar (hanya saat sudah masuk)
            if (sesi != null) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp)
                        .clip(CircleShape)
                        .border(BorderStroke(1.5.dp, Color(0xFFFCA5A5)), CircleShape)
                        .background(Color.White)
                        .bounceClick(scaleDown = 0.97f) { konfirmasiKeluar = true },
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Logout,
                        contentDescription = null,
                        tint = Color(0xFFDC2626),
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = "Keluar dari Akun",
                        style = MaterialTheme.typography.titleSmall.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = Color(0xFFDC2626),
                            fontSize = 14.sp
                        )
                    )
                }
            }

            // Versi
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "Suka Shawarma v${BuildConfig.VERSION_NAME}",
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontWeight = FontWeight.Bold,
                        color = SukaMuted,
                        fontSize = 11.sp
                    )
                )
                Text(
                    text = "Besar dan Nikmat",
                    style = MaterialTheme.typography.labelSmall.copy(
                        color = SukaMuted.copy(alpha = 0.7f),
                        fontSize = 10.sp
                    )
                )
            }
        }
    }
}

/** Ubin pintasan persegi: ikon di lingkaran lembut + label. */
@Composable
private fun UbinPintas(
    ikon: ImageVector,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .bayanganHangat(elevasi = 6.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(Color.White)
            .bounceClick(scaleDown = 0.95f, onClick = onClick)
            .semantics(mergeDescendants = true) { role = Role.Button }
            .padding(vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        IkonBulatLembut(ikon = ikon, ukuran = 44.dp)
        Text(
            text = label,
            style = MaterialTheme.typography.labelLarge.copy(
                fontWeight = FontWeight.Bold,
                color = SukaInk,
                fontSize = 13.sp
            ),
            maxLines = 1
        )
    }
}

/** Kelompok baris menu dengan judul di atas kartu putih. */
@Composable
private fun GrupMenu(
    judul: String,
    modifier: Modifier = Modifier,
    isi: @Composable () -> Unit
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
            text = judul,
            style = MaterialTheme.typography.titleSmall.copy(
                fontWeight = FontWeight.ExtraBold,
                color = SukaInk,
                fontSize = 16.sp
            ),
            modifier = Modifier.padding(start = 4.dp)
        )
        KartuPutih(padding = 0.dp) { isi() }
    }
}

@Composable
private fun PemisahMenu() {
    HorizontalDivider(
        modifier = Modifier.padding(start = 68.dp, end = 16.dp),
        color = SukaBorder.copy(alpha = 0.5f)
    )
}

@Composable
private fun FaqBantuanDialog(onTutup: () -> Unit) {
    AlertDialog(
        onDismissRequest = onTutup,
        containerColor = Color.White,
        title = {
            Text(
                text = "Pusat Bantuan & FAQ",
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.ExtraBold,
                    color = SukaBrown
                )
            )
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                FaqItem(
                    tanya = "1. Bagaimana cara mengambil pesanan?",
                    jawab = "Pilih outlet terdekat, pesan & bayar dengan QRIS, lalu tunjukkan Nomor Antrean di layar Status Pesanan kepada kasir saat status berubah menjadi Siap Diambil."
                )
                FaqItem(
                    tanya = "2. Berapa lama batas waktu pembayaran QRIS?",
                    jawab = "Kode QRIS berlaku selama 15 menit sejak pesanan dibuat. Setelah membayar, status akan terverifikasi otomatis tanpa perlu kirim bukti transfer."
                )
                FaqItem(
                    tanya = "3. Bisakah saya mengubah atau menghapus akun?",
                    jawab = "Buka menu Informasi Akun untuk mengubah Nama/No WhatsApp atau menghapus akun beserta data pribadimu secara permanen."
                )
            }
        },
        confirmButton = {
            TextButton(onClick = onTutup) {
                Text("Mengerti", color = SukaBrown, fontWeight = FontWeight.ExtraBold)
            }
        }
    )
}

@Composable
private fun FaqItem(tanya: String, jawab: String) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
            text = tanya,
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = FontWeight.Bold,
                color = SukaInk,
                fontSize = 12.sp
            )
        )
        Text(
            text = jawab,
            style = MaterialTheme.typography.bodySmall.copy(
                color = SukaMuted,
                fontSize = 12.sp,
                lineHeight = 17.sp
            )
        )
    }
}

@Composable
private fun ProfileMenuItem(
    icon: ImageVector,
    title: String,
    subtitle: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
            .padding(horizontal = 16.dp, vertical = 14.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IkonBulatLembut(ikon = icon, ukuran = 40.dp)

        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleSmall.copy(
                    fontWeight = FontWeight.Bold,
                    color = SukaInk,
                    fontSize = 14.sp
                )
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall.copy(
                    color = SukaMuted,
                    fontSize = 12.sp
                )
            )
        }

        Icon(
            imageVector = Icons.Filled.ChevronRight,
            contentDescription = null,
            tint = SukaMuted,
            modifier = Modifier.size(20.dp)
        )
    }
}
