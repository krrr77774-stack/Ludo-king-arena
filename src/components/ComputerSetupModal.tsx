import React, { useState } from 'react';
import { Bot, Play, X } from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { COLOR_THEMES } from '../game/ludoEngine.ts';
import type { BotDifficulty, PlayerColor } from '../game/types.ts';

interface ComputerSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartComputerMatch: (config: {
    playerCount: 2 | 3 | 4;
    coopHumans: boolean;
    teamMode: boolean;
    difficulty: BotDifficulty;
    humanColor: PlayerColor;
  }) => void;
}

export const ComputerSetupModal: React.FC<ComputerSetupModalProps> = ({
  isOpen,
  onClose,
  onStartComputerMatch,
}) => {
  const [botFormat, setBotFormat] = useState<'1v1' | '1v2' | '1v3' | '2v2_coop'>('1v3');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficulty>('normal');
  const [humanColor, setHumanColor] = useState<PlayerColor>('red');

  if (!isOpen) return null;

  const handleLaunch = () => {
    const playerCount: 2 | 3 | 4 =
      botFormat === '1v1' ? 2 : botFormat === '1v2' ? 3 : 4;
    const coopHumans = botFormat === '2v2_coop';
    const safeHumanColor: PlayerColor =
      coopHumans
        ? 'red'
        : botFormat === '1v1' && (humanColor === 'green' || humanColor === 'blue')
          ? 'red'
          : botFormat === '1v2' && humanColor === 'blue'
            ? 'red'
            : humanColor;

    onStartComputerMatch({
      playerCount,
      coopHumans,
      teamMode: coopHumans,
      difficulty: botDifficulty,
      humanColor: safeHumanColor,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0B1739] border border-amber-400/35 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-blue-900/70">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                Computer Match
              </h2>
              <p className="text-xs text-blue-200/75">
                Free Play Practice · Zero entry fee
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close computer match setup"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:bg-blue-900/50 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-emerald-200">
              100% Free Play · No Coin Entry Fee
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CrunchyCoinIcon size={18} />
              <span className={`text-sm leading-none ${CRUNCHY_COIN_TEXT_CLASS}`}>
                Win +50
              </span>
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-blue-200/75 mb-2">
              Opponent Bots
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: '1v1', label: '1v1', desc: '1 Bot' },
                { id: '1v2', label: '1v2', desc: '2 Bots' },
                { id: '1v3', label: '1v3', desc: '3 Bots' },
                { id: '2v2_coop', label: '2P + 2 Bots', desc: '2v2 Co-op' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setBotFormat(opt.id as '1v1' | '1v2' | '1v3' | '2v2_coop')
                  }
                  className={`min-h-[54px] flex flex-col items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    botFormat === opt.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-[#102252] text-slate-200 hover:bg-[#173070]'
                  }`}
                >
                  <span className="text-xs font-bold">{opt.label}</span>
                  <span className="text-[11px] opacity-80">{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-blue-200/75 mb-2">
              Bot Intelligence
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBotDifficulty('easy')}
                className={`min-h-[54px] rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                  botDifficulty === 'easy'
                    ? 'bg-emerald-500/20 text-emerald-300 ring-2 ring-emerald-400'
                    : 'bg-[#102252] text-slate-200 hover:bg-[#173070]'
                }`}
              >
                <div className="text-sm font-bold">Easy</div>
                <div className="text-[11px] opacity-80">Casual rolls & relaxed moves</div>
              </button>
              <button
                type="button"
                onClick={() => setBotDifficulty('normal')}
                className={`min-h-[54px] rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                  botDifficulty === 'normal'
                    ? 'bg-amber-400/20 text-amber-300 ring-2 ring-amber-400'
                    : 'bg-[#102252] text-slate-200 hover:bg-[#173070]'
                }`}
              >
                <div className="text-sm font-bold">Normal</div>
                <div className="text-[11px] opacity-80">Hunts captures & safe stars</div>
              </button>
            </div>
          </div>

          {botFormat !== '2v2_coop' && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-blue-200/75 mb-2">
                Your Token Color
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['red', 'green', 'yellow', 'blue'] as PlayerColor[]).map((c) => {
                  const theme = COLOR_THEMES[c];
                  const disabled =
                    (botFormat === '1v1' && (c === 'green' || c === 'blue')) ||
                    (botFormat === '1v2' && c === 'blue');
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={disabled}
                      onClick={() => setHumanColor(c)}
                      className={`min-h-[44px] rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                        humanColor === c ? 'ring-2 ring-white scale-[1.02]' : 'opacity-80'
                      }`}
                      style={{ backgroundColor: theme.primary, color: '#FFFFFF' }}
                    >
                      {theme.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-blue-900/70 bg-[#081330]">
          <button
            type="button"
            onClick={handleLaunch}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-amber-400 text-sm font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Start Free Bot Match
          </button>
        </div>
      </div>
    </div>
  );
};
