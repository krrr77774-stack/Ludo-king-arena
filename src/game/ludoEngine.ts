import type {
  BotDifficulty,
  GameMode,
  LudoGameState,
  MoveResult,
  PlayerColor,
  PlayerSeat,
  TeamId,
  Token,
} from './types.ts';

export const ALL_COLORS: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];

export const COLOR_THEMES: Record<
  PlayerColor,
  {
    label: string;
    primary: string;
    dark: string;
    light: string;
    ring: string;
    text: string;
  }
> = {
  red: {
    label: 'Red',
    primary: '#E11D48',
    dark: '#9F1239',
    light: '#FFE4E6',
    ring: '#FB7185',
    text: '#FFF1F2',
  },
  green: {
    label: 'Green',
    primary: '#16A34A',
    dark: '#166534',
    light: '#DCFCE7',
    ring: '#4ADE80',
    text: '#F0FDF4',
  },
  yellow: {
    label: 'Yellow',
    primary: '#EAB308',
    dark: '#A16207',
    light: '#FEF9C3',
    ring: '#FACC15',
    text: '#FEFCE8',
  },
  blue: {
    label: 'Blue',
    primary: '#2563EB',
    dark: '#1E40AF',
    light: '#DBEAFE',
    ring: '#60A5FA',
    text: '#EFF6FF',
  },
};

/**
 * Clockwise 52-square outer track coordinates on a 15x15 grid (row 0..14, col 0..14).
 */
export const MAIN_TRACK_COORDS: Array<{ row: number; col: number }> = [
  // 0..4: Red exit row going right
  { row: 6, col: 1 }, // 0: Red Start (SAFE)
  { row: 6, col: 2 },
  { row: 6, col: 3 },
  { row: 6, col: 4 },
  { row: 6, col: 5 },
  // 5..10: Top-left column going up
  { row: 5, col: 6 },
  { row: 4, col: 6 },
  { row: 3, col: 6 },
  { row: 2, col: 6 }, // 8: Star (SAFE)
  { row: 1, col: 6 },
  { row: 0, col: 6 },
  // 11..12: Top turn going right
  { row: 0, col: 7 },
  { row: 0, col: 8 },
  // 13..17: Top-right column going down
  { row: 1, col: 8 }, // 13: Green Start (SAFE)
  { row: 2, col: 8 },
  { row: 3, col: 8 },
  { row: 4, col: 8 },
  { row: 5, col: 8 },
  // 18..23: Right upper row going right
  { row: 6, col: 9 },
  { row: 6, col: 10 },
  { row: 6, col: 11 },
  { row: 6, col: 12 }, // 21: Star (SAFE)
  { row: 6, col: 13 },
  { row: 6, col: 14 },
  // 24..25: Right turn going down
  { row: 7, col: 14 },
  { row: 8, col: 14 },
  // 26..30: Right lower row going left
  { row: 8, col: 13 }, // 26: Yellow Start (SAFE)
  { row: 8, col: 12 },
  { row: 8, col: 11 },
  { row: 8, col: 10 },
  { row: 8, col: 9 },
  // 31..36: Bottom-right column going down
  { row: 9, col: 8 },
  { row: 10, col: 8 },
  { row: 11, col: 8 },
  { row: 12, col: 8 }, // 34: Star (SAFE)
  { row: 13, col: 8 },
  { row: 14, col: 8 },
  // 37..38: Bottom turn going left
  { row: 14, col: 7 },
  { row: 14, col: 6 },
  // 39..43: Bottom-left column going up
  { row: 13, col: 6 }, // 39: Blue Start (SAFE)
  { row: 12, col: 6 },
  { row: 11, col: 6 },
  { row: 10, col: 6 },
  { row: 9, col: 6 },
  // 44..49: Left lower row going left
  { row: 8, col: 5 },
  { row: 8, col: 4 },
  { row: 8, col: 3 },
  { row: 8, col: 2 }, // 47: Star (SAFE)
  { row: 8, col: 1 },
  { row: 8, col: 0 },
  // 50..51: Left turn going up
  { row: 7, col: 0 },
  { row: 6, col: 0 },
];

