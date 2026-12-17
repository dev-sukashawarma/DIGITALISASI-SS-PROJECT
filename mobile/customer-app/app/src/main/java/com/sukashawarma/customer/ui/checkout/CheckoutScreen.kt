package com.sukashawarma.customer.ui.checkout

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.data.PilihanVoucher
import com.sukashawarma.customer.data.api.CartProblemDto
import com.sukashawarma.customer.data.api.VoucherCheckoutDto
import com.sukashawarma.customer.ui.components.BarisRingkasan
import com.sukashawarma.customer.ui.components.BilahAksiBawah
import com.sukashawarma.customer.ui.components.EmptyState
import com.sukashawarma.customer.ui.components.ErrorState
import com.sukashawarma.customer.ui.components.FotoMenu
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.JudulKartu
import com.sukashawarma.customer.ui.components.KartuPutih
import com.sukashawarma.customer.ui.components.KotakTotal
import com.sukashawarma.customer.ui.components.MemuatState
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.TombolUtamaPenuh
import com.sukashawarma.customer.ui.format.rupiah
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaGreen
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted
import com.sukashawarma.customer.ui.theme.SukaTint

@Composable
fun CheckoutScreen(
    viewModel: CheckoutViewModel,
    onKembali: () -> Unit,
    onBayar: () -> Unit,
    namaOutlet: String? = null,
    // Outlet tak bisa menerima pesanan sekarang. Default true = perilaku lama
    // untuk pemanggil yang belum diisi. `labelOutletTutup` = `labelStatusOutlet(outlet)`.
    outletBolehPesan: Boolean = true,
    labelOutletTutup: String? = null,
    fotoMenu: (menuItemId: String) -> String? = { null },
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    // Pelanggan bisa pergi (mis. membuka aplikasi lain untuk cek saldo) lalu
    // kembali ke layar ini dengan voucher yang sudah kedaluwarsa/habis kuota
    // di server. Validasi ulang saat resume supaya Bayar terkunci lagi kalau
    // memang sudah tak berlaku -- job lama otomatis dibatalkan di dalam
    // `validasi()`, jadi ini aman dobel-panggil dengan `init`.
    var pertamaResume by remember { mutableStateOf(true) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) {
        if (pertamaResume) {
            pertamaResume = false
        } else {
            viewModel.validasi()
        }
    }

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        topBar = {
            PageBrandHeader(
                judul = "Checkout",
                subjudul = "Periksa sebelum membayar",
                onKembali = onKembali
            )
        },
        bottomBar = {
            if (!state.keranjangKosong && !state.memuat && state.galat == null) {
                // Outlet tak bisa menerima pesanan sekarang -- ringkasan
                // tetap bisa dilihat, hanya "Bayar Sekarang" yang dikunci.
                BilahAksiBawah(
                    catatan = if (!outletBolehPesan) {
                        labelOutletTutup ?: "Outlet sedang tidak menerima pesanan."
                    } else {
                        null
                    }
                ) {
                    val bolehBayar = state.bolehLanjut && outletBolehPesan
                    TombolUtamaPenuh(
                        teks = when {
                            !outletBolehPesan -> "Outlet Tutup"
                            state.bolehLanjut -> "Bayar Sekarang"
                            else -> "Periksa Pesanan"
                        },
                        nilai = state.total?.takeIf { bolehBayar }?.let { rupiah(it) },
                        aktif = bolehBayar,
                        ikonDepan = Icons.Filled.Lock,
                        onClick = onBayar
                    )
                }
            }
        }
    ) { padding ->
        Column(modifier = Modifier.padding(padding).fillMaxSize()) {
            when {
                state.keranjangKosong -> EmptyState(
                    judul = "Keranjang masih kosong",
                    penjelasan = "Pilih menu dari katalog untuk mulai memesan."
                )

                state.memuat -> MemuatState()

                state.galat != null -> ErrorState(
                    error = state.galat!!,
                    onCobaLagi = viewModel::validasi
                )

                else -> IsiCheckout(
                    state = state,
                    viewModel = viewModel,
                    namaOutlet = namaOutlet,
                    fotoMenu = fotoMenu
                )
            }
        }
    }
}

