import { getDb, type DbExecutor } from './db.ts';
import { isPlaceholderOrTestPromoCode } from '../src/lib/promotions.ts';
import type { HotelSettingsPublic } from '../src/types/hotel.ts';

export function getAlgiersToday(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Algiers',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(startStr: string, endStr: string): number {
  const start = new Date(`${startStr}T00:00:00Z`).getTime();
  const end = new Date(`${endStr}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((end - start) / 86400000));
}

export const DEFAULT_CESAREE_SETTINGS: HotelSettingsPublic = {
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
    fr: 'Réception 24h/24 · Arrivée dès 14h00 · Départ jusqu’à 12h00 (modifiable par la direction)',
    en: '24-hour reception · Check-in from 14:00 · Check-out until 12:00 (editable by management)',
    ar: 'الاستقبال مفتوح 24 ساعة · تسجيل الوصول من 14:00 · المغادرة حتى 12:00 (قابل للتعديل من الإدارة)',
  },
  reservationPolicy: {
    fr: 'Chaque demande de réservation est vérifiée en temps réel selon la disponibilité de l’établissement. Le règlement s’effectue sur place à la réception lors de l’arrivée, sauf dispositif spécifique communiqué par la direction.',
    en: 'Every reservation request is verified against live hotel availability. Settlement takes place on arrival at reception unless otherwise arranged by hotel management.',
    ar: 'يتم التحقق من كل طلب حجز مباشرة وفق التوفر الفعلي للغرف. يُسدد المبلغ في مكتب الاستقبال عند الوصول ما لم تُعتمد ترتيبات أخرى من طرف الإدارة.',
  },
  cancellationPolicy: {
    fr: 'Annulation ou modification gratuite jusqu’à 48 heures avant la date d’arrivée prévue. Pour tout ajustement de dernière minute, veuillez contacter directement la réception de l’Hôtel Césarée.',
    en: 'Complimentary cancellation or date modification up to 48 hours before scheduled arrival. For last-minute adjustments, please contact Hôtel Césarée reception directly.',
    ar: 'إلغاء أو تعديل مجاني حتى 48 ساعة قبل موعد الوصول المقرر. لأي تعديل متأخر، يرجى التواصل مباشرة مع استقبال فندق سيزاري.',
  },
  privacyPolicy: {
    fr: 'Les coordonnées transmises lors d’une réservation ou d’une demande d’événement sont utilisées exclusivement par l’Hôtel Césarée pour assurer votre accueil et ne sont jamais cédées à des tiers.',
    en: 'Contact details submitted during a stay reservation or event inquiry are used solely by Hôtel Césarée to coordinate your welcome and are never shared with third parties.',
    ar: 'تُستخدم البيانات المقدمة عند الحجز أو طلب الفعاليات حصرياً من طرف فندق سيزاري لتنظيم استقبالكم ولا تتم مشاركتها مع أي جهة خارجية.',
  },
  websiteIntegration: {
    onlineBookingEnabled: true,
    autoConfirmWebsiteBookings: false,
    showPublicRates: true,
    showPromotionsOnWebsite: true,
    showTestimonialsOnWebsite: true,
  },
};

export async function getHotelSettings(exec: DbExecutor = getDb()): Promise<HotelSettingsPublic> {
  const row = (await exec
    .prepare(`SELECT value_json FROM hotel_settings WHERE key = 'general'`)
    .get()) as { value_json: string } | undefined;

  if (!row) return DEFAULT_CESAREE_SETTINGS;
  try {
    const parsed = JSON.parse(row.value_json);
    return {
      ...DEFAULT_CESAREE_SETTINGS,
      ...parsed,
      tagline: { ...DEFAULT_CESAREE_SETTINGS.tagline, ...(parsed.tagline || {}) },
      address: { ...DEFAULT_CESAREE_SETTINGS.address, ...(parsed.address || {}) },
      receptionHours: {
        ...DEFAULT_CESAREE_SETTINGS.receptionHours,
        ...(parsed.receptionHours || {}),
      },
      reservationPolicy: {
        ...DEFAULT_CESAREE_SETTINGS.reservationPolicy,
        ...(parsed.reservationPolicy || {}),
      },
      cancellationPolicy: {
        ...DEFAULT_CESAREE_SETTINGS.cancellationPolicy,
        ...(parsed.cancellationPolicy || {}),
      },
      privacyPolicy: {
        ...DEFAULT_CESAREE_SETTINGS.privacyPolicy,
        ...(parsed.privacyPolicy || {}),
      },
      websiteIntegration: {
        ...DEFAULT_CESAREE_SETTINGS.websiteIntegration,
        ...(parsed.websiteIntegration || {}),
      },
    };
  } catch {
    return DEFAULT_CESAREE_SETTINGS;
  }
}

export async function findAvailableRooms(
  roomTypeSlug: string | null,
  checkIn: string,
  checkOut: string,
  excludeReservationId?: number,
  exec: DbExecutor = getDb()
): Promise<
  { id: number; room_number: string; floor: number; room_type_slug: string; wing: string; status: string }[]
> {
  if (roomTypeSlug) {
    const blockedRule = await exec
      .prepare(
        `SELECT id FROM pricing_rules
         WHERE is_active = 1
           AND rule_type = 'block'
           AND (room_type_slug IS NULL OR room_type_slug = ?)
           AND start_date < ? AND end_date > ?
         LIMIT 1`
      )
      .get(roomTypeSlug, checkOut, checkIn);
    if (blockedRule) return [];
  }

  const params: any[] = [];
  let sql = `
    SELECT r.id, r.room_number, r.floor, r.room_type_slug, r.wing, r.status
    FROM rooms r
    WHERE r.is_blocked = 0
      AND r.status NOT IN ('Out of Service', 'Maintenance')
  `;

  if (roomTypeSlug) {
    sql += ` AND r.room_type_slug = ?`;
    params.push(roomTypeSlug);
  }

  sql += `
    AND r.id NOT IN (
      SELECT res.room_id
      FROM reservations res
      WHERE res.room_id IS NOT NULL
        AND res.status IN ('Pending', 'Confirmed', 'Checked In')
        AND res.check_in < ? AND res.check_out > ?
        ${excludeReservationId ? 'AND res.id != ?' : ''}
    )
    ORDER BY r.floor ASC, r.room_number ASC
  `;
  params.push(checkOut, checkIn);
  if (excludeReservationId) params.push(excludeReservationId);

  return (await exec.prepare(sql).all(...params)) as any[];
}

export async function countRemainingInventoryForType(
  roomTypeSlug: string,
  checkIn: string,
  checkOut: string,
  excludeReservationId?: number,
  exec: DbExecutor = getDb()
): Promise<number> {
  const blockedRule = await exec
    .prepare(
      `SELECT id FROM pricing_rules
       WHERE is_active = 1
         AND rule_type = 'block'
         AND (room_type_slug IS NULL OR room_type_slug = ?)
         AND start_date < ? AND end_date > ?
       LIMIT 1`
    )
    .get(roomTypeSlug, checkOut, checkIn);
  if (blockedRule) return 0;

  const totalRow = (await exec
    .prepare(
      `SELECT COUNT(*) as c FROM rooms
       WHERE room_type_slug = ?
         AND is_blocked = 0
         AND status NOT IN ('Out of Service', 'Maintenance')`
    )
    .get(roomTypeSlug)) as { c: number };
  const totalOperational = Number(totalRow?.c || 0);

  const overlapRow = (await exec
    .prepare(
      `SELECT COUNT(*) as c FROM reservations
       WHERE room_type_slug = ?
         AND status IN ('Pending', 'Confirmed', 'Checked In')
         AND check_in < ? AND check_out > ?
         ${excludeReservationId ? 'AND id != ?' : ''}`
    )
    .get(
      ...(excludeReservationId
        ? [roomTypeSlug, checkOut, checkIn, excludeReservationId]
        : [roomTypeSlug, checkOut, checkIn])
    )) as { c: number };

  return Math.max(0, totalOperational - Number(overlapRow?.c || 0));
}

export type PromoValidationStatus =
  | 'none'
  | 'applied'
  | 'invalid_or_expired'
  | 'room_not_eligible'
  | 'min_nights_not_met';

export interface AppliedPromotionQuote {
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
}

export interface QuoteResult {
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
  appliedPromo: AppliedPromotionQuote | null;
  promoStatus: PromoValidationStatus;
  promoMessage?: string;
  promoMinNights?: number;
  availableCount: number;
  validationError?: string;
}

export async function calculateStayQuote(params: {
  roomSlug: string;
  checkIn: string;
  checkOut: string;
  addonCodes?: string[];
  promoCode?: string;
  excludeReservationId?: number;
}): Promise<QuoteResult> {
  const db = getDb();
  const settings = await getHotelSettings();
  const taxRatePercent = Number(settings.taxRatePercent ?? 9);
  const currency = settings.currency || 'DZD';

  const rt = (await db
    .prepare(`SELECT * FROM room_types WHERE slug = ? AND is_active = 1`)
    .get(params.roomSlug)) as any;

  const nights = diffDays(params.checkIn, params.checkOut);
  const emptyQuote = (validationError: string): QuoteResult => ({
    nights,
    averageNightlyRate: 0,
    roomSubtotal: 0,
    addonsSubtotal: 0,
    discountAmount: 0,
    taxRatePercent,
    taxAmount: 0,
    totalAmount: 0,
    currency,
    rateConfirmed: false,
    appliedPromo: null,
    promoStatus: 'none',
    availableCount: 0,
    validationError,
  });

  if (!rt) return emptyQuote('Catégorie de chambre indisponible ou introuvable.');
  if (nights < 1) return emptyQuote('La date de départ doit être postérieure à l’arrivée.');
  if (nights < Number(rt.min_stay || 1)) {
    return emptyQuote(`Séjour minimum de ${rt.min_stay} nuit(s) pour ${rt.name_fr}.`);
  }
  if (nights > Number(rt.max_stay || 30)) {
    return emptyQuote(`Séjour maximum de ${rt.max_stay} nuit(s) pour ${rt.name_fr}.`);
  }

  const activeRules = (await db
    .prepare(
      `SELECT * FROM pricing_rules
       WHERE is_active = 1
         AND rule_type != 'block'
         AND (room_type_slug IS NULL OR room_type_slug = ?)
         AND start_date <= ? AND end_date >= ?`
    )
    .all(rt.slug, params.checkOut, params.checkIn)) as any[];

  // Night-by-night rate calculation (Algerian weekend: Friday=5, Saturday=6)
  let roomSubtotal = 0;
  for (let i = 0; i < nights; i++) {
    const nightDate = addDays(params.checkIn, i);
    const dow = new Date(`${nightDate}T00:00:00Z`).getUTCDay();
    const isWeekend = dow === 5 || dow === 6;

    let nightlyRate =
      isWeekend && rt.weekend_price && Number(rt.weekend_price) > 0
        ? Number(rt.weekend_price)
        : Number(rt.base_price);

    for (const rule of activeRules) {
      if (nightDate >= rule.start_date && nightDate <= rule.end_date) {
        if (rule.price_override && Number(rule.price_override) > 0) {
          nightlyRate = Number(rule.price_override);
        } else if (rule.discount_percent && Number(rule.discount_percent) > 0) {
          nightlyRate = Math.round(nightlyRate * (1 - Number(rule.discount_percent) / 100));
        }
      }
    }
    roomSubtotal += nightlyRate;
  }

  // Optional services / add-ons
  const addonCodes = params.addonCodes ?? [];
  let addonsSubtotal = 0;
  if (addonCodes.length > 0) {
    const enabledServices = (await db
      .prepare(
        `SELECT code, price, billing FROM hotel_services WHERE is_enabled = 1 AND is_offered = 1`
      )
      .all()) as { code: string; price: number; billing: string }[];

    for (const code of addonCodes) {
      const svc = enabledServices.find((s) => s.code === code);
      if (svc && Number(svc.price) > 0) {
        addonsSubtotal +=
          svc.billing === 'per_night' ? Number(svc.price) * nights : Number(svc.price);
      }
    }
  }

  // Promo code verification
  let discountAmount = 0;
  let appliedPromo: AppliedPromotionQuote | null = null;
  let promoStatus: PromoValidationStatus = 'none';
  let promoMessage: string | undefined;
  let promoMinNights: number | undefined;

  const trimmedPromo = (params.promoCode || '').trim().toUpperCase();
  if (trimmedPromo) {
    const today = getAlgiersToday();
    const promo = (await db
      .prepare(
        `SELECT * FROM promotions
         WHERE is_active = 1
           AND UPPER(code) = UPPER(?)
           AND start_date <= ? AND end_date >= ?`
      )
      .get(trimmedPromo, today, today)) as any;

    if (!promo || isPlaceholderOrTestPromoCode(String(promo.code || ''))) {
      promoStatus = 'invalid_or_expired';
      promoMessage = 'Ce code promotionnel est invalide, inactif ou expiré.';
    } else {
      const discountType: 'percentage' | 'fixed' =
        promo.discount_type === 'fixed' ? 'fixed' : 'percentage';
      const discountValue = Number(promo.discount_value || 0);
      const minNights = Math.max(1, Math.round(Number(promo.min_nights || 1)));
      let applicable: string[] = [];
      try {
        const parsed = JSON.parse(promo.applicable_rooms_json || '[]');
        applicable = Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        applicable = [];
      }

      if (applicable.length > 0 && !applicable.includes(rt.slug)) {
        promoStatus = 'room_not_eligible';
        promoMessage = `Le code ${promo.code} s’applique uniquement aux catégories éligibles.`;
      } else if (nights < minNights) {
        promoStatus = 'min_nights_not_met';
        promoMinNights = minNights;
        promoMessage = `Le code ${promo.code} requiert un séjour minimum de ${minNights} nuit(s).`;
      } else {
        discountAmount =
          discountType === 'percentage'
            ? Math.round((roomSubtotal * discountValue) / 100)
            : Math.min(roomSubtotal, Math.round(discountValue));
        promoStatus = 'applied';
        appliedPromo = {
          id: Number(promo.id),
          code: String(promo.code).trim().toUpperCase(),
          titleEn: String(promo.title_en || ''),
          titleFr: String(promo.title_fr || ''),
          titleAr: String(promo.title_ar || ''),
          discountType,
          discountValue,
          discountAmount,
          minNights,
          endDate: String(promo.end_date || ''),
        };
      }
    }
  }

  const taxableBase = Math.max(0, roomSubtotal - discountAmount + addonsSubtotal);
  const taxAmount = Math.round((taxableBase * taxRatePercent) / 100);
  const totalAmount = taxableBase + taxAmount;
  const availableCount = await countRemainingInventoryForType(
    rt.slug,
    params.checkIn,
    params.checkOut,
    params.excludeReservationId
  );

  return {
    nights,
    averageNightlyRate: nights > 0 ? Math.round(roomSubtotal / nights) : 0,
    roomSubtotal,
    addonsSubtotal,
    discountAmount,
    taxRatePercent,
    taxAmount,
    totalAmount,
    currency,
    rateConfirmed: Boolean(rt.rate_confirmed),
    appliedPromo,
    promoStatus,
    promoMessage,
    promoMinNights,
    availableCount,
  };
}

export async function recalculateReservationFinancials(reservationId: number): Promise<void> {
  const db = getDb();
  const res = (await db
    .prepare(
      `SELECT id, room_subtotal, addons_subtotal, discount_amount, tax_amount FROM reservations WHERE id = ?`
    )
    .get(reservationId)) as any;
  if (!res) return;

  const extraRow = (await db
    .prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM reservation_charges WHERE reservation_id = ?`)
    .get(reservationId)) as { total: number };
  const extraCharges = Number(extraRow?.total || 0);

  const totalAmount =
    Math.max(
      0,
      Number(res.room_subtotal || 0) -
        Number(res.discount_amount || 0) +
        Number(res.addons_subtotal || 0) +
        Number(res.tax_amount || 0)
    ) + extraCharges;

  const payRow = (await db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN type IN ('Payment', 'Deposit', 'Service', 'Restaurant') AND status = 'Completed' THEN amount ELSE 0 END), 0) as received,
        COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as refunded
       FROM payments
       WHERE reservation_id = ?`
    )
    .get(reservationId)) as { received: number; refunded: number };

  const received = Number(payRow?.received || 0);
  const refunded = Number(payRow?.refunded || 0);
  const netPaid = Math.max(0, received - refunded);

  let paymentStatus = 'Unpaid';
  if (refunded > 0 && netPaid === 0) {
    paymentStatus = 'Refunded';
  } else if (netPaid >= totalAmount && totalAmount > 0) {
    paymentStatus = 'Paid';
  } else if (netPaid > 0) {
    paymentStatus = 'Partial';
  }

  await db
    .prepare(
      `UPDATE reservations
       SET extra_charges = ?, total_amount = ?, paid_amount = ?, payment_status = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(extraCharges, totalAmount, netPaid, paymentStatus, reservationId);
}

export async function generateReservationReference(exec: DbExecutor = getDb()): Promise<string> {
  const today = getAlgiersToday();
  const yy = today.slice(2, 4);
  const mm = today.slice(5, 7);
  const dd = today.slice(8, 10);

  for (let attempt = 0; attempt < 15; attempt++) {
    const suffix = String(Math.floor(1000 + Math.random() * 9000));
    const ref = `CS-${yy}${mm}${dd}-${suffix}`;
    const exists = await exec
      .prepare(`SELECT id FROM reservations WHERE reference = ? LIMIT 1`)
      .get(ref);
    if (!exists) return ref;
  }

  return `CS-${yy}${mm}${dd}-${Date.now().toString().slice(-4)}`;
}
