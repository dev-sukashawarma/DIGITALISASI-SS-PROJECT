package com.sukashawarma.customer.ui.product

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.LocalFireDepartment
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil.compose.AsyncImage
import com.sukashawarma.customer.data.CartLine
import com.sukashawarma.customer.data.JUMLAH_MAKS_PER_ITEM
import com.sukashawarma.customer.data.PANJANG_MAKS_CATATAN
import com.sukashawarma.customer.data.api.MenuItemDto
import com.sukashawarma.customer.ui.components.BilahAksiBawah
import com.sukashawarma.customer.ui.components.TombolIkonBundar
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.format.rupiah
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBody
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaOrange
import com.sukashawarma.customer.ui.theme.SukaTint
import kotlin.math.roundToLong

/** Tinggi foto pahlawan (termasuk area status bar yang ditembusnya). */
private val TINGGI_FOTO = 320.dp

/** Seberapa jauh lembar konten menumpuk di atas foto. */
private val TUMPUKAN_LEMBAR = 28.dp

/**
 * Detail Menu (Redesign v2 tahap 3, Des 2026): foto pahlawan selebar layar
 * menembus status bar dengan tombol Kembali & Bagikan mengambang, lalu lembar
 * putih bersudut atas 28dp yang menumpuk di atas foto dan ikut tergulir --
 * nama, harga + stepper, topping, catatan. Aksi utama di [BilahAksiBawah].
 */