export const START_TRACK_INDEX: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);

export const HOME_STRETCH_COORDS: Record<PlayerColor, Array<{ row: number; col: number }>> = {
  red: [
    { row: 7, col: 1 },
    { row: 7, col: 2 },
    { row: 7, col: 3 },
    { row: 7, col: 4 },
    { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 },
    { row: 2, col: 7 },
    { row: 3, col: 7 },
    { row: 4, col: 7 },
    { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 },
    { row: 7, col: 12 },
    { row: 7, col: 11 },
    { row: 7, col: 10 },
    { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 },
    { row: 12, col: 7 },
    { row: 11, col: 7 },
    { row: 10, col: 7 },
    { row: 9, col: 7 },
  ],
};

export const HOME_GOAL_COORDS: Record<PlayerColor, { row: number; col: number }> = {
  red: { row: 7, col: 6.35 },
  green: { row: 6.35, col: 7 },
  yellow: { row: 7, col: 7.65 },
  blue: { row: 7.65, col: 7 },
};

export const YARD_SLOT_COORDS: Record<PlayerColor, Array<{ row: number; col: number }>> = {
  red: [
    { row: 1.65, col: 1.65 },
    { row: 1.65, col: 3.35 },
    { row: 3.35, col: 1.65 },
    { row: 3.35, col: 3.35 },
  ],
  green: [
    { row: 1.65, col: 10.65 },
    { row: 1.65, col: 12.35 },
    { row: 3.35, col: 10.65 },
    { row: 3.35, col: 12.35 },
  ],
  yellow: [
    { row: 10.65, col: 10.65 },
    { row: 10.65, col: 12.35 },
    { row: 12.35, col: 10.65 },
    { row: 12.35, col: 12.35 },
  ],
  blue: [
    { row: 10.65, col: 1.65 },
    { row: 10.65, col: 3.35 },
    { row: 12.35, col: 1.65 },
    { row: 12.35, col: 3.35 },
  ],
};

export function getTeamForColor(color: PlayerColor): TeamId {
  return color === 'red' || color === 'yellow' ? 'A' : 'B';
}

export function getPartnerColor(color: PlayerColor): PlayerColor {
  switch (color) {
    case 'red':
      return 'yellow';
    case 'yellow':
      return 'red';
    case 'green':
      return 'blue';
    case 'blue':
      return 'green';
  }
}

export function getTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (START_TRACK_INDEX[color] + progress) % 52;
}

export function getTokenCoord(token: Token): { row: number; col: number } {
  if (token.progress < 0) {
    return YARD_SLOT_COORDS[token.color][token.id];
  }
  if (token.progress <= 50) {
    const idx = getTrackIndex(token.color, token.progress)!;
    return MAIN_TRACK_COORDS[idx];
  }
  if (token.progress <= 55) {
    return HOME_STRETCH_COORDS[token.color][token.progress - 51];
  }
  return HOME_GOAL_COORDS[token.color];
}

export function getSeatOrderForCount(count: 2 | 3 | 4): PlayerColor[] {
  if (count === 2) return ['red', 'yellow'];
  if (count === 3) return ['red', 'green', 'yellow'];
  return ['red', 'green', 'yellow', 'blue'];
}

export function createInitialGameState(params: {
  id: string;
  mode: GameMode;
  teamMode: boolean;
  seats: Array<Omit<PlayerSeat, 'captures' | 'sixesRolled'>>;
}): LudoGameState {
  const tokens: Record<PlayerColor, Token[]> = {
    red: [],
    green: [],
    yellow: [],
    blue: [],
  };

  const fullSeats: PlayerSeat[] = params.seats.map((seat) => {
    tokens[seat.color] = [0, 1, 2, 3].map((id) => ({
      id,
      color: seat.color,
      progress: -1,
    }));
    return {
      ...seat,
      team: params.teamMode ? getTeamForColor(seat.color) : undefined,
      captures: 0,
      sixesRolled: 0,
    };
  });

  return {
    id: params.id,
    mode: params.mode,
    teamMode: params.teamMode,
    seats: fullSeats,
    tokens,
    currentTurnIndex: 0,
    phase: 'WAIT_ROLL',
    diceValue: 6,
    consecutiveSixes: 0,
    legalTokenIds: [],
    activeControlColor: fullSeats[0].color,
    winners: [],
    turnNumber: 1,
  };
}

