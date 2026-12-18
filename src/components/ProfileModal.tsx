import React, { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  ImagePlus,
  LogOut,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { UidSearchPanel } from './UidSearchPanel.tsx';
import { FREE_DEFAULT_AVATARS, PlayerAvatar, ProfileBanner, VipBadge } from '../game/avatars.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import { CUSTOM_PHOTO_UNLOCK_ID } from '../game/shopCatalog.ts';
import type { UserProfile } from '../game/types.ts';
import {
  signInWithGooglePopup,
  signOutFirebaseUser,
  updateCloudProfileDetails,
} from '../services/firebaseClient.ts';
import {
  equipCustomPhoto,
  loginWithGoogleOfflineFallback,
  selectPresetAvatar,
  updateProfileDetails,
} from '../services/profileStorage.ts';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  isCloudUser: boolean;
  onProfileChange: (next: UserProfile) => void;
  onOpenShopIcons: () => void;
  onLogout: () => void;
  onGiftSent?: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  isCloudUser,
  onProfileChange,
  onOpenShopIcons,
  onLogout,
  onGiftSent,
}) => {
  const [editName, setEditName] = useState(profile.username);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [showExactCoins, setShowExactCoins] = useState(false);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(profile.playerUid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  useEffect(() => {
    setEditName(profile.username);
  }, [profile.username]);

  if (!isOpen) return null;

  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((profile.wins / profile.gamesPlayed) * 100)
      : 0;

  const customUnlocked = (profile.unlockedShopItems ?? []).includes(CUSTOM_PHOTO_UNLOCK_ID);

  const handleSaveName = async () => {
    if (editName.trim().length < 2) {
      setEditName(profile.username);
      return;
    }
    if (isCloudUser) {
      const saved = await updateCloudProfileDetails(profile.id, {
        username: editName,
        avatarId: profile.avatarId,
      });
      const updated = updateProfileDetails(profile.id, {
        username: saved.username,
      });
      onProfileChange(updated);
    } else {
      const updated = updateProfileDetails(profile.id, {
        username: editName,
      });
      onProfileChange(updated);
    }
  };

  const handleSelectPresetAvatar = async (avatarId: string) => {
    const updated = selectPresetAvatar(profile.id, avatarId);
    onProfileChange(updated);
    if (isCloudUser) {
      await updateCloudProfileDetails(profile.id, {
        username: updated.username,
        avatarId,
      }).catch(() => {});
    }
  };

  const handleGoogleConnect = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await signInWithGooglePopup();
    } catch {
      const upgraded = loginWithGoogleOfflineFallback({
        email: 'player@ludoarena.local',
        username: profile.username,
        upgradeGuestId: profile.isGuest ? profile.id : undefined,
      });
      onProfileChange(upgraded);
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      if (isCloudUser) {
        await signOutFirebaseUser();
      }
      onClose();
      onLogout();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B1739] border border-amber-400/35 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-blue-900/70">
          <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
            PLAYER PROFILE
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-blue-900/50 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Profile Header with Equipped Banner & Animated Avatar Ring */}
          <ProfileBanner
            bannerId={profile.equippedShopItems?.banner}
            customBannerDataUrl={profile.customBannerDataUrl}
            customBannerUrl={profile.customBannerUrl}
            className="rounded-2xl border border-amber-400/45 p-3.5 shadow-lg"
          >
            <div className="flex items-center gap-3.5">
              <PlayerAvatar
                avatarId={profile.avatarId}
                avatarType={profile.avatarType}
                customPhotoDataUrl={profile.customPhotoDataUrl}
                frameId={profile.equippedShopItems?.frame}
                size={58}
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span
                    className={`truncate font-display text-sm font-extrabold uppercase tracking-wide ${
                      profile.isAdmin && profile.equippedShopItems?.nameGlow
                        ? 'vip-name-glow'
                        : 'text-white drop-shadow'
                    }`}
                  >
                    {profile.username}
                  </span>
                  {profile.isAdmin && profile.equippedShopItems?.vipBadge && (
                    <VipBadge size={16} />
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyUid()}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-950/80 border border-amber-400/45 px-2 py-0.5 text-[10px] font-mono-num font-bold text-amber-200 hover:bg-slate-950 cursor-pointer"
                  >
                    <span>UID {profile.playerUid}</span>
                    {copiedUid ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-85" />
                    )}
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={18}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={() => void handleSaveName()}
                  className="w-full bg-slate-950/75 border border-white/20 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-blue-100/90 drop-shadow">
                  {profile.isAdmin ? (
                    <span className="text-amber-300 font-bold uppercase tracking-wider">
                      Admin VIP · Unlimited Coins
                    </span>
                  ) : isCloudUser ? (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300 font-semibold">
                        Google Cloud Sync Active
                      </span>
                    </>
                  ) : profile.isGuest ? (
                    <span>Guest Profile · Upgrade below to save across devices</span>
                  ) : (
                    <span>Verified Arena Account</span>
                  )}
                </div>
              </div>
            </div>
          </ProfileBanner>

          {/* Search Other Players by UID */}
          <div className="rounded-2xl bg-[#091432]/85 border border-blue-800/60 p-3.5 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Player Directory · Search by UID
            </div>
            <UidSearchPanel compact viewerProfile={profile} onGiftSent={onGiftSent} />
          </div>

          {/* Upgrade Guest Account with Google */}
          {profile.isGuest && (
            <div className="rounded-2xl bg-[#112457] border border-amber-400/35 p-3.5 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <span>Link Guest Account · Keep</span>
                <CrunchyCoinIcon size={15} />
                <span className={CRUNCHY_COIN_TEXT_CLASS} title={`${formatExactCoins(profile.coins)} Coins`}>
                  {formatCompactCoins(profile.coins)}
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogleConnect()}
                className="w-full min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl bg-white text-slate-950 text-xs font-extrabold uppercase cursor-pointer hover:bg-slate-100"
              >
                <Cloud className="w-3.5 h-3.5 text-blue-600" />
                Continue with Google
              </button>
            </div>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-xl bg-[#10214F] p-2.5 text-center border border-blue-800/50">
              <div className="text-[11px] text-blue-200/75">Wins</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-emerald-400">
                {profile.wins}
              </div>
            </div>
            <div className="rounded-xl bg-[#10214F] p-2.5 text-center border border-blue-800/50">
              <div className="text-[11px] text-blue-200/75">Win %</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-white">
                {winRate}%
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!profile.isAdmin) setShowExactCoins((v) => !v);
              }}
              title={
                profile.isAdmin
                  ? 'Unlimited Coins'
                  : `Exact balance: ${formatExactCoins(profile.coins)} Coins (tap to toggle)`
              }
              className="rounded-xl bg-[#10214F] p-2.5 text-center border border-blue-800/50 hover:border-amber-400/50 transition-colors cursor-pointer"
            >
              <div className="text-[11px] text-blue-200/75 flex items-center justify-center gap-1">
                <CrunchyCoinIcon size={14} />
                Coins
              </div>
              <div
                className={`mt-0.5 leading-none ${
                  profile.isAdmin
                    ? 'text-lg'
                    : showExactCoins
                      ? 'text-[11px] sm:text-xs break-all'
                      : 'text-sm sm:text-base'
                } ${CRUNCHY_COIN_TEXT_CLASS}`}
              >
                {profile.isAdmin
                  ? '∞'
                  : showExactCoins
                    ? formatExactCoins(profile.coins)
                    : formatCompactCoins(profile.coins)}
              </div>
            </button>
            <div className="rounded-xl bg-[#10214F] p-2.5 text-center border border-blue-800/50">
              <div className="text-[11px] text-blue-200/75 flex items-center justify-center gap-1">
                <Sparkles className="w-3 h-3 text-sky-400" />
                XP
              </div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-sky-400">
                {profile.xp}
              </div>
            </div>
          </div>

          {/* Preset Icon Picker (Fixes Default Selection) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-200/80">
                Select Default Icon
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShopIcons();
                }}
                className="text-[11px] font-bold uppercase tracking-wider text-amber-300 hover:text-amber-200 cursor-pointer flex items-center gap-1"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {customUnlocked ? 'Custom Photo' : 'Unlock Photo'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FREE_DEFAULT_AVATARS.map((av) => {
                const selected =
                  profile.avatarType === 'preset' && profile.avatarId === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => void handleSelectPresetAvatar(av.id)}
                    className={`min-h-[60px] flex flex-col items-center justify-center gap-1 rounded-xl p-1.5 transition-all cursor-pointer ${
                      selected
                        ? 'bg-blue-900/70 ring-2 ring-amber-400'
                        : 'bg-[#0E1E4A]/70 hover:bg-[#132861]'
                    }`}
                  >
                    <PlayerAvatar avatarId={av.id} avatarType="preset" size={32} />
                    <span className="text-[10px] font-bold uppercase text-slate-200">
                      {av.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {customUnlocked && profile.customPhotoDataUrl && (
              <button
                type="button"
                onClick={() =>
                  onProfileChange(
                    equipCustomPhoto(profile.id, profile.customPhotoDataUrl!)
                  )
                }
                className={`mt-2 w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer ${
                  profile.avatarType === 'custom'
                    ? 'bg-amber-400/20 text-amber-300 border border-amber-400'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                <img
                  src={profile.customPhotoDataUrl}
                  alt="Custom photo"
                  className="w-6 h-6 rounded-full object-cover"
                />
                {profile.avatarType === 'custom'
                  ? 'Custom Photo Equipped'
                  : 'Switch Back to Custom Photo'}
              </button>
            )}
          </div>

          {/* Recent Match History */}
          {profile.history.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-blue-200/80 mb-2">
                Recent Matches
              </div>
              <div className="space-y-1.5">
                {profile.history.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl bg-[#091432]/70 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Trophy
                        className={`w-3.5 h-3.5 ${
                          item.result === 'win' ? 'text-amber-400' : 'text-slate-500'
                        }`}
                      />
                      <span className="font-semibold text-white uppercase">
                        {item.mode.replace('_', ' ')}
                      </span>
                      <span className="text-slate-400">
                        · Rank {item.rank} of {item.playerCount}
                      </span>
                    </div>
                    <span className="font-mono-num font-bold text-amber-400" title={`${formatExactCoins(item.coinsEarned)} Coins`}>
                      +{formatCompactCoins(item.coinsEarned)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sign Out / Switch Account */}
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSignOut()}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs font-bold uppercase tracking-wider hover:bg-rose-500/25 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Log Out & Switch Account
          </button>
        </div>
      </div>
    </div>
  );
};
