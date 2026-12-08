import React, { useState } from 'react';
import { BRAND_LOGO_PATH, BRAND_LOGO_SOLID_PATH } from '../data/hotelData';

interface BrandCrestProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  tone?: 'light' | 'dark';
  className?: string;
}

export function BrandCrest({
  size = 'md',
  showWordmark = true,
  tone = 'light',
  className = '',
}: BrandCrestProps) {
  const [src, setSrc] = useState(BRAND_LOGO_PATH);

  const imgDims =
    size === 'sm'
      ? 'h-10 w-10'
      : size === 'lg'
        ? 'h-20 w-20'
        : 'h-12 w-12';

  const textPrimary = tone === 'light' ? 'text-[#F7F4EE]' : 'text-iron-ink';
  const textSub = tone === 'light' ? 'text-[#D4AF63]' : 'text-brass';

  return (
    <span className={`inline-flex items-center gap-3 select-none ${className}`}>
      <img
        src={src}
        alt="Hôtel Césarée — Histoire et Culture"
        onError={() => {
          if (src !== BRAND_LOGO_SOLID_PATH) setSrc(BRAND_LOGO_SOLID_PATH);
        }}
        className={`${imgDims} object-contain shrink-0 ${
          src === BRAND_LOGO_SOLID_PATH ? 'rounded-sm bg-black p-0.5' : ''
        }`}
      />
      {showWordmark && (
        <span className="flex flex-col leading-tight text-start">
          <span className={`font-serif text-[1.05rem] sm:text-[1.15rem] tracking-[0.02em] ${textPrimary}`}>
            Hôtel Césarée
          </span>
          <span className={`text-[11px] font-medium tracking-[0.06em] opacity-90 ${textSub}`}>
            Cherchell · Histoire &amp; Culture
          </span>
        </span>
      )}
    </span>
  );
}
