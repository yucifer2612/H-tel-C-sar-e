/**
 * Hôtel Césarée — Bidirectional Realtime Voice Concierge Controller
 * Connects via single-use ephemeral server tokens (/api/live-token) to stream 16kHz PCM audio
 * upstream and play 24kHz PCM native audio downstream with barge-in and grounded live DB tools.
 * Guest-facing errors intentionally avoid third-party AI vendor branding.
 */
import {
  EndSensitivity,
  GoogleGenAI,
  Modality,
  StartSensitivity,
  ThinkingLevel,
  Type,
  type FunctionCall,
  type FunctionDeclaration,
  type FunctionResponse,
  type LiveServerMessage,
  type Session,
} from '@google/genai';
import { CesareeAudioEngine } from './cesareeAudioEngine';
import type { Locale } from '../types/hotel';

export type RealtimeVoiceStatus =
  | 'idle'
  | 'requesting'
  | 'connecting'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'muted'
  | 'error';

export type VoiceModeKind = 'realtime_audio' | 'browser_speech' | 'none';

export interface RealtimeVoiceCallbacks {
  onStatusChange: (status: RealtimeVoiceStatus) => void;
  onModeResolved: (mode: VoiceModeKind) => void;
  onConversationId: (id: string) => void;
  onAudioLevel: (rms: number) => void;
  onUserTranscript: (text: string) => void;
  onBotTranscript: (text: string) => void;
  onToolActivity: (label: string | null) => void;
  onUiActions: (actions: Array<{ type: string; path?: string; bookingDraft?: Record<string, any> }>) => void;
  onTurnCommitted: (turn: { userText: string; assistantText: string; artifacts?: any }) => void;
  onError: (message: string, diagCode?: string) => void;
  onRequestBrowserFallback: (prewarmed: {
    conversationId: string;
    speechRate: number;
    prewarmedMicPromise?: Promise<MediaStream> | null;
    micAlreadyVerified?: boolean;
  }) => void;
}

export interface RealtimeVoiceStartParams {
  locale: Locale;
  conversationId: string;
  pathname: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  speakerMuted: boolean;
  prewarmedMicPromise?: Promise<MediaStream> | null;
  prewarmedInputCtx?: AudioContext | null;
  prewarmedOutputCtx?: AudioContext | null;
}

const CESAREE_VOICE_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'search_accommodations',
    description: 'List active Hôtel Césarée room categories with live operational availability and rates.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        guests: { type: Type.NUMBER, description: 'Optional minimum guest capacity.' },
      },
    },
  },
  {
    name: 'check_availability_and_quote',
    description: 'Check live room availability and compute an indicative or confirmed quote in DZD for specific dates.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        roomSlug: { type: Type.STRING, description: 'Optional room category slug.' },
        checkIn: { type: Type.STRING, description: 'Check-in ISO date YYYY-MM-DD.' },
        checkOut: { type: Type.STRING, description: 'Check-out ISO date YYYY-MM-DD.' },
        promoCode: { type: Type.STRING, description: 'Optional promotion code.' },
      },
      required: ['checkIn', 'checkOut'],
    },
  },
  {
    name: 'get_dining_and_events',
    description: 'Retrieve verified Restaurant, Café / Salon de Thé, and Events / Conferences details.',
  },
  {
    name: 'get_location_and_heritage',
    description: 'Retrieve verified Cherchell coordinates, address, landmarks, and architectural heritage facts.',
  },
  {
    name: 'get_booking_status',
    description: 'Look up an existing reservation status by its CS-* reference.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        reference: { type: Type.STRING, description: 'Reservation reference, e.g. CS-261208-1234.' },
      },
      required: ['reference'],
    },
  },
  {
    name: 'navigate_site',
    description: 'Navigate the visitor browser to a page on Hôtel Césarée (/heritage, /rooms, /dining, /events, /gallery, /booking, /contact, /policies).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Target page route starting with /.' },
      },
      required: ['path'],
    },
  },
  {
    name: 'request_human_assistance',
    description: 'Create a handover ticket notifying Hôtel Césarée reception to contact the guest.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        guestName: { type: Type.STRING, description: 'Guest full name.' },
        phone: { type: Type.STRING, description: 'Guest phone number.' },
        email: { type: Type.STRING, description: 'Guest email address.' },
        topic: { type: Type.STRING, description: 'Short subject summary.' },
        details: { type: Type.STRING, description: 'Details of the guest request.' },
      },
      required: ['details'],
    },
  },
];

