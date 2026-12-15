package com.nibo.companion

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.view.animation.AccelerateDecelerateInterpolator
import androidx.core.app.NotificationCompat
import kotlin.math.abs

/**
 * Floating NIBO: a single draggable robot bubble that expands into a compact
 * companion panel. Voice and full chat actions open the trusted NIBO app;
 * the overlay itself never records audio or pretends to run a second chat session.
 */
class FloatingNiboService : Service() {

    private var windowManager: WindowManager? = null
    private var rootContainer: LinearLayout? = null
    private var expandedPanel: LinearLayout? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var idleAnimator: ValueAnimator? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        isRunning = true
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }

        createNotificationChannel()
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        if (rootContainer == null) attachFloatingBubble()
        return START_STICKY
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun attachFloatingBubble() {
        val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        windowManager = wm

        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val bubbleSize = dp(60)
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(12)
            y = dp(180)
        }
        layoutParams = params

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.START
            setPadding(dp(2), dp(2), dp(2), dp(2))
        }

        val bubble = ImageView(this).apply {
            setImageResource(R.drawable.ic_nibo_splash)
            scaleType = ImageView.ScaleType.CENTER_CROP
            contentDescription = getString(R.string.app_name)
            val pad = dp(3)
            setPadding(pad, pad, pad, pad)
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#0B1220"))
                setStroke(dp(2), Color.parseColor("#22D3EE"))
            }
            elevation = dp(8).toFloat()
        }

        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            setPadding(dp(16), dp(14), dp(16), dp(14))
            background = roundedBackground("#F20B1220", "#6622D3EE", 22)
            elevation = dp(12).toFloat()
        }

        panel.addView(TextView(this).apply {
            text = getString(R.string.floating_panel_title)
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setTypeface(null, android.graphics.Typeface.BOLD)
        })
        panel.addView(TextView(this).apply {
            text = getString(R.string.floating_panel_message)
            setTextColor(Color.parseColor("#CBD5E1"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setPadding(0, dp(6), 0, dp(12))
        })
        panel.addView(createPanelAction(
            getString(R.string.floating_action_talk), "#22D3EE", "#0B1220"
        ) { openMainApp(openVoice = true) })
        panel.addView(createPanelAction(
            getString(R.string.floating_action_open_chat), "#26364D", "#F7F9FC"
        ) { openMainApp(openVoice = false) })
        panel.addView(createPanelAction(
            getString(R.string.floating_action_collapse), "#26364D", "#CBD5E1"
        ) { setExpanded(false) })
        panel.addView(createPanelAction(
            getString(R.string.floating_action_hide), "#3A2430", "#FDA4AF"
        ) { stopSelf() })

        val panelParams = LinearLayout.LayoutParams(dp(224), LinearLayout.LayoutParams.WRAP_CONTENT)
            .apply { topMargin = dp(10) }

        container.addView(bubble, LinearLayout.LayoutParams(bubbleSize, bubbleSize))
        container.addView(panel, panelParams)

        var startX = 0
        var startY = 0
        var touchStartX = 0f
        var touchStartY = 0f
        var moved = false
        val touchSlop = dp(6)

        bubble.setOnTouchListener { _, event ->
            val currentParams = layoutParams ?: return@setOnTouchListener false
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    startX = currentParams.x
                    startY = currentParams.y
                    touchStartX = event.rawX
                    touchStartY = event.rawY
                    moved = false
                    stopIdleMotion()
                    container.translationY = 0f
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - touchStartX).toInt()
                    val dy = (event.rawY - touchStartY).toInt()
                    if (abs(dx) > touchSlop || abs(dy) > touchSlop) moved = true
                    val (maxX, maxY) = getScreenBounds(wm, bubbleSize)
                    currentParams.x = (startX + dx).coerceIn(0, maxX)
                    currentParams.y = (startY + dy).coerceIn(dp(24), maxY)
                    if (container.windowToken != null) {
                        try {
                            wm.updateViewLayout(container, currentParams)
                        } catch (_: IllegalArgumentException) {
                            // Overlay has already been detached.
                        }
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!moved) setExpanded(panel.visibility != View.VISIBLE)
                    startIdleMotion(container)
                    true
                }
                else -> false
            }
        }

        try {
            wm.addView(container, params)
            rootContainer = container
            expandedPanel = panel
            startIdleMotion(container)
        } catch (_: Exception) {
            stopSelf()
        }
    }

    /** Gentle idle bob: pauses while the user touches/drags the companion. */
    private fun startIdleMotion(target: View) {
        if (idleAnimator?.isRunning == true || target.windowToken == null) return
        idleAnimator = ValueAnimator.ofFloat(0f, -dp(5).toFloat(), 0f).apply {
            duration = 1900L
            repeatCount = ValueAnimator.INFINITE
            interpolator = AccelerateDecelerateInterpolator()
            addUpdateListener { animator ->
                if (target.windowToken != null) target.translationY = animator.animatedValue as Float
            }
            start()
        }
    }

    private fun stopIdleMotion() {
        idleAnimator?.cancel()
        idleAnimator = null
    }

    private fun setExpanded(expanded: Boolean) {
        expandedPanel?.visibility = if (expanded) View.VISIBLE else View.GONE
    }

    private fun roundedBackground(fill: String, stroke: String, radiusDp: Int) =
        GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            cornerRadius = dp(radiusDp).toFloat()
            setColor(Color.parseColor(fill))
            setStroke(dp(1), Color.parseColor(stroke))
        }

    private fun createPanelAction(
        label: String,
        backgroundHex: String,
        textHex: String,
        onClick: () -> Unit
    ): TextView = TextView(this).apply {
        text = label
        setTextColor(Color.parseColor(textHex))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTypeface(null, android.graphics.Typeface.BOLD)
        gravity = Gravity.CENTER
        setPadding(dp(12), dp(10), dp(12), dp(10))
        background = roundedBackground(backgroundHex, "#334F647D", 16)
        isClickable = true
        isFocusable = true
        setOnClickListener { onClick() }
        layoutParams = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(6) }
    }

    private fun getScreenBounds(wm: WindowManager, itemSize: Int): Pair<Int, Int> {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val bounds = wm.currentWindowMetrics.bounds
            Pair(
                (bounds.width() - itemSize).coerceAtLeast(0),
                (bounds.height() - itemSize).coerceAtLeast(0)
            )
        } else {
            val dm = resources.displayMetrics
            Pair(
                (dm.widthPixels - itemSize).coerceAtLeast(0),
                (dm.heightPixels - itemSize).coerceAtLeast(0)
            )
        }
    }

    private fun openMainApp(openVoice: Boolean) {
        val launchIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                Intent.FLAG_ACTIVITY_SINGLE_TOP or
                Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(MainActivity.EXTRA_OPEN_VOICE, openVoice)
        }
        startActivity(launchIntent)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                getString(R.string.floating_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = getString(R.string.floating_channel_desc)
                setShowBadge(false)
            }
            getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val openPending = PendingIntent.getActivity(
            this, REQ_OPEN,
            Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val talkPending = PendingIntent.getActivity(
            this, REQ_TALK,
            Intent(this, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra(MainActivity.EXTRA_OPEN_VOICE, true)
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val stopPending = PendingIntent.getService(
            this, REQ_STOP,
            Intent(this, FloatingNiboService::class.java).apply { action = ACTION_STOP },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(getString(R.string.floating_notification_title))
            .setContentText(getString(R.string.floating_notification_text))
            .setSmallIcon(R.drawable.ic_floating_notification)
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openPending)
            .addAction(0, getString(R.string.floating_action_talk), talkPending)
            .addAction(0, getString(R.string.floating_action_hide), stopPending)
            .build()
    }

    private fun dp(value: Int): Int = TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP,
        value.toFloat(),
        resources.displayMetrics
    ).toInt()

    override fun onDestroy() {
        stopIdleMotion()
        rootContainer?.translationY = 0f
        isRunning = false
        rootContainer?.let { view ->
            try {
                windowManager?.removeView(view)
            } catch (_: IllegalArgumentException) {
                // Already detached.
            }
        }
        rootContainer = null
        expandedPanel = null
        super.onDestroy()
    }

    companion object {
        private const val CHANNEL_ID = "nibo_floating_companion"
        private const val NOTIFICATION_ID = 4102
        private const val REQ_OPEN = 100
        private const val REQ_TALK = 101
        private const val REQ_STOP = 102
        const val ACTION_STOP = "com.nibo.companion.action.STOP_FLOATING"

        @Volatile
        var isRunning: Boolean = false
            private set

        fun start(context: Context) {
            val intent = Intent(context, FloatingNiboService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, FloatingNiboService::class.java))
        }
    }
}
