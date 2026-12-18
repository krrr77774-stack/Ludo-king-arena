import React, { useState } from 'react';
import {
  Check,
  Crown,
  ImagePlus,
  Lock,
  Palette,
  ShoppingBag,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import {
  compressImageToBannerDataUrl,
  compressImageToSquareDataUrl,
  FREE_DEFAULT_AVATARS,
  PlayerAvatar,
  ProfileBanner,
  VipBadge,
} from '../game/avatars.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import {
  CUSTOM_BANNER_ITEM_ID,
  CUSTOM_PHOTO_PRICE,
  CUSTOM_PHOTO_UNLOCK_ID,
  getVisibleShopCatalog,
  type ShopCategory,
  type ShopItem,
} from '../game/shopCatalog.ts';
import type { UserProfile } from '../game/types.ts';
import {
  equipCustomBanner,
  equipCustomBannerUrl,
  equipCustomPhoto,
  purchaseOrEquipShopItem,
  selectPresetAvatar,
  toggleAdminVipPerk,
  unlockCustomPhotoSlot,
} from '../services/profileStorage.ts';

interface ShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onProfileChange: (next: UserProfile) => void;
  onSyncCloudAvatar?: (avatarId: string) => Promise<void>;
}

const SHOP_TABS: Array<{ id: ShopCategory; label: string }> = [
  { id: 'rings', label: 'RINGS' },
  { id: 'banners', label: 'BANNERS' },
  { id: 'icons', label: 'ICONS' },
  { id: 'dice_skins', label: 'DICE' },
  { id: 'board_themes', label: 'BOARDS' },
];

const TIER_BADGE_STYLE: Record<string, string> = {
  free: 'bg-slate-700/80 text-slate-200',
  mid: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40',
  high: 'bg-amber-400/20 text-amber-300 border border-amber-400/50',
  vip: 'bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-500 text-white shadow-[0_0_10px_rgba(217,70,239,0.55)]',
};

