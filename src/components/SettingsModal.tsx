import React, { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  Infinity as InfinityIcon,
  Music,
  Palette,
  Play,
  RotateCcw,
  ShieldCheck,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  compressImageToBannerDataUrl,
  PlayerAvatar,
  ProfileBanner,
  VipBadge,
} from '../game/avatars.tsx';
import {
  CUSTOM_BANNER_ITEM_ID,
  SHOP_CATALOG,
} from '../game/shopCatalog.ts';
import {
  type AudioSettingsSnapshot,
  DEFAULT_BGM_PATH,
  DEFAULT_SFX_PATHS,
  type SfxSlot,
  soundEngine,
} from '../game/sound.ts';
import type { UserProfile } from '../game/types.ts';
import {
  changeAdminPlayerUid,
  equipCustomBanner,
  equipCustomBannerUrl,
  purchaseOrEquipShopItem,
  toggleAdminVipPerk,
} from '../services/profileStorage.ts';
import { reindexSenderMetadataInMailboxes } from '../services/mailboxService.ts';
import {
  indexPlayerInUidDirectory,
  isCloudUidTaken,
  isLocalDirectoryUidTaken,
} from '../services/uidDirectoryService.ts';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isAdmin: boolean;
  profile?: UserProfile;
  onProfileChange?: (next: UserProfile) => void;
}

