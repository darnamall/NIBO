export type LanguageCode = 'en' | 'ar' | 'aeb' | 'fr';
export type ThemeMode = 'light' | 'dark';
export type PersonalityMode = 'playful' | 'calm' | 'curious' | 'coach';
export type SubscriptionTier = 'free' | 'plus' | 'creator';
export type RoomThemeId = 'cozy' | 'futuristic' | 'space' | 'dream' | 'gaming';
export type RoomLightingId = 'warm' | 'cool' | 'twilight' | 'studio';
export type GameId = 'rps' | 'memory' | 'guess_word' | 'reaction' | 'rhythm';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type MemoryCategory = 'name' | 'interest' | 'game' | 'language' | 'preference' | 'note';
export type NavTab = 'home' | 'chat' | 'games' | 'customize' | 'profile';

export type NiboEmotion =
  | 'happy'
  | 'laughing'
  | 'curious'
  | 'surprised'
  | 'thinking'
  | 'sleeping'
  | 'dancing'
  | 'sad'
  | 'excited'
  | 'listening'
  | 'speaking';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  niboNickname: string;
  language: LanguageCode;
  theme: ThemeMode;
  personality: PersonalityMode;
  voiceId: string;
  voiceRate: number;
  voiceEnabled: boolean;
  memoryEnabled: boolean;
  notificationsEnabled: boolean;
  onboardingCompleted: boolean;
  interests: string[];
  xp: number;
  userLevel: number;
  niboLevel: number;
  totalInteractions: number;
  equippedBodyColor: string;
  equippedAccentColor: string;
  equippedHat: string;
  equippedGlasses: string;
  equippedAccessory: string;
  equippedOutfit: string;
  activeRoom: RoomThemeId;
  roomLighting: RoomLightingId;
  roomFurniture: string[];
  dailyChallengeDate: string;
  dailyChallengeDone: boolean;
  subscriptionTier: SubscriptionTier;
}

export interface MemoryItem {
  id: string;
  ownerId: string;
  label: string;
  value: string;
  category: MemoryCategory;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  text: string;
  emotion: NiboEmotion;
  language: LanguageCode;
  createdAtMs: number;
  suggestedMemory?: {
    label: string;
    value: string;
    category: MemoryCategory;
  } | null;
}

export interface GameScore {
  id: string;
  ownerId: string;
  gameId: GameId;
  difficulty: DifficultyLevel;
  score: number;
  xpEarned: number;
  outcome: 'win' | 'loss' | 'draw' | 'complete';
  createdAtMs: number;
}

export interface AchievementRecord {
  id: string;
  badgeId: string;
  title: string;
  xpEarned: number;
  unlockedAtMs: number;
}

export interface OwnedItemRecord {
  itemId: string;
  itemType: 'hat' | 'glasses' | 'accessory' | 'outfit' | 'color' | 'room' | 'furniture';
  priceTier: SubscriptionTier;
  acquiredAtMs: number;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  active: boolean;
  createdBy: string;
  createdAtMs: number;
}

export interface AppConfig {
  defaultModel: string;
  enabledLanguages: string[];
  gamesEnabled: boolean;
  voiceEnabled: boolean;
  plusPriceUsd: number;
  creatorPriceUsd: number;
}

export interface ServerStatus {
  geminiConfigured: boolean;
  defaultModel: string;
  availableModels: string[];
  ttsConfigured: boolean;
  paymentsConfigured: boolean;
  rateLimitPerMin: number;
  firebaseProjectConfigured: boolean;
}

export interface CosmeticItem {
  id: string;
  itemType: 'hat' | 'glasses' | 'accessory' | 'outfit' | 'color' | 'room' | 'furniture';
  labelKey: string;
  fallbackLabel: string;
  priceTier: SubscriptionTier;
  swatch?: string;
}

export const ADMIN_EMAIL = 'mmzhoussem@gmail.com';

export const NIBO_IMAGES = {
  appIcon: '/src/assets/images/nibo_app_icon_1797355890752.jpg',
  onboardingWelcome: '/src/assets/images/nibo_onboarding_welcome_1797355891224.jpg',
  onboardingVoice: '/src/assets/images/nibo_onboarding_voice_1797355890310.jpg',
  onboardingGames: '/src/assets/images/nibo_onboarding_games_1797355891578.jpg',
} as const;

export const LANGUAGE_OPTIONS: Array<{ code: LanguageCode; label: string; native: string; dir: 'ltr' | 'rtl'; speechLang: string }> = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr', speechLang: 'en-US' },
  { code: 'ar', label: 'Arabic', native: 'العربية', dir: 'rtl', speechLang: 'ar-SA' },
  { code: 'aeb', label: 'Tunisian Arabic', native: 'الدارجة التونسية', dir: 'rtl', speechLang: 'ar-TN' },
  { code: 'fr', label: 'French', native: 'Français', dir: 'ltr', speechLang: 'fr-FR' },
];