function toolActivityLabel(name: string, locale: Locale): string {
  if (locale === 'ar') {
    if (name === 'check_availability_and_quote') return 'جاري التحقق من التوفر والأسعار…';
    if (name === 'search_accommodations') return 'جاري استعراض فئات الغرف…';
    if (name === 'get_dining_and_events') return 'جاري مراجعة المطعم والفعاليات…';
    if (name === 'get_location_and_heritage') return 'جاري تحميل معالم شرشال…';
    if (name === 'get_booking_status') return 'جاري البحث عن الحجز…';
    if (name === 'request_human_assistance') return 'جاري التواصل مع مكتب الاستقبال…';
    return 'جاري فتح الصفحة المطلوبة…';
  }
  if (locale === 'en') {
    if (name === 'check_availability_and_quote') return 'Checking live availability & rates…';
    if (name === 'search_accommodations') return 'Loading room categories…';
    if (name === 'get_dining_and_events') return 'Checking dining & events…';
    if (name === 'get_location_and_heritage') return 'Loading Cherchell heritage info…';
    if (name === 'get_booking_status') return 'Looking up reservation…';
    if (name === 'request_human_assistance') return 'Notifying reception…';
    return 'Opening page…';
  }
  if (name === 'check_availability_and_quote') return 'Vérification des disponibilités…';
  if (name === 'search_accommodations') return 'Consultation des chambres…';
  if (name === 'get_dining_and_events') return 'Consultation table & événements…';
  if (name === 'get_location_and_heritage') return 'Chargement des repères de Cherchell…';
  if (name === 'get_booking_status') return 'Recherche du dossier…';
  if (name === 'request_human_assistance') return 'Transmission à la réception…';
  return 'Ouverture de la page…';
}

function localizedMessage(
  locale: Locale,
  key: 'mic_denied' | 'mic_unavailable' | 'mic_timeout' | 'disabled' | 'rate_limited' | 'timeout' | 'unavailable' | 'network'
): string {
  const dict: Record<Locale, Record<typeof key, string>> = {
    fr: {
      mic_denied: 'Accès au microphone refusé. Autorisez le microphone dans les réglages du navigateur puis réessayez, ou continuez par écrit.',
      mic_unavailable: 'Aucun microphone actif n’a été détecté sur cet appareil.',
      mic_timeout: 'L’autorisation du microphone a expiré. Appuyez sur Réessayer et acceptez l’accès.',
      disabled: 'La conciergerie vocale est momentanément mise en pause par la direction.',
      rate_limited: 'Trop de sessions vocales ont été lancées récemment. Veuillez patienter un instant.',
      timeout: 'La connexion audio en direct n’a pas pu s’établir à temps. Veuillez réessayer ou utiliser le chat.',
      unavailable: 'La conciergerie vocale en direct est momentanément indisponible. Vous pouvez continuer par écrit.',
      network: 'La connexion vocale en direct a été interrompue. Appuyez sur Réessayer.',
    },
    en: {
      mic_denied: 'Microphone access was denied. Enable it in browser settings and retry, or continue in Chat.',
      mic_unavailable: 'No active microphone was detected on this device.',
      mic_timeout: 'Microphone permission timed out. Tap Retry and allow access.',
      disabled: 'The voice concierge is currently paused by hotel management.',
      rate_limited: 'Too many voice sessions were requested recently. Please wait a moment.',
      timeout: 'The live audio session could not connect in time. Please retry or continue in Chat.',
      unavailable: 'Live voice service is temporarily unavailable. You may continue in Chat.',
      network: 'The live voice connection was interrupted. Please tap Retry.',
    },
    ar: {
      mic_denied: 'تم رفض إذن الميكروفون. فعّله من إعدادات المتصفح ثم أعد المحاولة، أو تابع كتابياً.',
      mic_unavailable: 'لم يتم العثور على ميكروفون متصل بهذا الجهاز.',
      mic_timeout: 'انتهت مهلة إذن الميكروفون. اضغط على إعادة المحاولة ووافق على الإذن.',
      disabled: 'خدمة الكونسيرج الصوتي متوقفة مؤقتاً من طرف الإدارة.',
      rate_limited: 'تم طلب عدد كبير من المكالمات الصوتية مؤخراً. يرجى الانتظار قليلاً.',
      timeout: 'تعذر إنشاء الاتصال الصوتي المباشر في الوقت المناسب. يرجى إعادة المحاولة أو المتابعة كتابياً.',
      unavailable: 'الخدمة الصوتية المباشرة غير متاحة مؤقتاً. يمكنكم المتابعة عبر المحادثة النصية.',
      network: 'انقطع الاتصال الصوتي المباشر. اضغط على إعادة المحاولة.',
    },
  };
  return dict[locale][key];
}

