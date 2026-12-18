import {
  CUSTOM_BANNER_ITEM_ID,
  CUSTOM_PHOTO_PRICE,
  CUSTOM_PHOTO_UNLOCK_ID,
  DAILY_STREAK_REWARDS,
  isAdminOnlyItem,
  normalizeBannerId,
  normalizeFrameId,
  sanitizeBannerUrl,
  SHOP_CATALOG,
  type ShopItem,
} from '../game/shopCatalog.ts';
import { formatCompactCoins } from '../game/formatNumber.ts';
import type {
  BoardThemeId,
  CoinLedgerEntry,
  GameMode,
  MailboxCosmeticSlot,
  MatchHistoryItem,
  UserProfile,
} from '../game/types.ts';

const ACCOUNTS_KEY = 'ludo_arena_accounts_v3';
const ACTIVE_ID_KEY = 'ludo_arena_active_user_v3';
const SESSION_ID_KEY = 'ludo_arena_ws_session_v3';
export const ADMIN_INFINITE_COINS = 999999999;
export const DEFAULT_ADMIN_UID = '11118';

interface StoredAccount extends Omit<UserProfile, 'playerUid' | 'equippedShopItems'> {
  playerUid?: string;
  passwordHash?: string;
  equippedShopItems?: Partial<UserProfile['equippedShopItems']> & {
    nitroBadge?: boolean;
  };
}

export function isValidCustomUid(raw: string): boolean {
  const cleaned = raw.trim();
  return /^[a-zA-Z0-9_-]{1,16}$/.test(cleaned);
}

export function isStandardPlayerUid(raw?: string): boolean {
  return typeof raw === 'string' && /^8\d{7}$/.test(raw);
}

function generateUniquePlayerUid(taken: Set<string>): string {
  for (let i = 0; i < 40; i++) {
    const suffix = String(Math.floor(Math.random() * 10_000_000)).padStart(7, '0');
    const candidate = `8${suffix}`;
    if (!taken.has(candidate)) {
      taken.add(candidate);
      return candidate;
    }
  }
  const fallback = `8${String(Date.now()).slice(-7)}`;
  taken.add(fallback);
  return fallback;
}

function getTakenUids(accounts: StoredAccount[], excludeAccountId?: string): Set<string> {
  const taken = new Set<string>();
  for (const a of accounts) {
    if (excludeAccountId && a.id === excludeAccountId) continue;
    if (a.playerUid) taken.add(a.playerUid.toUpperCase());
  }
  return taken;
}

function hashPassword(raw: string): string {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function loadAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Ensure every loaded account has a valid non-colliding playerUid persisted
    const accounts = parsed as StoredAccount[];
    const taken = new Set<string>();
    let dirty = false;
    for (const acc of accounts) {
      const isAdmin = acc.isAdmin === true || acc.role === 'admin' || acc.id === 'admin_master';
      if (isAdmin) {
        const candidate = acc.playerUid && isValidCustomUid(acc.playerUid)
          ? acc.playerUid.trim()
          : DEFAULT_ADMIN_UID;
        if (acc.playerUid !== candidate) {
          acc.playerUid = candidate;
          dirty = true;
        }
        taken.add(candidate.toUpperCase());
      } else {
        const current = acc.playerUid;
        if (!isStandardPlayerUid(current) || taken.has(current!.toUpperCase())) {
          acc.playerUid = generateUniquePlayerUid(taken);
          dirty = true;
        } else {
          taken.add(current!.toUpperCase());
        }
      }
    }
    if (dirty) saveAccounts(accounts);
    return accounts;
  } catch {
    return [];
  }
}

