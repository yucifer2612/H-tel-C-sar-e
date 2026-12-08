import type {
  DiningVenueRecord,
  EventSpaceRecord,
  HotelPhoto,
  HotelServiceRecord,
  HotelSettingsPublic,
  Locale,
  PublicFaqRecord,
  PublicPromotionRecord,
  PublicReviewRecord,
  RoomCategoryRecord,
} from '../types/hotel';
import type { CherchellWeatherData } from '../lib/weather';

export interface PublicBootstrapPayload {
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
  aiConfig: {
    enabled: boolean;
    voiceEnabled: boolean;
    supportedLanguages: Locale[];
    voiceLanguages: Locale[];
    voiceProvider: string;
    speechRate: number;
    greetings: Record<Locale, { title: string; subtitle: string }>;
    suggestedQuestions: Record<Locale, string[]>;
    handoverEnabled: boolean;
    liveAssistantReady: boolean;
    realtimeVoiceReady: boolean;
  };
  faqs: PublicFaqRecord[];
}

export interface LiveStayQuote {
  nights: number;
  averageNightlyRate: number;
  roomSubtotal: number;
  addonsSubtotal: number;
  discountAmount: number;
  taxRatePercent: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  rateConfirmed: boolean;
  appliedPromo: {
    id: number;
    code: string;
    titleEn: string;
    titleFr: string;
    titleAr: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    discountAmount: number;
    minNights: number;
    endDate: string;
  } | null;
  promoStatus: 'none' | 'applied' | 'invalid_or_expired' | 'room_not_eligible' | 'min_nights_not_met';
  promoMessage?: string;
  availableCount: number;
  validationError?: string;
}

export interface BookingRecordResponse {
  id: number;
  reference: string;
  roomSlug: string;
  roomName: { en: string; fr: string; ar: string };
  roomNumber: string | null;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  addons: string[];
  promoCode: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  paymentPreference: 'on_site' | 'online_upcoming';
  specialRequests: string;
  roomSubtotal: number;
  addonsSubtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  currency: string;
  rateConfirmed: boolean;
  status: string;
  paymentStatus: string;
  source: string;
  locale: Locale;
  createdAt: string;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as any)?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export async function fetchPublicBootstrap(previewCms = false): Promise<PublicBootstrapPayload> {
  const url = previewCms ? '/api/public/bootstrap?preview=cms' : '/api/public/bootstrap';
  const res = await fetch(url, { credentials: 'include' });
  return parseJsonOrThrow<PublicBootstrapPayload>(res);
}

export async function fetchCherchellWeather(force = false): Promise<CherchellWeatherData> {
  const res = await fetch(force ? '/api/weather?refresh=1' : '/api/weather');
  return parseJsonOrThrow<CherchellWeatherData>(res);
}

export async function fetchStayQuote(params: {
  roomSlug: string;
  checkIn: string;
  checkOut: string;
  addons?: string[];
  promoCode?: string;
}): Promise<LiveStayQuote> {
  const res = await fetch('/api/public/quote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<LiveStayQuote>(res);
}

export async function createPublicBooking(payload: Record<string, any>): Promise<BookingRecordResponse> {
  const res = await fetch('/api/public/reservations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<BookingRecordResponse>(res);
}

export async function lookupPublicBooking(
  reference: string,
  verificationContact: string
): Promise<BookingRecordResponse> {
  const res = await fetch('/api/public/reservations/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reference, verificationContact }),
  });
  const data = await parseJsonOrThrow<{ ok: boolean; booking: BookingRecordResponse }>(res);
  return data.booking;
}

export async function modifyPublicBooking(
  reference: string,
  payload: { verificationContact: string; checkIn: string; checkOut: string; specialRequests?: string }
): Promise<BookingRecordResponse> {
  const res = await fetch(`/api/public/reservations/${encodeURIComponent(reference)}/modify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ ok: boolean; booking: BookingRecordResponse }>(res);
  return data.booking;
}

export async function cancelPublicBooking(
  reference: string,
  verificationContact: string
): Promise<{ ok: boolean; reference: string; status: string }> {
  const res = await fetch(`/api/public/reservations/${encodeURIComponent(reference)}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verificationContact }),
  });
  return parseJsonOrThrow(res);
}

export async function submitPublicInquiry(payload: {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  category?: string;
  message: string;
  locale: Locale;
}): Promise<{ id: string }> {
  const res = await fetch('/api/public/inquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function submitEventInquiry(payload: {
  contactName: string;
  organization?: string;
  email: string;
  phone?: string;
  spaceId?: string;
  eventType: string;
  eventDate?: string;
  estimatedGuests: number;
  setupStyle?: string;
  cateringNeeded: boolean;
  details: string;
  locale: Locale;
}): Promise<{ ok: boolean; reference: string }> {
  const res = await fetch('/api/public/event-inquiries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function submitPublicReview(payload: {
  guestName: string;
  guestEmail?: string;
  reservationReference?: string;
  rating: number;
  title?: string;
  comment: string;
}): Promise<{ ok: boolean; id: number }> {
  const res = await fetch('/api/public/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}