const SFX_META: Array<{ slot: SfxSlot; label: string }> = [
  { slot: 'dice', label: 'Dice Roll SFX' },
  { slot: 'step', label: 'Token Move / Step SFX' },
  { slot: 'capture', label: 'Token Capture SFX' },
  { slot: 'home', label: 'Token Home / Finish SFX' },
  { slot: 'win', label: 'Game Win / Fireworks SFX' },
  { slot: 'click', label: 'Button Tap / Click SFX' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  isAdmin,
  profile,
  onProfileChange,
}) => {
  const [snap, setSnap] = useState<AudioSettingsSnapshot>(() => soundEngine.getSnapshot());
  const [urlInput, setUrlInput] = useState(snap.bgmUrl);
  const [sfxInputs, setSfxInputs] = useState<Record<SfxSlot, string>>(snap.sfxPaths);
  const [adminUidInput, setAdminUidInput] = useState(profile?.playerUid ?? '11118');
  const [bannerUrlInput, setBannerUrlInput] = useState(profile?.customBannerUrl ?? '');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  useEffect(() => {
    setAdminUidInput(profile?.playerUid ?? '11118');
    setBannerUrlInput(profile?.customBannerUrl ?? '');
  }, [profile?.playerUid, profile?.customBannerUrl]);

  useEffect(() => {
    const unsub = soundEngine.subscribe(() => {
      const next = soundEngine.getSnapshot();
      setSnap(next);
      setUrlInput(next.bgmUrl);
      setSfxInputs(next.sfxPaths);
    });
    return unsub;
  }, []);

  if (!isOpen) return null;

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2000);
  };

  const testSfx = (slot: SfxSlot) => {
    if (slot === 'dice') soundEngine.playDiceRoll();
    else if (slot === 'capture') soundEngine.playCapture();
    else if (slot === 'home') soundEngine.playHomeGoal();
    else if (slot === 'win') soundEngine.playWinFireworks();
    else if (slot === 'click') soundEngine.playButtonClick();
    else soundEngine.playStep();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B1739] border border-amber-400/35 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-blue-900/70">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
              SETTINGS
            </h2>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 border border-amber-400/50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                <ShieldCheck className="w-3 h-3" />
                Developer
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-blue-900/50 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {savedNotice && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3.5 py-2 text-xs font-bold text-emerald-200 flex items-center justify-center gap-1.5">
              <Check className="w-4 h-4 text-emerald-400" />
              {savedNotice}
            </div>
          )}
          {errorNotice && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3.5 py-2 text-xs font-bold text-rose-200 text-center">
              {errorNotice}
            </div>
          )}

          {/* Clean Player Settings ONLY: BGM ON/OFF, BGM Volume Slider, SFX Volume Slider */}
          <div className="rounded-2xl bg-[#10214E]/80 border border-blue-800/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-100">
                <Music className="w-4 h-4 text-amber-400" />
                <span>BGM</span>
              </div>
              <button
                type="button"
                onClick={() => soundEngine.toggleBgm()}
                className={`min-h-[34px] rounded-lg px-3.5 text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
                  snap.bgmEnabled
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-800 text-slate-300 border border-slate-700'
                }`}
              >
                {snap.bgmEnabled ? 'BGM: ON' : 'BGM: OFF'}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] font-semibold uppercase text-blue-200/80 w-24">
                BGM Volume
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(snap.bgmVolume * 100)}
                onChange={(e) => soundEngine.setBgmVolume(Number(e.target.value) / 100)}
                aria-label="BGM volume"
                className="flex-1 accent-amber-400 cursor-pointer"
              />
              <span className="font-mono-num text-xs font-bold text-amber-300 w-10 text-right">
                {Math.round(snap.bgmVolume * 100)}%
              </span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#10214E]/80 border border-blue-800/60 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-100">
              {snap.sfxVolume === 0 || snap.sfxMuted || snap.masterMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-400" />
              )}
              <span>Sound Effects (SFX)</span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] font-semibold uppercase text-blue-200/80 w-24">
                SFX Volume
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(snap.sfxVolume * 100)}
                onChange={(e) => {
                  const val = Number(e.target.value) / 100;
                  soundEngine.setSfxVolume(val);
                  if (val > 0 && snap.sfxMuted) {
                    soundEngine.setSfxMuted(false);
                  }
                }}
                aria-label="Sound effects volume"
                className="flex-1 accent-amber-400 cursor-pointer"
              />
              <span className="font-mono-num text-xs font-bold text-amber-300 w-10 text-right">
                {Math.round(snap.sfxVolume * 100)}%
              </span>
            </div>
          </div>

          {/* Strictly Admin-Only Developer / Audio Panel (zero traces rendered for regular players) */}
          {isAdmin && (
            <>
              <div className="rounded-2xl bg-amber-400/10 border border-amber-400/40 px-4 py-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-amber-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Unlimited Coins Active</span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono-num font-extrabold text-white">
                  <InfinityIcon className="w-4 h-4 text-amber-400" />
                  UNLIMITED
                </span>
              </div>

              <div className="rounded-2xl bg-[#091432] border border-amber-400/35 p-4 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  Developer BGM Configuration
                </div>
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-blue-200/75">
                    BGM Track Path / Custom URL
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder={DEFAULT_BGM_PATH}
                      className="flex-1 min-w-0 min-h-[40px] rounded-xl bg-slate-950 border border-blue-800/70 px-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.setBgmUrl(urlInput);
                        flashNotice('BGM path updated');
                      }}
                      className="min-h-[40px] rounded-xl bg-amber-400 hover:bg-amber-300 px-3 text-xs font-extrabold uppercase text-slate-950 cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-blue-800/70 px-3 text-xs font-semibold text-slate-200 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-amber-400" />
                      <span>Upload Local BGM</span>
                      <input
                        type="file"
                        accept="audio/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            soundEngine.setBgmFile(f);
                            flashNotice('Local BGM loaded');
                          }
                        }}
                      />
                    </label>
                    {snap.bgmUrl !== DEFAULT_BGM_PATH && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.resetBgmToDefault();
                          flashNotice('Default BGM restored');
                        }}
                        className="min-h-[40px] rounded-xl bg-slate-800 px-3 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[#091432] border border-amber-400/35 p-4 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  SFX Library Manager
                </div>
                <div className="space-y-2.5">
                  {SFX_META.map((item) => {
                    const currentPath = sfxInputs[item.slot] ?? DEFAULT_SFX_PATHS[item.slot];
                    const isCustom = Boolean(snap.customSfxLabels[item.slot]);
                    return (
                      <div
                        key={item.slot}
                        className="rounded-xl bg-slate-950/85 border border-blue-900/60 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{item.label}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              data-no-click-sfx="true"
                              onClick={() => testSfx(item.slot)}
                              title="Preview sound"
                              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg bg-slate-800 text-amber-400 hover:bg-slate-700 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <label
                              title="Upload replacement file"
                              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <input
                                type="file"
                                accept="audio/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) {
                                    soundEngine.setCustomSfxFile(item.slot, f);
                                    flashNotice(`${item.label} replaced`);
                                  }
                                }}
                              />
                            </label>
                            {isCustom && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.resetCustomSfx(item.slot);
                                  flashNotice(`${item.label} reset`);
                                }}
                                title="Reset to default"
                                className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={currentPath}
                            onChange={(e) =>
                              setSfxInputs((prev) => ({
                                ...prev,
                                [item.slot]: e.target.value,
                              }))
                            }
                            className="flex-1 min-w-0 min-h-[34px] rounded-lg bg-slate-900 border border-slate-800 px-2.5 text-[10px] text-slate-300 focus:outline-none focus:ring-1 focus:ring-amber-400"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.setCustomSfxUrl(item.slot, currentPath);
                              flashNotice(`${item.label} updated`);
                            }}
                            className="min-h-[34px] rounded-lg bg-blue-700 hover:bg-blue-600 px-2.5 text-[10px] font-bold uppercase text-white cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Admin-Only Custom UID & VIP Cosmetics Studio */}
              {profile && onProfileChange && (
                <>
                  <div className="rounded-2xl bg-[#091432] border border-amber-400/45 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                        Change Admin UID
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-blue-200/80">
                        Current: {profile.playerUid}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={16}
                        value={adminUidInput}
                        onChange={(e) => setAdminUidInput(e.target.value)}
                        placeholder="e.g. 11118 or 81"
                        className="flex-1 min-w-0 min-h-[38px] rounded-xl bg-slate-950 border border-blue-800/70 px-3 font-mono-num text-xs font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void (async () => {
                            setErrorNotice(null);
                            const candidate = adminUidInput.trim();
                            if (
                              isLocalDirectoryUidTaken(candidate, profile.id) ||
                              (await isCloudUidTaken(candidate, profile.id))
                            ) {
                              setErrorNotice(`UID "${candidate}" is already taken.`);
                              window.setTimeout(() => setErrorNotice(null), 2600);
                              return;
                            }
                            const res = changeAdminPlayerUid(profile.id, candidate);
                            if (!res.ok) {
                              setErrorNotice(res.error);
                              window.setTimeout(() => setErrorNotice(null), 2600);
                              return;
                            }
                            indexPlayerInUidDirectory(res.profile, undefined, res.previousUid);
                            reindexSenderMetadataInMailboxes(res.previousUid, res.profile);
                            onProfileChange(res.profile);
                            flashNotice(`Admin UID updated to ${res.profile.playerUid}`);
                          })();
                        }}
                        className="min-h-[38px] rounded-xl bg-amber-400 hover:bg-amber-300 px-3.5 text-xs font-extrabold uppercase text-slate-950 cursor-pointer"
                      >
                        Save UID
                      </button>
                    </div>
                    <p className="text-[10px] text-blue-200/70">
                      Collision-checked and instantly indexed for UID search. Default is 11118.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-gradient-to-br from-[#171240] to-[#091432] border border-fuchsia-400/45 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-fuchsia-200">
                        <Palette className="w-4 h-4 text-amber-300" />
                        <span>VIP Cosmetics Studio</span>
                      </div>
                      <span className="rounded-md bg-gradient-to-r from-fuchsia-500 to-cyan-500 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-white">
                        All Unlocked
                      </span>
                    </div>

                    {/* Live Preview */}
                    <ProfileBanner
                      bannerId={profile.equippedShopItems?.banner}
                      customBannerDataUrl={profile.customBannerDataUrl}
                      customBannerUrl={profile.customBannerUrl}
                      className="rounded-xl border border-amber-400/45 p-3"
                    >
                      <div className="flex items-center gap-3">
                        <PlayerAvatar
                          avatarId={profile.avatarId}
                          avatarType={profile.avatarType}
                          customPhotoDataUrl={profile.customPhotoDataUrl}
                          frameId={profile.equippedShopItems?.frame}
                          size={44}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`truncate font-display text-sm font-extrabold uppercase ${
                                profile.equippedShopItems?.nameGlow
                                  ? 'vip-name-glow'
                                  : 'text-white'
                              }`}
                            >
                              {profile.username}
                            </span>
                            {profile.equippedShopItems?.vipBadge && (
                              <VipBadge size={15} />
                            )}
                          </div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-blue-100/80">
                            Live VIP Preview · UID {profile.playerUid}
                          </div>
                        </div>
                      </div>
                    </ProfileBanner>

                    {/* Name Glow & VIP Badge Toggles */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onProfileChange(
                            toggleAdminVipPerk(
                              profile.id,
                              'nameGlow',
                              !profile.equippedShopItems?.nameGlow
                            )
                          );
                          flashNotice('VIP name glow updated');
                        }}
                        className={`min-h-[36px] rounded-xl text-[10px] font-extrabold uppercase tracking-wider cursor-pointer ${
                          profile.equippedShopItems?.nameGlow
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        Name Glow: {profile.equippedShopItems?.nameGlow ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onProfileChange(
                            toggleAdminVipPerk(
                              profile.id,
                              'vipBadge',
                              !profile.equippedShopItems?.vipBadge
                            )
                          );
                          flashNotice('VIP badge updated');
                        }}
                        className={`min-h-[36px] flex items-center justify-center gap-1 rounded-xl text-[10px] font-extrabold uppercase tracking-wider cursor-pointer ${
                          profile.equippedShopItems?.vipBadge
                            ? 'bg-fuchsia-500 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        <Crown className="w-3 h-3" />
                        VIP Badge: {profile.equippedShopItems?.vipBadge ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    {/* All Avatar Rings */}
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-blue-200/75">
                        Equip Any Avatar Ring
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SHOP_CATALOG.filter((i) => i.category === 'rings').map((ring) => {
                          const active = profile.equippedShopItems?.frame === ring.equipValue;
                          return (
                            <button
                              key={ring.id}
                              type="button"
                              onClick={() => {
                                const res = purchaseOrEquipShopItem(profile.id, ring);
                                if (res.ok) {
                                  onProfileChange(res.profile);
                                  flashNotice(`${ring.name} equipped`);
                                }
                              }}
                              className={`min-h-[34px] rounded-lg px-2 text-left text-[10px] font-bold uppercase truncate cursor-pointer border ${
                                active
                                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                                  : 'bg-slate-950/80 border-blue-900/60 text-slate-200 hover:border-blue-600'
                              }`}
                            >
                              {ring.name.replace(' Ring', '')}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* All Profile Banners + Upload / Safe HTTPS URL */}
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-blue-200/75">
                        Equip Any Profile Banner
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {SHOP_CATALOG.filter(
                          (i) => i.category === 'banners' && i.id !== CUSTOM_BANNER_ITEM_ID
                        ).map((banner) => {
                          const active = profile.equippedShopItems?.banner === banner.equipValue;
                          return (
                            <button
                              key={banner.id}
                              type="button"
                              onClick={() => {
                                const res = purchaseOrEquipShopItem(profile.id, banner);
                                if (res.ok) {
                                  onProfileChange(res.profile);
                                  flashNotice(`${banner.name} equipped`);
                                }
                              }}
                              className={`min-h-[34px] rounded-lg px-2 text-left text-[10px] font-bold uppercase truncate cursor-pointer border ${
                                active
                                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                                  : 'bg-slate-950/80 border-blue-900/60 text-slate-200 hover:border-blue-600'
                              }`}
                            >
                              {banner.name.replace(' Banner', '')}
                            </button>
                          );
                        })}
                      </div>
                      <label className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-fuchsia-400/45 px-3 text-[11px] font-bold uppercase text-fuchsia-200 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Custom Banner Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            void compressImageToBannerDataUrl(f, 640, 240)
                              .then((dataUrl) => {
                                onProfileChange(equipCustomBanner(profile.id, dataUrl));
                                flashNotice('Custom banner equipped');
                              })
                              .catch(() => flashNotice('Invalid banner image'));
                          }}
                        />
                      </label>
                      <div className="flex gap-1.5">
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
                            setErrorNotice(null);
                            const res = equipCustomBannerUrl(profile.id, bannerUrlInput);
                            if (!res.ok) {
                              setErrorNotice(res.error);
                              window.setTimeout(() => setErrorNotice(null), 2600);
                              return;
                            }
                            onProfileChange(res.profile);
                            flashNotice('Custom banner URL applied');
                          }}
                          className="min-h-[36px] rounded-lg bg-amber-400 hover:bg-amber-300 px-3 text-[10px] font-extrabold uppercase text-slate-950 cursor-pointer"
                        >
                          Set URL
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
