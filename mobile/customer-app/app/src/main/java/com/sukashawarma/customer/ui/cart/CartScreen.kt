package com.sukashawarma.customer.ui.cart

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.data.CartLine
import com.sukashawarma.customer.ui.components.BarisRingkasan
import com.sukashawarma.customer.ui.components.BilahAksiBawah
import com.sukashawarma.customer.ui.components.FotoMenu
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.JudulKartu
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.KotakTotal
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.components.masukBertahap
import com.sukashawarma.customer.ui.format.rupiah
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

/**
 * Keranjang (Redesign v2, Des 2026): kartu item berfoto dengan stepper dan
 * tombol hapus, kartu ringkasan dengan kotak total, dan satu tombol pil
 * selebar layar "Lanjut Pembayaran • Rp…" di bilah bawah.
 *
 * [fotoMenu] memetakan `menuItemId` ke URL foto dari katalog outlet aktif;
 * `CartLine` sendiri tidak menyimpan foto. Null = ikon pengganti.
 */
@Composable
fun CartScreen(
    viewModel: CartViewModel,
    onKembali: () -> Unit,
    onLanjutBayar: () -> Unit,
    namaOutlet: String? = null,
    // Outlet tak bisa menerima pesanan sekarang. Default true = perilaku lama
    // untuk pemanggil yang belum diisi. `labelOutletTutup` = `labelStatusOutlet(outlet)`.
    outletBolehPesan: Boolean = true,
    labelOutletTutup: String? = null,
    fotoMenu: (menuItemId: String) -> String? = { null },
    onTambahMenu: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        topBar = {
            PageBrandHeader(
                judul = "Keranjang",
                subjudul = if (state.porsi > 0) "${state.porsi} item dipilih" else null,
                onKembali = onKembali
            )
        },
        bottomBar = {
            if (state.baris.isNotEmpty()) {
                // Outlet tak bisa menerima pesanan sekarang -- keranjang tetap
                // bisa dilihat, hanya "Lanjut Pembayaran" yang dikunci.
                BilahAksiBawah(
                    catatan = if (!outletBolehPesan) {
                        labelOutletTutup ?: "Outlet sedang tidak menerima pesanan."
                    } else {
                        null
                    }
                ) {
                    TombolUtamaPenuh(
                        teks = "Lanjut Pembayaran",
                        nilai = rupiah(state.subtotal),
                        aktif = outletBolehPesan,
                        onClick = onLanjutBayar
                    )
                }
            }
        }
    ) { padding ->
        if (state.baris.isEmpty()) {
            KeranjangKosong(
                onTambahMenu = onTambahMenu,
                modifier = Modifier
                    .padding(padding)
                    .fillMaxSize()
            )
            return@Scaffold
        }

        LazyColumn(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            item(key = "pickup") {
                KartuAmbilDiOutlet(namaOutlet = namaOutlet)
            }

            item(key = "judul-item") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 4.dp, top = 6.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Pesananmu",
                        style = MaterialTheme.typography.titleMedium.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = SukaInk,
                            fontSize = 18.sp
                        )
                    )
                    if (onTambahMenu != null) {
                        Row(
                            modifier = Modifier
                                .heightIn(min = 48.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .bounceClick(scaleDown = 0.95f, onClick = onTambahMenu)
                                .padding(horizontal = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Icon(
                                Icons.Filled.Add,
                                contentDescription = null,
                                tint = SukaBrown,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Tambah Menu",
                                style = MaterialTheme.typography.labelLarge.copy(
                                    fontWeight = FontWeight.Bold,
                                    color = SukaBrown,
                                    fontSize = 13.sp
                                )
                            )
                        }
                    }
                }
            }

            itemsIndexed(
                state.baris,
                key = { index, b -> "${index}_${b.menuItemId}_${b.catatan}_${b.toppings.size}" }
            ) { index, baris ->
                KartuItemKeranjang(
                    baris = baris,
                    fotoUrl = fotoMenu(baris.menuItemId),
                    onKurang = { viewModel.ubahJumlah(index, -1) },
                    onTambah = { viewModel.ubahJumlah(index, 1) },
                    onHapus = { viewModel.hapus(index) },
                    onHapusTopping = { toppingId -> viewModel.hapusTopping(index, toppingId) },
                    modifier = Modifier.masukBertahap(index)
                )
            }

            item(key = "ringkasan") {
                KartuPutih(modifier = Modifier.padding(top = 4.dp)) {
                    JudulKartu("Ringkasan Pembayaran")
                    Spacer(modifier = Modifier.height(12.dp))
                    BarisRingkasan(label = "Subtotal (${state.porsi} item)", nilai = rupiah(state.subtotal))
                    Spacer(modifier = Modifier.height(8.dp))
                    BarisRingkasan(label = "Biaya pengambilan", nilai = "GRATIS", warnaNilai = SukaGreen)
                    Spacer(modifier = Modifier.height(12.dp))
                    KotakTotal(label = "Total", nilai = rupiah(state.subtotal))
                    Spacer(modifier = Modifier.height(12.dp))
                    // Voucher dipasang di Checkout (gateway yang memvalidasi);
                    // baris ini hanya memberi tahu supaya pelanggan tak mencari.
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            Icons.Filled.LocalOffer,
                            contentDescription = null,
                            tint = SukaBrown,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "Punya voucher? Pasang di langkah berikutnya.",
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = SukaMuted,
                                fontSize = 12.sp
                            )
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun KartuAmbilDiOutlet(namaOutlet: String?) {
    KartuPutih(padding = 14.dp) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IkonBulatLembut(ikon = Icons.Filled.Storefront, ukuran = 44.dp)
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Ambil sendiri di",
                    style = MaterialTheme.typography.labelSmall.copy(color = SukaMuted, fontSize = 12.sp)
                )
                // Nama outlet wajib terlihat sebelum bayar: pelanggan memilih dari
                // puluhan outlet dan salah outlet berarti datang ke tempat yang salah.
                Text(
                    text = namaOutlet ?: "Outlet pilihanmu",
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaInk,
                        fontSize = 15.sp
                    ),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "Siap diambil tanpa antre",
                    style = MaterialTheme.typography.bodySmall.copy(color = SukaGreen, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                )
            }
        }
    }
}

