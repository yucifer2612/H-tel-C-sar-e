import { createAsyncRouter } from '../asyncRouter.ts';
import { getDb } from '../db.ts';
import { authenticateRequest, createNotification, logActivity } from '../auth.ts';
import { calculateStayQuote, getAlgiersToday, getHotelSettings, findAvailableRooms } from '../helpers.ts';
import { isValidIsoDate, submitBookingRequest, verifyAndGetBookingStatus } from '../bookingService.ts';
import { isPlaceholderOrTestPromoCode } from '../../src/lib/promotions.ts';
import { buildPublicAiConfig, getAiSettings } from '../aiSettings.ts';

export const publicRouter = createAsyncRouter();

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

publicRouter.get('/bootstrap', async (req, res) => {
  const db = getDb();
  const isPreviewRequested = req.query.preview === 'cms';
  const adminUser = isPreviewRequested ? await authenticateRequest(req) : null;
  const useDraft = Boolean(isPreviewRequested && adminUser);

  const settings = await getHotelSettings();
  const today = getAlgiersToday();

  const rawRoomTypes = await db
    .prepare(
      `SELECT rt.*,
        (SELECT COUNT(*) FROM rooms r WHERE r.room_type_slug = rt.slug AND r.is_blocked = 0 AND r.status NOT IN ('Out of Service', 'Maintenance')) as operational_rooms,
        (SELECT COUNT(*) FROM rooms r WHERE r.room_type_slug = rt.slug AND r.is_blocked = 0 AND r.status = 'Available') as available_now
       FROM room_types rt
       WHERE rt.is_active = 1
       ORDER BY rt.sort_order ASC, rt.base_price ASC`
    )
    .all();

  const rooms = rawRoomTypes.map((rt: any) => ({
    slug: String(rt.slug),
    editorialIndex: String(rt.editorial_index || '01'),
    category: rt.category || 'double',
    name: { en: rt.name_en, fr: rt.name_fr, ar: rt.name_ar },
    subtitle: { en: rt.subtitle_en, fr: rt.subtitle_fr, ar: rt.subtitle_ar },
    summary: { en: rt.summary_en, fr: rt.summary_fr, ar: rt.summary_ar },
    description: { en: rt.description_en, fr: rt.description_fr, ar: rt.description_ar },
    viewType: { en: rt.view_en, fr: rt.view_fr, ar: rt.view_ar },
    basePrice: Number(rt.base_price || 0),
    weekendPrice: rt.weekend_price ? Number(rt.weekend_price) : null,
    minStay: Number(rt.min_stay || 1),
    maxStay: Number(rt.max_stay || 30),
    maxGuests: Number(rt.max_guests || 2),
    beds: {
      en: String(rt.beds_en || '1 Double Bed'),
      fr: String(rt.beds_fr || '1 Lit Double'),
      ar: String(rt.beds_ar || 'سرير مزدوج'),
    },
    sizeSqm: Number(rt.size_sqm || 0),
    rateConfirmed: Boolean(rt.rate_confirmed),
    primaryPhotoId: String(rt.primary_photo_id || ''),
    imageUrl: String(rt.image_url || ''),
    galleryUrls: safeJsonParse<string[]>(rt.gallery_json, []),
    highlights: safeJsonParse<any[]>(rt.highlights_json, []),
    amenities: safeJsonParse<any[]>(rt.amenities_json, []),
    operationalRooms: Number(rt.operational_rooms || 0),
    availableNow: Number(rt.available_now || 0),
  }));

  const [galleryRows, diningRows, eventRows, serviceRows, rawPromos, reviewRows, cmsRows, aiSettings, faqRows] =
    await Promise.all([
      db.prepare(`SELECT * FROM gallery_items WHERE is_visible = 1 ORDER BY sort_order ASC, created_at DESC`).all(),
      db.prepare(`SELECT * FROM dining_venues WHERE is_active = 1 ORDER BY sort_order ASC`).all(),
      db.prepare(`SELECT * FROM event_spaces WHERE is_active = 1 ORDER BY sort_order ASC`).all(),
      db.prepare(`SELECT * FROM hotel_services WHERE is_offered = 1 AND is_enabled = 1 ORDER BY id ASC`).all(),
      settings.websiteIntegration.showPromotionsOnWebsite === false
        ? Promise.resolve([])
        : db
            .prepare(
              `SELECT * FROM promotions
               WHERE is_active = 1 AND show_on_website = 1
                 AND start_date <= ? AND end_date >= ?
               ORDER BY discount_value DESC, created_at DESC`
            )
            .all(today, today),
      settings.websiteIntegration.showTestimonialsOnWebsite === false
        ? Promise.resolve([])
        : db
            .prepare(
              `SELECT id, guest_name as guestName, rating, title, comment, reply, created_at as createdAt
               FROM reviews
               WHERE status = 'Published'
               ORDER BY is_featured DESC, created_at DESC
               LIMIT 8`
            )
            .all(),
      db.prepare(`SELECT section_key, draft_json, published_json FROM cms_content`).all() as Promise<
        { section_key: string; draft_json: string; published_json: string }[]
      >,
      getAiSettings(),
      db.prepare(`SELECT * FROM ai_faqs WHERE is_active = 1 ORDER BY sort_order ASC, id ASC`).all(),
    ]);

  const gallery = galleryRows.map((p: any) => ({
    id: String(p.id),
    src: String(p.src),
    figureNumber: String(p.figure_number || '01'),
    category: String(p.category || 'architecture'),
    aspect: p.aspect === 'portrait' ? 'portrait' : 'landscape',
    alt: { en: p.alt_en, fr: p.alt_fr, ar: p.alt_ar },
    caption: { en: p.caption_en, fr: p.caption_fr, ar: p.caption_ar },
    locationNote: { en: p.location_en, fr: p.location_fr, ar: p.location_ar },
  }));

  const diningVenues = diningRows.map((d: any) => ({
    id: String(d.id),
    editorialIndex: String(d.editorial_index || '01'),
    venueType: d.venue_type === 'cafe' ? 'cafe' : 'restaurant',
    name: { en: d.name_en, fr: d.name_fr, ar: d.name_ar },
    setting: { en: d.setting_en, fr: d.setting_fr, ar: d.setting_ar },
    description: { en: d.description_en, fr: d.description_fr, ar: d.description_ar },
    hours: { en: d.hours_en, fr: d.hours_fr, ar: d.hours_ar },
    hoursConfirmed: Boolean(d.hours_confirmed),
    menuNote: { en: d.menu_note_en, fr: d.menu_note_fr, ar: d.menu_note_ar },
    menuCategories: safeJsonParse<any[]>(d.menu_categories_json, []),
    photoId: String(d.photo_id || ''),
    imageUrl: String(d.image_url || ''),
  }));

  const eventSpaces = eventRows.map((ev: any) => ({
    id: String(ev.id),
    name: { en: ev.name_en, fr: ev.name_fr, ar: ev.name_ar },
    category: ev.category || 'conference',
    description: { en: ev.description_en, fr: ev.description_fr, ar: ev.description_ar },
    setupOptions: safeJsonParse<any[]>(ev.setup_options_json, []),
    capacityNote: { en: ev.capacity_note_en, fr: ev.capacity_note_fr, ar: ev.capacity_note_ar },
    capacityConfirmed: Boolean(ev.capacity_confirmed),
    imageUrl: String(ev.image_url || ''),
  }));

  const services = serviceRows.map((s: any) => ({
    id: Number(s.id),
    code: String(s.code),
    name: { en: s.name_en, fr: s.name_fr, ar: s.name_ar },
    category: String(s.category),
    description: { en: s.description_en, fr: s.description_fr, ar: s.description_ar },
    price: Number(s.price || 0),
    billing: String(s.billing || 'per_stay'),
    schedule: String(s.schedule || ''),
  }));

  const addons = services.filter((s) => s.price > 0);

  const promotions = rawPromos
    .map((p: any) => ({
      id: Number(p.id),
      title: { en: p.title_en, fr: p.title_fr, ar: p.title_ar },
      code: String(p.code || '').trim().toUpperCase(),
      description: { en: p.description_en, fr: p.description_fr, ar: p.description_ar },
      imageUrl: String(p.image_url || ''),
      discountType: p.discount_type === 'fixed' ? 'fixed' : 'percentage',
      discountValue: Number(p.discount_value || 0),
      startDate: String(p.start_date),
      endDate: String(p.end_date),
      applicableRooms: safeJsonParse<string[]>(p.applicable_rooms_json, []),
      bookingConditions: String(p.booking_conditions || ''),
      minNights: Math.max(1, Number(p.min_nights || 1)),
    }))
    .filter((p) => !isPlaceholderOrTestPromoCode(p.code) && p.discountValue > 0);

  const cms: Record<string, any> = {};
  for (const row of cmsRows) {
    cms[row.section_key] = safeJsonParse(useDraft ? row.draft_json : row.published_json, {});
  }

  const faqs = faqRows.map((f: any) => ({
    id: Number(f.id),
    category: String(f.category || 'Général'),
    question: { en: f.question_en, fr: f.question_fr, ar: f.question_ar },
    answer: { en: f.answer_en, fr: f.answer_fr, ar: f.answer_ar },
  }));

  res.json({
    previewMode: useDraft,
    settings,
    rooms,
    gallery,
    diningVenues,
    eventSpaces,
    services,
    addons,
    promotions,
    testimonials: reviewRows,
    cms,
    aiConfig: buildPublicAiConfig(aiSettings),
    faqs,
  });
});

