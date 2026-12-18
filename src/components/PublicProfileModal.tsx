import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Trophy,
  X,
} from 'lucide-react';
import { AdminGiftActions } from './AdminGiftActions.tsx';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { PlayerAvatar, ProfileBanner, VipBadge } from '../game/avatars.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import type { PublicPlayerDirectoryRecord, UserProfile } from '../game/types.ts';
import { formatPlaytime } from '../services/leaderboardService.ts';

interface PublicProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  target: PublicPlayerDirectoryRecord | null;
  /** Current signed-in user; Admin gift controls only render when viewerProfile.isAdmin is true. */
  viewerProfile?: UserProfile;
  onGiftSent?: () => void;
}

/**
 * Shared public player profile modal used by Mailbox senders, Leaderboard rows, and UID Search.
 * Strictly non-PII: never displays any email address.
 */
export const PublicProfileModal: React.FC<PublicProfileModalProps> = ({
  isOpen,
  onClose,
  target,
  viewerProfile,
  onGiftSent,
}) => {
  const [copiedUid, setCopiedUid] = useState(false);

  if (!isOpen || !target) return null;

  const isAdminTarget = target.role === 'admin';
  const showVipBadge = target.vipBadge || isAdminTarget;

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(target.playerUid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/82 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B1739] border border-amber-400/55 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-blue-900/70">
          <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-white">
            Public Profile
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close public profile"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-blue-900/60 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
          {/* Banner + Avatar + Ring + Role Tag + Copy UID */}
          <ProfileBanner
            bannerId={target.bannerId}
            customBannerDataUrl={target.customBannerDataUrl}
            customBannerUrl={target.customBannerUrl}
            className="rounded-2xl border border-amber-400/50 p-4 shadow-xl"
          >
            <div className="flex items-center gap-3.5">
              <PlayerAvatar
                avatarId={target.avatarId}
                avatarType={target.avatarType}
                customPhotoDataUrl={target.customPhotoDataUrl}
                frameId={target.frameId}
                size={60}
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`truncate font-display text-base font-extrabold uppercase tracking-wide ${
                      target.nameGlow ? 'vip-name-glow' : 'text-white drop-shadow'
                    }`}
                  >
                    {target.username}
                  </span>
                  {showVipBadge && <VipBadge size={16} />}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyUid()}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-950/80 border border-amber-400/45 px-2 py-0.5 text-[10px] font-mono-num font-bold text-amber-200 hover:bg-slate-950 cursor-pointer"
                  >
                    <span>UID {target.playerUid}</span>
                    {copiedUid ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-85" />
                    )}
                  </button>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                      isAdminTarget
                        ? 'bg-gradient-to-r from-amber-400 via-fuchsia-500 to-cyan-500 text-white'
                        : target.vipBadge
                          ? 'bg-fuchsia-500/85 text-white'
                          : 'bg-slate-950/75 text-blue-200 border border-white/15'
                    }`}
                  >
                    {isAdminTarget ? (
                      <>
                        <Crown className="w-2.5 h-2.5" />
                        ADMIN
                      </>
                    ) : target.vipBadge ? (
                      <>
                        <Sparkles className="w-2.5 h-2.5" />
                        VIP
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-2.5 h-2.5 text-emerald-300" />
                        PLAYER
                      </>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </ProfileBanner>

          {/* 7-Day Stats Grid */}
          {isAdminTarget ? (
            <div className="rounded-xl bg-amber-400/10 border border-amber-400/40 px-4 py-3 text-center text-xs font-semibold text-amber-200">
              VIP Arena Host · Excluded from competitive 7-day rankings
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              <div
                className="rounded-xl bg-[#10214F] border border-blue-800/60 p-2.5 text-center"
                title={`${formatExactCoins(target.weeklyCoins)} Coins`}
              >
                <div className="flex items-center justify-center gap-1 text-[9px] font-bold uppercase text-blue-200/80">
                  <CrunchyCoinIcon size={12} />
                  7d Coins
                </div>
                <div className={`mt-1 text-sm leading-none ${CRUNCHY_COIN_TEXT_CLASS}`}>
                  {formatCompactCoins(target.weeklyCoins)}
                </div>
              </div>
              <div className="rounded-xl bg-[#10214F] border border-blue-800/60 p-2.5 text-center">
                <div className="flex items-center justify-center gap-0.5 text-[9px] font-bold uppercase text-blue-200/80">
                  <Clock className="w-2.5 h-2.5 text-sky-300" />
                  Time
                </div>
                <div className="mt-1 font-mono-num text-xs font-black text-sky-300 leading-none">
                  {formatPlaytime(target.weeklyPlaytimeSec)}
                </div>
              </div>
              <div className="rounded-xl bg-[#10214F] border border-blue-800/60 p-2.5 text-center">
                <div className="flex items-center justify-center gap-0.5 text-[9px] font-bold uppercase text-blue-200/80">
                  <Trophy className="w-2.5 h-2.5 text-emerald-300" />
                  Wins
                </div>
                <div className="mt-1 font-mono-num text-sm font-black text-emerald-300 leading-none">
                  {target.weeklyWins}
                </div>
              </div>
              <div className="rounded-xl bg-[#10214F] border border-blue-800/60 p-2.5 text-center">
                <div className="flex items-center justify-center gap-0.5 text-[9px] font-bold uppercase text-blue-200/80">
                  <TrendingDown className="w-2.5 h-2.5 text-rose-300" />
                  Losses
                </div>
                <div className="mt-1 font-mono-num text-sm font-black text-rose-300 leading-none">
                  {target.weeklyLosses}
                </div>
              </div>
            </div>
          )}

          {/* Strictly Admin-only gifting actions */}
          {viewerProfile?.isAdmin && (
            <AdminGiftActions
              viewerProfile={viewerProfile}
              target={target}
              onGiftSent={onGiftSent}
            />
          )}
        </div>
      </div>
    </div>
  );
};
