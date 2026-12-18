import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type {
  LeaderboardEntry,
  LeaderboardTab,
  UserProfile,
  WeeklyCycleInfo,
  WeeklyLeaderboardArchive,
} from '../game/types.ts';
import { auth, db, sanitizeAvatar, sanitizeUsername } from './firebaseClient.ts';

const LEADERBOARD_KEY = 'ludo_weekly_leaderboard_v1';
const LEADERBOARD_ARCHIVE_KEY = 'ludo_weekly_leaderboard_archive_v1';

/** Fixed weekly anchor: Monday, Dec 14, 2026 00:00:00 UTC */
export const CYCLE_EPOCH_MS = Date.UTC(2026, 11, 14, 0, 0, 0);
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PLAYTIME_SEC = 604800; // 7 days max
const MAX_COINS = 100000000;

interface StoredWeeklyBoard {
  cycleId: string;
  cycleStart: number;
  cycleEnd: number;
  entries: Record<string, LeaderboardEntry>;
}

export function isCompetitivePlayer(profile: UserProfile | null | undefined): boolean {
  if (!profile) return false;
  if (profile.isAdmin === true || profile.role === 'admin' || profile.id === 'admin_master') {
    return false;
  }
  return true;
}

export function getCurrentCycleInfo(now = Date.now()): WeeklyCycleInfo {
  const rawIndex = Math.floor((now - CYCLE_EPOCH_MS) / WEEK_MS);
  const cycleNumber = Math.max(0, rawIndex);
  const cycleStart = CYCLE_EPOCH_MS + cycleNumber * WEEK_MS;
  const cycleEnd = cycleStart + WEEK_MS;
  const msRemaining = Math.max(0, cycleEnd - now);
  return {
    cycleId: `week_${cycleNumber}`,
    cycleNumber,
    cycleStart,
    cycleEnd,
    msRemaining,
  };
}