@Composable
private fun IsiCheckout(
    state: CheckoutState,
    viewModel: CheckoutViewModel,
    namaOutlet: String?,
    fotoMenu: (menuItemId: String) -> String?
) {
    var tampilkanPemilihVoucher by remember { mutableStateOf(false) }

    if (tampilkanPemilihVoucher) {
        PemilihVoucherSheet(
            muatDaftar = viewModel::daftarVoucher,
            onPilih = { pilihan ->
                viewModel.pasangVoucher(pilihan)
                tampilkanPemilihVoucher = false
            },
            onTutup = { tampilkanPemilihVoucher = false }
        )
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Ambil di outlet + waktu pengambilan
        item(key = "pickup") {
            KartuPutih {
                JudulKartu("Ambil di Outlet")
                Spacer(modifier = Modifier.height(12.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IkonBulatLembut(ikon = Icons.Filled.Storefront, ukuran = 44.dp)
                    Column(modifier = Modifier.weight(1f)) {
                        // Nama outlet wajib terlihat sebelum bayar: pelanggan memilih dari
                        // puluhan outlet dan salah outlet berarti datang ke tempat yang salah.
                        Text(
                            text = namaOutlet ?: "Outlet pilihanmu",
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontWeight = FontWeight.ExtraBold,
                                color = SukaInk,
                                fontSize = 15.sp
                            )
                        )
                        Text(
                            text = "Ambil sendiri, tanpa biaya antar",
                            style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
                // Satu-satunya pilihan waktu saat ini; ditampilkan sebagai
                // pilihan terpilih supaya jelas kapan pesanan disiapkan.
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(SukaTint)
                        .border(1.5.dp, SukaBrown, RoundedCornerShape(14.dp))
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.Filled.Schedule, contentDescription = null, tint = SukaBrown, modifier = Modifier.size(20.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Secepatnya",
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontWeight = FontWeight.ExtraBold,
                                color = SukaInk,
                                fontSize = 14.sp
                            )
                        )
                        Text(
                            text = "Disiapkan begitu pembayaran terkonfirmasi",
                            style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp)
                        )
                    }
                    Icon(Icons.Filled.CheckCircle, contentDescription = "Terpilih", tint = SukaBrown, modifier = Modifier.size(20.dp))
                }
            }
        }

        // 2. Pesan penolakan jika ada
        state.pesanPenolakan?.let { pesan ->
            item(key = "penolakan") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color(0xFFFEE2E2))
                        .border(1.dp, Color(0xFFFCA5A5), RoundedCornerShape(16.dp))
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(Icons.Filled.Warning, contentDescription = null, tint = Color(0xFFDC2626), modifier = Modifier.size(18.dp))
                    Text(pesan, style = MaterialTheme.typography.bodySmall.copy(color = Color(0xFF991B1B), fontSize = 13.sp))
                }
            }
        }

        // 3. Masalah keranjang -- pakai index agar aman walau gateway lama mengirim duplikat menuItemId
        itemsIndexed(state.masalah, key = { idx, it -> "${it.menuItemId}_${it.jenis}_$idx" }) { _, masalah ->
            KartuMasalah(masalah = masalah, onPerbaiki = { viewModel.perbaiki(masalah) })
        }

        if (state.masalah.size > 1) {
            item(key = "perbaiki-semua") {
                OutlinedButton(
                    onClick = viewModel::perbaikiSemua,
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = CircleShape,
                    border = BorderStroke(1.5.dp, SukaBrown)
                ) {
                    Text("Perbaiki semuanya", color = SukaBrown, fontWeight = FontWeight.Bold)
                }
            }
        }

        // 4. Rincian pesanan
        item(key = "rincian") {
            KartuPutih {
                JudulKartu("Rincian Pesanan")
                Spacer(modifier = Modifier.height(4.dp))
                state.baris.forEach { baris ->
                    BarisRincian(
                        nama = baris.nama,
                        jumlah = baris.jumlah,
                        catatan = baris.catatan,
                        harga = rupiah(baris.hargaSatuan * baris.jumlah),
                        fotoUrl = fotoMenu(baris.menuItemId),
                        toppings = baris.toppings.map { it.nama to rupiah(it.hargaSatuan * baris.jumlah) }
                    )
                }

                // Item gratis dari voucher. Tanpa tombol ubah jumlah atau
                // hapus -- pelanggan tidak "memesan" item ini, voucher yang
                // memberikannya.
                state.blokVoucher?.itemGratis?.forEach { gratis ->
                    BarisRincian(
                        nama = gratis.name,
                        jumlah = gratis.quantity,
                        catatan = null,
                        harga = null,
                        fotoUrl = fotoMenu(gratis.menuItemId),
                        toppings = emptyList()
                    )
                }
            }
        }

        // 5. Voucher
        item(key = "voucher") {
            KartuPutih(padding = 14.dp) {
                BarisVoucher(
                    voucher = state.voucher,
                    blokVoucher = state.blokVoucher,
                    // M2: alasan kunci voucher DISEMBUNYIKAN kalau Bayar
                    // sudah terkunci oleh sebab lain (keranjang berubah,
                    // outlet tutup, dst -- `state.alasan`/`state.masalah`).
                    // Tanpa ini, pelanggan membaca "Lepas voucher untuk
                    // melanjutkan" padahal melepas voucher TIDAK akan
                    // membuka tombol Bayar -- `bolehLanjut` masih terkunci
                    // oleh `alasan`/`masalah` yang sama sekali lain.
                    tampilkanAlasanKunci = tampilkanAlasanKunciVoucher(state),
                    onBuka = { tampilkanPemilihVoucher = true },
                    onLepas = viewModel::lepasVoucher
                )
            }
        }

        // 6. Metode pembayaran
        item(key = "metode") {
            KartuPutih {
                JudulKartu("Metode Pembayaran")
                Spacer(modifier = Modifier.height(12.dp))
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(SukaTint)
                        .border(1.5.dp, SukaBrown, RoundedCornerShape(14.dp))
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(SukaBrown),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Filled.QrCode2, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "QRIS",
                            style = MaterialTheme.typography.titleSmall.copy(
                                fontWeight = FontWeight.ExtraBold,
                                color = SukaInk,
                                fontSize = 14.sp
                            )
                        )
                        Text(
                            text = "Semua e-wallet & m-banking, terverifikasi otomatis",
                            style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp)
                        )
                    }
                    TandaRadio(terpilih = true)
                }
            }
        }

        // 7. Ringkasan pembayaran
        item(key = "ringkasan") {
            KartuPutih {
                JudulKartu("Ringkasan Pembayaran")
                Spacer(modifier = Modifier.height(12.dp))
                state.subtotal?.let {
                    BarisRingkasan(label = "Subtotal", nilai = rupiah(it))
                    Spacer(modifier = Modifier.height(8.dp))
                }
                state.potongan?.takeIf { it > 0 }?.let {
                    BarisRingkasan(
                        label = labelPotonganVoucher(state.blokVoucher),
                        nilai = "- ${rupiah(it)}",
                        warnaNilai = SukaGreen,
                        warnaLabel = SukaGreen
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                }
                BarisRingkasan(label = "Biaya layanan & pengambilan", nilai = "GRATIS", warnaNilai = SukaGreen)
                state.total?.let {
                    Spacer(modifier = Modifier.height(12.dp))
                    KotakTotal(label = "Total Bayar", nilai = rupiah(it))
                }
            }
        }
    }
}

