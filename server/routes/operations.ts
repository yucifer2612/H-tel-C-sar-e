import { createAsyncRouter } from '../asyncRouter.ts';
import { getDb } from '../db.ts';
import {
  buildAuthUser,
  createNotification,
  createSession,
  destroySession,
  logActivity,
  requireAuth,
  requirePermission,
  verifyPassword,
  verifySessionRequest,
} from '../auth.ts';
import {
  addDays,
  calculateStayQuote,
  findAvailableRooms,
  generateReservationReference,
  getAlgiersToday,
  getHotelSettings,
  recalculateReservationFinancials,
} from '../helpers.ts';

export const operationsRouter = createAsyncRouter();

// =========================================================================
// 1. AUTHENTICATION & SESSION LIFECYCLE
// =========================================================================
operationsRouter.post('/auth/login', async (req, res) => {
  const db = getDb();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    res.status(400).json({ error: 'Adresse e-mail et mot de passe requis.' });
    return;
  }

  const userRow = (await db
    .prepare(`SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1`)
    .get(email)) as any;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    await logActivity({
      user: null,
      action: 'ADMIN_LOGIN_FAILED',
      entityType: 'auth',
      details: `Échec de connexion pour ${email}`,
      ip: req.ip,
    });
    res.status(401).json({ error: 'Identifiants invalides.' });
    return;
  }

  if (!userRow.is_active) {
    res.status(403).json({ error: 'Ce compte collaborateur est désactivé.' });
    return;
  }

  const { session } = await createSession(userRow.id, req, res);
  const authUser = buildAuthUser(userRow);

  await logActivity({
    user: authUser,
    action: 'ADMIN_LOGIN_SUCCESS',
    entityType: 'auth',
    entityId: authUser.id,
    details: `Connexion réussie (${authUser.role})`,
    ip: req.ip,
  });

  res.json({ ok: true, user: authUser, session });
});

operationsRouter.post('/auth/refresh', async (req, res) => {
  const result = await verifySessionRequest(req, res);
  if (!result.user) {
    res.status(401).json({ error: 'Session expirée ou invalide.', code: 'UNAUTHORIZED' });
    return;
  }
  res.json({ ok: true, user: result.user, session: result.session });
});

operationsRouter.post('/auth/logout', async (req, res) => {
  const result = await verifySessionRequest(req);
  await destroySession(req, res);
  if (result.user) {
    await logActivity({
      user: result.user,
      action: 'ADMIN_LOGOUT',
      entityType: 'auth',
      entityId: result.user.id,
      details: 'Déconnexion du portail de gestion',
      ip: req.ip,
    });
  }
  res.json({ ok: true });
});

operationsRouter.get('/auth/me', async (req, res) => {
  const result = await verifySessionRequest(req, res);
  if (!result.user) {
    res.status(401).json({ error: 'Non authentifié.', code: 'UNAUTHORIZED' });
    return;
  }
  res.json({ user: result.user, session: result.session });
});

