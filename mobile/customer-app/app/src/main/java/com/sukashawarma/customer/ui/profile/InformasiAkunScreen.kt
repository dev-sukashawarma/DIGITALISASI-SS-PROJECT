package com.sukashawarma.customer.ui.profile

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DeleteForever
import androidx.compose.material.icons.filled.Email
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Phone
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.ui.components.JudulKartu
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.components.masukBertahap
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

/** Sudut kolom isian (Redesign v2): 14dp, latar SukaTint tanpa garis tebal. */
private val BentukIsian = RoundedCornerShape(14.dp)
private val MerahHapus = Color(0xFFDC2626)
private val MerahGaris = Color(0xFFFCA5A5)
private val MerahGalat = Color(0xFFB3261E)

/**
 * Halaman Informasi Akun: Nama, Email, No WhatsApp, serta Penghapusan Akun.
 *
 * Nama & No WhatsApp bisa diubah. Email terkunci -- itu identitas akun Google
 * yang dipakai untuk masuk. Nama yang diubah di sini TIDAK ditimpa Google saat
 * masuk berikutnya (gateway hanya mengisi nama yang masih kosong).
 *
 * Redesign v2: kartu identitas (avatar inisial cokelat 64dp seperti Profil),
 * formulir di dalam `KartuPutih`, tombol `TombolUtamaPenuh`, dan aksi hapus
 * akun sebagai pil bergaris merah.
 */
@Composable
fun InformasiAkunScreen(
    viewModel: InformasiAkunViewModel,
    onKembali: () -> Unit,
    onAkunDihapus: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsState()
    val fokus = LocalFocusManager.current
    val inisial = remember(state.namaTersimpan) { InformasiAkun.inisial(state.namaTersimpan) }
    var konfirmasiHapus by remember { mutableStateOf(false) }

    BackHandler(enabled = state.menghapus) {}

    LaunchedEffect(state.akunDihapus) {
        if (state.akunDihapus) onAkunDihapus()
    }

    if (konfirmasiHapus) {
        AlertDialog(
            onDismissRequest = { if (!state.menghapus) konfirmasiHapus = false },
            containerColor = Color.White,
            shape = RoundedCornerShape(28.dp),
            title = {
                Text(
                    text = "Hapus Akun Permanen?",
                    fontFamily = LilitaOne,
                    fontSize = 20.sp,
                    color = SukaInk,
                )
            },
            text = {
                Text(
                    text = "Seluruh data profil pribadi (nama, email, nomor WhatsApp, dan notifikasi) akan dihapus secara permanen dari Suka Shawarma. Tindakan ini tidak dapat dibatalkan.",
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = SukaInk,
                        fontSize = 13.sp,
                        lineHeight = 19.sp,
                    ),
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        konfirmasiHapus = false
                        viewModel.hapusAkun()
                    },
                    shape = CircleShape,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MerahHapus,
                        contentColor = Color.White,
                    ),
                ) {
                    Text("Ya, Hapus Akun", fontWeight = FontWeight.Bold)
                }
            },
            dismissButton = {
                TextButton(onClick = { konfirmasiHapus = false }) {
                    Text("Batal", color = SukaMuted, fontWeight = FontWeight.Bold)
                }
            },
        )
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        topBar = {
            PageBrandHeader(
                judul = "Informasi Akun",
                subjudul = "Data akun pelangganmu",
                onKembali = if (state.menghapus) null else onKembali,
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            // 1. Kartu identitas -- padanan kartu identitas Profil.
            KartuPutih(modifier = Modifier.masukBertahap(0), padding = 18.dp) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .bayanganHangat(elevasi = 6.dp, bentuk = CircleShape)
                            .clip(CircleShape)
                            .background(SukaBrown),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = inisial,
                            fontFamily = LilitaOne,
                            color = Color.White,
                            fontSize = 24.sp,
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = InformasiAkun.teksAtauNull(state.namaTersimpan) ?: "Pelanggan Suka",
                            style = MaterialTheme.typography.titleMedium.copy(
                                fontWeight = FontWeight.ExtraBold,
                                color = SukaInk,
                                fontSize = 18.sp,
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            text = state.email ?: "Belum ada email",
                            style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 13.sp),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }

            // 2. Formulir
            KartuPutih(modifier = Modifier.masukBertahap(1)) {
                JudulKartu(teks = "Data Akun")
                Spacer(Modifier.height(14.dp))
                Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    Isian(
                        label = "Nama",
                        ikon = Icons.Filled.Person,
                        nilai = state.nama,
                        onUbah = viewModel::ubahNama,
                        galat = state.galatNama,
                        placeholder = "Nama lengkapmu",
                        keyboard = KeyboardOptions(
                            capitalization = KeyboardCapitalization.Words,
                            imeAction = ImeAction.Next,
                        ),
                    )

                    EmailTerkunci(state.email)

                    Isian(
                        label = "No WhatsApp",
                        ikon = Icons.Filled.Phone,
                        nilai = state.whatsApp,
                        onUbah = viewModel::ubahWhatsApp,
                        galat = state.galatWhatsApp,
                        placeholder = "0812 3456 7890",
                        keterangan = "Dipakai outlet untuk menghubungimu soal pesanan.",
                        keyboard = KeyboardOptions(
                            keyboardType = KeyboardType.Phone,
                            imeAction = ImeAction.Done,
                        ),
                        aksiKeyboard = KeyboardActions(onDone = {
                            fokus.clearFocus()
                            viewModel.simpan()
                        }),
                    )
                }
            }

            state.pesanGalat?.let {
                Text(
                    text = it,
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = MaterialTheme.colorScheme.error,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                    ),
                    modifier = Modifier.padding(horizontal = 4.dp),
                )
            }

            if (state.tersimpan && !state.adaPerubahan) {
                Row(
                    modifier = Modifier.padding(horizontal = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = SukaGreen, modifier = Modifier.size(16.dp))
                    Text(
                        text = "Perubahan tersimpan.",
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = SukaGreen,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                        ),
                    )
                }
            }

            TombolUtamaPenuh(
                teks = if (state.menyimpan) "Menyimpan…" else "Simpan",
                onClick = {
                    fokus.clearFocus()
                    viewModel.simpan()
                },
                aktif = state.adaPerubahan && !state.menyimpan && !state.menghapus,
            )

            // 3. Penghapusan Akun (Kepatuhan Google Play Data Safety)
            KartuPutih {
                Text(
                    text = "Penghapusan Akun & Data",
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = Color(0xFF991B1B),
                        fontSize = 15.sp,
                    ),
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "Kamu dapat menghapus akun Suka Shawarma beserta seluruh data profil pribadimu secara permanen kapan saja.",
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = SukaMuted,
                        fontSize = 12.sp,
                        lineHeight = 17.sp,
                    ),
                )
                Spacer(Modifier.height(14.dp))
                TombolHapusAkun(
                    menghapus = state.menghapus,
                    aktif = !state.menghapus && !state.menyimpan,
                    onClick = {
                        fokus.clearFocus()
                        konfirmasiHapus = true
                    },
                )
            }
        }
    }
}