function saveAccounts(accounts: StoredAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeProfile(acc: StoredAccount): UserProfile {
  const { passwordHash: _omit, ...rest } = acc;
  const isAdmin = rest.isAdmin === true || rest.role === 'admin' || rest.id === 'admin_master';

  const unlocked = new Set<string>(rest.unlockedShopItems ?? []);
  unlocked.add('dice_royal');
  unlocked.add('classic');
  unlocked.add('ring_basic');
  unlocked.add('banner_slate');
  for (const oldTheme of rest.ownedThemes ?? []) {
    unlocked.add(oldTheme);
  }

  if (isAdmin) {
    for (const item of SHOP_CATALOG) {
      unlocked.add(item.id);
    }
  } else {
    // Defense-in-depth: never let non-admin accounts retain adminOnly unlocks
    for (const item of SHOP_CATALOG) {
      if (item.adminOnly) unlocked.delete(item.id);
    }
  }

  const rawBoard = (rest.equippedShopItems?.boardTheme ?? rest.activeBoardTheme ?? 'classic') as BoardThemeId;
  const equippedBoard: BoardThemeId =
    isAdmin || unlocked.has(rawBoard) ? rawBoard : 'classic';

  const rawDice = rest.equippedShopItems?.diceSkin ?? 'dice_royal';
  const equippedDice = isAdmin || unlocked.has(rawDice) ? rawDice : 'dice_royal';

  let equippedFrame = normalizeFrameId(rest.equippedShopItems?.frame);
  if (!isAdmin && (isAdminOnlyItem(equippedFrame) || !unlocked.has(equippedFrame))) {
    equippedFrame = 'ring_basic';
  }

  let equippedBanner = normalizeBannerId(
    rest.equippedShopItems?.banner ?? (isAdmin ? 'banner_vip_aurora' : 'banner_slate')
  );
  if (!isAdmin && (isAdminOnlyItem(equippedBanner) || !unlocked.has(equippedBanner))) {
    equippedBanner = 'banner_slate';
  }

  const legacyBadge = rest.equippedShopItems?.vipBadge ?? rest.equippedShopItems?.nitroBadge;
  const playerUid = isAdmin
    ? (rest.playerUid && isValidCustomUid(rest.playerUid) ? rest.playerUid.trim() : DEFAULT_ADMIN_UID)
    : (isStandardPlayerUid(rest.playerUid) ? rest.playerUid! : `8${String(Date.now()).slice(-7)}`);

  return {
    ...rest,
    playerUid,
    role: isAdmin ? 'admin' : 'player',
    isAdmin,
    unlimitedCoins: isAdmin,
    coins: isAdmin ? ADMIN_INFINITE_COINS : rest.coins,
    avatarId: rest.avatarId || 'crown',
    avatarType:
      rest.avatarType === 'custom' && rest.customPhotoDataUrl ? 'custom' : 'preset',
    customBannerDataUrl: isAdmin ? rest.customBannerDataUrl : undefined,
    customBannerUrl: isAdmin ? sanitizeBannerUrl(rest.customBannerUrl) : undefined,
    unlockedShopItems: Array.from(unlocked),
    equippedShopItems: {
      frame: equippedFrame,
      banner: equippedBanner,
      nameGlow: isAdmin ? (rest.equippedShopItems?.nameGlow ?? true) : false,
      vipBadge: isAdmin ? (legacyBadge ?? true) : false,
      diceSkin: equippedDice,
      boardTheme: equippedBoard,
    },
    activeBoardTheme: equippedBoard,
    ownedThemes: Array.from(unlocked).filter(
      (id): id is BoardThemeId => id === 'classic' || id === 'royal' || id === 'emerald'
    ),
    dailyStreak: rest.dailyStreak ?? 0,
    ledger: rest.ledger ?? [],
    history: rest.history ?? [],
  };
}

export function formatCoinBalance(coins: number, isAdmin?: boolean): string {
  return isAdmin ? '∞' : formatCompactCoins(coins);
}

export function loginAsAdmin(
  username: string,
  password: string
): { ok: true; profile: UserProfile } | { ok: false; error: string } {
  const cleanUser = username.trim().toLowerCase();
  if (cleanUser !== 'admin' || password !== 'bilal999') {
    return { ok: false, error: 'Invalid admin credentials.' };
  }

  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === 'admin_master');
  if (idx !== -1) {
    accounts[idx] = {
      ...accounts[idx],
      playerUid:
        accounts[idx].playerUid && isValidCustomUid(accounts[idx].playerUid!)
          ? accounts[idx].playerUid
          : DEFAULT_ADMIN_UID,
      username: 'Admin',
      role: 'admin',
      isAdmin: true,
      unlimitedCoins: true,
      coins: ADMIN_INFINITE_COINS,
      authProvider: 'admin',
      isGuest: false,
    };
    saveAccounts(accounts);
    localStorage.setItem(ACTIVE_ID_KEY, accounts[idx].id);
    return { ok: true, profile: normalizeProfile(accounts[idx]) };
  }

  const adminAccount: StoredAccount = {
    id: 'admin_master',
    playerUid: DEFAULT_ADMIN_UID,
    username: 'Admin',
    authProvider: 'admin',
    role: 'admin',
    isAdmin: true,
    unlimitedCoins: true,
    isGuest: false,
    avatarId: 'crown',
    avatarType: 'preset',
    unlockedShopItems: SHOP_CATALOG.map((i) => i.id),
    equippedShopItems: {
      frame: 'ring_diamond',
      banner: 'banner_vip_aurora',
      nameGlow: true,
      vipBadge: true,
      diceSkin: 'dice_gold',
      boardTheme: 'royal',
    },
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    coins: ADMIN_INFINITE_COINS,
    xp: 9999,
    dailyStreak: 0,
    activeBoardTheme: 'royal',
    ownedThemes: ['classic', 'royal', 'emerald'],
    ledger: [
      {
        id: `tx_admin_init_${Date.now().toString(36)}`,
        title: 'Admin Unlimited Treasury Active',
        amount: ADMIN_INFINITE_COINS,
        balanceAfter: ADMIN_INFINITE_COINS,
        type: 'bonus',
        timestamp: Date.now(),
      },
    ],
    history: [],
  };
  accounts.push(adminAccount);
  saveAccounts(accounts);
  localStorage.setItem(ACTIVE_ID_KEY, adminAccount.id);
  return { ok: true, profile: normalizeProfile(adminAccount) };
}