operationsRouter.get('/ping', requireAuth, (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// =========================================================================
// 2. CORE EXECUTIVE DASHBOARD & OWNER VALIDATION CHECKLIST
// =========================================================================
operationsRouter.get('/dashboard', requirePermission('dashboard.view'), async (_req, res) => {
  const db = getDb();
  const today = getAlgiersToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  const settings = await getHotelSettings();

  const [
    roomStats,
    arrivalsToday,
    departuresToday,
    inHouse,
    pendingReservations,
    recentReservations,
    revenueMonthRow,
    openEventsRow,
    openInquiriesRow,
    dirtyRoomsRow,
    unconfirmedRoomsRow,
    unconfirmedDiningRow,
    unconfirmedEventsRow,
    unreadNotifs,
  ] = await Promise.all([
    db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN is_blocked = 0 AND status NOT IN ('Out of Service', 'Maintenance') THEN 1 ELSE 0 END) as operational,
          SUM(CASE WHEN status = 'Occupied' THEN 1 ELSE 0 END) as occupied,
          SUM(CASE WHEN status = 'Available' AND is_blocked = 0 THEN 1 ELSE 0 END) as available,
          SUM(CASE WHEN is_blocked = 1 OR status IN ('Maintenance', 'Out of Service') THEN 1 ELSE 0 END) as maintenance
         FROM rooms`
      )
      .get() as Promise<any>,
    db
      .prepare(
        `SELECT r.id, r.reference, r.check_in, r.check_out, r.status, r.total_amount, r.adults, r.children,
                g.full_name as guest_name, g.phone as guest_phone, rt.name_fr as room_type_name, rm.room_number
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         JOIN room_types rt ON rt.slug = r.room_type_slug
         LEFT JOIN rooms rm ON rm.id = r.room_id
         WHERE r.check_in = ? AND r.status IN ('Pending', 'Confirmed')
         ORDER BY r.created_at DESC`
      )
      .all(today),
    db
      .prepare(
        `SELECT r.id, r.reference, r.check_in, r.check_out, r.status, r.total_amount, r.paid_amount,
                g.full_name as guest_name, rt.name_fr as room_type_name, rm.room_number
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         JOIN room_types rt ON rt.slug = r.room_type_slug
         LEFT JOIN rooms rm ON rm.id = r.room_id
         WHERE r.check_out = ? AND r.status = 'Checked In'
         ORDER BY rm.room_number ASC`
      )
      .all(today),
    db
      .prepare(
        `SELECT COUNT(*) as c FROM reservations WHERE status = 'Checked In'`
      )
      .get() as Promise<{ c: number }>,
    db
      .prepare(
        `SELECT COUNT(*) as c FROM reservations WHERE status = 'Pending'`
      )
      .get() as Promise<{ c: number }>,
    db
      .prepare(
        `SELECT r.id, r.reference, r.check_in, r.check_out, r.nights, r.status, r.payment_status, r.total_amount, r.source, r.created_at,
                g.full_name as guest_name, rt.name_fr as room_type_name, rm.room_number
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         JOIN room_types rt ON rt.slug = r.room_type_slug
         LEFT JOIN rooms rm ON rm.id = r.room_id
         ORDER BY r.created_at DESC
         LIMIT 8`
      )
      .all(),
    db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN type != 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as collected,
          COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as refunded
         FROM payments
         WHERE date(created_at) >= ?`
      )
      .get(monthStart) as Promise<{ collected: number; refunded: number }>,
    db.prepare(`SELECT COUNT(*) as c FROM event_inquiries WHERE status = 'New'`).get() as Promise<{ c: number }>,
    db.prepare(`SELECT COUNT(*) as c FROM inquiries WHERE status = 'New'`).get() as Promise<{ c: number }>,
    db.prepare(`SELECT COUNT(*) as c FROM rooms WHERE housekeeping_status IN ('Dirty', 'Inspecting')`).get() as Promise<{ c: number }>,
    db.prepare(`SELECT COUNT(*) as c FROM room_types WHERE is_active = 1 AND rate_confirmed = 0`).get() as Promise<{ c: number }>,
    db.prepare(`SELECT COUNT(*) as c FROM dining_venues WHERE is_active = 1 AND hours_confirmed = 0`).get() as Promise<{ c: number }>,
    db.prepare(`SELECT COUNT(*) as c FROM event_spaces WHERE is_active = 1 AND capacity_confirmed = 0`).get() as Promise<{ c: number }>,
    db.prepare(`SELECT * FROM notifications WHERE is_read = 0 ORDER BY created_at DESC LIMIT 8`).all(),
  ]);

  const operationalRooms = Number(roomStats?.operational || 0);
  const occupiedRooms = Number(roomStats?.occupied || 0);
  const occupancyPercent =
    operationalRooms > 0 ? Math.round((occupiedRooms / operationalRooms) * 100) : 0;

  // 7-day occupancy forecast
  const forecast: Array<{ date: string; booked: number; occupancyPct: number }> = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    const row = (await db
      .prepare(
        `SELECT COUNT(*) as c FROM reservations
         WHERE status IN ('Pending', 'Confirmed', 'Checked In')
           AND check_in <= ? AND check_out > ?`
      )
      .get(d, d)) as { c: number };
    const booked = Number(row?.c || 0);
    forecast.push({
      date: d,
      booked,
      occupancyPct: operationalRooms > 0 ? Math.min(100, Math.round((booked / operationalRooms) * 100)) : 0,
    });
  }

  res.json({
    today,
    currency: settings.currency,
    kpis: {
      totalRooms: Number(roomStats?.total || 0),
      operationalRooms,
      occupiedRooms,
      availableRooms: Number(roomStats?.available || 0),
      maintenanceRooms: Number(roomStats?.maintenance || 0),
      occupancyPercent,
      inHouseCount: Number(inHouse?.c || 0),
      pendingReservationsCount: Number(pendingReservations?.c || 0),
      arrivalsTodayCount: arrivalsToday.length,
      departuresTodayCount: departuresToday.length,
      monthlyNetRevenue: Math.max(0, Number(revenueMonthRow?.collected || 0) - Number(revenueMonthRow?.refunded || 0)),
      openEventsCount: Number(openEventsRow?.c || 0),
      openInquiriesCount: Number(openInquiriesRow?.c || 0),
      dirtyRoomsCount: Number(dirtyRoomsRow?.c || 0),
    },
    ownerApprovalStatus: {
      unconfirmedRoomRates: Number(unconfirmedRoomsRow?.c || 0),
      unconfirmedDiningHours: Number(unconfirmedDiningRow?.c || 0),
      unconfirmedEventCapacities: Number(unconfirmedEventsRow?.c || 0),
      missingOfficialEmail: !settings.email,
    },
    arrivalsToday,
    departuresToday,
    recentReservations,
    forecast,
    unreadNotifications: unreadNotifs,
  });
});

