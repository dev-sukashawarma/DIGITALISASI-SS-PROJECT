package com.sukashawarma.customer.ui.home

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.windowInsetsTopHeight
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.data.BannerDilihatStore
import com.sukashawarma.customer.data.api.BannerDto
import com.sukashawarma.customer.data.api.MenuItemDto
import com.sukashawarma.customer.data.api.OutletDto
import com.sukashawarma.customer.ui.components.BannerCarousel
import com.sukashawarma.customer.ui.components.EmptyState
import com.sukashawarma.customer.ui.components.RASIO_BANNER
import com.sukashawarma.customer.ui.components.ErrorState
import com.sukashawarma.customer.ui.components.FotoMenu
import com.sukashawarma.customer.ui.components.HomeBrandHeader
import com.sukashawarma.customer.ui.components.JARAK_BAWAH_BILAH_KERANJANG
import com.sukashawarma.customer.ui.components.JudulSeksi
import com.sukashawarma.customer.ui.components.KartuMenuTegak
import com.sukashawarma.customer.ui.components.KategoriBulat
import com.sukashawarma.customer.ui.components.KolomCariBeranda
import com.sukashawarma.customer.ui.components.PerluPilihOutletState
import com.sukashawarma.customer.ui.components.PromoPopupDialog
import com.sukashawarma.customer.ui.components.RangkaBeranda
import com.sukashawarma.customer.ui.components.bayanganHangat
import com.sukashawarma.customer.ui.components.bounceClick
import com.sukashawarma.customer.ui.components.masukBertahap
import com.sukashawarma.customer.ui.config.LocalConfigApp
import com.sukashawarma.customer.ui.menu.CatalogViewModel
import com.sukashawarma.customer.ui.menu.KategoriMenu
import com.sukashawarma.customer.ui.menu.kelompokkanPerKategori
import com.sukashawarma.customer.ui.theme.LilitaOne
import com.sukashawarma.customer.ui.theme.PlusJakartaSans
import com.sukashawarma.customer.ui.theme.SukaBorder
import com.sukashawarma.customer.ui.theme.SukaBrown
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaOrange
import com.sukashawarma.customer.ui.theme.SukaTint

/**
 * Jarak TAMBAHAN di atas judul seksi (di luar jarak 16dp antar-item), supaya
 * judul menempel ke kartunya sendiri, bukan melayang di antara dua seksi.
 */
private val JARAK_ATAS_SEKSI = 12.dp

/** Jumlah rel kategori di bawah Menu Terlaris; sisanya ada di tab Menu. */
private const val JUMLAH_REL_KATEGORI = 3

/** Batas kartu per rel kategori, supaya Beranda tetap ringan digulir. */
private const val KARTU_PER_REL = 8