export function getPersistentSessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_ID_KEY);
    if (!id) {
      id = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(SESSION_ID_KEY, id);
    }
    return id;
  } catch {
    return `sess_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function getSavedActiveProfileId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function clearSavedActiveProfileId(): void {
  try {
    localStorage.removeItem(ACTIVE_ID_KEY);
  } catch {
    // ignore
  }
}

const GUEST_NAMES = [
  'Royal Ace',
  'Arena Star',
  'Crown Player',
  'Golden Roller',
  'Swift Knight',
  'Nova Challenger',
  'Lucky Striker',
  'Apex Player',
];
const GUEST_AVATARS = ['crown', 'knight', 'wolf', 'phoenix', 'tiger', 'shield'];

export function createGuestProfile(customName?: string): UserProfile {
  const accounts = loadAccounts();
  const initialCoins = 5000;
  const randSuffix = 100 + Math.floor(Math.random() * 899);
  const autoName =
    customName?.trim() ||
    `${GUEST_NAMES[Math.floor(Math.random() * GUEST_NAMES.length)]} ${randSuffix}`;
  const autoAvatar = GUEST_AVATARS[Math.floor(Math.random() * GUEST_AVATARS.length)];
  const guest: StoredAccount = {
    id: `guest_${Date.now().toString(36)}`,
    playerUid: generateUniquePlayerUid(getTakenUids(accounts)),
    username: autoName,
    authProvider: 'guest',
    role: 'player',
    isAdmin: false,
    unlimitedCoins: false,
    isGuest: true,
    avatarId: autoAvatar,
    avatarType: 'preset',
    unlockedShopItems: ['dice_royal', 'classic', 'ring_basic', 'banner_slate'],
    equippedShopItems: {
      frame: 'ring_basic',
      banner: 'banner_slate',
      diceSkin: 'dice_royal',
      boardTheme: 'classic',
    },
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    coins: initialCoins,
    xp: 0,
    dailyStreak: 0,
    activeBoardTheme: 'classic',
    ownedThemes: ['classic'],
    ledger: [
      {
        id: `tx_init_${Date.now().toString(36)}`,
        title: 'Royal Arena Welcome Chest',
        amount: initialCoins,
        balanceAfter: initialCoins,
        type: 'bonus',
        timestamp: Date.now(),
      },
    ],
    history: [],
  };
  accounts.push(guest);
  saveAccounts(accounts);
  localStorage.setItem(ACTIVE_ID_KEY, guest.id);
  return normalizeProfile(guest);
}

export function getActiveProfile(): UserProfile {
  const activeId = getSavedActiveProfileId();
  const accounts = loadAccounts();
  if (activeId) {
    const found = accounts.find((a) => a.id === activeId);
    if (found) return normalizeProfile(found);
  }
  if (accounts.length > 0) {
    localStorage.setItem(ACTIVE_ID_KEY, accounts[0].id);
    return normalizeProfile(accounts[0]);
  }
  return createGuestProfile();
}

export function mergeCloudProfileExtras(cloudProfile: UserProfile): UserProfile {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === cloudProfile.id);

  // Also check if user is upgrading an existing guest session
  const activeId = getSavedActiveProfileId();
  const guestIdx =
    idx === -1 && activeId
      ? accounts.findIndex((a) => a.id === activeId && a.isGuest)
      : -1;

  if (idx === -1) {
    const seed = guestIdx >= 0 ? accounts[guestIdx] : undefined;
    const mergedNew: StoredAccount = {
      ...cloudProfile,
      id: cloudProfile.id,
      playerUid:
        seed?.playerUid && isStandardPlayerUid(seed.playerUid)
          ? seed.playerUid
          : generateUniquePlayerUid(getTakenUids(accounts)),
      authProvider: 'google',
      isGuest: false,
      avatarType: seed?.avatarType ?? cloudProfile.avatarType ?? 'preset',
      customPhotoDataUrl: seed?.customPhotoDataUrl,
      unlockedShopItems:
        seed?.unlockedShopItems ??
        cloudProfile.unlockedShopItems ?? ['dice_royal', 'classic', 'ring_basic', 'banner_slate'],
      equippedShopItems:
        seed?.equippedShopItems ??
        cloudProfile.equippedShopItems ?? {
          frame: 'ring_basic',
          banner: 'banner_slate',
          diceSkin: 'dice_royal',
          boardTheme: 'classic',
        },
      coins: seed ? Math.max(seed.coins, cloudProfile.coins) : cloudProfile.coins,
      wins: seed ? Math.max(seed.wins, cloudProfile.wins) : cloudProfile.wins,
      losses: seed ? Math.max(seed.losses, cloudProfile.losses) : cloudProfile.losses,
      gamesPlayed: seed ? Math.max(seed.gamesPlayed, cloudProfile.gamesPlayed) : cloudProfile.gamesPlayed,
      dailyStreak: seed?.dailyStreak ?? 0,
      dailyBonusClaimedAt: seed?.dailyBonusClaimedAt,
      ledger: seed?.ledger ?? [
        {
          id: `tx_cloud_init_${Date.now().toString(36)}`,
          title: 'Google Cloud Sync Wallet',
          amount: cloudProfile.coins,
          balanceAfter: cloudProfile.coins,
          type: 'bonus',
          timestamp: Date.now(),
        },
      ],
    };

    if (guestIdx >= 0) {
      accounts.splice(guestIdx, 1, mergedNew);
    } else {
      accounts.push(mergedNew);
    }
    saveAccounts(accounts);
    localStorage.setItem(ACTIVE_ID_KEY, mergedNew.id);
    return normalizeProfile(mergedNew);
  }

  const existing = accounts[idx];
  const merged: StoredAccount = {
    ...existing,
    username: existing.username || cloudProfile.username,
    email: cloudProfile.email ?? existing.email,
    authProvider: 'google',
    avatarId: existing.avatarId || cloudProfile.avatarId,
    wins: Math.max(existing.wins, cloudProfile.wins),
    losses: Math.max(existing.losses, cloudProfile.losses),
    gamesPlayed: Math.max(existing.gamesPlayed, cloudProfile.gamesPlayed),
    xp: Math.max(existing.xp, cloudProfile.xp),
    history: existing.history.length >= cloudProfile.history.length ? existing.history : cloudProfile.history,
    isGuest: false,
  };
  accounts[idx] = merged;
  saveAccounts(accounts);
  localStorage.setItem(ACTIVE_ID_KEY, merged.id);
  return normalizeProfile(merged);
}

export function loginWithGoogleOfflineFallback(params: {
  email: string;
  username: string;
  upgradeGuestId?: string;
}): UserProfile {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.username.trim().slice(0, 18) || 'Arena Player';
  const accounts = loadAccounts();

  const existingIdx = accounts.findIndex(
    (a) => a.authProvider === 'google' && a.email?.toLowerCase() === cleanEmail
  );
  if (existingIdx !== -1) {
    localStorage.setItem(ACTIVE_ID_KEY, accounts[existingIdx].id);
    return normalizeProfile(accounts[existingIdx]);
  }

  if (params.upgradeGuestId) {
    const gIdx = accounts.findIndex((a) => a.id === params.upgradeGuestId && a.isGuest);
    if (gIdx !== -1) {
      accounts[gIdx] = {
        ...accounts[gIdx],
        username: accounts[gIdx].username === 'Guest' ? cleanName : accounts[gIdx].username,
        email: cleanEmail,
        authProvider: 'google',
        isGuest: false,
      };
      saveAccounts(accounts);
      localStorage.setItem(ACTIVE_ID_KEY, accounts[gIdx].id);
      return normalizeProfile(accounts[gIdx]);
    }
  }

  const initialCoins = 5000;
  const created: StoredAccount = {
    id: `google_local_${Date.now().toString(36)}`,
    playerUid: generateUniquePlayerUid(getTakenUids(accounts)),
    username: cleanName,
    email: cleanEmail,
    authProvider: 'google',
    isGuest: false,
    avatarId: 'crown',
    avatarType: 'preset',
    unlockedShopItems: ['dice_royal', 'classic', 'ring_basic', 'banner_slate'],
    equippedShopItems: {
      frame: 'ring_basic',
      banner: 'banner_slate',
      diceSkin: 'dice_royal',
      boardTheme: 'classic',
    },
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    coins: initialCoins,
    xp: 50,
    dailyStreak: 0,
    ledger: [
      {
        id: `tx_google_${Date.now().toString(36)}`,
        title: 'Google Sign-In Welcome Chest',
        amount: initialCoins,
        balanceAfter: initialCoins,
        type: 'bonus',
        timestamp: Date.now(),
      },
    ],
    history: [],
  };
  accounts.push(created);
  saveAccounts(accounts);
  localStorage.setItem(ACTIVE_ID_KEY, created.id);
  return normalizeProfile(created);
}

export function loginOrCreateWithEmailOtp(params: {
  email: string;
  username?: string;
  upgradeGuestId?: string;
}): UserProfile {
  const cleanEmail = params.email.trim().toLowerCase();
  const fallbackName = cleanEmail.split('@')[0]?.slice(0, 14) || 'Player';
  const cleanName = (params.username?.trim() || fallbackName).slice(0, 18);
  const accounts = loadAccounts();

  const existingIdx = accounts.findIndex(
    (a) => a.email?.toLowerCase() === cleanEmail && !a.isGuest
  );
  if (existingIdx !== -1) {
    localStorage.setItem(ACTIVE_ID_KEY, accounts[existingIdx].id);
    return normalizeProfile(accounts[existingIdx]);
  }

  if (params.upgradeGuestId) {
    const gIdx = accounts.findIndex((a) => a.id === params.upgradeGuestId && a.isGuest);
    if (gIdx !== -1) {
      accounts[gIdx] = {
        ...accounts[gIdx],
        username: accounts[gIdx].username === 'Guest' ? cleanName : accounts[gIdx].username,
        email: cleanEmail,
        authProvider: 'email',
        isGuest: false,
      };
      saveAccounts(accounts);
      localStorage.setItem(ACTIVE_ID_KEY, accounts[gIdx].id);
      return normalizeProfile(accounts[gIdx]);
    }
  }

  const initialCoins = 5000;
  const created: StoredAccount = {
    id: `email_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    playerUid: generateUniquePlayerUid(getTakenUids(accounts)),
    username: cleanName,
    email: cleanEmail,
    authProvider: 'email',
    isGuest: false,
    avatarId: 'crown',
    avatarType: 'preset',
    unlockedShopItems: ['dice_royal', 'classic', 'ring_basic', 'banner_slate'],
    equippedShopItems: {
      frame: 'ring_basic',
      banner: 'banner_slate',
      diceSkin: 'dice_royal',
      boardTheme: 'classic',
    },
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    coins: initialCoins,
    xp: 50,
    dailyStreak: 0,
    ledger: [
      {
        id: `tx_otp_${Date.now().toString(36)}`,
        title: 'Email Sign-In Welcome Chest',
        amount: initialCoins,
        balanceAfter: initialCoins,
        type: 'bonus',
        timestamp: Date.now(),
      },
    ],
    history: [],
  };
  accounts.push(created);
  saveAccounts(accounts);
  localStorage.setItem(ACTIVE_ID_KEY, created.id);
  return normalizeProfile(created);
}

