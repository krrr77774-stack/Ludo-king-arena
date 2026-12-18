import React, { useEffect, useState } from 'react';
import {
  Clock,
  Crown,
  Medal,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  Trophy,
  X,
} from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import { PublicProfileModal } from './PublicProfileModal.tsx';
import { PlayerAvatar, VipBadge } from '../game/avatars.tsx';
import { UidSearchPanel } from './UidSearchPanel.tsx';
import type {
  LeaderboardEntry,
  LeaderboardTab,
  PublicPlayerDirectoryRecord,
  UserProfile,
  WeeklyCycleInfo,
} from '../game/types.ts';
import { lookupPlayerByUid } from '../services/uidDirectoryService.ts';
import {
  fetchWeeklyLeaderboard,
  formatCycleCountdown,
  formatPlaytime,
  getCurrentCycleInfo,
  getEntryMetric,
  getLocalWeeklyLeaderboard,
} from '../services/leaderboardService.ts';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onGiftSent?: () => void;
}

const TABS: Array<{ id: LeaderboardTab; label: string; subtitle: string; icon: React.ReactNode }> = [
  {
    id: 'coins',
    label: 'Coins',
    subtitle: 'Earned & Held This Week',
    icon: <CrunchyCoinIcon size={15} />,
  },
  {
    id: 'playtime',
    label: 'Playtime',
    subtitle: 'Total Match Time This Week',
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  {
    id: 'wins',
    label: 'Wins',
    subtitle: 'Most Wins This Week',
    icon: <Trophy className="w-3.5 h-3.5" />,
  },
  {
    id: 'losses',
    label: 'Losses',
    subtitle: 'Most Losses This Week',
    icon: <TrendingDown className="w-3.5 h-3.5" />,
  },
];

function renderMetric(entry: LeaderboardEntry, tab: LeaderboardTab, highlightTop = false) {
  if (tab === 'coins') {
    const val = getEntryMetric(entry, 'coins');
    return (
      <div className="flex items-center gap-1.5 shrink-0" title={`${formatExactCoins(val)} Coins`}>
        <CrunchyCoinIcon size={highlightTop ? 22 : 18} />
        <span
          className={`${highlightTop ? 'text-lg sm:text-xl' : 'text-sm sm:text-[15px]'} leading-none ${CRUNCHY_COIN_TEXT_CLASS}`}
        >
          {formatCompactCoins(val)}
        </span>
      </div>
    );
  }
  if (tab === 'playtime') {
    return (
      <span
        className={`font-mono-num font-black shrink-0 ${
          highlightTop ? 'text-lg text-sky-300' : 'text-sm text-sky-300'
        }`}
      >
        {formatPlaytime(entry.playtimeSec)}
      </span>
    );
  }
  if (tab === 'wins') {
    return (
      <span
        className={`font-mono-num font-black shrink-0 ${
          highlightTop ? 'text-lg text-emerald-300' : 'text-sm text-emerald-300'
        }`}
      >
        {entry.wins.toLocaleString()} {entry.wins === 1 ? 'Win' : 'Wins'}
      </span>
    );
  }
  return (
    <span
      className={`font-mono-num font-black shrink-0 ${
        highlightTop ? 'text-lg text-rose-300' : 'text-sm text-rose-300'
      }`}
    >
      {entry.losses.toLocaleString()} {entry.losses === 1 ? 'Loss' : 'Losses'}
    </span>
  );
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  onClose,
  profile,
  onGiftSent,
}) => {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('coins');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [cycle, setCycle] = useState<WeeklyCycleInfo>(() => getCurrentCycleInfo());
  const [viewingPlayer, setViewingPlayer] = useState<PublicPlayerDirectoryRecord | null>(null);

  const handleOpenEntryProfile = async (entry: LeaderboardEntry) => {
    const fallback: PublicPlayerDirectoryRecord = {
      playerUid: entry.playerUid || entry.uid,
      ownerId: entry.uid,
      username: entry.username,
      avatarId: entry.avatarId,
      avatarType: entry.avatarType,
      customPhotoDataUrl: entry.customPhotoDataUrl,
      frameId: entry.frameId || 'ring_basic',
      bannerId: 'banner_slate',
      nameGlow: Boolean(entry.nameGlow),
      vipBadge: Boolean(entry.vipBadge),
      role: 'player',
      cycleId: entry.cycleId,
      weeklyCoins: getEntryMetric(entry, 'coins'),
      weeklyPlaytimeSec: entry.playtimeSec,
      weeklyWins: entry.wins,
      weeklyLosses: entry.losses,
      updatedAt: entry.updatedAt,
    };
    setViewingPlayer(fallback);
    if (entry.playerUid) {
      const live = await lookupPlayerByUid(entry.playerUid);
      if (live.record) {
        setViewingPlayer({
          ...live.record,
          weeklyCoins: Math.max(live.record.weeklyCoins, fallback.weeklyCoins),
          weeklyPlaytimeSec: Math.max(live.record.weeklyPlaytimeSec, fallback.weeklyPlaytimeSec),
          weeklyWins: Math.max(live.record.weeklyWins, fallback.weeklyWins),
          weeklyLosses: Math.max(live.record.weeklyLosses, fallback.weeklyLosses),
        });
      }
    }
  };

  // Live countdown tick every second + automatic refresh on 7-day rollover
  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => {
      const next = getCurrentCycleInfo();
      setCycle((prev) => {
        if (prev.cycleId !== next.cycleId) {
          void loadTab(activeTab);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, activeTab]);

  const loadTab = async (tab: LeaderboardTab) => {
    setEntries(getLocalWeeklyLeaderboard(tab));
    setLoading(true);
    try {
      const res = await fetchWeeklyLeaderboard(tab);
      setEntries(res.entries);
      setCycle(res.cycle);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    void loadTab(activeTab);
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const activeMeta = TABS.find((t) => t.id === activeTab) ?? TABS[0];
  const topOne = entries[0];
  const restEntries = entries.slice(1);
  const myRankIdx = entries.findIndex((e) => e.uid === profile.id);
  const myEntry = myRankIdx >= 0 ? entries[myRankIdx] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B1739] border border-amber-400/45 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-3 border-b border-blue-900/70 bg-gradient-to-b from-[#132E73]/70 to-transparent">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/45">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white truncate">
                7-Day Leaderboard
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                <Clock className="w-3 h-3 shrink-0" />
                <span className="font-mono-num">
                  Resets in {formatCycleCountdown(cycle.msRemaining)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => void loadTab(activeTab)}
              aria-label="Refresh leaderboard"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-blue-200 hover:bg-blue-900/60 hover:text-white cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-blue-900/60 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 4 Category Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-blue-900/60 bg-[#081330]/80">
          <div className="grid grid-cols-4 gap-1.5">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[42px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[10px] font-display font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow-[0_0_16px_-2px_rgba(250,204,21,0.5)]'
                      : 'bg-[#0F214E] text-blue-200/80 hover:bg-[#17306F] hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-blue-200/70 px-0.5">
            <span>{activeMeta.subtitle}</span>
            <span>Real Players Only</span>
          </div>
          <div className="mt-2.5">
            <UidSearchPanel compact viewerProfile={profile} onGiftSent={onGiftSent} />
          </div>
        </div>

        {/* Rankings Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {entries.length === 0 ? (
            <div className="py-12 px-4 text-center rounded-2xl bg-[#081330]/75 border border-blue-900/60 space-y-2.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300 border border-amber-400/30">
                <Trophy className="w-6 h-6" />
              </div>
              <h3 className="font-display text-sm font-extrabold uppercase tracking-wide text-white">
                No Ranked Players Yet
              </h3>
              <p className="text-xs text-blue-200/75 leading-relaxed max-w-[260px] mx-auto">
                Waiting for real players to record {activeTab === 'coins' ? 'coins' : activeTab} in this 7-day cycle. Play a match to claim the #1 crown!
              </p>
            </div>
          ) : (
            <>
              {/* #1 Crown / Top Spot Highlight */}
              {topOne && (
                <button
                  type="button"
                  onClick={() => void handleOpenEntryProfile(topOne)}
                  className={`w-full text-left relative overflow-hidden rounded-2xl border-2 p-4 shadow-[0_10px_30px_-10px_rgba(250,204,21,0.45)] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer ${
                    topOne.uid === profile.id
                      ? 'border-amber-300 bg-gradient-to-br from-amber-500/25 via-[#183882] to-[#0D2152]'
                      : 'border-amber-400/80 bg-gradient-to-br from-amber-400/20 via-[#153175] to-[#0B1C47]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                          <Crown className="w-5 h-5 fill-amber-400" />
                        </div>
                        <div className="rounded-full p-0.5 ring-2 ring-amber-400">
                          <PlayerAvatar
                            avatarId={topOne.avatarId}
                            avatarType={topOne.avatarType}
                            customPhotoDataUrl={topOne.customPhotoDataUrl}
                            frameId={topOne.frameId}
                            size={46}
                          />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-[11px] font-black uppercase text-amber-300">
                            #1
                          </span>
                          {topOne.playerUid && (
                            <span className="font-mono-num text-[10px] font-bold text-blue-200/85">
                              UID {topOne.playerUid}
                            </span>
                          )}
                          {topOne.uid === profile.id && (
                            <span className="text-[10px] font-bold uppercase text-emerald-300">
                              You
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`truncate font-display text-base font-extrabold uppercase ${
                              topOne.nameGlow ? 'vip-name-glow' : 'text-white'
                            }`}
                          >
                            {topOne.username}
                          </span>
                          {topOne.vipBadge && <VipBadge size={15} />}
                        </div>
                      </div>
                    </div>
                    {renderMetric(topOne, activeTab, true)}
                  </div>
                </button>
              )}

              {/* Ranks #2+ */}
              <div className="space-y-2">
                {restEntries.map((entry, i) => {
                  const rank = i + 2;
                  const isMe = entry.uid === profile.id;
                  const rankColor =
                    rank === 2
                      ? 'text-slate-200'
                      : rank === 3
                        ? 'text-amber-500'
                        : 'text-blue-200/75';
                  return (
                    <button
                      type="button"
                      key={entry.uid}
                      onClick={() => void handleOpenEntryProfile(entry)}
                      className={`w-full text-left flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 hover:border-amber-400/60 active:scale-[0.99] transition-all cursor-pointer ${
                        isMe
                          ? 'bg-[#173377]/85 border-amber-400/70'
                          : 'bg-[#091536]/85 border-blue-900/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 text-center shrink-0">
                          {rank <= 3 ? (
                            <Medal className={`w-4 h-4 mx-auto ${rankColor}`} />
                          ) : (
                            <span className={`font-mono-num text-xs font-extrabold ${rankColor}`}>
                              #{rank}
                            </span>
                          )}
                        </div>
                        <PlayerAvatar
                          avatarId={entry.avatarId}
                          avatarType={entry.avatarType}
                          customPhotoDataUrl={entry.customPhotoDataUrl}
                          frameId={entry.frameId}
                          size={34}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-display font-bold uppercase text-white flex items-center gap-1.5">
                            <span className={entry.nameGlow ? 'vip-name-glow' : ''}>
                              {entry.username}
                            </span>
                            {entry.vipBadge && <VipBadge size={13} />}
                            {isMe && (
                              <span className="text-[10px] font-bold text-amber-300">
                                You
                              </span>
                            )}
                          </div>
                          {entry.playerUid && (
                            <div className="font-mono-num text-[10px] font-semibold text-blue-200/65">
                              UID {entry.playerUid}
                            </div>
                          )}
                        </div>
                      </div>
                      {renderMetric(entry, activeTab)}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer: Personal Rank or Admin Exclusion Notice */}
        <div className="px-4 py-3 border-t border-blue-900/70 bg-[#081330]">
          {profile.isAdmin ? (
            <div className="flex items-center gap-2 rounded-xl bg-amber-400/10 border border-amber-400/35 px-3 py-2 text-[11px] font-semibold text-amber-200">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Admin account is excluded from competitive leaderboards to keep rankings fair.</span>
            </div>
          ) : myEntry ? (
            <button
              type="button"
              onClick={() => void handleOpenEntryProfile(myEntry)}
              className="w-full text-left flex items-center justify-between gap-2 rounded-xl bg-[#0F214E] border border-blue-700/60 hover:border-amber-400/60 px-3 py-2 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono-num text-xs font-black text-amber-300 shrink-0">
                  #{myRankIdx + 1}
                </span>
                <span className="truncate text-xs font-display font-bold uppercase text-white">
                  {myEntry.username}
                </span>
              </div>
              {renderMetric(myEntry, activeTab)}
            </button>
          ) : (
            <p className="text-center text-[11px] font-medium text-blue-200/75">
              Play a match to enter this 7-day cycle · Boards auto-archive &amp; reset every week.
            </p>
          )}
        </div>
      </div>

      <PublicProfileModal
        isOpen={Boolean(viewingPlayer)}
        onClose={() => setViewingPlayer(null)}
        target={viewingPlayer}
        viewerProfile={profile}
        onGiftSent={onGiftSent}
      />
    </div>
  );
};
