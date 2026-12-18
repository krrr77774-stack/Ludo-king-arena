import React, { useEffect, useState } from 'react';
import { CalendarCheck, Clock, Gift, Sparkles, X } from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import { DAILY_STREAK_REWARDS } from '../game/shopCatalog.ts';
import type { UserProfile } from '../game/types.ts';
import { canClaimDailyStreak } from '../services/profileStorage.ts';

interface DailyRewardModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onClaimDaily: () => { ok: boolean; rewardAmount: number; dayNumber: number };
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  isOpen,
  onClose,
  profile,
  onClaimDaily,
}) => {
  const [tick, setTick] = useState(0);
  const [claimBanner, setClaimBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  void tick;
  const status = canClaimDailyStreak(profile);

  const handleClaim = () => {
    const res = onClaimDaily();
    if (res.ok) {
      setClaimBanner(
        `Day ${res.dayNumber} claimed! +${formatCompactCoins(res.rewardAmount)} Coins added.`
      );
      setTimeout(() => setClaimBanner(null), 3200);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B1739] border border-amber-400/40 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-blue-900/70">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/40">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                7-DAY DAILY REWARD
              </h2>
              <p className="text-xs text-blue-200/75">
                Increasing coins every 24h · Resets to Day 1 after Day 7
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close daily rewards"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-blue-900/50 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {claimBanner && (
            <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/50 px-4 py-2.5 text-center text-xs font-bold text-emerald-200">
              {claimBanner}
            </div>
          )}

          {/* 7-Day Streak Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            {DAILY_STREAK_REWARDS.map((amount, idx) => {
              const isDay7 = idx === 6;
              const claimedAlready = idx < status.nextDayIndex;
              const isCurrentTarget = idx === status.nextDayIndex;

              return (
                <div
                  key={idx}
                  className={`${
                    isDay7 ? 'col-span-3' : ''
                  } relative rounded-2xl border p-3 flex flex-col items-center justify-center text-center transition-all ${
                    claimedAlready
                      ? 'bg-emerald-500/15 border-emerald-400/50'
                      : isCurrentTarget
                        ? 'bg-gradient-to-br from-amber-400/25 to-blue-900/80 border-amber-400 shadow-[0_0_18px_rgba(250,204,21,0.25)]'
                        : 'bg-[#091432]/80 border-blue-800/60 opacity-75'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200/80">
                    Day {idx + 1}
                  </span>
                  <div className="mt-1 flex items-center gap-1.5">
                    <CrunchyCoinIcon size={18} />
                    <span className={`text-[15px] leading-none ${CRUNCHY_COIN_TEXT_CLASS}`} title={`${formatExactCoins(amount)} Coins`}>
                      {formatCompactCoins(amount)}
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] font-bold uppercase tracking-wider">
                    {claimedAlready ? (
                      <span className="text-emerald-300 flex items-center gap-1">
                        <CalendarCheck className="w-3 h-3" /> Claimed
                      </span>
                    ) : isCurrentTarget ? (
                      <span className="text-amber-300 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />{' '}
                        {status.canClaim ? 'Ready' : 'Next'}
                      </span>
                    ) : (
                      <span className="text-slate-400">Locked</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action / Countdown Footer */}
          <button
            type="button"
            disabled={!status.canClaim}
            onClick={handleClaim}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-2xl bg-amber-400 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-300 disabled:border disabled:border-slate-700 cursor-pointer"
          >
            {status.canClaim ? (
              <>
                <Gift className="w-4 h-4" />
                Claim Day {status.nextDayIndex + 1} · +{formatCompactCoins(status.nextReward)} Coins
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 text-amber-400" />
                Next Reward in {formatCountdown(status.msRemaining)}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