function releasePrewarmed(params: Pick<RealtimeVoiceStartParams, 'prewarmedMicPromise' | 'prewarmedInputCtx' | 'prewarmedOutputCtx'>): void {
  if (params.prewarmedMicPromise) {
    void params.prewarmedMicPromise.then(
      (stream) => stream.getTracks().forEach((tr) => tr.stop()),
      () => {}
    );
  }
  if (params.prewarmedInputCtx && params.prewarmedInputCtx.state !== 'closed') {
    void params.prewarmedInputCtx.close().catch(() => {});
  }
  if (params.prewarmedOutputCtx && params.prewarmedOutputCtx.state !== 'closed') {
    void params.prewarmedOutputCtx.close().catch(() => {});
  }
}

export class CesareeRealtimeVoiceController {
  private callbacks: RealtimeVoiceCallbacks;
  private attemptId = 0;
  private closed = false;
  private locale: Locale = 'fr';
  private conversationId = '';
  private speechRate = 1.0;
  private micMuted = false;
  private speakerMuted = false;
  private isModelSpeaking = false;
  private setupComplete = false;
  private tokenAbort: AbortController | null = null;
  private handshakeTimer: number | null = null;
  private session: Session | null = null;
  private audioEngine: CesareeAudioEngine | null = null;
  private userTranscriptBuf = '';
  private botTranscriptBuf = '';
  private lastArtifacts: any = undefined;
  private cancelledToolIds = new Set<string>();

  constructor(callbacks: RealtimeVoiceCallbacks) {
    this.callbacks = callbacks;
  }

  private isStale(id: number): boolean {
    return this.closed || id !== this.attemptId;
  }

  async start(params: RealtimeVoiceStartParams): Promise<void> {
    this.stop();
    const id = ++this.attemptId;
    this.closed = false;
    this.locale = params.locale;
    this.conversationId = params.conversationId;
    this.micMuted = false;
    this.speakerMuted = params.speakerMuted;
    this.isModelSpeaking = false;
    this.setupComplete = false;
    this.userTranscriptBuf = '';
    this.botTranscriptBuf = '';
    this.lastArtifacts = undefined;
    this.cancelledToolIds.clear();

    if (params.prewarmedMicPromise) {
      void params.prewarmedMicPromise.catch(() => {});
    }

    this.callbacks.onStatusChange('connecting');

    let tokenResp: any = {};
    let httpOk = false;
    let httpStatus = 0;
    let timedOut = false;

    const abortCtrl = new AbortController();
    this.tokenAbort = abortCtrl;
    const timer = window.setTimeout(() => {
      timedOut = true;
      abortCtrl.abort();
    }, 9_000);

    try {
      const res = await fetch('/api/live-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortCtrl.signal,
        body: JSON.stringify({
          locale: this.locale,
          conversationId: this.conversationId || undefined,
          pathname: params.pathname,
          history: params.history.slice(-6),
        }),
      });
      httpOk = res.ok;
      httpStatus = res.status;
      tokenResp = await res.json().catch(() => ({}));
    } catch (err) {
      console.warn('[cesaree-voice] /api/live-token network error:', err);
      tokenResp = {};
    } finally {
      window.clearTimeout(timer);
      if (this.tokenAbort === abortCtrl) this.tokenAbort = null;
    }

    if (this.isStale(id)) {
      releasePrewarmed(params);
      return;
    }

    if (timedOut) {
      releasePrewarmed(params);
      this.fail(localizedMessage(this.locale, 'timeout'), 'TOK-TIMEOUT');
      return;
    }

    if (tokenResp.conversationId) {
      this.conversationId = String(tokenResp.conversationId);
      this.callbacks.onConversationId(this.conversationId);
    }
    if (tokenResp.speechRate) {
      this.speechRate = Number(tokenResp.speechRate) || 1.0;
    }

    if (tokenResp.code === 'VOICE_DISABLED') {
      releasePrewarmed(params);
      this.fail(tokenResp.error || localizedMessage(this.locale, 'disabled'));
      return;
    }