@Composable
fun ItemDetailScreen(
    item: MenuItemDto,
    viewModel: ItemDetailViewModel,
    availableToppings: List<MenuItemDto> = emptyList(),
    cartLines: List<CartLine> = emptyList(),
    cartSubtotal: Long = 0,
    cartTotalPorsi: Int = 0,
    onLihatKeranjang: () -> Unit = {},
    onKembali: () -> Unit,
    onTambahKeKeranjang: (jumlah: Int, catatan: String?, selectedToppings: List<MenuItemDto>) -> Unit,
    // Outlet tak bisa menerima pesanan sekarang (jam tutup / tutup sementara).
    // Default true supaya pemanggil lama (belum sempat diisi) tetap seperti
    // dulu. `labelOutletTutup` = `labelStatusOutlet(outlet)`, ditampilkan di
    // atas tombol saat `outletBolehPesan == false`.
    outletBolehPesan: Boolean = true,
    labelOutletTutup: String? = null,
    isBestSeller: Boolean = false,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val scrollState = rememberScrollState()
    val context = LocalContext.current

    val selectedToppingsList = remember(state.selectedToppingIds, availableToppings) {
        availableToppings.filter { state.selectedToppingIds.contains(it.id) }
    }
    val toppingSubtotalPerItem = selectedToppingsList.sumOf { it.price }
    val totalHarga = (item.price + toppingSubtotalPerItem) * state.jumlah

    // Pengaman klik ganda: sekali ditambah, tombol terkunci sampai layar ditutup.
    var sudahDitambah by remember { mutableStateOf(false) }
    val bolehTambah = !sudahDitambah && item.isAvailable && outletBolehPesan

    val bagikanMenu: () -> Unit = {
        val teksBagikan = buildString {
            append("Cobain ${item.name} (${rupiah(item.price)}) di Suka Shawarma!")
            if (!item.description.isNullOrBlank()) {
                append("\n${item.description}")
            }
        }
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, item.name)
            putExtra(Intent.EXTRA_TEXT, teksBagikan)
        }
        runCatching {
            context.startActivity(Intent.createChooser(sendIntent, "Bagikan Menu"))
        }
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        // Lembar konten putih dan ikut tergulir: latar putih supaya tak ada
        // tepi krem di bawah lembar saat isinya pendek.
        containerColor = Color.White,
        // Foto menembus status bar; bilah bawah mengurus inset navigasinya sendiri.
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            // Outlet tak bisa menerima pesanan sekarang -- menu tetap bisa
            // dilihat, hanya tombol tambah yang dikunci, dengan alasannya
            // ditampilkan persis di atas tombol.
            BilahAksiBawah(
                catatan = if (!outletBolehPesan) {
                    labelOutletTutup ?: "Outlet sedang tidak menerima pesanan."
                } else {
                    null
                }
            ) {
                if (cartTotalPorsi > 0) {
                    BarisIsiKeranjang(
                        porsi = cartTotalPorsi,
                        subtotal = cartSubtotal,
                        totalDenganItemIni = cartSubtotal + totalHarga.roundToLong(),
                        onLihat = onLihatKeranjang
                    )
                }
                TombolUtamaPenuh(
                    teks = when {
                        !item.isAvailable -> "Habis"
                        !outletBolehPesan -> "Outlet Tutup"
                        else -> "Tambah ke Keranjang"
                    },
                    nilai = if (item.isAvailable && outletBolehPesan) rupiah(totalHarga.roundToLong()) else null,
                    aktif = bolehTambah,
                    onClick = {
                        if (!sudahDitambah && item.isAvailable && outletBolehPesan) {
                            sudahDitambah = true
                            onTambahKeKeranjang(state.jumlah, state.catatan.ifBlank { null }, selectedToppingsList)
                        }
                    }
                )
            }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(bottom = padding.calculateBottomPadding())
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(scrollState)
            ) {
                Box(modifier = Modifier.fillMaxWidth()) {
                    FotoPahlawan(url = item.imageUrl, keterangan = item.name)

                    // Lembar konten: menumpuk TUMPUKAN_LEMBAR di atas foto.
                    Column(
                        modifier = Modifier
                            .padding(top = TINGGI_FOTO - TUMPUKAN_LEMBAR)
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp))
                            .background(Color.White)
                            .padding(start = 20.dp, end = 20.dp, top = 24.dp, bottom = 28.dp),
                        verticalArrangement = Arrangement.spacedBy(24.dp)
                    ) {
                        SeksiInfo(
                            item = item,
                            isBestSeller = isBestSeller,
                            jumlah = state.jumlah,
                            onKurang = { if (state.jumlah > 1) viewModel.ubahJumlah(-1) },
                            onTambah = { viewModel.ubahJumlah(1) }
                        )

                        // Opsi Tambahan Topping (keju / kentang)
                        if (availableToppings.isNotEmpty()) {
                            SeksiTopping(
                                toppings = availableToppings,
                                terpilih = state.selectedToppingIds,
                                onToggle = viewModel::toggleTopping
                            )
                        }

                        SeksiCatatan(
                            catatan = state.catatan,
                            onUbah = viewModel::ubahCatatan
                        )
                    }
                }
            }

            // Tombol mengambang, bertaut ke status bar (tidak ikut tergulir).
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                TombolIkonBundar(
                    ikon = Icons.AutoMirrored.Filled.ArrowBack,
                    keterangan = "Kembali",
                    onClick = onKembali
                )
                TombolIkonBundar(
                    ikon = Icons.Filled.Share,
                    keterangan = "Bagikan menu",
                    onClick = bagikanMenu
                )
            }
        }
    }
}

/** Foto menu selebar layar; tanpa foto = SukaTint dengan ikon. */
@Composable
private fun FotoPahlawan(url: String?, keterangan: String) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(TINGGI_FOTO)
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
                Icons.Filled.Restaurant,
                contentDescription = null,
                tint = SukaOrange,
                modifier = Modifier
                    .padding(bottom = TUMPUKAN_LEMBAR)
                    .size(64.dp)
            )
        }
        // Selubung terang tipis di tepi atas: ikon status bar (gelap) tetap
        // terbaca di atas foto yang gelap.
        Box(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .height(110.dp)
                .background(
                    Brush.verticalGradient(
                        listOf(Color.White.copy(alpha = 0.45f), Color.Transparent)
                    )
                )
        )
    }
}

