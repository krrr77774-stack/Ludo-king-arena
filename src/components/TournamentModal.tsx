import React from 'react';
import { Crown, Play, Trophy, X } from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';

interface TournamentModalProps {
  isOpen: boolean;
  onClose: () => void;
  coins: number;
  isAdmin?: boolean;
  tournamentStage: 1 | 2;
  onStartTournamentMatch: (round: 1 | 2, entryFee: number) => void;
}

export const TournamentModal: React.FC<TournamentModalProps> = ({
  isOpen,
  onClose,
  coins,
  isAdmin = false,
  tournamentStage,
  onStartTournamentMatch,
}) => {
  if (!isOpen) return null;

  const entryFee = tournamentStage === 1 ? 250 : 0;
  const canAfford = isAdmin || coins >= entryFee;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                Royal Arena Cup
              </h2>
              <p className="text-xs text-slate-400">2-Round Knockout Tournament</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tournament"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Bracket Progress */}
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className={`rounded-2xl p-3.5 border ${
              tournamentStage === 1
                ? 'bg-[#102A6B]/50 border-amber-400'
                : 'bg-emerald-500/10 border-emerald-500/40'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Round 1 · Qualifier
            </div>
            <div className="mt-1 text-sm font-bold text-white">4-Player Clash</div>
            <div className="mt-1 text-[11px] text-slate-300">
              {tournamentStage === 1 ? 'Entry: 250 Coins' : 'Qualified'}
            </div>
          </div>

          <div
            className={`rounded-2xl p-3.5 border ${
              tournamentStage === 2
                ? 'bg-[#102A6B]/50 border-amber-400'
                : 'bg-slate-800/40 border-slate-800 opacity-70'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
              Round 2 · Final
            </div>
            <div className="mt-1 text-sm font-bold text-white">1v1 Championship</div>
            <div className="mt-1 text-[11px] text-slate-300">Prize: 1K Coins</div>
          </div>
        </div>

        <div className="rounded-xl bg-slate-950/70 px-4 py-3 flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 text-slate-300">
            <Trophy className="w-4 h-4 text-amber-400" />
            Grand Cup Payout
          </span>
          <span className="flex items-center gap-1.5" title="1,000 Coins">
            <CrunchyCoinIcon size={18} />
            <span className={`text-sm leading-none ${CRUNCHY_COIN_TEXT_CLASS}`}>
              1K Coins
            </span>
          </span>
        </div>

        <button
          type="button"
          disabled={!canAfford}
          onClick={() => onStartTournamentMatch(tournamentStage, entryFee)}
          className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-amber-400 text-sm font-bold uppercase tracking-wide text-slate-950 hover:bg-amber-300 disabled:opacity-45 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          {tournamentStage === 1
            ? canAfford
              ? 'Enter Qualifier (250 Coins)'
              : 'Need 250 Coins'
            : 'Play Championship Final'}
        </button>
      </div>
    </div>
  );
};