    if (httpStatus === 429 || tokenResp.code === 'RATE_LIMITED') {
      releasePrewarmed(params);
      this.fail(localizedMessage(this.locale, 'rate_limited'));
      return;
    }

    if (httpOk && tokenResp.provider === 'browser_speech') {
      if (tokenResp.fallbackReason) {
        console.warn('[cesaree-voice] Using browser speech mode. Server reason:', tokenResp.fallbackReason);
      }
      releasePrewarmed({
        prewarmedInputCtx: params.prewarmedInputCtx,
        prewarmedOutputCtx: params.prewarmedOutputCtx,
      });
      this.callbacks.onModeResolved('browser_speech');
      this.callbacks.onRequestBrowserFallback({
        conversationId: this.conversationId,
        speechRate: this.speechRate,
        prewarmedMicPromise: params.prewarmedMicPromise,
      });
      return;
    }

    if (!httpOk || tokenResp.provider !== 'realtime_audio' || !tokenResp.token) {
      console.warn('[cesaree-voice] Live token unavailable:', { httpStatus, code: tokenResp.code });
      releasePrewarmed(params);
      const tokCode = tokenResp.code ? `TOK-${String(tokenResp.code)}` : `TOK-${httpStatus || 'ERR'}`;
      this.fail(localizedMessage(this.locale, 'unavailable'), tokCode);
      return;
    }

