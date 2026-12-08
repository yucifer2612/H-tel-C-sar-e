import { createAsyncRouter } from '../asyncRouter.ts';
import { requirePermission } from '../auth.ts';
import { getDb } from '../db.ts';
import { getAlgiersToday, getHotelSettings } from '../helpers.ts';

export const adminCopilotRouter = createAsyncRouter();

async function gatherExecutiveSnapshot() {
  const db = getDb();
  const today = getAlgiersToday();
  const monthStart = `${today.slice(0, 7)}-01`;

  const [rooms, pendingRes, arrivals, departures, inHouse, dirtyRooms, unpaid, openEvents, openInq, revenue] =
    await Promise.all([
      db
        .prepare(
          `SELECT COUNT(*) as total,
            SUM(CASE WHEN status = 'Occupied' THEN 1 ELSE 0 END) as occupied,
            SUM(CASE WHEN is_blocked = 1 OR status IN ('Maintenance','Out of Service') THEN 1 ELSE 0 END) as blocked
           FROM rooms`
        )
        .get() as Promise<any>,
      db
        .prepare(
          `SELECT r.reference, r.check_in, r.check_out, r.total_amount, g.full_name, rt.name_fr
           FROM reservations r JOIN guests g ON g.id = r.guest_id JOIN room_types rt ON rt.slug = r.room_type_slug
           WHERE r.status = 'Pending' ORDER BY r.check_in ASC LIMIT 8`
        )
        .all() as Promise<any[]>,
      db
        .prepare(
          `SELECT r.reference, g.full_name, rm.room_number
           FROM reservations r JOIN guests g ON g.id = r.guest_id LEFT JOIN rooms rm ON rm.id = r.room_id
           WHERE r.check_in = ? AND r.status IN ('Pending','Confirmed')`
        )
        .all(today) as Promise<any[]>,
      db
        .prepare(
          `SELECT r.reference, g.full_name, rm.room_number
           FROM reservations r JOIN guests g ON g.id = r.guest_id LEFT JOIN rooms rm ON rm.id = r.room_id
           WHERE r.check_out = ? AND r.status = 'Checked In'`
        )
        .all(today) as Promise<any[]>,
      db.prepare(`SELECT COUNT(*) as c FROM reservations WHERE status = 'Checked In'`).get() as Promise<{ c: number }>,
      db
        .prepare(`SELECT room_number, floor, housekeeping_status FROM rooms WHERE housekeeping_status != 'Clean' ORDER BY floor, room_number`)
        .all() as Promise<any[]>,
      db
        .prepare(
          `SELECT r.reference, g.full_name, (r.total_amount - r.paid_amount) as balance
           FROM reservations r JOIN guests g ON g.id = r.guest_id
           WHERE r.status IN ('Confirmed','Checked In','Checked Out') AND r.payment_status != 'Paid'
           ORDER BY balance DESC LIMIT 6`
        )
        .all() as Promise<any[]>,
      db
        .prepare(`SELECT reference, contact_name, event_type, event_date, estimated_guests FROM event_inquiries WHERE status IN ('New','In Review') LIMIT 6`)
        .all() as Promise<any[]>,
      db.prepare(`SELECT COUNT(*) as c FROM inquiries WHERE status = 'New'`).get() as Promise<{ c: number }>,
      db
        .prepare(
          `SELECT COALESCE(SUM(CASE WHEN type != 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) -
                  COALESCE(SUM(CASE WHEN type = 'Refund' AND status = 'Completed' THEN amount ELSE 0 END), 0) as net
           FROM payments WHERE date(created_at) >= ?`
        )
        .get(monthStart) as Promise<{ net: number }>,
    ]);

  return {
    today,
    totalRooms: Number(rooms?.total || 0),
    occupiedRooms: Number(rooms?.occupied || 0),
    blockedRooms: Number(rooms?.blocked || 0),
    inHouse: Number(inHouse?.c || 0),
    pendingRes,
    arrivals,
    departures,
    dirtyRooms,
    unpaid,
    openEvents,
    openInquiries: Number(openInq?.c || 0),
    monthlyNetRevenue: Math.max(0, Number(revenue?.net || 0)),
  };
}

