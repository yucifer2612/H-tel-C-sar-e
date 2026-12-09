import React, { useState } from 'react';
import { HotelImage } from '../components/HotelImage';
import { Lightbox } from '../components/Lightbox';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';

export function GalleryPage() {
  const { t, pick } = useLocale();
  const { gallery } = usePublicSite();
  const [category, setCategory] = useState<'all' | 'architecture' | 'views' | 'rooms' | 'dining'>('all');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const visible =
    category === 'all' ? gallery : gallery.filter((p) => p.category === category);

  return (
    <div className="pt-[64px] lg:pt-[76px]">
      <section className="bg-[#221912] text-[#F7F4EE] py-12 sm:py-16 lg:py-20 border-b border-[#D8B15B]/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-3 sm:space-y-4">
          <h1 className="type-display text-[#F7F4EE]">{t.gallery.title}</h1>
          <p className="text-[#D4CEC2] max-w-[60ch] text-sm sm:text-base lg:text-lg leading-relaxed">{t.gallery.subtitle}</p>
        </div>
      </section>

      <section className="py-12 sm:py-16 lg:py-24 bg-stone-canvas">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="flex flex-wrap gap-2 pb-10 border-b border-hairline">
            {(
              [
                ['all', t.gallery.categories.all],
                ['architecture', t.gallery.categories.architecture],
                ['views', t.gallery.categories.views],
                ['rooms', t.gallery.categories.rooms],
                ['dining', t.gallery.categories.dining],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCategory(k)}
                className={`px-4 py-2 text-xs font-medium border rounded-[2px] cursor-pointer transition-colors ${
                  category === k
                    ? 'bg-cypress text-[#F7F4EE] border-cypress'
                    : 'bg-alabaster text-iron-ink border-hairline hover:border-brass'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visible.map((photo, idx) => (
              <figure key={photo.id} className="group border border-hairline bg-alabaster flex flex-col">
                <button
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className="block overflow-hidden aspect-[4/3] w-full cursor-pointer"
                >
                  <HotelImage
                    src={photo.src}
                    alt={pick(photo.alt)}
                    crop="landscape"
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 440px"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </button>
                <figcaption className="p-4 space-y-1 border-t border-hairline">
                  <p className="text-xs text-brass">{pick(photo.locationNote)}</p>
                  <p className="text-sm text-iron-ink leading-snug">{pick(photo.caption)}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <Lightbox
        photos={visible}
        activeIndex={activeIndex}
        onClose={() => setActiveIndex(null)}
        onSelect={setActiveIndex}
      />
    </div>
  );
}