/** Pil putih bergaris merah -- aksi berbahaya, sengaja tidak menonjol. */
@Composable
private fun TombolHapusAkun(menghapus: Boolean, aktif: Boolean, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(52.dp)
            .clip(CircleShape)
            .background(Color.White)
            .border(1.5.dp, MerahGaris, CircleShape)
            .bounceClick(scaleDown = 0.97f, onClick = if (aktif) onClick else null)
            .semantics(mergeDescendants = true) {
                role = Role.Button
                if (!aktif) disabled()
            },
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (menghapus) {
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                color = MerahHapus,
                strokeWidth = 2.dp,
            )
        } else {
            Icon(
                imageVector = Icons.Filled.DeleteForever,
                contentDescription = null,
                tint = MerahHapus,
                modifier = Modifier.size(18.dp),
            )
            Spacer(Modifier.width(8.dp))
            Text(
                text = "Hapus Akun Saya",
                color = MerahHapus,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 14.sp,
            )
        }
    }
}

/**
 * Kolom isian bersudut 14dp berlatar SukaTint tanpa garis; saat fokus muncul
 * garis cokelat tipis, saat galat garis merah tipis.
 */
@Composable
private fun Isian(
    label: String,
    ikon: ImageVector,
    nilai: String,
    onUbah: (String) -> Unit,
    galat: String?,
    placeholder: String,
    keyboard: KeyboardOptions,
    keterangan: String? = null,
    aksiKeyboard: KeyboardActions = KeyboardActions.Default,
) {
    val interaksi = remember { MutableInteractionSource() }
    val difokus by interaksi.collectIsFocusedAsState()
    val warnaGaris = when {
        galat != null -> MerahGalat
        difokus -> SukaBrown
        else -> Color.Transparent
    }

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        LabelIsian(label)
        BasicTextField(
            value = nilai,
            onValueChange = onUbah,
            singleLine = true,
            keyboardOptions = keyboard,
            keyboardActions = aksiKeyboard,
            interactionSource = interaksi,
            cursorBrush = SolidColor(SukaBrown),
            textStyle = TextStyle(
                color = SukaInk,
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
            ),
            modifier = Modifier
                .fillMaxWidth()
                .semantics { contentDescription = label },
            decorationBox = { isian ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 52.dp)
                        .clip(BentukIsian)
                        .background(SukaTint)
                        .border(1.dp, warnaGaris, BentukIsian)
                        .padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(ikon, contentDescription = null, tint = SukaBrown, modifier = Modifier.size(20.dp))
                    Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                        if (nilai.isEmpty()) {
                            Text(
                                text = placeholder,
                                color = SukaMuted,
                                fontSize = 15.sp,
                                maxLines = 1,
                            )
                        }
                        isian()
                    }
                }
            },
        )
        val bawah = galat ?: keterangan
        if (bawah != null) {
            Text(
                text = bawah,
                style = MaterialTheme.typography.bodySmall.copy(
                    color = if (galat != null) MaterialTheme.colorScheme.error else SukaMuted,
                    fontSize = 12.sp,
                ),
                modifier = Modifier.padding(horizontal = 4.dp),
            )
        }
    }
}

@Composable
private fun EmailTerkunci(email: String?) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        LabelIsian("Email")
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 52.dp)
                .clip(BentukIsian)
                .background(SukaTint)
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.Filled.Email, contentDescription = null, tint = SukaBrown, modifier = Modifier.size(20.dp))
            Text(
                text = email ?: "—",
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.bodyMedium.copy(color = SukaInk, fontSize = 15.sp),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Icon(Icons.Filled.Lock, contentDescription = "Tidak bisa diubah", tint = SukaMuted, modifier = Modifier.size(16.dp))
        }
        Text(
            text = "Email akun Google yang dipakai untuk masuk, tidak bisa diubah.",
            style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp),
            modifier = Modifier.padding(horizontal = 4.dp),
        )
    }
}

@Composable
private fun LabelIsian(teks: String) {
    Text(
        text = teks,
        style = MaterialTheme.typography.labelMedium.copy(
            color = SukaInk,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 13.sp,
        ),
        modifier = Modifier.padding(horizontal = 4.dp),
    )
}
