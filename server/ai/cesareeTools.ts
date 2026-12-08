import { getDb } from '../db.ts';
import { createNotification, logActivity } from '../auth.ts';
import {
  addDays,
  calculateStayQuote,
  getAlgiersToday,
  getHotelSettings,
} from '../helpers.ts';
import { verifyAndGetBookingStatus } from '../bookingService.ts';
import { VERIFIED_CHERCHELL_PLACES } from '../../src/lib/mapNavigation.ts';
import type { SupportedConciergeLocale } from '../aiSettings.ts';

export interface ConciergeArtifacts {
  accommodations: Array<{
    slug: string;
    name: string;
    subtitle: string;
    basePrice: number;
    rateConfirmed: boolean;
    maxGuests: number;
    beds: string;
    imageUrl: string;
    availableNow: number;
  }>;
  quote: {
    roomSlug: string;
    roomName: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    totalAmount: number;
    currency: string;
    rateConfirmed: boolean;
    availableCount: number;
  } | null;
  dining: Array<{
    id: string;
    name: string;
    venueType: string;
    hours: string;
    hoursConfirmed: boolean;
    imageUrl: string;
  }>;
  events: Array<{
    id: string;
    name: string;
    capacityNote: string;
    imageUrl: string;
  }>;
  mapPreview: boolean;
  uiActions: Array<{
    type: 'navigate' | 'prepare_booking' | 'open_map';
    path?: string;
    bookingDraft?: Record<string, any>;
  }>;
  handover: { ticketId: string } | null;
}

export function createEmptyArtifacts(): ConciergeArtifacts {
  return {
    accommodations: [],
    quote: null,
    dining: [],
    events: [],
    mapPreview: false,
    uiActions: [],
    handover: null,
  };
}

function pickLocalized(row: any, prefix: string, locale: SupportedConciergeLocale): string {
  if (locale === 'ar') return String(row[`${prefix}_ar`] || row[`${prefix}_fr`] || row[`${prefix}_en`] || '');
  if (locale === 'en') return String(row[`${prefix}_en`] || row[`${prefix}_fr`] || '');
  return String(row[`${prefix}_fr`] || row[`${prefix}_en`] || '');
}

export async function buildLiveHotelKnowledgeContext(locale: SupportedConciergeLocale): Promise<string> {
  const db = getDb();
  const settings = await getHotelSettings();
  const today = getAlgiersToday();

  const [rooms, dining, events, promos, faqs] = await Promise.all([
    db.prepare(`SELECT * FROM room_types WHERE is_active = 1 ORDER BY sort_order ASC`).all() as Promise<any[]>,
    db.prepare(`SELECT * FROM dining_venues WHERE is_active = 1 ORDER BY sort_order ASC`).all() as Promise<any[]>,
    db.prepare(`SELECT * FROM event_spaces WHERE is_active = 1 ORDER BY sort_order ASC`).all() as Promise<any[]>,
    db
      .prepare(`SELECT * FROM promotions WHERE is_active = 1 AND show_on_website = 1 AND start_date <= ? AND end_date >= ?`)
      .all(today, today) as Promise<any[]>,
    db.prepare(`SELECT * FROM ai_faqs WHERE is_active = 1 ORDER BY sort_order ASC`).all() as Promise<any[]>,
  ]);

  const lines: string[] = [
    `Date locale (Algérie): ${today}`,
    `Hôtel: ${settings.hotelName} — Devise officielle: "${settings.motto}"`,
    `Adresse vérifiée: ${settings.address[locale]} (${settings.coordinates})`,
    settings.phone ? `Téléphone réception: ${settings.phone}` : 'Téléphone: communiqué via la page Contact.',
    settings.email ? `E-mail: ${settings.email}` : 'E-mail officiel: en cours de validation par la direction (formulaire en ligne disponible).',
    `Horaires réception: ${settings.receptionHours[locale]}`,
    `Politique réservation: ${settings.reservationPolicy[locale]}`,
    `Politique annulation: ${settings.cancellationPolicy[locale]}`,
    `Histoire vérifiée: Édifice patrimonial de Cherchell (antique Césarée de Maurétanie), héritage architectural vers 1910, entièrement rénové et rouvert en septembre 2024. Ne jamais inventer de célébrités, récompenses ou dates non vérifiées.`,
    '',
    'CATÉGORIES DE CHAMBRES:',
    ...rooms.map(
      (r) =>
        `- ${pickLocalized(r, 'name', locale)} (slug: ${r.slug}) | Capacité max: ${r.max_guests} pers. | Lit: ${pickLocalized(r, 'beds', locale)} | Tarif indicatif: ${r.base_price} ${settings.currency}/nuit (${r.rate_confirmed ? 'confirmé' : 'à confirmer par la direction'})`
    ),
    '',
    'RESTAURATION & SALON DE THÉ:',
    ...dining.map(
      (d) =>
        `- ${pickLocalized(d, 'name', locale)}: ${pickLocalized(d, 'description', locale)} | Horaires: ${pickLocalized(d, 'hours', locale)}`
    ),
    '',
    'ÉVÉNEMENTS & CONFÉRENCES:',
    ...events.map(
      (ev) =>
        `- ${pickLocalized(ev, 'name', locale)}: ${pickLocalized(ev, 'capacity_note', locale)}`
    ),
  ];

  if (promos.length > 0) {
    lines.push(
      '',
      'OFFRES ACTIVES:',
      ...promos.map(
        (p) =>
          `- Code ${p.code}: ${pickLocalized(p, 'title', locale)} (${p.discount_type === 'percentage' ? `${p.discount_value}%` : `${p.discount_value} ${settings.currency}`}, min ${p.min_nights} nuits)`
      )
    );
  }

  if (faqs.length > 0) {
    lines.push(
      '',
      'QUESTIONS FRÉQUENTES:',
      ...faqs.map((f) => `Q: ${pickLocalized(f, 'question', locale)} -> R: ${pickLocalized(f, 'answer', locale)}`)
    );
  }

  return lines.join('\n');
}