// =========================================================================
// 3. RESERVATIONS & AVAILABILITY CALENDAR (TAPE CHART)
// =========================================================================
operationsRouter.get('/reservations', requirePermission('reservations.view'), async (req, res) => {
  const db = getDb();
  const status = String(req.query.status || '').trim();
  const search = String(req.query.search || '').trim();

  const params: any[] = [];
  let sql = `
    SELECT r.*, g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone,
           rt.name_fr as room_type_name, rt.name_en as room_type_name_en, rm.room_number
    FROM reservations r
    JOIN guests g ON g.id = r.guest_id
    JOIN room_types rt ON rt.slug = r.room_type_slug
    LEFT JOIN rooms rm ON rm.id = r.room_id
    WHERE 1=1
  `;

  if (status && status !== 'All') {
    sql += ` AND r.status = ?`;
    params.push(status);
  }
  if (search) {
    const like = `%${search}%`;
    sql += ` AND (r.reference LIKE ? OR g.full_name LIKE ? OR g.email LIKE ? OR g.phone LIKE ?)`;
    params.push(like, like, like, like);
  }

  sql += ` ORDER BY r.created_at DESC LIMIT 200`;
  const rows = await db.prepare(sql).all(...params);
  res.json({ reservations: rows });
});

operationsRouter.get('/reservations/calendar', requirePermission('reservations.view'), async (req, res) => {
  const db = getDb();
  const today = getAlgiersToday();
  const start = String(req.query.start || today);
  const days = Math.min(31, Math.max(7, Number(req.query.days || 14)));
  const end = addDays(start, days);

  const [rooms, reservations, blocks] = await Promise.all([
    db
      .prepare(
        `SELECT r.*, rt.name_fr as room_type_name
         FROM rooms r
         JOIN room_types rt ON rt.slug = r.room_type_slug
         ORDER BY r.floor ASC, r.room_number ASC`
      )
      .all(),
    db
      .prepare(
        `SELECT res.id, res.reference, res.room_id, res.room_type_slug, res.check_in, res.check_out,
                res.status, res.adults, res.children, g.full_name as guest_name
         FROM reservations res
         JOIN guests g ON g.id = res.guest_id
         WHERE res.status IN ('Pending', 'Confirmed', 'Checked In')
           AND res.check_in < ? AND res.check_out > ?`
      )
      .all(end, start),
    db
      .prepare(
        `SELECT * FROM pricing_rules
         WHERE is_active = 1 AND rule_type = 'block'
           AND start_date < ? AND end_date > ?`
      )
      .all(end, start),
  ]);

  res.json({ start, end, days, rooms, reservations, blocks });
});