@Composable
private fun KartuItemKeranjang(
    baris: CartLine,
    fotoUrl: String?,
    onKurang: () -> Unit,
    onTambah: () -> Unit,
    onHapus: () -> Unit,
    onHapusTopping: (toppingMenuItemId: String) -> Unit,
    modifier: Modifier = Modifier
) {
    val totalBaris = (baris.hargaSatuan + baris.toppings.sumOf { it.hargaSatuan }) * baris.jumlah

    KartuPutih(modifier = modifier, padding = 12.dp) {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            FotoMenu(
                url = fotoUrl,
                keterangan = baris.nama,
                modifier = Modifier.size(84.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.Top) {
                    Text(
                        text = baris.nama,
                        style = MaterialTheme.typography.titleSmall.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = SukaInk,
                            fontSize = 15.sp,
                            lineHeight = 19.sp
                        ),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier
                            .weight(1f)
                            .padding(top = 2.dp)
                    )
                    // Hapus seluruh baris -- tak perlu menekan "-" berkali-kali.
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .bounceClick(scaleDown = 0.88f, onClick = onHapus)
                            .semantics { contentDescription = "Hapus ${baris.nama}" },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            Icons.Filled.DeleteOutline,
                            contentDescription = null,
                            tint = SukaMuted,
                            modifier = Modifier.size(20.dp)
                        )
                    }
                }
                if (!baris.catatan.isNullOrBlank()) {
                    Text(
                        text = "\"${baris.catatan}\"",
                        style = MaterialTheme.typography.bodySmall.copy(
                            color = SukaMuted,
                            fontSize = 12.sp,
                            fontStyle = FontStyle.Italic
                        ),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Text(
                    text = "${rupiah(baris.hargaSatuan)} / porsi",
                    style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp)
                )
            }
        }

        if (baris.toppings.isNotEmpty()) {
            Spacer(modifier = Modifier.height(10.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(SukaTint.copy(alpha = 0.6f))
                    .padding(start = 12.dp, end = 4.dp, top = 2.dp, bottom = 2.dp)
            ) {
                baris.toppings.forEach { topping ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "+ ${topping.nama}",
                            style = MaterialTheme.typography.bodySmall.copy(
                                fontWeight = FontWeight.SemiBold,
                                color = SukaInk,
                                fontSize = 12.sp
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            text = rupiah(topping.hargaSatuan * baris.jumlah),
                            style = MaterialTheme.typography.bodySmall.copy(
                                color = SukaBrown,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp
                            )
                        )
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .bounceClick(scaleDown = 0.85f) { onHapusTopping(topping.menuItemId) }
                                .semantics { contentDescription = "Hapus topping ${topping.nama}" },
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                Icons.Filled.Close,
                                contentDescription = null,
                                tint = SukaMuted,
                                modifier = Modifier.size(15.dp)
                            )
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))
        HorizontalDivider(color = SukaBorder.copy(alpha = 0.5f))
        Spacer(modifier = Modifier.height(8.dp))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = rupiah(totalBaris),
                fontFamily = LilitaOne,
                fontSize = 18.sp,
                color = SukaBrown,
                maxLines = 1
            )
            StepperJumlah(
                jumlah = baris.jumlah,
                nama = baris.nama,
                onKurang = onKurang,
                onTambah = onTambah
            )
        }
    }
}

