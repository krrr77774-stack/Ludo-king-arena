import React from 'react';

export const CRUNCHY_COIN_SRC =
  '/assets/aistudio/e6a3cef825c1f5bd97224d421c0443cb9f8b45bae4e976059faad4ce6ef1e1d5_e97aba70.png';

interface CrunchyCoinIconProps {
  size?: number;
  className?: string;
}

/**
 * Crunchy gold dice coin artwork matching the attached reference image.
 */
export const CrunchyCoinIcon: React.FC<CrunchyCoinIconProps> = ({
  size = 18,
  className = '',
}) => (
  <img
    src={CRUNCHY_COIN_SRC}
    alt="Coin"
    width={size}
    height={size}
    draggable={false}
    className={`inline-block shrink-0 rounded-full object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)] select-none ${className}`}
    style={{ width: size, height: size }}
  />
);

/**
 * Shared Tailwind typography classes matching the warm yellow/amber Crunchy coin palette
 * with heavy weight (800/900) and dark outline shadow for crisp readability.
 */
export const CRUNCHY_COIN_TEXT_CLASS =
  'font-mono-num font-black tracking-tight text-[#FFE347] [text-shadow:0_1.5px_0_#78350F,0_2px_5px_rgba(0,0,0,0.85)]';
