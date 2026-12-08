import { getDb } from './db.ts';
import { createNotification, logActivity } from './auth.ts';
import {
  calculateStayQuote,
  findAvailableRooms,
  generateReservationReference,
  getAlgiersToday,
  getHotelSettings,
} from './helpers.ts';

export interface BookingRequestInput {
  roomSlug: string;
  checkIn: string;
  checkOut: string;
  adults?: number;
  children?: number;
  addons?: string[];
  promoCode?: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  paymentPreference?: 'on_site' | 'online_upcoming';
  specialRequests?: string;
  locale?: 'en' | 'fr' | 'ar';
  source?: string;
  idempotencyKey?: string;
  ip?: string;
}

export interface PersistedBookingSummary {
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
  locale: 'en' | 'fr' | 'ar';
  createdAt: string;
}

export interface BookingRequestResult {
  ok: boolean;
  persisted?: boolean;
  deduplicated?: boolean;
  httpStatus: number;
  error?: string;
  reservation?: PersistedBookingSummary;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizePhoneDigits(phone: string): string {
  return String(phone || '').replace(/\D+/g, '');
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function hydrateRow(row: any, currency: string): PersistedBookingSummary {
  let addons: string[] = [];
  try {
    const parsed = JSON.parse(row.addons_json || '[]');
    if (Array.isArray(parsed)) addons = parsed.map(String);
  } catch {
    addons = [];
  }

  return {
    id: Number(row.id),
    reference: String(row.reference),
    roomSlug: String(row.room_type_slug),
    roomName: {
      en: String(row.name_en || row.room_type_slug),
      fr: String(row.name_fr || row.name_en || row.room_type_slug),
      ar: String(row.name_ar || row.name_en || row.room_type_slug),
    },
    roomNumber: row.room_number ? String(row.room_number) : null,
    checkIn: String(row.check_in),
    checkOut: String(row.check_out),
    nights: Number(row.nights),
    adults: Number(row.adults),
    children: Number(row.children),
    addons,
    promoCode: String(row.promo_code || ''),
    guestName: String(row.guest_name),
    guestEmail: String(row.guest_email),
    guestPhone: String(row.guest_phone),
    paymentPreference:
      row.payment_preference === 'online_upcoming' ? 'online_upcoming' : 'on_site',
    specialRequests: String(row.special_requests || ''),
    roomSubtotal: Number(row.room_subtotal || 0),
    addonsSubtotal: Number(row.addons_subtotal || 0),
    discountAmount: Number(row.discount_amount || 0),
    taxAmount: Number(row.tax_amount || 0),
    totalAmount: Number(row.total_amount || 0),
    paidAmount: Number(row.paid_amount || 0),
    currency,
    rateConfirmed: Boolean(row.rate_confirmed),
    status: String(row.status),
    paymentStatus: String(row.payment_status || 'Unpaid'),
    source: String(row.source || 'Website'),
    locale: row.locale === 'ar' || row.locale === 'en' ? row.locale : 'fr',
    createdAt: String(row.created_at),
  };
}

export async function submitBookingRequest(
  input: BookingRequestInput
): Promise<BookingRequestResult> {
  const db = getDb();
  const settings = await getHotelSettings();
  const currency = settings.currency || 'DZD';

  if (settings.websiteIntegration.onlineBookingEnabled === false) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 403,
      error: 'Les réservations en ligne sont momentanément suspendues. Veuillez contacter la réception de l’Hôtel Césarée.',
    };
  }

  const roomSlug = String(input.roomSlug || '').trim();
  const checkIn = String(input.checkIn || '').trim();
  const checkOut = String(input.checkOut || '').trim();
  const adults = Math.floor(Number(input.adults ?? 2));
  const children = Math.floor(Number(input.children ?? 0));
  const cleanName = String(input.guestName || '').trim().slice(0, 120);
  const cleanEmail = String(input.guestEmail || '').trim().toLowerCase().slice(0, 160);
  const cleanPhone = String(input.guestPhone || '').trim().slice(0, 40);
  const cleanRequests = String(input.specialRequests || '').trim().slice(0, 800);
  const addons = Array.isArray(input.addons)
    ? input.addons.map((a) => String(a).trim()).filter(Boolean)
    : [];
  const promoCode = String(input.promoCode || '').trim().slice(0, 40);
  const idempotencyKey = String(input.idempotencyKey || '').trim().slice(0, 128);
  const paymentPreference =
    input.paymentPreference === 'online_upcoming' ? 'online_upcoming' : 'on_site';
  const locale = input.locale === 'ar' || input.locale === 'en' ? input.locale : 'fr';

  const selectFullSql = `
    SELECT r.*, g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone,
           rt.name_en, rt.name_fr, rt.name_ar, rt.rate_confirmed, rm.room_number
    FROM reservations r
    JOIN guests g ON g.id = r.guest_id
    JOIN room_types rt ON rt.slug = r.room_type_slug
    LEFT JOIN rooms rm ON rm.id = r.room_id
  `;

