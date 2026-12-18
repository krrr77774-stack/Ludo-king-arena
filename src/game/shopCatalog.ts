import type { BoardThemeId } from './types.ts';

export type ShopCategory = 'icons' | 'rings' | 'banners' | 'dice_skins' | 'board_themes';
export type ShopTier = 'free' | 'mid' | 'high' | 'vip';

export interface ShopItem {
  id: string;
  category: ShopCategory;
  tier: ShopTier;
  name: string;
  description: string;
  price: number;
  /** Semantic equip slot key */
  equipSlot: 'custom_photo' | 'frame' | 'banner' | 'diceSkin' | 'boardTheme';
  /** Concrete value applied to profile */
  equipValue: string;
  badge?: string;
  previewSwatch: string;
  adminOnly?: boolean;
  animated?: boolean;
}

export const CUSTOM_PHOTO_UNLOCK_ID = 'custom_photo_unlock';
export const CUSTOM_PHOTO_PRICE = 100000;
export const CUSTOM_BANNER_ITEM_ID = 'banner_vip_custom';

export const SHOP_CATALOG: ShopItem[] = [
  // ICONS
  {
    id: CUSTOM_PHOTO_UNLOCK_ID,
    category: 'icons',
    tier: 'high',
    name: 'Custom Profile Icon',
    description: 'Upload and crop any personal photo from your device gallery',
    price: CUSTOM_PHOTO_PRICE,
    equipSlot: 'custom_photo',
    equipValue: 'custom',
    badge: 'PRO',
    previewSwatch: 'from-amber-400 via-yellow-500 to-amber-600',
  },

  // AVATAR RINGS / DECORATIONS
  {
    id: 'ring_basic',
    category: 'rings',
    tier: 'free',
    name: 'Basic Ring',
    description: 'Crisp polished slate ring around your profile photo',
    price: 0,
    equipSlot: 'frame',
    equipValue: 'ring_basic',
    previewSwatch: 'from-slate-400 via-slate-500 to-slate-700',
  },
  {
    id: 'ring_silver',
    category: 'rings',
    tier: 'mid',
    name: 'Silver Glow Ring',
    description: 'Soft metallic silver halo with bright edge highlights',
    price: 10000,
    equipSlot: 'frame',
    equipValue: 'ring_silver',
    badge: 'MID',
    previewSwatch: 'from-slate-100 via-slate-300 to-slate-500',
  },
  {
    id: 'ring_emerald',
    category: 'rings',
    tier: 'mid',
    name: 'Emerald Pulse Ring',
    description: 'Breathing emerald aura pulse with championship glow',
    price: 20000,
    equipSlot: 'frame',
    equipValue: 'ring_emerald',
    badge: 'MID',
    animated: true,
    previewSwatch: 'from-emerald-300 via-teal-400 to-emerald-700',
  },
  {
    id: 'ring_gold',
    category: 'rings',
    tier: 'high',
    name: 'Golden Aura Ring',
    description: 'Spinning 24K golden crest halo for elite contenders',
    price: 50000,
    equipSlot: 'frame',
    equipValue: 'ring_gold',
    badge: 'HIGH',
    animated: true,
    previewSwatch: 'from-amber-200 via-yellow-400 to-amber-700',
  },
  {
    id: 'ring_neon',
    category: 'rings',
    tier: 'high',
    name: 'Neon Electric Ring',
    description: 'High-voltage cyan and blue rotating electric arc ring',
    price: 50000,
    equipSlot: 'frame',
    equipValue: 'ring_neon',
    badge: 'HIGH',
    animated: true,
    previewSwatch: 'from-cyan-300 via-sky-500 to-blue-700',
  },
  // ADMIN-EXCLUSIVE VIP RINGS
  {
    id: 'ring_dragon',
    category: 'rings',
    tier: 'vip',
    name: 'Flame Aura Ring',
    description: 'Blazing animated crimson-amber flame vortex halo',
    price: 0,
    equipSlot: 'frame',
    equipValue: 'ring_dragon',
    badge: 'VIP',
    adminOnly: true,
    animated: true,
    previewSwatch: 'from-yellow-300 via-orange-500 to-red-700',
  },
  {
    id: 'ring_aurora',
    category: 'rings',
    tier: 'vip',
    name: 'Aurora Ring',
    description: 'Spinning prismatic northern-lights aurora decoration',
    price: 0,
    equipSlot: 'frame',
    equipValue: 'ring_aurora',
    badge: 'VIP',
    adminOnly: true,
    animated: true,
    previewSwatch: 'from-emerald-300 via-sky-400 to-fuchsia-500',
  },
  {
    id: 'ring_lightning',
    category: 'rings',
    tier: 'vip',
    name: 'Lightning Ring',
    description: 'Crackling animated electric storm ring around your avatar',
    price: 0,
    equipSlot: 'frame',
    equipValue: 'ring_lightning',
    badge: 'VIP',
    adminOnly: true,
    animated: true,
    previewSwatch: 'from-white via-sky-300 to-indigo-600',
  },
  {
    id: 'ring_diamond',
    category: 'rings',
    tier: 'vip',
    name: 'Crown Ring',
    description: 'Prismatic diamond ring crowned with a shimmering VIP crest',
    price: 0,
    equipSlot: 'frame',
    equipValue: 'ring_diamond',
    badge: 'VIP',
    adminOnly: true,
    animated: true,
    previewSwatch: 'from-cyan-200 via-sky-400 to-violet-500',
  },

  // PROFILE BANNERS
  {
    id: 'banner_slate',
    category: 'banners',
    tier: 'free',
    name: 'Simple Slate Banner',
    description: 'Minimal dark slate arena backdrop for your profile card',
    price: 0,
    equipSlot: 'banner',
    equipValue: 'banner_slate',
    previewSwatch: 'from-slate-700 via-slate-800 to-slate-950',
  },
  {
    id: 'banner_ocean',
    category: 'banners',
    tier: 'mid',
    name: 'Wave Banner',
    description: 'Compact sapphire tide gradient with cool turquoise highlights',
    price: 10000,
    equipSlot: 'banner',
    equipValue: 'banner_ocean',
    badge: 'MID',
    previewSwatch: 'from-cyan-600 via-blue-700 to-indigo-950',
  },
  {
    id: 'banner_sunset',
    category: 'banners',
    tier: 'mid',
    name: 'Sunset Banner',
    description: 'Compact coral, tangerine, and royal dusk horizon banner',
    price: 20000,
    equipSlot: 'banner',
    equipValue: 'banner_sunset',
    badge: 'MID',
    previewSwatch: 'from-amber-400 via-rose-500 to-purple-900',
  },
  {
    id: 'banner_royal_gold',
    category: 'banners',
    tier: 'high',
    name: 'Royal Gold Banner',
    description: 'Velvet obsidian banner brushed with shimmering 24K gold',
    price: 50000,
    equipSlot: 'banner',
    equipValue: 'banner_royal_gold',
    badge: 'HIGH',
    previewSwatch: 'from-amber-300 via-amber-600 to-slate-950',
  },
  // ADMIN-EXCLUSIVE VIP BANNERS
  {
    id: 'banner_vip_aurora',
    category: 'banners',
    tier: 'vip',
    name: 'VIP Aurora Banner',
    description: 'Animated shifting aurora sky gradient profile backdrop',
    price: 0,
    equipSlot: 'banner',
    equipValue: 'banner_vip_aurora',
    badge: 'VIP',
    adminOnly: true,
    animated: true,
    previewSwatch: 'from-emerald-500 via-sky-500 to-fuchsia-600',
  },
  {
    id: 'banner_vip_dragon',
    category: 'banners',
    tier: 'vip',
    name: 'VIP Flame Banner',
    description: 'Animated molten gold & crimson flame backdrop',
    price: 0,
    equipSlot: 'banner',
    equipValue: 'banner_vip_dragon',
    badge: 'VIP',
    adminOnly: true,
    animated: true,
    previewSwatch: 'from-yellow-400 via-orange-600 to-red-900',
  },
  {
    id: CUSTOM_BANNER_ITEM_ID,
    category: 'banners',
    tier: 'vip',
    name: 'Custom Image Banner',
    description: 'Upload artwork or apply a safe HTTPS banner image URL',
    price: 0,
    equipSlot: 'banner',
    equipValue: CUSTOM_BANNER_ITEM_ID,
    badge: 'VIP',
    adminOnly: true,
    previewSwatch: 'from-violet-500 via-fuchsia-500 to-amber-400',
  },

  // DICE SKINS
  {
    id: 'dice_royal',
    category: 'dice_skins',
    tier: 'free',
    name: 'Royal Blue',
    description: 'Crisp ivory tournament cube with classic royal pips',
    price: 0,
    equipSlot: 'diceSkin',
    equipValue: 'dice_royal',
    previewSwatch: 'from-white via-blue-100 to-blue-300',
  },
  {
    id: 'dice_gold',
    category: 'dice_skins',
    tier: 'high',
    name: 'Golden Luxe',
    description: 'Forged 24K gold cube faces with obsidian pips',
    price: 75000,
    equipSlot: 'diceSkin',
    equipValue: 'dice_gold',
    badge: 'LUXE',
    previewSwatch: 'from-amber-200 via-amber-400 to-yellow-700',
  },
  {
    id: 'dice_obsidian',
    category: 'dice_skins',
    tier: 'high',
    name: 'Neon Obsidian',
    description: 'Stealth matte obsidian cube with luminous neon pips',
    price: 125000,
    equipSlot: 'diceSkin',
    equipValue: 'dice_obsidian',
    badge: 'PRO',
    previewSwatch: 'from-slate-800 via-indigo-900 to-cyan-500',
  },

  // BOARD THEMES
  {
    id: 'classic',
    category: 'board_themes',
    tier: 'free',
    name: 'Classic Arena',
    description: 'Traditional tournament frame & crisp ivory board surface',
    price: 0,
    equipSlot: 'boardTheme',
    equipValue: 'classic' satisfies BoardThemeId,
    previewSwatch: 'from-slate-600 to-slate-800',
  },
  {
    id: 'royal',
    category: 'board_themes',
    tier: 'high',
    name: 'Royal Dark Velvet',
    description: 'Deep sapphire & velvet indigo frame with beveled gold trim',
    price: 100000,
    equipSlot: 'boardTheme',
    equipValue: 'royal' satisfies BoardThemeId,
    badge: 'ROYAL',
    previewSwatch: 'from-[#0F2A6B] via-[#1E3A8A] to-amber-500',
  },
  {
    id: 'emerald',
    category: 'board_themes',
    tier: 'high',
    name: 'Emerald Palace',
    description: 'Grand emerald palace velvet tabletop with jade highlights',
    price: 200000,
    equipSlot: 'boardTheme',
    equipValue: 'emerald' satisfies BoardThemeId,
    badge: 'ELITE',
    previewSwatch: 'from-[#064E3B] via-[#0F766E] to-emerald-400',
  },
];