operationsRouter.get('/search', requirePermission('dashboard.view'), async (req, res) => {
  const db = getDb();
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    res.json({ reservations: [], guests: [], rooms: [] });
    return;
  }
  const like = `%${q}%`;
  const [reservations, guests, rooms] = await Promise.all([
    db
      .prepare(
        `SELECT r.id, r.reference, r.status, r.check_in, r.check_out, g.full_name as guest_name
         FROM reservations r JOIN guests g ON g.id = r.guest_id
         WHERE r.reference LIKE ? OR g.full_name LIKE ?
         ORDER BY r.created_at DESC LIMIT 6`
      )
      .all(like, like),
    db
      .prepare(`SELECT id, full_name, email, phone, vip_tier FROM guests WHERE full_name LIKE ? OR email LIKE ? OR phone LIKE ? LIMIT 6`)
      .all(like, like, like),
    db
      .prepare(`SELECT r.id, r.room_number, r.floor, r.status, rt.name_fr FROM rooms r JOIN room_types rt ON rt.slug = r.room_type_slug WHERE r.room_number LIKE ? OR rt.name_fr LIKE ? LIMIT 6`)
      .all(like, like),
  ]);
  res.json({ reservations, guests, rooms });
});

operationsRouter.get('/reservations/:id', requirePermission('reservations.view'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const reservation = (await db
    .prepare(
      `SELECT r.*, g.full_name as guest_name, g.email as guest_email, g.phone as guest_phone,
              g.vip_tier, rt.name_fr as room_type_name, rm.room_number
       FROM reservations r
       JOIN guests g ON g.id = r.guest_id
       JOIN room_types rt ON rt.slug = r.room_type_slug
       LEFT JOIN rooms rm ON rm.id = r.room_id
       WHERE r.id = ? LIMIT 1`
    )
    .get(id)) as any;

  if (!reservation) {
    res.status(404).json({ error: 'Réservation introuvable.' });
    return;
  }

  const [charges, payments, availableRooms] = await Promise.all([
    db.prepare(`SELECT * FROM reservation_charges WHERE reservation_id = ? ORDER BY created_at DESC`).all(id),
    db.prepare(`SELECT * FROM payments WHERE reservation_id = ? ORDER BY created_at DESC`).all(id),
    findAvailableRooms(reservation.room_type_slug, reservation.check_in, reservation.check_out, id),
  ]);

  res.json({ reservation, charges, payments, availableRooms });
});

operationsRouter.patch('/reservations/:id/room', requirePermission('reservations.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const roomId = req.body?.room_id ? Number(req.body.room_id) : null;
  await db.prepare(`UPDATE reservations SET room_id = ?, updated_at = datetime('now') WHERE id = ?`).run(roomId, id);
  await logActivity({
    user: req.user,
    action: 'RESERVATION_ROOM_REASSIGNED',
    entityType: 'reservation',
    entityId: id,
    details: `Chambre assignée ID ${roomId ?? 'aucune'}`,
    ip: req.ip,
  });
  res.json({ ok: true });
});