    // Start 16kHz mic capture & 24kHz audio playback contexts
    this.callbacks.onStatusChange('requesting');
    const engine = new CesareeAudioEngine({
      onPcmChunk: (b64, rms) => {
        if (this.isStale(id) || this.micMuted || !this.session || !this.setupComplete) return;
        if (!this.isModelSpeaking) this.callbacks.onAudioLevel(Math.min(1, rms * 5));
        try {
          this.session.sendRealtimeInput({
            audio: { data: b64, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch {
          // Ignore writes racing with socket close
        }
      },
      onInputLevel: (rms) => {
        if (!this.micMuted && !this.isModelSpeaking && !this.isStale(id)) {
          this.callbacks.onAudioLevel(Math.min(1, rms * 5));
        }
      },
      onPlaybackState: (playing, rms) => {
        this.isModelSpeaking = playing;
        if (this.isStale(id)) return;
        if (playing) {
          this.callbacks.onAudioLevel(Math.min(1, rms * 4.5));
          this.callbacks.onStatusChange('speaking');
        } else {
          this.callbacks.onAudioLevel(0);
          if (this.setupComplete) {
            this.callbacks.onStatusChange(this.micMuted ? 'muted' : 'listening');
          }
        }
      },
    });
    engine.setSpeakerMuted(this.speakerMuted);

    try {
      await engine.start({
        micTimeoutMs: 18_000,
        prewarmedMicPromise: params.prewarmedMicPromise,
        prewarmedInputCtx: params.prewarmedInputCtx,
        prewarmedOutputCtx: params.prewarmedOutputCtx,
      });
    } catch (err: any) {
      engine.stop();
      if (this.isStale(id)) return;
      const name = String(err?.name || '');
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.fail(localizedMessage(this.locale, 'mic_unavailable'));
      } else if (name === 'TimeoutError') {
        this.fail(localizedMessage(this.locale, 'mic_timeout'));
      } else {
        this.fail(localizedMessage(this.locale, 'mic_denied'));
      }
      return;
    }

    if (this.isStale(id)) {
      engine.stop();
      return;
    }

    this.audioEngine = engine;
    this.callbacks.onStatusChange('connecting');

    const classifyCloseHint = (code?: number, reason?: string): { diag: string; isBillingOrQuota: boolean } => {
      const base = code ? `WS-${code}` : 'WS-CLOSED';
      const r = String(reason || '').toLowerCase();
      if (!r) return { diag: base, isBillingOrQuota: false };
      if (r.includes('billing') || r.includes('free tier') || r.includes('paid tier') || r.includes('quota')) {
        return { diag: `${base}·B`, isBillingOrQuota: true };
      }
      if (r.includes('model') || r.includes('not found') || r.includes('bidi')) {
        return { diag: `${base}·M`, isBillingOrQuota: false };
      }
      if (r.includes('tool') || r.includes('function') || r.includes('schema') || r.includes('property')) {
        return { diag: `${base}·T`, isBillingOrQuota: false };
      }
      if (r.includes('config') || r.includes('vad') || r.includes('activity') || r.includes('not implemented')) {
        return { diag: `${base}·C`, isBillingOrQuota: false };
      }
      if (r.includes('token') || r.includes('auth') || r.includes('key') || r.includes('permission')) {
        return { diag: `${base}·A`, isBillingOrQuota: false };
      }
      return { diag: base, isBillingOrQuota: false };
    };

    const openLiveSocket = async (
      liveTokenResp: any,
      minimalSetup: boolean
    ): Promise<{ ok: boolean; diag: string; code?: number; isBillingOrQuota?: boolean }> => {
      const apiVersion = String(liveTokenResp.apiVersion || 'v1alpha');
      const model = String(liveTokenResp.model || 'gemini-2.5-flash-native-audio-preview-12-2025');
      this.setupComplete = false;

      const ai = new GoogleGenAI({
        apiKey: String(liveTokenResp.token),
        httpOptions: { apiVersion },
      });

      let resolveHandshake!: (res: { ok: boolean; diag: string; code?: number; isBillingOrQuota?: boolean }) => void;
      let settled = false;
      const settle = (res: { ok: boolean; diag: string; code?: number; isBillingOrQuota?: boolean }) => {
        if (settled) return;
        settled = true;
        if (this.handshakeTimer !== null) {
          window.clearTimeout(this.handshakeTimer);
          this.handshakeTimer = null;
        }
        resolveHandshake(res);
      };
      const handshakePromise = new Promise<{ ok: boolean; diag: string; code?: number; isBillingOrQuota?: boolean }>((resolve) => {
        resolveHandshake = resolve;
      });
      this.handshakeTimer = window.setTimeout(() => {
        console.warn('[cesaree-voice] Realtime WebSocket setupComplete timed out.', { apiVersion, model });
        settle({ ok: false, diag: 'WS-TIMEOUT' });
      }, 12_000);

      const liveConfig: Record<string, any> = {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: String(liveTokenResp.voiceName || 'Aoede'),
            },
          },
        },
        systemInstruction: {
          parts: [{ text: String(liveTokenResp.systemInstruction || '') }],
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      };

      if (!minimalSetup) {
        liveConfig.tools = [{ functionDeclarations: CESAREE_VOICE_TOOL_DECLARATIONS }];
        liveConfig.thinkingConfig = model.toLowerCase().includes('2.5')
          ? { thinkingBudget: 0 }
          : { thinkingLevel: ThinkingLevel.MINIMAL };
        liveConfig.realtimeInputConfig = {
          automaticActivityDetection: {
            startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
            endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_HIGH,
            prefixPaddingMs: 100,
            silenceDurationMs: 280,
          },
        };
      }

      const sessionPromise = ai.live.connect({
        model,
        config: liveConfig,
        callbacks: {
          onopen: () => {},
          onmessage: (msg: LiveServerMessage) => {
            if (this.isStale(id)) return;
            if (msg.setupComplete) {
              this.setupComplete = true;
              settle({ ok: true, diag: '' });
            }
            void this.handleServerMessage(msg, id);
          },
          onerror: (ev: any) => {
            console.warn('[cesaree-voice] Realtime socket error:', {
              apiVersion,
              model,
              minimalSetup,
              message: ev?.message || ev?.type || 'unknown',
            });
            if (this.isStale(id)) return;
            if (!settled) {
              settle({ ok: false, diag: 'WS-ERR' });
              return;
            }
            this.fail(localizedMessage(this.locale, 'network'), 'WS-ERR');
          },
          onclose: (ev: any) => {
            const { diag, isBillingOrQuota } = classifyCloseHint(ev?.code, ev?.reason);
            console.warn('[cesaree-voice] Realtime socket closed:', {
              apiVersion,
              model,
              minimalSetup,
              code: ev?.code,
              reason: ev?.reason || '',
            });
            if (this.isStale(id)) return;
            if (!settled) {
              settle({ ok: false, diag, code: Number(ev?.code || 0), isBillingOrQuota });
              return;
            }
            this.fail(localizedMessage(this.locale, 'network'), diag);
          },
        },
      });

      const liveSession = await Promise.race([
        sessionPromise,
        handshakePromise.then(() => null),
      ]);

      if (this.isStale(id)) {
        try {
          liveSession?.close();
        } catch {
          // ignore
        }
        return { ok: false, diag: 'STALE' };
      }

      if (!liveSession) {
        const res = await handshakePromise;
        return { ok: false, diag: res.diag || 'WS-TIMEOUT', code: res.code, isBillingOrQuota: res.isBillingOrQuota };
      }

      this.session = liveSession;
      const outcome = this.setupComplete ? { ok: true, diag: '' } : await handshakePromise;
      if (!outcome.ok) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        if (this.session === liveSession) this.session = null;
      }
      return outcome;
    };

