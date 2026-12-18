import { FREE_DEFAULT_AVATARS } from '../game/avatars.tsx';
import { formatCompactCoins } from '../game/formatNumber.ts';
import {
  normalizeBannerId,
  normalizeFrameId,
  sanitizeBannerUrl,
  SHOP_CATALOG,
  type ShopItem,
} from '../game/shopCatalog.ts';
import type {
  MailboxCosmeticSlot,
  MailboxGiftItem,
  MailboxSenderRole,
  UserProfile,
} from '../game/types.ts';

const MAILBOX_STORAGE_KEY = 'ludo_mailbox_v1';
const MAX_GIFT_COINS = 1_000_000_000_000; // 1T cap per single transfer
const MAX_NOTE_LEN = 140;

export interface GiftableCatalogOption {
  id: string;
  slot: MailboxCosmeticSlot;
  name: string;
  price?: number;
  previewSwatch?: string;
}

function normalizeUidKey(uid: string): string {
  return uid.trim().toUpperCase();
}

function loadAllMailboxes(): Record<string, MailboxGiftItem[]> {
  try {
    const raw = localStorage.getItem(MAILBOX_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveAllMailboxes(data: Record<string, MailboxGiftItem[]>): void {
  try {
    localStorage.setItem(MAILBOX_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function sanitizeNote(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NOTE_LEN);
  return cleaned || undefined;
}

function buildSenderMetadata(sender: UserProfile): Pick<
  MailboxGiftItem,
  | 'senderName'
  | 'senderUid'
  | 'senderAvatar'
  | 'senderAvatarType'
  | 'senderCustomPhotoDataUrl'
  | 'senderRing'
  | 'senderBanner'
  | 'senderCustomBannerDataUrl'
  | 'senderCustomBannerUrl'
  | 'senderNameGlow'
  | 'senderVipBadge'
  | 'senderRole'
> {
  const isAdmin = Boolean(sender.isAdmin);
  const role: MailboxSenderRole = isAdmin
    ? 'admin'
    : sender.equippedShopItems?.vipBadge
      ? 'vip'
      : 'player';

  return {
    senderName: sender.username || (isAdmin ? 'Admin' : 'Player'),
    senderUid: sender.playerUid,
    senderAvatar: sender.avatarId || 'crown',
    senderAvatarType: sender.avatarType === 'custom' && sender.customPhotoDataUrl ? 'custom' : 'preset',
    senderCustomPhotoDataUrl: sender.avatarType === 'custom' ? sender.customPhotoDataUrl : undefined,
    senderRing: normalizeFrameId(sender.equippedShopItems?.frame),
    senderBanner: normalizeBannerId(sender.equippedShopItems?.banner),
    senderCustomBannerDataUrl: isAdmin ? sender.customBannerDataUrl : undefined,
    senderCustomBannerUrl: isAdmin ? sanitizeBannerUrl(sender.customBannerUrl) : undefined,
    senderNameGlow: isAdmin ? Boolean(sender.equippedShopItems?.nameGlow) : false,
    senderVipBadge: isAdmin ? Boolean(sender.equippedShopItems?.vipBadge) : false,
    senderRole: role,
  };
}

function hydrateLegacyGift(gift: MailboxGiftItem): MailboxGiftItem {
  const inferredRole: MailboxSenderRole =
    gift.senderRole ?? (gift.senderName?.toLowerCase() === 'admin' ? 'admin' : 'player');
  return {
    ...gift,
    senderAvatar: gift.senderAvatar || 'crown',
    senderRing: normalizeFrameId(gift.senderRing ?? (inferredRole === 'admin' ? 'ring_diamond' : 'ring_basic')),
    senderBanner: normalizeBannerId(gift.senderBanner ?? (inferredRole === 'admin' ? 'banner_vip_aurora' : 'banner_slate')),
    senderRole: inferredRole,
  };
}

/**
 * Returns non-admin-exclusive shop items and preset avatars that Admin can gift
 * cleanly into any player's Mailbox with full ownership & equip support.
 */
export function getGiftableOptions(
  group: 'rings' | 'banners' | 'avatars' | 'shop'
): GiftableCatalogOption[] {
  if (group === 'avatars') {
    return FREE_DEFAULT_AVATARS.map((av) => ({
      id: av.id,
      slot: 'avatar' as const,
      name: `${av.label} Avatar`,
    }));
  }

  const filterItem = (item: ShopItem): boolean => {
    if (item.adminOnly) return false;
    if (group === 'rings') return item.category === 'rings' && item.price > 0;
    if (group === 'banners') return item.category === 'banners' && item.price > 0;
    return (
      (item.category === 'dice_skins' ||
        item.category === 'board_themes' ||
        item.category === 'icons') &&
      item.price > 0
    );
  };

  return SHOP_CATALOG.filter(filterItem).map((item) => ({
    id: item.id,
    slot: item.equipSlot,
    name: item.name,
    price: item.price,
    previewSwatch: item.previewSwatch,
  }));
}

export function getMailboxForUid(playerUid: string): MailboxGiftItem[] {
  const key = normalizeUidKey(playerUid);
  if (!key) return [];
  const all = loadAllMailboxes();
  const list = Array.isArray(all[key]) ? all[key] : [];
  return [...list].map(hydrateLegacyGift).sort((a, b) => b.createdAt - a.createdAt);
}

export function getUnreadMailboxCount(playerUid: string): number {
  return getMailboxForUid(playerUid).filter((g) => !g.claimed).length;
}

/**
 * Updates sender metadata across existing Mailbox entries when Admin changes their custom UID.
 */
export function reindexSenderMetadataInMailboxes(
  oldSenderUid: string,
  senderProfile: UserProfile
): void {
  const oldKey = normalizeUidKey(oldSenderUid);
  if (!oldKey) return;
  const all = loadAllMailboxes();
  const updatedSender = buildSenderMetadata(senderProfile);
  let changed = false;

  for (const recipientKey of Object.keys(all)) {
    const list = all[recipientKey];
    if (!Array.isArray(list)) continue;
    all[recipientKey] = list.map((item) => {
      if (normalizeUidKey(item.senderUid) === oldKey) {
        changed = true;
        return { ...item, ...updatedSender };
      }
      return item;
    });
  }

  if (changed) {
    saveAllMailboxes(all);
  }
}

/**
 * Admin-only action: send custom coins to any player's UID Mailbox with sender metadata.
 */
export function sendCoinsGift(params: {
  sender: UserProfile;
  recipientUid: string;
  amount: number;
  note?: string;
}): { ok: true; gift: MailboxGiftItem } | { ok: false; error: string } {
  if (!params.sender.isAdmin) {
    return { ok: false, error: 'Only Admin can send coin gifts.' };
  }
  const key = normalizeUidKey(params.recipientUid);
  if (!key || !/^[A-Z0-9_-]{1,16}$/.test(key)) {
    return { ok: false, error: 'Invalid recipient UID.' };
  }
  const numericAmount = Math.trunc(Number(params.amount));
  if (!Number.isFinite(numericAmount) || numericAmount < 1 || numericAmount > MAX_GIFT_COINS) {
    return {
      ok: false,
      error: `Enter an amount between 1 and ${formatCompactCoins(MAX_GIFT_COINS)} Coins.`,
    };
  }

  const gift: MailboxGiftItem = {
    id: `gift_coin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    recipientUid: key,
    ...buildSenderMetadata(params.sender),
    type: 'coins',
    coinAmount: numericAmount,
    note: sanitizeNote(params.note),
    createdAt: Date.now(),
    claimed: false,
  };

  const all = loadAllMailboxes();
  const existing = Array.isArray(all[key]) ? all[key] : [];
  all[key] = [gift, ...existing].slice(0, 60);
  saveAllMailboxes(all);
  return { ok: true, gift };
}

/**
 * Admin-only action: gift any catalog ring, banner, avatar, dice skin, or board theme with sender metadata.
 */
export function sendCosmeticGift(params: {
  sender: UserProfile;
  recipientUid: string;
  itemId: string;
  slot: MailboxCosmeticSlot;
  note?: string;
}): { ok: true; gift: MailboxGiftItem } | { ok: false; error: string } {
  if (!params.sender.isAdmin) {
    return { ok: false, error: 'Only Admin can gift cosmetics.' };
  }
  const key = normalizeUidKey(params.recipientUid);
  if (!key || !/^[A-Z0-9_-]{1,16}$/.test(key)) {
    return { ok: false, error: 'Invalid recipient UID.' };
  }

  let cosmeticName = '';
  if (params.slot === 'avatar') {
    const av = FREE_DEFAULT_AVATARS.find((a) => a.id === params.itemId);
    if (!av) return { ok: false, error: 'Selected avatar does not exist.' };
    cosmeticName = `${av.label} Avatar`;
  } else {
    const shopItem = SHOP_CATALOG.find((i) => i.id === params.itemId);
    if (!shopItem || shopItem.adminOnly) {
      return { ok: false, error: 'Selected cosmetic cannot be gifted.' };
    }
    cosmeticName = shopItem.name;
  }

  const gift: MailboxGiftItem = {
    id: `gift_item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    recipientUid: key,
    ...buildSenderMetadata(params.sender),
    type: 'cosmetic',
    cosmeticItemId: params.itemId,
    cosmeticSlot: params.slot,
    cosmeticName,
    note: sanitizeNote(params.note),
    createdAt: Date.now(),
    claimed: false,
  };

  const all = loadAllMailboxes();
  const existing = Array.isArray(all[key]) ? all[key] : [];
  all[key] = [gift, ...existing].slice(0, 60);
  saveAllMailboxes(all);
  return { ok: true, gift };
}

export function markMailboxGiftClaimed(
  recipientUid: string,
  giftId: string
): { ok: true; gift: MailboxGiftItem } | { ok: false; error: string } {
  const key = normalizeUidKey(recipientUid);
  const all = loadAllMailboxes();
  const list = Array.isArray(all[key]) ? all[key] : [];
  const idx = list.findIndex((g) => g.id === giftId);
  if (idx === -1) return { ok: false, error: 'Gift not found.' };
  if (list[idx].claimed) return { ok: false, error: 'Gift already claimed.' };

  list[idx] = {
    ...list[idx],
    claimed: true,
    claimedAt: Date.now(),
  };
  all[key] = list;
  saveAllMailboxes(all);
  return { ok: true, gift: hydrateLegacyGift(list[idx]) };
}

export function clearClaimedMailboxGifts(recipientUid: string): void {
  const key = normalizeUidKey(recipientUid);
  const all = loadAllMailboxes();
  const list = Array.isArray(all[key]) ? all[key] : [];
  all[key] = list.filter((g) => !g.claimed);
  saveAllMailboxes(all);
}
