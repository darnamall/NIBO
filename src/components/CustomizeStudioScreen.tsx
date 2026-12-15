import { useState } from 'react';
import { Check, Lock } from 'lucide-react';
import { NiboViewport3D } from './NiboViewport3D';
import {
  COSMETIC_CATALOG,
  type CosmeticItem,
  type OwnedItemRecord,
  type RoomLightingId,
  type RoomThemeId,
  type UserProfile,
} from '../types/nibo';
import { getText, isRtl } from '../i18n/translations';

interface CustomizeStudioProps {
  profile: UserProfile;
  ownedItems: OwnedItemRecord[];
  onCustomize: (patch: Partial<UserProfile>) => Promise<void>;
  onClaimFree: (item: CosmeticItem) => Promise<void>;
  onOpenSubscriptions: () => void;
}

export function CustomizeStudioScreen({
  profile,
  ownedItems,
  onCustomize,
  onClaimFree,
  onOpenSubscriptions,
}: CustomizeStudioProps) {
  const [tab, setTab] = useState<'char' | 'room'>('char');
  const [statusNote, setStatusNote] = useState('');
  const t = (k: string) => getText(profile.language, k);
  const rtl = isRtl(profile.language);

  const ownedSet = new Set(ownedItems.map((o) => o.itemId));
  const isItemOwned = (item: CosmeticItem) => {
    const safeId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '_');
    if (ownedSet.has(safeId) || ownedSet.has(item.id)) return true;
    // Starter free defaults always owned
    if (
      item.id.startsWith('none_') ||
      item.id === 'default_shell' ||
      item.id === '#F4F6FA' ||
      item.id === 'cozy' ||
      ['plant', 'lamp', 'rug'].includes(item.id)
    ) {
      return true;
    }
    return false;
  };

  const handleSelect = async (item: CosmeticItem) => {
    setStatusNote('');
    const owned = isItemOwned(item);

    if (!owned) {
      if (item.priceTier === 'free') {
        await onClaimFree(item);
        setStatusNote(`Claimed ${item.fallbackLabel} and equipped!`);
      } else {
        setStatusNote(
          `${item.fallbackLabel} requires ${item.priceTier === 'plus' ? 'NIBO Plus' : 'NIBO Creator'}. Ownership is locked until confirmed.`
        );
        return;
      }
    }

    if (item.itemType === 'hat') await onCustomize({ equippedHat: item.id });
    if (item.itemType === 'glasses') await onCustomize({ equippedGlasses: item.id });
    if (item.itemType === 'accessory') await onCustomize({ equippedAccessory: item.id });
    if (item.itemType === 'outfit') await onCustomize({ equippedOutfit: item.id });
    if (item.itemType === 'color') await onCustomize({ equippedBodyColor: item.id });
    if (item.itemType === 'room') await onCustomize({ activeRoom: item.id as RoomThemeId });
    if (item.itemType === 'furniture') {
      const exists = profile.roomFurniture.includes(item.id);
      const next = exists
        ? profile.roomFurniture.filter((f) => f !== item.id)
        : [...profile.roomFurniture, item.id];
      await onCustomize({ roomFurniture: next });
    }
  };

  const isEquipped = (item: CosmeticItem) => {
    if (item.itemType === 'hat') return profile.equippedHat === item.id;
    if (item.itemType === 'glasses') return profile.equippedGlasses === item.id;
    if (item.itemType === 'accessory') return profile.equippedAccessory === item.id;
    if (item.itemType === 'outfit') return profile.equippedOutfit === item.id;
    if (item.itemType === 'color') return profile.equippedBodyColor === item.id;
    if (item.itemType === 'room') return profile.activeRoom === item.id;
    if (item.itemType === 'furniture') return profile.roomFurniture.includes(item.id);
    return false;
  };

  const renderGroup = (title: string, items: CosmeticItem[]) => (
    <div className="space-y-2.5">
      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {items.map((item) => {
          const owned = isItemOwned(item);
          const active = isEquipped(item);
          const locked = !owned && item.priceTier !== 'free';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => void handleSelect(item)}
              className={`p-3 rounded-2xl border text-start transition-all min-h-[64px] flex flex-col justify-between ${
                active
                  ? 'border-[#06B6D4] bg-[#06B6D4]/10'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                {item.swatch ? (
                  <span
                    className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 shrink-0"
                    style={{ backgroundColor: item.swatch }}
                  />
                ) : (
                  <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-700 shrink-0" />
                )}
                {active ? (
                  <Check className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE]" />
                ) : locked ? (
                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                ) : null}
              </div>
              <div className="mt-2">
                <p className="text-xs font-semibold truncate">{item.fallbackLabel}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {active
                    ? t('cust_equipped')
                    : owned
                      ? t('cust_owned')
                      : item.priceTier === 'free'
                        ? t('cust_claim_free')
                        : item.priceTier === 'plus'
                          ? t('cust_plus_req')
                          : t('cust_creator_req')}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="w-full max-w-6xl mx-auto px-4 py-5 pb-24 lg:pb-10 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">{t('cust_title')}</h1>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setTab('char')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'char' ? 'bg-white dark:bg-[#111827] shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t('cust_tab_char')}
          </button>
          <button
            type="button"
            onClick={() => setTab('room')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'room' ? 'bg-white dark:bg-[#111827] shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t('cust_tab_room')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Live 3D Studio Preview */}
        <div className="lg:col-span-6 h-72 sm:h-96 lg:h-[560px] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
          <NiboViewport3D
            emotion="happy"
            bodyColor={profile.equippedBodyColor}
            accentColor={profile.equippedAccentColor}
            hat={profile.equippedHat}
            glasses={profile.equippedGlasses}
            accessory={profile.equippedAccessory}
            outfit={profile.equippedOutfit}
            roomTheme={profile.activeRoom}
            roomLighting={profile.roomLighting}
            roomFurniture={profile.roomFurniture}
            cameraPreset={tab === 'room' ? 'room' : 'default'}
          />
        </div>

        {/* Controls Panel */}
        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 space-y-6 max-h-[560px] overflow-y-auto">
          {statusNote && (
            <div className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs flex items-center justify-between gap-3">
              <span>{statusNote}</span>
              {statusNote.includes('requires') && (
                <button
                  type="button"
                  onClick={onOpenSubscriptions}
                  className="text-[#0891B2] dark:text-[#22D3EE] font-semibold underline whitespace-nowrap"
                >
                  View plans
                </button>
              )}
            </div>
          )}

          {tab === 'char' ? (
            <>
              {renderGroup(t('cust_colors'), COSMETIC_CATALOG.filter((i) => i.itemType === 'color'))}
              {renderGroup(t('cust_hats'), COSMETIC_CATALOG.filter((i) => i.itemType === 'hat'))}
              {renderGroup(t('cust_glasses'), COSMETIC_CATALOG.filter((i) => i.itemType === 'glasses'))}
              {renderGroup(t('cust_acc'), COSMETIC_CATALOG.filter((i) => i.itemType === 'accessory'))}
              {renderGroup(t('cust_outfits'), COSMETIC_CATALOG.filter((i) => i.itemType === 'outfit'))}
            </>
          ) : (
            <>
              {renderGroup(t('cust_themes'), COSMETIC_CATALOG.filter((i) => i.itemType === 'room'))}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">{t('cust_lighting')}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['warm', 'cool', 'twilight', 'studio'] as RoomLightingId[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => void onCustomize({ roomLighting: mode })}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-medium capitalize min-h-[44px] ${
                        profile.roomLighting === mode
                          ? 'border-[#06B6D4] bg-[#06B6D4]/10 text-[#0891B2] dark:text-[#22D3EE]'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              {renderGroup(t('cust_furniture'), COSMETIC_CATALOG.filter((i) => i.itemType === 'furniture'))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
