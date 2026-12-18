package com.sukashawarma.customer.ui.voucher

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.LocalOffer
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.sukashawarma.customer.ui.components.ErrorState
import com.sukashawarma.customer.ui.components.IkonBulatLembut
import com.sukashawarma.customer.ui.components.MemuatState
import com.sukashawarma.customer.ui.components.PageBrandHeader
import com.sukashawarma.customer.ui.components.masukBertahap
import com.sukashawarma.customer.ui.theme.SukaCream
import com.sukashawarma.customer.ui.theme.SukaInk
import com.sukashawarma.customer.ui.theme.SukaMuted

/**
 * Layar Voucher -- dibuka dari Beranda ("Voucher untukmu") maupun Profil
 * ("Voucher Saya"). Memakai daftar keranjang-agnostik dari `Repository.vouchers()`
 * tanpa `outletId`/`items` -- lihat semua voucher, bukan hanya yang cocok
 * dengan isi keranjang saat ini (itu tugas `PemilihVoucherSheet` di checkout).
 *
 * Redesign v2: header `PageBrandHeader`, daftar kartu tiket putih berbayangan
 * hangat ([KartuVoucher]), dan kondisi kosong berikon lingkaran lembut.
 */
@Composable
fun VoucherScreen(
    viewModel: VoucherViewModel,
    onKembali: () -> Unit,
    onSetelahPakai: () -> Unit,
    modifier: Modifier = Modifier
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    Scaffold(
        modifier = modifier.fillMaxSize(),
        containerColor = SukaCream,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        topBar = {
            PageBrandHeader(
                judul = "Voucher",
                subjudul = "Promo yang bisa kamu pakai",
                onKembali = onKembali
            )
        }
    ) { padding ->
        when {
            state.memuat -> {
                Box(
                    modifier = Modifier.padding(padding).fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    MemuatState()
                }
            }

            state.galat != null -> {
                Box(
                    modifier = Modifier.padding(padding).fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    ErrorState(
                        error = state.galat!!,
                        onCobaLagi = viewModel::muatUlang
                    )
                }
            }

            state.vouchers.isEmpty() -> {
                Box(
                    modifier = Modifier.padding(padding).fillMaxSize(),
                    contentAlignment = Alignment.Center
                ) {
                    VoucherKosong()
                }
            }

            else -> {
                LazyColumn(
                    modifier = Modifier.padding(padding).fillMaxSize(),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    items(state.vouchers, key = { it.id }) { v ->
                        KartuVoucher(
                            voucher = v,
                            onPakai = {
                                viewModel.pakai(v)
                                onSetelahPakai()
                            }
                        )
                    }
                }
            }
        }
    }
}

/** Kondisi kosong: ikon kupon di lingkaran lembut besar, judul, penjelasan. */
@Composable
private fun VoucherKosong() {
    Column(
        modifier = Modifier
            .padding(32.dp)
            .masukBertahap(0),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        IkonBulatLembut(ikon = Icons.Filled.LocalOffer, ukuran = 104.dp)
        Spacer(modifier = Modifier.height(20.dp))
        Text(
            text = "Belum ada voucher",
            style = MaterialTheme.typography.titleLarge.copy(
                fontWeight = FontWeight.ExtraBold,
                color = SukaInk,
                fontSize = 20.sp
            ),
            textAlign = TextAlign.Center
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "Voucher baru akan muncul di sini.",
            style = MaterialTheme.typography.bodyMedium.copy(
                color = SukaMuted,
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium
            ),
            textAlign = TextAlign.Center
        )
    }
}