operationsRouter.post('/reservations', requirePermission('reservations.manage'), async (req, res) => {
  const db = getDb();
  const body = req.body ?? {};
  const guestName = String(body.guestName || '').trim();
  const guestEmail = String(body.guestEmail || '').trim().toLowerCase();
  const guestPhone = String(body.guestPhone || '').trim();
  const roomSlug = String(body.roomSlug || '').trim();
  const checkIn = String(body.checkIn || '').trim();
  const checkOut = String(body.checkOut || '').trim();
  const adults = Math.max(1, Number(body.adults || 2));
  const children = Math.max(0, Number(body.children || 0));
  const status = ['Pending', 'Confirmed'].includes(body.status) ? body.status : 'Confirmed';
  const source = String(body.source || 'Front Desk');
  const specialRequests = String(body.specialRequests || '').trim();

  if (!guestName || !roomSlug || !checkIn || !checkOut || checkOut <= checkIn) {
    res.status(400).json({ error: 'Nom du client, catégorie et dates valides requis.' });
    return;
  }

  const quote = await calculateStayQuote({
    roomSlug,
    checkIn,
    checkOut,
    promoCode: String(body.promoCode || ''),
  });
  if (quote.validationError) {
    res.status(400).json({ error: quote.validationError });
    return;
  }

  const freeRooms = await findAvailableRooms(roomSlug, checkIn, checkOut);
  if (freeRooms.length === 0) {
    res.status(409).json({ error: 'Aucune chambre libre disponible pour ces dates.' });
    return;
  }

  const assignedRoom = body.roomId
    ? freeRooms.find((r) => r.id === Number(body.roomId)) || freeRooms[0]
    : freeRooms[0];

  let guest = (await db
    .prepare(`SELECT id FROM guests WHERE (LOWER(email) = ? AND email != '') OR (phone = ? AND phone != '') LIMIT 1`)
    .get(guestEmail, guestPhone)) as { id: number } | undefined;

  if (!guest) {
    const info = await db
      .prepare(`INSERT INTO guests (full_name, email, phone) VALUES (?, ?, ?)`)
      .run(guestName, guestEmail, guestPhone);
    guest = { id: Number(info.lastInsertRowid) };
  }

  const reference = await generateReservationReference();
  const info = await db
    .prepare(
      `INSERT INTO reservations (
        reference, guest_id, room_type_slug, room_id, check_in, check_out, nights,
        adults, children, room_subtotal, addons_subtotal, discount_amount, tax_amount,
        total_amount, status, source, special_requests, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      reference,
      guest.id,
      roomSlug,
      assignedRoom.id,
      checkIn,
      checkOut,
      quote.nights,
      adults,
      children,
      quote.roomSubtotal,
      quote.addonsSubtotal,
      quote.discountAmount,
      quote.taxAmount,
      quote.totalAmount,
      status,
      source,
      specialRequests,
      req.user?.id ?? null
    );

  await logActivity({
    user: req.user,
    action: 'ADMIN_RESERVATION_CREATED',
    entityType: 'reservation',
    entityId: info.lastInsertRowid,
    details: `${reference} (${guestName}, ch. ${assignedRoom.room_number})`,
    ip: req.ip,
  });

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid), reference });
});

operationsRouter.patch('/reservations/:id/status', requirePermission('reservations.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const nextStatus = String(req.body?.status || '').trim();
  const valid = ['Pending', 'Confirmed', 'Checked In', 'Checked Out', 'Cancelled', 'No Show'];
  if (!valid.includes(nextStatus)) {
    res.status(400).json({ error: 'Statut de réservation invalide.' });
    return;
  }

  const existing = (await db.prepare(`SELECT * FROM reservations WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Réservation introuvable.' });
    return;
  }

  const roomIdUpdate =
    nextStatus === 'Cancelled' || nextStatus === 'No Show' ? null : existing.room_id;

  await db
    .prepare(`UPDATE reservations SET status = ?, room_id = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(nextStatus, roomIdUpdate, id);

  if (existing.room_id) {
    if (nextStatus === 'Checked In') {
      await db.prepare(`UPDATE rooms SET status = 'Occupied', updated_at = datetime('now') WHERE id = ?`).run(existing.room_id);
    } else if (nextStatus === 'Checked Out') {
      await db
        .prepare(`UPDATE rooms SET status = 'Available', housekeeping_status = 'Dirty', updated_at = datetime('now') WHERE id = ?`)
        .run(existing.room_id);
    }
  }

  await logActivity({
    user: req.user,
    action: 'RESERVATION_STATUS_UPDATED',
    entityType: 'reservation',
    entityId: id,
    details: `${existing.reference}: ${existing.status} -> ${nextStatus}`,
    ip: req.ip,
  });

  res.json({ ok: true, status: nextStatus });
});

operationsRouter.post('/reservations/:id/charges', requirePermission('finance.manage', 'reservations.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const description = String(req.body?.description || '').trim();
  const category = String(req.body?.category || 'Service').trim();
  const amount = Number(req.body?.amount || 0);

  if (!description || !Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: 'Libellé et montant positif requis.' });
    return;
  }

  await db
    .prepare(
      `INSERT INTO reservation_charges (reservation_id, description, category, amount, created_by)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(id, description, category, amount, req.user?.id ?? null);

  await recalculateReservationFinancials(id);
  await logActivity({
    user: req.user,
    action: 'RESERVATION_CHARGE_ADDED',
    entityType: 'reservation',
    entityId: id,
    details: `${description} (${amount} DZD)`,
    ip: req.ip,
  });

  res.status(201).json({ ok: true });
});

// =========================================================================
// 4. FRONT DESK (CHECK-IN / CHECK-OUT)
// =========================================================================
operationsRouter.get('/frontdesk/today', requirePermission('checkin.manage', 'reservations.view'), async (_req, res) => {
  const db = getDb();
  const today = getAlgiersToday();
  const baseSelect = `
    SELECT r.*, g.full_name as guest_name, g.phone as guest_phone, g.email as guest_email,
           rt.name_fr as room_type_name, rm.room_number, rm.housekeeping_status
    FROM reservations r
    JOIN guests g ON g.id = r.guest_id
    JOIN room_types rt ON rt.slug = r.room_type_slug
    LEFT JOIN rooms rm ON rm.id = r.room_id
  `;

  const [arrivals, departures, inHouse] = await Promise.all([
    db.prepare(`${baseSelect} WHERE r.check_in <= ? AND r.status IN ('Pending', 'Confirmed') ORDER BY r.check_in ASC`).all(today),
    db.prepare(`${baseSelect} WHERE r.check_out <= ? AND r.status = 'Checked In' ORDER BY r.check_out ASC`).all(today),
    db.prepare(`${baseSelect} WHERE r.status = 'Checked In' ORDER BY rm.room_number ASC`).all(),
  ]);

  res.json({ today, arrivals, departures, inHouse });
});

operationsRouter.post('/frontdesk/checkin/:id', requirePermission('checkin.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM reservations WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Réservation introuvable.' });
    return;
  }

  let roomId = existing.room_id;
  if (!roomId) {
    const free = await findAvailableRooms(existing.room_type_slug, existing.check_in, existing.check_out, id);
    if (free.length === 0) {
      res.status(409).json({ error: 'Aucune chambre physique libre à assigner.' });
      return;
    }
    roomId = free[0].id;
  }

  await db
    .prepare(
      `UPDATE reservations SET status = 'Checked In', room_id = ?, checked_in_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
    )
    .run(roomId, id);
  await db
    .prepare(`UPDATE rooms SET status = 'Occupied', updated_at = datetime('now') WHERE id = ?`)
    .run(roomId);

  await logActivity({
    user: req.user,
    action: 'FRONTDESK_CHECKIN',
    entityType: 'reservation',
    entityId: id,
    details: `Check-in ${existing.reference}`,
    ip: req.ip,
  });

  res.json({ ok: true, roomId });
});

operationsRouter.post('/frontdesk/checkout/:id', requirePermission('checkin.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM reservations WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Réservation introuvable.' });
    return;
  }

  await db
    .prepare(
      `UPDATE reservations SET status = 'Checked Out', checked_out_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
    )
    .run(id);

  if (existing.room_id) {
    await db
      .prepare(`UPDATE rooms SET status = 'Available', housekeeping_status = 'Dirty', updated_at = datetime('now') WHERE id = ?`)
      .run(existing.room_id);

    await db
      .prepare(
        `INSERT INTO housekeeping_tasks (room_id, task_type, priority, status, notes, due_date)
         VALUES (?, 'Turnover Cleaning', 'High', 'Pending', ?, ?)`
      )
      .run(existing.room_id, `Remise en état après départ (${existing.reference})`, getAlgiersToday());
  }

  await logActivity({
    user: req.user,
    action: 'FRONTDESK_CHECKOUT',
    entityType: 'reservation',
    entityId: id,
    details: `Check-out ${existing.reference}`,
    ip: req.ip,
  });

  res.json({ ok: true });
});

