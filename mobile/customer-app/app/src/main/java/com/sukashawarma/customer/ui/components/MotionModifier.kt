package com.sukashawarma.customer.ui.components

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp

/**
 * Memberikan animasi membal (bounce / tactile spring) saat elemen ditekan.
 *
 * Memberi umpan balik fisik yang memuaskan dan modern bagi pelanggan
 * saat berinteraksi dengan kartu menu atau tombol aksi utama.
 */
fun Modifier.bounceClick(
    scaleDown: Float = 0.96f,
    interactionSource: MutableInteractionSource? = null,
    onClick: (() -> Unit)? = null
): Modifier = composed {
    val localInteractionSource = remember { MutableInteractionSource() }
    val actualInteractionSource = interactionSource ?: localInteractionSource
    val isPressed by actualInteractionSource.collectIsPressedAsState()

    val scale by animateFloatAsState(
        targetValue = if (isPressed) scaleDown else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessLow
        ),
        label = "bounceScale"
    )

    this
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
        }
        .then(
            if (onClick != null) {
                Modifier.clickable(
                    interactionSource = actualInteractionSource,
                    indication = null,
                    onClick = onClick
                )
            } else {
                Modifier
            }
        )
}

/**
 * Masuk bertahap (memudar + naik 16dp) saat pertama tampil. [urutan] menunda
 * 60ms per langkah supaya kartu bersebelahan muncul berurutan. Dilewati bila
 * animasi sistem dimatikan (Opsi Pengembang / aksesibilitas "hapus animasi").
 */
fun Modifier.masukBertahap(urutan: Int): Modifier = composed {
    val konteks = androidx.compose.ui.platform.LocalContext.current
    val animasiMati = remember {
        android.provider.Settings.Global.getFloat(
            konteks.contentResolver,
            android.provider.Settings.Global.ANIMATOR_DURATION_SCALE,
            1f
        ) == 0f
    }
    if (animasiMati) return@composed this
    val kemajuan = remember { androidx.compose.animation.core.Animatable(0f) }
    androidx.compose.runtime.LaunchedEffect(Unit) {
        kemajuan.animateTo(
            targetValue = 1f,
            animationSpec = androidx.compose.animation.core.tween(
                durationMillis = 420,
                delayMillis = urutan * 60,
                easing = androidx.compose.animation.core.FastOutSlowInEasing
            )
        )
    }
    this.graphicsLayer {
        alpha = kemajuan.value
        translationY = (1f - kemajuan.value) * 16.dp.toPx()
    }
}
