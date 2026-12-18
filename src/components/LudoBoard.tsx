import React, { useMemo } from 'react';
import {
  COLOR_THEMES,
  getTokenCoord,
  HOME_STRETCH_COORDS,
  MAIN_TRACK_COORDS,
  STAR_TRACK_INDICES,
  START_TRACK_INDEX,
  YARD_SLOT_COORDS,
} from '../game/ludoEngine.ts';
import type { BoardThemeId, LudoGameState, PlayerColor, Token } from '../game/types.ts';

interface LudoBoardProps {
  gameState: LudoGameState;
  canInteract: boolean;
  animatingTokenKey: string | null;
  animatedCoordOverride: { row: number; col: number } | null;
  captureBurstSquare: { row: number; col: number; key: number } | null;
  boardRotationDeg?: number;
  boardTheme?: BoardThemeId;
  onTokenClick: (tokenId: number) => void;
}

const STAR_POINTS = '50,15 61,38 86,41 67,58 72,83 50,70 28,83 33,58 14,41 39,38';

const STACK_OFFSETS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-0.18, -0.14],
    [0.18, 0.14],
  ],
  3: [
    [0, -0.2],
    [-0.2, 0.16],
    [0.2, 0.16],
  ],
  4: [
    [-0.19, -0.19],
    [0.19, -0.19],
    [-0.19, 0.19],
    [0.19, 0.19],
  ],
};

