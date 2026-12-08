import React, { useState } from 'react';
import { useLocale } from '../context/LocaleContext';
import { BRAND_LOGO_PATH, BRAND_LOGO_SOLID_PATH } from '../data/hotelData';

interface BrandCrestProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  compact?: boolean;
  tone?: 'light' | 'dark';
  className?: string;
}

export function BrandCrest({
  size = 'md',
  showWordmark = true,
  compact = false,
  tone = 'light',
  className = '',
}: BrandCrestProps) {
  const { locale, t } = useLocale();
  const [fallbackLevel, setFallbackLevel] = useState<0 | 1 | 2>(0);

  const prefer320 = size === 'lg';
  const webpSrc = prefer320 ? '/brand/hotel-cesaree-logo-320.webp' : '/brand/hotel-cesaree-logo-160.webp';
  const pngSrc = prefer320 ? '/brand/hotel-cesaree-logo-320.png' : '/brand/hotel-cesaree-logo-160.png';

  const imgSrc =
    fallbackLevel === 0 ? pngSrc : fallbackLevel === 1 ? BRAND_LOGO_PATH : BRAND_LOGO_SOLID_PATH;

  const imgDims =
    size === 'xs'
      ? 'h-8 w-8'
      : size === 'sm'
        ? compact
          ? 'h-8 w-8 sm:h-9 sm:w-9'
          : 'h-9 w-9 sm:h-10 sm:w-10'
        : size === 'lg'
          ? 'h-16 w-16 sm:h-20 sm:w-20'
          : compact
            ? 'h-8 w-8 sm:h-10 sm:w-10'
            : 'h-9 w-9 sm:h-11 sm:w-11 lg:h-12 lg:w-12';

  const textPrimary = tone === 'light' ? 'text-[#F6F2EA]' : 'text-iron-ink';
  const textSub = tone === 'light' ? 'text-[#D9B66B]' : 'text-brass';

  const shortSub = locale === 'ar' ? 'شرشال' : 'Cherchell';
  const fullSub = locale === 'ar' ? 'شرشال · تاريخ وثقافة' : 'Cherchell · Histoire & Culture';

  return (
    <span className={`inline-flex items-center gap-2.5 sm:gap-3 select-none min-w-0 ${className}`}>
      <picture className="shrink-0 block">
        {fallbackLevel === 0 && <source type="image/webp" srcSet={webpSrc} />}
        <img
          src={imgSrc}
          alt={`${t.brand.name} — ${t.brand.motto}`}
          width={prefer320 ? 320 : 160}
          height={prefer320 ? 306 : 153}
          decoding="async"
          onError={() => {
            if (fallbackLevel < 2) setFallbackLevel((l) => (l + 1) as 0 | 1 | 2);
          }}
          className={`${imgDims} object-contain shrink-0 transition-[width,height] duration-300 ease-out ${
            fallbackLevel === 2 ? 'rounded-sm bg-black p-0.5' : ''
          }`}
        />
      </picture>

      {showWordmark && (
        <span className="flex flex-col leading-none text-start min-w-0">
          <span
            translate={locale === 'ar' ? undefined : 'no'}
            className={`font-serif truncate transition-[font-size] duration-300 ${
              compact
                ? 'text-[0.96rem] sm:text-[1.06rem]'
                : 'text-[1.02rem] sm:text-[1.14rem]'
            } ${locale === 'ar' ? 'tracking-normal leading-[1.25]' : 'tracking-[0.02em] leading-[1.15]'} ${textPrimary}`}
          >
            {t.brand.name}
          </span>
          <span
            className={`mt-1 truncate font-medium opacity-92 ${
              compact ? 'text-[9.5px] sm:text-[10.5px]' : 'text-[10px] sm:text-[11px]'
            } ${locale === 'ar' ? 'tracking-normal' : 'tracking-[0.06em]'} ${textSub}`}
          >
            <span className="sm:hidden">{shortSub}</span>
            <span className="hidden sm:inline">{fullSub}</span>
          </span>
        </span>
      )}
    </span>
  );
}
