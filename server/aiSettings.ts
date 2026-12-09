import crypto from 'node:crypto';
import { getDb, type DbExecutor } from './db.ts';

export type SupportedConciergeLocale = 'fr' | 'en' | 'ar';
export type VoiceProviderMode = 'auto' | 'gemini_live' | 'browser_speech';
export type VoicePersonaName = 'Aoede' | 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface LocalizedGreeting {
  title: string;
  subtitle: string;
}

export interface AiConciergeSettings {
  enabled: boolean;
  voiceEnabled: boolean;
  supportedLanguages: SupportedConciergeLocale[];
  voiceLanguages: SupportedConciergeLocale[];
  voiceProvider: VoiceProviderMode;
  voiceName: VoicePersonaName;
  speechRate: number;
  systemInstructions: string;
  knowledgeNotes: string;
  greetings: Record<SupportedConciergeLocale, LocalizedGreeting>;
  suggestedQuestions: Record<SupportedConciergeLocale, string[]>;
  handoverEnabled: boolean;
  handoverEmail: string;
  rateLimitPerMinute: number;
  rateLimitPerHour: number;
  maxConversationMessages: number;
}

export interface AiEngineHealth {
  deepseekConfigured: boolean;
  deepseekModel: string;
  geminiLiveConfigured: boolean;
  geminiLiveModel: string;
  geminiLiveApiVersion: string;
}

export const DEFAULT_AI_CONCIERGE_SETTINGS: AiConciergeSettings = {
  enabled: true,
  voiceEnabled: true,
  supportedLanguages: ['fr', 'en', 'ar'],
  voiceLanguages: ['fr', 'en', 'ar'],
  voiceProvider: 'auto',
  voiceName: 'Aoede',
  speechRate: 1.0,
  systemInstructions: [
    'Vous représentez la Conciergerie de l’Hôtel Césarée à Cherchell, Algérie (devise : Histoire et Culture).',
    'Répondez avec élégance, sobriété et précision dans la langue du visiteur (français, arabe ou anglais).',
    'Appuyez-vous exclusivement sur les données en direct de l’hôtel. N’inventez jamais de tarifs non confirmés, de menus, d’horaires non validés, de distances ou d’événements historiques fictifs.',
    'Pour toute réservation, vérifiez la disponibilité en direct et rappelez que le règlement s’effectue à la réception sauf disposition contraire.',
  ].join('\n'),
  knowledgeNotes: [
    'Établissement : Hôtel Césarée, Rue Abdelhak Noufi, centre-ville de Cherchell (Wilaya de Tipasa, Algérie), 36.6064° N, 2.1876° E.',
    'Patrimoine : Édifice historique ancré dans la mémoire architecturale de Cherchell (antique Césarée de Maurétanie, héritage du début du XXe siècle, vers 1910), entièrement rénové et rouvert en septembre 2024.',
    'Hébergement : Chambres Balcon Vue Phare & Mer, Chambres Doubles Classiques, Chambres Twin Confort et Chambres Familiales Triples (inventaire et tarifs gérés en direct dans le PMS).',
    'Restauration & Événements : Le Restaurant Césarée (salle en marbre blanc et assises ocre), Le Café & Salon de Thé, ainsi qu’un espace configurable pour conférences, réunions et réceptions privées.',
    'Sites à proximité : Place des Martyrs (Place Romaine), Musée Public National de Cherchell, Phare et Port de Cherchell, Théâtre Romain et Thermes de l’Ouest.',
  ].join('\n'),
  greetings: {
    fr: {
      title: 'Conciergerie Hôtel Césarée',
      subtitle: 'Votre interlocuteur privilégié pour les chambres, disponibilités, la table, les événements et la découverte de Cherchell.',
    },
    en: {
      title: 'Hôtel Césarée Concierge',
      subtitle: 'Your dedicated assistant for accommodations, live availability, dining, private events, and exploring historic Cherchell.',
    },
    ar: {
      title: 'كونسيرج فندق سيزاري',
      subtitle: 'مساعدكم الشخصي للاستعلام عن الغرف والتوفر الفوري والمطعم والفعاليات واكتشاف شرشال التاريخية.',
    },
  },
  suggestedQuestions: {
    fr: [
      'Quelles catégories de chambres propose l’Hôtel Césarée ?',
      'Vérifier les disponibilités pour ce week-end',
      'Parlez-moi de l’histoire de l’hôtel et de Cherchell',
      'Organiser une réunion ou un événement à l’hôtel',
    ],
    en: [
      'Which room categories are offered at Hôtel Césarée?',
      'Check live availability for this weekend',
      'Tell me about the hotel’s heritage and historic Cherchell',
      'Inquire about hosting a meeting or private event',
    ],
    ar: [
      'ما هي فئات الغرف المتوفرة في فندق سيزاري؟',
      'التحقق من التوفر الفوري لعطلة نهاية الأسبوع',
      'حدثني عن تاريخ الفندق ومعالم شرشال الأثرية',
      'الاستفسار عن تنظيم اجتماع أو فعالية في الفندق',
    ],
  },
  handoverEnabled: true,
  handoverEmail: '',
  rateLimitPerMinute: 20,
  rateLimitPerHour: 150,
  maxConversationMessages: 40,
};

