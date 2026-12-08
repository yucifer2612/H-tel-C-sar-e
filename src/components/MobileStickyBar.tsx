import React, { useEffect, useState } from 'react';
import { Calendar, MessageSquare, Phone } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink, useRouter } from '../context/RouterContext';
import { useSiteControl } from '../context/SiteControlContext';

export function MobileStickyBar() {
  const { t, locale } = useLocale();
  const { settings } = usePublicSite();
  const { pathname } = useRouter();
  const { openConcierge, conciergeOpen, mobileMenuOpen, setMobileBarVisible } = useSiteControl();
  const prefersReduced = useReducedMotion();

  const isBookingRoute = pathname === '/booking' || pathname === '/reserver';
  const isHomeRoute = pathname === '/';
  const [scrolledPastHero, setScrolledPastHero] = useState(!isHomeRoute);

  useEffect(() => {
    if (isBookingRoute) {
      setScrolledPastHero(false);
      return;
    }

    if (!isHomeRoute) {
      setScrolledPastHero(true);
      return;
    }

    const onScroll = () => {
      setScrolledPastHero(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isBookingRoute, isHomeRoute]);

  const visible = !isBookingRoute && scrolledPastHero && !conciergeOpen && !mobileMenuOpen;

  useEffect(() => {
    setMobileBarVisible(visible);
    return () => setMobileBarVisible(false);
  }, [visible, setMobileBarVisible]);

  if (isBookingRoute) return null;

  const conciergeLabel = locale === 'ar' ? 'الكونسيرج' : 'Concierge';

  return (
    <AnimatePresence>
      {visible && (
        <motion.nav
          aria-label={locale === 'ar' ? 'إجراءات سريعة' : locale === 'en' ? 'Quick actions' : 'Actions rapides'}
          data-testid="mobile-sticky-bar"
          initial={prefersReduced ? false : { y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { y: 16, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#121D17]/95 backdrop-blur-md border-t border-[#D9B66B]/26 shadow-[0_-10px_28px_rgba(8,14,11,0.34)] px-3.5 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] no-print"
        >
          <div className="max-w-lg mx-auto flex items-center gap-2">
            {/* 1. Primary Action: Réserver */}
            <AppLink
              to="/booking"
              data-testid="mobile-bar-reserve"
              className="flex-1 cs-btn-brass h-10 py-0 px-3.5 text-[13px] font-semibold"
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{t.nav.reserve}</span>
            </AppLink>

            {/* 2. Secondary Action: Concierge (Single unified entry point when bar is visible) */}
            <button
              type="button"
              data-testid="mobile-bar-concierge"
              onClick={() => openConcierge('chat')}
              aria-label={t.concierge.title}
              className="h-10 px-3.5 border border-[#D9B66B]/42 bg-[#18271F]/85 hover:border-[#D9B66B] text-[#F6F2EA] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 rounded-[2px] transition-colors cursor-pointer shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#D9B66B] shrink-0" aria-hidden="true" />
              <MessageSquare className="w-3.5 h-3.5 text-[#D9B66B] shrink-0" aria-hidden="true" />
              <span>{conciergeLabel}</span>
            </button>

            {/* 3. Compact Contact / Phone Icon */}
            {settings.phone ? (
              <a
                href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                data-testid="mobile-bar-phone"
                aria-label={t.contact.phoneLabel}
                className="w-10 h-10 inline-flex items-center justify-center border border-[#F6F2EA]/24 hover:border-[#D9B66B] text-[#D9B66B] rounded-[2px] transition-colors shrink-0"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
              </a>
            ) : (
              <AppLink
                to="/contact"
                data-testid="mobile-bar-phone"
                aria-label={t.nav.contact}
                className="w-10 h-10 inline-flex items-center justify-center border border-[#F6F2EA]/24 hover:border-[#D9B66B] text-[#D9B66B] rounded-[2px] transition-colors shrink-0"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
              </AppLink>
            )}
          </div>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
