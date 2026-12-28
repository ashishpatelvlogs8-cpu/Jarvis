package com.jarvis.voiceassistant

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Reads incoming messages from user-selected apps locally on-device via TTS.
 * - Deduplicates repeated notifications
 * - Masks OTPs / PINs / banking codes by default
 * - Never transmits notification content to any external server
 */
class JarvisNotificationListenerService : NotificationListenerService() {

    private val recentFingerprints = object : LinkedHashMap<String, Long>(64, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Long>?): Boolean {
            return size > 80
        }
    }

    private val sensitivePattern = Regex(
        """\b(otp|one[\s-]?time\s*password|verification\s*code|verify\s*code|cvv|pin|mpin|upi\s*pin|security\s*code|login\s*code|passcode|password|debited|credited|a/c\s*xx|ओटीपी|पासवर्ड|पिन)\b""",
        RegexOption.IGNORE_CASE
    )
    private val fourToEightDigits = Regex("""\b\d{4,8}\b""")

    private val appLabels = mapOf(
        "com.whatsapp" to "WhatsApp",
        "com.google.android.apps.messaging" to "SMS",
        "com.android.mms" to "SMS",
        "com.samsung.android.messaging" to "SMS",
        "com.instagram.android" to "Instagram",
        "com.facebook.orca" to "Messenger",
        "com.facebook.katana" to "Facebook",
        "org.telegram.messenger" to "Telegram",
        "com.google.android.gm" to "Gmail"
    )

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        if (!JarvisPreferences.isNotifReaderEnabled(this)) return

        val pkg = sbn.packageName ?: return
        if (pkg == packageName) return

        val allowedApps = JarvisPreferences.getAllowedReaderApps(this)
        if (!allowedApps.contains(pkg)) return

        val notification = sbn.notification ?: return
        if ((notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return

        val extras = notification.extras ?: return
        val sender = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim().orEmpty()
        val bodyText = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val message = if (bigText.length >= bodyText.length) bigText else bodyText

        if (sender.isEmpty() && message.isEmpty()) return

        // Deduplicate repeated alerts within 30 seconds
        val fingerprint = "$pkg|${sbn.id}|$sender|$message"
        val now = System.currentTimeMillis()
        synchronized(recentFingerprints) {
            val prev = recentFingerprints[fingerprint]
            if (prev != null && now - prev < 30_000L) return
            recentFingerprints[fingerprint] = now
        }

        val appName = appLabels[pkg] ?: pkg.substringAfterLast('.')
        val isHindi = JarvisPreferences.getTtsLanguage(this) != "en-US"
        val hideOtp = JarvisPreferences.isHideOtpEnabled(this)
        val combined = "$sender $message"
        val looksSensitive = sensitivePattern.containsMatchIn(combined) ||
            (fourToEightDigits.containsMatchIn(message) &&
                combined.contains("code", ignoreCase = true))

        val spoken = when {
            hideOtp && looksSensitive -> {
                if (isHindi) {
                    "आपका $appName पर एक सुरक्षित मैसेज या ओटीपी आया है। गोपनीयता के लिए इसे पढ़कर नहीं सुनाया गया है।"
                } else {
                    "You received a sensitive message or OTP on $appName. Content is hidden for your privacy."
                }
            }
            isHindi -> {
                buildString {
                    append("आपका ")
                    append(appName)
                    append(" पर मैसेज आया है")
                    if (sender.isNotEmpty()) append(", ").append(sender).append(" से")
                    if (message.isNotEmpty()) append(": ").append(message.take(260))
                }
            }
            else -> {
                buildString {
                    append("New ")
                    append(appName)
                    append(" message")
                    if (sender.isNotEmpty()) append(" from ").append(sender)
                    if (message.isNotEmpty()) append(": ").append(message.take(260))
                }
            }
        }

        JarvisSpeechManager.speakLocal(this, spoken)
    }

    override fun onDestroy() {
        JarvisSpeechManager.stop()
        super.onDestroy()
    }
}