  if (idempotencyKey) {
    const existing = await db
      .prepare(`${selectFullSql} WHERE r.idempotency_key = ? LIMIT 1`)
      .get(idempotencyKey);
    if (existing) {
      return {
        ok: true,
        persisted: true,
        deduplicated: true,
        httpStatus: 200,
        reservation: hydrateRow(existing, currency),
      };
    }
  }

  if (!roomSlug || !isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: 'Veuillez sélectionner une chambre et des dates de séjour valides (AAAA-MM-JJ).',
    };
  }

  const today = getAlgiersToday();
  if (checkIn < today) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: `La date d’arrivée ne peut pas être antérieure à aujourd’hui (${today}).`,
    };
  }
  if (checkOut <= checkIn) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: 'La date de départ doit être postérieure à la date d’arrivée.',
    };
  }
  if (!Number.isFinite(adults) || adults < 1 || !Number.isFinite(children) || children < 0) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: 'Au moins un adulte est requis.',
    };
  }
  if (
    !cleanName ||
    cleanName.length < 2 ||
    !EMAIL_RE.test(cleanEmail) ||
    normalizePhoneDigits(cleanPhone).length < 7
  ) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: 'Nom complet, adresse e-mail valide et numéro de téléphone sont requis.',
    };
  }

  const roomType = (await db
    .prepare(`SELECT * FROM room_types WHERE slug = ? AND is_active = 1`)
    .get(roomSlug)) as any;

  if (!roomType) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 404,
      error: 'Catégorie de chambre introuvable ou temporairement indisponible.',
    };
  }

  if (adults + children > Number(roomType.max_guests)) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: `${roomType.name_fr} accueille jusqu’à ${roomType.max_guests} personnes.`,
    };
  }

  const recentDup = await db
    .prepare(
      `${selectFullSql}
       WHERE LOWER(g.email) = ?
         AND r.room_type_slug = ?
         AND r.check_in = ?
         AND r.check_out = ?
         AND r.adults = ?
         AND r.children = ?
         AND r.status = 'Pending'
         AND r.created_at >= datetime('now', '-10 minutes')
       ORDER BY r.id DESC
       LIMIT 1`
    )
    .get(cleanEmail, roomType.slug, checkIn, checkOut, adults, children);

  if (recentDup) {
    return {
      ok: true,
      persisted: true,
      deduplicated: true,
      httpStatus: 200,
      reservation: hydrateRow(recentDup, currency),
    };
  }

  const quote = await calculateStayQuote({
    roomSlug: roomType.slug,
    checkIn,
    checkOut,
    addonCodes: addons,
    promoCode,
  });

  if (quote.validationError) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 400,
      error: quote.validationError,
    };
  }

  if (promoCode && quote.promoStatus !== 'applied') {
    return {
      ok: false,
      persisted: false,
      httpStatus: 409,
      error: quote.promoMessage || `Le code promotionnel "${promoCode}" n’est pas applicable.`,
    };
  }

  if (quote.availableCount <= 0) {
    return {
      ok: false,
      persisted: false,
      httpStatus: 409,
      error: `Aucune chambre disponible pour ${roomType.name_fr} du ${checkIn} au ${checkOut}.`,
    };
  }

  const initialStatus = settings.websiteIntegration.autoConfirmWebsiteBookings
    ? 'Confirmed'
    : 'Pending';
  const source = input.source || 'Website';

  try {
    const txResult = await db.transaction(async (tx) => {
      let guest = (await tx
        .prepare(
          `SELECT id FROM guests WHERE LOWER(email) = ? OR (phone = ? AND phone != '') LIMIT 1`
        )
        .get(cleanEmail, cleanPhone)) as { id: number } | undefined;

      if (!guest) {
        const info = await tx
          .prepare(
            `INSERT INTO guests (full_name, email, phone, special_requests) VALUES (?, ?, ?, ?)`
          )
          .run(cleanName, cleanEmail, cleanPhone, cleanRequests);
        guest = { id: Number(info.lastInsertRowid) };
      } else {
        await tx
          .prepare(
            `UPDATE guests SET full_name = ?, email = ?, phone = ?, updated_at = datetime('now') WHERE id = ?`
          )
          .run(cleanName, cleanEmail, cleanPhone, guest.id);
      }

      const freeRooms = await findAvailableRooms(roomType.slug, checkIn, checkOut, undefined, tx);
      if (freeRooms.length === 0) {
        return {
          earlyReturn: {
            ok: false,
            persisted: false,
            httpStatus: 409,
            error: `Plus aucune chambre libre dans la catégorie ${roomType.name_fr} pour ces dates.`,
          } as BookingRequestResult,
        };
      }

      const assignedRoom = freeRooms[0];
      const reference = await generateReservationReference(tx);

      const insertInfo = await tx
        .prepare(
          `INSERT INTO reservations (
            reference, guest_id, room_type_slug, room_id, check_in, check_out, nights,
            adults, children, addons_json, promo_code, discount_amount,
            room_subtotal, addons_subtotal, tax_amount, extra_charges,
            total_amount, paid_amount, payment_status, payment_preference, status, source,
            locale, special_requests, idempotency_key
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, 'Unpaid', ?, ?, ?, ?, ?, ?)`
        )
        .run(
          reference,
          guest.id,
          roomType.slug,
          assignedRoom.id,
          checkIn,
          checkOut,
          quote.nights,
          adults,
          children,
          JSON.stringify(addons),
          quote.appliedPromo?.code ?? '',
          quote.discountAmount,
          quote.roomSubtotal,
          quote.addonsSubtotal,
          quote.taxAmount,
          quote.totalAmount,
          paymentPreference,
          initialStatus,
          source,
          locale,
          cleanRequests,
          idempotencyKey
        );

      const insertedId = Number(insertInfo.lastInsertRowid);
      const fullRow = await tx
        .prepare(`${selectFullSql} WHERE r.id = ? LIMIT 1`)
        .get(insertedId);

      if (!fullRow) {
        throw new Error('RESERVATION_VERIFICATION_FAILED');
      }

      return { fullRow };
    });

    if ('earlyReturn' in txResult && txResult.earlyReturn) {
      return txResult.earlyReturn;
    }

    const summary = hydrateRow(txResult.fullRow, currency);

    await createNotification({
      type: 'reservation',
      severity: 'info',
      title: `Nouvelle réservation · ${summary.reference}`,
      message: `${cleanName} — ${roomType.name_fr} (${checkIn} au ${checkOut}, ${quote.nights} nuit(s)).`,
      linkModule: 'reservations',
    });

    await logActivity({
      user: null,
      action: 'WEBSITE_RESERVATION_CREATED',
      entityType: 'reservation',
      entityId: String(summary.id),
      details: `${summary.reference} · ${roomType.name_fr} (${checkIn} -> ${checkOut}) · ${quote.totalAmount} ${currency}`,
      ip: input.ip,
    });

    return {
      ok: true,
      persisted: true,
      httpStatus: 201,
      reservation: summary,
    };
  } catch (err: any) {
    if (idempotencyKey && String(err?.message || '').toLowerCase().includes('unique')) {
      const raced = await db
        .prepare(`${selectFullSql} WHERE r.idempotency_key = ? LIMIT 1`)
        .get(idempotencyKey);
      if (raced) {
        return {
          ok: true,
          persisted: true,
          deduplicated: true,
          httpStatus: 200,
          reservation: hydrateRow(raced, currency),
        };
      }
    }
    console.error('[cesaree-booking] transaction failed:', err);
    return {
      ok: false,
      persisted: false,
      httpStatus: 500,
      error: 'Impossible d’enregistrer votre demande actuellement. Veuillez réessayer.',
    };
  }
}