@Composable
fun HomeScreen(
    viewModel: CatalogViewModel,
    onGantiOutlet: () -> Unit,
    onBukaMenu: () -> Unit,
    onBukaKategori: (kunciKategori: String) -> Unit,
    onPilihItem: (MenuItemDto) -> Unit,
    onTambahItem: (MenuItemDto) -> Unit = onPilihItem,
    onBukaNotifikasi: () -> Unit = {},
    onBukaVoucher: () -> Unit = {},
    unreadCount: Int = 0,
    sapaan: String = SAPAAN_TAMU,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    // Ke mana ketukan banner (carousel maupun popup) membawa pelanggan.
    // Menu tujuan yang tidak ada di katalog outlet ini jatuh ke onBukaMenu(),
    // bukan diam saja -- ketukan yang tidak melakukan apa pun terbaca
    // sebagai aplikasi rusak.
    fun bukaTujuan(tujuan: TujuanBanner) {
        when (tujuan) {
            is TujuanBanner.TidakAda -> Unit
            is TujuanBanner.Menu -> onBukaMenu()
            is TujuanBanner.Item -> state.semuaItem
                .firstOrNull { it.id == tujuan.menuItemId }
                ?.let(onPilihItem)
                ?: onBukaMenu()
        }
    }

    val konteks = LocalContext.current
    val dilihatStore = remember { BannerDilihatStore(konteks) }
    var sudahDilihat by remember { mutableStateOf(dilihatStore.sudahDilihat()) }

    // Dialog Promo Popup muncul saat tiba di Beranda (sebelum berinteraksi lebih jauh),
    // sekali per banner per pelanggan (keputusan owner K3).
    val popup = state.bannerPopup
    if (popupBolehTampil(popup?.id, sudahDilihat) && popup != null &&
        state.outlet?.isActive == true && !state.memuat && state.galat == null &&
        !state.perluPilihOutlet && !state.tidakAdaOutlet
    ) {
        PromoPopupDialog(
            imageUrl = popup.gambarUrl,
            badgeText = popup.badge,
            judul = popup.judul,
            subjudul = popup.subjudul,
            teksTombol = popup.teksTombol,
            onDismiss = {
                dilihatStore.tandai(popup.id)
                sudahDilihat = dilihatStore.sudahDilihat()
            },
            onKlaimPromo = {
                dilihatStore.tandai(popup.id)
                sudahDilihat = dilihatStore.sudahDilihat()
                bukaTujuan(tujuanBanner(popup.aksi, popup.targetMenuItemId))
            }
        )
    }

    // Header memberi jarak status bar sendiri dan Scaffold induk
    // (AppNavigation) sudah memberi jarak navigation bar. Keadaan tanpa
    // header (memuat, galat, dst.) tetap diberi jarak status bar.
    val tampilHeader = !state.memuat && !state.tidakAdaOutlet && !state.perluPilihOutlet &&
        state.galat == null && state.outlet?.isActive == true
    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        contentWindowInsets = WindowInsets(0, 0, 0, 0)
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .then(if (tampilHeader) Modifier else Modifier.statusBarsPadding())
                .fillMaxSize()
        ) {
            when {
                state.memuat -> RangkaBeranda()

                state.tidakAdaOutlet -> EmptyState(
                    judul = "Belum ada outlet",
                    penjelasan = "Pemesanan lewat aplikasi belum dibuka di outlet mana pun. Coba lagi nanti."
                )

                state.perluPilihOutlet -> PerluPilihOutletState(onPilihOutlet = onGantiOutlet)

                state.galat != null -> ErrorState(
                    error = state.galat!!,
                    onCobaLagi = viewModel::muat
                )

                state.outlet != null && !state.outlet!!.isActive -> OutletClosedScreen(
                    namaOutlet = state.outlet!!.name,
                    pesanStatus = state.outlet!!.pesanStatus,
                    onGantiOutlet = onGantiOutlet
                )

                else -> {
                    val kurasiTerlaris = LocalConfigApp.current.menuTerlarisIds
                    val bestSellerItems = remember(state.semuaItem, kurasiTerlaris) {
                        pilihMenuTerlaris(state.semuaItem, kurasiTerlaris)
                    }
                    // Sengaja dari semuaItem, bukan state.kategori: yang kedua
                    // ikut tersaring kata kunci pencarian di tab Menu.
                    val kategori = remember(state.semuaItem) {
                        kelompokkanPerKategori(state.semuaItem)
                    }

                    Box(modifier = Modifier.fillMaxSize()) {
                    HomeContentList(
                        outlet = state.outlet,
                        sapaan = sapaan,
                        outletOtomatis = state.outletOtomatis,
                        keranjangDikosongkan = state.keranjangDikosongkan,
                        onTutupSpandukKeranjang = viewModel::akuiKeranjangDikosongkan,
                        bannerCarousel = state.bannerCarousel,
                        bestSellerItems = bestSellerItems,
                        kategori = kategori,
                        onGantiOutlet = onGantiOutlet,
                        onBukaMenu = onBukaMenu,
                        onBukaKategori = onBukaKategori,
                        onPilihItem = onPilihItem,
                        onTambahItem = onTambahItem,
                        onKetukBanner = { banner -> bukaTujuan(tujuanBanner(banner.aksi, banner.targetMenuItemId)) },
                        onBukaNotifikasi = onBukaNotifikasi,
                        onBukaVoucher = onBukaVoucher,
                        unreadCount = unreadCount
                    )
                    // Header ikut tergulir; pita krem di balik status bar
                    // menjaga jam & ikon tetap terbaca di atas foto menu.
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .windowInsetsTopHeight(WindowInsets.statusBars)
                            .background(SukaCream.copy(alpha = 0.97f))
                    )
                    }
                }
            }
        }
    }
}

