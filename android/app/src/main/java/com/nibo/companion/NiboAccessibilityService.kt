package com.nibo.companion

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Toast

/**
 * User-enabled, command-driven accessibility bridge.
 * It never observes screen content continuously and only acts after an explicit
 * command is passed by the trusted NIBO app.
 */
class NiboAccessibilityService : AccessibilityService() {

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        // No screen scraping, key logging, or background monitoring.
    }

    override fun onInterrupt() = Unit

    override fun onServiceConnected() {
        super.onServiceConnected()
        activeService = this
    }

    override fun onDestroy() {
        if (activeService === this) activeService = null
        super.onDestroy()
    }

    fun execute(command: String): Boolean {
        return when {
            command == "back" -> performGlobalAction(GLOBAL_ACTION_BACK)
            command == "home" -> performGlobalAction(GLOBAL_ACTION_HOME)
            command == "scroll_down" -> scroll(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
            command == "scroll_up" -> scroll(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)
            command.startsWith("tap_text:") -> tapVisibleText(command.removePrefix("tap_text:"))
            command.startsWith("open_app:") -> openApp(command.removePrefix("open_app:"))
            else -> false
        }
    }

    private fun openApp(raw: String): Boolean {
        val packageName = when (raw.trim().lowercase()) {
            "whatsapp" -> "com.whatsapp"
            "youtube" -> "com.google.android.youtube"
            "chrome" -> "com.android.chrome"
            "instagram" -> "com.instagram.android"
            "facebook" -> "com.facebook.katana"
            "settings" -> "com.android.settings"
            else -> return false
        }
        val launch = packageManager.getLaunchIntentForPackage(packageName) ?: return false
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return try {
            startActivity(launch)
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun scroll(action: Int): Boolean {
        val root = rootInActiveWindow ?: return false
        return findScrollable(root)?.performAction(action) ?: false
    }

    private fun findScrollable(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        if (node.isScrollable) return node
        for (index in 0 until node.childCount) {
            val found = node.getChild(index)?.let(::findScrollable)
            if (found != null) return found
        }
        return null
    }

    private fun tapVisibleText(raw: String): Boolean {
        val target = raw.trim()
        if (target.isEmpty() || target.length > 80 || isSensitiveLabel(target)) return false
        val root = rootInActiveWindow ?: return false
        val matches = root.findAccessibilityNodeInfosByText(target).orEmpty()
        val node = matches.firstOrNull { it.isVisibleToUser && (it.isClickable || it.parent?.isClickable == true) }
            ?: return false
        return if (node.isClickable) node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
        else node.parent?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true
    }

    private fun isSensitiveLabel(label: String): Boolean {
        val value = label.lowercase()
        val blocked = listOf(
            "send", "delete", "buy", "purchase", "pay", "confirm", "transfer",
            "إرسال", "ارسال", "حذف", "شراء", "دفع", "تأكيد", "تحويل",
            "envoyer", "supprimer", "acheter", "payer", "confirmer"
        )
        return blocked.any { value.contains(it) }
    }

    companion object {
        @Volatile private var activeService: NiboAccessibilityService? = null

        fun run(command: String): Boolean = activeService?.execute(command) ?: false
        fun isEnabled(): Boolean = activeService != null
    }
}
