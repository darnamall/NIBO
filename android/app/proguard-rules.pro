# Preserve NIBO JavaScript bridge methods in release builds
-keepclassmembers class com.nibo.companion.MainActivity$NiboNativeBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*