export function signUpAccount(params: {
  username: string;
  password: string;
  avatarId: string;
}): { ok: true; profile: UserProfile } | { ok: false; error: string } {
  const cleanName = params.username.trim();
  if (cleanName.toLowerCase() === 'admin') {
    return { ok: false, error: 'That username is reserved.' };
  }
  if (cleanName.length < 2 || cleanName.length > 18) {
    return { ok: false, error: 'Username must be 2–18 characters.' };
  }
  if (params.password.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }
  const accounts = loadAccounts();
  const exists = accounts.some(
    (a) => !a.isGuest && a.username.toLowerCase() === cleanName.toLowerCase()
  );
  if (exists) {
    return { ok: false, error: 'That username is already registered.' };
  }

  const initialCoins = 5000;
  const newAccount: StoredAccount = {
    id: `user_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    playerUid: generateUniquePlayerUid(getTakenUids(accounts)),
    username: cleanName,
    authProvider: 'username',
    isGuest: false,
    avatarId: params.avatarId,
    avatarType: 'preset',
    unlockedShopItems: ['dice_royal', 'classic'],
    equippedShopItems: { diceSkin: 'dice_royal', boardTheme: 'classic' },
    wins: 0,
    losses: 0,
    gamesPlayed: 0,
    coins: initialCoins,
    xp: 50,
    dailyStreak: 0,
    ledger: [
      {
        id: `tx_signup_${Date.now().toString(36)}`,
        title: 'Account Registration Bonus',
        amount: initialCoins,
        balanceAfter: initialCoins,
        type: 'bonus',
        timestamp: Date.now(),
      },
    ],
    history: [],
    passwordHash: hashPassword(params.password),
  };

  accounts.push(newAccount);
  saveAccounts(accounts);
  localStorage.setItem(ACTIVE_ID_KEY, newAccount.id);
  return { ok: true, profile: normalizeProfile(newAccount) };
}

export function loginAccount(params: {
  username: string;
  password: string;
}): { ok: true; profile: UserProfile } | { ok: false; error: string } {
  const cleanName = params.username.trim();
  if (cleanName.toLowerCase() === 'admin') {
    return loginAsAdmin(cleanName, params.password);
  }
  const accounts = loadAccounts();
  const found = accounts.find(
    (a) => !a.isGuest && a.id !== 'admin_master' && a.username.toLowerCase() === cleanName.toLowerCase()
  );
  if (!found) {
    return { ok: false, error: 'Account not found.' };
  }
  if (found.passwordHash !== hashPassword(params.password)) {
    return { ok: false, error: 'Incorrect password.' };
  }
  localStorage.setItem(ACTIVE_ID_KEY, found.id);
  return { ok: true, profile: normalizeProfile(found) };
}

export function switchToGuest(): UserProfile {
  const accounts = loadAccounts();
  const existingGuest = accounts.find((a) => a.isGuest);
  if (existingGuest) {
    localStorage.setItem(ACTIVE_ID_KEY, existingGuest.id);
    return normalizeProfile(existingGuest);
  }
  return createGuestProfile();
}

export function updateProfileDetails(
  id: string,
  updates: {
    username?: string;
    avatarId?: string;
    avatarType?: 'preset' | 'custom';
    customPhotoDataUrl?: string;
  }
): UserProfile {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === id);
  if (idx === -1) return getActiveProfile();
  if (updates.username !== undefined && updates.username.trim().length >= 2) {
    accounts[idx].username = updates.username.trim().slice(0, 18);
  }
  if (updates.avatarId) {
    accounts[idx].avatarId = updates.avatarId;
  }
  if (updates.avatarType) {
    accounts[idx].avatarType = updates.avatarType;
  }
  if (updates.customPhotoDataUrl !== undefined) {
    accounts[idx].customPhotoDataUrl = updates.customPhotoDataUrl;
  }
  saveAccounts(accounts);
  return normalizeProfile(accounts[idx]);
}

export function selectPresetAvatar(profileId: string, avatarId: string): UserProfile {
  return updateProfileDetails(profileId, {
    avatarId,
    avatarType: 'preset',
  });
}

export function unlockCustomPhotoSlot(profileId: string): {
  ok: boolean;
  profile: UserProfile;
  error?: string;
} {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return { ok: false, profile: getActiveProfile(), error: 'Profile not found.' };

  const acc = accounts[idx];
  const unlocked = new Set(acc.unlockedShopItems ?? []);
  if (unlocked.has(CUSTOM_PHOTO_UNLOCK_ID)) {
    return { ok: true, profile: normalizeProfile(acc) };
  }
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';
  if (!isAdmin && acc.coins < CUSTOM_PHOTO_PRICE) {
    return {
      ok: false,
      profile: normalizeProfile(acc),
      error: `Requires ${CUSTOM_PHOTO_PRICE.toLocaleString()} Coins.`,
    };
  }

  acc.coins = isAdmin ? ADMIN_INFINITE_COINS : acc.coins - CUSTOM_PHOTO_PRICE;
  unlocked.add(CUSTOM_PHOTO_UNLOCK_ID);
  acc.unlockedShopItems = Array.from(unlocked);
  const entry: CoinLedgerEntry = {
    id: `tx_custom_icon_${Date.now().toString(36)}`,
    title: isAdmin ? 'Custom Photo Unlock (Admin)' : 'Custom Photo Unlock',
    amount: isAdmin ? 0 : -CUSTOM_PHOTO_PRICE,
    balanceAfter: acc.coins,
    type: 'shop',
    timestamp: Date.now(),
  };
  acc.ledger = [entry, ...(acc.ledger ?? [])].slice(0, 40);
  saveAccounts(accounts);
  return { ok: true, profile: normalizeProfile(acc) };
}

export function equipCustomPhoto(profileId: string, dataUrl: string): UserProfile {
  return updateProfileDetails(profileId, {
    customPhotoDataUrl: dataUrl,
    avatarType: 'custom',
  });
}

export function changeAdminPlayerUid(
  profileId: string,
  newUidRaw: string
): { ok: true; profile: UserProfile; previousUid: string } | { ok: false; error: string } {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return { ok: false, error: 'Profile not found.' };
  const acc = accounts[idx];
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';
  if (!isAdmin) return { ok: false, error: 'Unauthorized.' };

  const cleaned = newUidRaw.trim();
  if (!isValidCustomUid(cleaned)) {
    return {
      ok: false,
      error: 'UID must be 1–16 letters, numbers, hyphens, or underscores.',
    };
  }
  const taken = getTakenUids(accounts, profileId);
  if (taken.has(cleaned.toUpperCase())) {
    return { ok: false, error: `UID "${cleaned}" is already in use.` };
  }

  const previousUid = acc.playerUid || DEFAULT_ADMIN_UID;
  acc.playerUid = cleaned;
  saveAccounts(accounts);
  return { ok: true, profile: normalizeProfile(acc), previousUid };
}

export function equipCustomBanner(profileId: string, dataUrl: string): UserProfile {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return getActiveProfile();
  const acc = accounts[idx];
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';
  if (!isAdmin) return normalizeProfile(acc);
  if (!dataUrl.startsWith('data:image/jpeg;base64,')) return normalizeProfile(acc);
  acc.customBannerDataUrl = dataUrl;
  acc.customBannerUrl = undefined;
  acc.equippedShopItems = {
    ...(acc.equippedShopItems ?? {}),
    banner: CUSTOM_BANNER_ITEM_ID,
  };
  saveAccounts(accounts);
  return normalizeProfile(acc);
}

export function equipCustomBannerUrl(
  profileId: string,
  rawUrl: string
): { ok: true; profile: UserProfile } | { ok: false; error: string } {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return { ok: false, error: 'Profile not found.' };
  const acc = accounts[idx];
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';
  if (!isAdmin) return { ok: false, error: 'VIP banner URLs are restricted.' };
  const safe = sanitizeBannerUrl(rawUrl);
  if (!safe) {
    return { ok: false, error: 'Enter a valid http:// or https:// image URL.' };
  }
  acc.customBannerUrl = safe;
  acc.customBannerDataUrl = undefined;
  acc.equippedShopItems = {
    ...(acc.equippedShopItems ?? {}),
    banner: CUSTOM_BANNER_ITEM_ID,
  };
  saveAccounts(accounts);
  return { ok: true, profile: normalizeProfile(acc) };
}

export function toggleAdminVipPerk(
  profileId: string,
  perk: 'nameGlow' | 'vipBadge',
  enabled: boolean
): UserProfile {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return getActiveProfile();
  const acc = accounts[idx];
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';
  if (!isAdmin) return normalizeProfile(acc);
  acc.equippedShopItems = {
    ...(acc.equippedShopItems ?? {}),
    [perk]: enabled,
  };
  saveAccounts(accounts);
  return normalizeProfile(acc);
}

export function purchaseOrEquipShopItem(
  profileId: string,
  item: ShopItem
): { ok: boolean; profile: UserProfile; error?: string } {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return { ok: false, profile: getActiveProfile(), error: 'Profile not found.' };

  const acc = accounts[idx];
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';

  if (item.adminOnly && !isAdmin) {
    return {
      ok: false,
      profile: normalizeProfile(acc),
      error: 'This VIP item is unavailable.',
    };
  }

  const unlocked = new Set(acc.unlockedShopItems ?? ['dice_royal', 'classic', 'ring_basic', 'banner_slate']);

  if ((!item.adminOnly && item.price === 0) || isAdmin) {
    unlocked.add(item.id);
  }

  if (!unlocked.has(item.id)) {
    if (!isAdmin && acc.coins < item.price) {
      return {
        ok: false,
        profile: normalizeProfile(acc),
        error: `Need ${item.price.toLocaleString()} Coins to unlock ${item.name}.`,
      };
    }
    acc.coins = isAdmin ? ADMIN_INFINITE_COINS : acc.coins - item.price;
    unlocked.add(item.id);
    const entry: CoinLedgerEntry = {
      id: `tx_shop_${Date.now().toString(36)}`,
      title: isAdmin ? `Unlocked ${item.name} (Admin)` : `Purchased ${item.name}`,
      amount: isAdmin ? 0 : -item.price,
      balanceAfter: acc.coins,
      type: 'shop',
      timestamp: Date.now(),
    };
    acc.ledger = [entry, ...(acc.ledger ?? [])].slice(0, 40);
  }

  acc.unlockedShopItems = Array.from(unlocked);
  acc.equippedShopItems = { ...(acc.equippedShopItems ?? {}) };

  if (item.equipSlot === 'frame') {
    acc.equippedShopItems.frame = item.equipValue;
  } else if (item.equipSlot === 'banner') {
    acc.equippedShopItems.banner = item.equipValue;
  } else if (item.equipSlot === 'diceSkin') {
    acc.equippedShopItems.diceSkin = item.equipValue;
  } else if (item.equipSlot === 'boardTheme') {
    acc.equippedShopItems.boardTheme = item.equipValue as BoardThemeId;
    acc.activeBoardTheme = item.equipValue as BoardThemeId;
  } else if (item.equipSlot === 'custom_photo' && acc.customPhotoDataUrl) {
    acc.avatarType = 'custom';
  }

  saveAccounts(accounts);
  return { ok: true, profile: normalizeProfile(acc) };
}

/**
 * Unlocks (and optionally equips) a gifted non-admin-exclusive cosmetic or avatar claimed from the Mailbox.
 */
export function grantGiftedCosmetic(
  profileId: string,
  params: {
    itemId: string;
    slot: MailboxCosmeticSlot;
    equipNow?: boolean;
  }
): { ok: true; profile: UserProfile } | { ok: false; profile: UserProfile; error: string } {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return { ok: false, profile: getActiveProfile(), error: 'Profile not found.' };

  const acc = accounts[idx];
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';

  if (params.slot === 'avatar') {
    if (params.equipNow) {
      acc.avatarId = params.itemId;
      acc.avatarType = 'preset';
    }
    saveAccounts(accounts);
    return { ok: true, profile: normalizeProfile(acc) };
  }

  const catalogItem = SHOP_CATALOG.find((i) => i.id === params.itemId);
  if (!catalogItem || (catalogItem.adminOnly && !isAdmin)) {
    return {
      ok: false,
      profile: normalizeProfile(acc),
      error: 'Gift item is not available for this account.',
    };
  }

  const unlocked = new Set(acc.unlockedShopItems ?? ['dice_royal', 'classic', 'ring_basic', 'banner_slate']);
  unlocked.add(catalogItem.id);
  acc.unlockedShopItems = Array.from(unlocked);

  if (params.equipNow) {
    acc.equippedShopItems = { ...(acc.equippedShopItems ?? {}) };
    if (catalogItem.equipSlot === 'frame') {
      acc.equippedShopItems.frame = catalogItem.equipValue;
    } else if (catalogItem.equipSlot === 'banner') {
      acc.equippedShopItems.banner = catalogItem.equipValue;
    } else if (catalogItem.equipSlot === 'diceSkin') {
      acc.equippedShopItems.diceSkin = catalogItem.equipValue;
    } else if (catalogItem.equipSlot === 'boardTheme') {
      acc.equippedShopItems.boardTheme = catalogItem.equipValue as BoardThemeId;
      acc.activeBoardTheme = catalogItem.equipValue as BoardThemeId;
    }
  }

  saveAccounts(accounts);
  return { ok: true, profile: normalizeProfile(acc) };
}

export function unequipFrame(profileId: string): UserProfile {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return getActiveProfile();
  accounts[idx].equippedShopItems = {
    ...(accounts[idx].equippedShopItems ?? {}),
    frame: 'ring_basic',
  };
  saveAccounts(accounts);
  return normalizeProfile(accounts[idx]);
}

export function applyCoinTransaction(
  profileId: string,
  params: { title: string; amount: number; type: CoinLedgerEntry['type'] }
): UserProfile {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) return getActiveProfile();

  const acc = accounts[idx];
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';
  const nextBalance = isAdmin ? ADMIN_INFINITE_COINS : Math.max(0, acc.coins + params.amount);
  acc.coins = nextBalance;
  const entry: CoinLedgerEntry = {
    id: `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    title: isAdmin ? `${params.title} (Unlimited)` : params.title,
    amount: params.amount,
    balanceAfter: nextBalance,
    type: params.type,
    timestamp: Date.now(),
  };
  acc.ledger = [entry, ...(acc.ledger ?? [])].slice(0, 40);
  saveAccounts(accounts);
  return normalizeProfile(acc);
}

