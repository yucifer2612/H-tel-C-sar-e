import React from 'react';

interface ImageAssetMeta {
  width: number;
  height: number;
  webpFull: string;
  webp720: string;
  focalHero?: string;
  focalLandscape: string;
  focalPortrait: string;
}

const KNOWN_ASSETS: Record<string, ImageAssetMeta> = {
  '/images/facade-night.jpg': {
    width: 1024,
    height: 682,
    webpFull: '/images/facade-night.webp',
    webp720: '/images/facade-night-720.webp',
    focalHero: 'object-[36%_38%] md:object-center',
    focalLandscape: 'object-[46%_48%]',
    focalPortrait: 'object-[36%_42%]',
  },
  '/images/balcony-lighthouse-view.jpg': {
    width: 1024,
    height: 682,
    webpFull: '/images/balcony-lighthouse-view.webp',
    webp720: '/images/balcony-lighthouse-view-720.webp',
    focalHero: 'object-[44%_42%] md:object-center',
    focalLandscape: 'object-[48%_44%]',
    focalPortrait: 'object-[44%_44%]',
  },
  '/images/balcony-crimson-awning.jpg': {
    width: 1024,
    height: 661,
    webpFull: '/images/balcony-crimson-awning.webp',
    webp720: '/images/balcony-crimson-awning-720.webp',
    focalLandscape: 'object-[50%_38%]',
    focalPortrait: 'object-[48%_40%]',
  },
  '/images/restaurant-hall.jpg': {
    width: 768,
    height: 1024,
    webpFull: '/images/restaurant-hall.webp',
    webp720: '/images/restaurant-hall-720.webp',
    focalLandscape: 'object-[50%_74%]',
    focalPortrait: 'object-[50%_62%]',
  },
  '/images/room-double-classic.jpg': {
    width: 1024,
    height: 682,
    webpFull: '/images/room-double-classic.webp',
    webp720: '/images/room-double-classic-720.webp',
    focalLandscape: 'object-[50%_52%]',
    focalPortrait: 'object-[46%_50%]',
  },
  '/images/room-family-triple.jpg': {
    width: 1024,
    height: 682,
    webpFull: '/images/room-family-triple.webp',
    webp720: '/images/room-family-triple-720.webp',
    focalLandscape: 'object-[52%_54%]',
    focalPortrait: 'object-[58%_52%]',
  },
  '/images/room-triple-spacious.jpg': {
    width: 1024,
    height: 648,
    webpFull: '/images/room-triple-spacious.webp',
    webp720: '/images/room-triple-spacious-720.webp',
    focalLandscape: 'object-[48%_56%]',
    focalPortrait: 'object-[42%_56%]',
  },
  '/images/room-twin-heritage.jpg': {
    width: 1024,
    height: 682,
    webpFull: '/images/room-twin-heritage.webp',
    webp720: '/images/room-twin-heritage-720.webp',
    focalLandscape: 'object-[50%_54%]',
    focalPortrait: 'object-[52%_54%]',
  },
  '/images/room-twin-wide.jpg': {
    width: 1024,
    height: 682,
    webpFull: '/images/room-twin-wide.webp',
    webp720: '/images/room-twin-wide-720.webp',
    focalLandscape: 'object-[52%_55%]',
    focalPortrait: 'object-[56%_55%]',
  },
};

export function getHotelImageFocalClass(
  src: string,
  crop: 'hero' | 'landscape' | 'portrait' = 'landscape'
): string {
  const meta = KNOWN_ASSETS[src];
  if (!meta) return 'object-center';
  if (crop === 'hero') return meta.focalHero || meta.focalLandscape;
  if (crop === 'portrait') return meta.focalPortrait;
  return meta.focalLandscape;
}

export function getHotelImageWebpSources(src: string): { webpFull: string; webp720: string; width: number; height: number } | null {
  const meta = KNOWN_ASSETS[src];
  if (!meta) return null;
  return {
    webpFull: meta.webpFull,
    webp720: meta.webp720,
    width: meta.width,
    height: meta.height,
  };
}

interface HotelImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  alt: string;
  crop?: 'hero' | 'landscape' | 'portrait';
  sizes?: string;
  priority?: boolean;
  pictureClassName?: string;
  disableAutoFocal?: boolean;
}

export function HotelImage({
  src,
  alt,
  crop = 'landscape',
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 720px',
  priority = false,
  className = 'w-full h-full object-cover',
  pictureClassName = 'block w-full h-full bg-stone-canvas',
  disableAutoFocal = false,
  ...rest
}: HotelImageProps) {
  const meta = KNOWN_ASSETS[src];
  const focalClass = disableAutoFocal ? '' : getHotelImageFocalClass(src, crop);
  const mergedClass = `${className} ${focalClass}`.trim();

  if (!meta) {
    return (
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : undefined}
        className={mergedClass}
        {...rest}
      />
    );
  }

  return (
    <picture className={pictureClassName}>
      <source
        type="image/webp"
        srcSet={`${meta.webp720} 720w, ${meta.webpFull} ${meta.width}w`}
        sizes={sizes}
      />
      <img
        src={src}
        alt={alt}
        width={meta.width}
        height={meta.height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : undefined}
        className={mergedClass}
        {...rest}
      />
    </picture>
  );
}
