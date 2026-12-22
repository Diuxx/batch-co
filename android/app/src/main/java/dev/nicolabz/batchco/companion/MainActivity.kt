package dev.nicolabz.batchco.companion

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import dev.nicolabz.batchco.companion.ui.CompanionScreen
import dev.nicolabz.batchco.companion.ui.BatchCoTheme
import dev.nicolabz.batchco.companion.widgets.HydrationWidgetReceiver

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val manager = AppWidgetManager.getInstance(this)
        val provider = ComponentName(this, HydrationWidgetReceiver::class.java)
        setContent {
            BatchCoTheme {
                CompanionScreen(
                    canPinWidget = manager.isRequestPinAppWidgetSupported,
                    onPinWidget = { manager.requestPinAppWidget(provider, null, null) },
                )
            }
        }
    }
}