export const DAILY_STREAK_REWARDS: number[] = [
  1000,
  2000,
  3000,
  5000,
  7500,
  10000,
  20000,
];

/** Normalizes legacy frame IDs to current catalog IDs. */
export function normalizeFrameId(frameId?: string): string {
  switch (frameId) {
    case 'frame_gold':
      return 'ring_gold';
    case 'frame_emerald':
      return 'ring_emerald';
    case 'frame_diamond':
      return 'ring_diamond';
    case 'ring_cyber':
      return 'ring_neon';
    case 'ring_basic':
    case 'ring_silver':
    case 'ring_emerald':
    case 'ring_gold':
    case 'ring_neon':
    case 'ring_dragon':
    case 'ring_aurora':
    case 'ring_lightning':
    case 'ring_diamond':
      return frameId;
    default:
      return 'ring_basic';
  }
}

/** Normalizes legacy banner IDs to current VIP catalog IDs. */
export function normalizeBannerId(bannerId?: string): string {
  switch (bannerId) {
    case 'banner_nitro_aurora':
      return 'banner_vip_aurora';
    case 'banner_nitro_dragon':
      return 'banner_vip_dragon';
    case 'banner_nitro_custom':
      return CUSTOM_BANNER_ITEM_ID;
    case 'banner_slate':
    case 'banner_ocean':
    case 'banner_sunset':
    case 'banner_royal_gold':
    case 'banner_vip_aurora':
    case 'banner_vip_dragon':
    case CUSTOM_BANNER_ITEM_ID:
      return bannerId;
    default:
      return 'banner_slate';
  }
}

