import type express from 'express';
import { createAsyncRouter } from '../asyncRouter.ts';
import {
  buildPublicAiConfig,
  generateAiConversationId,
  getAiEngineHealth,
  getAiSettings,
  recordAiInteraction,
  type SupportedConciergeLocale,
} from '../aiSettings.ts';
import {
  buildLiveHotelKnowledgeContext,
  CESAREE_LLM_TOOLS,
  createConciergeHandoverTicket,
  createEmptyArtifacts,
  executeCesareeTool,
  type ConciergeArtifacts,
} from '../ai/cesareeTools.ts';
import { addDays, getAlgiersToday, getHotelSettings } from '../helpers.ts';

export const aiRouter = createAsyncRouter();

const ipRateBuckets = new Map<string, number[]>();

function getClientIp(req: express.Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string, maxPerMin: number): boolean {
  const now = Date.now();
  const cutoff = now - 60_000;
  const hits = (ipRateBuckets.get(ip) || []).filter((t) => t > cutoff);
  if (hits.length >= maxPerMin) {
    ipRateBuckets.set(ip, hits);
    return false;
  }
  hits.push(now);
  ipRateBuckets.set(ip, hits);
  return true;
}

export function detectGuestLanguage(
  text: string,
  fallback: SupportedConciergeLocale
): SupportedConciergeLocale {
  const trimmed = String(text || '').trim();
  if (!trimmed) return fallback;
  if (/[\u0600-\u06FF]/.test(trimmed)) return 'ar';

  const lower = trimmed.toLowerCase();
  if (
    /[éèêëàâçùûîïôœ]/.test(lower) ||
    /\b(bonjour|bonsoir|merci|chambre|chambres|tarif|prix|disponible|réserver|restaurant|salon|thé|événement|histoire|cherchell|combien|adresse)\b/.test(lower)
  ) {
    return 'fr';
  }
  if (
    /\b(hello|hi|good morning|thanks|room|rooms|price|rates|available|availability|book|booking|restaurant|cafe|event|conference|heritage|history|where|directions)\b/.test(lower)
  ) {
    return 'en';
  }
  return fallback;
}