// =========================================================================
// 5. ROOMS, INVENTORY & SEASONAL PRICING RULES
// =========================================================================
operationsRouter.get('/rooms/overview', requirePermission('rooms.view'), async (_req, res) => {
  const db = getDb();
  const [roomTypes, rooms, pricingRules] = await Promise.all([
    db.prepare(`SELECT * FROM room_types ORDER BY sort_order ASC`).all(),
    db
      .prepare(
        `SELECT r.*, rt.name_fr as room_type_name
         FROM rooms r
         JOIN room_types rt ON rt.slug = r.room_type_slug
         ORDER BY r.floor ASC, r.room_number ASC`
      )
      .all(),
    db.prepare(`SELECT * FROM pricing_rules ORDER BY start_date ASC`).all(),
  ]);
  res.json({ roomTypes, rooms, pricingRules });
});

operationsRouter.put('/room-types/:slug', requirePermission('rooms.manage', 'pricing.manage'), async (req, res) => {
  const db = getDb();
  const slug = String(req.params.slug);
  const b = req.body ?? {};
  const existing = (await db.prepare(`SELECT * FROM room_types WHERE slug = ?`).get(slug)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Catégorie de chambre introuvable.' });
    return;
  }

  await db
    .prepare(
      `UPDATE room_types SET
        name_fr = ?, name_en = ?, name_ar = ?,
        summary_fr = ?, summary_en = ?, summary_ar = ?,
        base_price = ?, weekend_price = ?, max_guests = ?, size_sqm = ?,
        min_stay = ?, rate_confirmed = ?, is_active = ?, updated_at = datetime('now')
       WHERE slug = ?`
    )
    .run(
      b.name_fr ?? existing.name_fr,
      b.name_en ?? existing.name_en,
      b.name_ar ?? existing.name_ar,
      b.summary_fr ?? existing.summary_fr,
      b.summary_en ?? existing.summary_en,
      b.summary_ar ?? existing.summary_ar,
      b.base_price !== undefined ? Number(b.base_price) : existing.base_price,
      b.weekend_price !== undefined ? (b.weekend_price ? Number(b.weekend_price) : null) : existing.weekend_price,
      b.max_guests !== undefined ? Number(b.max_guests) : existing.max_guests,
      b.size_sqm !== undefined ? Number(b.size_sqm) : existing.size_sqm,
      b.min_stay !== undefined ? Number(b.min_stay) : existing.min_stay,
      b.rate_confirmed !== undefined ? (b.rate_confirmed ? 1 : 0) : existing.rate_confirmed,
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
      slug
    );

  await logActivity({
    user: req.user,
    action: 'ROOM_TYPE_UPDATED',
    entityType: 'room_type',
    entityId: slug,
    details: `Mise à jour catégorie ${slug} (${b.base_price ?? existing.base_price} DZD)`,
    ip: req.ip,
  });

  res.json({ ok: true });
});

