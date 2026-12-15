import { useState } from 'react';
import {
  Award,
  Check,
  Edit2,
  Layers,
  LogOut,
  Plus,
  Shield,
  Smartphone,
  Trash2,
  User,
} from 'lucide-react';
import {
  ACHIEVEMENT_DEFS,
  ADMIN_EMAIL,
  LANGUAGE_OPTIONS,
  type AchievementRecord,
  type AppConfig,
  type LanguageCode,
  type MemoryCategory,
  type MemoryItem,
  type PersonalityMode,
  type ServerStatus,
  type UserProfile,
} from '../types/nibo';
import { getText, isRtl } from '../i18n/translations';

interface ProfileScreenProps {
  profile: UserProfile;
  isSignedIn: boolean;
  memories: MemoryItem[];
  achievements: AchievementRecord[];
  serverStatus: ServerStatus | null;
  appConfig: AppConfig | null;
  onUpdatePrefs: (patch: Partial<UserProfile>) => Promise<void>;
  onSaveMemory: (label: string, value: string, category: MemoryCategory, id?: string) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onClearMemories: () => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onDeleteData: () => Promise<void>;
  onOpenAdmin: () => void;
  onOpenAndroidDocs: () => void;
}

export function ProfileScreen({
  profile,
  isSignedIn,
  memories,
  achievements,
  serverStatus,
  appConfig,
  onUpdatePrefs,
  onSaveMemory,
  onDeleteMemory,
  onClearMemories,
  onGoogleSignIn,
  onSignOut,
  onDeleteData,
  onOpenAdmin,
  onOpenAndroidDocs,
}: ProfileScreenProps) {
  const [memLabel, setMemLabel] = useState('');
  const [memValue, setMemValue] = useState('');
  const [memCategory, setMemCategory] = useState<MemoryCategory>('note');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const t = (k: string) => getText(profile.language, k);
  const rtl = isRtl(profile.language);
  const isAdminUser = isSignedIn && profile.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
  const unlockedSet = new Set(achievements.map((a) => a.badgeId));

  const handleMemorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memLabel.trim() || !memValue.trim()) return;
    await onSaveMemory(memLabel, memValue, memCategory, editingId || undefined);
    setMemLabel('');
    setMemValue('');
    setEditingId(null);
  };

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="w-full max-w-5xl mx-auto px-4 py-5 pb-24 lg:pb-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{t('prof_title')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {profile.displayName} · {profile.subscriptionTier.toUpperCase()} · {profile.xp} XP · Level {profile.niboLevel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAdminUser && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-semibold flex items-center gap-1.5 min-h-[40px]"
            >
              <Shield className="w-4 h-4" />
              {t('prof_admin')}
            </button>
          )}
          {isSignedIn ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 min-h-[40px]"
            >
              <LogOut className="w-4 h-4" />
              {t('prof_sign_out')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onGoogleSignIn()}
              className="px-4 py-2 rounded-xl bg-[#0891B2] text-white text-xs font-semibold flex items-center gap-1.5 min-h-[40px]"
            >
              <User className="w-4 h-4" />
              {t('onb_signin_google')}
            </button>
          )}
        </div>
      </div>

      {!isSignedIn && (
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
          {t('prof_guest_banner')}
        </div>
      )}

      {/* Preferences */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
        <h2 className="font-display text-lg font-semibold">Companion Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs text-slate-500 dark:text-slate-400">Your Name</span>
            <input
              type="text"
              maxLength={80}
              value={profile.displayName}
              onChange={(e) => void onUpdatePrefs({ displayName: e.target.value })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500 dark:text-slate-400">{t('onb_nickname_label')}</span>
            <input
              type="text"
              maxLength={40}
              value={profile.niboNickname}
              onChange={(e) => void onUpdatePrefs({ niboNickname: e.target.value })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs text-slate-500 dark:text-slate-400">Language</span>
            <select
              value={profile.language}
              onChange={(e) => void onUpdatePrefs({ language: e.target.value as LanguageCode })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.label})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-slate-500 dark:text-slate-400">{t('onb_personality_label')}</span>
            <select
              value={profile.personality}
              onChange={(e) => void onUpdatePrefs({ personality: e.target.value as PersonalityMode })}
              className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
            >
              {(['playful', 'calm', 'curious', 'coach'] as PersonalityMode[]).map((p) => (
                <option key={p} value={p}>
                  {t(`pers_${p}`)}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mb-1">Appearance</span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
              {(['light', 'dark'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void onUpdatePrefs({ theme: m })}
                  className={`py-2 rounded-lg text-xs font-medium ${
                    profile.theme === m ? 'bg-white dark:bg-[#1E293B] shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {t(`prof_theme_${m}`)}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{t('prof_voice_speed')}</span>
              <span className="tabular-nums font-mono">{profile.voiceRate.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.1}
              value={profile.voiceRate}
              onChange={(e) => void onUpdatePrefs({ voiceRate: parseFloat(e.target.value) })}
              className="w-full mt-3 accent-[#06B6D4]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 cursor-pointer text-sm">
            <span>{t('onb_mem_toggle')}</span>
            <input
              type="checkbox"
              checked={profile.memoryEnabled}
              onChange={(e) => void onUpdatePrefs({ memoryEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#06B6D4]"
            />
          </label>
          <label className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 cursor-pointer text-sm">
            <span>{t('onb_notif_toggle')}</span>
            <input
              type="checkbox"
              checked={profile.notificationsEnabled}
              onChange={(e) => void onUpdatePrefs({ notificationsEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#06B6D4]"
            />
          </label>
        </div>
      </section>

      {/* Memory Vault */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold">{t('prof_memories')}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {profile.memoryEnabled ? 'Enabled (explicitly approved notes only)' : 'Disabled — NIBO does not retain personal notes'}
            </p>
          </div>
          {memories.length > 0 && (
            <button
              type="button"
              onClick={() => void onClearMemories()}
              className="text-xs text-rose-600 hover:underline flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {t('prof_mem_clear')}
            </button>
          )}
        </div>

        <form onSubmit={handleMemorySubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            maxLength={80}
            placeholder="Label (e.g., Favorite game)"
            value={memLabel}
            onChange={(e) => setMemLabel(e.target.value)}
            className="sm:col-span-3 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
          />
          <input
            type="text"
            maxLength={300}
            placeholder="Value (e.g., Chess)"
            value={memValue}
            onChange={(e) => setMemValue(e.target.value)}
            className="sm:col-span-5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
          />
          <select
            value={memCategory}
            onChange={(e) => setMemCategory(e.target.value as MemoryCategory)}
            className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm"
          >
            <option value="name">Name</option>
            <option value="interest">Interest</option>
            <option value="game">Game</option>
            <option value="language">Language</option>
            <option value="preference">Preference</option>
            <option value="note">Note</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[#0891B2] text-white text-xs font-semibold flex items-center justify-center gap-1 min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'Update' : t('prof_mem_add')}
          </button>
        </form>

        {memories.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3">{t('prof_mem_empty')}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {memories.map((m) => (
              <div key={m.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">
                    {m.label} <span className="text-xs text-slate-400">· {m.category}</span>
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{m.value}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(m.id);
                      setMemLabel(m.label);
                      setMemValue(m.value);
                      setMemCategory(m.category);
                    }}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    aria-label="Edit memory"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteMemory(m.id)}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-rose-500"
                    aria-label="Delete memory"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Achievements */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Award className="w-5 h-5 text-[#0891B2]" />
            {t('prof_achievements')}
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {unlockedSet.size} / {ACHIEVEMENT_DEFS.length}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ACHIEVEMENT_DEFS.map((b) => {
            const done = unlockedSet.has(b.badgeId);
            return (
              <div
                key={b.badgeId}
                className={`p-3.5 rounded-2xl border ${
                  done
                    ? 'border-[#06B6D4]/50 bg-[#06B6D4]/8'
                    : 'border-slate-200 dark:border-slate-800 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">{b.title}</span>
                  {done && <Check className="w-3.5 h-3.5 text-[#0891B2]" />}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{b.desc}</p>
                <p className="text-[11px] text-[#0891B2] dark:text-[#22D3EE] mt-2 tabular-nums">+{b.xp} XP</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Subscriptions (Honest payment provider status) */}
      <section id="subscriptions" className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold">{t('prof_subscriptions')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {serverStatus?.paymentsConfigured
              ? 'Billing provider connected.'
              : t('prof_payments_note')}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              tier: 'free',
              name: 'Free',
              price: '$0',
              features: ['Core NIBO chat & voice', 'All 5 mini-games', 'Starter outfits & cozy room'],
            },
            {
              tier: 'plus',
              name: 'NIBO Plus',
              price: appConfig ? `$${appConfig.plusPriceUsd}/mo` : 'Configurable',
              features: ['Higher AI rate limits', 'Space Station & Prism items', 'Priority TTS voices'],
            },
            {
              tier: 'creator',
              name: 'NIBO Creator',
              price: appConfig ? `$${appConfig.creatorPriceUsd}/mo` : 'Configurable',
              features: ['Dream World & Aurora Cape', 'Halo & aero wing packs', 'Advanced room scenes'],
            },
          ].map((plan) => {
            const current = profile.subscriptionTier === plan.tier;
            return (
              <div
                key={plan.tier}
                className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                  current ? 'border-[#06B6D4] bg-[#06B6D4]/8' : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-display text-base font-bold">{plan.name}</h3>
                    <span className="text-sm font-semibold tabular-nums">{plan.price}</span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {plan.features.map((f) => (
                      <li key={f}>· {f}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  disabled
                  className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium opacity-75 cursor-not-allowed"
                >
                  {current ? 'Current Plan' : 'Checkout Not Configured'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Android & Privacy Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onOpenAndroidDocs}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-start hover:border-[#06B6D4] transition-colors flex items-start gap-4"
        >
          <div className="w-10 h-10 rounded-xl bg-[#7C3AED]/15 text-[#7C3AED] dark:text-[#A78BFA] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold">{t('prof_android')}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Inspect the native Kotlin Floating NIBO overlay service, permissions, and Android Studio APK/AAB build guide.
            </p>
          </div>
        </button>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-500" />
            <h3 className="font-display text-base font-semibold">{t('prof_privacy')}</h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Camera is disabled by default. Microphone runs only on explicit tap. You may wipe your saved data anytime.
          </p>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 text-xs font-medium"
            >
              {t('prof_delete_data')}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onDeleteData()}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
              >
                Confirm delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
