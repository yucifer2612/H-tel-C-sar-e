import React, { useState } from 'react';
import { Columns2, Users, X } from 'lucide-react';
import { HotelImage } from '../components/HotelImage';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink } from '../context/RouterContext';

export function RoomsPage() {
  const { t, locale, pick, formatMoney, formatNumber } = useLocale();
  const { rooms, settings, getBestPromoForRoom } = usePublicSite();
  const [filter, setFilter] = useState<'all' | 'balcony' | 'double' | 'twin' | 'family'>('all');
  const [compareOpen, setCompareOpen] = useState(false);
  const [photoChoice, setPhotoChoice] = useState<Record<string, string>>({});

  const filtered = filter === 'all' ? rooms : rooms.filter((r) => r.category === filter);
  const showRates = settings.websiteIntegration.showPublicRates;

  const compareLabels =
    locale === 'ar'
      ? {
          title: 'مقارنة فئات الغرف',
          category: 'الفئة',
          view: 'الإطلالة / الاتجاه',
          beds: 'الأسرّة',
          capacity: 'السعة القصوى',
          rate: 'السعر التقديري / الليلة',
          action: 'الإجراء',
          close: 'إغلاق المقارنة',
        }
      : locale === 'en'
        ? {
            title: 'Compare Categories',
            category: 'Category',
            view: 'View / Orientation',
            beds: 'Bedding',
            capacity: 'Max Capacity',
            rate: 'Indicative Rate / Night',
            action: 'Action',
            close: 'Close comparison',
          }
        : {
            title: 'Comparer les catégories',
            category: 'Catégorie',
            view: 'Vue / Orientation',
            beds: 'Literie',
            capacity: 'Capacité max',
            rate: 'Tarif indicatif / nuit',
            action: 'Action',
            close: 'Fermer la comparaison',
          };

  return (
    <div className="pt-[64px] lg:pt-[76px]">
      <section className="relative bg-[#1B140E] text-[#F6F0E6] py-12 sm:py-16 lg:py-22 border-b border-[#DAB45F]/22 overflow-hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 sm:space-y-4">
            <p className="text-xs text-[#DAB45F] font-medium">{t.brand.name} · Cherchell</p>
            <h1 className="type-display text-[#F6F0E6]">{t.rooms.title}</h1>
            <p className="text-[#D4CEC2] max-w-[60ch] text-sm sm:text-base lg:text-lg leading-relaxed">{t.rooms.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setCompareOpen((v) => !v)}
            className="cs-btn-outline-light self-start md:self-auto shrink-0"
          >
            <Columns2 className="w-4 h-4 text-[#DAB45F]" />
            <span>{compareLabels.title}</span>
          </button>
        </div>
      </section>

      <section className="py-12 sm:py-16 lg:py-24 bg-stone-canvas cs-mineral-surface">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          {/* Side-by-Side Comparison Matrix */}
          {compareOpen && (
            <div className="mb-12 border border-hairline-strong bg-surface-card cs-shadow-elevated overflow-hidden">
              <div className="px-6 py-4 bg-[#1B140E] text-[#F6F0E6] flex items-center justify-between">
                <h2 className="font-serif text-lg text-[#DAB45F]">{compareLabels.title}</h2>
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  aria-label={compareLabels.close}
                  className="p-1 text-[#C9C1B3] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start">
                  <thead className="bg-alabaster border-b border-hairline">
                    <tr>
                      <th className="p-4 text-start font-medium text-stone-muted">{compareLabels.category}</th>
                      {rooms.map((r) => (
                        <th key={r.slug} className="p-4 text-start font-serif text-sm text-iron-ink min-w-[200px]">
                          {pick(r.name)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    <tr>
                      <td className="p-4 text-stone-muted font-medium">{compareLabels.view}</td>
                      {rooms.map((r) => (
                        <td key={r.slug} className="p-4 text-iron-ink">{pick(r.viewType)}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-4 text-stone-muted font-medium">{compareLabels.beds}</td>
                      {rooms.map((r) => (
                        <td key={r.slug} className="p-4 text-iron-ink">{pick(r.beds)}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-4 text-stone-muted font-medium">{compareLabels.capacity}</td>
                      {rooms.map((r) => (
                        <td key={r.slug} className="p-4 text-iron-ink tabular-nums">
                          {formatNumber(r.maxGuests)} {t.rooms.guestsWord}
                        </td>
                      ))}
                    </tr>
                    {showRates && (
                      <tr>
                        <td className="p-4 text-stone-muted font-medium">{compareLabels.rate}</td>
                        {rooms.map((r) => (
                          <td key={r.slug} className="p-4 font-serif text-base text-brass tabular-nums">
                            {formatMoney(r.basePrice, settings.currency)}
                          </td>
                        ))}
                      </tr>
                    )}
                    <tr>
                      <td className="p-4 text-stone-muted font-medium">{compareLabels.action}</td>
                      {rooms.map((r) => (
                        <td key={r.slug} className="p-4">
                          <AppLink
                            to={`/booking?room=${encodeURIComponent(r.slug)}`}
                            className="cs-btn-primary py-2 px-4 text-xs"
                          >
                            {t.rooms.book}
                          </AppLink>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Filter Bar */}
          <div className="flex flex-wrap gap-2 pb-10 border-b border-hairline">
            {(
              [
                ['all', t.rooms.filterAll],
                ['balcony', t.rooms.filterBalcony],
                ['double', t.rooms.filterDouble],
                ['twin', t.rooms.filterTwin],
                ['family', t.rooms.filterFamily],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-4 py-2 text-xs font-medium border rounded-[2px] cursor-pointer transition-colors ${
                  filter === k
                    ? 'bg-cypress text-[#F6F0E6] border-cypress'
                    : 'bg-surface-card text-iron-ink border-hairline hover:border-brass'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-14 space-y-20">
            {filtered.map((room, idx) => {
              const bestPromo = getBestPromoForRoom(room.slug, room.basePrice);
              const activePhoto = photoChoice[room.slug] || room.imageUrl;
              const thumbs = room.galleryUrls.length > 0 ? room.galleryUrls : [room.imageUrl];
              return (
                <article
                  key={room.slug}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center pb-16 border-b border-hairline last:border-b-0"
                >
                  <div className={`lg:col-span-7 space-y-3 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                    <AppLink
                      to={`/rooms/${room.slug}`}
                      className="group relative block overflow-hidden cs-editorial-frame p-1.5 sm:p-2 aspect-[3/2] sm:aspect-[16/10]"
                    >
                      <HotelImage
                        src={activePhoto}
                        alt={pick(room.name)}
                        crop="landscape"
                        sizes="(max-width: 1024px) 100vw, 760px"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                      {bestPromo && showRates && (
                        <span className="absolute top-4 end-4 sm:top-5 sm:end-5 px-2.5 py-1 bg-crimson text-[#F6F0E6] text-xs font-medium">
                          {bestPromo.badgeText}
                        </span>
                      )}
                    </AppLink>
                    {thumbs.length > 1 && (
                      <div className="flex items-center gap-2 sm:gap-2.5">
                        {thumbs.map((url, i) => (
                          <button
                            key={url}
                            type="button"
                            aria-label={`${pick(room.name)} vue ${i + 1}`}
                            onClick={() => setPhotoChoice((p) => ({ ...p, [room.slug]: url }))}
                            className={`w-16 h-12 sm:w-20 sm:h-14 overflow-hidden border cursor-pointer ${
                              activePhoto === url
                                ? 'border-brass ring-1 ring-brass'
                                : 'border-hairline opacity-70 hover:opacity-100'
                            }`}
                          >
                            <HotelImage src={url} alt="" crop="landscape" sizes="96px" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={`lg:col-span-5 space-y-5 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                    <p className="text-xs text-brass font-medium">{pick(room.viewType)}</p>
                    <h2 className="type-h3 text-iron-ink">
                      <AppLink to={`/rooms/${room.slug}`} className="hover:text-brass transition-colors">
                        {pick(room.name)}
                      </AppLink>
                    </h2>
                    <p className="text-sm text-stone-muted leading-relaxed">{pick(room.description)}</p>

                    <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-stone-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-brass" />
                        {t.rooms.upToGuests} {formatNumber(room.maxGuests)} {t.rooms.guestsWord}
                      </span>
                      <span>{pick(room.beds)}</span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {room.amenities.slice(0, 5).map((am, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 text-[11px] bg-surface-card border border-hairline text-iron-ink"
                        >
                          {pick(am)}
                        </span>
                      ))}
                    </div>

                    <div className="pt-5 border-t border-hairline flex flex-wrap items-center justify-between gap-4">
                      <div>
                        {showRates && room.basePrice > 0 ? (
                          <>
                            <span className="font-serif text-2xl sm:text-3xl text-iron-ink tabular-nums">
                              {formatMoney(
                                bestPromo ? bestPromo.discountedNightly : room.basePrice,
                                settings.currency
                              )}
                            </span>
                            <span className="text-xs text-stone-muted ms-1.5">/ {t.rooms.perNight}</span>
                            {!room.rateConfirmed && (
                              <p className="text-[11px] text-stone-muted">{t.rooms.indicativeNote}</p>
                            )}
                          </>
                        ) : (
                          <span className="text-sm text-stone-muted">{t.rooms.rateOnRequest}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-4">
                        <AppLink
                          to={`/booking?room=${encodeURIComponent(room.slug)}`}
                          className="cs-btn-primary py-2.5 px-5"
                        >
                          {t.rooms.book}
                        </AppLink>
                        <AppLink
                          to={`/rooms/${room.slug}`}
                          className="text-sm text-stone-muted hover:text-iron-ink underline underline-offset-4 decoration-brass/60"
                        >
                          {t.rooms.inspect}
                        </AppLink>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
