export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export type GameMode = 'pass_play' | 'vs_bot' | 'online';

export type AppGameMode = 'online' | 'team' | 'friends' | 'computer' | 'pass_n_play';

export type BotDifficulty = 'easy' | 'normal';

export type TurnPhase = 'WAIT_ROLL' | 'ROLLING' | 'WAIT_MOVE' | 'ANIMATING' | 'GAME_OVER';

export type TeamId = 'A' | 'B';

export type BoardThemeId = 'classic' | 'royal' | 'emerald';

export type AvatarType = 'preset' | 'custom';

export interface EquippedShopItems {
  frame?: string;
  banner?: string;
  nameGlow?: boolean;
  vipBadge?: boolean;
  diceSkin?: string;
  boardTheme?: BoardThemeId;
}

export interface Token {
  id: number;
  color: PlayerColor;
  /**
   * -1 = in yard
   * 0..50 = outer main track steps from color's start square
   * 51..55 = color's private home stretch
   * 56 = finished inside center goal
   */
  progress: number;
}

export interface PlayerSeat {
  color: PlayerColor;
  name: string;
  playerUid?: string;
  avatarId: string;
  avatarType?: AvatarType;
  customPhotoDataUrl?: string;
  frameId?: string;
  nameGlow?: boolean;
  vipBadge?: boolean;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  team?: TeamId;
  sessionId?: string;
  connected?: boolean;
  finishedRank?: number;
  captures: number;
  sixesRolled: number;
}

export interface GameEventLog {
  type: 'roll' | 'move' | 'capture' | 'home' | 'three_sixes' | 'no_move' | 'win';
  message: string;
  color: PlayerColor;
  captureSquare?: { row: number; col: number };
  timestamp: number;
}

export interface LudoGameState {
  id: string;
  mode: GameMode;
  appMode?: AppGameMode;
  teamMode: boolean;
  seats: PlayerSeat[];
  tokens: Record<PlayerColor, Token[]>;
  currentTurnIndex: number;
  phase: TurnPhase;
  diceValue: number;
  consecutiveSixes: number;
  legalTokenIds: number[];
  /** Which token color the current player controls (differs in 2v2 if player already finished) */
  activeControlColor: PlayerColor;
  winners: PlayerColor[];
  winningTeam?: TeamId;
  lastEvent?: GameEventLog;
  turnNumber: number;
  entryStake?: number;
  isTournament?: boolean;
  tournamentRound?: 1 | 2;
}

export interface MoveResult {
  nextState: LudoGameState;
  stepsPath: Array<{ row: number; col: number }>;
  capturedTokens: Array<{ color: PlayerColor; id: number; square: { row: number; col: number } }>;
  reachedHome: boolean;
  landedSafeTile?: boolean;
  bonusRoll: boolean;
  gameEnded: boolean;
}

export interface ReactionPayload {
  id: string;
  color: PlayerColor;
  senderName: string;
  text: string;
  emoji: string;
  timestamp: number;
}

export interface CoinLedgerEntry {
  id: string;
  title: string;
  amount: number;
  balanceAfter: number;
  type: 'reward' | 'entry' | 'bonus' | 'shop';
  timestamp: number;
}

export interface MatchHistoryItem {
  id: string;
  mode: GameMode;
  result: 'win' | 'loss';
  rank: number;
  playerCount: number;
  coinsEarned: number;
  xpEarned: number;
  playedAt: number;
}

export interface UserProfile {
  id: string;
  /** Public numeric/custom lookup UID (8XXXXXXX for players, default 11118 for Admin). */
  playerUid: string;
  username: string;
  email?: string;
  authProvider?: 'google' | 'email' | 'guest' | 'username' | 'admin';
  role?: 'player' | 'admin';
  isAdmin?: boolean;
  unlimitedCoins?: boolean;
  isGuest: boolean;
  avatarId: string;
  avatarType: AvatarType;
  customPhotoDataUrl?: string;
  customBannerDataUrl?: string;
  customBannerUrl?: string;
  unlockedShopItems: string[];
  equippedShopItems: EquippedShopItems;
  wins: number;
  losses: number;
  gamesPlayed: number;
  coins: number;
  xp: number;
  dailyStreak: number;
  dailyBonusClaimedAt?: number;
  activeBoardTheme?: BoardThemeId;
  ownedThemes?: BoardThemeId[];
  ledger?: CoinLedgerEntry[];
  history: MatchHistoryItem[];
}

