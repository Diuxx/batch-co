package dev.nicolabz.batchco.companion.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.colorResource
import androidx.compose.ui.unit.dp
import dev.nicolabz.batchco.companion.R

@Composable
internal fun BatchCoTheme(content: @Composable () -> Unit) {
    val base = if (isSystemInDarkTheme()) darkColorScheme() else lightColorScheme()
    val colors = base.copy(
        primary = colorResource(R.color.nz_accent),
        onPrimary = colorResource(R.color.nz_accent_contrast),
        background = colorResource(R.color.nz_background),
        onBackground = colorResource(R.color.nz_text),
        surface = colorResource(R.color.nz_surface),
        onSurface = colorResource(R.color.nz_text),
        surfaceVariant = colorResource(R.color.nz_surface_muted),
        onSurfaceVariant = colorResource(R.color.nz_text_secondary),
        outline = colorResource(R.color.nz_border),
    )
    MaterialTheme(
        colorScheme = colors,
        shapes = Shapes(
            small = RoundedCornerShape(8.dp),
            medium = RoundedCornerShape(14.dp),
            large = RoundedCornerShape(20.dp),
        ),
        content = content,
    )
}
