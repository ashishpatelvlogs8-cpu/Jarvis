package com.jarvis.voiceassistant

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat

/**
 * Announces incoming calls and call end events locally via on-device TTS.
 * Resolves contact names ONLY when READ_CONTACTS permission is explicitly granted.
 */
class JarvisCallReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return
        if (!JarvisPreferences.isCallAnnouncerEnabled(context)) return

        val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return
        val isHindi = JarvisPreferences.getTtsLanguage(context) != "en-US"

        when (state) {
            TelephonyManager.EXTRA_STATE_RINGING -> {
                val number = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER).orEmpty()
                if (number == lastRingingNumber && lastState == TelephonyManager.EXTRA_STATE_RINGING) {
                    return
                }
                lastRingingNumber = number
                lastState = state

                val callerLabel = resolveCallerName(context, number)
                val announcement = when {
                    callerLabel != null && isHindi -> "$callerLabel का फोन आ रहा है।"
                    callerLabel != null -> "Incoming call from $callerLabel."
                    isHindi -> "अनजान नंबर से फोन आ रहा है।"
                    else -> "Incoming call from an unknown number."
                }
                JarvisSpeechManager.speakLocal(context, announcement)
            }

            TelephonyManager.EXTRA_STATE_OFFHOOK -> {
                lastState = state
            }

            TelephonyManager.EXTRA_STATE_IDLE -> {
                if (lastState == TelephonyManager.EXTRA_STATE_RINGING ||
                    lastState == TelephonyManager.EXTRA_STATE_OFFHOOK
                ) {
                    val msg = if (isHindi) "कॉल समाप्त हो गई है।" else "Call ended."
                    JarvisSpeechManager.speakLocal(context, msg)
                }
                lastState = state
                lastRingingNumber = ""
            }
        }
    }

    private fun resolveCallerName(context: Context, number: String): String? {
        if (number.isBlank()) return null
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_CONTACTS
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) return null

        return try {
            val lookupUri = Uri.withAppendedPath(
                ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
                Uri.encode(number)
            )
            val projection = arrayOf(ContactsContract.PhoneLookup.DISPLAY_NAME)
            context.contentResolver.query(lookupUri, projection, null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    cursor.getString(0)?.takeIf { it.isNotBlank() }
                } else {
                    null
                }
            }
        } catch (_: Exception) {
            null
        }
    }

    companion object {
        @Volatile
        private var lastState: String = TelephonyManager.EXTRA_STATE_IDLE

        @Volatile
        private var lastRingingNumber: String = ""
    }
}
