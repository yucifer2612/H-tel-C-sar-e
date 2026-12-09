import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, MapPin, Minus, Plus, Sparkles, Users } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CherchellMap } from '../components/CherchellMap';
import { CherchellWeatherBadge } from '../components/CherchellWeatherBadge';
import { DateRangeCalendar } from '../components/DateRangeCalendar';
import { GuestReviewsSection } from '../components/GuestReviewsSection';
import {
  HotelImage,
  getHotelImageFocalClass,
  getHotelImageWebpSources,
} from '../components/HotelImage';
import { Lightbox } from '../components/Lightbox';
import { Reveal } from '../components/Reveal';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink, useRouter } from '../context/RouterContext';
import { useSiteControl } from '../context/SiteControlContext';
import { calculateNights, getDefaultStayDates } from '../lib/booking';
import { VERIFIED_CHERCHELL_PLACES, type VerifiedCherchellPlaceId } from '../lib/mapNavigation';

const ROMAN_NUMERALS = ['I', 'II', 'III'];

export function HomePage() {
  const { t, locale, pick, formatMoney, formatNumber, formatDate } = useLocale();
  const { rooms, gallery, diningVenues, eventSpaces, promotions, cms, settings, getBestPromoForRoom } =
    usePublicSite();
  const { navigate } = useRouter();
  const { patchBookingDraft } = useSiteControl();
  const prefersReduced = useReducedMotion();

  const defaults = getDefaultStayDates();
  const [checkIn, setCheckIn] = useState(defaults.checkIn);
  const [checkOut, setCheckOut] = useState(defaults.checkOut);
  const [adults, setAdults] = useState(2);
  const [calOpen, setCalOpen] = useState(false);
  const calRef = useRef<HTMLDivElement>(null);

  const [heroView, setHeroView] = useState<'night' | 'day'>('night');
  const [activeChapter, setActiveChapter] = useState(2);
  const [roomFilter, setRoomFilter] = useState<'all' | 'balcony' | 'double' | 'twin' | 'family'>('all');
  const [roomPhotoChoice, setRoomPhotoChoice] = useState<Record<string, string>>({});
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<VerifiedCherchellPlaceId>('hotel-cesaree');

  useEffect(() => {
    if (!calOpen) return;
    const onDown = (e: MouseEvent) => {
      if (calRef.current && !calRef.current.contains(e.target as Node)) setCalOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCalOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [calOpen]);

  const heroHeadline =
    (locale === 'ar' ? cms?.hero?.headlineAr : locale === 'en' ? cms?.hero?.headlineEn : cms?.hero?.headlineFr) ||
    (locale === 'ar' ? 'إرث سيزاري العريق' : locale === 'en' ? 'The Heritage of Césarée' : 'L’Héritage de Césarée');
  const heroSubheadline =
    (locale === 'ar'
      ? cms?.hero?.subheadlineAr
      : locale === 'en'
        ? cms?.hero?.subheadlineEn
        : cms?.hero?.subheadlineFr) || t.brand.tagline;

  const heritageTitle =
    (locale === 'ar'
      ? cms?.heritage?.titleAr
      : locale === 'en'
        ? cms?.heritage?.titleEn
        : cms?.heritage?.titleFr) || t.heritage.title;
  const heritageLead =
    (locale === 'ar'
      ? cms?.heritage?.leadAr
      : locale === 'en'
        ? cms?.heritage?.leadEn
        : cms?.heritage?.leadFr) || t.heritage.lead;
  const heritageBody =
    (locale === 'ar'
      ? cms?.heritage?.bodyAr
      : locale === 'en'
        ? cms?.heritage?.bodyEn
        : cms?.heritage?.bodyFr) || t.heritage.body;

  const filteredRooms =
    roomFilter === 'all' ? rooms : rooms.filter((r) => r.category === roomFilter);
  const showRates = settings.websiteIntegration.showPublicRates;
  const restaurantVenue = diningVenues.find((d) => d.venueType === 'restaurant') || diningVenues[0];
  const cafeVenue = diningVenues.find((d) => d.venueType === 'cafe') || diningVenues[1];
  const nights = calculateNights(checkIn, checkOut);

  const heroMainImg = heroView === 'night' ? '/images/facade-night.jpg' : '/images/balcony-lighthouse-view.jpg';
  const heroInsetImg = heroView === 'night' ? '/images/balcony-lighthouse-view.jpg' : '/images/facade-night.jpg';
  const heroMainMeta = getHotelImageWebpSources(heroMainImg);
  const heroMainFocal = getHotelImageFocalClass(heroMainImg, 'hero');

  const heroSwitchLabels = {
    fr: { night: 'Façade historique · Nuit', day: 'Balcons · Phare & Mer', view: 'Voir' },
    en: { night: 'Historic Facade · Night', day: 'Balconies · Lighthouse & Sea', view: 'View' },
    ar: { night: 'الواجهة التاريخية · ليلاً', day: 'الشرفات · المنارة والبحر', view: 'عرض' },
  }[locale];

  const diningEyebrow =
    locale === 'ar'
      ? 'شرشال · فن المائدة'
      : locale === 'en'
        ? 'Cherchell · Culinary Heritage'
        : 'Cherchell · Art de la Table';

  const promoCodeLabel = locale === 'ar' ? 'الرمز' : 'Code';

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const safeOut = checkOut && checkOut > checkIn ? checkOut : defaults.checkOut;
    patchBookingDraft({ checkIn, checkOut: safeOut, adults });
    navigate(`/booking?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(safeOut)}&adults=${adults}`);
  };

  return (
    <div>
      {/* ===================================================================
          1. CINEMATIC PALACE HERO — DAY & NIGHT CHERCHELL DIALOGUE
         =================================================================== */}
      <section
        data-testid="hero-section"
        className="relative min-h-[78svh] sm:min-h-[84svh] lg:min-h-[92vh] flex flex-col justify-between bg-[#0F1914] text-[#F6F2EA]"
      >
        <div className="absolute inset-0 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.picture
              key={heroMainImg}
              initial={prefersReduced ? false : { opacity: 0.45, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.35 }}
              transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
              className="block w-full h-full"
            >
              {heroMainMeta && (
                <source
                  type="image/webp"
                  srcSet={`${heroMainMeta.webp720} 720w, ${heroMainMeta.webpFull} ${heroMainMeta.width}w`}
                  sizes="100vw"
                />
              )}
              <img
                src={heroMainImg}
                alt={t.brand.name}
                width={heroMainMeta?.width || 1024}
                height={heroMainMeta?.height || 682}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className={`w-full h-full object-cover ${heroMainFocal}`}
              />
            </motion.picture>
          </AnimatePresence>

          {/* Mobile Vertical Scrim: lets illuminated architecture breathe above while anchoring crisp ivory contrast below */}
          <div
            aria-hidden="true"
            className="lg:hidden absolute inset-0 bg-gradient-to-b from-[#0A120E]/72 via-[#0F1914]/30 to-[#0F1914]/96"
          />
          <div
            aria-hidden="true"
            className="lg:hidden absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#0F1914] via-[#0F1914]/76 to-transparent"
          />

          {/* Desktop Editorial Directional Scrim (mirrors cleanly in Arabic RTL) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#0C1410]/92 via-[#121F18]/64 to-[#0F1914]/26"
          />
          <div
            aria-hidden="true"
            className="hidden lg:block absolute inset-0 bg-gradient-to-t from-[#0F1914] via-transparent to-[#0F1914]/48"
          />
        </div>

        <div className="h-[64px] lg:h-[88px] shrink-0" />

        {/* Main Editorial Composition */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-12 pt-14 pb-6 sm:py-12 lg:py-16 grid grid-cols-1 xl:grid-cols-12 gap-10 xl:gap-12 items-end">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            className="xl:col-span-7 space-y-4 sm:space-y-5 lg:space-y-6"
          >
            <div className="inline-flex items-center gap-2.5 sm:gap-3 text-[11px] sm:text-xs lg:text-sm text-[#D9B66B] font-medium">
              <span className="w-7 sm:w-10 h-[1px] bg-[#D9B66B] shrink-0" aria-hidden="true" />
              <span>{t.hero.placeNote}</span>
            </div>

            <h1 className="type-display text-[#F6F2EA] max-w-[14ch] drop-shadow-[0_4px_22px_rgba(0,0,0,0.42)]">
              {heroHeadline}
            </h1>

            <p className="text-[0.95rem] sm:text-base lg:text-lg text-[#EAE4D8]/95 max-w-[42ch] sm:max-w-[54ch] leading-[1.6] sm:leading-relaxed">
              {heroSubheadline}
            </p>

            {/* Balanced Mobile & Editorial Desktop CTAs */}
            <div className="pt-1.5 sm:pt-2 grid grid-cols-1 min-[350px]:grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-4">
              <AppLink
                to="/booking"
                data-testid="hero-book-cta"
                className="cs-btn-brass min-h-[44px] py-2.5 px-3.5 sm:py-[0.85rem] sm:px-[1.8rem] text-[13px] sm:text-sm text-center"
              >
                {t.hero.ctaBook}
              </AppLink>
              <AppLink
                to="/heritage"
                data-testid="hero-story-cta"
                className="cs-btn-outline-light min-h-[44px] py-2.5 px-3.5 sm:py-[0.82rem] sm:px-[1.7rem] text-[13px] sm:text-sm text-center"
              >
                {t.hero.ctaStory}
              </AppLink>
            </div>

            {/* Subtle Perspective Switcher */}
            <div className="pt-1 sm:pt-3 flex flex-wrap items-center gap-2">
              {(
                [
                  ['night', heroSwitchLabels.night],
                  ['day', heroSwitchLabels.day],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setHeroView(mode)}
                  aria-pressed={heroView === mode}
                  className={`min-h-[36px] px-3 py-1.5 text-[11.5px] sm:text-xs border backdrop-blur-sm rounded-[2px] transition-colors cursor-pointer ${
                    heroView === mode
                      ? 'bg-[#D9B66B]/22 border-[#D9B66B] text-[#F6F2EA] font-medium'
                      : 'bg-[#0F1914]/52 border-[#F6F2EA]/22 text-[#C9C1B3] hover:border-[#D9B66B]/60 hover:text-[#F6F2EA]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </motion.div>

          {/* Desktop Arched Portal Vignette */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="hidden xl:flex xl:col-span-5 justify-end"
          >
            <button
              type="button"
              onClick={() => setHeroView((v) => (v === 'night' ? 'day' : 'night'))}
              className="group text-start w-[310px] 2xl:w-[345px] p-3 bg-[#18271F]/88 border border-[#D9B66B]/38 backdrop-blur-md cs-shadow-elevated cursor-pointer transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="cs-arch-frame overflow-hidden aspect-[4/5] border border-[#D9B66B]/30">
                <HotelImage
                  src={heroInsetImg}
                  alt={t.hero.vignetteCaption}
                  crop="portrait"
                  sizes="345px"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
              </div>
              <div className="pt-3 px-1 pb-1 flex items-center justify-between gap-2">
                <span className="text-xs text-[#D4CEC2] leading-snug">
                  {heroView === 'night' ? heroSwitchLabels.day : heroSwitchLabels.night}
                </span>
                <span className="text-[11px] text-[#D9B66B] shrink-0">{heroSwitchLabels.view}</span>
              </div>
            </button>
          </motion.div>
        </div>

        {/* Floating Travertine & Brass Concierge Booking Ledger */}
        <div className="relative z-30 max-w-5xl w-full mx-auto px-4 sm:px-8 lg:px-10 pt-2 pb-16 sm:pb-12 lg:pb-14 lg:-mb-12">
          <div
            ref={calRef}
            className="relative bg-surface-card text-iron-ink border border-hairline-strong cs-shadow-elevated"
          >
            <form
              onSubmit={handleHeroSearch}
              className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-hairline"
            >
              {/* Dual-Date Trigger */}
              <button
                type="button"
                onClick={() => setCalOpen((v) => !v)}
                className="md:col-span-5 px-4 sm:px-5 py-3.5 sm:py-4 text-start hover:bg-alabaster transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-brass shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-[11px] text-stone-muted">
                      {t.hero.checkIn} — {t.hero.checkOut}
                    </span>
                    <span className="block font-serif text-[0.9rem] sm:text-base text-iron-ink mt-0.5 tabular-nums truncate">
                      {formatDate(checkIn)} — {checkOut ? formatDate(checkOut) : '…'}
                    </span>
                  </div>
                </div>
                {nights > 0 && (
                  <span className="px-2 py-1 text-[11px] sm:text-xs font-medium bg-stone-canvas border border-hairline text-brass tabular-nums shrink-0">
                    {t.booking.nights(nights)}
                  </span>
                )}
              </button>

              {/* Guest Stepper */}
              <div className="md:col-span-4 px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Users className="w-4 h-4 sm:w-5 sm:h-5 text-brass shrink-0" aria-hidden="true" />
                  <div>
                    <span className="block text-[11px] text-stone-muted">{t.hero.guests}</span>
                    <span className="block font-serif text-[0.92rem] sm:text-base text-iron-ink mt-0.5 tabular-nums">
                      {formatNumber(adults)} {adults === 1 ? t.hero.adultSingular : t.hero.adultPlural}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Moins d'adultes"
                    onClick={() => setAdults((n) => Math.max(1, n - 1))}
                    className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center border border-hairline hover:border-brass text-iron-ink rounded-[2px] cursor-pointer transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Plus d'adultes"
                    onClick={() => setAdults((n) => Math.min(3, n + 1))}
                    className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center border border-hairline hover:border-brass text-iron-ink rounded-[2px] cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Submit Action */}
              <div className="md:col-span-3 p-3 flex items-center">
                <button type="submit" className="w-full h-full min-h-[44px] cs-btn-primary py-3">
                  <span>{t.hero.checkAvailability}</span>
                </button>
              </div>
            </form>

            {/* Popover Heritage Calendar */}
            <AnimatePresence>
              {calOpen && (
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.18 }}
                  className="absolute start-0 top-full mt-2 z-50 w-full md:w-[680px]"
                >
                  <DateRangeCalendar
                    checkIn={checkIn}
                    checkOut={checkOut}
                    onChange={(ci, co) => {
                      setCheckIn(ci);
                      setCheckOut(co);
                      if (ci && co) setCalOpen(false);
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* ===================================================================
          2. HISTORICAL STORYTELLING — ARCHITECTURAL DIPTYCH & CHRONOLOGY
         =================================================================== */}
      <section className="pt-14 sm:pt-20 lg:pt-32 pb-16 sm:pb-20 lg:pb-28 bg-stone-canvas cs-mineral-surface">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-14 lg:gap-16 items-start">
            <Reveal className="lg:col-span-6 space-y-5 sm:space-y-7">
              <div className="space-y-3 sm:space-y-4">
                <p className="text-xs font-medium text-brass">{t.brand.motto}</p>
                <h2 className="type-h2 text-iron-ink">{heritageTitle}</h2>
              </div>

              <p className="cs-dropcap text-[0.95rem] sm:text-lg text-iron-ink leading-[1.68] sm:leading-relaxed max-w-[56ch]">
                {heritageLead}
              </p>

              <p className="text-sm sm:text-base text-stone-muted leading-[1.7] max-w-[56ch]">
                {heritageBody}
              </p>

              {/* Classical Sequence Timeline */}
              <div className="pt-3 sm:pt-5 space-y-3.5 sm:space-y-4">
                <div className="cs-ornament-rule">
                  <span className="text-xs font-serif italic text-brass px-2">
                    {t.heritage.timelineTitle}
                  </span>
                </div>

                <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2 sm:gap-2.5">
                  {t.heritage.chapters.map((ch, idx) => (
                    <button
                      key={ch.period}
                      type="button"
                      onClick={() => setActiveChapter(idx)}
                      className={`relative overflow-hidden p-3 sm:p-3.5 text-start border transition-colors rounded-[2px] cursor-pointer ${
                        activeChapter === idx
                          ? 'border-[#18271F] bg-[#18271F] text-[#F6F2EA] cs-shadow-soft'
                          : 'border-hairline bg-surface-card text-iron-ink hover:border-brass'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`font-serif text-2xl sm:text-3xl absolute end-2.5 top-1 opacity-15 select-none ${
                          activeChapter === idx ? 'text-[#D9B66B]' : 'text-brass'
                        }`}
                      >
                        {ROMAN_NUMERALS[idx]}
                      </span>
                      <span
                        className={`block text-[11px] font-medium ${
                          activeChapter === idx ? 'text-[#D9B66B]' : 'text-brass'
                        }`}
                      >
                        {ch.period}
                      </span>
                      <span className="mt-1 block font-serif text-[0.86rem] sm:text-sm leading-snug pe-5">
                        {ch.title}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="p-5 sm:p-6 border border-hairline bg-surface-card cs-shadow-soft">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h3 className="font-serif text-base sm:text-lg text-iron-ink">
                      {t.heritage.chapters[activeChapter].title}
                    </h3>
                    <span className="text-xs text-brass font-medium">
                      {t.heritage.chapters[activeChapter].period}
                    </span>
                  </div>
                  <p className="text-sm text-stone-muted leading-relaxed">
                    {t.heritage.chapters[activeChapter].text}
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <AppLink to="/heritage" className="cs-btn-outline">
                  {t.heritage.readMore}
                </AppLink>
              </div>
            </Reveal>

            {/* Overlapping Architectural Photo Diptych */}
            <Reveal delay={0.12} className="lg:col-span-6 space-y-6 sm:space-y-8">
              <div className="relative pb-2 sm:pb-16">
                <div className="cs-editorial-frame p-2 sm:p-2.5">
                  <HotelImage
                    src="/images/balcony-crimson-awning.jpg"
                    alt={t.heritage.title}
                    crop="landscape"
                    sizes="(max-width: 1024px) 100vw, 680px"
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
                <div className="hidden sm:block absolute bottom-0 end-6 w-56 lg:w-64 p-2 bg-surface-card border border-hairline-strong cs-shadow-elevated">
                  <HotelImage
                    src="/images/balcony-lighthouse-view.jpg"
                    alt={t.hero.vignetteCaption}
                    crop="landscape"
                    sizes="260px"
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
              </div>

              <blockquote className="ps-4 sm:ps-6 border-s-2 border-crimson font-serif italic text-base sm:text-xl text-iron-ink leading-relaxed max-w-[46ch]">
                {t.heritage.quote}
              </blockquote>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================================================================
          3. ROOMS & ACCOMMODATION — ASYMMETRIC MAGAZINE SHOWCASE
         =================================================================== */}
      <section className="py-16 sm:py-20 lg:py-28 bg-alabaster border-y border-hairline">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6 pb-6 sm:pb-8 border-b border-hairline">
            <div className="max-w-2xl space-y-2.5 sm:space-y-3">
              <h2 className="type-h2 text-iron-ink">{t.rooms.title}</h2>
              <p className="text-sm sm:text-base text-stone-muted max-w-[58ch] leading-relaxed">
                {t.rooms.subtitle}
              </p>
            </div>
            <AppLink to="/rooms" className="cs-btn-primary self-start lg:self-auto shrink-0">
              {t.rooms.viewAll}
            </AppLink>
          </div>

          <div className="mt-5 sm:mt-6 flex flex-wrap items-center gap-2">
            {(
              [
                ['all', t.rooms.filterAll],
                ['balcony', t.rooms.filterBalcony],
                ['double', t.rooms.filterDouble],
                ['twin', t.rooms.filterTwin],
                ['family', t.rooms.filterFamily],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoomFilter(key)}
                className={`min-h-[38px] px-3.5 sm:px-4 py-2 text-xs font-medium border rounded-[2px] transition-colors cursor-pointer ${
                  roomFilter === key
                    ? 'bg-cypress text-[#F6F2EA] border-cypress'
                    : 'bg-surface-card text-iron-ink border-hairline hover:border-brass'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-10 sm:mt-14 space-y-14 sm:space-y-20">
            {filteredRooms.map((room, index) => {
              const bestPromo = getBestPromoForRoom(room.slug, room.basePrice);
              const reverse = index % 2 === 1;
              const activePhoto = roomPhotoChoice[room.slug] || room.imageUrl;
              const thumbs = room.galleryUrls.length > 0 ? room.galleryUrls : [room.imageUrl];

              return (
                <Reveal key={room.slug}>
                  <article className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-14 items-center pb-12 sm:pb-16 border-b border-hairline last:border-b-0 last:pb-0">
                    <div className={`lg:col-span-7 space-y-2.5 sm:space-y-3 ${reverse ? 'lg:order-2' : ''}`}>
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
                          <span className="absolute top-4 end-4 sm:top-5 sm:end-5 px-2.5 py-1 bg-crimson text-[#F6F2EA] text-xs font-medium tabular-nums shadow-md">
                            {bestPromo.badgeText}
                          </span>
                        )}
                      </AppLink>

                      {/* Multi-angle Authentic Thumbnail Selector */}
                      {thumbs.length > 1 && (
                        <div className="flex items-center gap-2 sm:gap-2.5">
                          {thumbs.map((url, tIdx) => (
                            <button
                              key={url}
                              type="button"
                              aria-label={`${pick(room.name)} photo ${tIdx + 1}`}
                              onClick={() =>
                                setRoomPhotoChoice((prev) => ({ ...prev, [room.slug]: url }))
                              }
                              className={`w-16 h-12 sm:w-20 sm:h-14 overflow-hidden border transition-opacity cursor-pointer ${
                                activePhoto === url
                                  ? 'border-brass ring-1 ring-brass opacity-100'
                                  : 'border-hairline opacity-70 hover:opacity-100'
                              }`}
                            >
                              <HotelImage
                                src={url}
                                alt=""
                                crop="landscape"
                                sizes="96px"
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className={`lg:col-span-5 space-y-4 sm:space-y-5 ${reverse ? 'lg:order-1' : ''}`}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-brass font-medium">{pick(room.viewType)}</span>
                        <span className="text-stone-muted tabular-nums">
                          {room.editorialIndex}
                        </span>
                      </div>

                      <h3 className="type-h3 text-iron-ink">
                        <AppLink to={`/rooms/${room.slug}`} className="hover:text-brass transition-colors">
                          {pick(room.name)}
                        </AppLink>
                      </h3>

                      <p className="text-sm sm:text-base text-stone-muted leading-relaxed">
                        {pick(room.summary)}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-muted pt-0.5">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-brass" aria-hidden="true" />
                          {t.rooms.upToGuests} {formatNumber(room.maxGuests)} {t.rooms.guestsWord}
                        </span>
                        <span>{pick(room.beds)}</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {room.amenities.slice(0, 4).map((am, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 text-[11px] bg-stone-canvas border border-hairline text-iron-ink"
                          >
                            {pick(am)}
                          </span>
                        ))}
                      </div>

                      <div className="pt-4 sm:pt-5 border-t border-hairline flex flex-wrap items-center justify-between gap-4">
                        <div>
                          {showRates && room.basePrice > 0 ? (
                            <>
                              <div className="flex items-baseline gap-2">
                                <span className="font-serif text-2xl sm:text-3xl text-iron-ink tabular-nums">
                                  {formatMoney(
                                    bestPromo ? bestPromo.discountedNightly : room.basePrice,
                                    settings.currency
                                  )}
                                </span>
                                {bestPromo && (
                                  <span className="text-xs text-stone-muted line-through tabular-nums">
                                    {formatMoney(room.basePrice, settings.currency)}
                                  </span>
                                )}
                                <span className="text-xs text-stone-muted">/ {t.rooms.perNight}</span>
                              </div>
                              {!room.rateConfirmed && (
                                <p className="text-[11px] text-stone-muted mt-0.5">
                                  {t.rooms.indicativeNote}
                                </p>
                              )}
                            </>
                          ) : (
                            <span className="text-sm text-stone-muted">{t.rooms.rateOnRequest}</span>
                          )}
                        </div>

                        <div className="flex items-center gap-4">
                          <AppLink
                            to={`/booking?room=${encodeURIComponent(room.slug)}`}
                            className="cs-btn-primary py-2.5 px-5 text-xs sm:text-sm min-h-[42px]"
                          >
                            {t.rooms.book}
                          </AppLink>
                          <AppLink
                            to={`/rooms/${room.slug}`}
                            className="text-sm font-medium text-stone-muted hover:text-iron-ink underline underline-offset-4 decoration-brass/60 py-2"
                          >
                            {t.rooms.inspect}
                          </AppLink>
                        </div>
                      </div>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================
          4. RESTAURANT & SALON DE THÉ — DEEP CYPRESS DRAMATIC INTERLUDE
         =================================================================== */}
      <section className="py-16 sm:py-20 lg:py-28 bg-[#18271F] text-[#F6F2EA] relative overflow-hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-12 lg:gap-16 items-center">
            <Reveal className="lg:col-span-6">
              <div className="p-2 sm:p-2.5 border border-[#D9B66B]/30 bg-[#0F1914]/60 cs-shadow-elevated">
                <HotelImage
                  src={restaurantVenue?.imageUrl || '/images/restaurant-hall.jpg'}
                  alt={pick(restaurantVenue?.name) || t.dining.restaurantHeading}
                  crop="portrait"
                  sizes="(max-width: 1024px) 100vw, 660px"
                  className="w-full aspect-[4/4] sm:aspect-[4/3] lg:aspect-[4/5] object-cover"
                />
              </div>
            </Reveal>

            <Reveal delay={0.1} className="lg:col-span-6 space-y-6 sm:space-y-8">
              <div className="space-y-3 sm:space-y-4">
                <span className="inline-flex items-center gap-2 text-xs text-[#D9B66B] font-medium">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{diningEyebrow}</span>
                </span>
                <h2 className="type-h2 text-[#F6F2EA]">{t.dining.title}</h2>
                <p className="text-sm sm:text-base text-[#D4CEC2] leading-relaxed max-w-[54ch]">
                  {t.dining.subtitle}
                </p>
              </div>

              {restaurantVenue && (
                <div className="pt-5 sm:pt-6 border-t border-[#F6F2EA]/14 space-y-2.5 sm:space-y-3">
                  <h3 className="font-serif text-lg sm:text-xl text-[#D9B66B]">{pick(restaurantVenue.name)}</h3>
                  <p className="text-sm text-[#E5E0D5] leading-relaxed">
                    {pick(restaurantVenue.description)}
                  </p>
                  <p className="text-xs text-[#C9C1B3]">{pick(restaurantVenue.hours)}</p>
                </div>
              )}

              {cafeVenue && (
                <div className="pt-5 sm:pt-6 border-t border-[#F6F2EA]/14 space-y-2.5 sm:space-y-3">
                  <h3 className="font-serif text-lg sm:text-xl text-[#D9B66B]">{pick(cafeVenue.name)}</h3>
                  <p className="text-sm text-[#E5E0D5] leading-relaxed">
                    {pick(cafeVenue.description)}
                  </p>
                  <p className="text-xs text-[#C9C1B3]">{pick(cafeVenue.hours)}</p>
                </div>
              )}

              <div className="pt-1 sm:pt-2">
                <AppLink to="/dining" className="cs-btn-brass">
                  {t.dining.discoverMore}
                </AppLink>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================================================================
          5. EVENTS & CONFERENCES
         =================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-stone-canvas border-b border-hairline">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-16 items-start">
            <Reveal className="lg:col-span-5 space-y-4">
              <h2 className="type-h2 text-iron-ink">{t.events.title}</h2>
              <p className="text-sm sm:text-base text-stone-muted leading-relaxed">{t.events.subtitle}</p>
              <p className="text-xs text-stone-muted pt-3 border-t border-hairline leading-relaxed">
                {t.events.capacityNotice}
              </p>
              <div className="pt-2 sm:pt-3">
                <AppLink to="/events" className="cs-btn-primary">
                  {t.events.discoverMore}
                </AppLink>
              </div>
            </Reveal>

            <Reveal delay={0.1} className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
              {eventSpaces.map((space) => (
                <div
                  key={space.id}
                  className="p-5 sm:p-6 border border-hairline bg-surface-card cs-shadow-soft flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <h3 className="font-serif text-lg sm:text-xl text-iron-ink">{pick(space.name)}</h3>
                    <p className="text-sm text-stone-muted leading-relaxed">
                      {pick(space.description)}
                    </p>
                    <ul className="pt-2 space-y-1.5">
                      {space.setupOptions.slice(0, 4).map((opt, idx) => (
                        <li key={idx} className="text-xs text-iron-ink flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-brass shrink-0" aria-hidden="true" />
                          <span>{pick(opt)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="text-xs text-stone-muted pt-3 border-t border-hairline">
                    {pick(space.capacityNote)}
                  </p>
                </div>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================================================================
          6. CURATED EDITORIAL GALLERY STRIP
         =================================================================== */}
      <section className="py-16 sm:py-20 lg:py-24 bg-alabaster border-b border-hairline">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 pb-8 sm:pb-10">
            <div className="max-w-2xl space-y-2.5">
              <h2 className="type-h2 text-iron-ink">{t.gallery.title}</h2>
              <p className="text-sm sm:text-base text-stone-muted">{t.gallery.subtitle}</p>
            </div>
            <AppLink to="/gallery" className="cs-btn-outline self-start md:self-auto">
              {t.gallery.viewAll}
            </AppLink>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-4">
            {gallery.slice(0, 6).map((photo, idx) => {
              const spanClass =
                idx === 0
                  ? 'md:col-span-7 aspect-[3/2] md:aspect-[16/10]'
                  : idx === 1
                    ? 'md:col-span-5 aspect-[3/2] md:aspect-auto'
                    : 'md:col-span-3 aspect-[3/2] md:aspect-[4/3]';
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className={`group relative overflow-hidden border border-hairline bg-surface-card text-start cursor-pointer ${spanClass}`}
                >
                  <HotelImage
                    src={photo.src}
                    alt={pick(photo.alt)}
                    crop="landscape"
                    sizes={idx === 0 ? '(max-width: 768px) 100vw, 58vw' : '(max-width: 768px) 100vw, 33vw'}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  <span className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5 bg-gradient-to-t from-[#0F1914]/90 via-[#0F1914]/38 to-transparent text-xs text-[#F6F2EA] opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                    {pick(photo.caption)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================
          7. LOCATION & CHERCHELL GATEWAY
         =================================================================== */}
      <section className="py-16 sm:py-20 lg:py-28 bg-stone-canvas">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-12 items-start">
            <Reveal className="lg:col-span-5 space-y-5 sm:space-y-6">
              <div className="space-y-3">
                <h2 className="type-h2 text-iron-ink">{t.location.title}</h2>
                <p className="text-sm sm:text-base text-stone-muted">{t.location.subtitle}</p>
              </div>

              <div className="p-4 border border-hairline bg-surface-card cs-shadow-soft flex items-start gap-3 text-sm">
                <MapPin className="w-4 h-4 text-crimson shrink-0 mt-1" aria-hidden="true" />
                <div>
                  <p className="text-xs text-stone-muted">{t.location.addressLabel}</p>
                  <p className="text-iron-ink font-medium">{pick(settings.address)}</p>
                  <p dir="ltr" className="text-xs text-stone-muted tabular-nums mt-0.5">
                    {settings.coordinates}
                  </p>
                </div>
              </div>

              <CherchellWeatherBadge />

              <div className="space-y-2.5 pt-2">
                <h3 className="font-serif text-base text-iron-ink">{t.location.nearbyTitle}</h3>
                <div className="divide-y divide-hairline border-y border-hairline">
                  {VERIFIED_CHERCHELL_PLACES.map((place, idx) => (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => setSelectedPlace(place.id)}
                      className={`w-full py-3 px-3 text-start transition-colors cursor-pointer flex items-start gap-3 ${
                        selectedPlace === place.id
                          ? 'bg-cypress text-[#F6F2EA]'
                          : 'hover:bg-alabaster text-iron-ink'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-6 h-6 shrink-0 rounded-full border text-[10px] font-bold tabular-nums flex items-center justify-center ${
                          selectedPlace === place.id
                            ? 'bg-[#D9B66B] text-[#0F1914] border-[#D9B66B]'
                            : 'bg-surface-card text-brass border-hairline-strong'
                        }`}
                      >
                        {idx === 0 ? '★' : String(idx).padStart(2, '0')}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-serif text-sm">{pick(place.name)}</span>
                        <span
                          className={`block text-xs mt-0.5 ${
                            selectedPlace === place.id ? 'text-[#D4CEC2]' : 'text-stone-muted'
                          }`}
                        >
                          {pick(place.description)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-stone-muted">{t.location.nearbyNote}</p>
              </div>
            </Reveal>

            <Reveal delay={0.1} className="lg:col-span-7">
              <CherchellMap
                selectedPlaceId={selectedPlace}
                onSelectPlace={setSelectedPlace}
                heightClass="h-[360px] sm:h-[460px] lg:h-[580px]"
              />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================================================================
          8. OFFERS + REVIEWS
         =================================================================== */}
      {promotions.length > 0 && (
        <section className="py-14 sm:py-16 bg-[#18271F] text-[#F6F2EA] border-t border-[#D9B66B]/22">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
            <h2 className="type-h2 text-[#F6F2EA] mb-6 sm:mb-8">{t.offers.title}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="p-5 sm:p-6 border border-[#D9B66B]/30 bg-[#0F1914]/75 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-serif text-lg sm:text-xl text-[#D9B66B]">{pick(promo.title)}</h3>
                      <span className="px-2.5 py-1 text-xs font-semibold bg-[#D9B66B] text-[#0F1914] tabular-nums shrink-0">
                        {promo.discountType === 'percentage'
                          ? `−${promo.discountValue}%`
                          : `−${formatMoney(promo.discountValue, settings.currency)}`}
                      </span>
                    </div>
                    <p className="text-sm text-[#D4CEC2]">{pick(promo.description)}</p>
                  </div>
                  <div className="pt-4 border-t border-[#F6F2EA]/12 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#C9C1B3]">
                      {promoCodeLabel} : <strong className="text-[#F6F2EA]">{promo.code}</strong> · {t.offers.minNights} :{' '}
                      {promo.minNights}
                    </span>
                    <AppLink
                      to={`/booking?promo=${encodeURIComponent(promo.code)}`}
                      className="cs-btn-outline-light py-2 px-4 text-xs min-h-[38px]"
                    >
                      {t.offers.useCode}
                    </AppLink>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <GuestReviewsSection />

      <Lightbox
        photos={gallery}
        activeIndex={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onSelect={setLightboxIdx}
      />
    </div>
  );
}