/** Satu baris di kartu Rincian Pesanan. [harga] null = item gratis voucher. */
@Composable
private fun BarisRincian(
    nama: String,
    jumlah: Int,
    catatan: String?,
    harga: String?,
    fotoUrl: String?,
    toppings: List<Pair<String, String>>
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        FotoMenu(url = fotoUrl, keterangan = nama, modifier = Modifier.size(52.dp), bentuk = RoundedCornerShape(14.dp))
        Column(modifier = Modifier.weight(1f)) {
            Row(verticalAlignment = Alignment.Top) {
                Text(
                    text = "${jumlah}× $nama",
                    style = MaterialTheme.typography.bodyMedium.copy(
                        fontWeight = FontWeight.Bold,
                        color = SukaInk,
                        fontSize = 14.sp
                    ),
                    modifier = Modifier.weight(1f)
                )
                Spacer(modifier = Modifier.width(8.dp))
                if (harga != null) {
                    Text(
                        text = harga,
                        style = MaterialTheme.typography.bodyMedium.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = SukaInk,
                            fontSize = 14.sp
                        )
                    )
                } else {
                    Text(
                        text = "Gratis",
                        style = MaterialTheme.typography.labelSmall.copy(
                            fontWeight = FontWeight.ExtraBold,
                            color = SukaGreen,
                            fontSize = 11.sp
                        ),
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(SukaGreen.copy(alpha = 0.12f))
                            .padding(horizontal = 10.dp, vertical = 3.dp)
                    )
                }
            }
            if (!catatan.isNullOrBlank()) {
                Text(
                    text = "\"$catatan\"",
                    style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp)
                )
            }
            toppings.forEach { (namaTopping, hargaTopping) ->
                Row(modifier = Modifier.fillMaxWidth().padding(top = 2.dp)) {
                    Text(
                        text = "+ $namaTopping",
                        style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp),
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = hargaTopping,
                        style = MaterialTheme.typography.bodySmall.copy(color = SukaMuted, fontSize = 12.sp)
                    )
                }
            }
        }
    }
}

