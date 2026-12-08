import React from 'react';
import { Calendar, MessageSquare, Phone } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { AppLink, useRouter } from '../context/RouterContext';
import { useSiteControl } from '../context/SiteControlContext';

export function MobileStickyBar() {
  const { t } = useLocale();
  const { settings } = usePublicSite();
  const { pathname } = useRouter();
  const { openConcierge } = useSiteControl();

  if (pathname === '/booking') return null;

  return (
    <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#18271F]/96 backdrop-blur-md border-t border-[#D9B66B]/28 px-4 py-2.5 flex items-center gap-2.5 no-print">
      <AppLink to="/booking" className="flex-1 cs-btn-brass py-2.5 text-xs">
        <Calendar className="w-3.5 h-3.5" />
        <span>{t.nav.reserve}</span>
      </AppLink>
      <button
        type="button"
        onClick={() => openConcierge('chat')}
        aria-label={t.concierge.title}
        className="px-3.5 py-2.5 border border-[#D9B66B]/40 text-[#F6F2EA] text-xs inline-flex items-center gap-1.5 rounded-[2px]"
      >
        <MessageSquare className="w-3.5 h-3.5 text-[#D9B66B]" />
        <span>{t.concierge.tabChat}</span>
      </button>
      {settings.phone && (
        <a
          href={`tel:${settings.phone.replace(/\s+/g, '')}`}
          aria-label={t.contact.phoneLabel}
          className="p-2.5 border border-[#F6F2EA]/25 text-[#F6F2EA] rounded-[2px]"
        >
          <Phone className="w-4 h-4 text-[#D9B66B]" />
        </a>
      )}
    </div>
  );
}