publicRouter.post('/quote', async (req, res) => {
  const { roomSlug, checkIn, checkOut, addons, promoCode } = req.body ?? {};
  if (!roomSlug || !checkIn || !checkOut) {
    res.status(400).json({ error: 'roomSlug, checkIn et checkOut sont requis.' });
    return;
  }
  const quote = await calculateStayQuote({
    roomSlug: String(roomSlug),
    checkIn: String(checkIn),
    checkOut: String(checkOut),
    addonCodes: Array.isArray(addons) ? addons.map(String) : [],
    promoCode: promoCode ? String(promoCode) : '',
  });
  res.json(quote);
});

publicRouter.post('/reservations', async (req, res) => {
  const result = await submitBookingRequest({
    ...(req.body ?? {}),
    source: 'Website',
    ip: req.ip,
  });

  if (!result.ok || !result.reservation) {
    res.status(result.httpStatus).json({ error: result.error });
    return;
  }

  res.status(result.deduplicated ? 200 : 201).json(result.reservation);
});

publicRouter.post('/reservations/status', async (req, res) => {
  const { reference, verificationContact } = req.body ?? {};
  const result = await verifyAndGetBookingStatus({
    reference: String(reference || ''),
    verificationContact: String(verificationContact || ''),
    requireContact: Boolean(verificationContact),
  });
  if (!result.ok || !result.booking) {
    res.status(404).json({ error: result.error });
    return;
  }
  res.json({ ok: true, booking: result.booking });
});

