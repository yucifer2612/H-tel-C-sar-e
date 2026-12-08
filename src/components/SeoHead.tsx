import { useEffect } from 'react';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { useRouter } from '../context/RouterContext';

const ROUTE_TITLES: Record<string, { fr: string; en: string; ar: string }> = {
  '/': {
    fr: 'Hôtel Césarée — Histoire et Culture · Cherchell, Algérie',
    en: 'Hôtel Césarée — Heritage Hospitality · Cherchell, Algeria',
    ar: 'فندق سيزاري — تاريخ وثقافة · شرشال، الجزائر',
  },
  '/heritage': {
    fr: 'L’Histoire & Le Patrimoine · Hôtel Césarée Cherchell',
    en: 'Heritage & Architecture · Hôtel Césarée Cherchell',
    ar: 'التاريخ والإرث المعماري · فندق سيزاري شرشال',
  },
  '/rooms': {
    fr: 'Chambres & Hébergement · Hôtel Césarée Cherchell',
    en: 'Rooms & Accommodation · Hôtel Césarée Cherchell',
    ar: 'الغرف والإقامة · فندق سيزاري شرشال',
  },
  '/dining': {
    fr: 'Le Restaurant & Salon de Thé · Hôtel Césarée Cherchell',
    en: 'Restaurant & Tea Salon · Hôtel Césarée Cherchell',
    ar: 'المطعم وصالون الشاي · فندق سيزاري شرشال',
  },
  '/events': {
    fr: 'Événements & Conférences · Hôtel Césarée Cherchell',
    en: 'Events & Conferences · Hôtel Césarée Cherchell',
    ar: 'الفعاليات والمؤتمرات · فندق سيزاري شرشال',
  },
  '/gallery': {
    fr: 'Galerie Photographique · Hôtel Césarée Cherchell',
    en: 'Photo Gallery · Hôtel Césarée Cherchell',
    ar: 'معرض الصور · فندق سيزاري شرشال',
  },
  '/booking': {
    fr: 'Réservation en Direct · Hôtel Césarée Cherchell',
    en: 'Direct Reservation · Hôtel Césarée Cherchell',
    ar: 'الحجز المباشر · فندق سيزاري شرشال',
  },
  '/contact': {
    fr: 'Contact & Accès à Cherchell · Hôtel Césarée',
    en: 'Contact & Directions · Hôtel Césarée Cherchell',
    ar: 'اتصل بنا والوصول · فندق سيزاري شرشال',
  },
  '/policies': {
    fr: 'Conditions & Mentions Légales · Hôtel Césarée',
    en: 'Policies & Legal Information · Hôtel Césarée',
    ar: 'السياسات والشروط · فندق سيزاري',
  },
};

export function SeoHead() {
  const { pathname } = useRouter();
  const { locale, pick } = useLocale();
  const { settings, rooms } = usePublicSite();

  useEffect(() => {
    let title = ROUTE_TITLES[pathname]?.[locale] || ROUTE_TITLES['/'][locale];
    if (pathname.startsWith('/rooms/')) {
      const slug = pathname.replace('/rooms/', '');
      const room = rooms.find((r) => r.slug === slug);
      if (room) {
        title = `${pick(room.name)} · Hôtel Césarée Cherchell`;
      }
    }

    document.title = title;

    const descMap = {
      fr: 'Hôtel Césarée à Cherchell, Algérie. Demeure historique rénovée en 2024 : chambres contemporaines, balcons sur le phare, restaurant, salon de thé et événements.',
      en: 'Hôtel Césarée in Cherchell, Algeria. Historic landmark restored in 2024 featuring renovated guest rooms, lighthouse balcony views, dining, tea salon, and events.',
      ar: 'فندق سيزاري في شرشال، الجزائر. صرح تاريخي أعيد تأهيله عام 2024 يضم غرفاً عصرية وإطلالات على المنارة ومطعماً وصالون شاي وقاعات للفعاليات.',
    };

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', descMap[locale]);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', descMap[locale]);

    // Structured data (JSON-LD Hotel schema)
    const ldId = 'cesaree-hotel-jsonld';
    let script = document.getElementById(ldId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = ldId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }

    const structuredData = {
      '@context': 'https://schema.org',
      '@type': 'Hotel',
      name: settings.hotelName,
      slogan: settings.motto,
      description: descMap[locale],
      url: window.location.origin,
      image: `${window.location.origin}/images/facade-night.jpg`,
      logo: `${window.location.origin}/brand/hotel-cesaree-logo.jpg`,
      telephone: settings.phone || undefined,
      email: settings.email || undefined,
      checkinTime: settings.checkInTime,
      checkoutTime: settings.checkOutTime,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Rue Abdelhak Noufi',
        addressLocality: 'Cherchell',
        addressRegion: 'Tipasa',
        postalCode: '42002',
        addressCountry: 'DZ',
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: 36.6064,
        longitude: 2.1876,
      },
    };
    script.textContent = JSON.stringify(structuredData);
  }, [pathname, locale, settings, rooms, pick]);

  return null;
}
