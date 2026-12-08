import React, { useState } from 'react';
import { ArrowLeft, Check, Users } from 'lucide-react';
import { HotelImage } from '../components/HotelImage';
import { Lightbox } from '../components/Lightbox';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink } from '../context/RouterContext';
import type { HotelPhoto } from '../types/hotel';

export function RoomDetailPage({ slug }: { slug: string }) {
  const { t, locale, pick, formatMoney, formatNumber } = useLocale();
  const { rooms, settings, getBestPromoForRoom } = usePublicSite();
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const beddingLabel = locale === 'ar' ? 'الأسرّة' : locale === 'en' ? 'Bedding' : 'Literie';
  const orientationLabel = locale === 'ar' ? 'الإطلالة' : locale === 'en' ? 'Orientation' : 'Orientation';

  const room = rooms.find((r) => r.slug === slug) || rooms[0];
  if (!room) return null;

  const others = rooms.filter((r) => r.slug !== room.slug);
  const showRates = settings.websiteIntegration.showPublicRates;
  const bestPromo = getBestPromoForRoom(room.slug, room.basePrice);

  const photoUrls = room.galleryUrls.length > 0 ? room.galleryUrls : [room.imageUrl];
  const lightboxPhotos: HotelPhoto[] = photoUrls.map((url, idx) => ({
    id: `${room.slug}-${idx}`,
    src: url,
    figureNumber: String(idx + 1).padStart(2, '0'),
    category: 'rooms',
    aspect: 'landscape',
    alt: room.name,
    caption: room.name,
    locationNote: room.viewType,
  }));

  return (
    <div className="pt-[64px] lg:pt-[76px]">
      <section className="bg-[#1C2B23] text-[#F7F4EE] py-10 sm:py-12 lg:py-16 border-b border-[#D4AF63]/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-3 sm:space-y-4">
          <AppLink
            to="/rooms"
            className="inline-flex items-center gap-2 text-xs text-[#D4AF63] hover:underline py-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />
            <span>{t.rooms.backToRooms}</span>
          </AppLink>
          <h1 className="type-display text-[#F7F4EE]">{pick(room.name)}</h1>
          <p className="text-[#D4CEC2] text-sm sm:text-base max-w-[60ch] leading-relaxed">{pick(room.subtitle)}</p>
        </div>
      </section>

      <section className="py-12 sm:py-16 bg-stone-canvas">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Photography & Description */}
          <div className="lg:col-span-8 space-y-6 sm:space-y-8">
            <button
              type="button"
              onClick={() => setLightboxIdx(0)}
              className="w-full block overflow-hidden border border-hairline aspect-[3/2] sm:aspect-[16/10] cursor-pointer"
            >
              <HotelImage
                src={photoUrls[0]}
                alt={pick(room.name)}
                crop="landscape"
                priority
                sizes="(max-width: 1024px) 100vw, 880px"
                className="w-full h-full object-cover"
              />
            </button>

            {photoUrls.length > 1 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                {photoUrls.slice(1).map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setLightboxIdx(idx + 1)}
                    className="overflow-hidden border border-hairline aspect-[4/3] cursor-pointer"
                  >
                    <HotelImage src={url} alt={pick(room.name)} crop="landscape" sizes="320px" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-4 pt-4">
              <p className="text-base sm:text-lg text-iron-ink leading-relaxed">
                {pick(room.summary)}
              </p>
              <p className="text-stone-muted leading-relaxed">{pick(room.description)}</p>
            </div>

            {room.highlights.length > 0 && (
              <div className="pt-6 border-t border-hairline space-y-3">
                <h2 className="font-serif text-xl text-iron-ink">{t.rooms.highlightsTitle}</h2>
                <ul className="space-y-2">
                  {room.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-iron-ink">
                      <Check className="w-4 h-4 text-brass shrink-0 mt-0.5" />
                      <span>{pick(h)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {room.amenities.length > 0 && (
              <div className="pt-6 border-t border-hairline space-y-4">
                <h2 className="font-serif text-xl text-iron-ink">{t.rooms.amenitiesTitle}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {room.amenities.map((am, i) => (
                    <div
                      key={i}
                      className="p-3.5 border border-hairline bg-alabaster text-sm text-iron-ink flex items-center gap-2.5"
                    >
                      <Check className="w-4 h-4 text-brass shrink-0" />
                      <span>{pick(am)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sticky Reservation & Specs Panel */}
          <aside className="lg:col-span-4 lg:sticky lg:top-[100px] p-6 sm:p-8 border border-hairline bg-alabaster space-y-6">
            <div>
              {showRates && room.basePrice > 0 ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="font-serif text-3xl text-iron-ink tabular-nums">
                      {formatMoney(
                        bestPromo ? bestPromo.discountedNightly : room.basePrice,
                        settings.currency
                      )}
                    </span>
                    <span className="text-xs text-stone-muted">/ {t.rooms.perNight}</span>
                  </div>
                  {!room.rateConfirmed && (
                    <p className="text-xs text-stone-muted mt-1">{t.rooms.indicativeNote}</p>
                  )}
                </>
              ) : (
                <p className="font-serif text-xl text-iron-ink">{t.rooms.rateOnRequest}</p>
              )}
            </div>

            <dl className="divide-y divide-hairline border-y border-hairline text-sm">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-stone-muted flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-brass" />
                  <span>{t.hero.guests}</span>
                </dt>
                <dd className="text-iron-ink font-medium">
                  {t.rooms.upToGuests} {formatNumber(room.maxGuests)} {t.rooms.guestsWord}
                </dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-stone-muted">{beddingLabel}</dt>
                <dd className="text-iron-ink font-medium text-end">{pick(room.beds)}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-stone-muted">{orientationLabel}</dt>
                <dd className="text-iron-ink font-medium text-end">{pick(room.viewType)}</dd>
              </div>
            </dl>

            <AppLink
              to={`/booking?room=${encodeURIComponent(room.slug)}`}
              className="w-full cs-btn-primary"
            >
              {t.hero.ctaBook}
            </AppLink>

            <p className="text-xs text-stone-muted leading-relaxed">
              {pick(settings.reservationPolicy)}
            </p>
          </aside>
        </div>
      </section>

      {/* Other Rooms */}
      {others.length > 0 && (
        <section className="py-16 bg-alabaster border-t border-hairline">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-8">
            <h2 className="type-h2 text-iron-ink">{t.rooms.otherRooms}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {others.map((r) => (
                <article key={r.slug} className="space-y-3">
                  <AppLink
                    to={`/rooms/${r.slug}`}
                    className="block overflow-hidden border border-hairline aspect-[4/3]"
                  >
                    <HotelImage src={r.imageUrl} alt={pick(r.name)} crop="landscape" sizes="(max-width: 768px) 100vw, 420px" className="w-full h-full object-cover" />
                  </AppLink>
                  <h3 className="font-serif text-lg text-iron-ink">
                    <AppLink to={`/rooms/${r.slug}`} className="hover:text-brass">
                      {pick(r.name)}
                    </AppLink>
                  </h3>
                  <p className="text-xs text-stone-muted">{pick(r.beds)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <Lightbox
        photos={lightboxPhotos}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onSelect={setLightboxIdx}
      />
    </div>
  );
}