export function canClaimDailyStreak(profile: UserProfile): {
  canClaim: boolean;
  msRemaining: number;
  nextDayIndex: number;
  nextReward: number;
} {
  const now = Date.now();
  const last = profile.dailyBonusClaimedAt ?? 0;
  const DAY_MS = 24 * 60 * 60 * 1000;
  const elapsed = now - last;
  const canClaim = last === 0 || elapsed >= DAY_MS;
  const msRemaining = canClaim ? 0 : Math.max(0, DAY_MS - elapsed);

  // If missed more than 48h, reset streak back to Day 1 (index 0)
  let nextDayIndex = profile.dailyStreak ?? 0;
  if (last > 0 && elapsed >= DAY_MS * 2) {
    nextDayIndex = 0;
  } else if (nextDayIndex >= DAILY_STREAK_REWARDS.length) {
    nextDayIndex = 0;
  }

  return {
    canClaim,
    msRemaining,
    nextDayIndex,
    nextReward: DAILY_STREAK_REWARDS[nextDayIndex] ?? DAILY_STREAK_REWARDS[0],
  };
}

export function claimDailyBonus(profileId: string): {
  ok: boolean;
  rewardAmount: number;
  dayNumber: number;
  profile: UserProfile;
} {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) {
    return { ok: false, rewardAmount: 0, dayNumber: 1, profile: getActiveProfile() };
  }

  const acc = accounts[idx];
  const check = canClaimDailyStreak(normalizeProfile(acc));
  if (!check.canClaim) {
    return {
      ok: false,
      rewardAmount: 0,
      dayNumber: check.nextDayIndex + 1,
      profile: normalizeProfile(acc),
    };
  }

  const now = Date.now();
  const dayNumber = check.nextDayIndex + 1;
  const bonus = check.nextReward;
  acc.dailyBonusClaimedAt = now;
  acc.dailyStreak = dayNumber >= 7 ? 0 : dayNumber;
  acc.coins += bonus;

  const entry: CoinLedgerEntry = {
    id: `tx_daily_${now.toString(36)}`,
    title: `Daily Reward Day ${dayNumber}`,
    amount: bonus,
    balanceAfter: acc.coins,
    type: 'bonus',
    timestamp: now,
  };
  acc.ledger = [entry, ...(acc.ledger ?? [])].slice(0, 40);
  saveAccounts(accounts);
  return {
    ok: true,
    rewardAmount: bonus,
    dayNumber,
    profile: normalizeProfile(acc),
  };
}