export const LudoBoard: React.FC<LudoBoardProps> = ({
  gameState,
  canInteract,
  animatingTokenKey,
  animatedCoordOverride,
  captureBurstSquare,
  boardRotationDeg = 0,
  boardTheme = 'classic',
  onTokenClick,
}) => {
  const activeColors = useMemo(
    () => new Set(gameState.seats.map((s) => s.color)),
    [gameState.seats]
  );

  // Highlight active player's home stretch when any legal token is near or inside it
  const highlightHomeStretch = useMemo(() => {
    if (gameState.phase !== 'WAIT_MOVE') return null;
    const ctrl = gameState.activeControlColor;
    const tokens = gameState.tokens[ctrl] || [];
    const hasHomeMove = gameState.legalTokenIds.some((id) => {
      const tok = tokens.find((t) => t.id === id);
      if (!tok || tok.progress < 0) return false;
      return tok.progress + gameState.diceValue >= 51;
    });
    return hasHomeMove ? ctrl : null;
  }, [gameState]);

  // Flatten all active tokens and group by coordinate cell for clean stacking
  const positionedTokens = useMemo(() => {
    const all: Array<{
      token: Token;
      coord: { row: number; col: number };
      isAnimating: boolean;
    }> = [];

    for (const color of activeColors) {
      for (const token of gameState.tokens[color]) {
        const key = `${token.color}-${token.id}`;
        const isAnimating = animatingTokenKey === key && animatedCoordOverride !== null;
        const coord = isAnimating ? animatedCoordOverride! : getTokenCoord(token);
        all.push({ token, coord, isAnimating });
      }
    }

    // Group by rounded cell key (tokens in yard or goal stay at exact coordinates)
    const groups = new Map<string, typeof all>();
    for (const item of all) {
      const key =
        item.token.progress < 0 || item.token.progress === 56
          ? `exact-${item.token.color}-${item.token.id}`
          : `${item.coord.row.toFixed(2)},${item.coord.col.toFixed(2)}`;
      const list = groups.get(key) ?? [];
      list.push(item);
      groups.set(key, list);
    }

    const result: Array<{
      token: Token;
      xPct: number;
      yPct: number;
      scale: number;
      isLegal: boolean;
      isAnimating: boolean;
      zIndex: number;
    }> = [];

    for (const list of groups.values()) {
      const count = list.length;
      const offsets = STACK_OFFSETS[Math.min(count, 4)] ?? STACK_OFFSETS[4];

      // Put legal tokens at the end of stack so they appear on top
      const sorted = [...list].sort((a, b) => {
        const aLegal =
          canInteract &&
          gameState.phase === 'WAIT_MOVE' &&
          a.token.color === gameState.activeControlColor &&
          gameState.legalTokenIds.includes(a.token.id);
        const bLegal =
          canInteract &&
          gameState.phase === 'WAIT_MOVE' &&
          b.token.color === gameState.activeControlColor &&
          gameState.legalTokenIds.includes(b.token.id);
        if (aLegal === bLegal) return 0;
        return aLegal ? 1 : -1;
      });

      sorted.forEach((item, idx) => {
        const [ox, oy] = count === 1 ? [0, 0] : offsets[idx % offsets.length];
        const isLegal =
          canInteract &&
          gameState.phase === 'WAIT_MOVE' &&
          item.token.color === gameState.activeControlColor &&
          gameState.legalTokenIds.includes(item.token.id);

        const scale =
          item.token.progress === 56
            ? 0.72
            : count > 1
              ? 0.78
              : 1;

        result.push({
          token: item.token,
          xPct: ((item.coord.col + 0.5 + ox) / 15) * 100,
          yPct: ((item.coord.row + 0.5 + oy) / 15) * 100,
          scale,
          isLegal,
          isAnimating: item.isAnimating,
          zIndex: item.isAnimating ? 40 : isLegal ? 30 + idx : 10 + idx,
        });
      });
    }

    return result;
  }, [activeColors, gameState, canInteract, animatingTokenKey, animatedCoordOverride]);

  const yardDefs: Array<{ color: PlayerColor; x: number; y: number }> = [
    { color: 'red', x: 0, y: 0 },
    { color: 'green', x: 9, y: 0 },
    { color: 'yellow', x: 9, y: 9 },
    { color: 'blue', x: 0, y: 9 },
  ];

  const frameClass =
    boardTheme === 'royal'
      ? 'bg-gradient-to-br from-[#0F2A6B] to-[#173A8F] ring-2 ring-amber-400/70'
      : boardTheme === 'emerald'
        ? 'bg-gradient-to-br from-[#064E3B] to-[#0F766E] ring-2 ring-emerald-300/50'
        : 'bg-slate-800';

  return (
    <div className="relative w-full aspect-square max-w-[540px] mx-auto select-none">
      {/* Crisp Chamfered Tabletop Frame */}
      <div className={`relative w-full h-full rounded-[22px] p-1.5 sm:p-2 ${frameClass} shadow-[0_22px_50px_-14px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.1)]`}>
        <div
          className="relative w-full h-full rounded-[16px] overflow-hidden bg-[#FAFAF9] transition-transform duration-500 ease-out"
          style={{ transform: `rotate(${boardRotationDeg}deg)` }}
        >
          {/* Static Precision 15x15 SVG Board */}
          <svg viewBox="0 0 15 15" className="w-full h-full block">
            {/* Base Ivory Surface */}
            <rect x="0" y="0" width="15" height="15" fill="#FAFAF9" />

            {/* 52 Outer Track Cells */}
            {MAIN_TRACK_COORDS.map((sq, idx) => {
              let fill = '#FFFFFF';
              if (idx === START_TRACK_INDEX.red) fill = COLOR_THEMES.red.primary;
              else if (idx === START_TRACK_INDEX.green) fill = COLOR_THEMES.green.primary;
              else if (idx === START_TRACK_INDEX.yellow) fill = COLOR_THEMES.yellow.primary;
              else if (idx === START_TRACK_INDEX.blue) fill = COLOR_THEMES.blue.primary;

              const isStar = STAR_TRACK_INDICES.has(idx);
              const isStart =
                idx === START_TRACK_INDEX.red ||
                idx === START_TRACK_INDEX.green ||
                idx === START_TRACK_INDEX.yellow ||
                idx === START_TRACK_INDEX.blue;

              return (
                <g key={`track-${idx}`}>
                  <rect
                    x={sq.col}
                    y={sq.row}
                    width="1"
                    height="1"
                    fill={fill}
                    stroke="#CBD5E1"
                    strokeWidth="0.045"
                  />
                  {isStar && (
                    <svg x={sq.col + 0.14} y={sq.row + 0.14} width="0.72" height="0.72" viewBox="0 0 100 100">
                      <polygon
                        points={STAR_POINTS}
                        fill="none"
                        stroke="#64748B"
                        strokeWidth="7"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                  {isStart && (
                    <svg x={sq.col + 0.2} y={sq.row + 0.2} width="0.6" height="0.6" viewBox="0 0 100 100">
                      <polygon
                        points={STAR_POINTS}
                        fill="rgba(255,255,255,0.9)"
                      />
                    </svg>
                  )}
                </g>
              );
            })}

            {/* 4 Colored Home Stretches */}
            {(['red', 'green', 'yellow', 'blue'] as PlayerColor[]).map((color) => {
              const isHighlighted = highlightHomeStretch === color;
              return HOME_STRETCH_COORDS[color].map((sq, idx) => (
                <rect
                  key={`home-${color}-${idx}`}
                  x={sq.col}
                  y={sq.row}
                  width="1"
                  height="1"
                  fill={COLOR_THEMES[color].primary}
                  fillOpacity={isHighlighted ? 1 : 0.88}
                  stroke={isHighlighted ? '#FFFFFF' : '#CBD5E1'}
                  strokeWidth={isHighlighted ? '0.075' : '0.045'}
                />
              ));
            })}

            {/* 4 Corner Yards (6x6 each) */}
            {yardDefs.map(({ color, x, y }) => {
              const theme = COLOR_THEMES[color];
              const isCurrentTurn = gameState.seats[gameState.currentTurnIndex]?.color === color;
              const isActiveSeat = activeColors.has(color);
              return (
                <g key={`yard-${color}`} opacity={isActiveSeat ? 1 : 0.42}>
                  <rect
                    x={x}
                    y={y}
                    width="6"
                    height="6"
                    fill={theme.primary}
                    stroke="#CBD5E1"
                    strokeWidth="0.05"
                  />
                  {/* Inner Clean White Yard Card */}
                  <rect
                    x={x + 0.85}
                    y={y + 0.85}
                    width="4.3"
                    height="4.3"
                    rx="0.55"
                    fill="#FFFFFF"
                    stroke={isCurrentTurn ? '#0F172A' : 'rgba(15,23,42,0.12)'}
                    strokeWidth={isCurrentTurn ? '0.11' : '0.04'}
                  />
                  {/* 4 Token Dock Pads */}
                  {YARD_SLOT_COORDS[color].map((slot, sIdx) => (
                    <circle
                      key={`pad-${color}-${sIdx}`}
                      cx={slot.col + 0.5}
                      cy={slot.row + 0.5}
                      r="0.54"
                      fill={theme.light}
                      stroke={theme.primary}
                      strokeWidth="0.07"
                    />
                  ))}
                </g>
              );
            })}

            {/* Center 3x3 Home Goal Triangles */}
            <g>
              <polygon points="6,6 7.5,7.5 6,9" fill={COLOR_THEMES.red.primary} stroke="#FFFFFF" strokeWidth="0.05" />
              <polygon points="6,6 9,6 7.5,7.5" fill={COLOR_THEMES.green.primary} stroke="#FFFFFF" strokeWidth="0.05" />
              <polygon points="9,6 9,9 7.5,7.5" fill={COLOR_THEMES.yellow.primary} stroke="#FFFFFF" strokeWidth="0.05" />
              <polygon points="6,9 7.5,7.5 9,9" fill={COLOR_THEMES.blue.primary} stroke="#FFFFFF" strokeWidth="0.05" />
              <circle cx="7.5" cy="7.5" r="0.34" fill="#FFFFFF" stroke="#0F172A" strokeWidth="0.06" />
            </g>
          </svg>

          {/* Capture Impact Burst Effect */}
          {captureBurstSquare && (
            <div
              key={captureBurstSquare.key}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-30"
              style={{
                left: `${((captureBurstSquare.col + 0.5) / 15) * 100}%`,
                top: `${((captureBurstSquare.row + 0.5) / 15) * 100}%`,
                width: '9%',
                height: '9%',
              }}
            >
              <div className="w-full h-full rounded-full border-4 border-amber-400 bg-rose-500/40 animate-capture-burst" />
            </div>
          )}

          {/* Interactive Token Layer */}
          {positionedTokens.map(({ token, xPct, yPct, scale, isLegal, isAnimating, zIndex }) => {
            const theme = COLOR_THEMES[token.color];
            return (
              <button
                key={`${token.color}-${token.id}`}
                type="button"
                disabled={!isLegal}
                onClick={() => isLegal && onTokenClick(token.id)}
                aria-label={`${theme.label} token ${token.id + 1}`}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full focus-visible:outline-none ${
                  isLegal ? 'cursor-pointer' : 'cursor-default pointer-events-none'
                }`}
                style={{
                  left: `${xPct}%`,
                  top: `${yPct}%`,
                  width: '7.4%',
                  height: '7.4%',
                  minWidth: isLegal ? '32px' : undefined,
                  minHeight: isLegal ? '32px' : undefined,
                  zIndex,
                  transition: 'left 110ms cubic-bezier(0.22,1,0.36,1), top 110ms cubic-bezier(0.22,1,0.36,1)',
                }}
              >
                {/* Legal Move Pulse Ring */}
                {isLegal && (
                  <span
                    className="absolute inset-[-4px] rounded-full border-[2.5px] animate-token-ring pointer-events-none"
                    style={{
                      borderColor: '#0F172A',
                      boxShadow: `0 0 0 2px ${theme.ring}`,
                    }}
                  />
                )}

                {/* Tactile Pawn Disc */}
                <span
                  className={`relative block w-[78%] h-[78%] rounded-full transition-transform duration-150 ${
                    isAnimating ? 'animate-token-hop' : ''
                  }`}
                  style={{
                    transform: `scale(${isLegal ? Math.max(scale, 1.08) : scale})`,
                    background: `radial-gradient(circle at 32% 28%, #FFFFFF 0%, ${theme.primary} 38%, ${theme.dark} 100%)`,
                    boxShadow: isLegal
                      ? `0 5px 10px rgba(15,23,42,0.45), inset 0 0 0 2px #FFFFFF`
                      : `0 2px 5px rgba(15,23,42,0.35), inset 0 0 0 1.5px rgba(255,255,255,0.88)`,
                  }}
                >
                  <span className="absolute inset-[22%] rounded-full border border-white/60" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