export const INTEREST_OPTIONS = [
  'technology',
  'music',
  'gaming',
  'science',
  'art',
  'stories',
  'cooking',
  'languages',
] as const;

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // Hats
  { id: 'none_hat', itemType: 'hat', labelKey: 'item_none', fallbackLabel: 'None', priceTier: 'free' },
  { id: 'cap_cyan', itemType: 'hat', labelKey: 'item_cap_cyan', fallbackLabel: 'Cyan Cap', priceTier: 'free', swatch: '#06B6D4' },
  { id: 'beanie_navy', itemType: 'hat', labelKey: 'item_beanie_navy', fallbackLabel: 'Cozy Beanie', priceTier: 'free', swatch: '#1E3A5F' },
  { id: 'crown_gold', itemType: 'hat', labelKey: 'item_crown_gold', fallbackLabel: 'Star Crown', priceTier: 'plus', swatch: '#EAB308' },
  { id: 'astro_halo', itemType: 'hat', labelKey: 'item_astro_halo', fallbackLabel: 'Orbit Halo', priceTier: 'creator', swatch: '#A78BFA' },
  // Glasses
  { id: 'none_glasses', itemType: 'glasses', labelKey: 'item_none', fallbackLabel: 'None', priceTier: 'free' },
  { id: 'round_silver', itemType: 'glasses', labelKey: 'item_round_silver', fallbackLabel: 'Round Silver', priceTier: 'free', swatch: '#CBD5E1' },
  { id: 'visor_shade', itemType: 'glasses', labelKey: 'item_visor_shade', fallbackLabel: 'Tint Visor', priceTier: 'free', swatch: '#0F172A' },
  { id: 'cyber_frames', itemType: 'glasses', labelKey: 'item_cyber_frames', fallbackLabel: 'Prism Frames', priceTier: 'plus', swatch: '#7C3AED' },
  // Accessories
  { id: 'none_acc', itemType: 'accessory', labelKey: 'item_none', fallbackLabel: 'None', priceTier: 'free' },
  { id: 'scarf_cyan', itemType: 'accessory', labelKey: 'item_scarf_cyan', fallbackLabel: 'Pocket Scarf', priceTier: 'free', swatch: '#22D3EE' },
  { id: 'bowtie_purple', itemType: 'accessory', labelKey: 'item_bowtie_purple', fallbackLabel: 'Dream Bowtie', priceTier: 'free', swatch: '#7C3AED' },
  { id: 'mini_backpack', itemType: 'accessory', labelKey: 'item_mini_backpack', fallbackLabel: 'Jet Pack', priceTier: 'plus', swatch: '#94A3B8' },
  { id: 'wing_fins', itemType: 'accessory', labelKey: 'item_wing_fins', fallbackLabel: 'Aero Wings', priceTier: 'creator', swatch: '#38BDF8' },
  // Outfits
  { id: 'default_shell', itemType: 'outfit', labelKey: 'item_default_shell', fallbackLabel: 'Classic Pearl', priceTier: 'free', swatch: '#F1F5F9' },
  { id: 'hoodie_vest', itemType: 'outfit', labelKey: 'item_hoodie_vest', fallbackLabel: 'Cozy Vest', priceTier: 'free', swatch: '#334155' },
  { id: 'space_suit', itemType: 'outfit', labelKey: 'item_space_suit', fallbackLabel: 'Orbital Suit', priceTier: 'plus', swatch: '#E2E8F0' },
  { id: 'dream_cape', itemType: 'outfit', labelKey: 'item_dream_cape', fallbackLabel: 'Aurora Cape', priceTier: 'creator', swatch: '#6D28D9' },
  // Body Colors
  { id: '#F4F6FA', itemType: 'color', labelKey: 'color_pearl', fallbackLabel: 'Pearl White', priceTier: 'free', swatch: '#F4F6FA' },
  { id: '#DCE8F5', itemType: 'color', labelKey: 'color_frost', fallbackLabel: 'Frost Silver', priceTier: 'free', swatch: '#DCE8F5' },
  { id: '#EDE9FE', itemType: 'color', labelKey: 'color_lavender', fallbackLabel: 'Soft Lavender', priceTier: 'free', swatch: '#EDE9FE' },
  { id: '#1E293B', itemType: 'color', labelKey: 'color_midnight', fallbackLabel: 'Midnight Navy', priceTier: 'plus', swatch: '#1E293B' },
  { id: '#FEF3C7', itemType: 'color', labelKey: 'color_champagne', fallbackLabel: 'Warm Gold', priceTier: 'creator', swatch: '#FEF3C7' },
  // Rooms
  { id: 'cozy', itemType: 'room', labelKey: 'room_cozy', fallbackLabel: 'Cozy Bedroom', priceTier: 'free', swatch: '#E8DFD1' },
  { id: 'futuristic', itemType: 'room', labelKey: 'room_futuristic', fallbackLabel: 'Futuristic Studio', priceTier: 'free', swatch: '#DCE6F2' },
  { id: 'gaming', itemType: 'room', labelKey: 'room_gaming', fallbackLabel: 'Gaming Room', priceTier: 'free', swatch: '#1E1B4B' },
  { id: 'space', itemType: 'room', labelKey: 'room_space', fallbackLabel: 'Space Station', priceTier: 'plus', swatch: '#0B1220' },
  { id: 'dream', itemType: 'room', labelKey: 'room_dream', fallbackLabel: 'Dream World', priceTier: 'creator', swatch: '#4C1D95' },
  // Furniture
  { id: 'plant', itemType: 'furniture', labelKey: 'furn_plant', fallbackLabel: 'Potted Plant', priceTier: 'free' },
  { id: 'lamp', itemType: 'furniture', labelKey: 'furn_lamp', fallbackLabel: 'Floor Lamp', priceTier: 'free' },
  { id: 'bookshelf', itemType: 'furniture', labelKey: 'furn_bookshelf', fallbackLabel: 'Side Shelf', priceTier: 'free' },
  { id: 'rug', itemType: 'furniture', labelKey: 'furn_rug', fallbackLabel: 'Woven Rug', priceTier: 'free' },
  { id: 'cube_speaker', itemType: 'furniture', labelKey: 'furn_speaker', fallbackLabel: 'Holo Speaker', priceTier: 'plus' },
];

