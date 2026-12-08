export type Locale = 'fr' | 'en' | 'ar';

export interface LocalizedText {
  fr: string;
  en: string;
  ar: string;
}

export interface HotelPhoto {
  id: string;
  src: string;
  figureNumber: string;
  category: 'architecture' | 'rooms' | 'views' | 'dining' | 'heritage';
  aspect: 'landscape' | 'portrait';
  alt: LocalizedText;
  caption: LocalizedText;
  locationNote: LocalizedText;
}

export interface RoomCategoryRecord {
  slug: string;
  editorialIndex: string;
  category: 'double' | 'twin' | 'family' | 'balcony';
  name: LocalizedText;
  subtitle: LocalizedText;
  summary: LocalizedText;
  description: LocalizedText;
  viewType: LocalizedText;
  basePrice: number;
  weekendPrice: number | null;
  minStay: number;
  maxStay: number;
  maxGuests: number;
  beds: LocalizedText;
  sizeSqm: number;
  rateConfirmed: boolean;
  primaryPhotoId: string;
  imageUrl: string;
  galleryUrls: string[];
  highlights: LocalizedText[];
  amenities: LocalizedText[];
  operationalRooms: number;
  availableNow: number;
}

export interface DiningMenuCategory {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  items: Array<{
    name: LocalizedText;
    note?: LocalizedText;
    priceDzd?: number | null;
  }>;
}

export interface DiningVenueRecord {
  id: string;
  editorialIndex: string;
  venueType: 'restaurant' | 'cafe';
  name: LocalizedText;
  setting: LocalizedText;
  description: LocalizedText;
  hours: LocalizedText;
  hoursConfirmed: boolean;
  menuNote: LocalizedText;
  menuCategories: DiningMenuCategory[];
  photoId: string;
  imageUrl: string;
}

export interface EventSpaceRecord {
  id: string;
  name: LocalizedText;
  category: 'conference' | 'reception' | 'meeting' | 'celebration';
  description: LocalizedText;
  setupOptions: LocalizedText[];
  capacityNote: LocalizedText;
  capacityConfirmed: boolean;
  imageUrl: string;
}

export interface HotelServiceRecord {
  id: number;
  code: string;
  name: LocalizedText;
  category: string;
  description: LocalizedText;
  price: number;
  billing: 'per_stay' | 'per_night' | string;
  schedule: string;
}

export interface PublicPromotionRecord {
  id: number;
  title: LocalizedText;
  code: string;
  description: LocalizedText;
  imageUrl: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  startDate: string;
  endDate: string;
  applicableRooms: string[];
  bookingConditions: string;
  minNights: number;
}

export interface PublicReviewRecord {
  id: number;
  guestName: string;
  rating: number;
  title: string;
  comment: string;
  reply: string;
  createdAt: string;
}

export interface PublicFaqRecord {
  id: number;
  category: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export interface HotelSettingsPublic {
  hotelName: string;
  legalName: string;
  motto: string;
  tagline: LocalizedText;
  address: LocalizedText;
  coordinates: string;
  googleMapsUrl: string;
  phone: string;
  email: string;
  whatsapp: string;
  facebookUrl: string;
  instagramUrl: string;
  currency: string;
  timezone: string;
  taxRatePercent: number;
  checkInTime: string;
  checkOutTime: string;
  receptionHours: LocalizedText;
  reservationPolicy: LocalizedText;
  cancellationPolicy: LocalizedText;
  privacyPolicy: LocalizedText;
  websiteIntegration: {
    onlineBookingEnabled: boolean;
    autoConfirmWebsiteBookings: boolean;
    showPublicRates: boolean;
    showPromotionsOnWebsite: boolean;
    showTestimonialsOnWebsite: boolean;
  };
}

export type PaymentPreference = 'on_site' | 'online_upcoming';

export interface BookingDraft {
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  roomSlug: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  paymentPreference: PaymentPreference;
  specialRequests: string;
}

export interface BookingValidationErrors {
  checkIn?: string;
  checkOut?: string;
  adults?: string;
  roomSlug?: string;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
}