    try {
      let attemptResult = await openLiveSocket(tokenResp, false);
      if (this.isStale(id)) {
        this.stop();
        return;
      }

      // Automatic single retry on non-billing handshake 1007/1008: request a fresh single-use token
      // trying the next discovered live model (or minimal setup if only one model exists).
      if (
        !attemptResult.ok &&
        !attemptResult.isBillingOrQuota &&
        (attemptResult.code === 1008 || attemptResult.code === 1007)
      ) {
        const failedModel = String(tokenResp.model || '');
        const useMinimal = !tokenResp.hasAlternateModels || attemptResult.code === 1007;
        try {
          const retryRes = await fetch('/api/live-token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              locale: this.locale,
              conversationId: this.conversationId || undefined,
              pathname: params.pathname,
              history: params.history.slice(-6),
              excludeModels: tokenResp.hasAlternateModels && failedModel ? [failedModel] : [],
            }),
          });
          const retryJson = await retryRes.json().catch(() => ({}));
          if (!this.isStale(id) && retryRes.ok && retryJson.provider === 'realtime_audio' && retryJson.token) {
            attemptResult = await openLiveSocket(retryJson, useMinimal);
          }
        } catch {
          // Keep original attemptResult
        }
      }

      if (this.isStale(id)) {
        this.stop();
        return;
      }

      if (!attemptResult.ok) {
        // In auto mode, gracefully fall back to browser speech + grounded DeepSeek engine
        // whenever Web Speech API is supported (e.g. if the cloud project's billing/quota blocks Live API).
        const hasBrowserSpeech =
          typeof window !== 'undefined' &&
          Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
        if (tokenResp.fallbackAllowed && hasBrowserSpeech) {
          console.warn(
            '[cesaree-voice] Realtime audio unavailable (%s); falling back seamlessly to browser_speech.',
            attemptResult.diag
          );
          this.teardown();
          this.callbacks.onModeResolved('browser_speech');
          this.callbacks.onRequestBrowserFallback({
            conversationId: this.conversationId,
            speechRate: this.speechRate,
            prewarmedMicPromise: null,
            micAlreadyVerified: true,
          });
          return;
        }

        this.fail(
          attemptResult.diag === 'WS-TIMEOUT'
            ? localizedMessage(this.locale, 'timeout')
            : localizedMessage(this.locale, 'unavailable'),
          attemptResult.diag
        );
        return;
      }

      this.callbacks.onModeResolved('realtime_audio');
      engine.playSoftChime();
      this.callbacks.onStatusChange('listening');
    } catch (err: any) {
      console.warn('[cesaree-voice] Failed to initialize realtime session:', {
        message: err?.message || String(err),
      });
      if (!this.isStale(id)) {
        this.fail(localizedMessage(this.locale, 'network'), 'WS-INIT');
      }
    }
  }

  private async handleServerMessage(msg: LiveServerMessage, id: number): Promise<void> {
    if (this.isStale(id)) return;
    const sc = msg.serverContent;

    if (sc?.interrupted) {
      this.audioEngine?.stopPlayback();
      this.callbacks.onStatusChange(this.micMuted ? 'muted' : 'listening');
    }

    if (sc?.inputTranscription?.text) {
      this.userTranscriptBuf += sc.inputTranscription.text;
      this.callbacks.onUserTranscript(this.userTranscriptBuf.trim());
    }

    if (sc?.outputTranscription?.text) {
      this.botTranscriptBuf += sc.outputTranscription.text;
      this.callbacks.onBotTranscript(this.botTranscriptBuf.trim());
    }

    if (sc?.modelTurn?.parts) {
      for (const part of sc.modelTurn.parts) {
        if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/pcm')) {
          this.audioEngine?.enqueuePcm24k(part.inlineData.data, this.speechRate);
        }
      }
    }

    if (msg.toolCallCancellation?.ids?.length) {
      for (const cid of msg.toolCallCancellation.ids) {
        this.cancelledToolIds.add(String(cid));
      }
    }

    if (msg.toolCall?.functionCalls?.length) {
      this.callbacks.onStatusChange('processing');
      await this.executeToolCalls(msg.toolCall.functionCalls, id);
    }

    if (sc?.turnComplete) {
      const userText = this.userTranscriptBuf.trim();
      const assistantText = this.botTranscriptBuf.trim();
      const artifacts = this.lastArtifacts;
      this.userTranscriptBuf = '';
      this.botTranscriptBuf = '';
      this.lastArtifacts = undefined;

      if (userText || assistantText) {
        this.callbacks.onTurnCommitted({ userText, assistantText, artifacts });
        void fetch('/api/ai/voice-log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            conversationId: this.conversationId,
            locale: this.locale,
            provider: 'gemini_live',
            userText,
            assistantText,
          }),
        }).catch(() => {});
      }
    }
  }

  private async executeToolCalls(calls: FunctionCall[], id: number): Promise<void> {
    const responses: FunctionResponse[] = [];
    for (const call of calls) {
      if (this.isStale(id)) return;
      const callId = String(call.id || '');
      if (callId && this.cancelledToolIds.has(callId)) {
        this.cancelledToolIds.delete(callId);
        continue;
      }

      const name = String(call.name || '');
      this.callbacks.onToolActivity(toolActivityLabel(name, this.locale));

      let result: any = { ok: false, error: 'Outil non pris en charge.' };
      try {
        const res = await fetch('/api/concierge/tool', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            args: call.args ?? {},
            locale: this.locale,
            conversationId: this.conversationId,
          }),
        });
        const data = await res.json().catch(() => ({ ok: false }));
        result = data?.result ?? data;
        if (data?.artifacts) {
          this.lastArtifacts = data.artifacts;
          if (Array.isArray(data.artifacts.uiActions) && data.artifacts.uiActions.length > 0) {
            this.callbacks.onUiActions(data.artifacts.uiActions);
          }
        }
      } catch (err: any) {
        result = { ok: false, error: err?.message || 'Service indisponible.' };
      }

      if (callId && this.cancelledToolIds.has(callId)) {
        this.cancelledToolIds.delete(callId);
        continue;
      }

      responses.push({
        id: call.id,
        name,
        response: typeof result === 'object' && result !== null ? result : { value: result },
      });
    }

    if (this.isStale(id) || responses.length === 0) {
      this.callbacks.onToolActivity(null);
      return;
    }

    try {
      this.session?.sendToolResponse({ functionResponses: responses });
    } catch {
      // Ignore if session already closed
    } finally {
      this.callbacks.onToolActivity(null);
      if (!this.isModelSpeaking && !this.isStale(id)) {
        this.callbacks.onStatusChange(this.micMuted ? 'muted' : 'listening');
      }
    }
  }

  toggleMicMuted(): boolean {
    this.micMuted = !this.micMuted;
    this.audioEngine?.setMicMuted(this.micMuted);
    if (!this.isModelSpeaking && this.setupComplete) {
      this.callbacks.onStatusChange(this.micMuted ? 'muted' : 'listening');
    }
    return this.micMuted;
  }

  setSpeakerMuted(muted: boolean): void {
    this.speakerMuted = muted;
    this.audioEngine?.setSpeakerMuted(muted);
  }

  private fail(message: string, diagCode?: string): void {
    this.teardown();
    this.callbacks.onToolActivity(null);
    this.callbacks.onAudioLevel(0);
    this.callbacks.onError(message, diagCode);
    this.callbacks.onStatusChange('error');
  }

  private teardown(): void {
    if (this.tokenAbort) {
      this.tokenAbort.abort();
      this.tokenAbort = null;
    }
    if (this.handshakeTimer !== null) {
      window.clearTimeout(this.handshakeTimer);
      this.handshakeTimer = null;
    }
    if (this.session) {
      try {
        this.session.close();
      } catch {
        // Ignore
      }
      this.session = null;
    }
    if (this.audioEngine) {
      this.audioEngine.stop();
      this.audioEngine = null;
    }
    this.setupComplete = false;
    this.isModelSpeaking = false;
  }

  stop(): void {
    this.closed = true;
    this.attemptId += 1;
    this.teardown();
    this.callbacks.onToolActivity(null);
    this.callbacks.onAudioLevel(0);
  }
}