/** Sapaan untuk pelanggan yang belum masuk. */
const val SAPAAN_TAMU = "Hai, Pencinta Shawarma!"

/** "Hai, Rizky!" dari nama sesi; tamu/nama kosong memakai [SAPAAN_TAMU]. */
fun sapaanPelanggan(nama: String?): String {
    val depan = nama?.trim()?.split(Regex("\\s+"))?.firstOrNull()?.takeIf { it.isNotBlank() }
        ?: return SAPAAN_TAMU
    return "Hai, ${depan.lowercase().replaceFirstChar { it.uppercase() }}!"
}

/** Kunci kategori yang dipakai lintas layar (Beranda → Menu). */
val KategoriMenu.kunci: String get() = id ?: nama

@Composable
private fun HomeContentList(
    outlet: OutletDto?,
    sapaan: String,
    outletOtomatis: Boolean,
    keranjangDikosongkan: Boolean,
    onTutupSpandukKeranjang: () -> Unit,
    bannerCarousel: List<BannerDto>,
    bestSellerItems: List<MenuItemDto>,
    kategori: List<KategoriMenu>,
    onGantiOutlet: () -> Unit,
    onBukaMenu: () -> Unit,
    onBukaKategori: (String) -> Unit,
    onPilihItem: (MenuItemDto) -> Unit,
    onTambahItem: (MenuItemDto) -> Unit,
    onKetukBanner: (BannerDto) -> Unit,
    onBukaNotifikasi: () -> Unit,
    onBukaVoucher: () -> Unit,
    unreadCount: Int,
    modifier: Modifier = Modifier
) {
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(16.dp),
        contentPadding = PaddingValues(top = 0.dp, bottom = JARAK_BAWAH_BILAH_KERANJANG)
    ) {
        outlet?.let {
            item(key = "home-brand-header") {
                HomeBrandHeader(
                    sapaan = sapaan,
                    namaOutlet = it.name,
                    buka = it.bolehPesan(),
                    onGantiOutlet = onGantiOutlet,
                    onBukaNotifikasi = onBukaNotifikasi,
                    onBukaVoucher = onBukaVoucher,
                    unreadCount = unreadCount,
                    keteranganTutup = if (!it.bolehPesan()) labelStatusOutlet(it) else null
                )
            }
        }

        // Pengingat ringan bila outlet dipilih otomatis (onboarding tanpa cegat).
        if (outletOtomatis && outlet != null) {
            item(key = "home-auto-outlet-hint") {
                SpandukInfo(
                    teks = "Menampilkan menu ${outlet.name}. Pilih outlet terdekatmu.",
                    teksAksi = "Ganti",
                    onAksi = onGantiOutlet
                )
            }
        }

        if (keranjangDikosongkan) {
            item(key = "home-cart-cleared") {
                SpandukInfo(
                    teks = "Keranjang dikosongkan karena kamu berpindah outlet.",
                    teksAksi = "Tutup",
                    onAksi = onTutupSpandukKeranjang
                )
            }
        }

        item(key = "home-search") {
            KolomCariBeranda(onKetuk = onBukaMenu)
        }

        // Hero: banner dari admin bila ada; tanpa banner aktif, kartu merek
        // supaya puncak Beranda tidak langsung jatuh ke daftar menu.
        item(key = "home-hero") {
            if (bannerCarousel.isNotEmpty()) {
                BannerCarousel(slides = bannerCarousel, onKetuk = onKetukBanner)
            } else {
                HeroMerek(
                    fotoUrl = bestSellerItems.firstOrNull { !it.imageUrl.isNullOrBlank() }?.imageUrl,
                    onPesan = onBukaMenu,
                    modifier = Modifier.masukBertahap(0)
                )
            }
        }

        if (kategori.size > 1) {
            item(key = "home-categories") {
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    item(key = "kat-semua") {
                        KategoriBulat(
                            nama = "Semua",
                            gambarUrl = null,
                            // Ditandai terpilih mengikuti acuan desain owner
                            // (18 Des 2026): "Semua" = seluruh katalog outlet.
                            terpilih = true,
                            pakaiLogo = true,
                            onClick = onBukaMenu
                        )
                    }
                    items(kategori, key = { "kat-${it.kunci}" }) { kat ->
                        KategoriBulat(
                            nama = labelKategoriSingkat(kat.nama),
                            gambarUrl = kat.items.firstOrNull { !it.imageUrl.isNullOrBlank() }?.imageUrl,
                            terpilih = false,
                            onClick = { onBukaKategori(kat.kunci) }
                        )
                    }
                }
            }
        }

        if (bestSellerItems.isNotEmpty()) {
            item(key = "home-best-sellers") {
                // Tanpa JARAK_ATAS_SEKSI: tepat di bawah lingkaran kategori,
                // jarak tambahan membuatnya terlepas dari bagian atas.
                Column {
                    JudulSeksi(judul = "Menu Terlaris", onAksi = onBukaMenu)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 16.dp, end = 16.dp, top = 2.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        bestSellerItems.forEachIndexed { indeks, item ->
                            KartuMenuTegak(
                                item = item,
                                onKlik = onPilihItem,
                                onTambah = onTambahItem,
                                lencana = "TERLARIS",
                                modifier = Modifier
                                    .weight(1f)
                                    .masukBertahap(indeks + 1)
                            )
                        }
                        if (bestSellerItems.size == 1) {
                            Spacer(modifier = Modifier.weight(1f))
                        }
                    }
                }
            }
        }

        item(key = "home-voucher-entry") {
            KartuPromoVoucher(onBukaVoucher = onBukaVoucher)
        }

        // Rel per kategori: memberi Beranda isi nyata dari katalog outlet ini,
        // bukan ajakan kosong ke tab Menu.
        kategori.take(JUMLAH_REL_KATEGORI).forEach { kat ->
            item(key = "home-rail-${kat.kunci}") {
                Column(modifier = Modifier.padding(top = JARAK_ATAS_SEKSI)) {
                    JudulSeksi(judul = kat.nama, onAksi = { onBukaKategori(kat.kunci) })
                    LazyRow(
                        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 2.dp, bottom = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        items(kat.items.take(KARTU_PER_REL), key = { it.id }) { menu ->
                            KartuMenuTegak(
                                item = menu,
                                onKlik = onPilihItem,
                                onTambah = onTambahItem,
                                // ~2,3 kartu terlihat: potongan kartu ketiga
                                // memberi tanda rel ini bisa digeser.
                                modifier = Modifier.width(152.dp)
                            )
                        }
                    }
                }
            }
        }
    }
}

