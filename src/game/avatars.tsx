import React from 'react';
import {
  CUSTOM_BANNER_ITEM_ID,
  getBannerClass,
  getFrameRingClass,
  normalizeBannerId,
  normalizeFrameId,
  sanitizeBannerUrl,
} from './shopCatalog.ts';
import type { AvatarType } from './types.ts';

export interface AvatarOption {
  id: string;
  label: string;
  bg: string;
  accent: string;
}

/**
 * 6+ distinct free default preset icons + bot icons.
 */
export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'crown', label: 'Crown', bg: '#1E293B', accent: '#FACC15' },
  { id: 'knight', label: 'Knight', bg: '#1E3A8A', accent: '#E2E8F0' },
  { id: 'wolf', label: 'Wolf', bg: '#334155', accent: '#38BDF8' },
  { id: 'phoenix', label: 'Phoenix', bg: '#7C2D12', accent: '#FB923C' },
  { id: 'tiger', label: 'Tiger', bg: '#713F12', accent: '#FBBF24' },
  { id: 'shield', label: 'Shield', bg: '#064E3B', accent: '#34D399' },
  { id: 'owl', label: 'Owl', bg: '#312E81', accent: '#93C5FD' },
  { id: 'robot', label: 'Bot', bg: '#1E293B', accent: '#38BDF8' },
];

export const FREE_DEFAULT_AVATARS = AVATAR_OPTIONS.slice(0, 6);

