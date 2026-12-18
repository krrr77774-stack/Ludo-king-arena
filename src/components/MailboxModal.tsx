import React, { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  Gift,
  Inbox,
  Mail,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { PublicProfileModal } from './PublicProfileModal.tsx';
import { PlayerAvatar, ProfileBanner } from '../game/avatars.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import type {
  MailboxGiftItem,
  PublicPlayerDirectoryRecord,
  UserProfile,
} from '../game/types.ts';
import { getCurrentCycleInfo } from '../services/leaderboardService.ts';
import {
  clearClaimedMailboxGifts,
  getMailboxForUid,
} from '../services/mailboxService.ts';
import { lookupPlayerByUid } from '../services/uidDirectoryService.ts';

interface MailboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onClaimGift: (gift: MailboxGiftItem, equipNow: boolean) => { ok: boolean; message: string };
  onRefreshMailbox: () => void;
}

function buildFallbackSenderRecord(gift: MailboxGiftItem): PublicPlayerDirectoryRecord {
  const isAdmin = gift.senderRole === 'admin';
  return {
    playerUid: gift.senderUid,
    ownerId: `sender_${gift.senderUid}`,
    username: gift.senderName || 'Player',
    avatarId: gift.senderAvatar || 'crown',
    avatarType: gift.senderAvatarType,
    customPhotoDataUrl: gift.senderCustomPhotoDataUrl,
    frameId: gift.senderRing || (isAdmin ? 'ring_diamond' : 'ring_basic'),
    bannerId: gift.senderBanner || (isAdmin ? 'banner_vip_aurora' : 'banner_slate'),
    customBannerDataUrl: isAdmin ? gift.senderCustomBannerDataUrl : undefined,
    customBannerUrl: isAdmin ? gift.senderCustomBannerUrl : undefined,
    nameGlow: isAdmin ? Boolean(gift.senderNameGlow) : false,
    vipBadge: Boolean(gift.senderVipBadge) || gift.senderRole === 'vip',
    role: isAdmin ? 'admin' : 'player',
    cycleId: getCurrentCycleInfo().cycleId,
    weeklyCoins: 0,
    weeklyPlaytimeSec: 0,
    weeklyWins: 0,
    weeklyLosses: 0,
    updatedAt: gift.createdAt,
  };
}

