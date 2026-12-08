import { createAsyncRouter } from '../asyncRouter.ts';
import { getDb } from '../db.ts';
import { logActivity, requirePermission } from '../auth.ts';
import { getAiEngineHealth, getAiSettings, saveAiSettings } from '../aiSettings.ts';

export const aiAdminRouter = createAsyncRouter();

aiAdminRouter.get('/overview', requirePermission('ai.view'), async (_req, res) => {
  const db = getDb();
  const [settings, convStats, openHandovers, recentConversations] = await Promise.all([
    getAiSettings(),
    db
      .prepare(
        `SELECT
          COUNT(*) as total_conversations,
          COALESCE(SUM(message_count), 0) as total_messages,
          SUM(CASE WHEN mode IN ('voice', 'hybrid') THEN 1 ELSE 0 END) as voice_sessions,
          SUM(CASE WHEN booking_initiated = 1 THEN 1 ELSE 0 END) as bookings_assisted,
          COALESCE(AVG(NULLIF(avg_response_ms, 0)), 0) as avg_ms
         FROM ai_conversations`
      )
      .get() as Promise<any>,
    db.prepare(`SELECT COUNT(*) as c FROM concierge_handovers WHERE status = 'Open'`).get() as Promise<{ c: number }>,
    db.prepare(`SELECT * FROM ai_conversations ORDER BY updated_at DESC LIMIT 30`).all(),
  ]);

  res.json({
    settings,
    health: getAiEngineHealth(),
    metrics: {
      totalConversations: Number(convStats?.total_conversations || 0),
      totalMessages: Number(convStats?.total_messages || 0),
      voiceSessions: Number(convStats?.voice_sessions || 0),
      bookingsAssisted: Number(convStats?.bookings_assisted || 0),
      avgResponseMs: Math.round(Number(convStats?.avg_ms || 0)),
      openHandovers: Number(openHandovers?.c || 0),
    },
    recentConversations,
  });
});

aiAdminRouter.put('/settings', requirePermission('ai.manage'), async (req, res) => {
  const updated = await saveAiSettings(req.body ?? {});
  await logActivity({
    user: req.user,
    action: 'AI_SETTINGS_UPDATED',
    entityType: 'ai_config',
    details: 'Configuration de la conciergerie IA mise à jour',
    ip: req.ip,
  });
  res.json({ ok: true, settings: updated });
});

aiAdminRouter.get('/faqs', requirePermission('ai.view'), async (_req, res) => {
  const db = getDb();
  const faqs = await db.prepare(`SELECT * FROM ai_faqs ORDER BY sort_order ASC, id ASC`).all();
  res.json({ faqs });
});

aiAdminRouter.post('/faqs', requirePermission('ai.manage'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  if (!b.question_fr || !b.answer_fr) {
    res.status(400).json({ error: 'Question et réponse (FR) requises.' });
    return;
  }
  const info = await db
    .prepare(
      `INSERT INTO ai_faqs (category, question_fr, question_en, question_ar, answer_fr, answer_en, answer_ar, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    )
    .run(
      String(b.category || 'Général'),
      String(b.question_fr),
      String(b.question_en || b.question_fr),
      String(b.question_ar || b.question_fr),
      String(b.answer_fr),
      String(b.answer_en || b.answer_fr),
      String(b.answer_ar || b.answer_fr),
      Number(b.sort_order || 10)
    );
  res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
});

aiAdminRouter.delete('/faqs/:id', requirePermission('ai.manage'), async (req, res) => {
  const db = getDb();
  await db.prepare(`DELETE FROM ai_faqs WHERE id = ?`).run(Number(req.params.id));
  res.json({ ok: true });
});

aiAdminRouter.get('/conversations/:id', requirePermission('ai.view'), async (req, res) => {
  const db = getDb();
  const messages = await db
    .prepare(`SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY id ASC`)
    .all(String(req.params.id));
  res.json({ messages });
});

aiAdminRouter.get('/handovers', requirePermission('ai.view'), async (_req, res) => {
  const db = getDb();
  const handovers = await db.prepare(`SELECT * FROM concierge_handovers ORDER BY created_at DESC LIMIT 80`).all();
  res.json({ handovers });
});

aiAdminRouter.patch('/handovers/:id', requirePermission('ai.manage'), async (req, res) => {
  const db = getDb();
  const b = req.body ?? {};
  await db
    .prepare(
      `UPDATE concierge_handovers SET status = COALESCE(?, status), staff_notes = COALESCE(?, staff_notes), updated_at = datetime('now') WHERE id = ?`
    )
    .run(b.status ?? null, b.staff_notes ?? null, Number(req.params.id));
  res.json({ ok: true });
});