export async function verifyAndGetBookingStatus(input: {
  reference: string;
  verificationContact?: string;
  requireContact?: boolean;
}): Promise<{ ok: boolean; booking?: PersistedBookingSummary; error?: string }> {
  const db = getDb();
  const settings = await getHotelSettings();
  const ref = String(input.reference || '').trim().toUpperCase();
  const contact = String(input.verificationContact || '').trim();

  if (!ref) {
    return { ok: false, error: 'Référence de réservation requise.' };
  }

  const row = (await db
    .prepare(
      `SELECT r.*, g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone,
              rt.name_en, rt.name_fr, rt.name_ar, rt.rate_confirmed, rm.room_number
       FROM reservations r
       JOIN guests g ON g.id = r.guest_id
       JOIN room_types rt ON rt.slug = r.room_type_slug
       LEFT JOIN rooms rm ON rm.id = r.room_id
       WHERE UPPER(r.reference) = ?
       LIMIT 1`
    )
    .get(ref)) as any;

  if (!row) {
    return { ok: false, error: 'Référence de réservation introuvable.' };
  }

  if (input.requireContact) {
    const cleanContactEmail = contact.toLowerCase();
    const contactDigits = normalizePhoneDigits(contact);
    const storedEmail = String(row.guest_email || '').trim().toLowerCase();
    const storedDigits = normalizePhoneDigits(String(row.guest_phone || ''));

    const emailMatch = cleanContactEmail.length > 3 && cleanContactEmail === storedEmail;
    const phoneMatch =
      contactDigits.length >= 7 &&
      storedDigits.length >= 7 &&
      contactDigits.slice(-8) === storedDigits.slice(-8);

    if (!emailMatch && !phoneMatch) {
      return { ok: false, error: 'La référence et les coordonnées ne correspondent pas.' };
    }
  }

  return {
    ok: true,
    booking: hydrateRow(row, settings.currency || 'DZD'),
  };
}
