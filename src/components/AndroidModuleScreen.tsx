import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Info,
  Layers,
  Mic,
  Settings,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  disableFloatingNibo,
  enableFloatingNibo,
  getFloatingState,
  getNativeAppVersion,
  isAndroidApp,
  openNativeAppSettings,
  openAccessibilitySettings,
  isNativeDeviceControlEnabled,
  subscribeFloatingState,
} from '../lib/androidBridge';

export function AndroidModuleScreen({ onBack }: { onBack: () => void }) {
  const inAndroid = isAndroidApp();
  const appVersion = getNativeAppVersion();
  const [floating, setFloating] = useState(() => getFloatingState());
  const [deviceControlEnabled, setDeviceControlEnabled] = useState(() => isNativeDeviceControlEnabled());

  useEffect(() => {
    if (!inAndroid) return;
    setFloating(getFloatingState());
    setDeviceControlEnabled(isNativeDeviceControlEnabled());
    const unsubscribe = subscribeFloatingState(setFloating);
    const refresh = window.setInterval(() => setDeviceControlEnabled(isNativeDeviceControlEnabled()), 1200);
    return () => { unsubscribe(); window.clearInterval(refresh); };
  }, [inAndroid]);

  return (
    <div className="w-full max-w-4xl mx-auto px-4 py-5 pb-24 lg:pb-12 space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold">Android & Floating NIBO Module</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {inAndroid
              ? `Running inside native Android host${appVersion ? ` · v${appVersion}` : ''}`
              : 'Complete Gradle Android Studio project prepared in /android'}
          </p>
        </div>
      </div>

      {inAndroid ? (
        <>
        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold">Floating NIBO Overlay</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {floating.active
                  ? 'Floating NIBO bubble is currently shown above other apps.'
                  : floating.permitted
                  ? 'Overlay permission is granted. Turn on Floating NIBO whenever you want quick access.'
                  : 'Requires "Display over other apps" permission before the bubble can start.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {floating.active ? (
                <button
                  type="button"
                  onClick={() => disableFloatingNibo()}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Hide Floating NIBO
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => enableFloatingNibo()}
                  className="px-4 py-2 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white text-xs font-semibold whitespace-nowrap"
                >
                  Enable Floating NIBO
                </button>
              )}
              <button
                type="button"
                onClick={() => openNativeAppSettings()}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Open Android app settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold">NIBO Device Control</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {deviceControlEnabled
                  ? 'Device control is enabled. Give NIBO a clear spoken command.'
                  : 'Optional: enable Accessibility so NIBO can carry out commands you explicitly give.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAccessibilitySettings()}
              className="px-4 py-2 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white text-xs font-semibold whitespace-nowrap"
            >
              {deviceControlEnabled ? 'Accessibility Settings' : 'Enable Device Control'}
            </button>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Supports opening selected apps, Back, Home, scrolling, and tapping a named visible control. NIBO does not continuously read your screen. Sending messages, deleting content, payments, and purchases are blocked.
          </p>
        </section>
        </>
      ) : (
        <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-200 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            A web browser cannot float over other Android apps, and this build environment does not include Java, Gradle, or the Android SDK. No APK binary has been generated here. Open <code>/android</code> in Android Studio to compile your Debug APK, Release APK, or Google Play AAB directly.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            icon: Layers,
            title: 'Display Over Apps',
            desc: 'Requests SYSTEM_ALERT_WINDOW via Android Settings with a clear rationale dialog before FloatingNiboService starts.',
          },
          {
            icon: Mic,
            title: 'User-Controlled Accessibility',
            desc: 'Only runs explicit allowlisted commands after you enable Android Accessibility. Sensitive actions such as send, delete, and payment are blocked.',
          },
          {
            icon: ShieldCheck,
            title: 'Android 14+ Compliant',
            desc: 'Uses foregroundServiceType="specialUse", API 33+ POST_NOTIFICATIONS, HTTPS-only release network config, and one-tap Hide.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5"
            >
              <Icon className="w-5 h-5 text-[#0891B2] dark:text-[#22D3EE]" />
              <h2 className="font-display text-sm font-semibold mt-3">{item.title}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                {item.desc}
              </p>
            </div>
          );
        })}
      </div>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-[#7C3AED]" />
          <h2 className="font-display text-base font-semibold">Included Android Studio Project Files</h2>
        </div>
        <ul className="text-xs font-mono text-slate-600 dark:text-slate-300 space-y-1.5">
          <li>· /android/settings.gradle.kts, build.gradle.kts, gradle.properties</li>
          <li>· /android/app/build.gradle.kts (AGP 8.7.2, Kotlin 2.0.21, SDK 35)</li>
          <li>· /android/app/src/main/AndroidManifest.xml</li>
          <li>· /android/app/src/main/java/com/nibo/companion/MainActivity.kt</li>
          <li>· /android/app/src/main/java/com/nibo/companion/FloatingNiboService.kt</li>
          <li>· /android/app/src/main/java/com/nibo/companion/NiboAccessibilityService.kt</li>
          <li>· /android/app/src/main/res/mipmap-* (ic_launcher &amp; round PNGs + adaptive XML)</li>
          <li>· /android/app/src/main/res/drawable-nodpi/ic_nibo_splash.png &amp; ic_nibo_foreground.png</li>
          <li>· /android/app/src/main/res/values, values-ar, values-fr, values-night, xml/network_security_config.xml</li>
          <li>· /android/keystore.properties.example &amp; /android/README_ANDROID.md</li>
        </ul>
      </section>

      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3">
        <h2 className="font-display text-base font-semibold">Build APK / AAB Locally</h2>
        <ol className="text-sm text-slate-600 dark:text-slate-300 space-y-2 list-decimal list-inside">
          <li>Open the <code>/android</code> folder in Android Studio (JDK 17, Android SDK 35).</li>
          <li>Verify <code>NIBO_APP_URL</code> in <code>android/app/build.gradle.kts</code> points to your deployed HTTPS NIBO URL.</li>
          <li>Run <code>gradle assembleDebug</code> (or Android Studio Build APK) to produce <code>app-debug.apk</code>.</li>
          <li>For Play Store / Release: copy <code>keystore.properties.example</code> to <code>keystore.properties</code>, then run <code>gradle assembleRelease</code> or <code>gradle bundleRelease</code>.</li>
        </ol>
      </section>
    </div>
  );
}
