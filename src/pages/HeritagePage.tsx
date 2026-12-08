import React from 'react';
import { HotelImage } from '../components/HotelImage';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink } from '../context/RouterContext';

export function HeritagePage() {
  const { t, locale } = useLocale();
  const { cms } = usePublicSite();

  const title =
    (locale === 'ar' ? cms?.heritage?.titleAr : locale === 'en' ? cms?.heritage?.titleEn : cms?.heritage?.titleFr) ||
    t.heritage.title;
  const lead =
    (locale === 'ar' ? cms?.heritage?.leadAr : locale === 'en' ? cms?.heritage?.leadEn : cms?.heritage?.leadFr) ||
    t.heritage.lead;
  const body =
    (locale === 'ar' ? cms?.heritage?.bodyAr : locale === 'en' ? cms?.heritage?.bodyEn : cms?.heritage?.bodyFr) ||
    t.heritage.body;

  return (
    <div className="pt-[64px] lg:pt-[76px]">
      {/* Architectural Monograph Header */}
      <section className="bg-[#1C2B23] text-[#F7F4EE] py-12 sm:py-16 lg:py-24 border-b border-[#D4AF63]/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-center">
          <div className="lg:col-span-6 space-y-4 sm:space-y-5">
            <p className="text-xs text-[#D4AF63] font-medium">{t.hero.placeNote}</p>
            <h1 className="type-display text-[#F7F4EE]">{title}</h1>
            <p className="text-sm sm:text-base lg:text-lg text-[#DFD9CD] leading-relaxed max-w-[54ch]">
              {lead}
            </p>
          </div>
          <div className="lg:col-span-6">
            <div className="overflow-hidden border border-[#D4AF63]/28">
              <HotelImage
                src="/images/facade-night.jpg"
                alt={title}
                crop="landscape"
                priority
                sizes="(max-width: 1024px) 100vw, 680px"
                className="w-full aspect-[3/2] sm:aspect-[16/10] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Narrative & Verified Timeline */}
      <section className="py-14 sm:py-20 lg:py-24 bg-stone-canvas">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 space-y-12 sm:space-y-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-7 space-y-5">
              <h2 className="type-h2 text-iron-ink">{t.heritage.timelineTitle}</h2>
              <p className="text-stone-muted leading-relaxed">{body}</p>
              <div className="pt-6 space-y-6">
                {t.heritage.chapters.map((chapter, idx) => (
                  <div
                    key={chapter.period}
                    className="p-6 border border-hairline bg-alabaster flex flex-col sm:flex-row gap-5"
                  >
                    <div className="sm:w-36 shrink-0">
                      <span className="font-serif text-lg text-brass block">{chapter.period}</span>
                      <span className="text-[11px] text-stone-muted">0{idx + 1}</span>
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-serif text-xl text-iron-ink">{chapter.title}</h3>
                      <p className="text-sm text-stone-muted leading-relaxed">{chapter.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5 sm:space-y-6">
              <div className="overflow-hidden border border-hairline">
                <HotelImage
                  src="/images/balcony-lighthouse-view.jpg"
                  alt="Balcony view of Cherchell lighthouse"
                  crop="landscape"
                  sizes="(max-width: 1024px) 100vw, 480px"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
              <div className="overflow-hidden border border-hairline">
                <HotelImage
                  src="/images/balcony-crimson-awning.jpg"
                  alt="Wrought iron balcony and crimson awning"
                  crop="landscape"
                  sizes="(max-width: 1024px) 100vw, 480px"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
          </div>

          {/* Heritage vs Contemporary 2024 Renovation Distinction */}
          <div className="pt-12 border-t border-hairline space-y-8">
            <h2 className="type-h2 text-iron-ink">{t.heritage.distinctionTitle}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="p-8 border border-hairline bg-alabaster space-y-3">
                <h3 className="font-serif text-xl text-iron-ink">{t.heritage.distinctionHeritage}</h3>
                <p className="text-sm text-stone-muted leading-relaxed">
                  {t.heritage.distinctionHeritageText}
                </p>
              </div>
              <div className="p-8 border border-hairline bg-alabaster space-y-3">
                <h3 className="font-serif text-xl text-iron-ink">{t.heritage.distinctionModern}</h3>
                <p className="text-sm text-stone-muted leading-relaxed">
                  {t.heritage.distinctionModernText}
                </p>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap gap-4">
              <AppLink to="/rooms" className="cs-btn-primary">
                {t.rooms.viewAll}
              </AppLink>
              <AppLink to="/booking" className="cs-btn-outline">
                {t.hero.ctaBook}
              </AppLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
