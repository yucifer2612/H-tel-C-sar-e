import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  HOTEL_PHOTOS,
  INITIAL_DINING_VENUES,
  INITIAL_EVENT_SPACES,
  INITIAL_ROOM_CATEGORIES,
} from '../data/hotelData';
import { getBestPromoForRoomHelper, type BestRoomPromotion } from '../lib/promotions';
import { fetchPublicBootstrap, type PublicBootstrapPayload } from '../services/api';
import type {
  DiningVenueRecord,
  EventSpaceRecord,
  HotelPhoto,
  HotelServiceRecord,
  HotelSettingsPublic,
  PublicFaqRecord,
  PublicPromotionRecord,
  PublicReviewRecord,
  RoomCategoryRecord,
} from '../types/hotel';

const FALLBACK_SETTINGS: HotelSettingsPublic = {
  hotelName: 'Hôtel Césarée',
  legalName: 'Hôtel Césarée — Cherchell, Wilaya de Tipasa',
  motto: 'Histoire et Culture',
  tagline: {
    fr: 'Un séjour intemporel au cœur de Cherchell',
    en: 'A timeless stay in the heart of Cherchell',
    ar: 'إقامة خالدة في قلب شرشال التاريخية',
  },
  address: {
    fr: 'Rue Abdelhak Noufi, Centre-ville, 42002 Cherchell, Wilaya de Tipasa, Algérie',
    en: 'Rue Abdelhak Noufi, City Center, 42002 Cherchell, Tipasa Province, Algeria',
    ar: 'شارع عبد الحق نوفي، وسط المدينة، 42002 شرشال، ولاية تيبازة، الجزائر',
  },
  coordinates: '36.6064° N, 2.1876° E',
  googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=36.6064,2.1876',
  phone: '+213 24 33 34 39',
  email: '',
  whatsapp: '',
  facebookUrl: '',
  instagramUrl: '',
  currency: 'DZD',
  timezone: 'Africa/Algiers',
  taxRatePercent: 9,
  checkInTime: '14:00',
  checkOutTime: '12:00',
  receptionHours: {
    fr: 'Réception 24h/24 · Arrivée dès 14h00 · Départ jusqu’à 12h00',
    en: '24-hour reception · Check-in from 14:00 · Check-out until 12:00',
    ar: 'الاستقبال مفتوح 24 ساعة · تسجيل الوصول من 14:00 · المغادرة حتى 12:00',
  },
  reservationPolicy: { fr: '', en: '', ar: '' },
  cancellationPolicy: { fr: '', en: '', ar: '' },
  privacyPolicy: { fr: '', en: '', ar: '' },
  websiteIntegration: {
    onlineBookingEnabled: true,
    autoConfirmWebsiteBookings: false,
    showPublicRates: true,
    showPromotionsOnWebsite: true,
    showTestimonialsOnWebsite: true,
  },
};

interface PublicSiteContextValue {
  loading: boolean;
  previewMode: boolean;
  settings: HotelSettingsPublic;
  rooms: RoomCategoryRecord[];
  gallery: HotelPhoto[];
  diningVenues: DiningVenueRecord[];
  eventSpaces: EventSpaceRecord[];
  services: HotelServiceRecord[];
  addons: HotelServiceRecord[];
  promotions: PublicPromotionRecord[];
  testimonials: PublicReviewRecord[];
  cms: Record<string, any>;
  aiConfig: PublicBootstrapPayload['aiConfig'] | null;
  faqs: PublicFaqRecord[];
  refresh: () => Promise<void>;
  getBestPromoForRoom: (roomSlug: string, basePrice: number) => BestRoomPromotion | null;
}

const PublicSiteContext = createContext<PublicSiteContextValue | null>(null);

export function PublicSiteProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<PublicBootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const preview = new URLSearchParams(window.location.search).get('preview') === 'cms';
      const payload = await fetchPublicBootstrap(preview);
      setData(payload);
    } catch (err) {
      console.error('[Hôtel Césarée] Bootstrap fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const value = useMemo<PublicSiteContextValue>(() => {
    const promos = data?.promotions ?? [];
    return {
      loading,
      previewMode: Boolean(data?.previewMode),
      settings: data?.settings ?? FALLBACK_SETTINGS,
      rooms: data?.rooms && data.rooms.length > 0 ? data.rooms : INITIAL_ROOM_CATEGORIES,
      gallery: data?.gallery && data.gallery.length > 0 ? data.gallery : HOTEL_PHOTOS,
      diningVenues:
        data?.diningVenues && data.diningVenues.length > 0
          ? data.diningVenues
          : INITIAL_DINING_VENUES,
      eventSpaces:
        data?.eventSpaces && data.eventSpaces.length > 0
          ? data.eventSpaces
          : INITIAL_EVENT_SPACES,
      services: data?.services ?? [],
      addons: data?.addons ?? [],
      promotions: promos,
      testimonials: data?.testimonials ?? [],
      cms: data?.cms ?? {},
      aiConfig: data?.aiConfig ?? null,
      faqs: data?.faqs ?? [],
      refresh: load,
      getBestPromoForRoom: (roomSlug, basePrice) =>
        getBestPromoForRoomHelper(promos, roomSlug, basePrice),
    };
  }, [data, loading, load]);

  return <PublicSiteContext.Provider value={value}>{children}</PublicSiteContext.Provider>;
}

export function usePublicSite(): PublicSiteContextValue {
  const ctx = useContext(PublicSiteContext);
  if (!ctx) throw new Error('usePublicSite must be used inside PublicSiteProvider');
  return ctx;
}
