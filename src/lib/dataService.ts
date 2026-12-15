import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  createDefaultProfile,
  todayDateString,
  xpToLevel,
  type AchievementRecord,
  type AnnouncementItem,
  type AppConfig,
  type ChatMessage,
  type GameScore,
  type MemoryCategory,
  type MemoryItem,
  type OwnedItemRecord,
  type SubscriptionTier,
  type UserProfile,
} from '../types/nibo';

const GUEST_STORAGE_KEY = 'nibo_guest_state_v1';

export interface GuestSnapshot {
  profile: UserProfile;
  memories: MemoryItem[];
  messages: ChatMessage[];
  scores: GameScore[];
  achievements: AchievementRecord[];
  ownedItems: OwnedItemRecord[];
}

function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function toMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export function loadGuestSnapshot(): GuestSnapshot {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestSnapshot>;
      if (parsed.profile) {
        return {
          profile: { ...createDefaultProfile('guest'), ...parsed.profile },
          memories: Array.isArray(parsed.memories) ? parsed.memories : [],
          messages: Array.isArray(parsed.messages) ? parsed.messages : [],
          scores: Array.isArray(parsed.scores) ? parsed.scores : [],
          achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
          ownedItems: Array.isArray(parsed.ownedItems) ? parsed.ownedItems : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    profile: createDefaultProfile('guest'),
    memories: [],
    messages: [],
    scores: [],
    achievements: [],
    ownedItems: [],
  };
}

export function saveGuestSnapshot(snapshot: GuestSnapshot) {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

export function clearGuestSnapshot() {
  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function loadOrCreateUserProfile(
  uid: string,
  displayName: string,
  email: string
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const base = createDefaultProfile(uid, displayName, email);
      return {
        ...base,
        ...data,
        uid,
        interests: Array.isArray(data.interests) ? data.interests : base.interests,
        roomFurniture: Array.isArray(data.roomFurniture) ? data.roomFurniture : base.roomFurniture,
      } as UserProfile;
    }

    const fresh = createDefaultProfile(uid, displayName, email);
    await setDoc(ref, {
      ...fresh,
      xp: 0,
      userLevel: 1,
      niboLevel: 1,
      subscriptionTier: 'free',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return fresh;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'niboNickname'
      | 'language'
      | 'theme'
      | 'personality'
      | 'voiceId'
      | 'voiceRate'
      | 'voiceEnabled'
      | 'memoryEnabled'
      | 'notificationsEnabled'
      | 'onboardingCompleted'
      | 'interests'
    >
  >
): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, { ...patch, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserCustomization(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | 'equippedBodyColor'
      | 'equippedAccentColor'
      | 'equippedHat'
      | 'equippedGlasses'
      | 'equippedAccessory'
      | 'equippedOutfit'
      | 'activeRoom'
      | 'roomLighting'
      | 'roomFurniture'
    >
  >
): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, { ...patch, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserProgression(
  uid: string,
  nextXp: number,
  nextInteractions: number,
  dailyChallengeDone: boolean
): Promise<void> {
  const ref = doc(db, 'users', uid);
  const clampedXp = Math.max(0, Math.min(10_000_000, Math.round(nextXp)));
  const lvl = xpToLevel(clampedXp);
  try {
    await updateDoc(ref, {
      xp: clampedXp,
      userLevel: lvl,
      niboLevel: lvl,
      totalInteractions: Math.max(0, Math.round(nextInteractions)),
      dailyChallengeDate: todayDateString(),
      dailyChallengeDone,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

// Memories
export async function fetchMemories(uid: string): Promise<MemoryItem[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), orderBy('updatedAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        label: data.label,
        value: data.value,
        category: data.category as MemoryCategory,
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveMemory(
  uid: string,
  label: string,
  value: string,
  category: MemoryCategory,
  existingId?: string
): Promise<MemoryItem> {
  const id = existingId || makeId('mem');
  const path = `users/${uid}/memories/${id}`;
  const cleanLabel = label.trim().slice(0, 80);
  const cleanValue = value.trim().slice(0, 300);
  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        label: cleanLabel,
        value: cleanValue,
        category,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        ownerId: uid,
        label: cleanLabel,
        value: cleanValue,
        category,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, label: cleanLabel, value: cleanValue, category, createdAtMs: Date.now(), updatedAtMs: Date.now() };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeMemory(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearAllMemories(uid: string, ids: string[]): Promise<void> {
  const batch = writeBatch(db);
  ids.slice(0, 400).forEach((id) => batch.delete(doc(db, `users/${uid}/memories/${id}`)));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/memories`);
  }
}

// Conversations
export async function fetchMessages(uid: string): Promise<ChatMessage[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: data.ownerId,
          role: data.role as 'user' | 'assistant',
          text: data.text,
          emotion: data.emotion,
          language: data.language,
          createdAtMs: toMs(data.createdAt),
        } as ChatMessage;
      })
      .reverse();
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function appendMessage(
  uid: string,
  role: 'user' | 'assistant',
  text: string,
  emotion: ChatMessage['emotion'],
  language: ChatMessage['language']
): Promise<ChatMessage> {
  const id = makeId('msg');
  const path = `users/${uid}/conversations/${id}`;
  const cleanText = text.trim().slice(0, 4000);
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      role,
      text: cleanText,
      emotion: emotion.slice(0, 32),
      language,
      createdAt: serverTimestamp(),
    });
    return { id, ownerId: uid, role, text: cleanText, emotion, language, createdAtMs: Date.now() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function clearAllMessages(uid: string, ids: string[]): Promise<void> {
  const batch = writeBatch(db);
  ids.slice(0, 400).forEach((id) => batch.delete(doc(db, `users/${uid}/conversations/${id}`)));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/conversations`);
  }
}

// Game Scores
export async function fetchScores(uid: string): Promise<GameScore[]> {
  const path = `users/${uid}/gameScores`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: data.ownerId,
        gameId: data.gameId,
        difficulty: data.difficulty,
        score: data.score,
        xpEarned: data.xpEarned,
        outcome: data.outcome,
        createdAtMs: toMs(data.createdAt),
      } as GameScore;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordGameScore(
  uid: string,
  gameId: GameScore['gameId'],
  difficulty: GameScore['difficulty'],
  score: number,
  xpEarned: number,
  outcome: GameScore['outcome']
): Promise<GameScore> {
  const id = makeId('scr');
  const path = `users/${uid}/gameScores/${id}`;
  const cleanScore = Math.max(0, Math.min(100_000, Math.round(score)));
  const cleanXp = Math.max(0, Math.min(500, Math.round(xpEarned)));
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      gameId,
      difficulty,
      score: cleanScore,
      xpEarned: cleanXp,
      outcome,
      createdAt: serverTimestamp(),
    });
    return { id, ownerId: uid, gameId, difficulty, score: cleanScore, xpEarned: cleanXp, outcome, createdAtMs: Date.now() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Achievements
export async function fetchAchievements(uid: string): Promise<AchievementRecord[]> {
  const path = `users/${uid}/achievements`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        badgeId: data.badgeId,
        title: data.title,
        xpEarned: data.xpEarned,
        unlockedAtMs: toMs(data.unlockedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function unlockAchievement(
  uid: string,
  badgeId: string,
  title: string,
  xpEarned: number
): Promise<AchievementRecord> {
  const path = `users/${uid}/achievements/${badgeId}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      badgeId,
      title: title.slice(0, 80),
      xpEarned: Math.max(0, Math.min(500, Math.round(xpEarned))),
      unlockedAt: serverTimestamp(),
    });
    return { id: badgeId, badgeId, title, xpEarned, unlockedAtMs: Date.now() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Owned Items
export async function fetchOwnedItems(uid: string): Promise<OwnedItemRecord[]> {
  const path = `users/${uid}/ownedItems`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        itemId: data.itemId,
        itemType: data.itemType,
        priceTier: data.priceTier,
        acquiredAtMs: toMs(data.acquiredAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function claimFreeItem(
  uid: string,
  itemId: string,
  itemType: OwnedItemRecord['itemType']
): Promise<OwnedItemRecord> {
  const safeId = itemId.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const path = `users/${uid}/ownedItems/${safeId}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      itemId: safeId,
      itemType,
      priceTier: 'free',
      acquiredAt: serverTimestamp(),
    });
    return { itemId: safeId, itemType, priceTier: 'free', acquiredAtMs: Date.now() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Safe Usage Logs
export async function logUsageEvent(
  uid: string,
  eventType: 'ai_chat' | 'voice_turn' | 'game_complete' | 'client_error',
  detail: string
): Promise<void> {
  const id = makeId('log');
  const path = `usageLogs/${id}`;
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      eventType,
      detail: detail.slice(0, 240),
      createdAt: serverTimestamp(),
    });
  } catch {
    // non-fatal log error
  }
}

// Announcements & AppConfig
export async function fetchActiveAnnouncements(): Promise<AnnouncementItem[]> {
  try {
    const q = query(collection(db, 'announcements'), where('active', '==', true), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        body: data.body,
        active: Boolean(data.active),
        createdBy: data.createdBy,
        createdAtMs: toMs(data.createdAt),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchAppConfig(): Promise<AppConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'global'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      defaultModel: d.defaultModel,
      enabledLanguages: Array.isArray(d.enabledLanguages) ? d.enabledLanguages : ['en', 'ar', 'aeb', 'fr'],
      gamesEnabled: Boolean(d.gamesEnabled),
      voiceEnabled: Boolean(d.voiceEnabled),
      plusPriceUsd: Number(d.plusPriceUsd || 0),
      creatorPriceUsd: Number(d.creatorPriceUsd || 0),
    };
  } catch {
    return null;
  }
}

// Admin operations (protected by Firestore rules isAdmin())
export async function adminListUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(50)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserTier(uid: string, tier: SubscriptionTier): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, { subscriptionTier: tier, updatedAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminGrantItem(uid: string, itemId: string, itemType: OwnedItemRecord['itemType'], priceTier: SubscriptionTier) {
  const safeId = itemId.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const ref = doc(db, `users/${uid}/ownedItems/${safeId}`);
  try {
    await setDoc(ref, { ownerId: uid, itemId: safeId, itemType, priceTier, acquiredAt: serverTimestamp() });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/ownedItems/${safeId}`);
  }
}

export async function adminSaveAnnouncement(adminUid: string, title: string, body: string, active: boolean) {
  const id = makeId('ann');
  try {
    await setDoc(doc(db, 'announcements', id), {
      title: title.slice(0, 120),
      body: body.slice(0, 600),
      active,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function adminDeleteAnnouncement(id: string) {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function adminSaveAppConfig(cfg: AppConfig) {
  try {
    await setDoc(doc(db, 'appConfig', 'global'), {
      ...cfg,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'appConfig/global');
  }
}

export async function adminFetchLogs() {
  try {
    const snap = await getDocs(query(collection(db, 'usageLogs'), orderBy('createdAt', 'desc'), limit(40)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAtMs: toMs(d.data().createdAt) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'usageLogs');
  }
}

export async function deleteAccountProfileDoc(uid: string) {
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}
