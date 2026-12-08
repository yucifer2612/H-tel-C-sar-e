import fs from 'node:fs';
import path from 'node:path';
import { createAsyncRouter } from '../asyncRouter.ts';
import { getDb } from '../db.ts';
import {
  hashPassword,
  logActivity,
  requirePermission,
  ROLE_DEFAULT_PERMISSIONS,
  type StaffRole,
} from '../auth.ts';
import { getAlgiersToday, getHotelSettings, recalculateReservationFinancials } from '../helpers.ts';

export const businessRouter = createAsyncRouter();

// =========================================================================
// 1. SERVICES & DINING (RESTAURANT & SALON DE THÉ)
// =========================================================================
businessRouter.get('/services', requirePermission('services.view'), async (_req, res) => {
  const db = getDb();
  const [services, diningVenues, requests] = await Promise.all([
    db.prepare(`SELECT * FROM hotel_services ORDER BY id ASC`).all(),
    db.prepare(`SELECT * FROM dining_venues ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM service_requests ORDER BY created_at DESC LIMIT 80`).all(),
  ]);
  res.json({ services, diningVenues, requests });
});

businessRouter.put('/services/:id', requirePermission('services.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM hotel_services WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Service introuvable.' });
    return;
  }
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE hotel_services SET
        name_fr = ?, name_en = ?, name_ar = ?, price = ?, billing = ?,
        is_offered = ?, is_enabled = ?, schedule = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      b.name_fr ?? existing.name_fr,
      b.name_en ?? existing.name_en,
      b.name_ar ?? existing.name_ar,
      b.price !== undefined ? Number(b.price) : existing.price,
      b.billing ?? existing.billing,
      b.is_offered !== undefined ? (b.is_offered ? 1 : 0) : existing.is_offered,
      b.is_enabled !== undefined ? (b.is_enabled ? 1 : 0) : existing.is_enabled,
      b.schedule ?? existing.schedule,
      id
    );
  res.json({ ok: true });
});

businessRouter.put('/dining/:id', requirePermission('services.manage', 'cms.manage'), async (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM dining_venues WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Espace de restauration introuvable.' });
    return;
  }
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE dining_venues SET
        name_fr = ?, name_en = ?, name_ar = ?,
        description_fr = ?, description_en = ?, description_ar = ?,
        hours_fr = ?, hours_en = ?, hours_ar = ?,
        menu_note_fr = ?, menu_note_en = ?, menu_note_ar = ?,
        menu_categories_json = ?, hours_confirmed = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      b.name_fr ?? existing.name_fr,
      b.name_en ?? existing.name_en,
      b.name_ar ?? existing.name_ar,
      b.description_fr ?? existing.description_fr,
      b.description_en ?? existing.description_en,
      b.description_ar ?? existing.description_ar,
      b.hours_fr ?? existing.hours_fr,
      b.hours_en ?? existing.hours_en,
      b.hours_ar ?? existing.hours_ar,
      b.menu_note_fr ?? existing.menu_note_fr,
      b.menu_note_en ?? existing.menu_note_en,
      b.menu_note_ar ?? existing.menu_note_ar,
      b.menu_categories_json !== undefined
        ? typeof b.menu_categories_json === 'string'
          ? b.menu_categories_json
          : JSON.stringify(b.menu_categories_json)
        : existing.menu_categories_json,
      b.hours_confirmed !== undefined ? (b.hours_confirmed ? 1 : 0) : existing.hours_confirmed,
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
      id
    );

  await logActivity({
    user: req.user,
    action: 'DINING_VENUE_UPDATED',
    entityType: 'dining_venue',
    entityId: id,
    details: `Mise à jour ${id}`,
    ip: req.ip,
  });

  res.json({ ok: true });
});

// =========================================================================
// 2. EVENTS & CONFERENCES MANAGEMENT
// =========================================================================
businessRouter.get('/events', requirePermission('events.view'), async (_req, res) => {
  const db = getDb();
  const [spaces, inquiries] = await Promise.all([
    db.prepare(`SELECT * FROM event_spaces ORDER BY sort_order ASC`).all(),
    db.prepare(`SELECT * FROM event_inquiries ORDER BY created_at DESC LIMIT 120`).all(),
  ]);
  res.json({ spaces, inquiries });
});

