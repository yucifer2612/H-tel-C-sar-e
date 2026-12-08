import { GoogleGenAI } from '@google/genai';
import { createAsyncRouter } from '../asyncRouter.ts';
import {
  generateAiConversationId,
  getAiSettings,
  type SupportedConciergeLocale,
} from '../aiSettings.ts';
import { buildLiveHotelKnowledgeContext } from '../ai/cesareeTools.ts';

export const conciergeLiveRouter = createAsyncRouter();

// Issues an ephemeral realtime voice token when GEMINI_API_KEY is configured,
// or cleanly selects operational browser_speech mode connected to our grounded hotel engine.
conciergeLiveRouter.post('/live-token', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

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

  const apiKey = String(process.env.GEMINI_API_KEY || '').trim().replace(/^["']|["']$/g, '').trim();

  if (aiSettings.voiceProvider === 'browser_speech' || !apiKey || apiKey.length < 10) {
    res.json({
      provider: 'browser_speech',
      conversationId,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages,
    });
    return;
  }

  const apiVersion = String(process.env.GEMINI_LIVE_API_VERSION || 'v1alpha').trim();
  const liveModel = String(process.env.GEMINI_LIVE_MODEL || 'gemini-2.0-flash-live-001').trim();
  const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString();

  try {
    const ai = new GoogleGenAI({ apiKey, httpOptions: { apiVersion } });
    const authToken = await ai.authTokens.create({
      config: { uses: 1, expireTime, newSessionExpireTime },
    });

    if (!authToken?.name) {
      res.json({
        provider: 'browser_speech',
        conversationId,
        speechRate: aiSettings.speechRate,
        voiceLanguages: aiSettings.voiceLanguages,
      });
      return;
    }

    const liveKnowledge = await buildLiveHotelKnowledgeContext(locale);
    const systemInstruction = [
      'Vous êtes la Conciergerie Vocale de l’Hôtel Césarée à Cherchell, Algérie (Histoire et Culture).',
      'Parlez avec élégance, calme et concision en français, arabe ou anglais selon le visiteur.',
      'Ne citez que des informations vérifiées issues du contexte ci-dessous.',
      liveKnowledge,
    ].join('\n\n');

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
    console.warn('[cesaree-voice] Realtime token unavailable, using browser speech mode:', err?.message || err);
    res.json({
      provider: 'browser_speech',
      conversationId,
      speechRate: aiSettings.speechRate,
      voiceLanguages: aiSettings.voiceLanguages,
    });
  }
});