function writeSse(res: express.Response, event: string, data: unknown): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runCloudLlmChat(
  messages: any[],
  onDelta: (chunk: string) => void
): Promise<{ content: string; tool_calls: any[] }> {
  const apiKey = String(process.env.DEEPSEEK_API_KEY || '').trim();
  const model = String(process.env.DEEPSEEK_MODEL || 'deepseek-chat').trim();
  const baseUrl = String(process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/+$/, '');
  const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.3,
      max_tokens: 800,
      stream: true,
      tools: CESAREE_LLM_TOOLS,
      tool_choice: 'auto',
    }),
    signal: AbortSignal.timeout(28_000),
  });

  if (!response.ok || !response.body) {
    throw new Error(`LLM upstream error ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let content = '';
  const toolMap = new Map<number, { id: string; type: 'function'; function: { name: string; arguments: string } }>();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payloadStr = line.slice(5).trim();
      if (payloadStr === '[DONE]') continue;
      let parsed: any;
      try {
        parsed = JSON.parse(payloadStr);
      } catch {
        continue;
      }
      const delta = parsed?.choices?.[0]?.delta;
      if (!delta) continue;
      if (typeof delta.content === 'string' && delta.content) {
        content += delta.content;
        onDelta(delta.content);
      }
      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const idx = typeof tc.index === 'number' ? tc.index : 0;
          const cur = toolMap.get(idx) ?? {
            id: '',
            type: 'function' as const,
            function: { name: '', arguments: '' },
          };
          if (tc.id) cur.id = tc.id;
          if (tc.function?.name) cur.function.name += tc.function.name;
          if (tc.function?.arguments) cur.function.arguments += tc.function.arguments;
          toolMap.set(idx, cur);
        }
      }
    }
  }

  const tool_calls = Array.from(toolMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => v)
    .filter((v) => v.function.name);

  return { content, tool_calls };
}

// Operational grounded database-driven concierge when external LLM keys are not supplied
async function runGroundedFallbackConcierge(
  message: string,
  locale: SupportedConciergeLocale,
  conversationId: string,
  artifacts: ConciergeArtifacts,
  ip: string
): Promise<{ text: string; toolsUsed: string[] }> {
  const lower = message.toLowerCase();
  const toolsUsed: string[] = [];
  const settings = await getHotelSettings();

  // Check for booking reference lookup (CS-XXXXXX-XXXX)
  const refMatch = message.match(/\b(CS-\d{6}-\d{4})\b/i);
  if (refMatch) {
    toolsUsed.push('get_booking_status');
    const lookup = await executeCesareeTool('get_booking_status', { reference: refMatch[1] }, { locale, conversationId, artifacts, ip });
    if (lookup.ok && lookup.booking) {
      const b = lookup.booking;
      if (locale === 'ar') {
        return {
          toolsUsed,
          text: `تم العثور على حجزكم بالمرجع **${b.reference}**.\n\n- **الغرفة:** ${b.roomName.ar}\n- **التواريخ:** من ${b.checkIn} إلى ${b.checkOut} (${b.nights} ليالٍ)\n- **الحالة الحالية:** ${b.status}\n\nلأي تعديل أو استفسار إضافي، يمكنكم التواصل مباشرة مع مكتب الاستقبال.`,
        };
      }
      if (locale === 'en') {
        return {
          toolsUsed,
          text: `Your reservation **${b.reference}** has been located.\n\n- **Accommodation:** ${b.roomName.en}\n- **Dates:** ${b.checkIn} to ${b.checkOut} (${b.nights} night(s))\n- **Current status:** ${b.status}\n\nYou may also manage or cancel your request directly on the Booking page.`,
        };
      }
      return {
        toolsUsed,
        text: `Votre réservation **${b.reference}** a bien été retrouvée.\n\n- **Catégorie :** ${b.roomName.fr}\n- **Séjour :** du ${b.checkIn} au ${b.checkOut} (${b.nights} nuit(s))\n- **Statut actuel :** ${b.status}\n\nVous pouvez consulter, ajuster ou annuler votre demande depuis la page Réservation.`,
      };
    }
  }

  // Availability / weekend / booking / price intent
  if (/disponib|availab|week-end|weekend|réserv|reserv|book|tarif|prix|price|rate|حجز|توفر|سعر|ثمن|عطلة/.test(lower)) {
    const today = getAlgiersToday();
    const dateMatches = message.match(/\d{4}-\d{2}-\d{2}/g);
    const checkIn = dateMatches?.[0] && dateMatches[0] >= today ? dateMatches[0] : addDays(today, 1);
    const checkOut = dateMatches?.[1] && dateMatches[1] > checkIn ? dateMatches[1] : addDays(checkIn, 2);

    toolsUsed.push('search_accommodations', 'check_availability_and_quote');
    const [accRes, quoteRes] = await Promise.all([
      executeCesareeTool('search_accommodations', {}, { locale, conversationId, artifacts, ip }),
      executeCesareeTool('check_availability_and_quote', { checkIn, checkOut }, { locale, conversationId, artifacts, ip }),
    ]);

    const rateNoteFr = quoteRes.rateConfirmed
      ? `${Number(quoteRes.totalAmount).toLocaleString('fr-FR')} ${quoteRes.currency} TTC`
      : `${Number(quoteRes.totalAmount).toLocaleString('fr-FR')} ${quoteRes.currency} (estimation indicative, confirmée par la direction)`;

    if (locale === 'ar') {
      return {
        toolsUsed,
        text: `تحققت من التوفر الفوري في **فندق سيزاري** للفترة من **${checkIn}** إلى **${checkOut}** (${quoteRes.nights} ليالٍ).\n\nتتوفر لدينا **${accRes.rooms.length} فئات من الغرف** بما في ذلك **${quoteRes.room}** (${quoteRes.availableCount} غرفة متاحة حالياً). يتم السداد في مكتب الاستقبال عند الوصول. يمكنكم استكمال الحجز مباشرة عبر البطاقة أدناه.`,
      };
    }
    if (locale === 'en') {
      return {
        toolsUsed,
        text: `I checked live availability at **Hôtel Césarée** from **${checkIn}** to **${checkOut}** (${quoteRes.nights} nights).\n\n**${quoteRes.room}** currently shows **${quoteRes.availableCount} room(s) available**, with an indicative stay estimate of **${Number(quoteRes.totalAmount).toLocaleString('en-US')} ${quoteRes.currency}** (final tariff confirmed by hotel management; settlement on arrival at reception).\n\nSelect a room card below or open the Reservation desk to adjust dates and confirm your stay.`,
      };
    }
    return {
      toolsUsed,
      text: `J’ai vérifié la disponibilité en direct à l’**Hôtel Césarée** du **${checkIn}** au **${checkOut}** (${quoteRes.nights} nuits).\n\nLa catégorie **${quoteRes.room}** dispose actuellement de **${quoteRes.availableCount} chambre(s) disponible(s)**, pour un montant de **${rateNoteFr}**. Le règlement s’effectue à la réception lors de l’arrivée.\n\nVous pouvez comparer nos catégories ci-dessous ou ouvrir le moteur de réservation pour personnaliser vos dates.`,
    };
  }

  // Rooms & suites intent
  if (/chambre|suite|lit|balcon|room|bed|balcony|غرفة|غرف|سرير|شرفة/.test(lower)) {
    toolsUsed.push('search_accommodations');
    const res = await executeCesareeTool('search_accommodations', {}, { locale, conversationId, artifacts, ip });
    const list = res.rooms
      .map((r: any) => `- **${r.name}** (${r.beds}, jusqu’à ${r.maxGuests} pers.)`)
      .join('\n');

    if (locale === 'ar') {
      return {
        toolsUsed,
        text: `يضم **فندق سيزاري** غرفاً أُعيد تجديدها بالكامل عام 2024، وتجمع بين الطابع المعماري التاريخي والراحة المعاصرة:\n\n${res.rooms.map((r: any) => `- **${r.name}** (${r.beds})`).join('\n')}\n\nانقر على أي فئة أدناه لاستعراض الصور والتحقق من التوفر.`,
      };
    }
    if (locale === 'en') {
      return {
        toolsUsed,
        text: `**Hôtel Césarée** offers four distinct accommodation categories fully renewed in 2024:\n\n${res.rooms.map((r: any) => `- **${r.name}** — ${r.beds} (up to ${r.maxGuests} guests)`).join('\n')}\n\nExplore the live room cards below for photographs and real-time availability.`,
      };
    }
    return {
      toolsUsed,
      text: `L’**Hôtel Césarée** propose quatre catégories d’hébergement entièrement réhabilitées en 2024 :\n\n${list}\n\nDécouvrez les fiches détaillées ci-dessous ou accédez à la page Chambres pour vérifier vos dates.`,
    };
  }

  // Dining, cafe, or events intent
  if (/restaur|table|dîner|diner|déjeuner|café|thé|menu|événement|event|conférence|réunion|séminaire|banquet|dining|tea|meeting|مطعم|مقهى|شاي|مؤتمر|فعالية|اجتماع/.test(lower)) {
    toolsUsed.push('get_dining_and_events');
    await executeCesareeTool('get_dining_and_events', {}, { locale, conversationId, artifacts, ip });

    if (locale === 'ar') {
      return {
        toolsUsed,
        text: `يستقبل **فندق سيزاري** ضيوفه في **مطعم سيزاري** ذي الأرضية الرخامية والمقاعد المخملية، إضافة إلى **المقهى وصالون الشاي**، كما يوفر فضاءات قابلة للتهيئة لاستضافة الاجتماعات والمؤتمرات وحفلات الاستقبال الخاصة.\n\nتُؤكد مواعيد الخدمة والقوائم وسعة القاعات مباشرة من طرف الإدارة عبر صفحة المطعم أو صفحة الفعاليات.`,
      };
    }
    if (locale === 'en') {
      return {
        toolsUsed,
        text: `**Hôtel Césarée** welcomes guests at **Le Restaurant Césarée** (our white-marble dining hall) and **Le Café & Salon de Thé**, alongside configurable spaces for executive meetings, cultural seminars, and private receptions.\n\nOpening hours, seasonal menus, and exact event capacities are maintained directly by hotel management via our CMS — you may submit a tailored dining or event inquiry directly online.`,
      };
    }
    return {
      toolsUsed,
      text: `L’**Hôtel Césarée** réunit **Le Restaurant Césarée** (salle lumineuse en marbre blanc et velours ocre), **Le Café & Salon de Thé**, ainsi que des espaces dédiés aux **conférences, réunions et réceptions privées**.\n\nLes horaires de service, cartes saisonnières et capacités exactes sont administrés directement par la direction afin de garantir leur exactitude. Vous pouvez adresser une demande dédiée depuis nos pages Table & Café ou Événements.`,
    };
  }

  // Heritage, history, location, Cherchell intent
  if (/histoire|patrimoine|1910|2024|cherchell|musée|phare|romain|adresse|carte|où|location|map|direction|heritage|history|تاريخ|شرشال|متحف|منارة|موقع|عنوان|خريطة/.test(lower)) {
    toolsUsed.push('get_location_and_heritage');
    await executeCesareeTool('get_location_and_heritage', {}, { locale, conversationId, artifacts, ip });

    if (locale === 'ar') {
      return {
        toolsUsed,
        text: `يقع **فندق سيزاري** في **${settings.address.ar}** بقلب مدينة شرشال (قيصرية الموريطانية القديمة).\n\nيعود إرثه المعماري إلى مطلع القرن العشرين (حوالي عام 1910)، وقد أُعيد افتتاحه في **سبتمبر 2024** بعد ترميم شامل. يجاور الفندق معالم بارزة مثل الساحة الرومانية والمتحف العمومي الوطني ومنارة شرشال والمسرح الروماني.\n\nيمكنكم استكشاف الموقع التفاعلي أدناه.`,
      };
    }
    if (locale === 'en') {
      return {
        toolsUsed,
        text: `**Hôtel Césarée** stands at **${settings.address.en}** in the historic heart of Cherchell (ancient Caesarea of Mauretania).\n\nRooted in an early 20th-century architectural legacy (circa 1910), the landmark reopened in **September 2024** after a full restoration. From the hotel, guests are positioned right beside Martyrs Square (Roman Square), the National Public Museum of Cherchell, the Roman Theatre, and overlooking the Cherchell Lighthouse.\n\nInspect our interactive map below or visit the Heritage chronicle.`,
      };
    }
    return {
      toolsUsed,
      text: `L’**Hôtel Césarée** se situe **${settings.address.fr}**, au cœur historique de Cherchell — l’antique *Césarée de Maurétanie*.\n\nHéritier d’une architecture du début du XXe siècle (vers 1910), l’établissement a rouvert ses portes en **septembre 2024** après une réhabilitation complète respectueuse de sa façade à arcades. Il constitue un point de départ privilégié pour découvrir la Place Romaine, le Musée Public National de Cherchell, le Théâtre Romain, les Thermes de l’Ouest et le Phare de Cherchell.`,
    };
  }

  // General welcome / concierge guidance
  toolsUsed.push('search_accommodations');
  await executeCesareeTool('search_accommodations', {}, { locale, conversationId, artifacts, ip });

  if (locale === 'ar') {
    return {
      toolsUsed,
      text: `مرحباً بكم في **كونسيرج فندق سيزاري — شرشال**.\n\nيسعدني مساعدتكم في:\n- استكشاف **الغرف والتوفر الفوري**\n- الاستعلام عن **المطعم وصالون الشاي** أو **تنظيم الفعاليات**\n- اكتشاف **تاريخ الفندق ومعالم شرشال**\n- متابعة حجز قائم عبر المرجع (**CS-...**)\n\nكيف يمكنني مرافقة إقامتكم اليوم؟`,
    };
  }
  if (locale === 'en') {
    return {
      toolsUsed,
      text: `Welcome to the **Hôtel Césarée Concierge** in Cherchell.\n\nI can assist you with:\n- Exploring our **renovated rooms & live availability**\n- **Le Restaurant Césarée**, **Café & Salon de Thé**, and **private events**\n- Our **architectural heritage** and verified **Cherchell landmarks**\n- Checking an existing reservation by its **CS-...** reference\n\nHow may I assist your stay today?`,
    };
  }
  return {
    toolsUsed,
    text: `Bienvenue à la **Conciergerie de l’Hôtel Césarée** à Cherchell.\n\nJe peux vous accompagner pour :\n- Découvrir nos **chambres et vérifier les disponibilités en direct**\n- Vous renseigner sur **Le Restaurant Césarée**, le **Salon de Thé** et les **événements**\n- Explorer **l’histoire de la maison** et les sites culturels de **Cherchell**\n- Suivre une réservation existante grâce à votre référence (**CS-...**)\n\nComment puis-je vous aider aujourd’hui ?`,
  };
}

aiRouter.get('/health', async (_req, res) => {
  const settings = await getAiSettings();
  res.json({
    ok: true,
    enabled: settings.enabled,
    voiceEnabled: settings.voiceEnabled,
    publicConfig: buildPublicAiConfig(settings),
  });
});

aiRouter.post('/chat', async (req, res) => {
  const startedAt = Date.now();
  const settings = await getAiSettings();
  if (!settings.enabled) {
    res.status(503).json({ ok: false, error: 'La conciergerie est temporairement mise en pause.' });
    return;
  }

  const ip = getClientIp(req);
  if (!checkRateLimit(ip, settings.rateLimitPerMinute)) {
    res.status(429).json({ ok: false, error: 'Trop de messages envoyés. Veuillez patienter un instant.' });
    return;
  }

  const body = req.body ?? {};
  const rawMessage = String(body.message || '').trim().slice(0, 1200);
  if (!rawMessage) {
    res.status(400).json({ ok: false, error: 'Message vide.' });
    return;
  }

  const requestedLocale: SupportedConciergeLocale =
    body.locale === 'ar' || body.locale === 'en' ? body.locale : 'fr';
  const effectiveLocale = detectGuestLanguage(rawMessage, requestedLocale);
  const modality: 'text' | 'voice' = body.modality === 'voice' ? 'voice' : 'text';
  const wantsStream = body.stream !== false;
  const conversationId =
    typeof body.conversationId === 'string' && /^cs_ai_[a-zA-Z0-9_-]{8,48}$/.test(body.conversationId)
      ? body.conversationId
      : generateAiConversationId();

  if (wantsStream) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    writeSse(res, 'meta', { conversationId, locale: effectiveLocale });
  }

  const artifacts = createEmptyArtifacts();
  const toolsUsed: string[] = [];
  let assistantText = '';
  let providerMode = 'grounded';

  try {
    const health = getAiEngineHealth();
    if (health.deepseekConfigured) {
      providerMode = 'cloud_llm';
      const liveKnowledge = await buildLiveHotelKnowledgeContext(effectiveLocale);
      const history = Array.isArray(body.history)
        ? body.history
            .slice(-10)
            .filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
            .map((m: any) => ({ role: m.role, content: m.content.slice(0, 1000) }))
        : [];

      const messages: any[] = [
        {
          role: 'system',
          content: [
            settings.systemInstructions,
            modality === 'voice'
              ? 'MODE VOCAL : Répondez en 2 à 3 phrases naturelles et fluides, sans tableaux ni markdown lourd.'
              : 'MODE ÉCRIT : Répondez avec élégance, clarté et concision en markdown léger.',
            '--- DONNÉES VÉRIFIÉES EN DIRECT (HÔTEL CÉSARÉE) ---',
            liveKnowledge,
          ].join('\n\n'),
        },
        ...history,
        { role: 'user', content: rawMessage },
      ];

      for (let round = 0; round < 3; round++) {
        const result = await runCloudLlmChat(messages, (chunk) => {
          if (wantsStream) writeSse(res, 'delta', { text: chunk });
        });
        if (result.tool_calls.length === 0) {
          assistantText = (assistantText ? `${assistantText}\n\n${result.content}` : result.content).trim();
          break;
        }
        messages.push({ role: 'assistant', content: result.content || '', tool_calls: result.tool_calls });
        for (const tc of result.tool_calls) {
          const fnName = tc.function.name;
          toolsUsed.push(fnName);
          let parsedArgs = {};
          try {
            parsedArgs = JSON.parse(tc.function.arguments || '{}');
          } catch {
            parsedArgs = {};
          }
          const out = await executeCesareeTool(fnName, parsedArgs, {
            locale: effectiveLocale,
            conversationId,
            artifacts,
            ip,
          });
          if (wantsStream) writeSse(res, 'artifacts', artifacts);
          messages.push({
            role: 'tool',
            tool_call_id: tc.id || fnName,
            content: JSON.stringify(out),
          });
        }
      }
    } else {
      const grounded = await runGroundedFallbackConcierge(
        rawMessage,
        effectiveLocale,
        conversationId,
        artifacts,
        ip
      );
      assistantText = grounded.text;
      toolsUsed.push(...grounded.toolsUsed);

      if (wantsStream) {
        writeSse(res, 'artifacts', artifacts);
        // Stream naturally by small word chunks for refined typing speed
        const tokens = assistantText.match(/\S+\s*/g) || [assistantText];
        for (let i = 0; i < tokens.length; i += 3) {
          const piece = tokens.slice(i, i + 3).join('');
          writeSse(res, 'delta', { text: piece });
          await sleep(18);
        }
      }
    }

    const responseMs = Date.now() - startedAt;
    await recordAiInteraction({
      conversationId,
      modality,
      language: effectiveLocale,
      providerMode,
      userMessage: rawMessage,
      assistantMessage: assistantText,
      toolsUsed,
      responseMs,
    });

    if (wantsStream) {
      writeSse(res, 'done', {
        conversationId,
        locale: effectiveLocale,
        text: assistantText,
        artifacts,
      });
      res.end();
    } else {
      res.json({
        ok: true,
        conversationId,
        locale: effectiveLocale,
        text: assistantText,
        artifacts,
      });
    }
  } catch (err: any) {
    console.error('[cesaree-ai] fallback triggered after error:', err?.message || err);
    const grounded = await runGroundedFallbackConcierge(
      rawMessage,
      effectiveLocale,
      conversationId,
      artifacts,
      ip
    );
    assistantText = grounded.text;
    if (wantsStream) {
      writeSse(res, 'artifacts', artifacts);
      writeSse(res, 'delta', { text: assistantText });
      writeSse(res, 'done', {
        conversationId,
        locale: effectiveLocale,
        text: assistantText,
        artifacts,
      });
      res.end();
    } else {
      res.json({
        ok: true,
        conversationId,
        locale: effectiveLocale,
        text: assistantText,
        artifacts,
      });
    }
  }
});

aiRouter.post('/handover', async (req, res) => {
  const b = req.body ?? {};
  const result = await createConciergeHandoverTicket({
    conversationId: String(b.conversationId || ''),
    guestName: String(b.guestName || 'Visiteur'),
    email: String(b.email || ''),
    phone: String(b.phone || ''),
    topic: String(b.topic || 'Assistance Réception'),
    details: String(b.details || ''),
    urgency: String(b.urgency || 'Normal'),
    source: String(b.source || 'AI Concierge'),
    ip: getClientIp(req),
  });
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.status(201).json(result);
});

aiRouter.post('/voice-log', async (req, res) => {
  const b = req.body ?? {};
  const locale: SupportedConciergeLocale =
    b.locale === 'ar' || b.locale === 'en' ? b.locale : 'fr';
  await recordAiInteraction({
    conversationId: String(b.conversationId || generateAiConversationId()),
    modality: 'voice',
    language: locale,
    providerMode: String(b.provider || 'voice'),
    userMessage: String(b.userText || ''),
    assistantMessage: String(b.assistantText || ''),
    responseMs: Number(b.responseMs || 0),
  });
  res.json({ ok: true });
});