publicRouter.post('/reservations/:reference/modify', async (req, res) => {
  const db = getDb();
  const ref = String(req.params.reference || '').trim().toUpperCase();
  const contact = String(req.body?.verificationContact || '').trim();
  const newCheckIn = String(req.body?.checkIn || '').trim();
  const newCheckOut = String(req.body?.checkOut || '').trim();
  const newSpecialRequests =
    typeof req.body?.specialRequests === 'string'
      ? req.body.specialRequests.trim().slice(0, 800)
      : undefined;

  const verify = await verifyAndGetBookingStatus({
    reference: ref,
    verificationContact: contact,
    requireContact: Boolean(contact),
  });
  if (!verify.ok || !verify.booking) {
    res.status(404).json({ error: verify.error || 'Réservation introuvable.' });
    return;
  }

  const booking = verify.booking;
  if (booking.status === 'Checked In' || booking.status === 'Checked Out' || booking.status === 'Cancelled') {
    res.status(400).json({
      error: 'Cette réservation ne peut plus être modifiée en ligne. Veuillez contacter la réception.',
    });
    return;
  }

  const targetCheckIn = newCheckIn || booking.checkIn;
  const targetCheckOut = newCheckOut || booking.checkOut;
  const today = getAlgiersToday();
  if (!isValidIsoDate(targetCheckIn) || !isValidIsoDate(targetCheckOut) || targetCheckIn < today || targetCheckOut <= targetCheckIn) {
    res.status(400).json({ error: 'Nouvelles dates de séjour invalides.' });
    return;
  }

  const quote = await calculateStayQuote({
    roomSlug: booking.roomSlug,
    checkIn: targetCheckIn,
    checkOut: targetCheckOut,
    addonCodes: booking.addons,
    promoCode: booking.promoCode,
    excludeReservationId: booking.id,
  });

  if (quote.validationError || quote.availableCount <= 0) {
    res.status(409).json({
      error: quote.validationError || 'Aucune chambre disponible pour ces nouvelles dates.',
    });
    return;
  }

  const freeRooms = await findAvailableRooms(booking.roomSlug, targetCheckIn, targetCheckOut, booking.id);
  const nextRoomId = freeRooms[0]?.id ?? null;

  await db
    .prepare(
      `UPDATE reservations
       SET check_in = ?, check_out = ?, nights = ?, room_id = ?,
           room_subtotal = ?, addons_subtotal = ?, discount_amount = ?,
           tax_amount = ?, total_amount = ?,
           special_requests = COALESCE(?, special_requests),
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      targetCheckIn,
      targetCheckOut,
      quote.nights,
      nextRoomId,
      quote.roomSubtotal,
      quote.addonsSubtotal,
      quote.discountAmount,
      quote.taxAmount,
      quote.totalAmount,
      newSpecialRequests ?? null,
      booking.id
    );

  await createNotification({
    type: 'reservation',
    severity: 'info',
    title: `Réservation modifiée · ${booking.reference}`,
    message: `${booking.guestName} a ajusté ses dates (${targetCheckIn} → ${targetCheckOut}).`,
    linkModule: 'reservations',
  });

  await logActivity({
    user: null,
    action: 'WEBSITE_RESERVATION_MODIFIED',
    entityType: 'reservation',
    entityId: booking.id,
    details: `${booking.reference} modifiée (${targetCheckIn} -> ${targetCheckOut})`,
    ip: req.ip,
  });

  const updated = await verifyAndGetBookingStatus({ reference: ref });
  res.json({ ok: true, booking: updated.booking });
});

publicRouter.post('/reservations/:reference/cancel', async (req, res) => {
  const db = getDb();
  const ref = String(req.params.reference || '').trim().toUpperCase();
  const contact = String(req.body?.verificationContact || '').trim();

  const verify = await verifyAndGetBookingStatus({
    reference: ref,
    verificationContact: contact,
    requireContact: Boolean(contact),
  });
  if (!verify.ok || !verify.booking) {
    res.status(404).json({ error: verify.error || 'Réservation introuvable.' });
    return;
  }

  const booking = verify.booking;
  if (booking.status === 'Checked In' || booking.status === 'Checked Out') {
    res.status(400).json({
      error: 'Impossible d’annuler un séjour en cours ou terminé. Veuillez contacter la réception.',
    });
    return;
  }

  await db
    .prepare(
      `UPDATE reservations SET status = 'Cancelled', room_id = NULL, updated_at = datetime('now') WHERE id = ?`
    )
    .run(booking.id);

  await createNotification({
    type: 'cancellation',
    severity: 'warning',
    title: `Réservation annulée · ${booking.reference}`,
    message: `${booking.guestName} a annulé la réservation ${booking.reference} en ligne.`,
    linkModule: 'reservations',
  });

  await logActivity({
    user: null,
    action: 'WEBSITE_RESERVATION_CANCELLED',
    entityType: 'reservation',
    entityId: booking.id,
    details: `${booking.reference} annulée en ligne`,
    ip: req.ip,
  });

  res.json({ ok: true, reference: booking.reference, status: 'Cancelled' });
});

publicRouter.post('/inquiries', async (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const fullName = String(body.name ?? body.fullName ?? '').trim().slice(0, 120);
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 160);
  const phone = String(body.phone ?? '').trim().slice(0, 40);
  const subject = String(body.subject ?? '').trim().slice(0, 160);
  const category = String(body.category ?? 'general').trim().slice(0, 40);
  const message = String(body.message ?? '').trim().slice(0, 2000);
  const locale = body.locale === 'ar' || body.locale === 'en' ? body.locale : 'fr';

  if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || message.length < 10) {
    res.status(400).json({ error: 'Veuillez renseigner tous les champs requis (message de 10 caractères minimum).' });
    return;
  }

  const reference = `INQ-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  const info = await db
    .prepare(
      `INSERT INTO inquiries (reference, full_name, email, phone, subject, category, message, locale, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'New')`
    )
    .run(reference, fullName, email, phone, subject, category, message, locale);

  await createNotification({
    type: 'inquiry',
    severity: 'info',
    title: `Nouveau message · ${fullName}`,
    message: `${subject || message.slice(0, 90)}`,
    linkModule: 'inquiries',
  });

  await logActivity({
    user: null,
    action: 'WEBSITE_INQUIRY_SUBMITTED',
    entityType: 'inquiry',
    entityId: String(info.lastInsertRowid),
    details: `${reference} (${category}) de ${fullName}`,
    ip: req.ip,
  });

  res.status(201).json({
    id: reference,
    numericId: Number(info.lastInsertRowid),
    name: fullName,
    email,
    phone,
    subject,
    category,
    message,
    locale,
    createdAt: new Date().toISOString(),
  });
});

publicRouter.post('/event-inquiries', async (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const contactName = String(body.contactName ?? body.name ?? '').trim().slice(0, 120);
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 160);
  const phone = String(body.phone ?? '').trim().slice(0, 40);
  const organization = String(body.organization ?? '').trim().slice(0, 140);
  const eventType = String(body.eventType ?? 'Conférence').trim().slice(0, 80);
  const spaceId = String(body.spaceId ?? '').trim().slice(0, 80);
  const eventDate = String(body.eventDate ?? '').trim().slice(0, 20);
  const estimatedGuests = Math.max(2, Math.min(500, Math.round(Number(body.estimatedGuests || 20))));
  const setupStyle = String(body.setupStyle ?? '').trim().slice(0, 80);
  const cateringNeeded = body.cateringNeeded ? 1 : 0;
  const details = String(body.details ?? '').trim().slice(0, 2000);
  const locale = body.locale === 'ar' || body.locale === 'en' ? body.locale : 'fr';

  if (contactName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || details.length < 10) {
    res.status(400).json({ error: 'Veuillez compléter votre nom, e-mail et les détails de l’événement.' });
    return;
  }

  const reference = `EVT-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
  const info = await db
    .prepare(
      `INSERT INTO event_inquiries (
        reference, space_id, event_type, organization, contact_name, email, phone,
        event_date, estimated_guests, setup_style, catering_needed, details, locale, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'New')`
    )
    .run(
      reference,
      spaceId,
      eventType,
      organization,
      contactName,
      email,
      phone,
      eventDate,
      estimatedGuests,
      setupStyle,
      cateringNeeded,
      details,
      locale
    );

  await createNotification({
    type: 'event',
    severity: 'info',
    title: `Demande d’événement · ${reference}`,
    message: `${contactName}${organization ? ` (${organization})` : ''} — ${eventType}, ~${estimatedGuests} pers.`,
    linkModule: 'events',
  });

  await logActivity({
    user: null,
    action: 'EVENT_INQUIRY_SUBMITTED',
    entityType: 'event_inquiry',
    entityId: String(info.lastInsertRowid),
    details: `${reference} · ${eventType} · ${estimatedGuests} participants`,
    ip: req.ip,
  });

  res.status(201).json({
    ok: true,
    reference,
    id: Number(info.lastInsertRowid),
    createdAt: new Date().toISOString(),
  });
});

publicRouter.post('/reviews', async (req, res) => {
  const db = getDb();
  const {
    guestName,
    guestEmail = '',
    reservationReference = '',
    rating,
    title = '',
    comment,
  } = req.body ?? {};
  const cleanName = String(guestName || '').trim().slice(0, 100);
  const cleanComment = String(comment || '').trim().slice(0, 1500);
  const numRating = Math.round(Number(rating));

  if (cleanName.length < 2 || cleanComment.length < 10 || !(numRating >= 1 && numRating <= 5)) {
    res.status(400).json({
      error: 'Nom, note (1 à 5) et commentaire (10 caractères minimum) sont requis.',
    });
    return;
  }

  const info = await db
    .prepare(
      `INSERT INTO reviews (guest_name, guest_email, reservation_reference, rating, title, comment, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Pending')`
    )
    .run(
      cleanName,
      String(guestEmail || '').trim().slice(0, 140),
      String(reservationReference || '').trim().toUpperCase().slice(0, 32),
      numRating,
      String(title || '').trim().slice(0, 120),
      cleanComment
    );

  await createNotification({
    type: 'review',
    severity: 'info',
    title: `Nouvel avis client (${numRating}★)`,
    message: `${cleanName} a publié un témoignage en attente de modération.`,
    linkModule: 'reviews',
  });

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});
