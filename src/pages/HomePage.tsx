import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, Check, MapPin, Minus, Plus, Sparkles, Users } from 'lucide-react';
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

  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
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

  const HERO_DURATION_MS = 7200;
  const heroSlides = [
    {
      id: 'facade',
      num: '01',
      img: '/images/facade-night.jpg',
      focal: 'object-[56%_36%] sm:object-[54%_34%] lg:object-[58%_30%]',
      label:
        locale === 'ar'
          ? 'الواجهة التاريخية'
          : locale === 'en'
            ? 'Historic Facade'
            : 'Façade Historique',
      caption:
        locale === 'ar'
          ? 'معمار شرشال المضيء ليلاً'
          : locale === 'en'
            ? 'Illuminated arches · Night'
            : 'Arches illuminées · Nuit',
    },
    {
      id: 'balcony',
      num: '02',
      img: '/images/balcony-lighthouse-view.jpg',
      focal: 'object-center',
      label:
        locale === 'ar'
          ? 'الشرفات والمنارة'
          : locale === 'en'
            ? 'Balconies & Lighthouse'
            : 'Balcons & Phare',
      caption:
        locale === 'ar'
          ? 'إطلالة على البحر المتوسط'
          : locale === 'en'
            ? 'Mediterranean horizon'
            : 'Horizon méditerranéen',
    },
    {
      id: 'rooms',
      num: '03',
      img: '/images/room-family-triple.jpg',
      focal: 'object-[50%_58%]',
      label:
        locale === 'ar'
          ? 'الغرف والسكينة'
          : locale === 'en'
            ? 'Rooms & Serenity'
            : 'Chambres & Quiétude',
      caption:
        locale === 'ar'
          ? 'تجديد معاصر · 2024'
          : locale === 'en'
            ? 'Restored comfort · 2024'
            : 'Réhabilitation · 2024',
    },
  ] as const;

  useEffect(() => {
    if (prefersReduced || heroPaused || calOpen) return;
    const id = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % heroSlides.length);
    }, HERO_DURATION_MS);
    return () => window.clearInterval(id);
  }, [prefersReduced, heroPaused, calOpen, heroSlides.length]);

  const activeSlide = heroSlides[heroIdx] || heroSlides[0];
  const heroMainImg = activeSlide.img;
  const heroMainMeta = getHotelImageWebpSources(heroMainImg);
  const heroMainFocal = activeSlide.focal || getHotelImageFocalClass(heroMainImg, 'hero');
  const isRtl = locale === 'ar';

  const isDefaultFrHeadline =
    locale === 'fr' && heroHeadline.replace(/’/g, "'").trim().toLowerCase() === "l'héritage de césarée";
  const isDefaultEnHeadline =
    locale === 'en' && heroHeadline.trim().toLowerCase() === 'the heritage of césarée';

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
          1. CINEMATIC PALACE HERO — LIVING 3-SCENE MONOGRAPH OF CÉSARÉE
         =================================================================== */}
      <section
        data-testid="hero-section"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        className="relative min-h-[86svh] sm:min-h-[88svh] lg:min-h-[90vh] lg:max-h-[1040px] flex flex-col justify-between bg-[#0E0A07] text-[#FAF4E8]"
      >
        {/* Full-Bleed Atmospheric Photography with Slow Ken Burns Breath */}
        <div className="absolute inset-0 overflow-hidden">
          <AnimatePresence mode="sync">
            <motion.picture
              key={activeSlide.id}
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 1.07 }}
              animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1.01 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
              transition={{
                opacity: { duration: 1.15, ease: [0.22, 1, 0.36, 1] },
                scale: { duration: HERO_DURATION_MS / 1000 + 0.6, ease: 'easeOut' },
              }}
              className="absolute inset-0 block w-full h-full will-change-transform"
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
                alt={`${t.brand.name} — ${activeSlide.label}`}
                width={heroMainMeta?.width || 1024}
                height={heroMainMeta?.height || 682}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className={`w-full h-full object-cover ${heroMainFocal}`}
              />
            </motion.picture>
          </AnimatePresence>

          {/* Subtle Warm Amber-Espresso Top Vignette (keeps transparent Navbar crisp without darkening the facade) */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-32 sm:h-40 bg-gradient-to-b from-[#0A0704]/80 via-[#0C0805]/34 to-transparent"
          />

          {/* Restrained Start-Side Editorial Scrim (preserves full luminous brilliance of the hotel facade on desktop) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#0C0805]/78 via-[#0E0A07]/30 to-transparent"
          />

          {/* Deep Velvet Bottom Plinth Gradient */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[70%] sm:h-[64%] lg:h-[58%] bg-gradient-to-t from-[#110C08] via-[#110C08]/58 to-transparent"
          />
          <div
            aria-hidden="true"
            className="lg:hidden absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#110C08]/95 via-[#110C08]/68 to-transparent"
          />

          {/* Subtle Warm Monograph Perimeter Hairline Frame (echoes the entrance portal doors seamlessly) */}
          <div
            aria-hidden="true"
            className="hidden lg:block absolute inset-x-6 xl:inset-x-10 top-[76px] bottom-[68px] border-t border-x border-[#DAB45F]/20 pointer-events-none"
          >
            <span className="absolute -top-px -left-px w-3 h-3 border-t border-l border-[#DAB45F]/65" />
            <span className="absolute -top-px -right-px w-3 h-3 border-t border-r border-[#DAB45F]/65" />
          </div>
        </div>

        {/* Breathing Architectural Sky / Facade Stage */}
        <div className="relative z-10 h-[26svh] min-h-[145px] sm:h-[28svh] lg:h-[27vh] lg:min-h-[168px] shrink-0 flex items-start justify-end max-w-[1440px] w-full mx-auto px-5 sm:px-8 lg:px-14 pt-[80px] lg:pt-[96px] pointer-events-none">
          <div className="hidden lg:inline-flex items-center gap-2.5 text-[10.5px] font-medium tracking-[0.22em] uppercase text-[#EFE4D0]/82">
            <span className="w-1.5 h-1.5 rotate-45 bg-[#DAB45F]" aria-hidden="true" />
            <span dir="ltr" className="tabular-nums">CA. 1910 — 2024</span>
          </div>
        </div>

        {/* Lower Editorial Stage: Monumental Typography + Feather-Light 3-Plate Filmstrip */}
        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-14 pb-6 sm:pb-8 lg:pb-10 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-end">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 xl:col-span-8 space-y-4 sm:space-y-5"
          >
            <div className="inline-flex items-center gap-2.5 sm:gap-3 text-[10.5px] sm:text-[11.5px] text-[#E6C577] font-medium tracking-[0.2em] uppercase">
              <span className="w-6 sm:w-9 h-[1px] bg-[#DAB45F] shrink-0" aria-hidden="true" />
              <span className={isRtl ? 'tracking-normal text-xs' : ''}>{t.hero.placeNote}</span>
            </div>

            <h1
              className={`font-display font-normal text-[#FCF8F0] drop-shadow-[0_6px_28px_rgba(0,0,0,0.52)] ${
                isRtl
                  ? 'text-[clamp(2.35rem,5.4vw,4.6rem)] leading-[1.2]'
                  : 'text-[clamp(2.55rem,5.6vw,5rem)] leading-[0.98] tracking-[-0.02em]'
              }`}
            >
              {isDefaultFrHeadline ? (
                <>
                  <span className="block">L’Héritage</span>
                  <span className="block italic text-[#EED492] font-normal mt-0.5">de Césarée</span>
                </>
              ) : isDefaultEnHeadline ? (
                <>
                  <span className="block">The Heritage</span>
                  <span className="block italic text-[#EED492] font-normal mt-0.5">of Césarée</span>
                </>
              ) : (
                heroHeadline
              )}
            </h1>

            <p className="text-[0.94rem] sm:text-[1.02rem] lg:text-[1.08rem] text-[#F1E8D9]/90 max-w-[46ch] leading-[1.64] drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
              {heroSubheadline}
            </p>

            {/* Restrained Palace CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-3.5 sm:gap-6">
              <AppLink
                to="/booking"
                data-testid="hero-book-cta"
                className="cs-btn-brass min-h-[46px] px-6 sm:px-8 py-3 text-[13px] sm:text-sm"
              >
                {t.hero.ctaBook}
              </AppLink>
              <AppLink
                to="/heritage"
                data-testid="hero-story-cta"
                className="group inline-flex items-center gap-2.5 min-h-[44px] py-2 text-[13px] sm:text-sm font-medium text-[#FAF4E8] hover:text-[#EED492] border-b border-[#DAB45F]/55 hover:border-[#EED492] transition-colors"
              >
                <span>{t.hero.ctaStory}</span>
                {isRtl ? (
                  <ArrowLeft className="w-4 h-4 text-[#DAB45F] transition-transform duration-200 group-hover:-translate-x-1" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-[#DAB45F] transition-transform duration-200 group-hover:translate-x-1" />
                )}
              </AppLink>
            </div>
          </motion.div>

          {/* Desktop Translucent 3-Plate Living Scene Selector (keeps architecture unobstructed) */}
          <div className="hidden lg:flex lg:col-span-5 xl:col-span-4 justify-end">
            <div
              role="tablist"
              aria-label="Vues de l’Hôtel Césarée"
              className="w-full max-w-[310px] divide-y divide-[#DAB45F]/18 border-y border-[#DAB45F]/28 bg-[#120D09]/56 backdrop-blur-md"
            >
              {heroSlides.map((slide, idx) => {
                const active = idx === heroIdx;
                const thumbMeta = getHotelImageWebpSources(slide.img);
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setHeroIdx(idx)}
                    className={`relative w-full px-3.5 py-2.5 flex items-center gap-3 text-start transition-colors cursor-pointer ${
                      active ? 'bg-[#1D150E]/82 text-[#FCF8F0]' : 'text-[#D6C9B5]/80 hover:bg-[#1A130D]/55 hover:text-[#FAF4E8]'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-semibold tabular-nums shrink-0 ${
                        active ? 'text-[#DAB45F]' : 'text-[#BFB19C]/65'
                      }`}
                    >
                      {slide.num}
                    </span>
                    <div
                      className={`w-12 h-8.5 shrink-0 overflow-hidden border transition-colors ${
                        active ? 'border-[#DAB45F]' : 'border-[#FAF4E8]/18 opacity-75'
                      }`}
                    >
                      <picture className="block w-full h-full">
                        {thumbMeta && <source type="image/webp" srcSet={thumbMeta.webp720} />}
                        <img
                          src={slide.img}
                          alt=""
                          width={96}
                          height={68}
                          className="w-full h-full object-cover"
                        />
                      </picture>
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block font-serif text-[12.5px] leading-snug truncate">
                        {slide.label}
                      </span>
                      <span className="block text-[10.5px] text-[#CBBCA6]/78 truncate mt-0.5">
                        {slide.caption}
                      </span>
                    </div>
                    {active && (
                      <motion.span
                        key={`progress-${slide.id}-${heroPaused || calOpen ? 'p' : 'r'}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: prefersReduced || heroPaused || calOpen ? 1 : 1 }}
                        transition={{
                          duration: prefersReduced || heroPaused || calOpen ? 0.25 : HERO_DURATION_MS / 1000,
                          ease: 'linear',
                        }}
                        style={{ transformOrigin: isRtl ? 'right center' : 'left center' }}
                        className="absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#946D26] via-[#EBD08A] to-[#DAB45F]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile / Tablet Compact Scene Indicator Strip */}
          <div className="lg:hidden flex flex-wrap items-center gap-1.5 pt-1">
            {heroSlides.map((slide, idx) => {
              const active = idx === heroIdx;
              const shortLabel =
                slide.id === 'facade'
                  ? locale === 'ar'
                    ? 'الواجهة'
                    : locale === 'en'
                      ? 'Facade'
                      : 'Façade'
                  : slide.id === 'balcony'
                    ? locale === 'ar'
                      ? 'المنارة والبحر'
                      : locale === 'en'
                        ? 'Lighthouse'
                        : 'Phare & Mer'
                    : locale === 'ar'
                      ? 'الغرف'
                      : locale === 'en'
                        ? 'Rooms'
                        : 'Chambres';
              return (
                <button
                  key={slide.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setHeroIdx(idx)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] border backdrop-blur-sm rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#DAB45F]/22 border-[#DAB45F] text-[#FCF8F0] font-medium'
                      : 'bg-[#120D09]/55 border-[#FAF4E8]/20 text-[#D6C9B5]'
                  }`}
                >
                  <span className="text-[10px] text-[#DAB45F] font-semibold tabular-nums">
                    {slide.num}
                  </span>
                  <span>{shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Smoked Espresso-Bronze Glass & Gold Concierge Reservation Plinth */}
        <div className="relative z-30 max-w-5xl w-full mx-auto px-4 sm:px-8 lg:px-10 pt-1 pb-10 sm:pb-10 lg:pb-0 lg:-mb-11">
          <div
            ref={calRef}
            className="relative bg-[#1B140E]/96 backdrop-blur-xl text-[#FAF4E8] border border-[#DAB45F]/42 shadow-[0_28px_70px_-20px_rgba(10,7,4,0.68)]"
          >
            {/* Razor-thin top gilded highlight thread */}
            <div
              aria-hidden="true"
              className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#EED492]/75 to-transparent pointer-events-none"
            />
            <form
              onSubmit={handleHeroSearch}
              className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x rtl:md:divide-x-reverse divide-[#DAB45F]/22"
            >
              {/* Dual-Date Trigger */}
              <button
                type="button"
                onClick={() => setCalOpen((v) => !v)}
                className="md:col-span-5 px-4 sm:px-6 py-3.5 sm:py-4.5 text-start hover:bg-[#251C14]/85 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-[#DAB45F] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <span className="block text-[10.5px] uppercase tracking-[0.14em] text-[#D2C3AC]">
                      {t.hero.checkIn} — {t.hero.checkOut}
                    </span>
                    <span className="block font-serif text-[0.92rem] sm:text-base text-[#FCF8F0] mt-0.5 tabular-nums truncate">
                      {formatDate(checkIn)} — {checkOut ? formatDate(checkOut) : '…'}
                    </span>
                  </div>
                </div>
                {nights > 0 && (
                  <span className="px-2.5 py-1 text-[11px] font-medium bg-[#120D09] border border-[#DAB45F]/45 text-[#EBD08A] tabular-nums shrink-0 rounded-[2px]">
                    {t.booking.nights(nights)}
                  </span>
                )}
              </button>

              {/* Guest Stepper */}
              <div className="md:col-span-4 px-4 sm:px-6 py-3.5 sm:py-4.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <Users className="w-4 h-4 sm:w-5 sm:h-5 text-[#DAB45F] shrink-0" aria-hidden="true" />
                  <div>
                    <span className="block text-[10.5px] uppercase tracking-[0.14em] text-[#D2C3AC]">
                      {t.hero.guests}
                    </span>
                    <span className="block font-serif text-[0.94rem] sm:text-base text-[#FCF8F0] mt-0.5 tabular-nums">
                      {formatNumber(adults)} {adults === 1 ? t.hero.adultSingular : t.hero.adultPlural}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Moins d'adultes"
                    onClick={() => setAdults((n) => Math.max(1, n - 1))}
                    className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center border border-[#DAB45F]/35 hover:border-[#DAB45F] hover:bg-[#2A2017] text-[#FAF4E8] rounded-[2px] cursor-pointer transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Plus d'adultes"
                    onClick={() => setAdults((n) => Math.min(3, n + 1))}
                    className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center border border-[#DAB45F]/35 hover:border-[#DAB45F] hover:bg-[#2A2017] text-[#FAF4E8] rounded-[2px] cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Submit Action */}
              <div className="md:col-span-3 p-3 flex items-center bg-[#140E0A]/75">
                <button type="submit" className="w-full h-full min-h-[44px] cs-btn-brass py-3 text-[13px] font-semibold">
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
                  className="absolute start-0 top-full mt-2 z-50 w-full md:w-[680px] text-iron-ink"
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
                          ? 'border-[#1B140E] bg-[#1B140E] text-[#F6F0E6] cs-shadow-soft'
                          : 'border-hairline bg-surface-card text-iron-ink hover:border-brass'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`font-serif text-2xl sm:text-3xl absolute end-2.5 top-1 opacity-15 select-none ${
                          activeChapter === idx ? 'text-[#DAB45F]' : 'text-brass'
                        }`}
                      >
                        {ROMAN_NUMERALS[idx]}
                      </span>
                      <span
                        className={`block text-[11px] font-medium ${
                          activeChapter === idx ? 'text-[#DAB45F]' : 'text-brass'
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
                    ? 'bg-cypress text-[#F6F0E6] border-cypress'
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
                          <span className="absolute top-4 end-4 sm:top-5 sm:end-5 px-2.5 py-1 bg-crimson text-[#F6F0E6] text-xs font-medium tabular-nums shadow-md">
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
      <section className="py-16 sm:py-20 lg:py-28 bg-[#1B140E] text-[#F6F0E6] relative overflow-hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 sm:gap-12 lg:gap-16 items-center">
            <Reveal className="lg:col-span-6">
              <div className="p-2 sm:p-2.5 border border-[#DAB45F]/30 bg-[#110C08]/60 cs-shadow-elevated">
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
                <span className="inline-flex items-center gap-2 text-xs text-[#DAB45F] font-medium">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{diningEyebrow}</span>
                </span>
                <h2 className="type-h2 text-[#F6F0E6]">{t.dining.title}</h2>
                <p className="text-sm sm:text-base text-[#D4CEC2] leading-relaxed max-w-[54ch]">
                  {t.dining.subtitle}
                </p>
              </div>

              {restaurantVenue && (
                <div className="pt-5 sm:pt-6 border-t border-[#F6F0E6]/14 space-y-2.5 sm:space-y-3">
                  <h3 className="font-serif text-lg sm:text-xl text-[#DAB45F]">{pick(restaurantVenue.name)}</h3>
                  <p className="text-sm text-[#E5E0D5] leading-relaxed">
                    {pick(restaurantVenue.description)}
                  </p>
                  <p className="text-xs text-[#C9C1B3]">{pick(restaurantVenue.hours)}</p>
                </div>
              )}

              {cafeVenue && (
                <div className="pt-5 sm:pt-6 border-t border-[#F6F0E6]/14 space-y-2.5 sm:space-y-3">
                  <h3 className="font-serif text-lg sm:text-xl text-[#DAB45F]">{pick(cafeVenue.name)}</h3>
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
                  <span className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5 bg-gradient-to-t from-[#110C08]/90 via-[#110C08]/38 to-transparent text-xs text-[#F6F0E6] opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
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
                          ? 'bg-cypress text-[#F6F0E6]'
                          : 'hover:bg-alabaster text-iron-ink'
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-6 h-6 shrink-0 rounded-full border text-[10px] font-bold tabular-nums flex items-center justify-center ${
                          selectedPlace === place.id
                            ? 'bg-[#DAB45F] text-[#110C08] border-[#DAB45F]'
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
        <section className="py-14 sm:py-16 bg-[#1B140E] text-[#F6F0E6] border-t border-[#DAB45F]/22">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
            <h2 className="type-h2 text-[#F6F0E6] mb-6 sm:mb-8">{t.offers.title}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
              {promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="p-5 sm:p-6 border border-[#DAB45F]/30 bg-[#110C08]/75 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-serif text-lg sm:text-xl text-[#DAB45F]">{pick(promo.title)}</h3>
                      <span className="px-2.5 py-1 text-xs font-semibold bg-[#DAB45F] text-[#110C08] tabular-nums shrink-0">
                        {promo.discountType === 'percentage'
                          ? `−${promo.discountValue}%`
                          : `−${formatMoney(promo.discountValue, settings.currency)}`}
                      </span>
                    </div>
                    <p className="text-sm text-[#D4CEC2]">{pick(promo.description)}</p>
                  </div>
                  <div className="pt-4 border-t border-[#F6F0E6]/12 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#C9C1B3]">
                      {promoCodeLabel} : <strong className="text-[#F6F0E6]">{promo.code}</strong> · {t.offers.minNights} :{' '}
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