/** Spanduk informasi ringan (outlet otomatis, keranjang dikosongkan). */
@Composable
private fun SpandukInfo(
    teks: String,
    teksAksi: String,
    onAksi: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(Color.White)
            .border(1.dp, SukaBorder, RoundedCornerShape(16.dp))
            .padding(start = 14.dp, end = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = teks,
            style = MaterialTheme.typography.bodySmall.copy(
                color = SukaInk,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium
            ),
            modifier = Modifier
                .weight(1f)
                .padding(vertical = 10.dp)
        )
        Box(
            modifier = Modifier
                .heightIn(min = 44.dp)
                .clip(RoundedCornerShape(12.dp))
                .clickable(onClick = onAksi)
                .padding(horizontal = 12.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = teksAksi,
                style = MaterialTheme.typography.labelLarge.copy(
                    color = SukaBrown,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 13.sp
                )
            )
        }
    }
}

/**
 * Kartu hero merek, tampil saat admin belum memasang banner. Teksnya hanya
 * tagline & cara pesan (tanpa klaim promo/diskon karangan).
 */
@Composable
private fun HeroMerek(
    fotoUrl: String?,
    onPesan: () -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .padding(horizontal = 16.dp)
            .fillMaxWidth()
            .aspectRatio(RASIO_BANNER)
            .bayanganHangat(elevasi = 10.dp, bentuk = RoundedCornerShape(24.dp))
            .clip(RoundedCornerShape(24.dp))
            .background(SukaBrown)
            .bounceClick(scaleDown = 0.98f, onClick = onPesan)
    ) {
        // Foto menu terlaris menyembul dari kanan.
        if (fotoUrl != null) {
            FotoMenu(
                url = fotoUrl,
                keterangan = "",
                bentuk = CircleShape,
                modifier = Modifier
                    .align(Alignment.CenterEnd)
                    .offset(x = 40.dp)
                    .fillMaxHeight(0.95f)
                    .aspectRatio(1f)
                    .border(6.dp, Color.White.copy(alpha = 0.14f), CircleShape)
            )
        }
        Column(
            modifier = Modifier
                .align(Alignment.CenterStart)
                .fillMaxWidth(if (fotoUrl != null) 0.62f else 1f)
                .padding(start = 20.dp, end = 8.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text(
                text = "BESAR",
                fontFamily = LilitaOne,
                fontSize = 34.sp,
                lineHeight = 34.sp,
                color = Color.White
            )
            Text(
                text = "DAN NIKMAT.",
                fontFamily = LilitaOne,
                fontSize = 34.sp,
                lineHeight = 36.sp,
                color = SukaOrange
            )
            Text(
                text = "Pesan dari aplikasi, tinggal ambil di outlet.",
                style = MaterialTheme.typography.bodySmall.copy(
                    color = Color.White.copy(alpha = 0.88f),
                    fontSize = 12.sp,
                    lineHeight = 16.sp
                ),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis
            )
            Row(
                modifier = Modifier
                    .padding(top = 4.dp)
                    .clip(CircleShape)
                    .background(Color.White)
                    .padding(start = 16.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "Pesan Sekarang",
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 13.sp,
                    color = SukaBrown
                )
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(SukaBrown),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

/** Pintu masuk layar Voucher, berbentuk kartu promo. */
@Composable
private fun KartuPromoVoucher(onBukaVoucher: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(SukaTint)
            .bounceClick(scaleDown = 0.98f, onClick = onBukaVoucher)
            .padding(start = 18.dp, end = 14.dp, top = 16.dp, bottom = 16.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = "PROMO APLIKASI",
                color = SukaBrown,
                fontSize = 10.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 0.6.sp
            )
            Text(
                text = "Voucher untukmu",
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 19.sp,
                lineHeight = 23.sp,
                color = SukaInk
            )
            Text(
                text = "Cek promo yang bisa kamu pakai saat bayar.",
                style = MaterialTheme.typography.bodySmall.copy(
                    color = SukaInk.copy(alpha = 0.75f),
                    fontSize = 12.sp
                )
            )
            Row(
                modifier = Modifier
                    .padding(top = 6.dp)
                    .clip(CircleShape)
                    .background(SukaBrown)
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = "Lihat Voucher",
                    color = Color.White,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.ExtraBold
                )
                Icon(
                    imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(14.dp)
                )
            }
        }
        Box(
            modifier = Modifier
                .size(76.dp)
                .clip(CircleShape)
                .background(SukaOrange),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.LocalOffer,
                contentDescription = null,
                tint = SukaInk,
                modifier = Modifier.size(36.dp)
            )
        }
    }
}
