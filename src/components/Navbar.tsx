import React, { useEffect, useRef, useState } from 'react';
import { Check, Globe, Menu, Moon, Sun, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BrandCrest } from './BrandCrest';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink, useRouter } from '../context/RouterContext';
import { useTheme } from '../context/ThemeContext';
import type { Locale } from '../types/hotel';

const LANG_OPTIONS: Array<{ code: Locale; native: string; short: string }> = [
  { code: 'fr', native: 'Français', short: 'FR' },
  { code: 'ar', native: 'العربية', short: 'AR' },
  { code: 'en', native: 'English', short: 'EN' },
];

export function Navbar() {
  const { locale, setLocale, t } = useLocale();
  const { cms, previewMode } = usePublicSite();
  const { pathname } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const prefersReduced = useReducedMotion();

  const [scrolled, setScrolled] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  const isHome = pathname === '/';
  const solid = !isHome || scrolled;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setLangOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!langOpen && !mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangOpen(false);
        setMobileOpen(false);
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
  }, [langOpen, mobileOpen]);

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

  return (
    <>
      <header
        data-testid="site-header"
        className={`fixed top-0 inset-x-0 z-50 transition-colors duration-300 text-[#F7F4EE] ${
          solid
            ? 'bg-[#1C2B23]/96 backdrop-blur-md border-b border-[#D4AF63]/18 shadow-[0_8px_28px_rgba(12,18,15,0.22)]'
            : 'bg-gradient-to-b from-[#121C17]/82 via-[#121C17]/38 to-transparent'
        }`}
      >
        {previewMode && (
          <div className="bg-[#D4AF63] text-[#121C17] text-xs font-semibold text-center py-1 px-4">
            Mode aperçu brouillon CMS · Contenu non publié
          </div>
        )}
        {!previewMode && announcement && (
          <div className="bg-[#121C17] text-[#F7F4EE] text-xs text-center py-1.5 px-4 border-b border-[#D4AF63]/20">
            <AppLink to={cms?.announcement?.ctaLink || '/booking'} className="hover:text-[#D4AF63] transition-colors">
              {announcement}
            </AppLink>
          </div>
        )}

        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 h-[76px] flex items-center justify-between gap-6">
          <AppLink to="/" aria-label="Hôtel Césarée — Accueil" className="shrink-0">
            <BrandCrest size="md" showWordmark tone="light" />
          </AppLink>

          <nav aria-label="Navigation principale" className="hidden xl:flex items-center gap-7">
            {navLinks.map((item) => {
              const active = isActive(item.to);
              return (
                <AppLink
                  key={item.to}
                  to={item.to}
                  className={`relative py-2 text-[14px] font-medium transition-colors ${
                    active ? 'text-[#D4AF63]' : 'text-[#F7F4EE]/88 hover:text-[#F7F4EE]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#D4AF63]" />
                  )}
                </AppLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Single elegant language selector */}
            <div ref={langRef} className="relative">
              <button
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                aria-expanded={langOpen}
                aria-haspopup="menu"
                aria-label={t.nav.language}
                data-testid="lang-selector-btn"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#F7F4EE]/90 hover:text-[#D4AF63] border border-[#F7F4EE]/18 hover:border-[#D4AF63]/50 rounded-[2px] transition-colors cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{currentLang.short}</span>
              </button>

              <AnimatePresence>
                {langOpen && (
                  <motion.div
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16 }}
                    role="menu"
                    className="absolute end-0 mt-2 w-40 bg-[#1C2B23] border border-[#D4AF63]/28 shadow-xl rounded-[2px] py-1 z-50"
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
                        className={`w-full px-3.5 py-2 text-sm flex items-center justify-between text-start transition-colors cursor-pointer ${
                          opt.code === locale
                            ? 'text-[#D4AF63] bg-[#F7F4EE]/6'
                            : 'text-[#F7F4EE]/88 hover:bg-[#F7F4EE]/8'
                        }`}
                      >
                        <span>{opt.native}</span>
                        {opt.code === locale && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Subtle Theme Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t.nav.themeLight : t.nav.themeDark}
              className="p-2 text-[#F7F4EE]/85 hover:text-[#D4AF63] border border-transparent hover:border-[#F7F4EE]/18 rounded-[2px] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {/* Primary Reserve CTA */}
            <AppLink
              to="/booking"
              data-testid="nav-reserve-btn"
              className="hidden sm:inline-flex cs-btn-brass py-2.5 px-5 text-[13.5px]"
            >
              {t.nav.reserve}
            </AppLink>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t.nav.menuOpen}
              className="xl:hidden p-2 text-[#F7F4EE] hover:text-[#D4AF63] border border-[#F7F4EE]/20 rounded-[2px] cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Architectural Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-[#121C17] text-[#F7F4EE] flex flex-col overflow-y-auto"
          >
            <div className="px-6 h-[76px] flex items-center justify-between border-b border-[#F7F4EE]/12">
              <BrandCrest size="sm" showWordmark tone="light" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t.nav.menuClose}
                className="p-2 text-[#F7F4EE] hover:text-[#D4AF63] border border-[#F7F4EE]/20 rounded-[2px]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 px-6 py-10 grid grid-cols-1 md:grid-cols-12 gap-10 max-w-4xl mx-auto w-full items-center">
              <div className="md:col-span-7 flex flex-col gap-2">
                {navLinks.map((item) => (
                  <AppLink
                    key={item.to}
                    to={item.to}
                    className={`py-3 font-serif text-2xl sm:text-3xl border-b border-[#F7F4EE]/10 transition-colors ${
                      isActive(item.to) ? 'text-[#D4AF63]' : 'text-[#F7F4EE] hover:text-[#D4AF63]'
                    }`}
                  >
                    {item.label}
                  </AppLink>
                ))}
                <div className="pt-6 flex flex-wrap gap-3">
                  <AppLink to="/booking" className="cs-btn-brass">
                    {t.nav.reserve}
                  </AppLink>
                  <AppLink to="/policies" className="cs-btn-outline-light">
                    {t.nav.policies}
                  </AppLink>
                </div>
              </div>

              <div className="hidden md:block md:col-span-5">
                <div className="overflow-hidden border border-[#D4AF63]/25">
                  <img
                    src="/images/balcony-lighthouse-view.jpg"
                    alt="Cherchell balcony perspective"
                    className="w-full aspect-[4/5] object-cover"
                  />
                </div>
                <p className="mt-3 text-xs text-[#C8C1B4]">{t.hero.vignetteCaption}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