export function formatCycleCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function formatPlaytime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const remSec = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${String(remSec).padStart(2, '0')}s`;
  return `${remSec}s`;
}

function loadArchives(): WeeklyLeaderboardArchive[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_ARCHIVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveArchive(archive: WeeklyLeaderboardArchive): void {
  try {
    const existing = loadArchives().filter((a) => a.cycleId !== archive.cycleId);
    const next = [archive, ...existing].slice(0, 8);
    localStorage.setItem(LEADERBOARD_ARCHIVE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function saveBoard(board: StoredWeeklyBoard): void {
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(board));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Loads the active 7-day leaderboard board.
 * If the stored cycle has elapsed, archives it and automatically starts a fresh 7-day cycle.
 */
function loadActiveBoard(): StoredWeeklyBoard {
  const cycle = getCurrentCycleInfo();
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredWeeklyBoard;
      if (parsed && parsed.cycleId === cycle.cycleId && parsed.entries) {
        return parsed;
      }
      // Cycle rolled over -> archive previous cycle if it had real player entries
      if (parsed && parsed.cycleId && parsed.entries) {
        const prevEntries = Object.values(parsed.entries).filter(
          (e) => e && e.uid !== 'admin_master'
        );
        if (prevEntries.length > 0) {
          saveArchive({
            cycleId: parsed.cycleId,
            cycleStart: parsed.cycleStart,
            cycleEnd: parsed.cycleEnd,
            archivedAt: Date.now(),
            entries: prevEntries,
          });
        }
      }
    }
  } catch {
    // fall through to fresh board
  }

  const fresh: StoredWeeklyBoard = {
    cycleId: cycle.cycleId,
    cycleStart: cycle.cycleStart,
    cycleEnd: cycle.cycleEnd,
    entries: {},
  };
  saveBoard(fresh);
  return fresh;
}

export function getArchivedLeaderboards(): WeeklyLeaderboardArchive[] {
  return loadArchives();
}

export function getEntryMetric(entry: LeaderboardEntry, tab: LeaderboardTab): number {
  if (tab === 'coins') return Math.max(entry.coinsEarned, entry.coinsBalance);
  if (tab === 'playtime') return entry.playtimeSec;
  if (tab === 'wins') return entry.wins;
  return entry.losses;
}

export function sortLeaderboardEntries(
  entries: LeaderboardEntry[],
  tab: LeaderboardTab
): LeaderboardEntry[] {
  // Real players only, exclude admin accounts, exclude zero-activity rows for the selected tab
  const filtered = entries.filter((entry) => {
    if (!entry || !entry.uid || entry.uid === 'admin_master') return false;
    const metric = getEntryMetric(entry, tab);
    if (tab === 'coins') return metric > 0 && (entry.coinsEarned > 0 || entry.gamesPlayed > 0 || entry.playtimeSec > 0);
    return metric > 0;
  });

  return [...filtered].sort((a, b) => {
    const diff = getEntryMetric(b, tab) - getEntryMetric(a, tab);
    if (diff !== 0) return diff;
    if (b.gamesPlayed !== a.gamesPlayed) return b.gamesPlayed - a.gamesPlayed;
    return a.updatedAt - b.updatedAt;
  });
}

async function syncEntryToFirestore(entry: LeaderboardEntry): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  if (entry.uid !== user.uid) return;
  if (entry.uid === 'admin_master') return;

  const ref = doc(db, 'leaderboards', entry.cycleId, 'players', entry.uid);
  try {
    const existingSnap = await getDoc(ref);
    let coinsEarned = Math.min(MAX_COINS, Math.max(0, Math.floor(entry.coinsEarned)));
    let coinsBalance = Math.min(MAX_COINS, Math.max(0, Math.floor(entry.coinsBalance)));
    let playtimeSec = Math.min(MAX_PLAYTIME_SEC, Math.max(0, Math.floor(entry.playtimeSec)));
    let wins = Math.min(100000, Math.max(0, Math.floor(entry.wins)));
    let losses = Math.min(100000, Math.max(0, Math.floor(entry.losses)));

    if (existingSnap.exists()) {
      const prev = existingSnap.data() as Record<string, unknown>;
      coinsEarned = Math.max(coinsEarned, Math.floor(Number(prev.coinsEarned ?? 0)));
      playtimeSec = Math.max(playtimeSec, Math.floor(Number(prev.playtimeSec ?? 0)));
      wins = Math.max(wins, Math.floor(Number(prev.wins ?? 0)));
      losses = Math.max(losses, Math.floor(Number(prev.losses ?? 0)));
    }

    const gamesPlayed = wins + losses;
    const payload = {
      uid: user.uid,
      cycleId: entry.cycleId,
      username: sanitizeUsername(entry.username, 'Player'),
      avatarId: sanitizeAvatar(entry.avatarId),
      coinsEarned,
      coinsBalance,
      playtimeSec,
      wins,
      losses,
      gamesPlayed,
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
  } catch (err) {
    // Non-fatal fallback: keep local leaderboard entry working offline
    console.warn('Leaderboard cloud sync skipped:', err instanceof Error ? err.message : err);
  }
}

export function recordWeeklyActivity(
  profile: UserProfile,
  delta: {
    coinsEarned?: number;
    playtimeSec?: number;
    won?: boolean;
    lost?: boolean;
  }
): void {
  // Strictly exclude Admin accounts from competitive leaderboards
  if (!isCompetitivePlayer(profile)) return;

  const coinsDelta = Math.max(0, Math.floor(delta.coinsEarned ?? 0));
  const playtimeDelta = Math.max(0, Math.floor(delta.playtimeSec ?? 0));
  const winDelta = delta.won ? 1 : 0;
  const lossDelta = delta.lost ? 1 : 0;

  // Ignore zero-activity calls
  if (coinsDelta === 0 && playtimeDelta === 0 && winDelta === 0 && lossDelta === 0) {
    return;
  }

  const board = loadActiveBoard();
  const prev = board.entries[profile.id];
  const nextWins = Math.min(100000, (prev?.wins ?? 0) + winDelta);
  const nextLosses = Math.min(100000, (prev?.losses ?? 0) + lossDelta);
  const nextEntry: LeaderboardEntry = {
    uid: profile.id,
    playerUid: profile.playerUid,
    cycleId: board.cycleId,
    username: sanitizeUsername(profile.username, 'Player'),
    avatarId: sanitizeAvatar(profile.avatarId),
    avatarType: profile.avatarType,
    customPhotoDataUrl: profile.customPhotoDataUrl,
    frameId: profile.equippedShopItems?.frame,
    nameGlow: profile.equippedShopItems?.nameGlow,
    vipBadge: profile.equippedShopItems?.vipBadge,
    coinsEarned: Math.min(MAX_COINS, (prev?.coinsEarned ?? 0) + coinsDelta),
    coinsBalance: Math.min(MAX_COINS, Math.max(0, Math.floor(profile.coins))),
    playtimeSec: Math.min(MAX_PLAYTIME_SEC, (prev?.playtimeSec ?? 0) + playtimeDelta),
    wins: nextWins,
    losses: nextLosses,
    gamesPlayed: nextWins + nextLosses,
    updatedAt: Date.now(),
  };

  board.entries[profile.id] = nextEntry;
  saveBoard(board);

  void syncEntryToFirestore(nextEntry);
}

/**
 * Syncs display name / avatar updates for an already-ranked player in the current cycle.
 */
export function syncLeaderboardProfileMeta(profile: UserProfile): void {
  if (!isCompetitivePlayer(profile)) return;
  const board = loadActiveBoard();
  const existing = board.entries[profile.id];
  if (!existing) return;

  const updated: LeaderboardEntry = {
    ...existing,
    playerUid: profile.playerUid,
    username: sanitizeUsername(profile.username, 'Player'),
    avatarId: sanitizeAvatar(profile.avatarId),
    avatarType: profile.avatarType,
    customPhotoDataUrl: profile.customPhotoDataUrl,
    frameId: profile.equippedShopItems?.frame,
    nameGlow: profile.equippedShopItems?.nameGlow,
    vipBadge: profile.equippedShopItems?.vipBadge,
    coinsBalance: Math.min(MAX_COINS, Math.max(0, Math.floor(profile.coins))),
    updatedAt: Date.now(),
  };
  board.entries[profile.id] = updated;
  saveBoard(board);

  void syncEntryToFirestore(updated);
}

export function getLocalWeeklyLeaderboard(tab: LeaderboardTab): LeaderboardEntry[] {
  const board = loadActiveBoard();
  return sortLeaderboardEntries(Object.values(board.entries), tab);
}

/**
 * Fetches real players for the current 7-day cycle from Firestore (when verified & signed in)
 * and merges with local real-player entries. Zero fake/bot entries. Zero emails.
 */
export async function fetchWeeklyLeaderboard(tab: LeaderboardTab): Promise<{
  entries: LeaderboardEntry[];
  cycle: WeeklyCycleInfo;
  source: 'cloud_merged' | 'local';
}> {
  const cycle = getCurrentCycleInfo();
  const board = loadActiveBoard();
  const byUid = new Map<string, LeaderboardEntry>();

  for (const entry of Object.values(board.entries)) {
    if (entry.uid && entry.uid !== 'admin_master') {
      byUid.set(entry.uid, entry);
    }
  }

  let source: 'cloud_merged' | 'local' = 'local';
  const user = auth.currentUser;
  if (user && user.emailVerified) {
    try {
      const orderField =
        tab === 'coins'
          ? 'coinsBalance'
          : tab === 'playtime'
            ? 'playtimeSec'
            : tab === 'wins'
              ? 'wins'
              : 'losses';
      const q = query(
        collection(db, 'leaderboards', cycle.cycleId, 'players'),
        where('cycleId', '==', cycle.cycleId),
        orderBy(orderField, 'desc'),
        limit(50)
      );
      const snaps = await getDocs(q);
      for (const snap of snaps.docs) {
        const d = snap.data() as Record<string, unknown>;
        const uid = String(d.uid ?? snap.id);
        if (!uid || uid === 'admin_master') continue;
        const ts = d.updatedAt as Timestamp | undefined;
        const localMatch = byUid.get(uid);
        const cloudEntry: LeaderboardEntry = {
          uid,
          playerUid: localMatch?.playerUid,
          cycleId: cycle.cycleId,
          username: sanitizeUsername(String(d.username ?? 'Player'), 'Player'),
          avatarId: sanitizeAvatar(String(d.avatarId ?? 'crown')),
          avatarType: localMatch?.avatarType,
          customPhotoDataUrl: localMatch?.customPhotoDataUrl,
          frameId: localMatch?.frameId,
          nameGlow: localMatch?.nameGlow,
          vipBadge: localMatch?.vipBadge,
          coinsEarned: Math.max(
            Math.floor(Number(d.coinsEarned ?? 0)),
            localMatch?.coinsEarned ?? 0
          ),
          coinsBalance: Math.max(
            Math.floor(Number(d.coinsBalance ?? 0)),
            localMatch?.coinsBalance ?? 0
          ),
          playtimeSec: Math.max(
            Math.floor(Number(d.playtimeSec ?? 0)),
            localMatch?.playtimeSec ?? 0
          ),
          wins: Math.max(Math.floor(Number(d.wins ?? 0)), localMatch?.wins ?? 0),
          losses: Math.max(Math.floor(Number(d.losses ?? 0)), localMatch?.losses ?? 0),
          gamesPlayed: 0,
          updatedAt: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
        cloudEntry.gamesPlayed = cloudEntry.wins + cloudEntry.losses;
        byUid.set(uid, cloudEntry);
      }
      source = 'cloud_merged';
    } catch (err) {
      console.warn(
        'Cloud leaderboard fetch unavailable, using local real-player board:',
        err instanceof Error ? err.message : err
      );
    }
  }

  return {
    entries: sortLeaderboardEntries(Array.from(byUid.values()), tab),
    cycle,
    source,
  };
}
