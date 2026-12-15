package com.nibo.companion

import android.Manifest
import android.annotation.SuppressLint
import android.app.Dialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.webkit.WebViewAssetLoader

/**
 * MainActivity hosts the NIBO web application inside a hardened WebView
 * with explicit runtime permissions for microphone voice chat, notifications,
 * and the optional Floating NIBO overlay service.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var authPopupDialog: Dialog? = null
    private var authPopupWebView: WebView? = null
    private var pendingWebAudioRequest: PermissionRequest? = null
    private var pendingOpenVoice: Boolean = false
    private var startFloatingAfterNotificationPermission: Boolean = false

    private val appUrl = "https://appassets.androidplatform.net/assets/nibo-web/index.html"
    private val appHost = "appassets.androidplatform.net"
    private val assetLoader: WebViewAssetLoader by lazy {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
    }

    private val requestMicPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val req = pendingWebAudioRequest
        pendingWebAudioRequest = null
        if (req != null) {
            if (granted) {
                req.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
            } else {
                req.deny()
            }
        }
    }

    private val requestNotificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val shouldStart = startFloatingAfterNotificationPermission
        startFloatingAfterNotificationPermission = false
        if (shouldStart && Settings.canDrawOverlays(this)) {
            if (!granted) {
                Toast.makeText(
                    this,
                    getString(R.string.notification_permission_message),
                    Toast.LENGTH_SHORT
                ).show()
            }
            FloatingNiboService.start(this)
            toastRes(R.string.floating_started)
            pushFloatingStateToWeb()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true)
        }

        webView = WebView(this)
        setContentView(webView)

        configureWebView(webView)
        setupBackNavigation()

        if (intent?.getBooleanExtra(EXTRA_OPEN_VOICE, false) == true) {
            pendingOpenVoice = true
        }

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(appUrl)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView(target: WebView) {
        with(target.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            loadWithOverviewMode = true
            useWideViewPort = true
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(true)
            javaScriptCanOpenWindowsAutomatically = true
        }

        target.addJavascriptInterface(NiboNativeBridge(), "NiboAndroid")

        target.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): android.webkit.WebResourceResponse? {
                val requestUrl = request?.url ?: return null
                return assetLoader.shouldInterceptRequest(requestUrl)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase().orEmpty()
                val host = uri.host?.lowercase().orEmpty()

                if (scheme != "http" && scheme != "https") {
                    openExternal(uri)
                    return true
                }

                // Keep NIBO app origin and Firebase / Google Sign-In domains inside WebView
                if (isAllowedInternalHost(host)) {
                    return false
                }

                openExternal(uri)
                return true
            }

            override fun onReceivedSslError(
                view: WebView?,
                handler: SslErrorHandler?,
                error: SslError?
            ) {
                // Never bypass TLS certificate errors
                handler?.cancel()
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (isTrustedOrigin(url)) {
                    pushFloatingStateToWeb()
                    if (pendingOpenVoice) {
                        pendingOpenVoice = false
                        dispatchOpenVoiceEvent()
                    }
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    showOfflineFallback()
                }
            }
        }

        target.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val originHost = request.origin?.host.orEmpty()
                    if (!originHost.equals(appHost, ignoreCase = true)) {
                        request.deny()
                        return@runOnUiThread
                    }

                    val wantsAudio = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                    if (!wantsAudio) {
                        request.deny()
                        return@runOnUiThread
                    }

                    if (hasRecordAudioPermission()) {
                        request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                    } else {
                        pendingWebAudioRequest?.deny()
                        pendingWebAudioRequest = request
                        showMicRationaleAndRequest()
                    }
                }
            }

            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?
            ): Boolean {
                // Support Firebase Auth Google Sign-In popup windows safely
                val popup = createAuthPopupWebView()
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false
                transport.webView = popup
                resultMsg.sendToTarget()
                return true
            }

            override fun onCloseWindow(window: WebView?) {
                dismissAuthPopup()
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createAuthPopupWebView(): WebView {
        dismissAuthPopup()
        val popup = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.setSupportMultipleWindows(false)
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            webViewClient = object : WebViewClient() {
                override fun onReceivedSslError(
                    view: WebView?,
                    handler: SslErrorHandler?,
                    error: SslError?
                ) {
                    handler?.cancel()
                }
            }
            webChromeClient = object : WebChromeClient() {
                override fun onCloseWindow(window: WebView?) {
                    dismissAuthPopup()
                }
            }
        }

        val dialog = Dialog(this, android.R.style.Theme_DeviceDefault_Light_NoActionBar).apply {
            setContentView(popup)
            setOnDismissListener {
                popup.destroy()
                authPopupWebView = null
                authPopupDialog = null
            }
        }
        authPopupWebView = popup
        authPopupDialog = dialog
        dialog.show()
        return popup
    }

    private fun dismissAuthPopup() {
        authPopupDialog?.let { if (it.isShowing) it.dismiss() }
        authPopupWebView = null
        authPopupDialog = null
    }

    private fun showMicRationaleAndRequest() {
        AlertDialog.Builder(this)
            .setTitle(R.string.mic_permission_title)
            .setMessage(R.string.mic_permission_message)
            .setPositiveButton(R.string.action_allow) { _, _ ->
                requestMicPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
            }
            .setNegativeButton(R.string.action_not_now) { _, _ ->
                pendingWebAudioRequest?.deny()
                pendingWebAudioRequest = null
            }
            .setOnCancelListener {
                pendingWebAudioRequest?.deny()
                pendingWebAudioRequest = null
            }
            .show()
    }

    private fun showOverlayRationaleAndOpenSettings() {
        AlertDialog.Builder(this)
            .setTitle(R.string.overlay_permission_title)
            .setMessage(R.string.overlay_permission_message)
            .setPositiveButton(R.string.action_open_settings) { _, _ ->
                val intent = Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:$packageName")
                )
                try {
                    startActivity(intent)
                } catch (_: ActivityNotFoundException) {
                    toastRes(R.string.floating_permission_needed)
                }
            }
            .setNegativeButton(R.string.action_not_now, null)
            .show()
    }

    private fun requestStartFloating(): Boolean {
        if (!Settings.canDrawOverlays(this)) {
            showOverlayRationaleAndOpenSettings()
            return false
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
            != PackageManager.PERMISSION_GRANTED
        ) {
            startFloatingAfterNotificationPermission = true
            requestNotificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            return false
        }

        FloatingNiboService.start(this)
        toastRes(R.string.floating_started)
        pushFloatingStateToWeb()
        return true
    }

    private fun showOfflineFallback() {
        val title = escapeHtml(getString(R.string.offline_title))
        val message = escapeHtml(getString(R.string.offline_message))
        val retry = escapeHtml(getString(R.string.action_retry))
        val html = """
            <!doctype html>
            <html lang="en">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <style>
                body {
                  margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                  background: #0B1220; color: #F7F9FC; padding: 24px; text-align: center;
                }
                .card {
                  max-width: 340px; padding: 28px 24px; border-radius: 24px;
                  background: #111B2E; border: 1px solid rgba(34, 211, 238, 0.25);
                }
                h1 { font-size: 20px; margin: 0 0 10px; }
                p { font-size: 14px; color: #94A3B8; line-height: 1.5; margin: 0 0 22px; }
                button {
                  background: #06B6D4; color: #0B1220; border: 0; border-radius: 999px;
                  padding: 12px 28px; font-size: 14px; font-weight: 600; cursor: pointer;
                }
              </style>
            </head>
            <body>
              <div class="card">
                <h1>$title</h1>
                <p>$message</p>
                <button onclick="if (window.NiboAndroid) NiboAndroid.retryLoad();">$retry</button>
              </div>
            </body>
            </html>
        """.trimIndent()
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    }

    private fun setupBackNavigation() {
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

    private fun hasRecordAudioPermission(): Boolean {
        return ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun isAllowedInternalHost(host: String): Boolean {
        if (host.equals(appHost, ignoreCase = true)) return true
        val authDomains = listOf(
            "accounts.google.com",
            "apis.google.com",
            "firebaseapp.com",
            "googleapis.com",
            "gstatic.com",
            "googleusercontent.com",
            "web.app"
        )
        return authDomains.any { domain ->
            host.equals(domain, ignoreCase = true) || host.endsWith(".$domain", ignoreCase = true)
        }
    }

    private fun isTrustedOrigin(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val host = Uri.parse(url).host.orEmpty()
        return host.equals(appHost, ignoreCase = true)
    }

    private fun openExternal(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: ActivityNotFoundException) {
            // No handler installed on device
        }
    }

    private fun dispatchOpenVoiceEvent() {
        webView.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('nibo:open-voice'));",
            null
        )
    }

    private fun pushFloatingStateToWeb() {
        val active = FloatingNiboService.isRunning
        val permitted = Settings.canDrawOverlays(this)
        val js = "window.dispatchEvent(new CustomEvent('nibo:floating-state', { detail: { active: $active, permitted: $permitted } }));"
        webView.post { webView.evaluateJavascript(js, null) }
    }

    private fun toastRes(resId: Int) {
        Toast.makeText(this, getString(resId), Toast.LENGTH_SHORT).show()
    }

    private fun escapeHtml(raw: String): String {
        return raw
            .replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.getBooleanExtra(EXTRA_OPEN_VOICE, false)) {
            if (isTrustedOrigin(webView.url)) {
                dispatchOpenVoiceEvent()
            } else {
                pendingOpenVoice = true
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        if (isTrustedOrigin(webView.url)) {
            pushFloatingStateToWeb()
        }
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onDestroy() {
        dismissAuthPopup()
        pendingWebAudioRequest?.deny()
        pendingWebAudioRequest = null
        webView.destroy()
        super.onDestroy()
    }

    /**
     * JavaScript bridge exposed as `window.NiboAndroid` to the trusted NIBO origin only.
     */
    inner class NiboNativeBridge {

        @JavascriptInterface
        fun isAndroidHost(): Boolean = true

        @JavascriptInterface
        fun getAppVersion(): String = BuildConfig.VERSION_NAME

        @JavascriptInterface
        fun isOverlayPermitted(): Boolean = Settings.canDrawOverlays(this@MainActivity)

        @JavascriptInterface
        fun isFloatingActive(): Boolean = FloatingNiboService.isRunning

        @JavascriptInterface
        fun enableFloatingNibo() {
            runOnUiThread {
                if (isTrustedOrigin(webView.url)) {
                    requestStartFloating()
                }
            }
        }

        @JavascriptInterface
        fun disableFloatingNibo() {
            runOnUiThread {
                if (isTrustedOrigin(webView.url)) {
                    FloatingNiboService.stop(this@MainActivity)
                    toastRes(R.string.floating_stopped)
                    pushFloatingStateToWeb()
                }
            }
        }

        @JavascriptInterface
        fun openAccessibilitySettings() {
            runOnUiThread {
                if (isTrustedOrigin(webView.url)) {
                    try {
                        startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                    } catch (_: ActivityNotFoundException) {
                        toastRes(R.string.accessibility_not_enabled)
                    }
                }
            }
        }

        @JavascriptInterface
        fun isDeviceControlEnabled(): Boolean = NiboAccessibilityService.isEnabled()

        @JavascriptInterface
        fun runDeviceCommand(command: String): Boolean {
            val safe = command.trim().take(100)
            val allowed = safe == "back" || safe == "home" || safe == "scroll_down" || safe == "scroll_up" ||
                safe.matches(Regex("open_app:(whatsapp|youtube|chrome|instagram|facebook|settings)")) ||
                safe.startsWith("tap_text:") && safe.length in 10..89 && !safe.contains('\n') && !safe.contains('\r')
            if (!allowed) return false
            runOnUiThread {
                if (!isTrustedOrigin(webView.url)) return@runOnUiThread
                if (!NiboAccessibilityService.isEnabled()) {
                    toastRes(R.string.accessibility_not_enabled)
                    return@runOnUiThread
                }
                if (!NiboAccessibilityService.run(safe)) toastRes(R.string.device_command_failed)
            }
            return true
        }

        @JavascriptInterface
        fun openAppSettings() {
            runOnUiThread {
                if (isTrustedOrigin(webView.url)) {
                    val intent = Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:$packageName")
                    )
                    try {
                        startActivity(intent)
                    } catch (_: ActivityNotFoundException) {
                        // Ignore
                    }
                }
            }
        }

        @JavascriptInterface
        fun retryLoad() {
            runOnUiThread {
                webView.loadUrl(appUrl)
            }
        }
    }

    companion object {
        const val EXTRA_OPEN_VOICE = "com.nibo.companion.EXTRA_OPEN_VOICE"
    }
}