adminCopilotRouter.post('/', requirePermission('dashboard.view'), async (req, res) => {
  const prompt = String(req.body?.message || '').trim().slice(0, 800);
  if (!prompt) {
    res.status(400).json({ error: 'Question requise.' });
    return;
  }

  const snap = await gatherExecutiveSnapshot();
  const settings = await getHotelSettings();
  const lower = prompt.toLowerCase();
  const occPct = snap.totalRooms > 0 ? Math.round((snap.occupiedRooms / snap.totalRooms) * 100) : 0;

  let reply = '';
  let suggestedModule: string | null = null;

  if (/ménage|propre|dirty|housekeeping|gouvernante|maintenance|bloqué/.test(lower)) {
    suggestedModule = 'housekeeping';
    if (snap.dirtyRooms.length === 0 && snap.blockedRooms === 0) {
      reply = `Toutes les **${snap.totalRooms} chambres** sont actuellement propres et opérationnelles. Aucune chambre n’est bloquée en maintenance.`;
    } else {
      const list = snap.dirtyRooms.map((r) => `Ch. ${r.room_number} (${r.housekeeping_status})`).join(', ');
      reply = `État gouvernante au **${snap.today}** :\n\n- **Chambres à traiter (${snap.dirtyRooms.length}) :** ${list || 'Aucune'}\n- **Chambres en maintenance / bloquées :** ${snap.blockedRooms}\n\nVous pouvez ouvrir le module Gouvernante pour valider la remise en état.`;
    }
  } else if (/événement|event|conférence|séminaire|réception|banquet/.test(lower)) {
    suggestedModule = 'dining_events';
    if (snap.openEvents.length === 0) {
      reply = `Aucune nouvelle demande d’événement en attente d’étude aujourd’hui.`;
    } else {
      const lines = snap.openEvents.map(
        (e) => `- **${e.reference}** · ${e.contact_name} — ${e.event_type} (${e.event_date || 'date à définir'}, ~${e.estimated_guests} pers.)`
      );
      reply = `**${snap.openEvents.length} dossier(s) événementiel(s)** en cours d’étude :\n\n${lines.join('\n')}`;
    }
  } else if (/finance|recette|revenu|impayé|paiement|solde|caisse/.test(lower)) {
    suggestedModule = 'finance';
    const unpaidLines =
      snap.unpaid.length > 0
        ? snap.unpaid
            .map((u) => `- **${u.reference}** (${u.full_name}) : reste **${Math.round(u.balance).toLocaleString('fr-FR')} ${settings.currency}**`)
            .join('\n')
        : 'Aucun solde impayé sur les dossiers confirmés ou en cours.';
    reply = `Point financier du mois en cours :\n\n- **Recettes nettes encaissées :** **${Math.round(snap.monthlyNetRevenue).toLocaleString('fr-FR')} ${settings.currency}**\n\n**Dossiers avec solde ouvert :**\n${unpaidLines}`;
  } else if (/attente|pending|réservation|arrivée|départ|frontdesk/.test(lower)) {
    suggestedModule = 'reservations';
    const pLines =
      snap.pendingRes.length > 0
        ? snap.pendingRes
            .map((p) => `- **${p.reference}** · ${p.full_name} — ${p.name_fr} (${p.check_in} → ${p.check_out})`)
            .join('\n')
        : 'Aucune réservation en attente de confirmation.';
    reply = `Mouvements & réservations au **${snap.today}** :\n\n- **Arrivées du jour :** ${snap.arrivals.length}\n- **Départs du jour :** ${snap.departures.length}\n- **Clients en chambre :** ${snap.inHouse}\n\n**En attente de validation (${snap.pendingRes.length}) :**\n${pLines}`;
  } else {
    suggestedModule = 'dashboard';
    reply = [
      `**Briefing Exécutif — Hôtel Césarée (${snap.today})**`,
      '',
      `- **Occupation actuelle :** ${occPct}% (${snap.occupiedRooms} / ${snap.totalRooms} chambres · ${snap.blockedRooms} bloquée(s))`,
      `- **Réception :** ${snap.arrivals.length} arrivée(s) · ${snap.departures.length} départ(s) · ${snap.pendingRes.length} réservation(s) en attente`,
      `- **Gouvernante :** ${snap.dirtyRooms.length} chambre(s) à nettoyer / inspecter`,
      `- **Commercial :** ${snap.openEvents.length} demande(s) d’événement · ${snap.openInquiries} message(s) client non lu(s)`,
      `- **Recettes nettes (mois) :** **${Math.round(snap.monthlyNetRevenue).toLocaleString('fr-FR')} ${settings.currency}**`,
    ].join('\n');
  }

  res.json({
    ok: true,
    reply,
    suggestedModule,
    snapshot: {
      occupancyPercent: occPct,
      pendingCount: snap.pendingRes.length,
      dirtyRoomsCount: snap.dirtyRooms.length,
      openEventsCount: snap.openEvents.length,
    },
  });
});
