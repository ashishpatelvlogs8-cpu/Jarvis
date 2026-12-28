package com.jarvis.voiceassistant

import android.content.Context
import android.content.SharedPreferences

object JarvisPreferences {
    private const val PREF_NAME = "jarvis_native_prefs"

    private const val KEY_NOTIF_READER = "notif_reader_enabled"
    private const val KEY_HIDE_OTP = "notif_hide_otp"
    private const val KEY_READ_APPS = "notif_allowed_apps"
    private const val KEY_CALL_ANNOUNCER = "call_announcer_enabled"
    private const val KEY_BACKGROUND_ENABLED = "background_service_enabled"
    private const val KEY_LANGUAGE = "tts_language"

    val DEFAULT_READ_APPS: Set<String> = setOf(
        "com.whatsapp",
        "com.google.android.apps.messaging",
        "com.android.mms",
        "com.samsung.android.messaging",
        "com.instagram.android",
        "com.facebook.orca",
        "com.facebook.katana",
        "org.telegram.messenger",
        "com.google.android.gm"
    )

    private fun prefs(context: Context): SharedPreferences {
        return context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
    }

    fun isNotifReaderEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_NOTIF_READER, false)

    fun setNotifReaderEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_NOTIF_READER, enabled).apply()
    }

    fun isHideOtpEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_HIDE_OTP, true)

    fun setHideOtpEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_HIDE_OTP, enabled).apply()
    }

    fun getAllowedReaderApps(context: Context): Set<String> {
        return prefs(context).getStringSet(KEY_READ_APPS, DEFAULT_READ_APPS) ?: DEFAULT_READ_APPS
    }

    fun setAppReaderAllowed(context: Context, packageName: String, allowed: Boolean) {
        val next = getAllowedReaderApps(context).toMutableSet()
        if (allowed) next.add(packageName) else next.remove(packageName)
        prefs(context).edit().putStringSet(KEY_READ_APPS, next).apply()
    }

    fun isCallAnnouncerEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_CALL_ANNOUNCER, false)

    fun setCallAnnouncerEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_CALL_ANNOUNCER, enabled).apply()
    }

    fun isBackgroundEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_BACKGROUND_ENABLED, false)

    fun setBackgroundEnabled(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_BACKGROUND_ENABLED, enabled).apply()
    }

    fun getTtsLanguage(context: Context): String =
        prefs(context).getString(KEY_LANGUAGE, "hi-IN") ?: "hi-IN"

    fun setTtsLanguage(context: Context, lang: String) {
        val clean = if (lang == "en-US") "en-US" else "hi-IN"
        prefs(context).edit().putString(KEY_LANGUAGE, clean).apply()
    }
}