/**
 * Validates custom banner image URLs to block javascript:, data:, vbscript:, or malformed schemes.
 * Allows only clean http:// or https:// URLs without embedded credentials.
 */
export function sanitizeBannerUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    if (parsed.username || parsed.password) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function isAdminOnlyItem(itemId?: string): boolean {
  if (!itemId) return false;
  const normalizedFrame = normalizeFrameId(itemId);
  const normalizedBanner = normalizeBannerId(itemId);
  return SHOP_CATALOG.some(
    (item) =>
      (item.id === itemId || item.id === normalizedFrame || item.id === normalizedBanner) &&
      item.adminOnly === true
  );
}

export function getVisibleShopCatalog(isAdmin: boolean): ShopItem[] {
  return SHOP_CATALOG.filter((item) => isAdmin || !item.adminOnly);
}

export function getBannerClass(bannerId?: string): string {
  const id = normalizeBannerId(bannerId);
  switch (id) {
    case 'banner_ocean':
      return 'bg-gradient-to-r from-cyan-700 via-blue-800 to-indigo-950';
    case 'banner_sunset':
      return 'bg-gradient-to-r from-amber-500 via-rose-600 to-purple-900';
    case 'banner_royal_gold':
      return 'bg-gradient-to-r from-[#2A1E05] via-amber-700 to-[#0B1228]';
    case 'banner_vip_aurora':
      return 'bg-gradient-to-r from-emerald-500 via-sky-500 via-50% to-fuchsia-600 vip-banner-animated';
    case 'banner_vip_dragon':
      return 'bg-gradient-to-r from-amber-500 via-red-600 via-50% to-orange-950 vip-banner-animated';
    case 'banner_slate':
    default:
      return 'bg-gradient-to-r from-slate-800 via-slate-900 to-[#0B1739]';
  }
}

export function getFrameRingClass(frameId?: string): string {
  const id = normalizeFrameId(frameId);
  switch (id) {
    case 'ring_silver':
      return 'ring-2 ring-slate-200 shadow-[0_0_12px_rgba(226,232,240,0.65)]';
    case 'ring_emerald':
      return 'vip-ring-emerald';
    case 'ring_gold':
      return 'ring-2 ring-amber-400 shadow-[0_0_14px_rgba(250,204,21,0.65)]';
    case 'ring_neon':
      return 'ring-2 ring-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.75)]';
    case 'ring_dragon':
      return 'vip-ring-dragon-glow';
    case 'ring_aurora':
      return 'shadow-[0_0_16px_rgba(167,139,250,0.8)]';
    case 'ring_lightning':
      return 'vip-ring-lightning';
    case 'ring_diamond':
      return 'shadow-[0_0_18px_rgba(103,232,249,0.85)]';
    case 'ring_basic':
    default:
      return 'ring-2 ring-slate-500/70';
  }
}
