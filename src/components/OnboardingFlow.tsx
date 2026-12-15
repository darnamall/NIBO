import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, ArrowRight, Bell, Check, Globe, Layers, Mic, ShieldCheck, User } from 'lucide-react';
import {
  INTEREST_OPTIONS,
  LANGUAGE_OPTIONS,
  NIBO_IMAGES,
  type LanguageCode,
  type PersonalityMode,
  type UserProfile,
} from '../types/nibo';
import { getText, isRtl } from '../i18n/translations';
import { NiboLogo } from './SplashAndBrand';

interface OnboardingProps {
  profile: UserProfile;
  authBusy: boolean;
  onUpdateDraft: (patch: Partial<UserProfile>) => void;
  onGoogleSignIn: () => Promise<void>;
  onCompleteGuest: () => void;
  onFinishSignedIn: () => void;
  isSignedIn: boolean;
}

const TOTAL_STEPS = 5;

function SafeOnboardingImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0B1220] via-[#1E293B] to-[#312E81] text-white rounded-2xl p-6">
        <NiboLogo size={64} />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover rounded-2xl"
    />
  );
}

export function OnboardingFlow({
  profile,
  authBusy,
  onUpdateDraft,
  onGoogleSignIn,
  onCompleteGuest,
  onFinishSignedIn,
  isSignedIn,
}: OnboardingProps) {
  const [step, setStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const lang: LanguageCode = profile.language;
  const rtl = isRtl(lang);
  const t = (k: string) => getText(lang, k);

  const toggleInterest = (item: string) => {
    const exists = profile.interests.includes(item);
    const next = exists
      ? profile.interests.filter((x) => x !== item)
      : [...profile.interests, item].slice(0, 8);
    onUpdateDraft({ interests: next });
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    try {
      await onGoogleSignIn();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in could not be completed.');
    }
  };

  const heroImg =
    step === 0
      ? NIBO_IMAGES.onboardingWelcome
      : step === 2 || step === 3
        ? NIBO_IMAGES.onboardingVoice
        : NIBO_IMAGES.onboardingGames;

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#F7F9FC] dark:bg-[#090E1A] text-[#0B1220] dark:text-[#F1F5F9] flex flex-col"
    >
      {/* Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <NiboLogo size={34} />
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            NIBO
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            {step + 1} / {TOTAL_STEPS}
          </span>
          {step < TOTAL_STEPS - 1 && (
            <button
              type="button"
              onClick={() => setStep(TOTAL_STEPS - 1)}
              className="px-3 py-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {t('onb_skip')}
            </button>
          )}
        </div>
      </header>

      {/* Main Content Split */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-5 pb-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-stretch">
          {/* Visual Column */}
          <div className="aspect-[4/3] lg:aspect-auto lg:min-h-[460px] rounded-3xl overflow-hidden bg-slate-200 dark:bg-slate-900">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0.4, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.4 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="w-full h-full"
              >
                <SafeOnboardingImage src={heroImg} alt="NIBO companion illustration" />
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Interactive Step Column */}
          <div className="flex flex-col justify-between bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                {step === 0 && (
                  <>
                    <p className="text-xs font-medium text-[#0891B2] dark:text-[#22D3EE]">
                      {t('slogan')}
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                      {t('onb_welcome_title')}
                    </h1>
                    <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                      {t('onb_welcome_sub')}
                    </p>
                    <div className="pt-2 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                      <p>Interactive 3D character with 11 live expressions</p>
                      <p>Voice & text chat in English, Arabic, Tunisian Arabic & French</p>
                      <p>Five playable mini-games, customization studio & user-controlled memory</p>
                    </div>
                  </>
                )}

                {step === 1 && (
                  <>
                    <div className="flex items-center gap-2 text-[#0891B2] dark:text-[#22D3EE] text-xs font-medium">
                      <Globe className="w-4 h-4" />
                      <span>{t('onb_lang_title')}</span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">{t('onb_lang_title')}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{t('onb_lang_sub')}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {LANGUAGE_OPTIONS.map((opt) => {
                        const active = profile.language === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => onUpdateDraft({ language: opt.code })}
                            className={`p-4 rounded-2xl border text-start transition-all flex items-center justify-between min-h-[60px] ${
                              active
                                ? 'border-[#06B6D4] bg-[#06B6D4]/10 text-[#0B1220] dark:text-white'
                                : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                            }`}
                          >
                            <div>
                              <p className="font-semibold text-sm">{opt.native}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {opt.label} · {opt.dir.toUpperCase()}
                              </p>
                            </div>
                            {active && <Check className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE]" />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">{t('onb_persona_title')}</h2>
                    <div className="space-y-4">
                      <label className="block">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          {t('onb_nickname_label')}
                        </span>
                        <input
                          type="text"
                          maxLength={40}
                          value={profile.niboNickname}
                          onChange={(e) => onUpdateDraft({ niboNickname: e.target.value })}
                          placeholder="NIBO"
                          className="mt-1.5 w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
                        />
                      </label>

                      <div>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-2">
                          {t('onb_personality_label')}
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {(['playful', 'calm', 'curious', 'coach'] as PersonalityMode[]).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => onUpdateDraft({ personality: mode })}
                              className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors min-h-[44px] ${
                                profile.personality === mode
                                  ? 'border-[#06B6D4] bg-[#06B6D4]/10 text-[#0891B2] dark:text-[#22D3EE]'
                                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {t(`pers_${mode}`)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label className="block">
                        <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                          <span>{t('onb_voice_label')}</span>
                          <span className="tabular-nums font-mono">{profile.voiceRate.toFixed(1)}x</span>
                        </div>
                        <input
                          type="range"
                          min={0.7}
                          max={1.4}
                          step={0.1}
                          value={profile.voiceRate}
                          onChange={(e) => onUpdateDraft({ voiceRate: parseFloat(e.target.value) })}
                          className="w-full accent-[#06B6D4]"
                        />
                      </label>

                      <div>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 block mb-2">
                          {t('onb_interests_title')}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {INTEREST_OPTIONS.map((item) => {
                            const selected = profile.interests.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleInterest(item)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-medium border capitalize transition-colors ${
                                  selected
                                    ? 'bg-[#0891B2] text-white border-[#0891B2]'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {item}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <div className="flex items-center gap-2 text-[#0891B2] dark:text-[#22D3EE] text-xs font-medium">
                      <ShieldCheck className="w-4 h-4" />
                      <span>{t('onb_privacy_title')}</span>
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">{t('onb_privacy_title')}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{t('onb_privacy_sub')}</p>

                    <div className="space-y-3 pt-1">
                      <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 cursor-pointer">
                        <span className="text-sm font-medium">{t('onb_mem_toggle')}</span>
                        <input
                          type="checkbox"
                          checked={profile.memoryEnabled}
                          onChange={(e) => onUpdateDraft({ memoryEnabled: e.target.checked })}
                          className="w-5 h-5 accent-[#06B6D4]"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-4 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 cursor-pointer">
                        <span className="text-sm font-medium">{t('onb_notif_toggle')}</span>
                        <input
                          type="checkbox"
                          checked={profile.notificationsEnabled}
                          onChange={(e) => onUpdateDraft({ notificationsEnabled: e.target.checked })}
                          className="w-5 h-5 accent-[#06B6D4]"
                        />
                      </label>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2 text-xs text-slate-600 dark:text-slate-400">
                      <div className="py-2.5 flex items-start gap-3">
                        <Mic className="w-4 h-4 shrink-0 text-[#0891B2] mt-0.5" />
                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">{t('onb_perm_mic_title')}</p>
                          <p>{t('onb_perm_mic_desc')}</p>
                        </div>
                      </div>
                      <div className="py-2.5 flex items-start gap-3">
                        <Bell className="w-4 h-4 shrink-0 text-[#0891B2] mt-0.5" />
                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">{t('onb_perm_notif_title')}</p>
                          <p>{t('onb_perm_notif_desc')}</p>
                        </div>
                      </div>
                      <div className="py-2.5 flex items-start gap-3">
                        <Layers className="w-4 h-4 shrink-0 text-[#7C3AED] mt-0.5" />
                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">{t('onb_perm_overlay_title')}</p>
                          <p>{t('onb_perm_overlay_desc')}</p>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {step === 4 && (
                  <>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold">{t('onb_account_title')}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      Sign in with Google to save your companion, memories, conversations, cosmetics, and progress securely across devices — or explore right away on this device.
                    </p>
                    {errorMsg && (
                      <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-xl">
                        {errorMsg}
                      </p>
                    )}
                    <div className="space-y-3 pt-2">
                      {isSignedIn ? (
                        <button
                          type="button"
                          onClick={onFinishSignedIn}
                          className="w-full py-3.5 px-5 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors min-h-[48px]"
                        >
                          <Check className="w-4 h-4" />
                          {t('onb_start_app')}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={authBusy}
                            onClick={handleGoogle}
                            className="w-full py-3.5 px-5 rounded-xl bg-[#0B1220] dark:bg-white text-white dark:text-[#0B1220] font-semibold text-sm flex items-center justify-center gap-2.5 hover:opacity-90 transition-opacity disabled:opacity-50 min-h-[48px]"
                          >
                            <User className="w-4 h-4" />
                            {authBusy ? 'Connecting...' : t('onb_signin_google')}
                          </button>
                          <button
                            type="button"
                            onClick={onCompleteGuest}
                            className="w-full py-3.5 px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[48px]"
                          >
                            {t('onb_guest_mode')}
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Footer Controls */}
            <div className="pt-8 mt-6 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 flex items-center gap-2 min-h-[44px]"
              >
                <ArrowLeft className={`w-4 h-4 ${rtl ? 'rotate-180' : ''}`} />
                {t('onb_back')}
              </button>

              {step < TOTAL_STEPS - 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(TOTAL_STEPS - 1, s + 1))}
                  className="px-6 py-2.5 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white text-sm font-semibold flex items-center gap-2 transition-colors min-h-[44px]"
                >
                  {t('onb_next')}
                  <ArrowRight className={`w-4 h-4 ${rtl ? 'rotate-180' : ''}`} />
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
