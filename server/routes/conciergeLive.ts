import type express from 'express';
import { GoogleGenAI } from '@google/genai';
import { createAsyncRouter } from '../asyncRouter.ts';
import {
  generateAiConversationId,
  getAiSettings,
  linkAiHandoverSubmission,
  type SupportedConciergeLocale,
} from '../aiSettings.ts';
import {
  buildLiveHotelKnowledgeContext,
  createConciergeHandoverTicket,
  createEmptyArtifacts,
  executeCesareeTool,
} from '../ai/cesareeTools.ts';

export const conciergeLiveRouter = createAsyncRouter();

const tokenHits = new Map<string, number[]>();
const toolHits = new Map<string, number[]>();
const handoverHits = new Map<string, number[]>();

const ALLOWED_VOICE_TOOLS = new Set([
  'search_accommodations',
  'check_availability_and_quote',
  'get_dining_and_events',
  'get_location_and_heritage',
  'get_booking_status',
  'navigate_site',
  'request_human_assistance',
]);

function cleanEnv(raw?: string): string {
  return String(raw || '').trim().replace(/^["']|["']$/g, '').trim();
}

function getClientIp(req: express.Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function checkBucket(
  store: Map<string, number[]>,
  ip: string,
  maxHits: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  if (store.size > 2000) {
    for (const [k, list] of store.entries()) {
      const valid = list.filter((ts) => ts > cutoff);
      if (valid.length === 0) store.delete(k);
      else store.set(k, valid);
    }
  }
  const recent = (store.get(ip) || []).filter((ts) => ts > cutoff);
  if (recent.length >= maxHits) {
    const retryAfterSeconds = Math.max(2, Math.ceil((recent[0] + windowMs - now) / 1000));
    store.set(ip, recent);
    return { allowed: false, retryAfterSeconds };
  }
  recent.push(now);
  store.set(ip, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

// 1. POST /api/live-token — Issues a single-use ephemeral Gemini Live token when GEMINI_API_KEY
// is configured, or falls back cleanly to browser_speech mode when voiceProvider is 'auto' / 'browser_speech'.
conciergeLiveRouter.post('/live-token', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');

  const aiSettings = await getAiSettings();
  if (!aiSettings.enabled || !aiSettings.voiceEnabled) {
    res.status(503).json({
      error: 'La conciergerie vocale est momentanément mise en pause par la direction.',
      code: 'VOICE_DISABLED',
    });
    return;
  }

  const locale: SupportedConciergeLocale =
    req.body?.locale === 'ar' || req.body?.locale === 'en' ? req.body.locale : 'fr';
  const conversationId =
    typeof req.body?.conversationId === 'string' && /^cs_ai_[a-zA-Z0-9_-]{8,48}$/.test(req.body.conversationId)
      ? req.body.conversationId
      : generateAiConversationId();

  if (aiSettings.voiceProvider === 'browser_speech') {
    res.json({
      provider: 'browser_speech',
      conversationId,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages,
    });
    return;
  }

  const ip = getClientIp(req);
  const limit = checkBucket(tokenHits, ip, 15, 60 * 60 * 1000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    res.status(429).json({
      error: 'Trop de sessions vocales demandées. Veuillez patienter avant de réessayer.',
      code: 'RATE_LIMITED',
      retryAfterSeconds: limit.retryAfterSeconds,
    });
    return;
  }

  const apiKey = cleanEnv(process.env.GEMINI_API_KEY) || cleanEnv(process.env.GOOGLE_API_KEY);
  const strictRealtime = aiSettings.voiceProvider === 'gemini_live';

  if (!apiKey || apiKey.length < 10 || apiKey.includes('REPLACE_WITH')) {
    console.warn('[cesaree-voice /api/live-token] GEMINI_API_KEY is not configured in server environment.');
    if (strictRealtime) {
      res.status(503).json({
        error: 'La conciergerie vocale en direct n’est pas encore configurée sur ce serveur.',
        code: 'MISSING_API_KEY',
        conversationId,
      });
      return;
    }
    res.json({
      provider: 'browser_speech',
      fallbackReason: 'MISSING_API_KEY',
      conversationId,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages,
    });
    return;
  }

  // Note: Ephemeral auth tokens (ai.authTokens.create) require API version v1alpha in @google/genai.
  const apiVersion = cleanEnv(process.env.GEMINI_LIVE_API_VERSION) || 'v1alpha';
  const liveModel = cleanEnv(process.env.GEMINI_LIVE_MODEL) || 'gemini-4-live';
  const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString();

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion } });
    const authToken = await ai.authTokens.create({
      config: { uses: 1, expireTime, newSessionExpireTime },
    });

    if (!authToken?.name) {
      console.warn('[cesaree-voice /api/live-token] Empty ephemeral token returned.', { apiVersion, liveModel });
      if (strictRealtime) {
        res.status(502).json({
          error: 'Impossible d’initialiser la session audio en direct.',
          code: 'TOKEN_EMPTY',
          conversationId,
        });
        return;
      }
      res.json({
        provider: 'browser_speech',
        fallbackReason: 'TOKEN_EMPTY',
        conversationId,
        speechRate: aiSettings.speechRate,
        voiceLanguages: aiSettings.voiceLanguages,
      });
      return;
    }

    const liveKnowledge = await buildLiveHotelKnowledgeContext(locale);
    const recentSummary = Array.isArray(req.body?.history)
      ? req.body.history
          .slice(-6)
          .filter((m: any) => m && typeof m.content === 'string' && m.content.trim())
          .map((m: any) => `${m.role === 'assistant' ? 'Concierge' : 'Visiteur'}: ${m.content.trim().slice(0, 240)}`)
          .join('\n')
      : '';
    const pathname =
      typeof req.body?.pathname === 'string' && req.body.pathname.startsWith('/')
        ? req.body.pathname.slice(0, 80)
        : '/';

    const preferredLangNote =
      locale === 'ar'
        ? 'Langue actuelle du site : arabe (répondez naturellement en arabe ou en darja algérienne, et adaptez-vous si le visiteur change de langue).'
        : locale === 'en'
          ? 'Current site language: English (respond naturally in English, and seamlessly switch if the guest speaks French or Arabic).'
          : 'Langue actuelle du site : français (répondez naturellement en français, et passez en arabe, darja ou anglais si le visiteur change de langue).';

    const systemInstruction = [
      'Vous êtes la Conciergerie Vocale de l’Hôtel Césarée à Cherchell, Algérie (devise officielle : « Histoire et Culture »).',
      'Parlez avec élégance, chaleur, calme et concision (2 à 3 phrases fluides par réponse, sans markdown ni listes récitées mécaniquement).',
      'Ne mentionnez jamais de fournisseur d’intelligence artificielle tiers.',
      preferredLangNote,
      `Page actuellement consultée par le visiteur : ${pathname}`,
      'Utilisez les outils disponibles pour vérifier les disponibilités en direct (`check_availability_and_quote`), présenter les chambres (`search_accommodations`), consulter le restaurant/les événements (`get_dining_and_events`), localiser Cherchell (`get_location_and_heritage`), vérifier un dossier (`get_booking_status`), guider le visiteur vers une page (`navigate_site`), ou alerter la réception (`request_human_assistance`).',
      'Ne citez que des informations vérifiées issues du contexte ou des réponses d’outils. N’inventez jamais de tarifs, horaires, capacités ou distances.',
      recentSummary ? `HISTORIQUE RÉCENT (à poursuivre naturellement) :\n${recentSummary}` : '',
      '--- DONNÉES VÉRIFIÉES EN DIRECT (HÔTEL CÉSARÉE) ---',
      liveKnowledge,
    ]
      .filter(Boolean)
      .join('\n\n');

    res.json({
      provider: 'realtime_audio',
      token: authToken.name,
      apiVersion,
      model: liveModel,
      voiceName: aiSettings.voiceName,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages,
      expiresAt: expireTime,
      conversationId,
      systemInstruction,
    });
  } catch (err: any) {
    const status = Number(err?.status || err?.code || 0);
    const reasonCode = status === 401 || status === 403 ? 'TOKEN_AUTH_FAILED' : 'TOKEN_CREATE_FAILED';
    console.warn('[cesaree-voice /api/live-token] Realtime token error:', {
      apiVersion,
      liveModel,
      status: status || 'unknown',
      code: reasonCode,
      message: err?.message || String(err),
    });

    if (strictRealtime) {
      res.status(503).json({
        error: 'Impossible de démarrer la session vocale en direct actuellement. Veuillez réessayer ou utiliser le chat.',
        code: reasonCode,
        conversationId,
      });
      return;
    }

    res.json({
      provider: 'browser_speech',
      fallbackReason: reasonCode,
      conversationId,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages,
    });
  }
});