/** Lingkaran radio: cincin cokelat dengan titik di tengah saat terpilih. */
@Composable
private fun TandaRadio(terpilih: Boolean) {
    Box(
        modifier = Modifier
            .size(22.dp)
            .clip(CircleShape)
            .border(2.dp, if (terpilih) SukaBrown else SukaBorder, CircleShape),
        contentAlignment = Alignment.Center
    ) {
        if (terpilih) {
            Box(
                modifier = Modifier
                    .size(11.dp)
                    .clip(CircleShape)
                    .background(SukaBrown)
            )
        }
    }
}

/**
 * Baris "Pakai voucher" di kartu Voucher.
 *
 * Tiga keadaan: belum ada voucher (ketuk untuk membuka lembar pemilihan),
 * voucher terpasang & berlaku (nama + tombol Lepas), atau voucher terpasang
 * tapi terkunci (nama + tombol Lepas + alasan berwarna merah di bawahnya).
 * Voucher yang terkunci TIDAK dilepas otomatis -- pelanggan yang menekan
 * Lepas.
 */
@Composable
private fun BarisVoucher(
    voucher: PilihanVoucher?,
    blokVoucher: VoucherCheckoutDto?,
    // M2: false ketika Bayar sudah terkunci oleh `state.alasan`/`state.masalah`
    // -- alasan kunci voucher lalu disembunyikan (tidak dihitung sama sekali)
    // supaya pelanggan tidak diberi tahu "lepas voucher" sebagai jalan keluar
    // yang sebenarnya tidak membuka apa pun.
    tampilkanAlasanKunci: Boolean = true,
    onBuka: () -> Unit,
    onLepas: () -> Unit
) {
    val alasanKunci = if (tampilkanAlasanKunci) alasanKunciVoucher(voucher, blokVoucher) else null

    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .clip(RoundedCornerShape(14.dp))
                .let { if (voucher == null) it.clickable(onClick = onBuka) else it },
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IkonBulatLembut(ikon = Icons.Filled.LocalOffer, ukuran = 40.dp)
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    // Nama gateway menang: voucher yang dipasang lewat kode
                    // manual disimpan dengan `nama = kode` (huruf besar mentah)
                    // sampai gateway membalas nama sebenarnya di `blokVoucher`.
                    text = blokVoucher?.nama ?: voucher?.nama ?: "Pakai voucher",
                    style = MaterialTheme.typography.titleSmall.copy(
                        fontWeight = FontWeight.ExtraBold,
                        color = SukaInk,
                        fontSize = 14.sp
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = if (voucher == null) "Pilih voucher atau masukkan kode" else "Voucher terpasang",
                    style = MaterialTheme.typography.bodySmall.copy(
                        color = if (voucher == null) SukaMuted else SukaGreen,
                        fontSize = 12.sp
                    )
                )
            }

            if (voucher == null) {
                Icon(
                    Icons.Filled.ChevronRight,
                    contentDescription = null,
                    tint = SukaMuted,
                    modifier = Modifier.size(22.dp)
                )
            } else {
                TextButton(onClick = onLepas) {
                    Text("Lepas", color = SukaBrown, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
                }
            }
        }

        if (alasanKunci != null) {
            Text(
                text = alasanKunci,
                style = MaterialTheme.typography.bodySmall.copy(
                    color = Color(0xFFDC2626),
                    fontSize = 12.sp
                ),
                modifier = Modifier.padding(start = 52.dp, top = 4.dp)
            )
        }
    }
}

@Composable
private fun KartuMasalah(masalah: CartProblemDto, onPerbaiki: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xFFFEF3C7))
            .border(1.dp, Color(0xFFFCD34D), RoundedCornerShape(16.dp))
            .padding(start = 14.dp, end = 8.dp, top = 10.dp, bottom = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            pesanUntukMasalah(masalah),
            style = MaterialTheme.typography.bodySmall.copy(color = Color(0xFF92400E), fontSize = 13.sp),
            modifier = Modifier.weight(1f)
        )
        OutlinedButton(
            onClick = onPerbaiki,
            shape = CircleShape,
            border = BorderStroke(1.5.dp, SukaBrown),
            colors = ButtonDefaults.outlinedButtonColors(contentColor = SukaBrown)
        ) {
            Text(labelTindakan(masalah), fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }
}