operationsRouter.post('/rooms', requirePermission('rooms.manage'), async (req, res) => {
  const db = getDb();
  const { room_number, floor = 1, room_type_slug, wing = 'Façade Principale' } = req.body ?? {};
  if (!room_number || !room_type_slug) {
    res.status(400).json({ error: 'Numéro et catégorie de chambre requis.' });
    return;
  }
  const info = await db
    .prepare(
      `INSERT INTO rooms (room_number, floor, room_type_slug, wing, status, housekeeping_status)
       VALUES (?, ?, ?, ?, 'Available', 'Clean')`
    )
    .run(String(room_number).trim(), Number(floor), String(room_type_slug), String(wing));

  await logActivity({
    user: req.user,
    action: 'ROOM_CREATED',
    entityType: 'room',
    entityId: info.lastInsertRowid,
    details: `Chambre ${room_number} ajoutée`,
    ip: req.ip,
  });
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

operationsRouter.put('/rooms/:id', requirePermission('rooms.manage', 'housekeeping.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Chambre introuvable.' });
    return;
  }
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE rooms SET
        status = ?, housekeeping_status = ?, is_blocked = ?, blocked_reason = ?, notes = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      b.status ?? existing.status,
      b.housekeeping_status ?? existing.housekeeping_status,
      b.is_blocked !== undefined ? (b.is_blocked ? 1 : 0) : existing.is_blocked,
      b.blocked_reason ?? existing.blocked_reason,
      b.notes ?? existing.notes,
      id
    );

  await logActivity({
    user: req.user,
    action: 'ROOM_UPDATED',
    entityType: 'room',
    entityId: id,
    details: `Chambre ${existing.room_number} · statut: ${b.status ?? existing.status}, ménage: ${b.housekeeping_status ?? existing.housekeeping_status}`,
    ip: req.ip,
  });

  res.json({ ok: true });
});

