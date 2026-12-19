package com.sukashawarma.customer.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.RestaurantMenu
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.RestaurantMenu
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sukashawarma.customer.ui.theme.SukaBody
import com.sukashawarma.customer.ui.theme.SukaBrown

enum class BottomNavTab { BERANDA, MENU, PESANAN, PROFIL }

/** Seberapa jauh tombol Keranjang menyembul di atas bilah putih. */
private val TONJOLAN_TENGAH = 22.dp

/**
 * Navigasi bawah Redesign v2: empat tab + tombol Keranjang bundar SukaBrown
 * di tengah yang menyembul ke atas, dengan lencana jumlah porsi.
 *
 * Keranjang bukan tab (ia layar yang ditumpuk, tanpa navigasi bawah), jadi
 * tombolnya tidak pernah "terpilih" -- ia aksi, bukan tujuan.
 */
@Composable
fun SukaBottomNavBar(
    selectedTab: BottomNavTab,
    onSelectTab: (BottomNavTab) -> Unit,
    porsiKeranjang: Int,
    onBukaKeranjang: () -> Unit,
    modifier: Modifier = Modifier
) {
    val bentukBilah = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp)
    Box(modifier = modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .padding(top = TONJOLAN_TENGAH)
                .fillMaxWidth()
                .bayanganHangat(elevasi = 16.dp, bentuk = bentukBilah)
                .clip(bentukBilah)
                .background(Color.White)
                .navigationBarsPadding()
                .padding(horizontal = 6.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceAround,
            verticalAlignment = Alignment.Bottom
        ) {
            ItemNav(
                ikon = Icons.Filled.Home,
                ikonGaris = Icons.Outlined.Home,
                label = "Beranda",
                terpilih = selectedTab == BottomNavTab.BERANDA,
                onClick = { onSelectTab(BottomNavTab.BERANDA) }
            )
            ItemNav(
                ikon = Icons.Filled.RestaurantMenu,
                ikonGaris = Icons.Outlined.RestaurantMenu,
                label = "Menu",
                terpilih = selectedTab == BottomNavTab.MENU,
                onClick = { onSelectTab(BottomNavTab.MENU) }
            )
            // Slot tengah: hanya label; lingkarannya digambar di atas bilah.
            Column(
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 56.dp)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = onBukaKeranjang
                    )
                    .padding(bottom = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Bottom
            ) {
                Text(
                    text = "Keranjang",
                    // Sama dengan label tab yang TIDAK terpilih: tombol bundar
                    // sudah menonjol, label tebal-cokelat terbaca sebagai tab aktif
                    // kedua di samping tab yang sedang dibuka.
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontWeight = FontWeight.SemiBold,
                        color = SukaBody,
                        fontSize = 11.sp
                    )
                )
            }
            ItemNav(
                ikon = Icons.AutoMirrored.Filled.ReceiptLong,
                ikonGaris = Icons.AutoMirrored.Filled.ReceiptLong,
                label = "Pesanan",
                terpilih = selectedTab == BottomNavTab.PESANAN,
                onClick = { onSelectTab(BottomNavTab.PESANAN) }
            )
            ItemNav(
                ikon = Icons.Filled.Person,
                ikonGaris = Icons.Outlined.Person,
                label = "Profil",
                terpilih = selectedTab == BottomNavTab.PROFIL,
                onClick = { onSelectTab(BottomNavTab.PROFIL) }
            )
        }

        TombolKeranjangTengah(
            porsi = porsiKeranjang,
            onClick = onBukaKeranjang,
            modifier = Modifier.align(Alignment.TopCenter)
        )
    }
}

@Composable
private fun TombolKeranjangTengah(
    porsi: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val skalaLencana = skalaLompatan(porsi)
    Box(
        modifier = modifier
            .size(66.dp)
            .semantics {
                role = Role.Button
                contentDescription = if (porsi > 0) "Keranjang, $porsi item" else "Keranjang, kosong"
            }
    ) {
        Box(
            modifier = Modifier
                .size(66.dp)
                .bayanganHangat(elevasi = 12.dp, bentuk = CircleShape)
                .clip(CircleShape)
                .background(Color.White)
                .padding(5.dp)
                .clip(CircleShape)
                .background(SukaBrown)
                .bounceClick(scaleDown = 0.92f, onClick = onClick),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.ShoppingBag,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(26.dp)
            )
        }
        LencanaAngka(
            jumlah = porsi,
            modifier = Modifier
                .align(Alignment.TopEnd)
                .offset(x = 2.dp, y = 2.dp)
                .graphicsLayer {
                    scaleX = skalaLencana
                    scaleY = skalaLencana
                }
        )
    }
}

@Composable
private fun RowScope.ItemNav(
    ikon: ImageVector,
    ikonGaris: ImageVector,
    label: String,
    terpilih: Boolean,
    onClick: () -> Unit
) {
    val warna by animateColorAsState(
        targetValue = if (terpilih) SukaBrown else SukaBody,
        animationSpec = tween(durationMillis = 200),
        label = "warnaNav"
    )
    val skala by animateFloatAsState(
        targetValue = if (terpilih) 1.08f else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessLow
        ),
        label = "skalaNav"
    )
    val lebarPil by animateFloatAsState(
        targetValue = if (terpilih) 1f else 0f,
        animationSpec = tween(220),
        label = "pilNav"
    )

    Column(
        modifier = Modifier
            .weight(1f)
            .heightIn(min = 56.dp)
            .clip(RoundedCornerShape(16.dp))
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick
            )
            .semantics {
                role = Role.Tab
                selected = terpilih
            }
            .padding(vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically)
    ) {
        Box(contentAlignment = Alignment.Center) {
            // Pil lembut di belakang ikon tab aktif.
            Box(
                modifier = Modifier
                    .height(30.dp)
                    .width(52.dp)
                    .graphicsLayer {
                        alpha = lebarPil
                        scaleX = 0.6f + 0.4f * lebarPil
                    }
                    .clip(CircleShape)
                    .background(SukaBrown.copy(alpha = 0.09f))
            )
            Icon(
                imageVector = if (terpilih) ikon else ikonGaris,
                contentDescription = null,
                tint = warna,
                modifier = Modifier
                    .size(22.dp)
                    .graphicsLayer(scaleX = skala, scaleY = skala)
            )
        }
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.copy(
                fontWeight = if (terpilih) FontWeight.ExtraBold else FontWeight.SemiBold,
                color = warna,
                fontSize = 11.sp
            )
        )
    }
}
