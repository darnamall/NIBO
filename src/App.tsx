import { apiUrl } from './lib/api';
import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AnimatePresence } from 'motion/react';
import { Gamepad2, Home, MessageCircle, Palette, User } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NiboLogo, SplashScreen } from './components/SplashAndBrand';
import { OnboardingFlow } from './components/OnboardingFlow';
import { HomeScreen } from './components/HomeScreen';
import { ChatVoiceScreen } from './components/ChatVoiceScreen';
import { GamesCenterScreen } from './components/GamesCenterScreen';
import { CustomizeStudioScreen } from './components/CustomizeStudioScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { AdminDashboard } from './components/AdminDashboard';
import { AndroidModuleScreen } from './components/AndroidModuleScreen';
import type { NiboBodyPart } from './components/NiboViewport3D';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  appendMessage,
  claimFreeItem,
  clearAllMemories,
  clearAllMessages,
  clearGuestSnapshot,
  deleteAccountProfileDoc,
  fetchAchievements,
  fetchActiveAnnouncements,
  fetchAppConfig,
  fetchMemories,
  fetchMessages,
  fetchOwnedItems,
  fetchScores,
  loadGuestSnapshot,
  loadOrCreateUserProfile,
  logUsageEvent,
  recordGameScore,
  removeMemory,
  saveGuestSnapshot,
  saveMemory,
  unlockAchievement,
  updateUserCustomization,
  updateUserPreferences,
  updateUserProgression,
} from './lib/dataService';
import { getText, isRtl } from './i18n/translations';
import { playNiboChirp } from './lib/sound';
import { subscribeOpenVoice } from './lib/androidBridge';
import {
  ACHIEVEMENT_DEFS,
  createDefaultProfile,
  todayDateString,
  xpToLevel,
  type AchievementRecord,
  type AnnouncementItem,
  type AppConfig,
  type ChatMessage,
  type CosmeticItem,
  type DifficultyLevel,
  type GameId,
  type GameScore,
  type MemoryCategory,
  type MemoryItem,
  type NavTab,
  type NiboEmotion,
  type OwnedItemRecord,
  type ServerStatus,
  type UserProfile,
} from './types/nibo';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<{ uid: string; displayName: string; email: string } | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [guestActive, setGuestActive] = useState(false);

  const [profile, setProfile] = useState<UserProfile>(() => loadGuestSnapshot().profile);
  const [memories, setMemories] = useState<MemoryItem[]>(() => loadGuestSnapshot().memories);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadGuestSnapshot().messages);
  const [scores, setScores] = useState<GameScore[]>(() => loadGuestSnapshot().scores);
  const [achievements, setAchievements] = useState<AchievementRecord[]>(() => loadGuestSnapshot().achievements);
  const [ownedItems, setOwnedItems] = useState<OwnedItemRecord[]>(() => loadGuestSnapshot().ownedItems);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [subView, setSubView] = useState<'none' | 'admin' | 'android'>('none');
  const [emotion, setEmotion] = useState<NiboEmotion>('happy');
  const [reactionLine, setReactionLine] = useState('');
  const [autoStartVoice, setAutoStartVoice] = useState(false);
  const tapCountRef = useRef(0);
  const reactionTimerRef = useRef<number | null>(null);

  // Sync theme & RTL/LTR direction on document root
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    root.dir = isRtl(profile.language) ? 'rtl' : 'ltr';
    root.lang = profile.language === 'aeb' ? 'ar' : profile.language;
  }, [profile.theme, profile.language]);

  // Brief splash & startup connectivity + backend status check
  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), 950);
    void testConnection();
    fetch(apiUrl('/api/status'))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setServerStatus(d as ServerStatus))
      .catch(() => {});
    if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
    const unsubVoice = subscribeOpenVoice(() => {
      setActiveTab('chat');
      setSubView('none');
      setAutoStartVoice(true);
    });
    return () => {
      clearTimeout(timer);
      unsubVoice();
    };
  }, []);

  // Persist guest snapshot whenever guest state changes
  useEffect(() => {
    if (!authUser && authReady) {
      saveGuestSnapshot({ profile, memories, messages, scores, achievements, ownedItems });
    }
  }, [authUser, authReady, profile, memories, messages, scores, achievements, ownedItems]);

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const cleanUser = {
          uid: user.uid,
          displayName: user.displayName || 'Explorer',
          email: user.email || '',
        };
        setAuthUser(cleanUser);
        setGuestActive(false);
        try {
          const loadedProfile = await loadOrCreateUserProfile(
            cleanUser.uid,
            cleanUser.displayName,
            cleanUser.email
          );
          setProfile(loadedProfile);
          const [mems, msgs, scrs, achs, owns, anns, cfg] = await Promise.all([
            fetchMemories(cleanUser.uid),
            fetchMessages(cleanUser.uid),
            fetchScores(cleanUser.uid),
            fetchAchievements(cleanUser.uid),
            fetchOwnedItems(cleanUser.uid),
            fetchActiveAnnouncements(),
            fetchAppConfig(),
          ]);
          setMemories(mems);
          setMessages(msgs);
          setScores(scrs);
          setAchievements(achs);
          setOwnedItems(owns);
          setAnnouncements(anns);
          setAppConfig(cfg);
        } catch (err) {
          console.error('Failed to hydrate user data:', err);
        }
      } else {
        setAuthUser(null);
        const snap = loadGuestSnapshot();
        setProfile(snap.profile);
        setMemories(snap.memories);
        setMessages(snap.messages);
        setScores(snap.scores);
        setAchievements(snap.achievements);
        setOwnedItems(snap.ownedItems);
        setGuestActive(snap.profile.onboardingCompleted);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const flashReaction = (nextEmotion: NiboEmotion, text?: string) => {
    setEmotion(nextEmotion);
    if (text) {
      setReactionLine(text);
      if (reactionTimerRef.current) clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = window.setTimeout(() => setReactionLine(''), 4200);
    }
  };

  const awardAchievementIfNew = async (badgeId: string) => {
    if (achievements.some((a) => a.badgeId === badgeId)) return;
    const def = ACHIEVEMENT_DEFS.find((d) => d.badgeId === badgeId);
    if (!def) return;
    const nextXp = profile.xp + def.xp;
    const lvl = xpToLevel(nextXp);
    setProfile((p) => ({ ...p, xp: nextXp, userLevel: lvl, niboLevel: lvl }));
    if (authUser) {
      const rec = await unlockAchievement(authUser.uid, def.badgeId, def.title, def.xp);
      setAchievements((prev) => [...prev, rec]);
      await updateUserProgression(authUser.uid, nextXp, profile.totalInteractions, profile.dailyChallengeDone);
    } else {
      setAchievements((prev) => [
        ...prev,
        { id: def.badgeId, badgeId: def.badgeId, title: def.title, xpEarned: def.xp, unlockedAtMs: Date.now() },
      ]);
    }
  };

  const addXpAndInteract = async (xpDelta: number, markDaily = false) => {
    const nextXp = profile.xp + xpDelta;
    const lvl = xpToLevel(nextXp);
    const nextInteractions = profile.totalInteractions + 1;
    const isToday = profile.dailyChallengeDate === todayDateString();
    const dailyDone = markDaily || (isToday && profile.dailyChallengeDone);
    setProfile((p) => ({
      ...p,
      xp: nextXp,
      userLevel: lvl,
      niboLevel: lvl,
      totalInteractions: nextInteractions,
      dailyChallengeDate: todayDateString(),
      dailyChallengeDone: dailyDone,
    }));
    if (authUser) {
      await updateUserProgression(authUser.uid, nextXp, nextInteractions, dailyDone);
    }
    if (nextXp >= 200) {
      await awardAchievementIfNew('game_master');
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setSubView('none');
    setActiveTab('home');
  };

  const handleUpdatePrefs = async (patch: Partial<UserProfile>) => {
    setProfile((p) => ({ ...p, ...patch }));
    if (authUser) {
      await updateUserPreferences(authUser.uid, patch);
    }
  };

  const handleCustomize = async (patch: Partial<UserProfile>) => {
    setProfile((p) => ({ ...p, ...patch }));
    if (authUser) {
      await updateUserCustomization(authUser.uid, patch);
    }
    await awardAchievementIfNew('stylist');
  };

  const handleClaimFree = async (item: CosmeticItem) => {
    if (item.priceTier !== 'free') return;
    const safeId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '_');
    if (authUser) {
      const rec = await claimFreeItem(authUser.uid, safeId, item.itemType);
      setOwnedItems((prev) => [...prev, rec]);
    } else {
      setOwnedItems((prev) => [
        ...prev,
        { itemId: safeId, itemType: item.itemType, priceTier: 'free', acquiredAtMs: Date.now() },
      ]);
    }
  };

  const handlePartTap = (part: NiboBodyPart) => {
    tapCountRef.current += 1;
    playNiboChirp(part === 'head' ? 'happy' : part === 'body' ? 'curious' : 'excited');
    const lines: Record<NiboBodyPart, [NiboEmotion, string]> = {
      head: ['happy', 'Beep! That tickles my sensors!'],
      body: ['laughing', 'Hehe! Energy core feeling great!'],
      leftHand: ['excited', 'High five! Ready for an adventure!'],
      rightHand: ['dancing', 'Nice wave! Want to play a game?'],
    };
    const [nextEmo, line] = lines[part];
    flashReaction(nextEmo, line);
    void addXpAndInteract(5);
    if (tapCountRef.current >= 5 || profile.totalInteractions >= 4) {
      void awardAchievementIfNew('curious_tap');
    }
  };

  const handleSaveMessage = async (role: 'user' | 'assistant', text: string, msgEmotion: NiboEmotion) => {
    if (authUser) {
      const saved = await appendMessage(authUser.uid, role, text, msgEmotion, profile.language);
      setMessages((prev) => [...prev, saved]);
      if (role === 'user') {
        void logUsageEvent(authUser.uid, 'ai_chat', `lang:${profile.language}`);
      }
    } else {
      const localMsg: ChatMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ownerId: 'guest',
        role,
        text,
        emotion: msgEmotion,
        language: profile.language,
        createdAtMs: Date.now(),
      };
      setMessages((prev) => [...prev, localMsg]);
    }
    if (role === 'user') {
      await addXpAndInteract(8);
      await awardAchievementIfNew('first_chat');
    }
  };

  const handleClearMessages = async () => {
    const ids = messages.map((m) => m.id);
    setMessages([]);
    if (authUser && ids.length > 0) {
      await clearAllMessages(authUser.uid, ids);
    }
  };

  const handleSaveMemory = async (label: string, value: string, category: MemoryCategory, id?: string) => {
    if (authUser) {
      const saved = await saveMemory(authUser.uid, label, value, category, id);
      setMemories((prev) => (id ? prev.map((m) => (m.id === id ? saved : m)) : [saved, ...prev]));
    } else {
      const rec: MemoryItem = {
        id: id || `mem_${Date.now()}`,
        ownerId: 'guest',
        label: label.trim().slice(0, 80),
        value: value.trim().slice(0, 300),
        category,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
      setMemories((prev) => (id ? prev.map((m) => (m.id === id ? rec : m)) : [rec, ...prev]));
    }
    await awardAchievementIfNew('memory_keeper');
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (authUser) {
      await removeMemory(authUser.uid, id);
    }
  };

  const handleClearMemories = async () => {
    const ids = memories.map((m) => m.id);
    setMemories([]);
    if (authUser && ids.length > 0) {
      await clearAllMemories(authUser.uid, ids);
    }
  };

  const handleFinishGame = async (
    gameId: GameId,
    difficulty: DifficultyLevel,
    score: number,
    xpEarned: number,
    outcome: 'win' | 'loss' | 'draw' | 'complete'
  ) => {
    if (authUser) {
      const saved = await recordGameScore(authUser.uid, gameId, difficulty, score, xpEarned, outcome);
      setScores((prev) => [saved, ...prev]);
      void logUsageEvent(authUser.uid, 'game_complete', `${gameId}:${difficulty}:${score}`);
    } else {
      setScores((prev) => [
        {
          id: `scr_${Date.now()}`,
          ownerId: 'guest',
          gameId,
          difficulty,
          score,
          xpEarned,
          outcome,
          createdAtMs: Date.now(),
        },
        ...prev,
      ]);
    }
    await addXpAndInteract(xpEarned);
    await awardAchievementIfNew('first_game');
  };

  const handleClaimDaily = async () => {
    if (profile.dailyChallengeDone && profile.dailyChallengeDate === todayDateString()) return;
    playNiboChirp('win');
    flashReaction('excited', 'Daily challenge complete! +50 XP earned!');
    await addXpAndInteract(50, true);
    await awardAchievementIfNew('daily_spark');
  };

  const handleDeleteData = async () => {
    if (authUser) {
      await clearAllMessages(authUser.uid, messages.map((m) => m.id));
      await clearAllMemories(authUser.uid, memories.map((m) => m.id));
      await deleteAccountProfileDoc(authUser.uid);
      await signOutUser();
    }
    clearGuestSnapshot();
    const fresh = createDefaultProfile('guest');
    setProfile(fresh);
    setMemories([]);
    setMessages([]);
    setScores([]);
    setAchievements([]);
    setOwnedItems([]);
    setGuestActive(false);
    setActiveTab('home');
    setSubView('none');
  };

  const t = (k: string) => getText(profile.language, k);
  const needsOnboarding = !profile.onboardingCompleted && !guestActive;

  const navItems: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: t('nav_home'), icon: Home },
    { id: 'chat', label: t('nav_chat'), icon: MessageCircle },
    { id: 'games', label: t('nav_games'), icon: Gamepad2 },
    { id: 'customize', label: t('nav_customize'), icon: Palette },
    { id: 'profile', label: t('nav_profile'), icon: User },
  ];

  return (
    <ErrorBoundary>
      <AnimatePresence>
        {(showSplash || !authReady) && (
          <SplashScreen label={t('splash_loading')} slogan={t('slogan')} />
        )}
      </AnimatePresence>

      {authReady && needsOnboarding ? (
        <OnboardingFlow
          profile={profile}
          authBusy={authBusy}
          isSignedIn={Boolean(authUser)}
          onUpdateDraft={(patch) => setProfile((p) => ({ ...p, ...patch }))}
          onGoogleSignIn={handleGoogleSignIn}
          onCompleteGuest={() => {
            setGuestActive(true);
            setProfile((p) => ({ ...p, onboardingCompleted: true }));
            void awardAchievementIfNew('first_hello');
          }}
          onFinishSignedIn={async () => {
            await handleUpdatePrefs({
              onboardingCompleted: true,
              language: profile.language,
              personality: profile.personality,
              niboNickname: profile.niboNickname || 'NIBO',
              voiceRate: profile.voiceRate,
              memoryEnabled: profile.memoryEnabled,
              notificationsEnabled: profile.notificationsEnabled,
              interests: profile.interests,
            });
            await awardAchievementIfNew('first_hello');
          }}
        />
      ) : authReady ? (
        <div className="min-h-screen flex flex-col bg-[#F7F9FC] dark:bg-[#090E1A] text-[#0B1220] dark:text-[#F1F5F9]">
          {/* Desktop / Tablet Top Bar (3-zone contract) */}
          <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-white/95 dark:bg-[#0B1220]/95 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setSubView('none');
              }}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
            >
              <NiboLogo size={32} />
              <span className="font-display text-lg font-bold tracking-tight">NIBO</span>
            </button>

            <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
              {navItems.map((item) => {
                const active = activeTab === item.id && subView === 'none';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSubView('none');
                    }}
                    className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                      active
                        ? 'border-[#06B6D4] text-[#0B1220] dark:text-white'
                        : 'border-transparent hover:text-[#0B1220] dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => {
                setActiveTab('chat');
                setSubView('none');
                setAutoStartVoice(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#0891B2] hover:bg-[#06B6D4] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[38px]"
            >
              {t('home_talk')}
            </button>
          </header>

          {/* Main Content Area */}
          <main className="flex-1">
            {subView === 'admin' ? (
              <AdminDashboard
                profile={profile}
                isSignedIn={Boolean(authUser)}
                onBack={() => setSubView('none')}
              />
            ) : subView === 'android' ? (
              <AndroidModuleScreen onBack={() => setSubView('none')} />
            ) : (
              <>
                {activeTab === 'home' && (
                  <HomeScreen
                    profile={profile}
                    emotion={emotion}
                    announcements={announcements}
                    reactionLine={reactionLine}
                    onSetEmotion={(e, line) => flashReaction(e, line)}
                    onPartTap={handlePartTap}
                    onOpenChat={(voice) => {
                      setActiveTab('chat');
                      if (voice) setAutoStartVoice(true);
                    }}
                    onOpenGames={() => setActiveTab('games')}
                    onClaimDaily={() => void handleClaimDaily()}
                  />
                )}
                {activeTab === 'chat' && (
                  <ChatVoiceScreen
                    profile={profile}
                    messages={messages}
                    memories={memories}
                    serverStatus={serverStatus}
                    emotion={emotion}
                    autoStartVoice={autoStartVoice}
                    onAutoVoiceHandled={() => setAutoStartVoice(false)}
                    onSetEmotion={(e) => setEmotion(e)}
                    onSaveMessage={handleSaveMessage}
                    onClearMessages={handleClearMessages}
                    onApproveMemory={handleSaveMemory}
                    onUpdateVoicePref={(enabled) => void handleUpdatePrefs({ voiceEnabled: enabled })}
                  />
                )}
                {activeTab === 'games' && (
                  <GamesCenterScreen
                    profile={profile}
                    scores={scores}
                    serverStatus={serverStatus}
                    onFinishGame={handleFinishGame}
                  />
                )}
                {activeTab === 'customize' && (
                  <CustomizeStudioScreen
                    profile={profile}
                    ownedItems={ownedItems}
                    onCustomize={handleCustomize}
                    onClaimFree={handleClaimFree}
                    onOpenSubscriptions={() => {
                      setActiveTab('profile');
                      setTimeout(() => {
                        document.getElementById('subscriptions')?.scrollIntoView({ behavior: 'smooth' });
                      }, 120);
                    }}
                  />
                )}
                {activeTab === 'profile' && (
                  <ProfileScreen
                    profile={profile}
                    isSignedIn={Boolean(authUser)}
                    memories={memories}
                    achievements={achievements}
                    serverStatus={serverStatus}
                    appConfig={appConfig}
                    onUpdatePrefs={handleUpdatePrefs}
                    onSaveMemory={handleSaveMemory}
                    onDeleteMemory={handleDeleteMemory}
                    onClearMemories={handleClearMemories}
                    onGoogleSignIn={handleGoogleSignIn}
                    onSignOut={handleSignOut}
                    onDeleteData={handleDeleteData}
                    onOpenAdmin={() => setSubView('admin')}
                    onOpenAndroidDocs={() => setSubView('android')}
                  />
                )}
              </>
            )}
          </main>

          {/* Mobile Fixed Bottom Navigation (compact <= 15% cap with header) */}
          <nav
            aria-label="Primary navigation"
            className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-[#0B1220]/95 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id && subView === 'none';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSubView('none');
                  }}
                  className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                    active ? 'text-[#0891B2] dark:text-[#22D3EE]' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium mt-0.5 truncate max-w-[68px]">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      ) : null}
    </ErrorBoundary>
  );
}
