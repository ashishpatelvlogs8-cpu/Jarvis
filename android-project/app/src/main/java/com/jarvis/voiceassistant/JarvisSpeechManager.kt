package com.jarvis.voiceassistant

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale
import java.util.concurrent.ConcurrentLinkedQueue

/**
 * Local on-device TextToSpeech engine so private notifications and caller names
 * are spoken directly on the phone and are NEVER uploaded to any remote server.
 */
object JarvisSpeechManager : TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = null
    @Volatile
    private var ready: Boolean = false
    private val pendingQueue = ConcurrentLinkedQueue<Pair<String, String>>()

    fun speakLocal(context: Context, text: String) {
        val clean = text.trim()
        if (clean.isEmpty()) return
        val lang = JarvisPreferences.getTtsLanguage(context)

        synchronized(this) {
            if (tts == null) {
                pendingQueue.add(clean to lang)
                tts = TextToSpeech(context.applicationContext, this)
                return
            }
        }

        if (!ready) {
            pendingQueue.add(clean to lang)
            return
        }

        enqueueSpeech(clean, lang)
    }

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) {
            ready = false
            pendingQueue.clear()
            return
        }
        ready = true
        while (true) {
            val next = pendingQueue.poll() ?: break
            enqueueSpeech(next.first, next.second)
        }
    }

    private fun enqueueSpeech(text: String, lang: String) {
        val engine = tts ?: return
        val targetLocale = if (lang == "en-US") Locale("en", "IN") else Locale("hi", "IN")
        val result = engine.setLanguage(targetLocale)
        if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
            engine.language = Locale.ENGLISH
        }
        engine.speak(text, TextToSpeech.QUEUE_ADD, null, "jarvis_${System.currentTimeMillis()}")
    }

    fun stop() {
        try {
            tts?.stop()
        } catch (_: Exception) {
            // ignore
        }
    }

    fun shutdown() {
        try {
            ready = false
            pendingQueue.clear()
            tts?.shutdown()
            tts = null
        } catch (_: Exception) {
            // ignore
        }
    }
}