export const CESAREE_LLM_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'search_accommodations',
      description: 'List active Hôtel Césarée room categories with live operational availability and configurable rates.',
      parameters: {
        type: 'object',
        properties: {
          guests: { type: 'number', description: 'Optional minimum guest capacity' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_availability_and_quote',
      description: 'Check live room availability and compute an indicative/confirmed quote in DZD for specific stay dates.',
      parameters: {
        type: 'object',
        properties: {
          roomSlug: { type: 'string', description: 'Room category slug' },
          checkIn: { type: 'string', description: 'Check-in ISO date YYYY-MM-DD' },
          checkOut: { type: 'string', description: 'Check-out ISO date YYYY-MM-DD' },
          promoCode: { type: 'string', description: 'Optional promo code' },
        },
        required: ['checkIn', 'checkOut'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_dining_and_events',
      description: 'Retrieve verified Restaurant, Café/Salon de Thé, and Events/Conferences spaces.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_location_and_heritage',
      description: 'Retrieve verified Cherchell location coordinates, landmarks, and architectural heritage timeline.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_booking_status',
      description: 'Look up an existing reservation status by its CS-* reference.',
      parameters: {
        type: 'object',
        properties: {
          reference: { type: 'string', description: 'Reservation reference e.g. CS-261208-1234' },
        },
        required: ['reference'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'navigate_site',
      description: 'Guide the visitor to a page on the Hôtel Césarée website (/heritage, /rooms, /dining, /events, /gallery, /booking, /contact).',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Target route path' },
        },
        required: ['path'],
      },
    },
  },
];

export async function createConciergeHandoverTicket(input: {
  conversationId?: string;
  guestName?: string;
  email?: string;
  phone?: string;
  topic?: string;
  details: string;
  urgency?: string;
  source?: string;
  ip?: string;
}): Promise<{ ok: boolean; ticketId?: string; error?: string }> {
  const details = String(input.details || '').trim().slice(0, 1500);
  if (details.length < 5) {
    return { ok: false, error: 'Veuillez préciser votre demande.' };
  }

  const db = getDb();
  const ticketId = `HND-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  const guestName = String(input.guestName || 'Visiteur').trim().slice(0, 100);
  const topic = String(input.topic || 'Assistance Réception').trim().slice(0, 120);

  await db
    .prepare(
      `INSERT INTO concierge_handovers (ticket_id, conversation_id, guest_name, email, phone, topic, details, urgency, source, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Open')`
    )
    .run(
      ticketId,
      String(input.conversationId || ''),
      guestName,
      String(input.email || '').trim().slice(0, 160),
      String(input.phone || '').trim().slice(0, 40),
      topic,
      details,
      String(input.urgency || 'Normal'),
      String(input.source || 'AI Concierge')
    );

  await createNotification({
    type: 'handover',
    severity: 'warning',
    title: `Demande conciergerie · ${ticketId}`,
    message: `${guestName} — ${topic}: ${details.slice(0, 90)}`,
    linkModule: 'ai_concierge',
  });

  await logActivity({
    user: null,
    action: 'CONCIERGE_HANDOVER_CREATED',
    entityType: 'handover',
    entityId: ticketId,
    details: `${guestName}: ${topic}`,
    ip: input.ip,
  });

  return { ok: true, ticketId };
}

export async function executeCesareeTool(
  name: string,
  args: Record<string, any>,
  ctx: {
    locale: SupportedConciergeLocale;
    conversationId: string;
    artifacts: ConciergeArtifacts;
    ip?: string;
  }
): Promise<any> {
  const db = getDb();
  const settings = await getHotelSettings();

  if (name === 'search_accommodations') {
    const minGuests = Number(args.guests || 1);
    const rows = (await db
      .prepare(
        `SELECT rt.*,
          (SELECT COUNT(*) FROM rooms r WHERE r.room_type_slug = rt.slug AND r.is_blocked = 0 AND r.status = 'Available') as available_now
         FROM room_types rt
         WHERE rt.is_active = 1 AND rt.max_guests >= ?
         ORDER BY rt.sort_order ASC`
      )
      .all(minGuests)) as any[];

    const mapped = rows.map((r) => ({
      slug: String(r.slug),
      name: pickLocalized(r, 'name', ctx.locale),
      subtitle: pickLocalized(r, 'subtitle', ctx.locale),
      basePrice: Number(r.base_price || 0),
      rateConfirmed: Boolean(r.rate_confirmed),
      maxGuests: Number(r.max_guests || 2),
      beds: pickLocalized(r, 'beds', ctx.locale),
      imageUrl: String(r.image_url || ''),
      availableNow: Number(r.available_now || 0),
    }));
    ctx.artifacts.accommodations = mapped;
    return { currency: settings.currency, rooms: mapped };
  }

  if (name === 'check_availability_and_quote') {
    const today = getAlgiersToday();
    const checkIn = String(args.checkIn || addDays(today, 1));
    const checkOut = String(args.checkOut || addDays(checkIn, 2));
    const requestedSlug = String(args.roomSlug || '').trim();

    const roomTypes = (await db
      .prepare(`SELECT * FROM room_types WHERE is_active = 1 ORDER BY sort_order ASC`)
      .all()) as any[];
    const chosen =
      roomTypes.find((r) => r.slug === requestedSlug) ||
      roomTypes.find((r) => `${r.slug} ${r.name_fr} ${r.name_en}`.toLowerCase().includes(requestedSlug.toLowerCase())) ||
      roomTypes[0];

    if (!chosen) return { error: 'Aucune chambre configurée.' };

    const quote = await calculateStayQuote({
      roomSlug: chosen.slug,
      checkIn,
      checkOut,
      promoCode: String(args.promoCode || ''),
    });

    ctx.artifacts.quote = {
      roomSlug: chosen.slug,
      roomName: pickLocalized(chosen, 'name', ctx.locale),
      checkIn,
      checkOut,
      nights: quote.nights,
      totalAmount: quote.totalAmount,
      currency: quote.currency,
      rateConfirmed: quote.rateConfirmed,
      availableCount: quote.availableCount,
    };
    ctx.artifacts.uiActions.push({
      type: 'prepare_booking',
      bookingDraft: { roomSlug: chosen.slug, checkIn, checkOut },
    });

    return { room: pickLocalized(chosen, 'name', ctx.locale), checkIn, checkOut, ...quote };
  }

  if (name === 'get_dining_and_events') {
    const [diningRows, eventRows] = await Promise.all([
      db.prepare(`SELECT * FROM dining_venues WHERE is_active = 1 ORDER BY sort_order ASC`).all() as Promise<any[]>,
      db.prepare(`SELECT * FROM event_spaces WHERE is_active = 1 ORDER BY sort_order ASC`).all() as Promise<any[]>,
    ]);

    ctx.artifacts.dining = diningRows.map((d) => ({
      id: String(d.id),
      name: pickLocalized(d, 'name', ctx.locale),
      venueType: String(d.venue_type),
      hours: pickLocalized(d, 'hours', ctx.locale),
      hoursConfirmed: Boolean(d.hours_confirmed),
      imageUrl: String(d.image_url),
    }));
    ctx.artifacts.events = eventRows.map((e) => ({
      id: String(e.id),
      name: pickLocalized(e, 'name', ctx.locale),
      capacityNote: pickLocalized(e, 'capacity_note', ctx.locale),
      imageUrl: String(e.image_url),
    }));

    return { dining: ctx.artifacts.dining, events: ctx.artifacts.events };
  }

  if (name === 'get_location_and_heritage') {
    ctx.artifacts.mapPreview = true;
    return {
      address: settings.address[ctx.locale],
      coordinates: settings.coordinates,
      landmarks: VERIFIED_CHERCHELL_PLACES.map((p) => ({
        name: p.name[ctx.locale],
        description: p.description[ctx.locale],
      })),
    };
  }

  if (name === 'get_booking_status') {
    const res = await verifyAndGetBookingStatus({
      reference: String(args.reference || ''),
      requireContact: false,
    });
    return res;
  }

  if (name === 'navigate_site') {
    const allowed = ['/', '/heritage', '/rooms', '/dining', '/events', '/gallery', '/booking', '/contact', '/policies'];
    const target = String(args.path || '/');
    const safePath = allowed.includes(target) || target.startsWith('/rooms/') ? target : '/';
    ctx.artifacts.uiActions.push({ type: 'navigate', path: safePath });
    return { navigatedTo: safePath };
  }

  return { error: `Outil inconnu: ${name}` };
}