@Composable
private fun SeksiInfo(
    item: MenuItemDto,
    isBestSeller: Boolean,
    jumlah: Int,
    onKurang: () -> Unit,
    onTambah: () -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
            text = item.name,
            fontFamily = LilitaOne,
            fontSize = 26.sp,
            lineHeight = 31.sp,
            color = SukaInk
        )

        if (isBestSeller) {
            Row(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(SukaBrown)
                    .padding(horizontal = 12.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Icon(
                    Icons.Filled.LocalFireDepartment,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(14.dp)
                )
                Text(
                    text = "Terlaris",
                    color = Color.White,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 12.sp
                )
            }
        }

        if (!item.description.isNullOrBlank()) {
            Text(
                text = item.description,
                style = MaterialTheme.typography.bodyMedium.copy(
                    color = SukaBody,
                    fontSize = 14.sp,
                    lineHeight = 21.sp,
                    fontWeight = FontWeight.Medium
                )
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 4.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = rupiah(item.price),
                fontFamily = LilitaOne,
                fontSize = 24.sp,
                color = SukaBrown,
                maxLines = 1
            )
            StepperJumlah(jumlah = jumlah, onKurang = onKurang, onTambah = onTambah)
        }
    }
}

/**
 * Stepper "- 1 +": minus lingkaran SukaTint berikon cokelat, plus lingkaran
 * SukaBrown berikon putih. Lingkaran 36dp, area sentuh 48dp.
 */
@Composable
private fun StepperJumlah(
    jumlah: Int,
    onKurang: () -> Unit,
    onTambah: () -> Unit
) {
    val bisaKurang = jumlah > 1
    val bisaTambah = jumlah < JUMLAH_MAKS_PER_ITEM
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(48.dp)
                .bounceClick(scaleDown = 0.88f, onClick = onKurang)
                .semantics { contentDescription = "Kurang" },
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(CircleShape)
                    .background(SukaTint),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.Remove,
                    contentDescription = null,
                    tint = SukaBrown,
                    modifier = Modifier
                        .size(18.dp)
                        .alpha(if (bisaKurang) 1f else 0.35f)
                )
            }
        }
        Text(
            text = jumlah.toString(),
            style = MaterialTheme.typography.titleMedium.copy(
                fontWeight = FontWeight.ExtraBold,
                color = SukaInk,
                fontSize = 17.sp
            ),
            textAlign = TextAlign.Center,
            modifier = Modifier.width(28.dp)
        )
        Box(
            modifier = Modifier
                .size(48.dp)
                .bounceClick(scaleDown = 0.88f, onClick = onTambah)
                .semantics { contentDescription = "Tambah" },
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .alpha(if (bisaTambah) 1f else 0.45f)
                    .bayanganHangat(elevasi = 3.dp, bentuk = CircleShape)
                    .clip(CircleShape)
                    .background(SukaBrown),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.Add,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(18.dp)
                )
            }
        }
    }
}

@Composable
private fun JudulSeksiDetail(judul: String, subjudul: String? = null, labelKanan: String? = null) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = judul,
                style = MaterialTheme.typography.titleMedium.copy(
                    fontWeight = FontWeight.ExtraBold,
                    color = SukaInk,
                    fontSize = 16.sp
                )
            )
            if (subjudul != null) {
                Text(
                    text = subjudul,
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = SukaMuted,
                        fontSize = 12.sp
                    )
                )
            }
        }
        if (labelKanan != null) {
            Text(
                text = labelKanan,
                color = SukaBrown,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                modifier = Modifier
                    .clip(CircleShape)
                    .background(SukaTint)
                    .padding(horizontal = 10.dp, vertical = 4.dp)
            )
        }
    }
}

