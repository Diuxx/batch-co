package dev.nicolabz.batchco.companion.widgets

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.LinearProgressIndicator
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import dev.nicolabz.batchco.companion.MainActivity
import dev.nicolabz.batchco.companion.R

class HydrationWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = HydrationWidget()
}

class HydrationWidget : GlanceAppWidget() {
    override suspend fun provideGlance(context: Context, id: GlanceId) {
        provideContent { HydrationContent() }
    }
}

@Composable
private fun HydrationContent() {
    val context = LocalContext.current
    val accent = ColorProvider(R.color.nz_accent)
    val secondary = ColorProvider(R.color.nz_text_secondary)
    Column(
        modifier = GlanceModifier.fillMaxSize()
            .background(ColorProvider(R.color.nz_surface))
            .cornerRadius(20.dp)
            .clickable(actionStartActivity<MainActivity>())
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = context.getString(R.string.widget_hydration_demo),
            style = TextStyle(color = secondary, fontSize = 12.sp),
            maxLines = 1,
        )
        Spacer(GlanceModifier.height(8.dp))
        Text(
            text = context.getString(R.string.hydration_value, HydrationDemo.liters),
            style = TextStyle(
                color = ColorProvider(R.color.nz_text),
                fontSize = 26.sp,
                fontWeight = FontWeight.Bold,
            ),
            maxLines = 1,
        )
        Spacer(GlanceModifier.height(8.dp))
        LinearProgressIndicator(
            progress = HydrationDemo.progress,
            modifier = GlanceModifier.fillMaxWidth().height(6.dp),
            color = accent,
            backgroundColor = ColorProvider(R.color.nz_surface_muted),
        )
        Spacer(GlanceModifier.height(4.dp))
        Text(
            text = context.getString(R.string.hydration_goal, HydrationDemo.glasses, HydrationDemo.goal),
            style = TextStyle(color = secondary, fontSize = 12.sp),
            maxLines = 1,
        )
    }
}
