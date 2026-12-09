import React from 'react';
import { MapPin, Phone, Mail, Shield, Sparkles } from 'lucide-react';
import { BrandCrest } from './BrandCrest';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink, useRouter } from '../context/RouterContext';
import { useSiteControl } from '../context/SiteControlContext';

export function Footer() {
  const { locale, t, pick } = useLocale();
  const { settings } = usePublicSite();
  const { pathname } = useRouter();
  const { replayIntro } = useSiteControl();
  const replayLabel =
    locale === 'ar'
      ? 'إعادة المقدمة'
      : locale === 'en'
        ? 'Replay entrance'
        : 'Revoir l’introduction';
  const year = new Date().getFullYear();
  const needsBottomBarSpace = pathname !== '/booking' && pathname !== '/reserver';

  return (
    <footer
      className={`bg-[#1B140E] text-[#F6F0E6] border-t border-[#DAB45F]/22 ${
        needsBottomBarSpace ? 'pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-0' : ''
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-14 border-b border-[#F7F4EE]/12">
          {/* Identity Column */}
          <div className="md:col-span-5 space-y-5">
            <AppLink to="/" className="inline-block">
              <BrandCrest size="lg" showWordmark tone="light" />
            </AppLink>
            <p className="text-sm text-[#C8C1B4] max-w-md leading-relaxed">
              {t.footer.heritageNote}
            </p>
            <div className="pt-2">
              <AppLink to="/booking" className="cs-btn-brass">
                {t.hero.ctaBook}
              </AppLink>
            </div>
          </div>

          {/* House Navigation */}
          <div className="md:col-span-2 space-y-4">
            <h3 className="font-serif text-base text-[#D8B15B]">{t.footer.exploreTitle}</h3>
            <ul className="space-y-2.5 text-sm text-[#F7F4EE]/82">
              <li>
                <AppLink to="/heritage" className="hover:text-[#D8B15B] transition-colors">
                  {t.nav.story}
                </AppLink>
              </li>
              <li>
                <AppLink to="/rooms" className="hover:text-[#D8B15B] transition-colors">
                  {t.nav.rooms}
                </AppLink>
              </li>
              <li>
                <AppLink to="/dining" className="hover:text-[#D8B15B] transition-colors">
                  {t.nav.dining}
                </AppLink>
              </li>
              <li>
                <AppLink to="/events" className="hover:text-[#D8B15B] transition-colors">
                  {t.nav.events}
                </AppLink>
              </li>
              <li>
                <AppLink to="/gallery" className="hover:text-[#D8B15B] transition-colors">
                  {t.nav.gallery}
                </AppLink>
              </li>
            </ul>
          </div>

          {/* Guest Links */}
          <div className="md:col-span-2 space-y-4">
            <h3 className="font-serif text-base text-[#D8B15B]">{t.footer.guestTitle}</h3>
            <ul className="space-y-2.5 text-sm text-[#F7F4EE]/82">
              <li>
                <AppLink to="/booking" className="hover:text-[#D8B15B] transition-colors">
                  {t.nav.reserve}
                </AppLink>
              </li>
              <li>
                <AppLink to="/contact" className="hover:text-[#D8B15B] transition-colors">
                  {t.nav.contact}
                </AppLink>
              </li>
              <li>
                <AppLink to="/policies" className="hover:text-[#D8B15B] transition-colors">
                  {t.nav.policies}
                </AppLink>
              </li>
              <li>
                <button
                  type="button"
                  onClick={replayIntro}
                  className="inline-flex items-center gap-1.5 text-[#C8C1B4] hover:text-[#D8B15B] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{replayLabel}</span>
                </button>
              </li>
              <li>
                <AppLink
                  to="/admin"
                  className="inline-flex items-center gap-1.5 text-[#C8C1B4] hover:text-[#D8B15B] transition-colors"
                >
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.nav.adminLink}</span>
                </AppLink>
              </li>
            </ul>
          </div>

          {/* Verified Contact Details */}
          <div className="md:col-span-3 space-y-4">
            <h3 className="font-serif text-base text-[#D8B15B]">{t.footer.contactTitle}</h3>
            <ul className="space-y-3 text-sm text-[#F7F4EE]/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#D8B15B] shrink-0 mt-1" aria-hidden="true" />
                <span>{pick(settings.address)}</span>
              </li>
              {settings.phone && (
                <li className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#D8B15B] shrink-0" aria-hidden="true" />
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                    dir="ltr"
                    className="hover:text-[#D8B15B] transition-colors tabular-nums"
                  >
                    {settings.phone}
                  </a>
                </li>
              )}
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-[#D8B15B] shrink-0 mt-1" aria-hidden="true" />
                {settings.email ? (
                  <a href={`mailto:${settings.email}`} className="hover:text-[#D8B15B] transition-colors">
                    {settings.email}
                  </a>
                ) : (
                  <AppLink to="/contact" className="text-[#C8C1B4] hover:text-[#D8B15B] transition-colors">
                    {t.contact.formTitle}
                  </AppLink>
                )}
              </li>
            </ul>

            {(settings.facebookUrl || settings.instagramUrl) && (
              <div className="pt-2 flex items-center gap-4 text-xs text-[#C8C1B4]">
                {settings.facebookUrl && (
                  <a
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#D8B15B] transition-colors"
                  >
                    Facebook
                  </a>
                )}
                {settings.instagramUrl && (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#D8B15B] transition-colors"
                  >
                    Instagram
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#C8C1B4]">
          <p>
            © {year} {settings.hotelName} — {settings.motto}. {t.footer.rights}
          </p>
          <p dir="ltr" className="tabular-nums opacity-80">
            {settings.coordinates} · Cherchell, Algérie
          </p>
        </div>
      </div>
    </footer>
  );
}
