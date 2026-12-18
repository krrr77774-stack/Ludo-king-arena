import React from 'react';
import { MicOff, WifiOff } from 'lucide-react';
import { PlayerAvatar, VipBadge } from '../game/avatars.tsx';
import { COLOR_THEMES } from '../game/ludoEngine.ts';
import type { PlayerSeat, ReactionPayload, Token } from '../game/types.ts';

interface PlayerSeatCardProps {
  seat: PlayerSeat;
  tokens: Token[];
  isActiveTurn: boolean;
  isSpeaking?: boolean;
  micMuted?: boolean;
  showVoiceStatus?: boolean;
  reaction?: ReactionPayload;
  align?: 'left' | 'right';
}

const RANK_LABELS: Record<number, string> = {
  1: '1ST',
  2: '2ND',
  3: '3RD',
  4: '4TH',
};

export const PlayerSeatCard: React.FC<PlayerSeatCardProps> = ({
  seat,
  tokens,
  isActiveTurn,
  isSpeaking = false,
  micMuted = true,
  showVoiceStatus = false,
  reaction,
  align = 'left',
}) => {
  const theme = COLOR_THEMES[seat.color];
  const homeCount = tokens.filter((t) => t.progress === 56).length;

  return (
    <div
      className={`relative flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-all duration-200 ${
        align === 'right' ? 'flex-row-reverse text-right' : 'flex-row text-left'
      } ${
        isActiveTurn
          ? 'bg-slate-800/95 shadow-md'
          : 'bg-slate-900/75 opacity-80'
      }`}
      style={{
        boxShadow: isActiveTurn
          ? `0 0 0 2px ${theme.primary}, 0 8px 20px -8px ${theme.primary}66`
          : '0 0 0 1px rgba(148,163,184,0.12)',
      }}
    >
      {/* Floating Reaction Bubble */}
      {reaction && (
        <div
          key={reaction.id}
          className={`pointer-events-none absolute -top-8 z-30 flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-white shadow-lg animate-reaction-pop whitespace-nowrap ${
            align === 'right' ? 'right-1' : 'left-1'
          }`}
          style={{ boxShadow: `0 0 0 1px ${theme.primary}` }}
        >
          <span>{reaction.emoji}</span>
          {reaction.text && <span>{reaction.text}</span>}
        </div>
      )}

      {/* Avatar + Live Speaking Ring */}
      <div className="relative shrink-0">
        <div
          className={`rounded-full p-[2px] transition-all duration-150 ${
            isSpeaking ? 'ring-2 ring-emerald-400 scale-105' : ''
          }`}
          style={{
            backgroundColor: isActiveTurn ? theme.primary : 'transparent',
          }}
        >
          <PlayerAvatar
            avatarId={seat.avatarId}
            avatarType={seat.avatarType}
            customPhotoDataUrl={seat.customPhotoDataUrl}
            frameId={seat.frameId}
            size={34}
          />
        </div>

        {showVoiceStatus && micMuted && (
          <span
            className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-950 text-slate-400"
            title="Mic muted"
          >
            <MicOff className="w-2.5 h-2.5" />
          </span>
        )}
        {seat.connected === false && (
          <span
            className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-950 text-rose-400"
            title="Disconnected"
          >
            <WifiOff className="w-2.5 h-2.5" />
          </span>
        )}
      </div>

      {/* Crisp Clean Name & Inline Unboxed Metadata */}
      <div className="min-w-0 flex-1">
        <div
          className={`flex items-center gap-1.5 ${
            align === 'right' ? 'justify-end' : 'justify-start'
          }`}
        >
          <span
            className={`truncate text-xs sm:text-sm font-display font-bold uppercase tracking-wide ${
              seat.nameGlow ? 'vip-name-glow' : 'text-slate-100'
            }`}
          >
            {seat.name}
          </span>
          {seat.vipBadge && <VipBadge size={14} />}
        </div>

        <div
          className={`mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-400 ${
            align === 'right' ? 'justify-end' : 'justify-start'
          }`}
        >
          {/* 4 Token Progress Pips */}
          <div className="flex items-center gap-1" aria-label={`${homeCount} of 4 tokens home`}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="w-2 h-2 rounded-full transition-colors"
                style={{
                  backgroundColor: i < homeCount ? theme.primary : 'rgba(148,163,184,0.28)',
                }}
              />
            ))}
          </div>

          {seat.finishedRank && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-bold text-amber-400">
                {RANK_LABELS[seat.finishedRank]}
              </span>
            </>
          )}
          {!seat.finishedRank && seat.isBot && (
            <>
              <span aria-hidden="true">·</span>
              <span className="uppercase tracking-wider text-slate-400">Bot</span>
            </>
          )}
          {!seat.finishedRank && seat.team && (
            <>
              <span aria-hidden="true">·</span>
              <span className="uppercase tracking-wider" style={{ color: theme.ring }}>
                Team {seat.team}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
