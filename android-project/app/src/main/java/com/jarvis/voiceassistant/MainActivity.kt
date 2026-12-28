package com.jarvis.voiceassistant

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.MediaStore
import android.provider.Settings
import android.view.KeyEvent
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var pendingPermissionRequest: PermissionRequest? = null
    private var torchEnabled: Boolean = false

    private val audioPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val request = pendingPermissionRequest
        pendingPermissionRequest = null
        if (request != null) {
            if (granted) {
                request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            } else {
                request.deny()
            }
        }
    }

    private val singlePermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        // Web UI refreshes live permission status on resume / button refresh.
    }

    private val allowedApps: Map<String, Pair<String, String>> = mapOf(
        "youtube" to ("com.google.android.youtube" to "https://www.youtube.com"),
        "instagram" to ("com.instagram.android" to "https://www.instagram.com"),
        "facebook" to ("com.facebook.katana" to "https://www.facebook.com"),
        "messenger" to ("com.facebook.orca" to "https://www.messenger.com"),
        "whatsapp" to ("com.whatsapp" to "https://wa.me/"),
        "spotify" to ("com.spotify.music" to "https://open.spotify.com"),
        "youtube_music" to ("com.google.android.apps.youtube.music" to "https://music.youtube.com"),
        "telegram" to ("org.telegram.messenger" to "https://web.telegram.org"),
        "maps" to ("com.google.android.apps.maps" to "https://maps.google.com"),
        "gmail" to ("com.google.android.gm" to "https://mail.google.com"),
        "chrome" to ("com.android.chrome" to "https://www.google.com")
    )

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#02060B")
        window.navigationBarColor = Color.parseColor("#02060B")
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#02060B"))
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                cacheMode = WebSettings.LOAD_DEFAULT
                userAgentString = "$userAgentString JarvisAndroid/${BuildConfig.VERSION_NAME}"
            }
            addJavascriptInterface(JarvisBridge(), "JarvisAndroid")
        }

        val trustedOriginUri = Uri.parse(BuildConfig.JARVIS_APP_ORIGIN)
        val trustedHost = trustedOriginUri.host.orEmpty()

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase().orEmpty()
                val host = uri.host.orEmpty()

                if (scheme == "https" && (host == trustedHost || host.endsWith(".firebaseapp.com") || host == "accounts.google.com")) {
                    return false
                }

                if (scheme == "file" && uri.toString().startsWith("file:///android_asset/offline.html")) {
                    return false
                }

                if (scheme == "https" || scheme == "http" || scheme == "mailto" || scheme == "tel" || scheme == "sms") {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    } catch (_: Exception) {
                        // No external handler installed.
                    }
                    return true
                }

                return true
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    view?.loadUrl("file:///android_asset/offline.html")
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val originHost = request.origin?.host.orEmpty()
                val wantsAudio = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)

                if (!wantsAudio || originHost != trustedHost) {
                    request.deny()
                    return
                }

                val hasAudioPermission = hasPermission(Manifest.permission.RECORD_AUDIO)

                if (hasAudioPermission) {
                    request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                } else {
                    pendingPermissionRequest?.deny()
                    pendingPermissionRequest = request
                    audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                }
            }
        }

        setContentView(webView)
        webView.loadUrl(BuildConfig.JARVIS_APP_URL)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun hasPermission(permission: String): Boolean {
        return ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED
    }

    private fun isNotificationAccessGranted(): Boolean {
        return try {
            NotificationManagerCompat.getEnabledListenerPackages(this).contains(packageName)
        } catch (_: Exception) {
            false
        }
    }

    private fun isBatteryUnrestricted(): Boolean {
        return try {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            pm.isIgnoringBatteryOptimizations(packageName)
        } catch (_: Exception) {
            false
        }
    }

    private fun detectOemKey(): String {
        val raw = "${Build.MANUFACTURER} ${Build.BRAND}".lowercase()
        return when {
            raw.contains("vivo") || raw.contains("iqoo") -> "vivo"
            raw.contains("samsung") -> "samsung"
            raw.contains("xiaomi") || raw.contains("redmi") || raw.contains("poco") -> "redmi"
            raw.contains("realme") -> "realme"
            raw.contains("oppo") -> "oppo"
            raw.contains("motorola") || raw.contains("moto") -> "motorola"
            raw.contains("oneplus") -> "oneplus"
            else -> "other"
        }
    }

    private fun findTorchCameraId(): String? {
        val manager = getSystemService(Context.CAMERA_SERVICE) as CameraManager
        return try {
            manager.cameraIdList.firstOrNull { id ->
                val chars = manager.getCameraCharacteristics(id)
                val hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
                val facing = chars.get(CameraCharacteristics.LENS_FACING)
                hasFlash && facing == CameraCharacteristics.LENS_FACING_BACK
            } ?: manager.cameraIdList.firstOrNull { id ->
                manager.getCameraCharacteristics(id)
                    .get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun safeStartIntent(intent: Intent): Boolean {
        return try {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun readVolumePercent(): Int {
        return try {
            val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
            val current = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
            ((current * 100f) / max).toInt().coerceIn(0, 100)
        } catch (_: Exception) {
            50
        }
    }

    inner class JarvisBridge {

        @JavascriptInterface
        fun isNativeApp(): Boolean = true

        @JavascriptInterface
        fun openApp(appId: String?): Boolean {
            val key = appId?.trim()?.lowercase().orEmpty()
            val target = allowedApps[key]
            if (target != null) {
                val (pkg, fallbackUrl) = target
                val launchIntent = packageManager.getLaunchIntentForPackage(pkg)
                if (launchIntent != null && safeStartIntent(launchIntent)) {
                    return true
                }
                return safeStartIntent(Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl)))
            }
            return openAppByQuery(appId)
        }

        @JavascriptInterface
        fun openAppByQuery(query: String?): Boolean {
            val clean = query?.trim()?.lowercase()?.take(80).orEmpty()
            if (clean.isEmpty()) return false

            allowedApps[clean]?.let { (pkg, fallbackUrl) ->
                packageManager.getLaunchIntentForPackage(pkg)?.let {
                    if (safeStartIntent(it)) return true
                }
                return safeStartIntent(Intent(Intent.ACTION_VIEW, Uri.parse(fallbackUrl)))
            }

            return try {
                val launcherIntent = Intent(Intent.ACTION_MAIN).apply {
                    addCategory(Intent.CATEGORY_LAUNCHER)
                }
                val resolveInfos = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    packageManager.queryIntentActivities(
                        launcherIntent,
                        PackageManager.ResolveInfoFlags.of(0L)
                    )
                } else {
                    @Suppress("DEPRECATION")
                    packageManager.queryIntentActivities(launcherIntent, 0)
                }

                val match = resolveInfos.firstOrNull { info ->
                    val label = info.loadLabel(packageManager)?.toString()?.trim()?.lowercase().orEmpty()
                    val pkg = info.activityInfo?.packageName?.lowercase().orEmpty()
                    label == clean || pkg == clean
                } ?: resolveInfos.firstOrNull { info ->
                    val label = info.loadLabel(packageManager)?.toString()?.trim()?.lowercase().orEmpty()
                    val pkg = info.activityInfo?.packageName?.lowercase().orEmpty()
                    label.contains(clean) || pkg.contains(clean)
                }

                val targetPkg = match?.activityInfo?.packageName ?: return false
                val launch = packageManager.getLaunchIntentForPackage(targetPkg) ?: return false
                safeStartIntent(launch)
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun playMusic(query: String?, preferredApp: String?): Boolean {
            val cleanQuery = query?.trim().orEmpty().take(160)
            if (cleanQuery.isNotEmpty()) {
                val searchIntent = Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH).apply {
                    putExtra(MediaStore.EXTRA_MEDIA_FOCUS, "vnd.android.cursor.item/*")
                    putExtra(android.app.SearchManager.QUERY, cleanQuery)
                }
                if (preferredApp == "spotify") {
                    searchIntent.setPackage("com.spotify.music")
                } else {
                    searchIntent.setPackage("com.google.android.apps.youtube.music")
                }
                if (safeStartIntent(searchIntent)) return true
            }
            val encoded = Uri.encode(if (cleanQuery.isNotEmpty()) cleanQuery else "hindi songs")
            val url = if (preferredApp == "spotify") {
                "https://open.spotify.com/search/$encoded"
            } else {
                "https://music.youtube.com/search?q=$encoded"
            }
            return safeStartIntent(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }

        @JavascriptInterface
        fun controlMedia(mediaAction: String?): Boolean {
            val keyCode = when (mediaAction?.trim()?.lowercase()) {
                "play" -> KeyEvent.KEYCODE_MEDIA_PLAY
                "pause" -> KeyEvent.KEYCODE_MEDIA_PAUSE
                "next" -> KeyEvent.KEYCODE_MEDIA_NEXT
                "previous" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS
                "stop" -> KeyEvent.KEYCODE_MEDIA_STOP
                else -> return false
            }
            return try {
                val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                audioManager.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, keyCode))
                audioManager.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, keyCode))
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun adjustVolume(direction: String?, levelPercent: Int): Boolean {
            return try {
                val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
                val max = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
                when (direction?.trim()?.lowercase()) {
                    "up" -> audioManager.adjustStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        AudioManager.ADJUST_RAISE,
                        AudioManager.FLAG_SHOW_UI
                    )
                    "down" -> audioManager.adjustStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        AudioManager.ADJUST_LOWER,
                        AudioManager.FLAG_SHOW_UI
                    )
                    "mute" -> audioManager.setStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        0,
                        AudioManager.FLAG_SHOW_UI
                    )
                    "max" -> audioManager.setStreamVolume(
                        AudioManager.STREAM_MUSIC,
                        max,
                        AudioManager.FLAG_SHOW_UI
                    )
                    "set" -> {
                        val clamped = levelPercent.coerceIn(0, 100)
                        val target = Math.round((clamped / 100f) * max).coerceIn(0, max)
                        audioManager.setStreamVolume(
                            AudioManager.STREAM_MUSIC,
                            target,
                            AudioManager.FLAG_SHOW_UI
                        )
                    }
                    else -> return false
                }
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun getVolumePercent(): Int = readVolumePercent()

        @JavascriptInterface
        fun performNavigation(action: String?): Boolean {
            val clean = action?.trim()?.lowercase().orEmpty()
            if (clean !in setOf("home", "back", "recents", "notifications")) return false
            val service = JarvisAccessibilityService.instance ?: return false
            return service.performNav(clean)
        }

        @JavascriptInterface
        fun clickScreenText(label: String?): Boolean {
            val clean = label?.trim().orEmpty()
            if (clean.isEmpty() || clean.length > 80) return false
            val service = JarvisAccessibilityService.instance ?: return false
            return service.clickVisibleLabel(clean)
        }

        @JavascriptInterface
        fun openSystemSetting(target: String?): Boolean {
            val key = target?.trim()?.lowercase().orEmpty()
            val primaryIntent = when (key) {
                "wifi" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    Intent(Settings.Panel.ACTION_WIFI)
                } else {
                    Intent(Settings.ACTION_WIFI_SETTINGS)
                }
                "bluetooth" -> Intent(Settings.ACTION_BLUETOOTH_SETTINGS)
                "sound" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    Intent(Settings.Panel.ACTION_VOLUME)
                } else {
                    Intent(Settings.ACTION_SOUND_SETTINGS)
                }
                "display" -> Intent(Settings.ACTION_DISPLAY_SETTINGS)
                "battery" -> Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
                "notification_access" -> Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
                "accessibility" -> Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                "apps" -> Intent(
                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:$packageName")
                )
                "main" -> Intent(Settings.ACTION_SETTINGS)
                else -> return false
            }

            if (safeStartIntent(primaryIntent)) return true
            if (key == "wifi") return safeStartIntent(Intent(Settings.ACTION_WIFI_SETTINGS))
            if (key == "sound") return safeStartIntent(Intent(Settings.ACTION_SOUND_SETTINGS))
            return safeStartIntent(Intent(Settings.ACTION_SETTINGS))
        }

        @JavascriptInterface
        fun dialPhone(phoneNumber: String?): Boolean {
            val cleaned = phoneNumber?.replace(Regex("[^\\d+]"), "")?.take(18).orEmpty()
            if (cleaned.length < 3) return false
            val dialIntent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$cleaned"))
            return safeStartIntent(dialIntent)
        }

        @JavascriptInterface
        fun sendSms(phoneNumber: String?, message: String?): Boolean {
            val cleaned = phoneNumber?.replace(Regex("[^\\d+]"), "")?.take(18).orEmpty()
            val body = message?.trim()?.take(500).orEmpty()
            val smsIntent = Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$cleaned")).apply {
                if (body.isNotEmpty()) putExtra("sms_body", body)
            }
            return safeStartIntent(smsIntent)
        }

        @JavascriptInterface
        fun openWhatsApp(phoneNumber: String?, message: String?): Boolean {
            val digits = phoneNumber?.replace(Regex("\\D"), "")?.take(18).orEmpty()
            val body = message?.trim()?.take(500).orEmpty()
            val url = when {
                digits.isNotEmpty() && body.isNotEmpty() ->
                    "https://wa.me/$digits?text=${Uri.encode(body)}"
                digits.isNotEmpty() ->
                    "https://wa.me/$digits"
                body.isNotEmpty() ->
                    "https://wa.me/?text=${Uri.encode(body)}"
                else ->
                    "https://wa.me/"
            }
            val waIntent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                setPackage("com.whatsapp")
            }
            if (safeStartIntent(waIntent)) return true
            return safeStartIntent(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }

        @JavascriptInterface
        fun setTorch(enabled: Boolean): Boolean {
            return try {
                val manager = getSystemService(Context.CAMERA_SERVICE) as CameraManager
                val cameraId = findTorchCameraId() ?: return false
                manager.setTorchMode(cameraId, enabled)
                torchEnabled = enabled
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun isTorchOn(): Boolean = torchEnabled

        @JavascriptInterface
        fun setBackgroundService(enabled: Boolean): Boolean {
            return try {
                val serviceIntent = Intent(this@MainActivity, JarvisForegroundService::class.java)
                if (enabled) {
                    if (!hasPermission(Manifest.permission.RECORD_AUDIO)) {
                        runOnUiThread {
                            audioPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                        }
                        return false
                    }
                    JarvisPreferences.setBackgroundEnabled(this@MainActivity, true)
                    ContextCompat.startForegroundService(this@MainActivity, serviceIntent)
                } else {
                    JarvisPreferences.setBackgroundEnabled(this@MainActivity, false)
                    stopService(serviceIntent)
                }
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun isBackgroundServiceRunning(): Boolean = JarvisForegroundService.isRunning

        @JavascriptInterface
        fun isNotificationAccessGranted(): Boolean = this@MainActivity.isNotificationAccessGranted()

        @JavascriptInterface
        fun setNotificationReaderEnabled(enabled: Boolean): Boolean {
            JarvisPreferences.setNotifReaderEnabled(this@MainActivity, enabled)
            return true
        }

        @JavascriptInterface
        fun isNotificationReaderEnabled(): Boolean =
            JarvisPreferences.isNotifReaderEnabled(this@MainActivity)

        @JavascriptInterface
        fun setHideOtpEnabled(enabled: Boolean): Boolean {
            JarvisPreferences.setHideOtpEnabled(this@MainActivity, enabled)
            return true
        }

        @JavascriptInterface
        fun isHideOtpEnabled(): Boolean = JarvisPreferences.isHideOtpEnabled(this@MainActivity)

        @JavascriptInterface
        fun setReaderAppAllowed(packageName: String?, allowed: Boolean): Boolean {
            val clean = packageName?.trim().orEmpty()
            if (clean !in JarvisPreferences.DEFAULT_READ_APPS) return false
            JarvisPreferences.setAppReaderAllowed(this@MainActivity, clean, allowed)
            return true
        }

        @JavascriptInterface
        fun getAllowedReaderAppsJson(): String {
            val arr = JSONArray()
            JarvisPreferences.getAllowedReaderApps(this@MainActivity).sorted().forEach { arr.put(it) }
            return arr.toString()
        }

        @JavascriptInterface
        fun setCallAnnouncerEnabled(enabled: Boolean): Boolean {
            JarvisPreferences.setCallAnnouncerEnabled(this@MainActivity, enabled)
            return true
        }

        @JavascriptInterface
        fun isCallAnnouncerEnabled(): Boolean =
            JarvisPreferences.isCallAnnouncerEnabled(this@MainActivity)

        @JavascriptInterface
        fun requestSinglePermission(key: String?): Boolean {
            val perms = when (key?.trim()?.lowercase()) {
                "mic" -> arrayOf(Manifest.permission.RECORD_AUDIO)
                "notifications" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    arrayOf(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    return true
                }
                "contacts" -> arrayOf(Manifest.permission.READ_CONTACTS)
                "phone" -> arrayOf(
                    Manifest.permission.READ_PHONE_STATE,
                    Manifest.permission.READ_CALL_LOG
                )
                else -> return false
            }
            runOnUiThread {
                singlePermissionLauncher.launch(perms)
            }
            return true
        }

        @JavascriptInterface
        fun openBatteryOptimizationSettings(): Boolean {
            return openSystemSetting("battery")
        }

        @JavascriptInterface
        fun setTtsLanguage(lang: String?) {
            JarvisPreferences.setTtsLanguage(this@MainActivity, lang ?: "hi-IN")
        }

        @JavascriptInterface
        fun speakLocalAnnouncement(text: String?) {
            val clean = text?.trim()?.take(280).orEmpty()
            if (clean.isNotEmpty()) {
                JarvisSpeechManager.speakLocal(this@MainActivity, clean)
            }
        }

        @JavascriptInterface
        fun getPermissionStatusJson(): String {
            val obj = JSONObject()
            val allowedArr = JSONArray()
            JarvisPreferences.getAllowedReaderApps(this@MainActivity).sorted().forEach { allowedArr.put(it) }

            obj.put("mic", hasPermission(Manifest.permission.RECORD_AUDIO))
            obj.put(
                "notifications",
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    hasPermission(Manifest.permission.POST_NOTIFICATIONS)
                } else {
                    true
                }
            )
            obj.put("notificationAccess", this@MainActivity.isNotificationAccessGranted())
            obj.put("accessibility", JarvisAccessibilityService.isConnected())
            obj.put("contacts", hasPermission(Manifest.permission.READ_CONTACTS))
            obj.put("phoneState", hasPermission(Manifest.permission.READ_PHONE_STATE))
            obj.put("batteryUnrestricted", isBatteryUnrestricted())
            obj.put("manufacturer", Build.MANUFACTURER ?: "Android")
            obj.put("brand", Build.BRAND ?: "Android")
            obj.put("model", Build.MODEL ?: "Device")
            obj.put("sdkInt", Build.VERSION.SDK_INT)
            obj.put("oemKey", detectOemKey())
            obj.put("notifReaderEnabled", JarvisPreferences.isNotifReaderEnabled(this@MainActivity))
            obj.put("hideOtp", JarvisPreferences.isHideOtpEnabled(this@MainActivity))
            obj.put("callAnnouncerEnabled", JarvisPreferences.isCallAnnouncerEnabled(this@MainActivity))
            obj.put("backgroundEnabled", JarvisPreferences.isBackgroundEnabled(this@MainActivity))
            obj.put("backgroundRunning", JarvisForegroundService.isRunning)
            obj.put("torchOn", torchEnabled)
            obj.put("volumePercent", readVolumePercent())
            obj.put("allowedReaderApps", allowedArr)
            return obj.toString()
        }
    }

    override fun onDestroy() {
        pendingPermissionRequest?.deny()
        pendingPermissionRequest = null
        JarvisSpeechManager.stop()
        if (torchEnabled) {
            try {
                val manager = getSystemService(Context.CAMERA_SERVICE) as CameraManager
                findTorchCameraId()?.let { manager.setTorchMode(it, false) }
            } catch (_: Exception) {
                // ignore
            }
        }
        webView.destroy()
        super.onDestroy()
    }
}
