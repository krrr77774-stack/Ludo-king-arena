import React from 'react';
import { Award, Home, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import { PlayerAvatar } from '../game/avatars.tsx';
import { COLOR_THEMES } from '../game/ludoEngine.ts';
import type { LudoGameState } from '../game/types.ts';
import { VictoryFireworksCanvas } from './VictoryFireworksCanvas.tsx';

interface VictoryPodiumModalProps {
  gameState: LudoGameState;
  rewards: { coinsEarned: number; xpEarned: number } | null;
  canRematch: boolean;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
  onExitHome: () => void;
}

const RANK_MEDAL: Record<number, { label: string; color: string; height: string }> = {
  1: { label: '1st Place', color: '#FACC15', height: 'h-24' },
  2: { label: '2nd Place', color: '#CBD5E1', height: 'h-16' },
  3: { label: '3rd Place', color: '#D97706', height: 'h-12' },
  4: { label: '4th Place', color: '#64748B', height: 'h-10' },
};

export const VictoryPodiumModal: React.FC<VictoryPodiumModalProps> = ({
  gameState,
  rewards,
  canRematch,
  onPlayAgain,
  onBackToLobby,
  onExitHome,
}) => {
  const rankedSeats = [...gameState.seats].sort(
    (a, b) => (a.finishedRank ?? 99) - (b.finishedRank ?? 99)
  );

  // Order visual podium as [2nd, 1st, 3rd]
  const podiumOrder = [rankedSeats[1], rankedSeats[0], rankedSeats[2]].filter(Boolean);
  const topWinner = rankedSeats[0];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-[3px] p-0 sm:p-4">
      {/* Looping celebratory fireworks behind and around the podium */}
      <VictoryFireworksCanvas />

      <div className="relative z-[60] w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-slate-900/95 border border-amber-400/35 p-6 shadow-[0_24px_60px_-15px_rgba(250,204,21,0.28)]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-700 sm:hidden" />

        {/* Header */}
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400 ring-1 ring-amber-400/40">
            <Trophy className="h-6 w-6" />
          </div>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
            {gameState.winningTeam
              ? `Team ${gameState.winningTeam} Wins`
              : `${topWinner?.name} Wins`}
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-400">
            Match completed in {gameState.turnNumber} turns
          </p>
        </div>

        {/* Visual Podium */}
        <div className="mt-6 flex items-end justify-center gap-3 px-2">
          {podiumOrder.map((seat) => {
            const rank = seat.finishedRank ?? 1;
            const meta = RANK_MEDAL[rank] ?? RANK_MEDAL[4];
            const theme = COLOR_THEMES[seat.color];

            return (
              <div key={seat.color} className="flex flex-1 flex-col items-center">
                <div
                  className="mb-2 rounded-full p-0.5"
                  style={{ boxShadow: `0 0 0 2px ${theme.primary}` }}
                >
                  <PlayerAvatar
                    avatarId={seat.avatarId}
                    avatarType={seat.avatarType}
                    customPhotoDataUrl={seat.customPhotoDataUrl}
                    frameId={seat.frameId}
                    size={rank === 1 ? 48 : 38}
                  />
                </div>
                <span className="max-w-[96px] truncate text-xs font-display font-bold uppercase text-white">
                  {seat.name}
                </span>
                <span className="mt-0.5 text-[11px] font-mono-num text-slate-400">
                  {seat.captures} Cap · {seat.sixesRolled} Sixes
                </span>
                <div
                  className={`mt-2 w-full ${meta.height} rounded-t-xl flex flex-col items-center justify-center bg-slate-800 border-t-2`}
                  style={{ borderColor: meta.color }}
                >
                  <span
                    className="font-mono-num text-sm font-bold"
                    style={{ color: meta.color }}
                  >
                    #{rank}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Remaining 4th place row if 4 players */}
        {rankedSeats[3] && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-800/60 px-3.5 py-2 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span className="font-mono-num font-bold text-slate-400">#4</span>
              <span className="font-semibold uppercase">{rankedSeats[3].name}</span>
            </div>
            <span className="font-mono-num text-slate-400">
              {rankedSeats[3].captures} Cap · {rankedSeats[3].sixesRolled} Sixes
            </span>
          </div>
        )}

        {/* Earned Rewards */}
        {rewards && (
          <div className="mt-4 flex items-center justify-center gap-6 rounded-xl bg-slate-800/70 py-2.5 px-4 text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <CrunchyCoinIcon size={20} />
              <span className={`text-[15px] leading-none ${CRUNCHY_COIN_TEXT_CLASS}`} title={`${formatExactCoins(rewards.coinsEarned)} Coins`}>
                +{formatCompactCoins(rewards.coinsEarned)} Coins
              </span>
            </div>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <div className="flex items-center gap-1.5 text-emerald-400">
              <Sparkles className="w-4 h-4" />
              <span className="font-mono-num">+{rewards.xpEarned} XP</span>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExitHome}
            className="min-h-[46px] flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Home
          </button>
          <button
            type="button"
            onClick={onBackToLobby}
            className="min-h-[46px] rounded-xl bg-slate-800 px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            Setup
          </button>
          {canRematch && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
          )}
        </div>
        {!canRematch && (
          <p className="mt-3 text-center text-xs text-slate-400 flex items-center justify-center gap-1.5">
            <Award className="w-3.5 h-3.5" />
            Waiting for room host to start a rematch
          </p>
        )}
      </div>
    </div>
  );
};
