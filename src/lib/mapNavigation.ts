import type { LocalizedText } from '../types/hotel';

export interface MapLatLng {
  lat: number;
  lng: number;
}

export const CESAREE_HOTEL_POSITION: MapLatLng = {
  lat: 36.6064,
  lng: 2.1876,
};

export const CESAREE_GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=36.6064,2.1876';

export type VerifiedCherchellPlaceId =
  | 'hotel-cesaree'
  | 'place-romaine'
  | 'musee-cherchell'
  | 'phare-cherchell'
  | 'theatre-romain'
  | 'thermes-ouest';

export interface VerifiedCherchellPlace {
  id: VerifiedCherchellPlaceId;
  position: MapLatLng;
  category: 'hotel' | 'heritage' | 'maritime' | 'square';
  name: LocalizedText;
  description: LocalizedText;
}

// Verified public landmarks of Cherchell (ancient Caesarea of Mauretania) — zero fabricated walking times
export const VERIFIED_CHERCHELL_PLACES: VerifiedCherchellPlace[] = [
  {
    id: 'hotel-cesaree',
    position: CESAREE_HOTEL_POSITION,
    category: 'hotel',
    name: {
      fr: 'Hôtel Césarée',
      en: 'Hôtel Césarée',
      ar: 'فندق سيزاري',
    },
    description: {
      fr: 'Rue Abdelhak Noufi, centre historique de Cherchell.',
      en: 'Rue Abdelhak Noufi, historic center of Cherchell.',
      ar: 'شارع عبد الحق نوفي، وسط مدينة شرشال التاريخي.',
    },
  },
  {
    id: 'place-romaine',
    position: { lat: 36.6075, lng: 2.1889 },
    category: 'square',
    name: {
      fr: 'Place des Martyrs (Place Romaine)',
      en: 'Martyrs Square (Roman Square)',
      ar: 'ساحة الشهداء (الساحة الرومانية)',
    },
    description: {
      fr: 'Esplanade historique bordée de vestiges antiques, de palmiers et d’arbres centenaires face à la Méditerranée.',
      en: 'Historic sea-facing esplanade lined with ancient columns, palms, and mature greenery.',
      ar: 'ساحة تاريخية مطلة على البحر المتوسط، تضم أعمدة أثرية وأشجاراً معمرة.',
    },
  },
  {
    id: 'musee-cherchell',
    position: { lat: 36.6068, lng: 2.1895 },
    category: 'heritage',
    name: {
      fr: 'Musée Public National de Cherchell',
      en: 'National Public Museum of Cherchell',
      ar: 'المتحف العمومي الوطني لشرشال',
    },
    description: {
      fr: 'Inauguré en 1908, abritant l’une des collections les plus remarquables de sculptures et mosaïques de Césarée de Maurétanie.',
      en: 'Opened in 1908, housing remarkable Roman-Mauretanian sculptures and mosaics from ancient Caesarea.',
      ar: 'أُنشئ عام 1908 ويضم مجموعة نادرة من التماثيل والفسيفساء من عصر قيصرية الموريطانية.',
    },
  },
  {
    id: 'phare-cherchell',
    position: { lat: 36.6119, lng: 2.1879 },
    category: 'maritime',
    name: {
      fr: 'Phare & Port de Cherchell',
      en: 'Cherchell Lighthouse & Harbor',
      ar: 'منارة وميناء شرشال',
    },
    description: {
      fr: 'Repère maritime emblématique sur l’îlot Joinville, visible depuis les balcons de l’hôtel orientés vers la mer.',
      en: 'Iconic white coastal lighthouse visible from the hotel’s sea-facing wrought-iron balconies.',
      ar: 'معلم بحري بارز يظهر من شرفات الفندق المطلة على البحر المتوسط.',
    },
  },
  {
    id: 'theatre-romain',
    position: { lat: 36.6054, lng: 2.1922 },
    category: 'heritage',
    name: {
      fr: 'Théâtre Romain de Césarée',
      en: 'Roman Theatre of Caesarea',
      ar: 'المسرح الروماني لقيصرية',
    },
    description: {
      fr: 'Vestige majeur de la capitale antique fondée sous le règne de Juba II.',
      en: 'Major archaeological monument of ancient Caesarea of Mauretania.',
      ar: 'معلم أثري رئيسي من عاصمة موريطانيا القديمة.',
    },
  },
  {
    id: 'thermes-ouest',
    position: { lat: 36.6059, lng: 2.1828 },
    category: 'heritage',
    name: {
      fr: 'Thermes de l’Ouest',
      en: 'Western Roman Baths',
      ar: 'الحمامات الرومانية الغربية',
    },
    description: {
      fr: 'Ensemble thermal antique surplombant le littoral méditerranéen de Cherchell.',
      en: 'Ancient Roman bath complex overlooking the western shoreline of Cherchell.',
      ar: 'مجمع حمامات روماني أثري يطل على الساحل الغربي لشرشال.',
    },
  },
];

export function buildHotelNavigationUrl(origin?: MapLatLng | null): string {
  const dest = `${CESAREE_HOTEL_POSITION.lat},${CESAREE_HOTEL_POSITION.lng}`;
  if (origin) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${dest}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
}

export function buildOsmDirectionsUrl(origin?: MapLatLng | null): string {
  const dest = `${CESAREE_HOTEL_POSITION.lat},${CESAREE_HOTEL_POSITION.lng}`;
  if (origin) {
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${origin.lat}%2C${origin.lng}%3B${dest}`;
  }
  return `https://www.openstreetmap.org/?mlat=${CESAREE_HOTEL_POSITION.lat}&mlon=${CESAREE_HOTEL_POSITION.lng}#map=16/${CESAREE_HOTEL_POSITION.lat}/${CESAREE_HOTEL_POSITION.lng}`;
}