const VALID_LOCALES: SupportedConciergeLocale[] = ['fr', 'en', 'ar'];
const VALID_VOICES: VoicePersonaName[] = ['Aoede', 'Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
const VALID_PROVIDERS: VoiceProviderMode[] = ['auto', 'gemini_live', 'browser_speech'];

function sanitizeLocaleArray(
  input: unknown,
  fallback: SupportedConciergeLocale[]
): SupportedConciergeLocale[] {
  if (!Array.isArray(input)) return fallback;
  const cleaned = input.filter((l): l is SupportedConciergeLocale =>
    VALID_LOCALES.includes(l as SupportedConciergeLocale)
  );
  return cleaned.length > 0 ? Array.from(new Set(cleaned)) : fallback;
}

function sanitizeQuestions(input: unknown, fallback: string[]): string[] {
  if (!Array.isArray(input)) return fallback;
  const cleaned = input
    .map((q) => String(q || '').trim().slice(0, 140))
    .filter((q) => q.length >= 4)
    .slice(0, 6);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function normalizeAiSettings(
  raw: Partial<AiConciergeSettings> | null | undefined
): AiConciergeSettings {
  const input = raw ?? {};
  const rate = Number(input.speechRate);
  const clampedSpeechRate = Number.isFinite(rate)
    ? Math.round(Math.min(1.3, Math.max(0.8, rate)) * 100) / 100
    : DEFAULT_AI_CONCIERGE_SETTINGS.speechRate;

  const voiceProvider = VALID_PROVIDERS.includes(input.voiceProvider as VoiceProviderMode)
    ? (input.voiceProvider as VoiceProviderMode)
    : DEFAULT_AI_CONCIERGE_SETTINGS.voiceProvider;

  const voiceName = VALID_VOICES.includes(input.voiceName as VoicePersonaName)
    ? (input.voiceName as VoicePersonaName)
    : DEFAULT_AI_CONCIERGE_SETTINGS.voiceName;

  return {
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : DEFAULT_AI_CONCIERGE_SETTINGS.enabled,
    voiceEnabled:
      input.voiceEnabled !== undefined
        ? Boolean(input.voiceEnabled)
        : DEFAULT_AI_CONCIERGE_SETTINGS.voiceEnabled,
    supportedLanguages: sanitizeLocaleArray(
      input.supportedLanguages,
      DEFAULT_AI_CONCIERGE_SETTINGS.supportedLanguages
    ),
    voiceLanguages: sanitizeLocaleArray(
      input.voiceLanguages,
      DEFAULT_AI_CONCIERGE_SETTINGS.voiceLanguages
    ),
    voiceProvider,
    voiceName,
    speechRate: clampedSpeechRate,
    systemInstructions:
      typeof input.systemInstructions === 'string' && input.systemInstructions.trim()
        ? input.systemInstructions.trim().slice(0, 4000)
        : DEFAULT_AI_CONCIERGE_SETTINGS.systemInstructions,
    knowledgeNotes:
      typeof input.knowledgeNotes === 'string' && input.knowledgeNotes.trim()
        ? input.knowledgeNotes.trim().slice(0, 6000)
        : DEFAULT_AI_CONCIERGE_SETTINGS.knowledgeNotes,
    greetings: {
      fr: {
        title: String(input.greetings?.fr?.title || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.fr.title).slice(0, 100),
        subtitle: String(
          input.greetings?.fr?.subtitle || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.fr.subtitle
        ).slice(0, 240),
      },
      en: {
        title: String(input.greetings?.en?.title || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.en.title).slice(0, 100),
        subtitle: String(
          input.greetings?.en?.subtitle || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.en.subtitle
        ).slice(0, 240),
      },
      ar: {
        title: String(input.greetings?.ar?.title || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.ar.title).slice(0, 100),
        subtitle: String(
          input.greetings?.ar?.subtitle || DEFAULT_AI_CONCIERGE_SETTINGS.greetings.ar.subtitle
        ).slice(0, 240),
      },
    },
    suggestedQuestions: {
      fr: sanitizeQuestions(
        input.suggestedQuestions?.fr,
        DEFAULT_AI_CONCIERGE_SETTINGS.suggestedQuestions.fr
      ),
      en: sanitizeQuestions(
        input.suggestedQuestions?.en,
        DEFAULT_AI_CONCIERGE_SETTINGS.suggestedQuestions.en
      ),
      ar: sanitizeQuestions(
        input.suggestedQuestions?.ar,
        DEFAULT_AI_CONCIERGE_SETTINGS.suggestedQuestions.ar
      ),
    },
    handoverEnabled:
      input.handoverEnabled !== undefined
        ? Boolean(input.handoverEnabled)
        : DEFAULT_AI_CONCIERGE_SETTINGS.handoverEnabled,
    handoverEmail: String(input.handoverEmail || '').trim().slice(0, 160),
    rateLimitPerMinute: Math.min(
      60,
      Math.max(4, Math.round(Number(input.rateLimitPerMinute) || DEFAULT_AI_CONCIERGE_SETTINGS.rateLimitPerMinute))
    ),
    rateLimitPerHour: Math.min(
      500,
      Math.max(20, Math.round(Number(input.rateLimitPerHour) || DEFAULT_AI_CONCIERGE_SETTINGS.rateLimitPerHour))
    ),
    maxConversationMessages: Math.min(
      80,
      Math.max(10, Math.round(Number(input.maxConversationMessages) || DEFAULT_AI_CONCIERGE_SETTINGS.maxConversationMessages))
    ),
  };
}

export async function getAiSettings(exec: DbExecutor = getDb()): Promise<AiConciergeSettings> {
  const row = (await exec
    .prepare(`SELECT value_json FROM hotel_settings WHERE key = 'ai_config'`)
    .get()) as { value_json: string } | undefined;

  if (!row) return DEFAULT_AI_CONCIERGE_SETTINGS;
  try {
    return normalizeAiSettings(JSON.parse(row.value_json));
  } catch {
    return DEFAULT_AI_CONCIERGE_SETTINGS;
  }
}

export async function saveAiSettings(
  patch: Partial<AiConciergeSettings>,
  exec: DbExecutor = getDb()
): Promise<AiConciergeSettings> {
  const current = await getAiSettings(exec);
  const merged = normalizeAiSettings({
    ...current,
    ...patch,
    greetings: {
      fr: { ...current.greetings.fr, ...(patch.greetings?.fr || {}) },
      en: { ...current.greetings.en, ...(patch.greetings?.en || {}) },
      ar: { ...current.greetings.ar, ...(patch.greetings?.ar || {}) },
    },
    suggestedQuestions: {
      fr: patch.suggestedQuestions?.fr ?? current.suggestedQuestions.fr,
      en: patch.suggestedQuestions?.en ?? current.suggestedQuestions.en,
      ar: patch.suggestedQuestions?.ar ?? current.suggestedQuestions.ar,
    },
  });

  await exec
    .prepare(
      `INSERT INTO hotel_settings (key, value_json, updated_at)
       VALUES ('ai_config', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
    )
    .run(JSON.stringify(merged));

  return merged;
}

export function getAiEngineHealth(): AiEngineHealth {
  const clean = (v?: string) => String(v || '').trim().replace(/^["']|["']$/g, '').trim();
  const deepseekKey = clean(process.env.DEEPSEEK_API_KEY);
  const geminiKey = clean(process.env.GEMINI_API_KEY) || clean(process.env.GOOGLE_API_KEY);

  return {
    deepseekConfigured: deepseekKey.length > 8 && !deepseekKey.includes('REPLACE_WITH'),
    deepseekModel: clean(process.env.DEEPSEEK_MODEL) || 'deepseek-chat',
    geminiLiveConfigured: geminiKey.length > 8 && !geminiKey.includes('REPLACE_WITH'),
    geminiLiveModel: clean(process.env.GEMINI_LIVE_MODEL) || 'gemini-2.5-flash-native-audio-preview-12-2025',
    geminiLiveApiVersion: clean(process.env.GEMINI_LIVE_API_VERSION) || 'v1alpha',
  };
}

// Note: Never expose third-party AI vendor branding to hotel guests
export function buildPublicAiConfig(settings: AiConciergeSettings) {
  const health = getAiEngineHealth();
  return {
    enabled: settings.enabled,
    voiceEnabled: settings.voiceEnabled,
    supportedLanguages: settings.supportedLanguages,
    voiceLanguages: settings.voiceLanguages,
    voiceProvider: settings.voiceProvider,
    speechRate: settings.speechRate,
    greetings: settings.greetings,
    suggestedQuestions: settings.suggestedQuestions,
    handoverEnabled: settings.handoverEnabled,
    maxConversationMessages: settings.maxConversationMessages,
    liveAssistantReady: true,
    realtimeVoiceReady: health.geminiLiveConfigured,
  };
}

export function maskTranscriptPii(text: string): string {
  if (!text) return '';
  let out = String(text);

  out = out.replace(
    /\b([A-Za-z0-9._%+-])([A-Za-z0-9._%+-]*)(@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g,
    (_m, first, _rest, domain) => `${first}***${domain}`
  );
  out = out.replace(/\b(?:\d[ -]?){13,19}\b/g, '[REDACTED-NUMBER]');
  out = out.replace(/(?<!CS-\d{0,6})(?<!\d{4}-\d{2}-)(\+?\d[\d\s().-]{7,16}\d)/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 8) return match;
    if (/^\d{4}-\d{2}-\d{2}$/.test(match.trim())) return match;
    return `${digits.slice(0, 3)}••••${digits.slice(-2)}`;
  });

  return out;
}

export function generateAiConversationId(): string {
  return `cs_ai_${crypto.randomBytes(8).toString('hex')}`;
}

export function inferConversationCategory(toolsUsed: string[], message: string): string {
  if (toolsUsed.includes('check_availability_and_quote') || toolsUsed.includes('create_booking_request')) {
    return 'Réservations & Tarifs';
  }
  if (toolsUsed.includes('get_booking_status')) return 'Suivi de Réservation';
  if (toolsUsed.includes('request_human_assistance')) return 'Transfert Réception';
  if (toolsUsed.includes('search_accommodations')) return 'Chambres & Hébergement';
  if (toolsUsed.includes('get_dining_and_events')) return 'Table & Événements';
  if (toolsUsed.includes('get_location_and_heritage')) return 'Histoire & Cherchell';

  const lower = message.toLowerCase();
  if (/reserv|book|tarif|prix|disponib|availab|حجز|سعر/.test(lower)) return 'Réservations & Tarifs';
  if (/chambre|suite|room|lit|غرفة|جناح/.test(lower)) return 'Chambres & Hébergement';
  if (/restaur|café|thé|menu|diner|dining|مطعم|مقهى/.test(lower)) return 'Table & Salon de Thé';
  if (/événement|event|conférence|réunion|séminaire|مؤتمر|فعالية/.test(lower)) return 'Événements';
  if (/histoire|cherchell|musée|phare|heritage|تاريخ|شرشال/.test(lower)) return 'Histoire & Cherchell';
  return 'Général';
}

export async function recordAiInteraction(input: {
  conversationId: string;
  modality: 'text' | 'voice';
  language: SupportedConciergeLocale;
  providerMode: string;
  userMessage: string;
  assistantMessage: string;
  toolsUsed?: string[];
  responseMs?: number;
  hadError?: boolean;
  bookingReference?: string;
  handoverTicketId?: string;
}): Promise<void> {
  const db = getDb();
  const convId = String(input.conversationId || generateAiConversationId()).slice(0, 64);
  const maskedUser = maskTranscriptPii(input.userMessage).slice(0, 2000);
  const maskedAssistant = maskTranscriptPii(input.assistantMessage).slice(0, 4000);
  const tools = Array.isArray(input.toolsUsed) ? input.toolsUsed : [];
  const category = inferConversationCategory(tools, input.userMessage);
  const responseMs = Math.max(0, Math.round(Number(input.responseMs || 0)));
  const hadErrorInt = input.hadError ? 1 : 0;

  const existing = (await db
    .prepare(
      `SELECT id, mode, message_count, avg_response_ms FROM ai_conversations WHERE id = ? LIMIT 1`
    )
    .get(convId)) as any;

  if (!existing) {
    await db
      .prepare(
        `INSERT INTO ai_conversations (
          id, mode, language, status, category, provider_mode,
          booking_initiated, booking_reference, handover_requested, handover_ticket_id,
          message_count, error_count, avg_response_ms, last_user_preview
        ) VALUES (?, ?, ?, 'Active', ?, ?, ?, ?, ?, ?, 2, ?, ?, ?)`
      )
      .run(
        convId,
        input.modality,
        input.language,
        category,
        input.providerMode,
        input.bookingReference ? 1 : 0,
        input.bookingReference || '',
        input.handoverTicketId ? 1 : 0,
        input.handoverTicketId || '',
        hadErrorInt,
        responseMs,
        maskedUser.slice(0, 140)
      );
  } else {
    const nextMode = existing.mode === input.modality ? existing.mode : 'hybrid';
    const prevCount = Number(existing.message_count || 0);
    const prevAvg = Number(existing.avg_response_ms || 0);
    const turns = Math.max(1, Math.floor(prevCount / 2));
    const nextAvg =
      responseMs > 0 ? Math.round((prevAvg * turns + responseMs) / (turns + 1)) : prevAvg;

    await db
      .prepare(
        `UPDATE ai_conversations
         SET mode = ?,
             language = ?,
             category = CASE WHEN ? != 'Général' THEN ? ELSE category END,
             provider_mode = ?,
             booking_initiated = CASE WHEN ? != '' THEN 1 ELSE booking_initiated END,
             booking_reference = CASE WHEN ? != '' THEN ? ELSE booking_reference END,
             handover_requested = CASE WHEN ? != '' THEN 1 ELSE handover_requested END,
             handover_ticket_id = CASE WHEN ? != '' THEN ? ELSE handover_ticket_id END,
             message_count = message_count + 2,
             error_count = error_count + ?,
             avg_response_ms = ?,
             last_user_preview = ?,
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(
        nextMode,
        input.language,
        category,
        category,
        input.providerMode,
        input.bookingReference || '',
        input.bookingReference || '',
        input.bookingReference || '',
        input.handoverTicketId || '',
        input.handoverTicketId || '',
        input.handoverTicketId || '',
        hadErrorInt,
        nextAvg,
        maskedUser.slice(0, 140),
        convId
      );
  }

  if (maskedUser) {
    await db
      .prepare(
        `INSERT INTO ai_messages (conversation_id, role, modality, content, tools_json, response_ms, had_error)
         VALUES (?, 'user', ?, ?, '[]', 0, 0)`
      )
      .run(convId, input.modality, maskedUser);
  }

  if (maskedAssistant) {
    await db
      .prepare(
        `INSERT INTO ai_messages (conversation_id, role, modality, content, tools_json, response_ms, had_error)
         VALUES (?, 'assistant', ?, ?, ?, ?, ?)`
      )
      .run(
        convId,
        input.modality,
        maskedAssistant,
        JSON.stringify(tools),
        responseMs,
        hadErrorInt
      );
  }
}

export async function linkAiBookingSubmission(conversationId: string, bookingReference: string): Promise<void> {
  if (!conversationId || !bookingReference) return;
  const db = getDb();
  await db
    .prepare(
      `UPDATE ai_conversations
       SET booking_initiated = 1, booking_reference = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(bookingReference, conversationId);
}

export async function linkAiHandoverSubmission(conversationId: string, ticketId: string): Promise<void> {
  if (!conversationId || !ticketId) return;
  const db = getDb();
  await db
    .prepare(
      `UPDATE ai_conversations
       SET handover_requested = 1, handover_ticket_id = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(ticketId, conversationId);
}