businessRouter.put('/events/spaces/:id', requirePermission('events.manage', 'cms.manage'), async (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM event_spaces WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Espace événementiel introuvable.' });
    return;
  }
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE event_spaces SET
        name_fr = ?, name_en = ?, name_ar = ?,
        description_fr = ?, description_en = ?, description_ar = ?,
        capacity_note_fr = ?, capacity_note_en = ?, capacity_note_ar = ?,
        capacity_confirmed = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      b.name_fr ?? existing.name_fr,
      b.name_en ?? existing.name_en,
      b.name_ar ?? existing.name_ar,
      b.description_fr ?? existing.description_fr,
      b.description_en ?? existing.description_en,
      b.description_ar ?? existing.description_ar,
      b.capacity_note_fr ?? existing.capacity_note_fr,
      b.capacity_note_en ?? existing.capacity_note_en,
      b.capacity_note_ar ?? existing.capacity_note_ar,
      b.capacity_confirmed !== undefined ? (b.capacity_confirmed ? 1 : 0) : existing.capacity_confirmed,
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
      id
    );

  await logActivity({
    user: req.user,
    action: 'EVENT_SPACE_UPDATED',
    entityType: 'event_space',
    entityId: id,
    details: `Espace événementiel ${id} mis à jour`,
    ip: req.ip,
  });

  res.json({ ok: true });
});

businessRouter.patch('/events/inquiries/:id', requirePermission('events.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE event_inquiries SET status = COALESCE(?, status), staff_notes = COALESCE(?, staff_notes), updated_at = datetime('now') WHERE id = ?`
    )
    .run(b.status ?? null, b.staff_notes ?? null, id);
  res.json({ ok: true });
});

// =========================================================================
// 3. PROMOTIONS
// =========================================================================
businessRouter.get('/promotions', requirePermission('promotions.manage', 'dashboard.view'), async (_req, res) => {
  const db = getDb();
  const promotions = await db.prepare(`SELECT * FROM promotions ORDER BY created_at DESC`).all();
  res.json({ promotions });
});