export async function compressImageToSquareDataUrl(
  file: File,
  size = 192
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function compressImageToBannerDataUrl(
  file: File,
  width = 640,
  height = 240
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read banner image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid banner image format.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        const targetRatio = width / height;
        const srcRatio = img.width / img.height;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (srcRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function getSpinGradientForRing(ringId: string): string | null {
  switch (ringId) {
    case 'ring_gold':
      return 'conic-gradient(from 0deg, #fde047, #b45309, #fef08a, #d97706, #fde047)';
    case 'ring_neon':
      return 'conic-gradient(from 0deg, #22d3ee, #0284c7, #67e8f9, #1d4ed8, #22d3ee)';
    case 'ring_dragon':
      return 'conic-gradient(from 0deg, #fef08a, #f97316, #dc2626, #7c2d12, #fb923c, #fef08a)';
    case 'ring_aurora':
      return 'conic-gradient(from 0deg, #34d399, #38bdf8, #a78bfa, #f472b6, #34d399)';
    case 'ring_lightning':
      return 'conic-gradient(from 0deg, #f8fafc, #38bdf8, #1e40af, #bae6fd, #ffffff, #0ea5e9, #f8fafc)';
    case 'ring_diamond':
      return 'conic-gradient(from 0deg, #e0f2fe, #67e8f9, #818cf8, #f5d0fe, #bae6fd, #e0f2fe)';
    default:
      return null;
  }
}

/**
 * Exclusive VIP Crown / Gem badge rendered next to Admin's display name when enabled.
 */
export const VipBadge: React.FC<{ size?: number; className?: string }> = ({
  size = 15,
  className = '',
}) => (
  <span
    title="VIP Crown Badge"
    className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-fuchsia-500 to-cyan-400 p-[2px] shadow-[0_0_8px_rgba(232,121,249,0.75)] ${className}`}
    style={{ width: size, height: size }}
  >
    <svg viewBox="0 0 24 24" className="w-full h-full" aria-hidden="true">
      <path
        d="M3 18L5 7L9.5 11.5L12 5L14.5 11.5L19 7L21 18H3Z"
        fill="#FFFFFF"
      />
    </svg>
  </span>
);

/**
 * Profile Banner background used in ProfileModal, Cosmetics Shop live preview, UID Search cards, and Admin Studio.
 */
export const ProfileBanner: React.FC<{
  bannerId?: string;
  customBannerDataUrl?: string;
  customBannerUrl?: string;
  className?: string;
  children?: React.ReactNode;
}> = ({ bannerId, customBannerDataUrl, customBannerUrl, className = '', children }) => {
  const normalizedId = normalizeBannerId(bannerId);
  const safeExternalUrl = sanitizeBannerUrl(customBannerUrl);
  const safeDataUrl =
    customBannerDataUrl && customBannerDataUrl.startsWith('data:image/jpeg;base64,')
      ? customBannerDataUrl
      : undefined;
  const activeCustomSrc =
    normalizedId === CUSTOM_BANNER_ITEM_ID ? (safeDataUrl || safeExternalUrl) : undefined;
  const bgClass = activeCustomSrc ? 'bg-slate-900' : getBannerClass(normalizedId);

  return (
    <div
      className={`relative overflow-hidden ${bgClass} ${className}`}
      style={
        activeCustomSrc
          ? {
              backgroundImage: `url("${activeCustomSrc.replace(/"/g, '%22')}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : undefined
      }
    >
      {/* Subtle sheen overlay for legibility */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
      <div className="relative z-10 h-full w-full">{children}</div>
    </div>
  );
};

export const PlayerAvatar: React.FC<{
  avatarId: string;
  avatarType?: AvatarType;
  customPhotoDataUrl?: string;
  frameId?: string;
  size?: number;
  className?: string;
}> = ({
  avatarId,
  avatarType = 'preset',
  customPhotoDataUrl,
  frameId,
  size = 36,
  className = '',
}) => {
  const opt = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
  const normalizedRing = normalizeFrameId(frameId);
  const spinGradient = getSpinGradientForRing(normalizedRing);
  const frameClass = getFrameRingClass(normalizedRing);
  const isFastSpin =
    normalizedRing === 'ring_lightning' || normalizedRing === 'ring_dragon';
  const showCrownCrest = normalizedRing === 'ring_diamond' && size >= 30;
  const ringPadding = size >= 44 ? 3 : 2.5;

  const innerContent =
    avatarType === 'custom' && customPhotoDataUrl ? (
      <img
        src={customPhotoDataUrl}
        alt="Profile avatar"
        width={size}
        height={size}
        className="block rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    ) : (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        className="block rounded-full"
        aria-hidden="true"
      >
        <circle cx="20" cy="20" r="20" fill={opt.bg} />
        {opt.id === 'crown' && (
          <path
            d="M10 27L12 15L17.5 20L20 13L22.5 20L28 15L30 27H10Z"
            fill={opt.accent}
            stroke="#FFF"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        )}
        {opt.id === 'knight' && (
          <g>
            <path
              d="M13 28V16C13 11.5 16 9 20 9C24 9 27 11.5 27 16V28L20 31L13 28Z"
              fill={opt.accent}
            />
            <rect x="15.5" y="16" width="9" height="2.6" rx="1.2" fill="#0F172A" />
            <path d="M20 18.5V27" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M17 11.5L20 7.5L23 11.5" fill="#FACC15" />
          </g>
        )}
        {opt.id === 'wolf' && (
          <g>
            <path d="M10 11L16 16L12 24Z" fill={opt.accent} />
            <path d="M30 11L24 16L28 24Z" fill={opt.accent} />
            <path d="M12 17L20 12L28 17L25 27L20 30L15 27Z" fill={opt.accent} />
            <path d="M16 24L20 29L24 24Z" fill="#E0F2FE" />
            <circle cx="16.8" cy="20" r="1.4" fill="#0F172A" />
            <circle cx="23.2" cy="20" r="1.4" fill="#0F172A" />
          </g>
        )}
        {opt.id === 'phoenix' && (
          <g>
            <path
              d="M20 9C23 13 28 14 29 20C27 21 25 20.5 24 23C25 26 22 29 20 31C18 29 15 26 16 23C15 20.5 13 21 11 20C12 14 17 13 20 9Z"
              fill={opt.accent}
            />
            <path d="M20 15L22.5 20.5L20 25L17.5 20.5Z" fill="#FDE047" />
          </g>
        )}
        {opt.id === 'tiger' && (
          <g>
            <circle cx="12.5" cy="14" r="3.2" fill={opt.accent} />
            <circle cx="27.5" cy="14" r="3.2" fill={opt.accent} />
            <circle cx="20" cy="21.5" r="9" fill={opt.accent} />
            <path d="M18 14L20 17L22 14" stroke="#713F12" strokeWidth="1.8" fill="none" />
            <circle cx="16.5" cy="20" r="1.5" fill="#0F172A" />
            <circle cx="23.5" cy="20" r="1.5" fill="#0F172A" />
            <path d="M17.5 24.5H22.5L20 26.5Z" fill="#713F12" />
          </g>
        )}
        {opt.id === 'shield' && (
          <g>
            <path
              d="M12 12L20 9L28 12V20C28 25 24 28.5 20 30.5C16 28.5 12 25 12 20V12Z"
              fill={opt.accent}
              stroke="#ECFDF5"
              strokeWidth="1.2"
            />
            <path d="M20 13.5V26.5M15.5 19H24.5" stroke="#064E3B" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}
        {opt.id === 'owl' && (
          <g>
            <circle cx="20" cy="21" r="9.5" fill={opt.accent} />
            <circle cx="16.5" cy="19.5" r="3.4" fill="#FFFFFF" />
            <circle cx="23.5" cy="19.5" r="3.4" fill="#FFFFFF" />
            <circle cx="16.5" cy="19.5" r="1.5" fill="#0F172A" />
            <circle cx="23.5" cy="19.5" r="1.5" fill="#0F172A" />
            <path d="M18.5 23L20 26L21.5 23Z" fill="#FBBF24" />
          </g>
        )}
        {opt.id === 'robot' && (
          <g>
            <rect x="11" y="13" width="18" height="15" rx="4" fill={opt.accent} />
            <line x1="20" y1="8" x2="20" y2="13" stroke="#94A3B8" strokeWidth="2" />
            <circle cx="20" cy="8" r="2" fill="#FACC15" />
            <rect x="14" y="17.5" width="4" height="3.5" rx="1" fill="#0F172A" />
            <rect x="22" y="17.5" width="4" height="3.5" rx="1" fill="#0F172A" />
            <rect x="15.5" y="23.5" width="9" height="2" rx="1" fill="#0F172A" />
          </g>
        )}
      </svg>
    );

  // Rotating VIP animated gradient ring
  if (spinGradient) {
    const outerSize = size + ringPadding * 2;
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${frameClass} ${className}`}
        style={{ width: outerSize, height: outerSize }}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-full ${
            isFastSpin ? 'vip-ring-spin-fast' : 'vip-ring-spin'
          }`}
          style={{ background: spinGradient }}
        />
        <span className="relative z-10 rounded-full bg-slate-950 p-[1px]">
          {innerContent}
        </span>
        {showCrownCrest && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
          >
            <svg width={Math.max(12, Math.round(size * 0.34))} height={Math.max(10, Math.round(size * 0.28))} viewBox="0 0 24 20">
              <path
                d="M2 17L4 5L9 10.5L12 3L15 10.5L20 5L22 17H2Z"
                fill="#67E8F9"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${frameClass} ${className}`}
      style={{ width: size, height: size }}
    >
      {innerContent}
    </span>
  );
};
