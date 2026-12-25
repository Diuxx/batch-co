package dev.nicolabz.batchco.companion.widgets

import java.text.NumberFormat
import java.util.Locale

/** Explicitly fictitious sample shared by the preview and the launcher widget. */
internal object HydrationDemo {
    const val glasses = 5
    const val goal = 8
    private const val glassMl = 250

    val progress: Float get() = glasses.toFloat() / goal
    val liters: String
        get() = NumberFormat.getNumberInstance(Locale.FRANCE).format(glasses * glassMl / 1000.0)
}