@Composable
private fun SeksiTopping(
    toppings: List<MenuItemDto>,
    terpilih: Set<String>,
    onToggle: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        JudulSeksiDetail(
            judul = "Tambahan Topping",
            subjudul = "Pilih topping ekstra favoritmu",
            labelKanan = "Opsional"
        )
        Spacer(modifier = Modifier.height(4.dp))
        toppings.forEach { topping ->
            val isChecked = terpilih.contains(topping.id)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(if (isChecked) SukaTint else Color.Transparent)
                    .toggleable(
                        value = isChecked,
                        role = Role.Checkbox,
                        onValueChange = { onToggle(topping.id) }
                    )
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TandaCentangBundar(terpilih = isChecked)
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = topping.name,
                        style = MaterialTheme.typography.titleSmall.copy(
                            fontWeight = FontWeight.Bold,
                            color = SukaInk,
                            fontSize = 14.sp
                        )
                    )
                    if (!topping.description.isNullOrBlank()) {
                        Text(
                            text = topping.description,
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = SukaMuted,
                                fontSize = 12.sp
                            ),
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                Text(
                    text = "+${rupiah(topping.price)}",
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaBrown,
                        fontSize = 13.sp
                    )
                )
            }
        }
    }
}

/** Terpilih: lingkaran SukaBrown dengan centang putih; belum: cincin tipis. */
@Composable
private fun TandaCentangBundar(terpilih: Boolean) {
    Box(
        modifier = Modifier
            .size(24.dp)
            .clip(CircleShape)
            .then(
                if (terpilih) {
                    Modifier.background(SukaBrown)
                } else {
                    Modifier.border(1.5.dp, SukaMuted.copy(alpha = 0.45f), CircleShape)
                }
            ),
        contentAlignment = Alignment.Center
    ) {
        if (terpilih) {
            Icon(
                imageVector = Icons.Filled.Check,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(16.dp)
            )
        }
    }
}

@Composable
private fun SeksiCatatan(catatan: String, onUbah: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        JudulSeksiDetail(judul = "Catatan Tambahan")
        OutlinedTextField(
            value = catatan,
            onValueChange = onUbah,
            modifier = Modifier.fillMaxWidth(),
            placeholder = {
                Text(
                    "Contoh: Jangan terlalu pedas, saus garlic dipisah...",
                    fontSize = 13.sp,
                    color = SukaMuted
                )
            },
            supportingText = {
                Text(
                    "${catatan.length}/$PANJANG_MAKS_CATATAN karakter",
                    fontSize = 11.sp,
                    color = SukaMuted
                )
            },
            textStyle = MaterialTheme.typography.bodyMedium.copy(color = SukaInk, fontSize = 14.sp),
            shape = RoundedCornerShape(18.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedContainerColor = SukaTint,
                unfocusedContainerColor = SukaTint,
                focusedBorderColor = SukaBrown.copy(alpha = 0.35f),
                unfocusedBorderColor = Color.Transparent,
                cursorColor = SukaBrown
            ),
            maxLines = 3
        )
    }
}

/**
 * Baris tipis isi keranjang di atas tombol: "N item di keranjang • Rp X" dan
 * total bila item ini ikut ditambahkan. Seluruh baris bisa diketuk -> Keranjang.
 */
@Composable
private fun BarisIsiKeranjang(
    porsi: Int,
    subtotal: Long,
    totalDenganItemIni: Long,
    onLihat: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .clip(CircleShape)
            .background(SukaTint)
            .clickable(onClick = onLihat)
            .padding(horizontal = 16.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(
            Icons.Filled.ShoppingBag,
            contentDescription = null,
            tint = SukaBrown,
            modifier = Modifier.size(18.dp)
        )
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = "$porsi item di keranjang • ${rupiah(subtotal)}",
                color = SukaBrown,
                fontWeight = FontWeight.Bold,
                fontSize = 12.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = "Total dengan item ini: ${rupiah(totalDenganItemIni)}",
                color = SukaMuted,
                fontWeight = FontWeight.Medium,
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Row(
            horizontalArrangement = Arrangement.spacedBy(2.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "Lihat",
                color = SukaBrown,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 12.sp
            )
            Icon(
                Icons.AutoMirrored.Filled.ArrowForward,
                contentDescription = "Lihat Keranjang",
                tint = SukaBrown,
                modifier = Modifier.size(14.dp)
            )
        }
    }
}
