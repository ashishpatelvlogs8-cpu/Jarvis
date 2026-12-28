package com.jarvis.voiceassistant

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Explicit-command-only Accessibility helper.
 * - Executes HOME, BACK, RECENTS, scroll, or tapping visible buttons by label
 *   ONLY when the user explicitly requests an action.
 * - NEVER reads password fields or logs screen content in the background.
 */
class JarvisAccessibilityService : AccessibilityService() {

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // Intentionally no passive spying or background screen logging.
    }

    override fun onInterrupt() {
        // No continuous action to interrupt.
    }

    override fun onUnbind(intent: android.content.Intent?): Boolean {
        if (instance === this) instance = null
        return super.onUnbind(intent)
    }

    fun performNav(action: String): Boolean {
        return when (action.lowercase()) {
            "home" -> performGlobalAction(GLOBAL_ACTION_HOME)
            "back" -> performGlobalAction(GLOBAL_ACTION_BACK)
            "recents" -> performGlobalAction(GLOBAL_ACTION_RECENTS)
            "notifications" -> performGlobalAction(GLOBAL_ACTION_NOTIFICATIONS)
            else -> false
        }
    }

    fun clickVisibleLabel(label: String): Boolean {
        val target = label.trim().lowercase()
        if (target.isEmpty() || target.length > 80) return false
        val root = rootInActiveWindow ?: return false
        return try {
            findAndClick(root, target)
        } finally {
            root.recycle()
        }
    }

    private fun findAndClick(node: AccessibilityNodeInfo?, targetLower: String): Boolean {
        if (node == null || node.isPassword) return false
        val text = node.text?.toString()?.trim()?.lowercase().orEmpty()
        val desc = node.contentDescription?.toString()?.trim()?.lowercase().orEmpty()
        if ((text == targetLower || desc == targetLower || text.contains(targetLower)) && node.isClickable) {
            return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
        }
        if (text == targetLower || desc == targetLower) {
            val parent = node.parent
            if (parent != null) {
                try {
                    if (parent.isClickable) {
                        return parent.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                    }
                } finally {
                    parent.recycle()
                }
            }
        }
        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            val clicked = findAndClick(child, targetLower)
            child.recycle()
            if (clicked) return true
        }
        return false
    }

    companion object {
        @Volatile
        var instance: JarvisAccessibilityService? = null
            private set

        fun isConnected(): Boolean = instance != null
    }
}
