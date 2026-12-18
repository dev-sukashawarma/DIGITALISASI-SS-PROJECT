package com.sukashawarma.customer.ui.home

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.MyLocation
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.data.api.OutletDto
import com.sukashawarma.customer.ui.components.EmptyState
import com.sukashawarma.customer.ui.components.ErrorState
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.MemuatState
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBody
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

/**
 * Pilih Outlet (Redesign v2, Des 2026): kepala krem dengan tombol tutup bundar,
 * judul Lilita, dan kolom cari pil putih; spanduk lokasi SukaTint; daftar
 * outlet berupa kartu putih yang seluruhnya bisa diketuk. Outlet terpilih
 * diberi garis cokelat 2dp dan tanda centang cokelat.
 */
@Composable
fun OutletPickerScreen(
    viewModel: OutletPickerViewModel,
    onPilih: (OutletDto) -> Unit,
    onTutup: () -> Unit = {},
    /** Outlet yang sedang dipakai pelanggan; hanya kartunya yang diberi centang. */
    terpilihId: String? = null,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val konteks = LocalContext.current

    // Diminta otomatis SEKALI saat layar pertama dibuka; setelah itu hanya
    // lewat tombol, supaya pelanggan yang menolak tidak dikejar dialog terus.
    var sudahDiminta by rememberSaveable { mutableStateOf(false) }
    var sudahDitolak by rememberSaveable { mutableStateOf(false) }
    val peluncurIzin = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { diizinkan ->
        if (!diizinkan) sudahDitolak = true
        viewModel.perbaruiLokasi()
    }

    LaunchedEffect(state.statusLokasi) {
        if (state.statusLokasi == StatusLokasi.TANPA_IZIN && !sudahDiminta) {
            sudahDiminta = true
            peluncurIzin.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
        }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { viewModel.cekIzinUlang() }

    // LazyColumn ber-key menjaga item yang sedang di atas tetap di atas saat
    // urutan berubah -- setelah lokasi masuk, pelanggan malah melihat tengah
    // daftar, bukan outlet terdekat. Kembalikan ke puncak tiap posisi berganti.
    val daftarState = rememberLazyListState()
    LaunchedEffect(state.posisi) {
        if (state.posisi != null) daftarState.scrollToItem(0)
    }

    val mintaLokasi: () -> Unit = {
        when {
            state.statusLokasi != StatusLokasi.TANPA_IZIN -> viewModel.perbaruiLokasi()
            // Ditolak permanen ("Jangan tanya lagi"): dialog sistem tak akan
            // muncul lagi, satu-satunya jalan adalah halaman izin aplikasi.
            sudahDitolak && konteks.cariActivity()?.shouldShowRequestPermissionRationale(
                Manifest.permission.ACCESS_COARSE_LOCATION
            ) == false -> konteks.startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                    .setData(Uri.fromParts("package", konteks.packageName, null))
            )
            else -> peluncurIzin.launch(Manifest.permission.ACCESS_COARSE_LOCATION)
        }
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        topBar = {
            KepalaPilihOutlet(
                kueri = state.kueri,
                onUbahKueri = viewModel::ubahKueri,
                onTutup = onTutup,
                onMintaLokasi = mintaLokasi
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
        ) {
            SpandukLokasi(
                statusLokasi = state.statusLokasi,
                onMintaLokasi = mintaLokasi
            )

            // Judul daftar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 20.dp, end = 20.dp, top = 6.dp, bottom = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = if (state.posisi != null) "OUTLET TERDEKAT" else "SEMUA OUTLET",
                    style = MaterialTheme.typography.labelMedium.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaInk,
                        fontSize = 12.sp,
                        letterSpacing = 0.6.sp
                    )
                )
                Text(
                    text = "${state.tampil.size} Outlet",
                    style = MaterialTheme.typography.labelMedium.copy(
                        fontWeight = FontWeight.SemiBold,
                        color = SukaMuted,
                        fontSize = 12.sp
                    )
                )
            }

            when {
                state.memuat -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        MemuatState()
                    }
                }

                state.galat != null -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        ErrorState(
                            error = state.galat!!,
                            onCobaLagi = viewModel::muat
                        )
                    }
                }

                state.tampil.isEmpty() && state.kueri.isNotBlank() -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        EmptyState(
                            judul = "Tidak Ditemukan",
                            penjelasan = "Tidak ada outlet yang cocok dengan \"${state.kueri}\"."
                        )
                    }
                }

                state.tampil.isEmpty() -> {
                    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        EmptyState(
                            judul = "Belum Ada Outlet",
                            penjelasan = "Pemesanan lewat aplikasi belum dibuka di outlet mana pun."
                        )
                    }
                }

                else -> {
                    LazyColumn(
                        state = daftarState,
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        items(state.tampil, key = { it.id }) { outlet ->
                            BarisOutletCard(
                                outlet = outlet,
                                jarak = state.posisi?.let { jarakOutlet(outlet, it) },
                                terpilih = outlet.id == terpilihId,
                                onPilih = onPilih
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * Kepala Pilih Outlet: tombol tutup bundar kiri, judul Lilita + subjudul di
 * tengah, tombol lokasi bundar kanan, lalu kolom cari pil putih.
 * Sengaja tidak memakai `PageBrandHeader`: tombol kirinya "Tutup" (X), bukan
 * "Kembali", dan kolom cari harus berada di dalam kepala yang tidak tergulir.
 */
@Composable
private fun KepalaPilihOutlet(
    kueri: String,
    onUbahKueri: (String) -> Unit,
    onTutup: () -> Unit,
    onMintaLokasi: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(SukaCream)
            .statusBarsPadding()
            .padding(top = 6.dp, bottom = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TombolIkonBundar(
                ikon = Icons.Filled.Close,
                keterangan = "Tutup",
                onClick = onTutup
            )
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 8.dp)
            ) {
                Text(
                    text = "Pilih Outlet",
                    fontFamily = LilitaOne,
                    fontSize = 20.sp,
                    lineHeight = 24.sp,
                    color = SukaInk,
                    maxLines = 1,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = "Khusus Ambil Sendiri (Self-Pickup)",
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
            TombolIkonBundar(
                ikon = Icons.Filled.MyLocation,
                keterangan = "Gunakan lokasiku",
                onClick = onMintaLokasi
            )
        }

        // Kolom cari pil putih ber-bayangan hangat, tanpa garis tepi.
        OutlinedTextField(
            value = kueri,
            onValueChange = onUbahKueri,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .bayanganHangat(elevasi = 6.dp, bentuk = CircleShape),
            placeholder = {
                Text(
                    "Cari outlet, nama jalan, atau area...",
                    style = MaterialTheme.typography.bodyMedium.copy(color = SukaMuted, fontSize = 14.sp),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            },
            leadingIcon = {
                Icon(
                    Icons.Filled.Search,
                    contentDescription = null,
                    tint = SukaInk,
                    modifier = Modifier.size(20.dp)
                )
            },
            trailingIcon = {
                if (kueri.isNotBlank()) {
                    IconButton(onClick = { onUbahKueri("") }) {
                        Icon(
                            Icons.Filled.Close,
                            contentDescription = "Hapus",
                            tint = SukaMuted,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            },
            textStyle = MaterialTheme.typography.bodyMedium.copy(color = SukaInk, fontSize = 14.sp),
            singleLine = true,
            shape = CircleShape,
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = Color.White,
                unfocusedContainerColor = Color.White,
                focusedBorderColor = SukaBrown.copy(alpha = 0.35f),
                unfocusedBorderColor = Color.Transparent,
                cursorColor = SukaBrown
            )
        )
    }
}

/**
 * Spanduk lokasi: kartu SukaTint, ikon bulat lembut di cincin putih (lingkaran
 * SukaTint polos tak terlihat di atas kartu SukaTint), status, dan tombol pil
 * cokelat. Area sentuh tombol 48dp walau pil yang terlihat 36dp.
 */
@Composable
private fun SpandukLokasi(
    statusLokasi: StatusLokasi,
    onMintaLokasi: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(SukaTint)
            .padding(start = 12.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(Color.White),
            contentAlignment = Alignment.Center
        ) {
            IkonBulatLembut(ikon = Icons.Filled.LocationOn, ukuran = 40.dp)
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = "LOKASIMU SAAT INI",
                style = MaterialTheme.typography.labelSmall.copy(
                    fontWeight = FontWeight.ExtraBold,
                    color = SukaMuted,
                    fontSize = 10.sp,
                    letterSpacing = 0.6.sp
                )
            )
            Text(
                text = when (statusLokasi) {
                    StatusLokasi.MENCARI -> "Mencari lokasimu…"
                    StatusLokasi.AKTIF -> "Aktif • urut dari yang terdekat"
                    StatusLokasi.TANPA_IZIN -> "Belum diizinkan"
                    StatusLokasi.TIDAK_TERSEDIA -> "Tidak terdeteksi • nyalakan lokasi"
                },
                style = MaterialTheme.typography.titleSmall.copy(
                    fontWeight = FontWeight.Bold,
                    color = SukaInk,
                    fontSize = 13.sp,
                    lineHeight = 17.sp
                ),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
        }
        Box(
            modifier = Modifier
                .heightIn(min = 48.dp)
                .bounceClick(scaleDown = 0.94f, onClick = onMintaLokasi)
                .semantics { role = Role.Button },
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .height(36.dp)
                    .clip(CircleShape)
                    .background(SukaBrown)
                    .padding(horizontal = 16.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = when (statusLokasi) {
                        StatusLokasi.TANPA_IZIN -> "Izinkan"
                        StatusLokasi.TIDAK_TERSEDIA -> "Coba lagi"
                        else -> "Perbarui"
                    },
                    style = MaterialTheme.typography.labelLarge.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = Color.White,
                        fontSize = 13.sp
                    ),
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
private fun BarisOutletCard(
    outlet: OutletDto,
    jarak: Double?,
    terpilih: Boolean,
    onPilih: (OutletDto) -> Unit
) {
    val buka = outlet.bolehPesan()
    val bentuk = RoundedCornerShape(20.dp)
    KartuPutih(
        padding = 14.dp,
        modifier = Modifier
            .bounceClick(scaleDown = 0.98f) { onPilih(outlet) }
            .semantics(mergeDescendants = true) { role = Role.Button }
            // Garis cokelat dipasang di LUAR kartu supaya tergambar di atas
            // latar putihnya (modifier luar menggambar setelah isi).
            .then(if (terpilih) Modifier.border(2.dp, SukaBrown, bentuk) else Modifier)
    ) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.Top
        ) {
            IkonBulatLembut(ikon = Icons.Filled.Storefront, ukuran = 48.dp)
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = outlet.name,
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = SukaInk,
                            fontSize = 15.sp,
                            lineHeight = 19.sp
                        ),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    if (terpilih) {
                        Box(
                            modifier = Modifier
                                .size(24.dp)
                                .clip(CircleShape)
                                .background(SukaBrown),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Check,
                                contentDescription = "Outlet saat ini",
                                tint = Color.White,
                                modifier = Modifier.size(15.dp)
                            )
                        }
                    }
                }

                if (!outlet.address.isNullOrBlank()) {
                    Text(
                        text = outlet.address,
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = SukaMuted,
                            fontSize = 12.sp,
                            lineHeight = 16.sp,
                            fontWeight = FontWeight.Medium
                        ),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                Row(
                    modifier = Modifier.padding(top = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    // Pil status dari gateway ("Buka", "Buka · pesan terakhir …", "Tutup").
                    Row(
                        modifier = Modifier
                            .weight(1f, fill = false)
                            .clip(CircleShape)
                            .background(if (buka) SukaGreen.copy(alpha = 0.10f) else SukaBody.copy(alpha = 0.08f))
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(if (buka) SukaGreen else SukaMuted)
                        )
                        Text(
                            text = labelStatusOutlet(outlet),
                            style = MaterialTheme.typography.labelSmall.copy(
                                fontWeight = FontWeight.Bold,
                                color = if (buka) SukaGreen else SukaBody,
                                fontSize = 11.sp,
                                lineHeight = 14.sp
                            ),
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    // Jarak garis lurus, hanya kalau lokasi pelanggan DAN
                    // koordinat outlet sama-sama diketahui -- tak pernah ditebak.
                    if (jarak != null) {
                        Row(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(SukaTint)
                                .padding(start = 8.dp, end = 10.dp, top = 5.dp, bottom = 5.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.LocationOn,
                                contentDescription = null,
                                tint = SukaBrown,
                                modifier = Modifier.size(13.dp)
                            )
                            Text(
                                text = labelJarak(jarak),
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontWeight = FontWeight.ExtraBold,
                                    color = SukaBrown,
                                    fontSize = 11.sp
                                ),
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }
}

private tailrec fun Context.cariActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.cariActivity()
    else -> null
}