// 2. POST /api/concierge/tool — Executes verified live hotel tools called by the realtime voice session.
conciergeLiveRouter.post('/concierge/tool', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

  const aiSettings = await getAiSettings();
  if (!aiSettings.enabled || !aiSettings.voiceEnabled) {
    res.status(503).json({ ok: false, error: 'Conciergerie vocale indisponible.' });
    return;
  }

  const name = String(req.body?.name || '').trim();
  if (!ALLOWED_VOICE_TOOLS.has(name)) {
    res.status(400).json({ ok: false, error: 'Outil non autorisé.' });
    return;
  }

  const ip = getClientIp(req);
  const limit = checkBucket(toolHits, ip, 30, 60_000);
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSeconds));
    res.status(429).json({ ok: false, error: 'Trop de requêtes. Veuillez patienter un instant.' });
    return;
  }

  const locale: SupportedConciergeLocale =
    req.body?.locale === 'ar' || req.body?.locale === 'en' ? req.body.locale : 'fr';
  const conversationId =
    typeof req.body?.conversationId === 'string' && /^cs_ai_[a-zA-Z0-9_-]{8,48}$/.test(req.body.conversationId)
      ? req.body.conversationId
      : generateAiConversationId();
  const args = req.body?.args && typeof req.body.args === 'object' ? req.body.args : {};

  if (name === 'request_human_assistance') {
    const hLimit = checkBucket(handoverHits, ip, 6, 15 * 60_000);
    if (!hLimit.allowed) {
      res.setHeader('Retry-After', String(hLimit.retryAfterSeconds));
      res.status(429).json({ ok: false, error: 'Trop de demandes envoyées à la réception.' });
      return;
    }
    const created = await createConciergeHandoverTicket({
      conversationId,
      guestName: String(args.guestName || 'Visiteur vocal'),
      email: String(args.email || ''),
      phone: String(args.phone || ''),
      topic: String(args.topic || 'Demande vocale'),
      details: String(args.details || ''),
      urgency: 'Normal',
      source: 'Voice Concierge',
      ip,
    });
    if (created.ok && created.ticketId) {
      await linkAiHandoverSubmission(conversationId, created.ticketId);
    }
    res.json({ ok: created.ok, result: created });
    return;
  }

  const artifacts = createEmptyArtifacts();
  const result = await executeCesareeTool(name, args, {
    locale,
    conversationId,
    artifacts,
    ip,
  });

  res.json({ ok: true, result, artifacts });
});
