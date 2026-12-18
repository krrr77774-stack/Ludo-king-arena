import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AVATAR_OPTIONS } from '../game/avatars.tsx';
import type { GameMode, MatchHistoryItem, UserProfile } from '../game/types.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
const VALID_AVATARS = new Set(AVATAR_OPTIONS.map((a) => a.id));
const cloudCoinsByUid = new Map<string, number>();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function sanitizeUsername(raw: string | null | undefined, fallback = 'Player'): string {
  const trimmed = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2) return fallback;
  return trimmed.slice(0, 18);
}

export function sanitizeAvatar(avatarId: string | null | undefined): string {
  if (avatarId && VALID_AVATARS.has(avatarId)) return avatarId;
  return 'crown';
}

export async function signInWithGooglePopup(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutFirebaseUser(): Promise<void> {
  await signOut(auth);
}

export async function loadOrCreateCloudProfile(
  user: User,
  localSeed?: Partial<UserProfile>
): Promise<UserProfile> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let data: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      data = snap.data() as Record<string, unknown>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!data) {
    const initialUsername = sanitizeUsername(
      localSeed?.username || user.displayName,
      'Player'
    );
    const initialAvatar = sanitizeAvatar(localSeed?.avatarId);
    const seedWins = Math.max(0, Math.floor(Number(localSeed?.wins ?? 0)));
    const seedLosses = Math.max(0, Math.floor(Number(localSeed?.losses ?? 0)));
    const seedGames = seedWins + seedLosses;
    const seedCoins = Math.max(5000, Math.floor(Number(localSeed?.coins ?? 5000)));
    const seedXp = Math.max(50, Math.floor(Number(localSeed?.xp ?? 50)));

    const payload = {
      uid,
      username: initialUsername,
      avatarId: initialAvatar,
      wins: seedWins,
      losses: seedLosses,
      gamesPlayed: seedGames,
      coins: seedCoins,
      xp: seedXp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, payload);
      data = {
        ...payload,
        wins: seedWins,
        losses: seedLosses,
        gamesPlayed: seedGames,
        coins: seedCoins,
        xp: seedXp,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  }

  // Fetch recent match history subcollection (bounded by limit(15))
  const matchesPath = `users/${uid}/matches`;
  let history: MatchHistoryItem[] = [];
  try {
    const q = query(
      collection(db, matchesPath),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    const snaps = await getDocs(q);
    history = snaps.docs.map((d) => {
      const m = d.data() as Record<string, unknown>;
      const ts = m.createdAt as Timestamp | undefined;
      return {
        id: String(m.id ?? d.id),
        mode: (m.mode as GameMode) ?? 'vs_bot',
        result: m.result === 'win' ? 'win' : 'loss',
        rank: Number(m.rank ?? 1),
        playerCount: Number(m.playerCount ?? 4),
        coinsEarned: Number(m.coinsEarned ?? 0),
        xpEarned: Number(m.xpEarned ?? 0),
        playedAt: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, matchesPath);
  }

  const cloudCoins = Number(data.coins ?? 5000);
  cloudCoinsByUid.set(uid, cloudCoins);

  return {
    id: uid,
    playerUid:
      localSeed?.playerUid && /^8\d{7}$/.test(localSeed.playerUid)
        ? localSeed.playerUid
        : `8${String(Math.abs(uid.split('').reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 0))).padStart(7, '0').slice(-7)}`,
    username: sanitizeUsername(String(data.username ?? ''), 'Player'),
    email: user.email ?? undefined,
    authProvider: 'google',
    isGuest: false,
    avatarId: sanitizeAvatar(String(data.avatarId ?? 'crown')),
    avatarType: 'preset',
    unlockedShopItems: ['dice_royal', 'classic'],
    equippedShopItems: {
      diceSkin: 'dice_royal',
      boardTheme: 'classic',
    },
    wins: Number(data.wins ?? 0),
    losses: Number(data.losses ?? 0),
    gamesPlayed: Number(data.gamesPlayed ?? 0),
    coins: cloudCoins,
    xp: Number(data.xp ?? 50),
    dailyStreak: 0,
    history,
  };
}

export async function updateCloudProfileDetails(
  uid: string,
  updates: { username: string; avatarId: string }
): Promise<{ username: string; avatarId: string }> {
  const cleanUsername = sanitizeUsername(updates.username, 'Player');
  const cleanAvatar = sanitizeAvatar(updates.avatarId);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      username: cleanUsername,
      avatarId: cleanAvatar,
      updatedAt: serverTimestamp(),
    });
    return { username: cleanUsername, avatarId: cleanAvatar };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordCloudMatchOutcome(
  uid: string,
  current: UserProfile,
  params: {
    mode: GameMode;
    rank: number;
    playerCount: number;
    won: boolean;
  }
): Promise<{ profile: UserProfile; coinsEarned: number; xpEarned: number }> {
  const coinsEarned = params.won ? 120 : 30;
  const xpEarned = params.won ? 75 : 25;
  const matchId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const nextWins = current.wins + (params.won ? 1 : 0);
  const nextLosses = current.losses + (params.won ? 0 : 1);
  const nextGames = current.gamesPlayed + 1;
  const baseCloudCoins = cloudCoinsByUid.get(uid) ?? 5000;
  const nextCloudCoins = baseCloudCoins + coinsEarned;
  const nextXp = current.xp + xpEarned;

  const userPath = `users/${uid}`;
  const matchPath = `users/${uid}/matches/${matchId}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      wins: nextWins,
      losses: nextLosses,
      gamesPlayed: nextGames,
      coins: nextCloudCoins,
      xp: nextXp,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'matches', matchId), {
      id: matchId,
      userId: uid,
      mode: params.mode,
      result: params.won ? 'win' : 'loss',
      rank: Math.min(4, Math.max(1, params.rank)),
      playerCount: Math.min(4, Math.max(2, params.playerCount)),
      coinsEarned,
      xpEarned,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    cloudCoinsByUid.set(uid, nextCloudCoins);
  } catch (error) {
    console.warn('Cloud match sync skipped:', error instanceof Error ? error.message : error);
  }

  const newItem: MatchHistoryItem = {
    id: matchId,
    mode: params.mode,
    result: params.won ? 'win' : 'loss',
    rank: params.rank,
    playerCount: params.playerCount,
    coinsEarned,
    xpEarned,
    playedAt: Date.now(),
  };

  return {
    coinsEarned,
    xpEarned,
    profile: {
      ...current,
      wins: nextWins,
      losses: nextLosses,
      gamesPlayed: nextGames,
      xp: nextXp,
      history: [newItem, ...current.history].slice(0, 15),
    },
  };
}