export function isColorFinished(tokens: Record<PlayerColor, Token[]>, color: PlayerColor): boolean {
  const list = tokens[color];
  return list.length === 4 && list.every((t) => t.progress === 56);
}

export function resolveControlColor(state: LudoGameState, seatIndex: number): PlayerColor {
  const seat = state.seats[seatIndex];
  if (!isColorFinished(state.tokens, seat.color)) {
    return seat.color;
  }
  if (state.teamMode) {
    const partner = getPartnerColor(seat.color);
    if (!isColorFinished(state.tokens, partner)) {
      return partner;
    }
  }
  return seat.color;
}

export function getLegalTokenIds(
  tokens: Record<PlayerColor, Token[]>,
  controlColor: PlayerColor,
  diceValue: number
): number[] {
  const list = tokens[controlColor] || [];
  const legal: number[] = [];
  for (const token of list) {
    if (token.progress === 56) continue;
    if (token.progress === -1) {
      if (diceValue === 6) {
        legal.push(token.id);
      }
      continue;
    }
    if (token.progress + diceValue <= 56) {
      legal.push(token.id);
    }
  }
  return legal;
}

export function rollDiceValue(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export function findNextActiveTurnIndex(state: LudoGameState, fromIndex: number): number {
  const total = state.seats.length;
  for (let offset = 1; offset <= total; offset++) {
    const idx = (fromIndex + offset) % total;
    const seat = state.seats[idx];
    if (!isColorFinished(state.tokens, seat.color)) {
      return idx;
    }
    if (state.teamMode) {
      const partner = getPartnerColor(seat.color);
      if (!isColorFinished(state.tokens, partner)) {
        return idx;
      }
    }
  }
  return fromIndex;
}

export function checkGameEnded(state: LudoGameState): { ended: boolean; winningTeam?: TeamId } {
  if (state.teamMode) {
    const teamADone =
      isColorFinished(state.tokens, 'red') && isColorFinished(state.tokens, 'yellow');
    const teamBDone =
      isColorFinished(state.tokens, 'green') && isColorFinished(state.tokens, 'blue');
    if (teamADone) return { ended: true, winningTeam: 'A' };
    if (teamBDone) return { ended: true, winningTeam: 'B' };
    return { ended: false };
  }

  const activeCount = state.seats.length;
  const requiredWinners = activeCount <= 2 ? 1 : activeCount - 1;
  if (state.winners.length >= requiredWinners) {
    return { ended: true };
  }
  return { ended: false };
}

export function applyDiceRoll(state: LudoGameState, rolledValue: number): {
  nextState: LudoGameState;
  outcome: 'legal_moves' | 'no_moves' | 'three_sixes';
} {
  const currentSeat = state.seats[state.currentTurnIndex];
  const controlColor = resolveControlColor(state, state.currentTurnIndex);
  const newConsecutiveSixes = rolledValue === 6 ? state.consecutiveSixes + 1 : 0;

  const updatedSeats = state.seats.map((s, idx) =>
    idx === state.currentTurnIndex
      ? { ...s, sixesRolled: s.sixesRolled + (rolledValue === 6 ? 1 : 0) }
      : s
  );

  // Rule: Three consecutive 6s forfeit turn immediately
  if (newConsecutiveSixes >= 3) {
    const nextIdx = findNextActiveTurnIndex(state, state.currentTurnIndex);
    const nextControl = resolveControlColor(state, nextIdx);
    return {
      outcome: 'three_sixes',
      nextState: {
        ...state,
        seats: updatedSeats,
        diceValue: 6,
        consecutiveSixes: 0,
        legalTokenIds: [],
        currentTurnIndex: nextIdx,
        activeControlColor: nextControl,
        phase: 'WAIT_ROLL',
        turnNumber: state.turnNumber + 1,
        lastEvent: {
          type: 'three_sixes',
          color: currentSeat.color,
          message: `${currentSeat.name} rolled three 6s! Turn forfeited`,
          timestamp: Date.now(),
        },
      },
    };
  }

  const legalIds = getLegalTokenIds(state.tokens, controlColor, rolledValue);
  if (legalIds.length === 0) {
    const nextIdx = findNextActiveTurnIndex(state, state.currentTurnIndex);
    const nextControl = resolveControlColor(state, nextIdx);
    return {
      outcome: 'no_moves',
      nextState: {
        ...state,
        seats: updatedSeats,
        diceValue: rolledValue,
        consecutiveSixes: 0,
        legalTokenIds: [],
        currentTurnIndex: nextIdx,
        activeControlColor: nextControl,
        phase: 'WAIT_ROLL',
        turnNumber: state.turnNumber + 1,
        lastEvent: {
          type: 'no_move',
          color: currentSeat.color,
          message: `${currentSeat.name} rolled ${rolledValue} · No legal moves`,
          timestamp: Date.now(),
        },
      },
    };
  }

  return {
    outcome: 'legal_moves',
    nextState: {
      ...state,
      seats: updatedSeats,
      diceValue: rolledValue,
      consecutiveSixes: newConsecutiveSixes,
      legalTokenIds: legalIds,
      activeControlColor: controlColor,
      phase: 'WAIT_MOVE',
      lastEvent: {
        type: 'roll',
        color: currentSeat.color,
        message: `${currentSeat.name} rolled a ${rolledValue}`,
        timestamp: Date.now(),
      },
    },
  };
}

export function applyTokenMove(state: LudoGameState, tokenId: number): MoveResult {
  const currentSeat = state.seats[state.currentTurnIndex];
  const controlColor = state.activeControlColor;
  const dice = state.diceValue;

  const clonedTokens: Record<PlayerColor, Token[]> = {
    red: state.tokens.red.map((t) => ({ ...t })),
    green: state.tokens.green.map((t) => ({ ...t })),
    yellow: state.tokens.yellow.map((t) => ({ ...t })),
    blue: state.tokens.blue.map((t) => ({ ...t })),
  };

  const targetToken = clonedTokens[controlColor].find((t) => t.id === tokenId);
  if (!targetToken) {
    throw new Error(`Invalid token ${tokenId} for ${controlColor}`);
  }

  const oldProgress = targetToken.progress;
  const newProgress = oldProgress === -1 ? 0 : oldProgress + dice;

  // Build step-by-step animation path
  const stepsPath: Array<{ row: number; col: number }> = [];
  if (oldProgress === -1) {
    stepsPath.push(getTokenCoord({ ...targetToken, progress: 0 }));
  } else {
    for (let p = oldProgress + 1; p <= newProgress; p++) {
      stepsPath.push(getTokenCoord({ ...targetToken, progress: p }));
    }
  }

  targetToken.progress = newProgress;

  // Check captures on main track (0..50) if destination is NOT a safe square
  const capturedTokens: Array<{
    color: PlayerColor;
    id: number;
    square: { row: number; col: number };
  }> = [];

  let landedSafeTile = false;
  if (newProgress >= 0 && newProgress <= 50) {
    const destTrackIdx = getTrackIndex(controlColor, newProgress)!;
    if (SAFE_TRACK_INDICES.has(destTrackIdx)) {
      landedSafeTile = true;
    } else {
      const destCoord = MAIN_TRACK_COORDS[destTrackIdx];
      for (const seat of state.seats) {
        if (seat.color === controlColor) continue;
        if (state.teamMode && getTeamForColor(seat.color) === getTeamForColor(controlColor)) {
          continue;
        }
        for (const oppToken of clonedTokens[seat.color]) {
          if (oppToken.progress >= 0 && oppToken.progress <= 50) {
            const oppIdx = getTrackIndex(seat.color, oppToken.progress);
            if (oppIdx === destTrackIdx) {
              oppToken.progress = -1;
              capturedTokens.push({
                color: seat.color,
                id: oppToken.id,
                square: destCoord,
              });
            }
          }
        }
      }
    }
  }

  const reachedHome = newProgress === 56;
  const updatedWinners = [...state.winners];
  let updatedSeats = state.seats.map((s, idx) =>
    idx === state.currentTurnIndex
      ? { ...s, captures: s.captures + capturedTokens.length }
      : { ...s }
  );

  if (isColorFinished(clonedTokens, controlColor) && !updatedWinners.includes(controlColor)) {
    updatedWinners.push(controlColor);
    const rank = updatedWinners.length;
    updatedSeats = updatedSeats.map((s) =>
      s.color === controlColor ? { ...s, finishedRank: rank } : s
    );
  }

  const intermediateState: LudoGameState = {
    ...state,
    seats: updatedSeats,
    tokens: clonedTokens,
    winners: updatedWinners,
  };

  const endCheck = checkGameEnded(intermediateState);
  if (endCheck.ended) {
    // Assign remaining ranks by progress so Victory Podium is always complete
    const unranked = updatedSeats
      .filter((s) => !s.finishedRank)
      .sort((a, b) => {
        const sumA = clonedTokens[a.color].reduce((acc, t) => acc + Math.max(0, t.progress), 0);
        const sumB = clonedTokens[b.color].reduce((acc, t) => acc + Math.max(0, t.progress), 0);
        return sumB - sumA;
      });
    let nextRank = updatedWinners.length + 1;
    const finalSeats = updatedSeats.map((s) => {
      if (s.finishedRank) return s;
      const idx = unranked.findIndex((u) => u.color === s.color);
      return { ...s, finishedRank: nextRank + idx };
    });

    const winLabel = endCheck.winningTeam
      ? `Team ${endCheck.winningTeam} wins the match!`
      : `${currentSeat.name} wins the match!`;

    return {
      stepsPath,
      capturedTokens,
      reachedHome,
      landedSafeTile,
      bonusRoll: false,
      gameEnded: true,
      nextState: {
        ...intermediateState,
        seats: finalSeats,
        legalTokenIds: [],
        phase: 'GAME_OVER',
        winningTeam: endCheck.winningTeam,
        lastEvent: {
          type: 'win',
          color: currentSeat.color,
          message: winLabel,
          timestamp: Date.now(),
        },
      },
    };
  }

  const bonusRoll = dice === 6 || capturedTokens.length > 0 || reachedHome;
  const nextIdx = bonusRoll
    ? state.currentTurnIndex
    : findNextActiveTurnIndex(intermediateState, state.currentTurnIndex);

  // If the current player JUST finished all 4 tokens in non-team mode, bonus roll passes cleanly
  const actualIdx =
    !state.teamMode && isColorFinished(clonedTokens, currentSeat.color)
      ? findNextActiveTurnIndex(intermediateState, state.currentTurnIndex)
      : nextIdx;

  const actualBonus = actualIdx === state.currentTurnIndex && bonusRoll;
  const nextControl = resolveControlColor(intermediateState, actualIdx);

  let eventType: 'move' | 'capture' | 'home' = 'move';
  let eventMsg = `${currentSeat.name} moved ${dice} ${dice === 1 ? 'space' : 'spaces'}`;
  if (capturedTokens.length > 0) {
    eventType = 'capture';
    eventMsg = `${currentSeat.name} captured ${capturedTokens[0].color.toUpperCase()}! Bonus roll`;
  } else if (reachedHome) {
    eventType = 'home';
    eventMsg = `${currentSeat.name} reached Home! Bonus roll`;
  } else if (oldProgress === -1) {
    eventMsg = `${currentSeat.name} entered the board · Roll again`;
  } else if (actualBonus && dice === 6) {
    eventMsg = `${currentSeat.name} rolled 6 · Bonus roll`;
  }

  return {
    stepsPath,
    capturedTokens,
    reachedHome,
    landedSafeTile,
    bonusRoll: actualBonus,
    gameEnded: false,
    nextState: {
      ...intermediateState,
      seats: updatedSeats,
      currentTurnIndex: actualIdx,
      activeControlColor: nextControl,
      consecutiveSixes: actualBonus ? state.consecutiveSixes : 0,
      legalTokenIds: [],
      phase: 'WAIT_ROLL',
      turnNumber: actualBonus ? state.turnNumber : state.turnNumber + 1,
      lastEvent: {
        type: eventType,
        color: currentSeat.color,
        message: eventMsg,
        captureSquare: capturedTokens[0]?.square,
        timestamp: Date.now(),
      },
    },
  };
}

/**
 * Smart AI Bot move selector for Easy and Normal difficulty.
 */
export function chooseBotTokenMove(
  state: LudoGameState,
  difficulty: BotDifficulty = 'normal'
): number {
  const legalIds = state.legalTokenIds;
  if (legalIds.length <= 1) return legalIds[0];

  const controlColor = state.activeControlColor;
  const dice = state.diceValue;
  const myTokens = state.tokens[controlColor];

  if (difficulty === 'easy') {
    // Easy bot mostly picks randomly, with a mild nudge to exit yard on 6 or capture
    const scored = legalIds.map((id) => {
      const token = myTokens.find((t) => t.id === id)!;
      let score = Math.random() * 50;
      if (token.progress === -1 && dice === 6) score += 25;
      if (token.progress + dice === 56) score += 30;
      return { id, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0].id;
  }

  // Normal bot: tactical evaluation
  const opponentTrackPositions: Array<{ trackIdx: number; progress: number }> = [];
  for (const seat of state.seats) {
    if (seat.color === controlColor) continue;
    if (state.teamMode && getTeamForColor(seat.color) === getTeamForColor(controlColor)) continue;
    for (const opp of state.tokens[seat.color]) {
      if (opp.progress >= 0 && opp.progress <= 50) {
        opponentTrackPositions.push({
          trackIdx: getTrackIndex(seat.color, opp.progress)!,
          progress: opp.progress,
        });
      }
    }
  }

  const isThreatened = (trackIdx: number): boolean => {
    if (SAFE_TRACK_INDICES.has(trackIdx)) return false;
    return opponentTrackPositions.some((opp) => {
      const diff = (trackIdx - opp.trackIdx + 52) % 52;
      return diff >= 1 && diff <= 6;
    });
  };

  let bestId = legalIds[0];
  let bestScore = -Infinity;

  for (const id of legalIds) {
    const token = myTokens.find((t) => t.id === id)!;
    const oldProg = token.progress;
    const newProg = oldProg === -1 ? 0 : oldProg + dice;
    let score = 0;

    // 1. Exiting yard
    if (oldProg === -1) {
      score += 75;
    }

    // 2. Reaching Home Goal
    if (newProg === 56) {
      score += 130;
    }

    // 3. Entering safe private home stretch
    if (oldProg <= 50 && newProg >= 51 && newProg < 56) {
      score += 85;
    }

    // 4. Main track capture & safety evaluation
    if (newProg >= 0 && newProg <= 50) {
      const destTrackIdx = getTrackIndex(controlColor, newProg)!;
      const isSafeDest = SAFE_TRACK_INDICES.has(destTrackIdx);

      // Capture bonus
      if (!isSafeDest) {
        const captures = opponentTrackPositions.filter((opp) => opp.trackIdx === destTrackIdx);
        if (captures.length > 0) {
          const maxOppProg = Math.max(...captures.map((c) => c.progress));
          score += 150 + maxOppProg * 1.4;
        }
      }

      if (isSafeDest) {
        score += 48;
      } else if (isThreatened(destTrackIdx)) {
        // Risky landing spot: higher penalty if our token already has high progress
        score -= 36 + newProg * 0.45;
      }
    }

    // 5. Escaping immediate danger
    if (oldProg >= 0 && oldProg <= 50) {
      const oldTrackIdx = getTrackIndex(controlColor, oldProg)!;
      if (isThreatened(oldTrackIdx)) {
        score += 45 + oldProg * 0.4;
      }
      // Prefer moving off a safe square less than moving an exposed token
      if (SAFE_TRACK_INDICES.has(oldTrackIdx) && newProg <= 50) {
        score -= 10;
      }
    }

    // 6. Small tie-breaker favoring further tokens + slight jitter
    score += Math.max(0, newProg) * 0.35 + Math.random() * 4;

    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  return bestId;
}
