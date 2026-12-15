import { useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Gamepad2,
  MessageCircle,
  Mic,
  Moon,
  Music2,
  Sparkles,
} from 'lucide-react';
import { NiboViewport3D, type NiboBodyPart } from './NiboViewport3D';
import {
  levelProgressPercent,
  type AnnouncementItem,
  type NiboEmotion,
  type UserProfile,
} from '../types/nibo';
import { getText } from '../i18n/translations';
import { playNiboChirp } from '../lib/sound';

interface HomeScreenProps {
  profile: UserProfile;
  emotion: NiboEmotion;
  announcements: AnnouncementItem[];
  onSetEmotion: (e: NiboEmotion, bubble?: string) => void;
  onPartTap: (part: NiboBodyPart) => void;
  onOpenChat: (autoVoice?: boolean) => void;
  onOpenGames: () => void;
  onClaimDaily: () => void;
  reactionLine: string;
}

export function HomeScreen({
  profile,
  emotion,
  announcements,
  onSetEmotion,
  onPartTap,
  onOpenChat,
  onOpenGames,
  onClaimDaily,
  reactionLine,
}: HomeScreenProps) {
  const [dockOpen, setDockOpen] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<'default' | 'closeup' | 'room'>('default');
  const t = (k: string) => getText(profile.language, k);
  const progress = levelProgressPercent(profile.xp);

  const cycleCamera = () => {
    setCameraPreset((p) => (p === 'default' ? 'closeup' : p === 'closeup' ? 'room' : 'default'));
  };

  const triggerJoke = () => {
    playNiboChirp('excited');
    const jokes: Record<string, string[]> = {
      en: [
        'Why did the robot go on a diet? It had too many bytes!',
        'I tried to catch fog earlier. I mist!',
        'Parallel lines have so much in common... too bad they never meet.',
      ],
      fr: [
        'Pourquoi le robot est-il toujours calme ? Parce qu’il a des nerfs en acier !',
        'Que dit un ordinateur au soleil ? Je vais me mettre en mode veille !',
      ],
      ar: [
        'لماذا لا يبرد الروبوت أبداً؟ لأنه يملك بطارية دافئة دائماً!',
        'ماذا قال الحاسوب لصديقه؟ عندي الكثير من الملفات ولا أعرف أين مفتاحي!',
      ],
      aeb: [
        'الروبوت التونسي كي يتعب يقولك: شوية كحلة وشحن برّا نرجع نشطح!',
        'سألت روحي قداش نحب التفاعل معاك... الحساب طلع لا نهائي!',
      ],
    };
    const pool = jokes[profile.language] || jokes.en;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onSetEmotion('laughing', pick);
  };

  return (
    <div className="relative w-full h-[calc(100dvh-7.5rem)] lg:h-[calc(100dvh-4.25rem)] overflow-hidden">
      {/* Unobstructed Full-Stage 3D Viewport */}
      <NiboViewport3D
        emotion={emotion}
        bodyColor={profile.equippedBodyColor}
        accentColor={profile.equippedAccentColor}
        hat={profile.equippedHat}
        glasses={profile.equippedGlasses}
        accessory={profile.equippedAccessory}
        outfit={profile.equippedOutfit}
        roomTheme={profile.activeRoom}
        roomLighting={profile.roomLighting}
        roomFurniture={profile.roomFurniture}
        cameraPreset={cameraPreset}
        onPartTap={onPartTap}
      />

      {/* Minimal Top-Left Identity & Progression Summary (no pill clutter, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 start-4 end-4 flex items-start justify-between gap-4 z-10">
        <div className="bg-white/92 dark:bg-[#0B1220]/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-2.5 pointer-events-auto max-w-[260px]">
          <div className="flex items-baseline gap-2">
            <h1 className="font-display text-lg font-bold tracking-tight truncate">
              {profile.niboNickname}
            </h1>
            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {t(`emo_${emotion}`)}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
            <span>
              {t('home_level_nibo')} {profile.niboLevel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{profile.xp} XP</span>
          </div>
          <div className="mt-2 h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#06B6D4] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Optional Daily Challenge compact corner trigger */}
        <div className="pointer-events-auto hidden sm:flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={profile.dailyChallengeDone ? onOpenGames : onClaimDaily}
            className="bg-white/92 dark:bg-[#0B1220]/90 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-2.5 text-start hover:border-[#06B6D4] transition-colors"
          >
            <p className="text-xs font-semibold flex items-center gap-1.5">
              {profile.dailyChallengeDone ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#22D3EE]" />
              )}
              {t('home_daily_title')}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {profile.dailyChallengeDone ? t('home_daily_done') : t('home_daily_claim')}
            </p>
          </button>
          {announcements.length > 0 && (
            <div className="bg-white/92 dark:bg-[#0B1220]/90 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3 py-1.5 max-w-[240px] text-[11px] text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-[#0891B2] dark:text-[#22D3EE]">
                {announcements[0].title}:
              </span>{' '}
              {announcements[0].body}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Reaction Caption above Dock */}
      {reactionLine && (
        <div className="pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 z-10 w-[90%] max-w-md text-center">
          <div className="inline-block bg-white/95 dark:bg-[#0B1220]/95 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-2 text-sm text-[#0B1220] dark:text-[#F1F5F9] shadow-sm">
            {reactionLine}
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-xl flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1.5 px-3 py-1 rounded-lg bg-white/90 dark:bg-[#0B1220]/90 border border-slate-200/80 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 hover:text-[#0891B2] transition-colors"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? t('home_hide_hud') : t('home_show_hud')}
        </button>

        {dockOpen && (
          <div className="w-full bg-white/94 dark:bg-[#0B1220]/92 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 flex items-center justify-between gap-1.5 shadow-sm overflow-x-auto">
            <button
              type="button"
              onClick={() => onOpenChat(true)}
              className="flex-1 min-w-[68px] py-2 px-3 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 min-h-[44px] transition-colors"
            >
              <Mic className="w-4 h-4" />
              {t('home_talk')}
            </button>
            <button
              type="button"
              onClick={() => onOpenChat(false)}
              className="py-2 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 min-h-[44px]"
              aria-label="Open chat"
            >
              <MessageCircle className="w-4 h-4" />
              <span className="hidden sm:inline">{t('nav_chat')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playNiboChirp('excited');
                onSetEmotion('dancing', 'Check out my groove!');
              }}
              className="py-2 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Music2 className="w-4 h-4" />
              <span className="hidden sm:inline">{t('home_dance')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playNiboChirp('sleep');
                onSetEmotion(emotion === 'sleeping' ? 'happy' : 'sleeping', emotion === 'sleeping' ? 'Good morning!' : 'Rest mode engaged...');
              }}
              className="py-2 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Moon className="w-4 h-4" />
              <span className="hidden sm:inline">{t('home_sleep')}</span>
            </button>
            <button
              type="button"
              onClick={triggerJoke}
              className="py-2 px-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Sparkles className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />
              <span className="hidden sm:inline">{t('home_joke')}</span>
            </button>
            <button
              type="button"
              onClick={onOpenGames}
              className="py-2 px-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center justify-center shrink-0 min-h-[44px] min-w-[44px]"
              aria-label={t('nav_games')}
            >
              <Gamepad2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={cycleCamera}
              className="py-2 px-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center justify-center shrink-0 min-h-[44px] min-w-[44px]"
              aria-label="Switch camera view"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