export const MailboxModal: React.FC<MailboxModalProps> = ({
  isOpen,
  onClose,
  profile,
  onClaimGift,
  onRefreshMailbox,
}) => {
  const [gifts, setGifts] = useState<MailboxGiftItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewingSender, setViewingSender] = useState<PublicPlayerDirectoryRecord | null>(null);

  const refreshList = () => {
    setGifts(getMailboxForUid(profile.playerUid));
  };

  useEffect(() => {
    if (!isOpen) return;
    refreshList();
  }, [isOpen, profile.playerUid]);

  if (!isOpen) return null;

  const unclaimedCount = gifts.filter((g) => !g.claimed).length;
  const claimedCount = gifts.length - unclaimedCount;

  const handleClaim = (gift: MailboxGiftItem, equipNow: boolean) => {
    const res = onClaimGift(gift, equipNow);
    setNotice(res.message);
    window.setTimeout(() => setNotice(null), 2600);
    refreshList();
    onRefreshMailbox();
  };

  const handleClearClaimed = () => {
    clearClaimedMailboxGifts(profile.playerUid);
    refreshList();
    onRefreshMailbox();
  };

  const handleViewSender = async (gift: MailboxGiftItem) => {
    const fallback = buildFallbackSenderRecord(gift);
    setViewingSender(fallback);
    const live = await lookupPlayerByUid(gift.senderUid);
    if (live.record) {
      setViewingSender(live.record);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B1739] border border-amber-400/45 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-blue-900/70 bg-gradient-to-b from-[#132E73]/60 to-transparent">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/45">
              <Mail className="w-5 h-5" />
              {unclaimedCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-[10px] font-black text-white flex items-center justify-center ring-2 ring-[#0B1739]">
                  {unclaimedCount}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white truncate">
                Mailbox
              </h2>
              <p className="text-[11px] text-blue-200/75 font-mono-num">
                UID {profile.playerUid} · {unclaimedCount} unclaimed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close mailbox"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-blue-900/60 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback banner */}
        {notice && (
          <div className="mx-4 mt-3 rounded-xl bg-emerald-500/20 border border-emerald-400/50 px-3.5 py-2 text-center text-xs font-bold text-emerald-200">
            {notice}
          </div>
        )}

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2.5">
          {gifts.length === 0 ? (
            <div className="py-12 px-4 text-center rounded-2xl bg-[#081330]/75 border border-blue-900/60 space-y-2.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-900/50 text-blue-300 border border-blue-700/50">
                <Inbox className="w-6 h-6" />
              </div>
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-white">
                Inbox Empty
              </h3>
              <p className="text-xs text-blue-200/75 leading-relaxed max-w-[260px] mx-auto">
                Sent coins and gifted rings, banners, or avatars will appear here ready to claim.
              </p>
            </div>
          ) : (
            gifts.map((gift) => {
              const isCoins = gift.type === 'coins';
              const roleLabel =
                gift.senderRole === 'admin'
                  ? 'ADMIN'
                  : gift.senderRole === 'vip'
                    ? 'VIP'
                    : 'PLAYER';
              const roleStyle =
                gift.senderRole === 'admin'
                  ? 'bg-gradient-to-r from-amber-400 via-fuchsia-500 to-cyan-500 text-white'
                  : gift.senderRole === 'vip'
                    ? 'bg-fuchsia-500/80 text-white'
                    : 'bg-slate-800 text-blue-200';

              return (
                <div
                  key={gift.id}
                  className={`rounded-2xl border p-3.5 space-y-2.5 transition-all ${
                    gift.claimed
                      ? 'bg-[#081330]/60 border-blue-900/50 opacity-80'
                      : 'bg-gradient-to-br from-[#163175]/95 to-[#0D1E4B]/95 border-amber-400/60 shadow-[0_8px_20px_-10px_rgba(250,204,21,0.3)]'
                  }`}
                >
                  {/* Clickable Sender Identity Chip */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <button
                      type="button"
                      onClick={() => void handleViewSender(gift)}
                      className="flex items-center gap-2 min-w-0 text-left hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <PlayerAvatar
                        avatarId={gift.senderAvatar || 'crown'}
                        avatarType={gift.senderAvatarType}
                        customPhotoDataUrl={gift.senderCustomPhotoDataUrl}
                        frameId={gift.senderRing}
                        size={28}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`truncate text-xs font-display font-extrabold uppercase ${
                              gift.senderNameGlow ? 'vip-name-glow' : 'text-white'
                            }`}
                          >
                            {gift.senderName}
                          </span>
                          <span
                            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider shrink-0 ${roleStyle}`}
                          >
                            {gift.senderRole === 'admin' ? (
                              <Crown className="w-2.5 h-2.5" />
                            ) : gift.senderRole === 'vip' ? (
                              <Sparkles className="w-2.5 h-2.5" />
                            ) : (
                              <ShieldCheck className="w-2.5 h-2.5 text-emerald-300" />
                            )}
                            {roleLabel}
                          </span>
                        </div>
                        <div className="font-mono-num text-[9px] font-semibold text-blue-200/70">
                          UID {gift.senderUid} ·{' '}
                          {new Date(gift.createdAt).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}{' '}
                          {new Date(gift.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleViewSender(gift)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-slate-950/70 border border-blue-700/60 hover:border-amber-400/70 px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider text-amber-200 cursor-pointer"
                    >
                      <User className="w-3 h-3" />
                      View Sender
                    </button>
                  </div>

                  {/* Gift Payload Row */}
                  <div className="flex items-center gap-3 min-w-0">
                    {isCoins ? (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400/15 border border-amber-400/45">
                        <CrunchyCoinIcon size={28} />
                      </div>
                    ) : gift.cosmeticSlot === 'frame' ? (
                      <div className="shrink-0 p-0.5">
                        <PlayerAvatar
                          avatarId={profile.avatarId}
                          avatarType={profile.avatarType}
                          customPhotoDataUrl={profile.customPhotoDataUrl}
                          frameId={gift.cosmeticItemId}
                          size={40}
                        />
                      </div>
                    ) : gift.cosmeticSlot === 'banner' ? (
                      <ProfileBanner
                        bannerId={gift.cosmeticItemId}
                        className="h-11 w-16 shrink-0 rounded-xl border border-white/20"
                      />
                    ) : gift.cosmeticSlot === 'avatar' ? (
                      <PlayerAvatar
                        avatarId={gift.cosmeticItemId ?? 'crown'}
                        avatarType="preset"
                        size={42}
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/45 text-fuchsia-300">
                        <Sparkles className="w-5 h-5" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isCoins ? (
                          <span
                            className={`text-base leading-none ${CRUNCHY_COIN_TEXT_CLASS}`}
                            title={`${formatExactCoins(gift.coinAmount ?? 0)} Coins`}
                          >
                            +{formatCompactCoins(gift.coinAmount ?? 0)} Coins
                          </span>
                        ) : (
                          <span className="font-display text-sm font-extrabold uppercase text-white truncate">
                            {gift.cosmeticName ?? 'Cosmetic Gift'}
                          </span>
                        )}
                        {!gift.claimed && (
                          <span className="rounded-md bg-rose-500 px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                            New
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[10px] text-blue-200/75">
                        {isCoins ? 'Coin Reward Delivery' : 'Cosmetic Gift Delivery'}
                      </div>
                    </div>
                  </div>

                  {gift.note && (
                    <p className="rounded-xl bg-slate-950/60 border border-white/10 px-3 py-1.5 text-[11px] italic text-blue-100/90">
                      "{gift.note}"
                    </p>
                  )}

                  {gift.claimed ? (
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      <Check className="w-3.5 h-3.5" />
                      Claimed
                    </div>
                  ) : isCoins ? (
                    <button
                      type="button"
                      onClick={() => handleClaim(gift, false)}
                      className="w-full min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-xs font-extrabold uppercase tracking-wider text-slate-950 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      Claim +{formatCompactCoins(gift.coinAmount ?? 0)} Coins
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleClaim(gift, false)}
                        className="flex-1 min-h-[40px] rounded-xl bg-blue-700/80 hover:bg-blue-600 text-[11px] font-extrabold uppercase tracking-wider text-white cursor-pointer"
                      >
                        Claim
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClaim(gift, true)}
                        className="flex-1 min-h-[40px] rounded-xl bg-amber-400 hover:bg-amber-300 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 cursor-pointer"
                      >
                        Claim & Equip
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {claimedCount > 0 && (
          <div className="px-4 py-3 border-t border-blue-900/70 bg-[#081330]">
            <button
              type="button"
              onClick={handleClearClaimed}
              className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold uppercase tracking-wider text-slate-300 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Claimed ({claimedCount})
            </button>
          </div>
        )}
      </div>

      <PublicProfileModal
        isOpen={Boolean(viewingSender)}
        onClose={() => setViewingSender(null)}
        target={viewingSender}
        viewerProfile={profile}
        onGiftSent={onRefreshMailbox}
      />
    </div>
  );
};