operationsRouter.post('/pricing-rules', requirePermission('pricing.manage'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  if (!b.name || !b.start_date || !b.end_date) {
    res.status(400).json({ error: 'Nom et période requis.' });
    return;
  }
  const info = await db
    .prepare(
      `INSERT INTO pricing_rules (name, room_type_slug, rule_type, start_date, end_date, price_override, discount_percent, notes, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      String(b.name).trim(),
      b.room_type_slug || null,
      b.rule_type || 'seasonal',
      String(b.start_date),
      String(b.end_date),
      b.price_override ? Number(b.price_override) : null,
      b.discount_percent ? Number(b.discount_percent) : null,
      String(b.notes || '')
    );

  await logActivity({
    user: req.user,
    action: 'PRICING_RULE_CREATED',
    entityType: 'pricing_rule',
    entityId: info.lastInsertRowid,
    details: `${b.name} (${b.start_date} -> ${b.end_date})`,
    ip: req.ip,
  });

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

operationsRouter.delete('/pricing-rules/:id', requirePermission('pricing.manage'), async (req, res) => {
  const db = getDb();
  await db.prepare(`DELETE FROM pricing_rules WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// =========================================================================
// 6. GUESTS CRM
// =========================================================================
operationsRouter.get('/guests', requirePermission('guests.view'), async (req, res) => {
  const db = getDb();
  const search = String(req.query.search || '').trim();
  const params: any[] = [];
  let sql = `
    SELECT g.*,
      (SELECT COUNT(*) FROM reservations r WHERE r.guest_id = g.id) as stays_count,
      (SELECT COALESCE(SUM(r.total_amount), 0) FROM reservations r WHERE r.guest_id = g.id AND r.status != 'Cancelled') as total_spent
    FROM guests g
    WHERE 1=1
  `;
  if (search) {
    const like = `%${search}%`;
    sql += ` AND (g.full_name LIKE ? OR g.email LIKE ? OR g.phone LIKE ?)`;
    params.push(like, like, like);
  }
  sql += ` ORDER BY g.updated_at DESC LIMIT 200`;
  const guests = await db.prepare(sql).all(...params);
  res.json({ guests });
});

operationsRouter.put('/guests/:id', requirePermission('guests.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM guests WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Client introuvable.' });
    return;
  }
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE guests SET
        full_name = ?, email = ?, phone = ?, nationality = ?, vip_tier = ?,
        preferences = ?, internal_notes = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      b.full_name ?? existing.full_name,
      b.email ?? existing.email,
      b.phone ?? existing.phone,
      b.nationality ?? existing.nationality,
      b.vip_tier ?? existing.vip_tier,
      b.preferences ?? existing.preferences,
      b.internal_notes ?? existing.internal_notes,
      id
    );
  res.json({ ok: true });
});

// =========================================================================
// 7. HOUSEKEEPING
// =========================================================================
operationsRouter.get('/housekeeping', requirePermission('housekeeping.view'), async (_req, res) => {
  const db = getDb();
  const [rooms, tasks] = await Promise.all([
    db
      .prepare(
        `SELECT r.*, rt.name_fr as room_type_name
         FROM rooms r
         JOIN room_types rt ON rt.slug = r.room_type_slug
         ORDER BY r.floor ASC, r.room_number ASC`
      )
      .all(),
    db
      .prepare(
        `SELECT t.*, r.room_number, r.floor, u.full_name as assignee_name
         FROM housekeeping_tasks t
         JOIN rooms r ON r.id = t.room_id
         LEFT JOIN users u ON u.id = t.assigned_to
         ORDER BY CASE t.status WHEN 'Pending' THEN 1 WHEN 'In Progress' THEN 2 ELSE 3 END, t.created_at DESC
         LIMIT 100`
      )
      .all(),
  ]);
  res.json({ rooms, tasks });
});

operationsRouter.post('/housekeeping/tasks', requirePermission('housekeeping.manage'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  if (!b.room_id) {
    res.status(400).json({ error: 'Chambre requise.' });
    return;
  }
  const info = await db
    .prepare(
      `INSERT INTO housekeeping_tasks (room_id, task_type, priority, status, notes, due_date)
       VALUES (?, ?, ?, 'Pending', ?, ?)`
    )
    .run(
      Number(b.room_id),
      String(b.task_type || 'Nettoyage complet'),
      String(b.priority || 'Normal'),
      String(b.notes || ''),
      String(b.due_date || getAlgiersToday())
    );
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

operationsRouter.patch('/housekeeping/tasks/:id', requirePermission('housekeeping.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM housekeeping_tasks WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Tâche introuvable.' });
    return;
  }
  const status = String(req.body?.status || existing.status);
  await db
    .prepare(
      `UPDATE housekeeping_tasks
       SET status = ?, completed_at = CASE WHEN ? = 'Completed' THEN datetime('now') ELSE completed_at END, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(status, status, id);

  if (status === 'Completed') {
    await db
      .prepare(`UPDATE rooms SET housekeeping_status = 'Clean', updated_at = datetime('now') WHERE id = ?`)
      .run(existing.room_id);
  }
  res.json({ ok: true });
});