businessRouter.post('/promotions', requirePermission('promotions.manage'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  const code = String(b.code || '').trim().toUpperCase();
  if (!code || !b.title_fr || !b.start_date || !b.end_date) {
    res.status(400).json({ error: 'Code, titre et période requis.' });
    return;
  }
  const info = await db
    .prepare(
      `INSERT INTO promotions (
        title_fr, title_en, title_ar, code,
        description_fr, description_en, description_ar,
        image_url, discount_type, discount_value, start_date, end_date,
        applicable_rooms_json, booking_conditions, min_nights, is_active, show_on_website
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .run(
      b.title_fr,
      b.title_en || b.title_fr,
      b.title_ar || b.title_fr,
      code,
      b.description_fr || '',
      b.description_en || b.description_fr || '',
      b.description_ar || b.description_fr || '',
      b.image_url || '/images/balcony-lighthouse-view.jpg',
      b.discount_type === 'fixed' ? 'fixed' : 'percentage',
      Number(b.discount_value || 10),
      String(b.start_date),
      String(b.end_date),
      JSON.stringify(Array.isArray(b.applicable_rooms) ? b.applicable_rooms : []),
      String(b.booking_conditions || ''),
      Math.max(1, Number(b.min_nights || 1)),
      b.show_on_website !== false ? 1 : 0
    );

  await logActivity({
    user: req.user,
    action: 'PROMOTION_CREATED',
    entityType: 'promotion',
    entityId: info.lastInsertRowid,
    details: `Code ${code} créé`,
    ip: req.ip,
  });

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

businessRouter.put('/promotions/:id', requirePermission('promotions.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM promotions WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Promotion introuvable.' });
    return;
  }
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE promotions SET
        title_fr = ?, title_en = ?, title_ar = ?,
        discount_value = ?, is_active = ?, show_on_website = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      b.title_fr ?? existing.title_fr,
      b.title_en ?? existing.title_en,
      b.title_ar ?? existing.title_ar,
      b.discount_value !== undefined ? Number(b.discount_value) : existing.discount_value,
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
      b.show_on_website !== undefined ? (b.show_on_website ? 1 : 0) : existing.show_on_website,
      id
    );
  res.json({ ok: true });
});

businessRouter.delete('/promotions/:id', requirePermission('promotions.manage'), async (req, res) => {
  const db = getDb();
  await db.prepare(`DELETE FROM promotions WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

// =========================================================================
// 4. REVIEWS MODERATION
// =========================================================================
businessRouter.get('/reviews', requirePermission('reviews.manage'), async (_req, res) => {
  const db = getDb();
  const reviews = await db.prepare(`SELECT * FROM reviews ORDER BY created_at DESC LIMIT 120`).all();
  res.json({ reviews });
});

businessRouter.patch('/reviews/:id', requirePermission('reviews.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE reviews SET
        status = COALESCE(?, status),
        is_featured = COALESCE(?, is_featured),
        reply = COALESCE(?, reply),
        replied_by = CASE WHEN ? IS NOT NULL THEN ? ELSE replied_by END,
        replied_at = CASE WHEN ? IS NOT NULL THEN datetime('now') ELSE replied_at END
       WHERE id = ?`
    )
    .run(
      b.status ?? null,
      b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : null,
      b.reply ?? null,
      b.reply ?? null,
      req.user?.id ?? null,
      b.reply ?? null,
      id
    );
  res.json({ ok: true });
});

// =========================================================================
// 5. FINANCE & REPORTS
// =========================================================================
businessRouter.get('/finance/overview', requirePermission('finance.view'), async (_req, res) => {
  const db = getDb();
  const [payments, summaryRow, unpaidReservations] = await Promise.all([
    db
      .prepare(
        `SELECT p.*, r.reference as reservation_reference, g.full_name as guest_name
         FROM payments p
         LEFT JOIN reservations r ON r.id = p.reservation_id
         LEFT JOIN guests g ON g.id = p.guest_id
         ORDER BY p.created_at DESC
         LIMIT 120`
      )
      .all(),
    db
      .prepare(
        `SELECT
          COALESCE(SUM(CASE WHEN type != 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as total_received,
          COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as total_refunded
         FROM payments`
      )
      .get() as Promise<any>,
    db
      .prepare(
        `SELECT r.id, r.reference, r.total_amount, r.paid_amount, r.payment_status, r.status, g.full_name as guest_name
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         WHERE r.status IN ('Confirmed', 'Checked In', 'Checked Out') AND r.payment_status != 'Paid'
         ORDER BY r.check_in ASC
         LIMIT 40`
      )
      .all(),
  ]);

  res.json({
    payments,
    summary: {
      totalReceived: Number(summaryRow?.total_received || 0),
      totalRefunded: Number(summaryRow?.total_refunded || 0),
      netRevenue: Math.max(0, Number(summaryRow?.total_received || 0) - Number(summaryRow?.total_refunded || 0)),
    },
    unpaidReservations,
  });
});

businessRouter.post('/payments', requirePermission('finance.manage'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  const amount = Number(b.amount || 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: 'Montant positif requis.' });
    return;
  }
  const reservationId = b.reservation_id ? Number(b.reservation_id) : null;
  let guestId = b.guest_id ? Number(b.guest_id) : null;
  if (reservationId && !guestId) {
    const r = (await db.prepare(`SELECT guest_id FROM reservations WHERE id = ?`).get(reservationId)) as any;
    guestId = r?.guest_id ?? null;
  }

  const info = await db
    .prepare(
      `INSERT INTO payments (reservation_id, guest_id, type, category, amount, currency, method, status, reference_code, notes, recorded_by)
       VALUES (?, ?, ?, ?, ?, 'DZD', ?, 'Completed', ?, ?, ?)`
    )
    .run(
      reservationId,
      guestId,
      String(b.type || 'Payment'),
      String(b.category || 'Accommodation'),
      amount,
      String(b.method || 'Cash'),
      String(b.reference_code || ''),
      String(b.notes || ''),
      req.user?.id ?? null
    );

  if (reservationId) {
    await recalculateReservationFinancials(reservationId);
  }

  await logActivity({
    user: req.user,
    action: 'PAYMENT_RECORDED',
    entityType: 'payment',
    entityId: info.lastInsertRowid,
    details: `${b.type || 'Payment'} ${amount} DZD (${b.method || 'Cash'})`,
    ip: req.ip,
  });

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

businessRouter.get('/reports', requirePermission('reports.view'), async (_req, res) => {
  const db = getDb();
  const [byRoomType, bySource, byStatus] = await Promise.all([
    db
      .prepare(
        `SELECT rt.name_fr as name, COUNT(r.id) as bookings, COALESCE(SUM(r.nights), 0) as nights,
                COALESCE(SUM(r.total_amount), 0) as revenue
         FROM room_types rt
         LEFT JOIN reservations r ON r.room_type_slug = rt.slug AND r.status != 'Cancelled'
         GROUP BY rt.slug`
      )
      .all(),
    db
      .prepare(
        `SELECT source, COUNT(*) as bookings, COALESCE(SUM(total_amount), 0) as revenue
         FROM reservations WHERE status != 'Cancelled' GROUP BY source`
      )
      .all(),
    db
      .prepare(`SELECT status, COUNT(*) as count FROM reservations GROUP BY status`)
      .all(),
  ]);
  res.json({ byRoomType, bySource, byStatus, generatedAt: getAlgiersToday() });
});

// =========================================================================
// 6. CMS CONTENT & MEDIA GALLERY
// =========================================================================
businessRouter.get('/cms', requirePermission('cms.manage'), async (_req, res) => {
  const db = getDb();
  const rows = await db.prepare(`SELECT * FROM cms_content ORDER BY section_key ASC`).all();
  res.json({ sections: rows });
});

businessRouter.put('/cms/:sectionKey', requirePermission('cms.manage'), async (req, res) => {
  const db = getDb();
  const sectionKey = String(req.params.sectionKey).trim().slice(0, 60);
  const content = req.body?.content ?? {};
  const publish = Boolean(req.body?.publish);
  const jsonStr = JSON.stringify(content);

  const existing = (await db
    .prepare(`SELECT section_key, published_json FROM cms_content WHERE section_key = ?`)
    .get(sectionKey)) as any;

  if (!existing) {
    await db
      .prepare(
        `INSERT INTO cms_content (section_key, draft_json, published_json, updated_by, updated_at, published_at)
         VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`
      )
      .run(sectionKey, jsonStr, publish ? jsonStr : '{}', req.user?.id ?? null);
  } else {
    await db
      .prepare(
        `UPDATE cms_content
         SET draft_json = ?,
             published_json = CASE WHEN ? = 1 THEN ? ELSE published_json END,
             updated_by = ?,
             updated_at = datetime('now'),
             published_at = CASE WHEN ? = 1 THEN datetime('now') ELSE published_at END
         WHERE section_key = ?`
      )
      .run(jsonStr, publish ? 1 : 0, jsonStr, req.user?.id ?? null, publish ? 1 : 0, sectionKey);
  }

  await logActivity({
    user: req.user,
    action: publish ? 'CMS_SECTION_PUBLISHED' : 'CMS_SECTION_SAVED',
    entityType: 'cms',
    entityId: sectionKey,
    details: `Section ${sectionKey} ${publish ? 'publiée' : 'enregistrée en brouillon'}`,
    ip: req.ip,
  });

  res.json({ ok: true });
});

businessRouter.post('/cms/publish-all', requirePermission('cms.manage'), async (req, res) => {
  const db = getDb();
  await db
    .prepare(`UPDATE cms_content SET published_json = draft_json, published_at = datetime('now')`)
    .run();
  await logActivity({
    user: req.user,
    action: 'CMS_PUBLISH_ALL',
    entityType: 'cms',
    details: 'Publication globale des sections CMS',
    ip: req.ip,
  });
  res.json({ ok: true });
});

businessRouter.get('/gallery', requirePermission('media.manage', 'cms.manage'), async (_req, res) => {
  const db = getDb();
  const items = await db.prepare(`SELECT * FROM gallery_items ORDER BY sort_order ASC, created_at DESC`).all();
  res.json({ items });
});

businessRouter.post('/gallery', requirePermission('media.manage'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  if (!b.src) {
    res.status(400).json({ error: 'URL image requise.' });
    return;
  }
  const id = `img-${Date.now()}`;
  await db
    .prepare(
      `INSERT INTO gallery_items (id, src, figure_number, category, aspect, alt_fr, alt_en, alt_ar, caption_fr, caption_en, caption_ar, location_fr, location_en, location_ar, sort_order, is_visible)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      id,
      String(b.src),
      String(b.figure_number || '10'),
      String(b.category || 'architecture'),
      b.aspect === 'portrait' ? 'portrait' : 'landscape',
      String(b.alt_fr || b.caption_fr || 'Hôtel Césarée'),
      String(b.alt_en || b.alt_fr || 'Hôtel Césarée'),
      String(b.alt_ar || b.alt_fr || 'فندق سيزاري'),
      String(b.caption_fr || ''),
      String(b.caption_en || b.caption_fr || ''),
      String(b.caption_ar || b.caption_fr || ''),
      String(b.location_fr || 'Hôtel Césarée, Cherchell'),
      String(b.location_en || 'Hôtel Césarée, Cherchell'),
      String(b.location_ar || 'فندق سيزاري، شرشال'),
      Number(b.sort_order || 99)
    );
  res.status(201).json({ ok: true, id });
});

businessRouter.patch('/gallery/:id', requirePermission('media.manage'), async (req, res) => {
  const db = getDb();
  const id = String(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM gallery_items WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Média introuvable.' });
    return;
  }
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE gallery_items SET
        category = ?, caption_fr = ?, caption_en = ?, caption_ar = ?, is_visible = ?, sort_order = ?
       WHERE id = ?`
    )
    .run(
      b.category ?? existing.category,
      b.caption_fr ?? existing.caption_fr,
      b.caption_en ?? existing.caption_en,
      b.caption_ar ?? existing.caption_ar,
      b.is_visible !== undefined ? (b.is_visible ? 1 : 0) : existing.is_visible,
      b.sort_order !== undefined ? Number(b.sort_order) : existing.sort_order,
      id
    );
  res.json({ ok: true });
});

businessRouter.delete('/gallery/:id', requirePermission('media.manage'), async (req, res) => {
  const db = getDb();
  await db.prepare(`DELETE FROM gallery_items WHERE id = ?`).run(String(req.params.id));
  res.json({ ok: true });
});

businessRouter.post('/media/upload', requirePermission('media.manage'), async (req, res) => {
  const { filename, dataUrl } = req.body ?? {};
  const match = String(dataUrl || '').match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) {
    res.status(400).json({ error: 'Format image invalide (JPEG, PNG ou WebP requis).' });
    return;
  }
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length > 8 * 1024 * 1024) {
    res.status(400).json({ error: 'Fichier trop volumineux (max 8 Mo).' });
    return;
  }
  const safeBase = String(filename || 'photo')
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 48);
  const outName = `${Date.now()}-${safeBase}.${ext}`;
  const uploadsDir = process.env.VERCEL
    ? path.join('/tmp', 'cesaree-hotel-uploads')
    : path.resolve(process.cwd(), 'public', 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  fs.writeFileSync(path.join(uploadsDir, outName), buf);

  res.status(201).json({ ok: true, url: `/uploads/${outName}` });
});

// =========================================================================
// 7. STAFF RBAC, NOTIFICATIONS, INQUIRIES, LOGS & SETTINGS
// =========================================================================
businessRouter.get('/staff', requirePermission('staff.manage'), async (_req, res) => {
  const db = getDb();
  const users = await db
    .prepare(
      `SELECT id, full_name, email, phone, role, permissions_json, is_active, last_login_at, created_at
       FROM users ORDER BY id ASC`
    )
    .all();
  res.json({ users });
});

businessRouter.post('/staff', requirePermission('staff.manage'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  const email = String(b.email || '').trim().toLowerCase();
  const fullName = String(b.full_name || '').trim();
  const password = String(b.password || '');
  const role: StaffRole = b.role in ROLE_DEFAULT_PERMISSIONS ? b.role : 'receptionist';

  if (!fullName || !email || password.length < 8) {
    res.status(400).json({ error: 'Nom, e-mail et mot de passe (8 car. min) requis.' });
    return;
  }

  const info = await db
    .prepare(
      `INSERT INTO users (full_name, email, phone, password_hash, role, permissions_json, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      fullName,
      email,
      String(b.phone || ''),
      hashPassword(password),
      role,
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS[role])
    );

  await logActivity({
    user: req.user,
    action: 'STAFF_CREATED',
    entityType: 'user',
    entityId: info.lastInsertRowid,
    details: `${fullName} (${role})`,
    ip: req.ip,
  });

  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

businessRouter.put('/staff/:id', requirePermission('staff.manage'), async (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const existing = (await db.prepare(`SELECT * FROM users WHERE id = ?`).get(id)) as any;
  if (!existing) {
    res.status(404).json({ error: 'Utilisateur introuvable.' });
    return;
  }
  const b = req.body ?? {};
  const nextRole: StaffRole = b.role && b.role in ROLE_DEFAULT_PERMISSIONS ? b.role : existing.role;
  const nextHash = b.password && String(b.password).length >= 8 ? hashPassword(String(b.password)) : existing.password_hash;

  await db
    .prepare(
      `UPDATE users SET full_name = ?, role = ?, permissions_json = ?, is_active = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?`
    )
    .run(
      b.full_name ?? existing.full_name,
      nextRole,
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS[nextRole]),
      b.is_active !== undefined ? (b.is_active ? 1 : 0) : existing.is_active,
      nextHash,
      id
    );
  res.json({ ok: true });
});

businessRouter.get('/notifications', requirePermission('notifications.view'), async (_req, res) => {
  const db = getDb();
  const [notifications, inquiries] = await Promise.all([
    db.prepare(`SELECT * FROM notifications ORDER BY created_at DESC LIMIT 80`).all(),
    db.prepare(`SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 100`).all(),
  ]);
  res.json({ notifications, inquiries });
});

businessRouter.patch('/notifications/:id/read', requirePermission('notifications.view'), async (req, res) => {
  const db = getDb();
  await db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

businessRouter.patch('/inquiries/:id', requirePermission('notifications.view'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE inquiries SET status = COALESCE(?, status), staff_notes = COALESCE(?, staff_notes), updated_at = datetime('now') WHERE id = ?`
    )
    .run(b.status ?? null, b.staff_notes ?? null, Number(req.params.id));
  res.json({ ok: true });
});

businessRouter.get('/activity-logs', requirePermission('logs.view'), async (_req, res) => {
  const db = getDb();
  const logs = await db.prepare(`SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 150`).all();
  res.json({ logs });
});

businessRouter.get('/settings', requirePermission('dashboard.view'), async (_req, res) => {
  const settings = await getHotelSettings();
  res.json({ settings });
});

businessRouter.put('/settings', requirePermission('settings.manage'), async (req, res) => {
  const db = getDb();
  const current = await getHotelSettings();
  const patch = req.body?.settings ?? req.body ?? {};
  const merged = {
    ...current,
    ...patch,
    tagline: { ...current.tagline, ...(patch.tagline || {}) },
    address: { ...current.address, ...(patch.address || {}) },
    receptionHours: { ...current.receptionHours, ...(patch.receptionHours || {}) },
    reservationPolicy: { ...current.reservationPolicy, ...(patch.reservationPolicy || {}) },
    cancellationPolicy: { ...current.cancellationPolicy, ...(patch.cancellationPolicy || {}) },
    privacyPolicy: { ...current.privacyPolicy, ...(patch.privacyPolicy || {}) },
    websiteIntegration: { ...current.websiteIntegration, ...(patch.websiteIntegration || {}) },
  };

  await db
    .prepare(
      `INSERT INTO hotel_settings (key, value_json, updated_at)
       VALUES ('general', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
    )
    .run(JSON.stringify(merged));

  await logActivity({
    user: req.user,
    action: 'SETTINGS_UPDATED',
    entityType: 'settings',
    details: 'Paramètres généraux de l’hôtel mis à jour',
    ip: req.ip,
  });

  res.json({ ok: true, settings: merged });
});
