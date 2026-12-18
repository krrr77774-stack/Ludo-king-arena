import React, { useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Mic,
  Play,
  Radio,
  Shield,
  UserMinus,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react';
import { CRUNCHY_COIN_TEXT_CLASS, CrunchyCoinIcon } from './CrunchyCoin.tsx';
import { PlayerAvatar } from '../game/avatars.tsx';
import { formatCompactCoins, formatExactCoins } from '../game/formatNumber.ts';
import { COLOR_THEMES, getSeatOrderForCount } from '../game/ludoEngine.ts';
import type {
  BotDifficulty,
  OnlineRoomSnapshot,
  PlayerColor,
} from '../game/types.ts';

type MultiplayerModeKind = 'online' | 'team' | 'friends';

const STAKE_PRESETS: Array<{ value: number; label: string }> = [
  { value: 0, label: 'FREE' },
  { value: 500, label: '500' },
  { value: 1000, label: '1K' },
  { value: 5000, label: '5K' },
  { value: 10000, label: '10K' },
  { value: 50000, label: '50K' },
  { value: 100000, label: '100K' },
  { value: 500000, label: '500K' },
  { value: 1000000, label: '1M' },
];

interface MultiplayerSetupModalProps {
  isOpen: boolean;
  mode: MultiplayerModeKind;
  onClose: () => void;
  profileCoins: number;
  isAdmin?: boolean;
  onlineRoom: OnlineRoomSnapshot | null;
  mySessionId: string;
  onlineError: string | null;
  wsConnected: boolean;
  onFindPublicMatch: (config: {
    roomKind: 'online' | 'team';
    maxPlayers: 2 | 3 | 4;
    entryStake: number;
  }) => void;
  onCreateRoom: (config: {
    roomKind: MultiplayerModeKind;
    maxPlayers: 2 | 3 | 4;
    teamMode: boolean;
    botFill: boolean;
    botDifficulty: BotDifficulty;
    entryStake: number;
  }) => void;
  onJoinRoom: (code: string, expectedKind?: MultiplayerModeKind) => void;
  onLeaveRoom: () => void;
  onUpdateRoomSettings: (settings: {
    maxPlayers?: 2 | 3 | 4;
    teamMode?: boolean;
    botFill?: boolean;
    botDifficulty?: BotDifficulty;
  }) => void;
  onSelectColor: (color: PlayerColor) => void;
  onToggleReady: () => void;
  onKickMember: (sessionId: string) => void;
  onStartGame: () => void;
}

export const MultiplayerSetupModal: React.FC<MultiplayerSetupModalProps> = ({
  isOpen,
  mode,
  onClose,
  profileCoins,
  isAdmin = false,
  onlineRoom,
  mySessionId,
  onlineError,
  wsConnected,
  onFindPublicMatch,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onUpdateRoomSettings,
  onSelectColor,
  onToggleReady,
  onKickMember,
  onStartGame,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [maxPlayers, setMaxPlayers] = useState<2 | 3 | 4>(4);
  const [botFill, setBotFill] = useState(false);
  const [stakeInput, setStakeInput] = useState<string>('500');
  const [copiedCode, setCopiedCode] = useState(false);

  if (!isOpen) return null;

  const parsedStake = Math.max(0, Math.floor(Number(stakeInput) || 0));
  const hasEnoughForSelectedStake = isAdmin || profileCoins >= parsedStake;

  const activeRoomForMode =
    onlineRoom && (!onlineRoom.roomKind || onlineRoom.roomKind === mode)
      ? onlineRoom
      : null;

  const isHost = activeRoomForMode?.hostSessionId === mySessionId;
  const myMember = activeRoomForMode?.members.find((m) => m.sessionId === mySessionId);
  const roomStake = activeRoomForMode?.entryStake ?? 0;
  const hasEnoughForRoomStake = isAdmin || profileCoins >= roomStake;
  const seatOrder = activeRoomForMode
    ? getSeatOrderForCount(activeRoomForMode.maxPlayers)
    : [];
  const allNonHostReady = activeRoomForMode
    ? activeRoomForMode.members.every((m) => m.isHost || m.ready)
    : false;
  const canHostStart =
    Boolean(activeRoomForMode) &&
    allNonHostReady &&
    hasEnoughForRoomStake &&
    (activeRoomForMode!.members.length >= 2 || activeRoomForMode!.botFill);

  const handleCopyCode = () => {
    if (!activeRoomForMode) return;
    void navigator.clipboard?.writeText(activeRoomForMode.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const headerMeta =
    mode === 'team'
      ? {
          title: 'Team Up 2v2 Lobby',
          subtitle: 'Team A (Red & Yellow) vs Team B (Green & Blue)',
          icon: <UsersRound className="w-5 h-5" />,
          iconBg: 'bg-amber-400/20 text-amber-300',
        }
      : mode === 'friends'
        ? {
            title: 'Friends Private Room',
            subtitle: 'Private 6-character code · No public matchmaking',
            icon: <UserPlus className="w-5 h-5" />,
            iconBg: 'bg-sky-400/20 text-sky-300',
          }
        : {
            title: 'Online Multiplayer',
            subtitle: 'Public matchmaking, room codes & WebRTC voice chat',
            icon: <Globe className="w-5 h-5" />,
            iconBg: 'bg-emerald-500/20 text-emerald-300',
          };

  const renderTeamPairingSlots = (room: OnlineRoomSnapshot) => {
    const teamA: PlayerColor[] = ['red', 'yellow'];
    const teamB: PlayerColor[] = ['green', 'blue'];

    const renderTeamCard = (teamLabel: string, accent: string, colors: PlayerColor[]) => (
      <div className="rounded-2xl bg-slate-800/70 border border-slate-700/80 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span
            className="font-display text-xs font-extrabold uppercase tracking-wider"
            style={{ color: accent }}
          >
            {teamLabel}
          </span>
          <span className="text-[10px] font-semibold uppercase text-slate-400">
            Allied Squad
          </span>
        </div>

        <div className="space-y-2">
          {colors.map((color) => {
            const theme = COLOR_THEMES[color];
            const occupant = room.members.find((m) => m.seatColor === color);
            const isMine = occupant?.sessionId === mySessionId;
            const takenByOther = Boolean(occupant && !isMine);

            return (
              <div
                key={color}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/75 px-3 py-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {occupant ? (
                    <div
                      className="rounded-full p-0.5 shrink-0"
                      style={{ boxShadow: `0 0 0 2px ${theme.primary}` }}
                    >
                      <PlayerAvatar
                        avatarId={occupant.avatarId}
                        avatarType={occupant.avatarType}
                        customPhotoDataUrl={occupant.customPhotoDataUrl}
                        frameId={occupant.frameId}
                        size={30}
                      />
                    </div>
                  ) : (
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold uppercase shrink-0"
                      style={{ backgroundColor: `${theme.primary}33`, color: theme.ring }}
                    >
                      {theme.label[0]}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold uppercase text-white flex items-center gap-1">
                      {occupant ? occupant.name : room.botFill ? 'AI Teammate' : 'Open Slot'}
                      {occupant?.isHost && <Shield className="w-3 h-3 text-amber-400 shrink-0" />}
                    </div>
                    <div className="text-[10px] font-semibold uppercase" style={{ color: theme.ring }}>
                      {theme.label}
                      {occupant && !occupant.isHost
                        ? ` · ${occupant.ready ? 'Ready' : 'Waiting'}`
                        : ''}
                    </div>
                  </div>
                </div>

                {room.status === 'lobby' && (
                  <div className="flex items-center gap-1 shrink-0">
                    {!takenByOther && !isMine && (
                      <button
                        type="button"
                        onClick={() => onSelectColor(color)}
                        className="min-h-[32px] rounded-lg px-2.5 text-[10px] font-bold uppercase text-white cursor-pointer hover:opacity-90"
                        style={{ backgroundColor: theme.primary }}
                      >
                        Join Slot
                      </button>
                    )}
                    {isMine && (
                      <span className="text-[10px] font-bold uppercase text-emerald-400 px-2">
                        Your Slot
                      </span>
                    )}
                    {isHost && takenByOther && occupant && (
                      <button
                        type="button"
                        onClick={() => onKickMember(occupant.sessionId)}
                        title="Remove player"
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );

    return (
      <div className="space-y-3">
        <div className="rounded-xl bg-amber-400/10 border border-amber-400/30 px-3.5 py-2 text-[11px] text-amber-200">
          2v2 Allied Rules: First team to finish both partners&apos; tokens wins. Finished players roll for their partner.
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {renderTeamCard('Team A', '#FB7185', teamA)}
          {renderTeamCard('Team B', '#4ADE80', teamB)}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${headerMeta.iconBg}`}
            >
              {headerMeta.icon}
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                {headerMeta.title}
              </h2>
              <p className="text-xs text-slate-400">{headerMeta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lobby"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {onlineError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {onlineError}
            </div>
          )}

          {!wsConnected && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-3.5 py-2.5 text-xs text-amber-200">
              Connecting to multiplayer server...
            </div>
          )}

          {onlineRoom && onlineRoom.roomKind && onlineRoom.roomKind !== mode && (
            <div className="rounded-xl bg-sky-500/15 border border-sky-500/40 px-3.5 py-2.5 text-xs text-sky-200 flex items-center justify-between gap-2">
              <span>
                You are currently in a {onlineRoom.roomKind.toUpperCase()} room ({onlineRoom.code}).
              </span>
              <button
                type="button"
                onClick={onLeaveRoom}
                className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold uppercase text-rose-300 cursor-pointer"
              >
                Leave It
              </button>
            </div>
          )}

          {!activeRoomForMode ? (
            <div className="space-y-4">
              {/* Unlimited Custom Match Stake */}
              <div className="rounded-2xl bg-[#0D1E4D]/75 border border-amber-400/35 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    <CrunchyCoinIcon size={18} />
                    Match Stake (Unlimited)
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-300" title={isAdmin ? 'Unlimited Coins' : `${formatExactCoins(profileCoins)} Coins`}>
                    Wallet:
                    <span className={`${isAdmin ? 'text-base' : 'text-sm'} leading-none ${CRUNCHY_COIN_TEXT_CLASS}`}>
                      {isAdmin ? '∞' : formatCompactCoins(profileCoins)}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {STAKE_PRESETS.map((preset) => {
                    const active = parsedStake === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setStakeInput(String(preset.value))}
                        className={`min-h-[34px] rounded-lg px-1 font-mono-num text-[11px] font-extrabold transition-all cursor-pointer ${
                          active
                            ? 'bg-amber-400 text-slate-950 shadow'
                            : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={stakeInput}
                    onChange={(e) => setStakeInput(e.target.value.replace(/[^\d]/g, ''))}
                    placeholder="Enter custom stake..."
                    className="flex-1 min-w-0 min-h-[42px] rounded-xl bg-slate-950 border border-blue-800/70 px-3 font-mono-num text-sm font-bold text-amber-300 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <div className="shrink-0 rounded-xl bg-slate-950/80 border border-blue-900/60 px-3 py-2 text-right">
                    <div className="text-[9px] font-bold uppercase text-slate-400">Win Pot</div>
                    <div className="flex items-center justify-end gap-1 mt-0.5">
                      <CrunchyCoinIcon size={14} />
                      <span className={`text-sm leading-none ${CRUNCHY_COIN_TEXT_CLASS}`} title={`${formatExactCoins(parsedStake * (mode === 'team' ? 4 : maxPlayers))} Coins`}>
                        {formatCompactCoins(parsedStake * (mode === 'team' ? 4 : maxPlayers))}
                      </span>
                    </div>
                  </div>
                </div>

                {!hasEnoughForSelectedStake && (
                  <p className="text-[11px] font-semibold text-rose-300">
                    Insufficient coins for {formatCompactCoins(parsedStake)} stake. Lower stake or claim Daily Reward.
                  </p>
                )}
              </div>

              {/* ONLINE mode only: Public Matchmaking Queue */}
              {mode === 'online' && (
                <div className="rounded-2xl bg-gradient-to-br from-emerald-500/15 to-slate-800/70 border border-emerald-500/35 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Quick Public Matchmaking
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-emerald-200/80">
                      <Mic className="w-3 h-3" />
                      Voice Ready
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([2, 3, 4] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setMaxPlayers(cnt)}
                        className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                          maxPlayers === cnt
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-slate-900 text-slate-300'
                        }`}
                      >
                        {cnt} Players
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!wsConnected || !hasEnoughForSelectedStake}
                    onClick={() =>
                      onFindPublicMatch({
                        roomKind: 'online',
                        maxPlayers,
                        entryStake: parsedStake,
                      })
                    }
                    className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-emerald-500 text-sm font-extrabold uppercase tracking-wider text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                  >
                    <Radio className="w-4 h-4" />
                    {parsedStake > 0
                      ? `Find Match (${formatCompactCoins(parsedStake)} Stake)`
                      : 'Find Free Match'}
                  </button>
                </div>
              )}

              {/* TEAM UP mode only: 2v2 Team Pairing & Quick Squad Queue */}
              {mode === 'team' && (
                <div className="rounded-2xl bg-gradient-to-br from-amber-400/15 to-slate-800/70 border border-amber-400/35 p-4 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    2v2 Squad Matchmaking
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Team A (Red & Yellow) battles Team B (Green & Blue). Join an open 2v2 squad lobby or create a Team Room code for your squad.
                  </p>
                  <button
                    type="button"
                    disabled={!wsConnected || !hasEnoughForSelectedStake}
                    onClick={() =>
                      onFindPublicMatch({
                        roomKind: 'team',
                        maxPlayers: 4,
                        entryStake: parsedStake,
                      })
                    }
                    className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-amber-400 text-sm font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-40 cursor-pointer"
                  >
                    <UsersRound className="w-4 h-4" />
                    {parsedStake > 0
                      ? `Find 2v2 Match (${formatCompactCoins(parsedStake)} Stake)`
                      : 'Find Free 2v2 Match'}
                  </button>
                </div>
              )}

              {/* Join by 6-char code (supported in Online, Team Up, and Friends) */}
              <div className="rounded-2xl bg-slate-800/60 p-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {mode === 'friends'
                    ? 'Join Private Room by 6-Character Code'
                    : mode === 'team'
                      ? 'Join Team Lobby by Code'
                      : 'Or Join Online Room Code'}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="E.G. K7M9P2"
                    className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-slate-950 px-3.5 font-mono-num text-base font-bold uppercase tracking-[0.2em] text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  <button
                    type="button"
                    disabled={joinCode.trim().length < 6 || !wsConnected}
                    onClick={() => onJoinRoom(joinCode.trim(), mode)}
                    className="min-h-[44px] rounded-xl bg-sky-400 px-5 text-sm font-bold text-slate-950 hover:bg-sky-300 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    Join Room
                  </button>
                </div>
              </div>

              {/* Create Room Card */}
              <div className="rounded-2xl bg-slate-800/60 p-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {mode === 'friends'
                    ? 'Create Private Room (Friends Only)'
                    : mode === 'team'
                      ? 'Create 2v2 Team Room'
                      : 'Create Custom Online Room'}
                </div>

                {mode !== 'team' && (
                  <div className="grid grid-cols-3 gap-2">
                    {([2, 3, 4] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setMaxPlayers(cnt)}
                        className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                          maxPlayers === cnt
                            ? 'bg-white text-slate-950'
                            : 'bg-slate-900 text-slate-300'
                        }`}
                      >
                        {cnt} Seats
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                  <span>Fill empty seats with AI Bots</span>
                  <button
                    type="button"
                    onClick={() => setBotFill((v) => !v)}
                    className={`w-10 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                      botFill ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                        botFill ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!wsConnected || !hasEnoughForSelectedStake}
                  onClick={() =>
                    onCreateRoom({
                      roomKind: mode,
                      maxPlayers: mode === 'team' ? 4 : maxPlayers,
                      teamMode: mode === 'team',
                      botFill,
                      botDifficulty: 'normal',
                      entryStake: parsedStake,
                    })
                  }
                  className="w-full min-h-[46px] rounded-xl bg-amber-400 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-40 cursor-pointer"
                >
                  {mode === 'team'
                    ? 'Create 2v2 Team Room'
                    : mode === 'friends'
                      ? 'Create Private Room'
                      : 'Create Online Room'}
                </button>
              </div>
            </div>
          ) : (
            /* Active Room Lobby */
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl bg-slate-950 p-4 border border-blue-900/60">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Share {mode === 'team' ? 'Team' : mode === 'friends' ? 'Private' : 'Online'} Code
                  </div>
                  <div className="mt-0.5 font-mono-num text-2xl font-bold tracking-[0.22em] text-amber-400">
                    {activeRoomForMode.code}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold">
                    <span className="text-amber-300 font-mono-num" title={`${formatExactCoins(roomStake)} Coins`}>
                      Stake: {roomStake > 0 ? `${formatCompactCoins(roomStake)} Coins` : 'FREE'}
                    </span>
                    {roomStake > 0 && (
                      <span className="text-emerald-400 font-mono-num" title={`${formatExactCoins(roomStake * activeRoomForMode.maxPlayers)} Coins`}>
                        · Pot {formatCompactCoins(roomStake * activeRoomForMode.maxPlayers)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="min-h-[44px] flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy Code
                    </>
                  )}
                </button>
              </div>

              {!hasEnoughForRoomStake && (
                <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-3.5 py-2 text-xs text-rose-200">
                  This room requires {formatCompactCoins(roomStake)} Coins to play. Your wallet has {formatCompactCoins(profileCoins)} Coins.
                </div>
              )}

              {mode === 'team' ? (
                renderTeamPairingSlots(activeRoomForMode)
              ) : (
                <>
                  {/* Free-for-all Color Slot Selection */}
                  {activeRoomForMode.status === 'lobby' && (
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Pick Your Color Slot
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {seatOrder.map((color) => {
                          const theme = COLOR_THEMES[color];
                          const occupant = activeRoomForMode.members.find(
                            (m) => m.seatColor === color
                          );
                          const isMine = occupant?.sessionId === mySessionId;
                          const takenByOther = Boolean(occupant && !isMine);
                          return (
                            <button
                              key={color}
                              type="button"
                              disabled={takenByOther}
                              onClick={() => onSelectColor(color)}
                              className={`min-h-[46px] flex flex-col items-center justify-center rounded-xl px-1.5 text-[11px] font-bold uppercase transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                isMine ? 'ring-2 ring-white scale-[1.02]' : ''
                              }`}
                              style={{ backgroundColor: theme.primary, color: '#FFFFFF' }}
                            >
                              <span>{theme.label}</span>
                              <span className="text-[9px] font-medium opacity-90 truncate max-w-full">
                                {isMine ? 'You' : occupant ? occupant.name : 'Open'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Members List with Ready States */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                      <span>
                        Players ({activeRoomForMode.members.length}/{activeRoomForMode.maxPlayers})
                      </span>
                    </div>
                    {activeRoomForMode.members.map((m) => {
                      const theme = COLOR_THEMES[m.seatColor];
                      return (
                        <div
                          key={m.sessionId}
                          className="flex items-center justify-between rounded-xl bg-slate-800/70 px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="rounded-full p-0.5"
                              style={{ boxShadow: `0 0 0 2px ${theme.primary}` }}
                            >
                              <PlayerAvatar
                                avatarId={m.avatarId}
                                avatarType={m.avatarType}
                                customPhotoDataUrl={m.customPhotoDataUrl}
                                frameId={m.frameId}
                                size={32}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-white flex items-center gap-1.5">
                                {m.name}
                                {m.isHost && (
                                  <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {theme.label} ·{' '}
                                {m.isHost ? 'Host' : m.ready ? 'Ready' : 'Not Ready'}
                                {!m.connected ? ' · Reconnecting' : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-[11px] font-bold uppercase tracking-wider ${
                                m.isHost || m.ready ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              {m.isHost ? 'Host' : m.ready ? 'Ready' : 'Waiting'}
                            </span>
                            {isHost && m.sessionId !== mySessionId && (
                              <button
                                type="button"
                                onClick={() => onKickMember(m.sessionId)}
                                title="Remove player"
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                              >
                                <UserMinus className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Host Controls */}
              {isHost && activeRoomForMode.status === 'lobby' && (
                <div className="rounded-xl bg-slate-800/40 p-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>AI Bot Fill for Empty Seats</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRoomSettings({ botFill: !activeRoomForMode.botFill })
                      }
                      className={`w-10 h-5 rounded-full p-0.5 cursor-pointer ${
                        activeRoomForMode.botFill ? 'bg-emerald-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                          activeRoomForMode.botFill ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="min-h-[46px] rounded-xl bg-slate-800 px-4 text-sm font-semibold text-rose-300 hover:bg-slate-700 cursor-pointer"
                >
                  Leave
                </button>
                {isHost ? (
                  <button
                    type="button"
                    disabled={!canHostStart}
                    onClick={onStartGame}
                    className="flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-45 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    {!hasEnoughForRoomStake
                      ? 'Insufficient Coins'
                      : !allNonHostReady
                        ? 'Waiting for Ready'
                        : !canHostStart
                          ? 'Need 2+ Players'
                          : mode === 'team'
                            ? 'Start 2v2 Match'
                            : 'Start Match'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!hasEnoughForRoomStake}
                    onClick={onToggleReady}
                    className={`flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors disabled:opacity-45 cursor-pointer ${
                      myMember?.ready
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    }`}
                  >
                    <Check className="w-4 h-4" />
                    {!hasEnoughForRoomStake
                      ? 'Insufficient Coins'
                      : myMember?.ready
                        ? 'Ready! (Tap to Cancel)'
                        : 'Tap to Ready Up'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