export const ShopModal: React.FC<ShopModalProps> = ({
  isOpen,
  onClose,
  profile,
  onProfileChange,
  onSyncCloudAvatar,
}) => {
  const [activeTab, setActiveTab] = useState<ShopCategory>('rings');
  const [previewRing, setPreviewRing] = useState<string | null>(null);
  const [previewBanner, setPreviewBanner] = useState<string | null>(null);
  const [bannerUrlInput, setBannerUrlInput] = useState(profile.customBannerUrl ?? '');
  const [notice, setNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const isAdmin = Boolean(profile.isAdmin);
  const unlockedSet = new Set(profile.unlockedShopItems ?? []);
  const customPhotoUnlocked = isAdmin || unlockedSet.has(CUSTOM_PHOTO_UNLOCK_ID);
  const visibleCatalog = getVisibleShopCatalog(isAdmin);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const handleSelectPreset = async (avatarId: string) => {
    const next = selectPresetAvatar(profile.id, avatarId);
    onProfileChange(next);
    if (onSyncCloudAvatar) {
      await onSyncCloudAvatar(avatarId).catch(() => {});
    }
    showNotice(`Equipped ${avatarId.toUpperCase()} icon`);
  };

  const handleUnlockCustomPhoto = () => {
    const res = unlockCustomPhotoSlot(profile.id);
    if (!res.ok) {
      showNotice(res.error ?? 'Insufficient coins.');
      return;
    }
    onProfileChange(res.profile);
    showNotice('Custom Photo Icon unlocked! Upload your photo below.');
  };

  const handleUploadCustomPhoto = async (file: File) => {
    try {
      const dataUrl = await compressImageToSquareDataUrl(file, 192);
      const next = equipCustomPhoto(profile.id, dataUrl);
      onProfileChange(next);
      showNotice('Custom profile photo equipped!');
    } catch {
      showNotice('Could not process that image file.');
    }
  };

  const handleUploadCustomBanner = async (file: File) => {
    try {
      const dataUrl = await compressImageToBannerDataUrl(file, 640, 240);
      const next = equipCustomBanner(profile.id, dataUrl);
      onProfileChange(next);
      setPreviewBanner(null);
      showNotice('Custom profile banner equipped!');
    } catch {
      showNotice('Could not process that banner image.');
    }
  };

  const handleBuyOrEquipItem = (item: ShopItem) => {
    const res = purchaseOrEquipShopItem(profile.id, item);
    if (!res.ok) {
      showNotice(res.error ?? 'Not enough coins.');
      return;
    }
    onProfileChange(res.profile);
    setPreviewRing(null);
    setPreviewBanner(null);
    showNotice(`${item.name} equipped`);
  };

  const isItemEquipped = (item: ShopItem): boolean => {
    if (item.equipSlot === 'frame') {
      return (profile.equippedShopItems?.frame ?? 'ring_basic') === item.equipValue;
    }
    if (item.equipSlot === 'banner') {
      return (profile.equippedShopItems?.banner ?? 'banner_slate') === item.equipValue;
    }
    if (item.equipSlot === 'diceSkin') {
      return (profile.equippedShopItems?.diceSkin ?? 'dice_royal') === item.equipValue;
    }
    if (item.equipSlot === 'boardTheme') {
      return (profile.equippedShopItems?.boardTheme ?? 'classic') === item.equipValue;
    }
    return false;
  };

  const categoryItems = visibleCatalog.filter((item) => item.category === activeTab);
  const shownRing = previewRing ?? profile.equippedShopItems?.frame ?? 'ring_basic';
  const shownBanner = previewBanner ?? profile.equippedShopItems?.banner ?? 'banner_slate';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B1739] border border-amber-400/40 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-blue-900/70">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/45">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wide text-white">
                COSMETICS SHOP
              </h2>
              <p className="text-[11px] text-blue-200/75">
                Avatar rings, profile banners, dice &amp; boards
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div
              className="flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/60 px-3 py-1"
              title={isAdmin ? 'Unlimited Coins' : `${formatExactCoins(profile.coins)} Coins`}
            >
              <CrunchyCoinIcon size={20} />
              <span className={`${isAdmin ? 'text-base leading-none' : 'text-sm'} ${CRUNCHY_COIN_TEXT_CLASS}`}>
                {isAdmin ? '∞' : formatCompactCoins(profile.coins)}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cosmetics shop"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-blue-900/50 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Profile Style Preview Card */}
        <div className="px-4 pt-3">
          <ProfileBanner
            bannerId={shownBanner}
            customBannerDataUrl={profile.customBannerDataUrl}
            customBannerUrl={profile.customBannerUrl}
            className="rounded-2xl border border-amber-400/45 shadow-lg p-3.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  avatarId={profile.avatarId}
                  avatarType={profile.avatarType}
                  customPhotoDataUrl={profile.customPhotoDataUrl}
                  frameId={shownRing}
                  size={52}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`truncate font-display text-base font-extrabold uppercase tracking-wide ${
                        isAdmin && profile.equippedShopItems?.nameGlow
                          ? 'vip-name-glow'
                          : 'text-white drop-shadow'
                      }`}
                    >
                      {profile.username}
                    </span>
                    {isAdmin && profile.equippedShopItems?.vipBadge && (
                      <VipBadge size={16} />
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-100/85">
                    <Palette className="w-3 h-3 text-amber-300" />
                    <span>
                      {previewRing || previewBanner ? 'Live Preview' : 'Equipped Style'}
                    </span>
                  </div>
                </div>
              </div>
              {(previewRing || previewBanner) && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewRing(null);
                    setPreviewBanner(null);
                  }}
                  className="shrink-0 rounded-lg bg-slate-950/70 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-300 hover:bg-slate-950 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </ProfileBanner>
        </div>

        {/* Category Tabs */}
        <div className="px-4 pt-3">
          <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#070F26] p-1 border border-blue-900/60">
            {SHOP_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTab(t.id);
                  setPreviewRing(null);
                  setPreviewBanner(null);
                }}
                className={`min-h-[36px] rounded-lg px-1 text-[9px] sm:text-[11px] font-display font-extrabold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-blue-200/75 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Feedback Banner */}
        {notice && (
          <div className="mx-4 mt-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3.5 py-2 text-xs font-semibold text-emerald-200 text-center">
            {notice}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
          {/* Admin-Exclusive VIP Perks quick bar */}
          {isAdmin && (activeTab === 'rings' || activeTab === 'banners') && (
            <div className="rounded-2xl bg-gradient-to-r from-fuchsia-950/80 via-[#192259] to-cyan-950/70 border border-fuchsia-400/45 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-fuchsia-200">
                <Crown className="w-4 h-4 text-amber-300" />
                <span>VIP Perks</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = toggleAdminVipPerk(
                      profile.id,
                      'nameGlow',
                      !profile.equippedShopItems?.nameGlow
                    );
                    onProfileChange(next);
                  }}
                  className={`min-h-[32px] rounded-lg px-2.5 text-[10px] font-extrabold uppercase tracking-wider cursor-pointer ${
                    profile.equippedShopItems?.nameGlow
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Name Glow {profile.equippedShopItems?.nameGlow ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = toggleAdminVipPerk(
                      profile.id,
                      'vipBadge',
                      !profile.equippedShopItems?.vipBadge
                    );
                    onProfileChange(next);
                  }}
                  className={`min-h-[32px] rounded-lg px-2.5 text-[10px] font-extrabold uppercase tracking-wider cursor-pointer ${
                    profile.equippedShopItems?.vipBadge
                      ? 'bg-fuchsia-500 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  VIP Badge {profile.equippedShopItems?.vipBadge ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'icons' ? (
            <>
              <div className="rounded-2xl bg-[#112252]/75 border border-blue-800/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-100">
                    Free Default Icons
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    All Unlocked
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {FREE_DEFAULT_AVATARS.map((av) => {
                    const selected =
                      profile.avatarType === 'preset' && profile.avatarId === av.id;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => void handleSelectPreset(av.id)}
                        className={`min-h-[86px] flex flex-col items-center justify-center gap-1.5 rounded-2xl p-2 border transition-all active:scale-95 cursor-pointer ${
                          selected
                            ? 'bg-blue-900/70 border-amber-400 shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                            : 'bg-[#091432]/80 border-blue-800/50 hover:border-blue-500/70'
                        }`}
                      >
                        <PlayerAvatar
                          avatarId={av.id}
                          avatarType="preset"
                          frameId={profile.equippedShopItems?.frame}
                          size={38}
                        />
                        <span className="text-[11px] font-display font-bold uppercase tracking-wider text-white">
                          {av.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Profile Photo Unlock */}
              <div className="rounded-2xl bg-gradient-to-br from-[#193275] to-[#0E1E4A] border border-amber-400/50 p-4 space-y-3">
                <div className="flex items-center gap-3 min-w-0">
                  {profile.customPhotoDataUrl ? (
                    <PlayerAvatar
                      avatarId={profile.avatarId}
                      avatarType="custom"
                      customPhotoDataUrl={profile.customPhotoDataUrl}
                      frameId={profile.equippedShopItems?.frame}
                      size={46}
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 border border-amber-400/40">
                      <ImagePlus className="w-6 h-6" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-extrabold uppercase tracking-wide text-white">
                        Custom Profile Icon
                      </span>
                      <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-amber-300">
                        VIP
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-blue-100/80">
                      Upload any photo from your device gallery and equip anytime
                    </p>
                  </div>
                </div>

                {!customPhotoUnlocked ? (
                  <button
                    type="button"
                    disabled={!isAdmin && profile.coins < CUSTOM_PHOTO_PRICE}
                    onClick={handleUnlockCustomPhoto}
                    className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-amber-400 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-45 cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Unlock Custom Photo</span>
                    <CrunchyCoinIcon size={18} />
                    <span className="font-mono-num font-black text-sm" title={`${formatExactCoins(CUSTOM_PHOTO_PRICE)} Coins`}>
                      {formatCompactCoins(CUSTOM_PHOTO_PRICE)}
                    </span>
                  </button>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <label className="flex-1 min-w-[160px] min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-xs font-extrabold uppercase tracking-wider text-slate-950 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      {profile.customPhotoDataUrl ? 'Change Photo' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadCustomPhoto(file);
                        }}
                      />
                    </label>
                    {profile.customPhotoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          onProfileChange(
                            equipCustomPhoto(profile.id, profile.customPhotoDataUrl!)
                          )
                        }
                        className={`min-h-[44px] px-4 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer ${
                          profile.avatarType === 'custom'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                            : 'bg-slate-800 text-white hover:bg-slate-700'
                        }`}
                      >
                        {profile.avatarType === 'custom' ? 'Equipped' : 'Equip Photo'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              {categoryItems.map((item) => {
                const owned = isAdmin || item.price === 0 || unlockedSet.has(item.id);
                const equipped = isItemEquipped(item);
                const canAfford = isAdmin || profile.coins >= item.price;
                const isCustomBanner = item.id === CUSTOM_BANNER_ITEM_ID;

                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3.5 transition-all space-y-2.5 ${
                        equipped
                          ? 'bg-[#142B66] border-amber-400 shadow-[0_0_20px_rgba(250,204,21,0.18)]'
                          : item.tier === 'vip'
                            ? 'bg-gradient-to-r from-[#1A1344]/95 to-[#0D1E4B]/95 border-fuchsia-500/45'
                            : 'bg-[#0E1E4A]/90 border-blue-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            if (item.equipSlot === 'frame') setPreviewRing(item.equipValue);
                            else if (item.equipSlot === 'banner') setPreviewBanner(item.equipValue);
                          }}
                          className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                        >
                          {item.equipSlot === 'frame' ? (
                            <div className="shrink-0 p-1">
                              <PlayerAvatar
                                avatarId={profile.avatarId}
                                avatarType={profile.avatarType}
                                customPhotoDataUrl={profile.customPhotoDataUrl}
                                frameId={item.equipValue}
                                size={38}
                              />
                            </div>
                          ) : item.equipSlot === 'banner' ? (
                            <ProfileBanner
                              bannerId={item.equipValue}
                              customBannerDataUrl={profile.customBannerDataUrl}
                              customBannerUrl={profile.customBannerUrl}
                              className="h-12 w-20 shrink-0 rounded-xl border border-white/20"
                            />
                        ) : (
                          <div
                            className={`h-12 w-12 shrink-0 rounded-xl bg-gradient-to-br ${item.previewSwatch} border border-white/20 flex items-center justify-center shadow-inner`}
                          >
                            {item.badge && (
                              <Sparkles className="w-4 h-4 text-white drop-shadow" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white truncate">
                              {item.name}
                            </span>
                            {item.badge && (
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                                  TIER_BADGE_STYLE[item.tier] ?? TIER_BADGE_STYLE.free
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-blue-200/75 leading-snug">
                            {item.description}
                          </p>
                        </div>
                      </button>

                      {!isCustomBanner && (
                        <button
                          type="button"
                          disabled={!owned && !canAfford}
                          onClick={() => handleBuyOrEquipItem(item)}
                          className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold uppercase tracking-wider shrink-0 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer disabled:opacity-40 ${
                            equipped
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                              : owned
                                ? 'bg-blue-700/80 text-white hover:bg-blue-600'
                                : 'bg-amber-400/20 border border-amber-400/75 hover:bg-amber-400/35'
                          }`}
                        >
                          {equipped ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Equipped
                            </>
                          ) : owned ? (
                            'Equip'
                          ) : (
                            <>
                              <CrunchyCoinIcon size={17} />
                              <span className={`text-sm leading-none ${CRUNCHY_COIN_TEXT_CLASS}`} title={`${formatExactCoins(item.price)} Coins`}>
                                {formatCompactCoins(item.price)}
                              </span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {isCustomBanner && isAdmin && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center gap-2">
                          <label className="flex-1 min-h-[40px] flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-amber-400 px-3 text-xs font-extrabold uppercase tracking-wider text-slate-950 cursor-pointer">
                            <Upload className="w-4 h-4" />
                            <span>
                              {profile.customBannerDataUrl ? 'Replace Banner Image' : 'Upload Banner Image'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleUploadCustomBanner(file);
                              }}
                            />
                          </label>
                          {(profile.customBannerDataUrl || profile.customBannerUrl) && (
                            <button
                              type="button"
                              onClick={() => handleBuyOrEquipItem(item)}
                              className={`min-h-[40px] px-3 rounded-xl text-xs font-extrabold uppercase cursor-pointer ${
                                equipped
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                                  : 'bg-blue-700 text-white hover:bg-blue-600'
                              }`}
                            >
                              {equipped ? 'Active' : 'Equip'}
                            </button>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={bannerUrlInput}
                            onChange={(e) => setBannerUrlInput(e.target.value)}
                            placeholder="https://example.com/banner.jpg"
                            className="flex-1 min-w-0 min-h-[36px] rounded-lg bg-slate-950 border border-fuchsia-400/40 px-2.5 text-[11px] text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-400"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const res = equipCustomBannerUrl(profile.id, bannerUrlInput);
                              if (!res.ok) {
                                showNotice(res.error);
                                return;
                              }
                              onProfileChange(res.profile);
                              setPreviewBanner(null);
                              showNotice('Custom banner URL applied!');
                            }}
                            className="min-h-[36px] rounded-lg bg-amber-400 hover:bg-amber-300 px-3 text-[10px] font-extrabold uppercase text-slate-950 cursor-pointer"
                          >
                            Apply URL
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
