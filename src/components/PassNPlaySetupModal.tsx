import React, { useState } from 'react';
import { Play, Users, X } from 'lucide-react';
import { AVATAR_OPTIONS, PlayerAvatar } from '../game/avatars.tsx';
import { COLOR_THEMES, getSeatOrderForCount } from '../game/ludoEngine.ts';
import type { PlayerColor, UserProfile } from '../game/types.ts';

interface PassNPlaySetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onStartPassNPlay: (config: {
    playerCount: 2 | 3 | 4;
    teamMode: boolean;
    autoRotate: boolean;
    players: Array<{ color: PlayerColor; name: string; avatarId: string }>;
  }) => void;
}

export const PassNPlaySetupModal: React.FC<PassNPlaySetupModalProps> = ({
  isOpen,
  onClose,
  profile,
  onStartPassNPlay,
}) => {
  const [ppCount, setPpCount] = useState<2 | 3 | 4>(4);
  const [ppTeamMode, setPpTeamMode] = useState(false);
  const [ppAutoRotate, setPpAutoRotate] = useState(false);
  const [ppSeats, setPpSeats] = useState<
    Record<PlayerColor, { name: string; avatarId: string }>
  >({
    red: { name: profile.username || 'Player 1', avatarId: profile.avatarId },
    green: { name: 'Player 2', avatarId: 'fox' },
    yellow: { name: 'Player 3', avatarId: 'owl' },
    blue: { name: 'Player 4', avatarId: 'tiger' },
  });

  if (!isOpen) return null;

  const ppOrder = getSeatOrderForCount(ppCount);

  const cycleAvatar = (color: PlayerColor) => {
    const current = ppSeats[color].avatarId;
    const idx = AVATAR_OPTIONS.findIndex((a) => a.id === current);
    const next = AVATAR_OPTIONS[(idx + 1) % AVATAR_OPTIONS.length].id;
    setPpSeats((prev) => ({
      ...prev,
      [color]: { ...prev[color], avatarId: next },
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                Pass N Play
              </h2>
              <p className="text-xs text-slate-400">
                1 Mobile Offline · Direct manual control
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass and play setup"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Players on This Phone
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([2, 3, 4] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    setPpCount(cnt);
                    if (cnt !== 4) setPpTeamMode(false);
                  }}
                  className={`min-h-[44px] rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    ppCount === cnt
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {cnt} Players
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {ppCount === 4 && (
              <button
                type="button"
                onClick={() => setPpTeamMode((v) => !v)}
                className="w-full min-h-[46px] flex items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5 text-left hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-white">2v2 Team Mode</div>
                  <div className="text-xs text-slate-400">
                    Red & Yellow vs Green & Blue
                  </div>
                </div>
                <span
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                    ppTeamMode ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      ppTeamMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPpAutoRotate((v) => !v)}
              className="w-full min-h-[46px] flex items-center justify-between rounded-xl bg-slate-800/80 px-4 py-2.5 text-left hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-white">Auto-Rotate Board</div>
                <div className="text-xs text-slate-400">
                  Spin board toward active player or keep upright
                </div>
              </div>
              <span
                className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                  ppAutoRotate ? 'bg-sky-400' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    ppAutoRotate ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Player Names & Avatars
            </label>
            {ppOrder.map((color, idx) => {
              const theme = COLOR_THEMES[color];
              const seat = ppSeats[color];
              return (
                <div
                  key={color}
                  className="flex items-center gap-3 rounded-xl bg-slate-800/60 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => cycleAvatar(color)}
                    title="Tap to change avatar"
                    className="shrink-0 rounded-full p-0.5 cursor-pointer hover:scale-105 transition-transform"
                    style={{ boxShadow: `0 0 0 2px ${theme.primary}` }}
                  >
                    <PlayerAvatar avatarId={seat.avatarId} size={36} />
                  </button>
                  <input
                    type="text"
                    maxLength={16}
                    value={seat.name}
                    onChange={(e) =>
                      setPpSeats((prev) => ({
                        ...prev,
                        [color]: { ...prev[color], name: e.target.value },
                      }))
                    }
                    placeholder={`Player ${idx + 1}`}
                    className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-white placeholder-slate-500 focus:outline-none"
                  />
                  <span
                    className="text-xs font-bold uppercase tracking-wider shrink-0"
                    style={{ color: theme.ring }}
                  >
                    {ppTeamMode
                      ? color === 'red' || color === 'yellow'
                        ? 'Team A'
                        : 'Team B'
                      : theme.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-4 border-t border-slate-800 bg-slate-900">
          <button
            type="button"
            onClick={() =>
              onStartPassNPlay({
                playerCount: ppCount,
                teamMode: ppTeamMode && ppCount === 4,
                autoRotate: ppAutoRotate,
                players: ppOrder.map((c, i) => ({
                  color: c,
                  name: ppSeats[c].name.trim() || `Player ${i + 1}`,
                  avatarId: ppSeats[c].avatarId,
                })),
              })
            }
            className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-amber-400 text-sm font-bold text-slate-950 hover:bg-amber-300 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Start Pass N Play
          </button>
        </div>
      </div>
    </div>
  );
};
