import React from 'react';
import { COLOR_THEMES } from '../game/ludoEngine.ts';
import type { PlayerColor } from '../game/types.ts';

interface Dice3DProps {
  value: number;
  rolling: boolean;
  canRoll: boolean;
  activeColor: PlayerColor;
  onRoll: () => void;
  size?: number;
  label?: string;
  diceSkin?: string;
}

const FACE_TRANSFORMS: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg) rotateZ(0deg)',
  2: 'rotateX(-90deg) rotateY(0deg) rotateZ(0deg)',
  3: 'rotateX(0deg) rotateY(-90deg) rotateZ(0deg)',
  4: 'rotateX(0deg) rotateY(90deg) rotateZ(0deg)',
  5: 'rotateX(90deg) rotateY(0deg) rotateZ(0deg)',
  6: 'rotateX(0deg) rotateY(180deg) rotateZ(0deg)',
};

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const DiceFacePips: React.FC<{
  num: number;
  accent: string;
  diceSkin?: string;
}> = ({ num, accent, diceSkin = 'dice_royal' }) => {
  const pips = PIP_POSITIONS[num] ?? PIP_POSITIONS[1];
  const pipSize = num === 1 ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5';

  let faceBg = 'from-white via-slate-50 to-slate-200 border-slate-300/90';
  let innerRim = 'border-white/70';
  let pipColor = num === 6 || num === 1 ? accent : '#0F172A';

  if (diceSkin === 'dice_gold') {
    faceBg = 'from-amber-200 via-amber-400 to-yellow-600 border-amber-200/90';
    innerRim = 'border-amber-100/70';
    pipColor = num === 6 || num === 1 ? '#7C2D12' : '#0F172A';
  } else if (diceSkin === 'dice_obsidian') {
    faceBg = 'from-slate-800 via-slate-900 to-slate-950 border-cyan-400/70';
    innerRim = 'border-cyan-400/35';
    pipColor = num === 6 || num === 1 ? '#38BDF8' : '#FACC15';
  }

  return (
    <div
      className={`relative w-full h-full bg-gradient-to-br ${faceBg} rounded-[13px] shadow-[inset_0_2px_4px_rgba(255,255,255,0.45),inset_0_-4px_7px_rgba(15,23,42,0.28)] border`}
    >
      <div className={`pointer-events-none absolute inset-[3px] rounded-[10px] border ${innerRim}`} />
      {pips.map(([x, y], idx) => (
        <span
          key={idx}
          className={`dice-pip absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${pipSize} shadow-[inset_0_1.5px_2.5px_rgba(0,0,0,0.45)] transition-[filter] duration-150`}
          style={{
            left: `${x}%`,
            top: `${y}%`,
            backgroundColor: pipColor,
          }}
        />
      ))}
    </div>
  );
};

export const Dice3D: React.FC<Dice3DProps> = ({
  value,
  rolling,
  canRoll,
  activeColor,
  onRoll,
  size = 58,
  label,
  diceSkin = 'dice_royal',
}) => {
  const theme = COLOR_THEMES[activeColor];
  const half = size / 2;

  return (
    <button
      type="button"
      data-no-click-sfx="true"
      onClick={onRoll}
      disabled={!canRoll || rolling}
      aria-label={canRoll ? 'Roll dice' : `Dice showing ${value}`}
      className={`group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 min-h-[66px] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
        canRoll && !rolling
          ? 'cursor-pointer active:scale-95 bg-slate-800/95 hover:bg-slate-800 shadow-lg'
          : 'cursor-default bg-slate-900/75 opacity-90'
      }`}
      style={{
        boxShadow:
          canRoll && !rolling
            ? `0 0 0 2px ${theme.primary}, 0 10px 24px -8px ${theme.primary}80`
            : '0 0 0 1px rgba(148,163,184,0.18)',
      }}
    >
      <div className="dice-scene shrink-0" style={{ width: size, height: size }}>
        <div className={`dice-shadow ${rolling ? 'rolling' : ''}`} />
        <div
          className={`dice-cube ${rolling ? 'rolling' : ''}`}
          style={{
            transform: rolling ? undefined : FACE_TRANSFORMS[value] ?? FACE_TRANSFORMS[1],
          }}
        >
          <div className="dice-face" style={{ transform: `rotateY(0deg) translateZ(${half}px)` }}>
            <DiceFacePips num={1} accent={theme.primary} diceSkin={diceSkin} />
          </div>
          <div className="dice-face" style={{ transform: `rotateX(90deg) translateZ(${half}px)` }}>
            <DiceFacePips num={2} accent={theme.primary} diceSkin={diceSkin} />
          </div>
          <div className="dice-face" style={{ transform: `rotateY(90deg) translateZ(${half}px)` }}>
            <DiceFacePips num={3} accent={theme.primary} diceSkin={diceSkin} />
          </div>
          <div className="dice-face" style={{ transform: `rotateY(-90deg) translateZ(${half}px)` }}>
            <DiceFacePips num={4} accent={theme.primary} diceSkin={diceSkin} />
          </div>
          <div className="dice-face" style={{ transform: `rotateX(-90deg) translateZ(${half}px)` }}>
            <DiceFacePips num={5} accent={theme.primary} diceSkin={diceSkin} />
          </div>
          <div className="dice-face" style={{ transform: `rotateY(180deg) translateZ(${half}px)` }}>
            <DiceFacePips num={6} accent={theme.primary} diceSkin={diceSkin} />
          </div>
        </div>
      </div>

      <div className="flex flex-col items-start text-left min-w-[78px]">
        <span
          className="text-[11px] font-bold uppercase tracking-wider"
          style={{ color: theme.ring }}
        >
          {theme.label} Turn
        </span>
        <span className="text-sm font-display font-bold text-white whitespace-nowrap">
          {rolling ? 'Rolling...' : canRoll ? 'Tap to Roll' : label || `Rolled ${value}`}
        </span>
      </div>
    </button>
  );
};