export function recordMatchOutcome(
  profileId: string,
  params: {
    mode: GameMode;
    rank: number;
    playerCount: number;
    won: boolean;
    customPayout?: number;
    label?: string;
  }
): { profile: UserProfile; coinsEarned: number; xpEarned: number } {
  const coinsEarned =
    params.customPayout !== undefined ? params.customPayout : params.won ? 50 : 0;
  const xpEarned = params.won ? 75 : 25;

  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === profileId);
  if (idx === -1) {
    const active = getActiveProfile();
    return { profile: active, coinsEarned: 0, xpEarned: 0 };
  }

  const acc = accounts[idx];
  const isAdmin = acc.isAdmin === true || acc.id === 'admin_master';
  acc.gamesPlayed += 1;
  if (params.won) acc.wins += 1;
  else acc.losses += 1;
  acc.coins = isAdmin ? ADMIN_INFINITE_COINS : acc.coins + coinsEarned;
  acc.xp += xpEarned;

  if (coinsEarned > 0) {
    const tx: CoinLedgerEntry = {
      id: `tx_match_${Date.now().toString(36)}`,
      title:
        params.label ||
        `${params.mode.replace('_', ' ').toUpperCase()} ${params.won ? 'Victory' : 'Reward'}`,
      amount: coinsEarned,
      balanceAfter: acc.coins,
      type: 'reward',
      timestamp: Date.now(),
    };
    acc.ledger = [tx, ...(acc.ledger ?? [])].slice(0, 40);
  }

  const item: MatchHistoryItem = {
    id: `m_${Date.now().toString(36)}`,
    mode: params.mode,
    result: params.won ? 'win' : 'loss',
    rank: params.rank,
    playerCount: params.playerCount,
    coinsEarned,
    xpEarned,
    playedAt: Date.now(),
  };
  acc.history = [item, ...acc.history].slice(0, 15);
  saveAccounts(accounts);

  return { profile: normalizeProfile(acc), coinsEarned, xpEarned };
}
