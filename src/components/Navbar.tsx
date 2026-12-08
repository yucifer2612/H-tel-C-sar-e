import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Menu, Moon, Phone, Sun, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BrandCrest } from './BrandCrest';
import { HotelImage } from './HotelImage';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink, useRouter } from '../context/RouterContext';
import { useSiteControl } from '../context/SiteControlContext';
import { useTheme } from '../context/ThemeContext';
import type { Locale } from '../types/hotel';

const LANG_OPTIONS: Array<{ code: Locale; native: string; short: string }> = [
  { code: 'fr', native: 'Français', short: 'FR' },
  { code: 'ar', native: 'العربية', short: 'AR' },
  { code: 'en', native: 'English', short: 'EN' },
];

export function Navbar() {
  const { locale, setLocale, t } = useLocale();
  const { cms, previewMode, settings } = usePublicSite();
  const { pathname } = useRouter();
  const { mobileMenuOpen, setMobileMenuOpen } = useSiteControl();
  const { theme, toggleTheme } = useTheme();
  const prefersReduced = useReducedMotion();

  const [scrolled, setScrolled] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  const isHome = pathname === '/';
  const solid = !isHome || scrolled;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setLangOpen(false);
  }, [pathname, setMobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!langOpen && !mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (langOpen && langRef.current && !langRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [langOpen, mobileMenuOpen, setMobileMenuOpen]);

  const navLinks = [
    { to: '/heritage', label: t.nav.story },
    { to: '/rooms', label: t.nav.rooms },
    { to: '/dining', label: t.nav.dining },
    { to: '/events', label: t.nav.events },
    { to: '/gallery', label: t.nav.gallery },
    { to: '/contact', label: t.nav.contact },
  ];

  const isActive = (to: string) =>
    pathname === to || (to === '/rooms' && pathname.startsWith('/rooms/'));

  const announcement = cms?.announcement?.enabled
    ? locale === 'ar'
      ? cms.announcement.textAr
      : locale === 'en'
        ? cms.announcement.textEn
        : cms.announcement.textFr
    : '';

  const currentLang = LANG_OPTIONS.find((l) => l.code === locale) || LANG_OPTIONS[0];
  const appearanceLabel =
    locale === 'ar' ? 'المظهر' : locale === 'en' ? 'Appearance' : 'Apparence';

  return (
    <>
      <header
        data-testid="site-header"
        data-scrolled={scrolled ? 'true' : 'false'}
        className={`fixed top-0 inset-x-0 z-50 pt-[env(safe-area-inset-top,0px)] text-[#F6F2EA] transition-[background-color,border-color,box-shadow] duration-300 ease-out ${
          solid
            ? 'bg-[#15221B]/95 backdrop-blur-md border-b border-[#D9B66B]/20 shadow-[0_8px_28px_rgba(8,14,11,0.28)]'
            : 'bg-gradient-to-b from-[#0D1611]/84 via-[#0D1611]/40 to-transparent border-b border-transparent'
        }`}
      >
        {previewMode && (
          <div className="bg-[#D9B66B] text-[#0F1914] text-xs font-semibold text-center py-1 px-4">
            Mode aperçu brouillon CMS · Contenu non publié
          </div>
        )}
        {!previewMode && announcement && (
          <div className="bg-[#0F1914] text-[#F6F2EA] text-xs text-center py-1.5 px-4 border-b border-[#D9B66B]/20">
            <AppLink
              to={cms?.announcement?.ctaLink || '/booking'}
              className="hover:text-[#D9B66B] transition-colors"
            >
              {announcement}
            </AppLink>
          </div>
        )}

        <div
          className={`w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6 transition-[height] duration-300 ease-out ${
            scrolled ? 'h-[56px] lg:h-[64px]' : 'h-[64px] lg:h-[76px]'
          }`}
        >
          <AppLink
            to="/"
            aria-label={`${t.brand.name} — ${t.brand.city}`}
            className="min-w-0 shrink flex items-center py-1"
          >
            <BrandCrest size="md" compact={scrolled} showWordmark tone="light" />
          </AppLink>

          <nav aria-label="Navigation principale" className="hidden xl:flex items-center gap-7 shrink-0">
            {navLinks.map((item) => {
              const active = isActive(item.to);
              return (
                <AppLink
                  key={item.to}
                  to={item.to}
                  className={`relative py-2 text-[14px] font-medium transition-colors ${
                    active ? 'text-[#D9B66B]' : 'text-[#F6F2EA]/88 hover:text-[#F6F2EA]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#D9B66B]" />
                  )}
                </AppLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 lg:gap-3 shrink-0">
            {/* Compact Single Language Selector (FR / AR / EN) */}
            <div ref={langRef} className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                aria-expanded={langOpen}
                aria-haspopup="menu"
                aria-label={t.nav.language}
                data-testid="lang-selector-btn"
                className={`inline-flex items-center justify-center gap-1.5 h-10 min-w-[44px] px-2.5 text-xs font-medium text-[#F6F2EA]/92 hover:text-[#D9B66B] border rounded-[2px] transition-colors cursor-pointer ${
                  langOpen
                    ? 'border-[#D9B66B] bg-[#18271F]/90 text-[#D9B66B]'
                    : 'border-[#F6F2EA]/22 bg-[#0F1914]/35 hover:border-[#D9B66B]/55'
                }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="tracking-wider">{currentLang.short}</span>
                <ChevronDown
                  className={`w-3 h-3 opacity-75 transition-transform duration-200 hidden sm:block ${
                    langOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence>
                {langOpen && (
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    role="menu"
                    className="absolute end-0 mt-2 w-44 bg-[#15221B] border border-[#D9B66B]/30 shadow-[0_18px_40px_rgba(8,14,11,0.5)] rounded-[2px] py-1 z-50"
                  >
                    {LANG_OPTIONS.map((opt) => (
                      <button
                        key={opt.code}
                        type="button"
                        role="menuitem"
                        data-testid={`lang-option-${opt.code}`}
                        onClick={() => {
                          setLocale(opt.code);
                          setLangOpen(false);
                        }}
                        className={`w-full min-h-[42px] px-3.5 py-2 text-sm flex items-center justify-between text-start transition-colors cursor-pointer ${
                          opt.code === locale
                            ? 'text-[#D9B66B] bg-[#F6F2EA]/7 font-medium'
                            : 'text-[#F6F2EA]/88 hover:bg-[#F6F2EA]/8'
                        }`}
                      >
                        <span>{opt.native}</span>
                        <span className="flex items-center gap-1.5">
                          <span className="text-[10px] opacity-60 tracking-wider">{opt.short}</span>
                          {opt.code === locale && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        </span>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Subtle Theme Switch (Desktop & Tablet — on Mobile, placed cleanly inside the Drawer) */}
            <button
              type="button"
              onClick={toggleTheme}
              data-testid="header-theme-toggle"
              aria-label={theme === 'dark' ? t.nav.themeLight : t.nav.themeDark}
              className="hidden md:inline-flex items-center justify-center w-10 h-10 text-[#F6F2EA]/88 hover:text-[#D9B66B] border border-transparent hover:border-[#F6F2EA]/20 rounded-[2px] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {/* Primary Reserve CTA (Tablet & Desktop) */}
            <AppLink
              to="/booking"
              data-testid="nav-reserve-btn"
              className="hidden sm:inline-flex cs-btn-brass py-2 px-4 lg:py-2.5 lg:px-5 text-[13px] lg:text-[13.5px]"
            >
              {t.nav.reserve}
            </AppLink>

            {/* Art-Directed Mobile / Tablet Menu Button (44px ergonomic target) */}
            <button
              type="button"
              onClick={() => {
                setLangOpen(false);
                setMobileMenuOpen(true);
              }}
              data-testid="mobile-menu-open-btn"
              aria-label={t.nav.menuOpen}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              className="xl:hidden inline-flex items-center justify-center w-11 h-10 text-[#F6F2EA] hover:text-[#D9B66B] border border-[#F6F2EA]/24 bg-[#0F1914]/35 hover:border-[#D9B66B]/60 rounded-[2px] transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Architectural Navigation Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation principale"
            initial={prefersReduced ? false : { opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[75] bg-[#0F1914] text-[#F6F2EA] flex flex-col overflow-y-auto overscroll-contain pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]"
          >
            {/* Drawer Header */}
            <div className="px-4 sm:px-6 h-[64px] shrink-0 flex items-center justify-between gap-3 border-b border-[#D9B66B]/18 bg-[#132019]">
              <AppLink
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="min-w-0 flex items-center"
              >
                <BrandCrest size="sm" compact showWordmark tone="light" />
              </AppLink>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                data-testid="mobile-menu-close-btn"
                aria-label={t.nav.menuClose}
                className="inline-flex items-center justify-center w-11 h-11 text-[#F6F2EA] hover:text-[#D9B66B] border border-[#F6F2EA]/22 hover:border-[#D9B66B]/60 rounded-[2px] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 px-5 sm:px-8 py-6 sm:py-10 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 max-w-4xl mx-auto w-full md:items-center">
              <div className="md:col-span-7 flex flex-col">
                <nav aria-label="Menu mobile" className="flex flex-col">
                  {navLinks.map((item, idx) => {
                    const active = isActive(item.to);
                    return (
                      <motion.div
                        key={item.to}
                        initial={prefersReduced ? false : { opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.22, delay: 0.03 * idx, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <AppLink
                          to={item.to}
                          className={`flex items-center justify-between py-3.5 font-serif text-[1.4rem] sm:text-[1.75rem] border-b border-[#F6F2EA]/10 transition-colors ${
                            active ? 'text-[#D9B66B]' : 'text-[#F6F2EA] hover:text-[#D9B66B]'
                          }`}
                        >
                          <span>{item.label}</span>
                          {active && (
                            <span
                              className="w-2 h-2 rounded-full bg-[#D9B66B] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </AppLink>
                      </motion.div>
                    );
                  })}
                </nav>

                {/* Primary & Secondary Actions */}
                <div className="pt-6 grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                  <AppLink
                    to="/booking"
                    className="cs-btn-brass py-3 px-4 text-sm min-h-[46px]"
                  >
                    {t.hero.ctaBook}
                  </AppLink>
                  <AppLink
                    to="/policies"
                    className="cs-btn-outline-light py-3 px-4 text-sm min-h-[46px]"
                  >
                    {t.nav.policies}
                  </AppLink>
                </div>

                {/* Mobile Preferences: Language & Theme Switcher */}
                <div className="mt-7 pt-5 border-t border-[#D9B66B]/18 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#C9C1B3]">{t.nav.language}</span>
                    <div
                      role="group"
                      aria-label={t.nav.language}
                      className="inline-flex border border-[#F6F2EA]/20 rounded-[2px] overflow-hidden"
                    >
                      {LANG_OPTIONS.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setLocale(opt.code)}
                          data-testid={`drawer-lang-${opt.code}`}
                          className={`min-h-[40px] px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                            locale === opt.code
                              ? 'bg-[#D9B66B] text-[#0F1914] font-semibold'
                              : 'bg-[#18271F]/70 text-[#F6F2EA]/85 hover:text-[#D9B66B]'
                          }`}
                        >
                          {opt.short}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#C9C1B3]">{appearanceLabel}</span>
                    <button
                      type="button"
                      onClick={toggleTheme}
                      data-testid="drawer-theme-toggle"
                      className="inline-flex items-center gap-2 min-h-[42px] px-3.5 text-xs font-medium text-[#F6F2EA] bg-[#18271F]/80 border border-[#D9B66B]/30 hover:border-[#D9B66B] rounded-[2px] transition-colors cursor-pointer"
                    >
                      {theme === 'dark' ? (
                        <>
                          <Sun className="w-4 h-4 text-[#D9B66B]" aria-hidden="true" />
                          <span>{t.nav.themeLight}</span>
                        </>
                      ) : (
                        <>
                          <Moon className="w-4 h-4 text-[#D9B66B]" aria-hidden="true" />
                          <span>{t.nav.themeDark}</span>
                        </>
                      )}
                    </button>
                  </div>

                  {settings.phone && (
                    <div className="pt-2 flex items-center justify-between gap-3 text-xs text-[#C9C1B3]">
                      <span>{t.contact.phoneLabel}</span>
                      <a
                        href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 text-[#D9B66B] hover:text-[#F6F2EA] font-medium tabular-nums py-1"
                      >
                        <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{settings.phone}</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Tablet Architectural Frame */}
              <div className="hidden md:block md:col-span-5">
                <div className="overflow-hidden border border-[#D9B66B]/28">
                  <HotelImage
                    src="/images/balcony-lighthouse-view.jpg"
                    alt={t.hero.vignetteCaption}
                    crop="portrait"
                    sizes="360px"
                    className="w-full aspect-[4/5] object-cover"
                  />
                </div>
                <p className="mt-3 text-xs text-[#C9C1B3] leading-relaxed">{t.hero.vignetteCaption}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