/** Stepper "- 1 +": minus putih bergaris, plus cokelat. */
@Composable
private fun StepperJumlah(
    jumlah: Int,
    nama: String,
    onKurang: () -> Unit,
    onTambah: () -> Unit
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Box(
            modifier = Modifier
                .size(44.dp)
                .bounceClick(scaleDown = 0.88f, onClick = onKurang)
                .semantics {
                    contentDescription = if (jumlah <= 1) "Hapus $nama" else "Kurangi $nama"
                },
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .clip(CircleShape)
                    .background(Color.White)
                    .border(1.dp, SukaBorder, CircleShape),
                contentAlignment = Alignment.Center
            ) {
                // Selalu "−" (di jumlah 1 tetap menghapus baris): tombol hapus
                // sudah ada di pojok kartu, dua ikon tempat sampah membingungkan.
                Icon(
                    imageVector = Icons.Filled.Remove,
                    contentDescription = null,
                    tint = SukaInk,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
        Text(
            text = jumlah.toString(),
            style = MaterialTheme.typography.titleSmall.copy(
                fontWeight = FontWeight.ExtraBold,
                color = SukaInk,
                fontSize = 15.sp
            ),
            textAlign = TextAlign.Center,
            modifier = Modifier.width(24.dp)
        )
        Box(
            modifier = Modifier
                .size(44.dp)
                .bounceClick(scaleDown = 0.88f, onClick = onTambah)
                .semantics { contentDescription = "Tambah $nama" },
            contentAlignment = Alignment.Center
        ) {
            Box(
                modifier = Modifier
                    .size(32.dp)
                    .bayanganHangat(elevasi = 3.dp, bentuk = CircleShape)
                    .clip(CircleShape)
                    .background(SukaBrown),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.Add,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}

@Composable
private fun KeranjangKosong(onTambahMenu: (() -> Unit)?, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier.padding(32.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            modifier = Modifier
                .size(112.dp)
                .bayanganHangat(elevasi = 8.dp, bentuk = CircleShape)
                .clip(CircleShape)
                .background(Color.White),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                Icons.Filled.ShoppingBag,
                contentDescription = null,
                tint = SukaBrown,
                modifier = Modifier.size(48.dp)
            )
        }
        Spacer(modifier = Modifier.height(20.dp))
        Text(
            text = "Keranjang masih kosong",
            style = MaterialTheme.typography.titleLarge.copy(
                fontWeight = FontWeight.ExtraBold,
                color = SukaInk,
                fontSize = 20.sp
            ),
            textAlign = TextAlign.Center
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "Pilih shawarma favoritmu dari menu untuk mulai memesan.",
            style = MaterialTheme.typography.bodyMedium.copy(color = SukaMuted, fontSize = 14.sp),
            textAlign = TextAlign.Center
        )
        if (onTambahMenu != null) {
            Spacer(modifier = Modifier.height(24.dp))
            TombolUtamaPenuh(
                teks = "Lihat Menu",
                onClick = onTambahMenu,
                modifier = Modifier.width(220.dp)
            )
        }
    }
}
