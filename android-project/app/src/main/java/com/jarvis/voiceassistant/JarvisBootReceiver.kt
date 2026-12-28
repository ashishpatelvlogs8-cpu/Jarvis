package com.jarvis.voiceassistant

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat

/**
 * Restarts the JARVIS background voice service after device reboot ONLY when the user
 * enabled background mode and required runtime permissions are granted.
 */
class JarvisBootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_BOOT_COMPLETED) return
        if (!JarvisPreferences.isBackgroundEnabled(context)) return

        val hasMic = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasMic) return

        // On Android 14+, starting a microphone foreground service directly from BOOT_COMPLETED
        // can be restricted by the OS; safely catch and let the user resume when opening the app.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            return
        }

        try {
            val svc = Intent(context, JarvisForegroundService::class.java)
            ContextCompat.startForegroundService(context, svc)
        } catch (_: Exception) {
            // Device battery policy or OEM restriction prevented autostart.
        }
    }
}