export const ACHIEVEMENT_DEFS = [
  { badgeId: 'first_hello', title: 'First Hello', desc: 'Complete onboarding with NIBO', xp: 40 },
  { badgeId: 'curious_tap', title: 'Playful Tap', desc: 'Interact with NIBO 5 times in 3D', xp: 30 },
  { badgeId: 'first_chat', title: 'Warm Conversation', desc: 'Send your first message to NIBO', xp: 35 },
  { badgeId: 'first_game', title: 'Game On', desc: 'Finish any mini-game round', xp: 45 },
  { badgeId: 'game_master', title: 'All-Rounder', desc: 'Earn 200+ total XP with NIBO', xp: 60 },
  { badgeId: 'stylist', title: 'Room Stylist', desc: 'Customize NIBO or its room', xp: 30 },
  { badgeId: 'memory_keeper', title: 'Trusted Memory', desc: 'Save an approved memory note', xp: 40 },
  { badgeId: 'daily_spark', title: 'Daily Challenge', desc: 'Complete today’s optional challenge', xp: 50 },
] as const;

export function xpToLevel(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 60)) + 1);
}

export function levelProgressPercent(xp: number): number {
  const lvl = xpToLevel(xp);
  const currMin = (lvl - 1) * (lvl - 1) * 60;
  const nextMin = lvl * lvl * 60;
  return Math.min(100, Math.max(0, Math.round(((xp - currMin) / (nextMin - currMin)) * 100)));
}

export function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultProfile(uid: string, displayName = 'Explorer', email = ''): UserProfile {
  return {
    uid,
    displayName: displayName.slice(0, 80) || 'Explorer',
    email: email.slice(0, 160),
    niboNickname: 'NIBO',
    language: 'en',
    theme: 'light',
    personality: 'playful',
    voiceId: '',
    voiceRate: 1.0,
    voiceEnabled: true,
    memoryEnabled: false,
    notificationsEnabled: false,
    onboardingCompleted: false,
    interests: ['technology', 'music', 'gaming'],
    xp: 0,
    userLevel: 1,
    niboLevel: 1,
    totalInteractions: 0,
    equippedBodyColor: '#F4F6FA',
    equippedAccentColor: '#06B6D4',
    equippedHat: 'none_hat',
    equippedGlasses: 'none_glasses',
    equippedAccessory: 'none_acc',
    equippedOutfit: 'default_shell',
    activeRoom: 'cozy',
    roomLighting: 'warm',
    roomFurniture: ['plant', 'rug', 'lamp'],
    dailyChallengeDate: todayDateString(),
    dailyChallengeDone: false,
    subscriptionTier: 'free',
  };
}