export interface RoomMember {
  sessionId: string;
  playerUid?: string;
  name: string;
  avatarId: string;
  avatarType?: AvatarType;
  customPhotoDataUrl?: string;
  frameId?: string;
  nameGlow?: boolean;
  vipBadge?: boolean;
  seatColor: PlayerColor;
  connected: boolean;
  isHost: boolean;
  ready: boolean;
  micMuted: boolean;
  voiceReady: boolean;
}

export interface OnlineRoomSnapshot {
  code: string;
  roomKind?: 'online' | 'team' | 'friends';
  hostSessionId: string;
  status: 'lobby' | 'playing' | 'finished';
  maxPlayers: 2 | 3 | 4;
  teamMode: boolean;
  botFill: boolean;
  botDifficulty: BotDifficulty;
  entryStake: number;
  members: RoomMember[];
  gameState: LudoGameState | null;
}

export type LeaderboardTab = 'coins' | 'playtime' | 'wins' | 'losses';

export interface LeaderboardEntry {
  uid: string;
  playerUid?: string;
  cycleId: string;
  username: string;
  avatarId: string;
  avatarType?: AvatarType;
  customPhotoDataUrl?: string;
  frameId?: string;
  nameGlow?: boolean;
  vipBadge?: boolean;
  coinsEarned: number;
  coinsBalance: number;
  playtimeSec: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
  updatedAt: number;
}

/** Strictly non-PII public profile record indexed by playerUid for UID Search. */
export interface PublicPlayerDirectoryRecord {
  playerUid: string;
  ownerId: string;
  username: string;
  avatarId: string;
  avatarType?: AvatarType;
  customPhotoDataUrl?: string;
  frameId: string;
  bannerId: string;
  customBannerDataUrl?: string;
  customBannerUrl?: string;
  nameGlow: boolean;
  vipBadge: boolean;
  role: 'player' | 'admin';
  cycleId: string;
  weeklyCoins: number;
  weeklyPlaytimeSec: number;
  weeklyWins: number;
  weeklyLosses: number;
  updatedAt: number;
}

export interface WeeklyCycleInfo {
  cycleId: string;
  cycleNumber: number;
  cycleStart: number;
  cycleEnd: number;
  msRemaining: number;
}

export interface WeeklyLeaderboardArchive {
  cycleId: string;
  cycleStart: number;
  cycleEnd: number;
  archivedAt: number;
  entries: LeaderboardEntry[];
}

export type MailboxGiftType = 'coins' | 'cosmetic';

export type MailboxCosmeticSlot = 'frame' | 'banner' | 'diceSkin' | 'boardTheme' | 'avatar' | 'custom_photo';

export type MailboxSenderRole = 'admin' | 'vip' | 'player';

export interface MailboxGiftItem {
  id: string;
  recipientUid: string;
  senderName: string;
  senderUid: string;
  senderAvatar?: string;
  senderAvatarType?: AvatarType;
  senderCustomPhotoDataUrl?: string;
  senderRing?: string;
  senderBanner?: string;
  senderCustomBannerDataUrl?: string;
  senderCustomBannerUrl?: string;
  senderNameGlow?: boolean;
  senderVipBadge?: boolean;
  senderRole?: MailboxSenderRole;
  type: MailboxGiftType;
  coinAmount?: number;
  cosmeticItemId?: string;
  cosmeticSlot?: MailboxCosmeticSlot;
  cosmeticName?: string;
  note?: string;
  createdAt: number;
  claimed: boolean;
  claimedAt?: number;
}
