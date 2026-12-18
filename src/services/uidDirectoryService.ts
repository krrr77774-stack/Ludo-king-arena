import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { PublicPlayerDirectoryRecord, UserProfile } from '../game/types.ts';
import { normalizeBannerId, normalizeFrameId, sanitizeBannerUrl } from '../game/shopCatalog.ts';
import { auth, db, sanitizeAvatar, sanitizeUsername } from './firebaseClient.ts';
import { getCurrentCycleInfo } from './leaderboardService.ts';

const UID_DIRECTORY_KEY = 'ludo_uid_directory_v1';

function loadLocalDirectory(): Record<string, PublicPlayerDirectoryRecord> {
  try {
    const raw = localStorage.getItem(UID_DIRECTORY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalDirectory(dir: Record<string, PublicPlayerDirectoryRecord>): void {
  try {
    localStorage.setItem(UID_DIRECTORY_KEY, JSON.stringify(dir));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeKey(uid: string): string {
  return uid.trim().toUpperCase();
}

export function isLocalDirectoryUidTaken(candidateUid: string, excludeOwnerId?: string): boolean {
  const key = normalizeKey(candidateUid);
  if (!key) return true;
  const dir = loadLocalDirectory();
  const entry = dir[key];
  if (!entry) return false;
  return excludeOwnerId ? entry.ownerId !== excludeOwnerId : true;
}

export async function isCloudUidTaken(
  candidateUid: string,
  excludeOwnerId?: string
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  const key = normalizeKey(candidateUid);
  try {
    const snap = await getDoc(doc(db, 'uid_directory', key));
    if (!snap.exists()) return false;
    const data = snap.data() as Record<string, unknown>;
    const owner = String(data.ownerId ?? '');
    return excludeOwnerId ? owner !== excludeOwnerId : true;
  } catch {
    return false;
  }
}

function buildPublicRecord(
  profile: UserProfile,
  weeklyStats?: {
    coins: number;
    playtimeSec: number;
    wins: number;
    losses: number;
  }
): PublicPlayerDirectoryRecord {
  const cycle = getCurrentCycleInfo();
  const isAdmin = Boolean(profile.isAdmin);
  return {
    playerUid: profile.playerUid.trim(),
    ownerId: profile.id,
    username: sanitizeUsername(profile.username, isAdmin ? 'Admin' : 'Player'),
    avatarId: sanitizeAvatar(profile.avatarId),
    avatarType: profile.avatarType,
    customPhotoDataUrl: profile.customPhotoDataUrl,
    frameId: normalizeFrameId(profile.equippedShopItems?.frame),
    bannerId: normalizeBannerId(profile.equippedShopItems?.banner),
    customBannerDataUrl: isAdmin ? profile.customBannerDataUrl : undefined,
    customBannerUrl: isAdmin ? sanitizeBannerUrl(profile.customBannerUrl) : undefined,
    nameGlow: isAdmin ? Boolean(profile.equippedShopItems?.nameGlow) : false,
    vipBadge: isAdmin ? Boolean(profile.equippedShopItems?.vipBadge) : false,
    role: isAdmin ? 'admin' : 'player',
    cycleId: cycle.cycleId,
    weeklyCoins: isAdmin
      ? 0
      : Math.max(0, Math.floor(weeklyStats?.coins ?? profile.coins ?? 0)),
    weeklyPlaytimeSec: isAdmin
      ? 0
      : Math.max(0, Math.floor(weeklyStats?.playtimeSec ?? 0)),
    weeklyWins: isAdmin
      ? 0
      : Math.max(0, Math.floor(weeklyStats?.wins ?? profile.wins ?? 0)),
    weeklyLosses: isAdmin
      ? 0
      : Math.max(0, Math.floor(weeklyStats?.losses ?? profile.losses ?? 0)),
    updatedAt: Date.now(),
  };
}

/**
 * Indexes a player's strictly non-PII public card by playerUid locally and (when verified) in Firestore.
 * Never stores email addresses.
 */
export function indexPlayerInUidDirectory(
  profile: UserProfile,
  weeklyStats?: {
    coins: number;
    playtimeSec: number;
    wins: number;
    losses: number;
  },
  previousUid?: string
): void {
  if (!profile?.playerUid?.trim()) return;
  const dir = loadLocalDirectory();
  if (previousUid && normalizeKey(previousUid) !== normalizeKey(profile.playerUid)) {
    const oldKey = normalizeKey(previousUid);
    if (dir[oldKey]?.ownerId === profile.id) {
      delete dir[oldKey];
    }
    void deleteCloudDirectoryEntry(oldKey, profile.id);
  }

  const record = buildPublicRecord(profile, weeklyStats);
  const key = normalizeKey(record.playerUid);
  dir[key] = record;
  saveLocalDirectory(dir);

  void syncRecordToFirestore(record);
}

async function deleteCloudDirectoryEntry(uidKey: string, ownerId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== ownerId) return;
  try {
    await deleteDoc(doc(db, 'uid_directory', uidKey));
  } catch {
    // Non-fatal cleanup
  }
}

async function syncRecordToFirestore(record: PublicPlayerDirectoryRecord): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  if (record.ownerId !== user.uid) return;
  if (record.role === 'admin') return; // Admin test account stays local unless verified via Firebase Admin

  const key = normalizeKey(record.playerUid);
  if (!/^[A-Z0-9_-]{1,16}$/.test(key)) return;

  try {
    await setDoc(doc(db, 'uid_directory', key), {
      playerUid: record.playerUid,
      ownerId: user.uid,
      username: sanitizeUsername(record.username, 'Player'),
      avatarId: sanitizeAvatar(record.avatarId),
      frameId: record.frameId,
      bannerId: record.bannerId,
      role: 'player',
      cycleId: record.cycleId,
      weeklyCoins: Math.min(100000000, Math.max(0, Math.floor(record.weeklyCoins))),
      weeklyPlaytimeSec: Math.min(604800, Math.max(0, Math.floor(record.weeklyPlaytimeSec))),
      weeklyWins: Math.min(100000, Math.max(0, Math.floor(record.weeklyWins))),
      weeklyLosses: Math.min(100000, Math.max(0, Math.floor(record.weeklyLosses))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('UID directory cloud sync skipped:', err instanceof Error ? err.message : err);
  }
}

/**
 * Looks up a public player profile by UID (local directory first, then Firestore cross-device directory).
 * Zero email addresses are ever returned.
 */
export async function lookupPlayerByUid(
  rawUid: string
): Promise<{
  record: PublicPlayerDirectoryRecord | null;
  source: 'local' | 'cloud' | 'none';
}> {
  const cleaned = rawUid.trim();
  if (!cleaned) return { record: null, source: 'none' };
  const key = normalizeKey(cleaned);

  const dir = loadLocalDirectory();
  const localHit = dir[key] ?? null;

  const user = auth.currentUser;
  if (user && user.emailVerified && /^[A-Z0-9_-]{1,16}$/.test(key)) {
    try {
      const snap = await getDoc(doc(db, 'uid_directory', key));
      if (snap.exists()) {
        const d = snap.data() as Record<string, unknown>;
        const ts = d.updatedAt as Timestamp | undefined;
        const cloudRecord: PublicPlayerDirectoryRecord = {
          playerUid: String(d.playerUid ?? cleaned),
          ownerId: String(d.ownerId ?? ''),
          username: sanitizeUsername(String(d.username ?? 'Player'), 'Player'),
          avatarId: sanitizeAvatar(String(d.avatarId ?? 'crown')),
          avatarType: localHit?.avatarType,
          customPhotoDataUrl: localHit?.customPhotoDataUrl,
          frameId: normalizeFrameId(String(d.frameId ?? 'ring_basic')),
          bannerId: normalizeBannerId(String(d.bannerId ?? 'banner_slate')),
          nameGlow: false,
          vipBadge: false,
          role: 'player',
          cycleId: String(d.cycleId ?? getCurrentCycleInfo().cycleId),
          weeklyCoins: Math.max(0, Math.floor(Number(d.weeklyCoins ?? 0))),
          weeklyPlaytimeSec: Math.max(0, Math.floor(Number(d.weeklyPlaytimeSec ?? 0))),
          weeklyWins: Math.max(0, Math.floor(Number(d.weeklyWins ?? 0))),
          weeklyLosses: Math.max(0, Math.floor(Number(d.weeklyLosses ?? 0))),
          updatedAt: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
        return { record: cloudRecord, source: 'cloud' };
      }
      // Fallback query scoped by exact playerUid (bounded)
      const q = query(
        collection(db, 'uid_directory'),
        where('playerUid', '==', cleaned),
        limit(1)
      );
      const qSnap = await getDocs(q);
      if (!qSnap.empty) {
        const d = qSnap.docs[0].data() as Record<string, unknown>;
        const ts = d.updatedAt as Timestamp | undefined;
        return {
          source: 'cloud',
          record: {
            playerUid: String(d.playerUid ?? cleaned),
            ownerId: String(d.ownerId ?? ''),
            username: sanitizeUsername(String(d.username ?? 'Player'), 'Player'),
            avatarId: sanitizeAvatar(String(d.avatarId ?? 'crown')),
            frameId: normalizeFrameId(String(d.frameId ?? 'ring_basic')),
            bannerId: normalizeBannerId(String(d.bannerId ?? 'banner_slate')),
            nameGlow: false,
            vipBadge: false,
            role: 'player',
            cycleId: String(d.cycleId ?? getCurrentCycleInfo().cycleId),
            weeklyCoins: Math.max(0, Math.floor(Number(d.weeklyCoins ?? 0))),
            weeklyPlaytimeSec: Math.max(0, Math.floor(Number(d.weeklyPlaytimeSec ?? 0))),
            weeklyWins: Math.max(0, Math.floor(Number(d.weeklyWins ?? 0))),
            weeklyLosses: Math.max(0, Math.floor(Number(d.weeklyLosses ?? 0))),
            updatedAt: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          },
        };
      }
    } catch {
      // Fallback to local hit
    }
  }

  return localHit
    ? { record: localHit, source: 'local' }
    : { record: null, source: 'none' };
}
