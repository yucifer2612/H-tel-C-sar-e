import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  RotateCcw,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BrandCrest } from './BrandCrest';
import { HotelImage } from './HotelImage';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { useRouter } from '../context/RouterContext';
import { useSiteControl } from '../context/SiteControlContext';
import { createSafeAudioContext, requestMicrophoneStream } from '../lib/cesareeAudioEngine';
import type {
  CesareeRealtimeVoiceController,
  RealtimeVoiceStatus,
  VoiceModeKind,
} from '../lib/cesareeVoiceEngine';
import type { Locale } from '../types/hotel';

interface ChatArtifacts {
  accommodations?: Array<{
    slug: string;
    name: string;
    subtitle: string;
    basePrice: number;
    rateConfirmed: boolean;
    maxGuests: number;
    beds: string;
    imageUrl: string;
    availableNow: number;
  }>;
  quote?: {
    roomSlug: string;
    roomName: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    totalAmount: number;
    currency: string;
    rateConfirmed: boolean;
    availableCount: number;
  } | null;
  dining?: Array<{ id: string; name: string; hours: string; imageUrl: string }>;
  events?: Array<{ id: string; name: string; capacityNote: string; imageUrl: string }>;
  mapPreview?: boolean;
  uiActions?: Array<{ type: string; path?: string; bookingDraft?: Record<string, any> }>;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  artifacts?: ChatArtifacts;
  modality?: 'text' | 'voice';
}

function renderLightMarkdown(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} className="h-2" />;
    const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('• ');
    const clean = isBullet ? trimmed.slice(2) : trimmed;
    const parts = clean.split(/(\*\*.*?\*\*|\*[^*]+\*)/g).map((seg, i) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return <strong key={i} className="font-semibold text-iron-ink">{seg.slice(2, -2)}</strong>;
      }
      if (seg.startsWith('*') && seg.endsWith('*')) {
        return <em key={i}>{seg.slice(1, -1)}</em>;
      }
      return seg;
    });
    if (isBullet) {
      return (
        <div key={idx} className="flex items-start gap-2 ps-1">
          <span className="text-brass mt-1 text-xs">•</span>
          <span>{parts}</span>
        </div>
      );
    }
    return <p key={idx}>{parts}</p>;
  });
}

function speechLangCode(locale: Locale): string {
  if (locale === 'ar') return 'ar-DZ';
  if (locale === 'en') return 'en-US';
  return 'fr-FR';
}

function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/^[-•#>]+\s*/gm, '')
    .replace(/\n+/g, '. ')
    .trim();
}

export function CesareeConciergeWidget() {
  const { t, locale, formatMoney } = useLocale();
  const { aiConfig, settings } = usePublicSite();
  const { navigate, pathname } = useRouter();
  const {
    conciergeOpen,
    setConciergeOpen,
    conciergeInitialTab,
    patchBookingDraft,
    mobileMenuOpen,
    mobileBarVisible,
  } = useSiteControl();
  const prefersReduced = useReducedMotion();

  const [activeTab, setActiveTab] = useState<'chat' | 'voice' | 'reception'>('chat');
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [chatError, setChatError] = useState('');
  const [mobileSheetMaxH, setMobileSheetMaxH] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Voice Concierge State (realtime bidirectional audio with browser Web Speech fallback)
  const [voiceStatus, setVoiceStatus] = useState<RealtimeVoiceStatus>('idle');
  const [voiceMode, setVoiceMode] = useState<VoiceModeKind>('none');
  const [voiceError, setVoiceError] = useState('');
  const [voiceDiagCode, setVoiceDiagCode] = useState('');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [toolActivity, setToolActivity] = useState<string | null>(null);
  const [liveUserTranscript, setLiveUserTranscript] = useState('');
  const [liveBotTranscript, setLiveBotTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const voiceControllerRef = useRef<CesareeRealtimeVoiceController | null>(null);
  const recognitionRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const meterCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  // Reception Handover State
  const [hName, setHName] = useState('');
  const [hContact, setHContact] = useState('');
  const [hMessage, setHMessage] = useState('');
  const [hSending, setHSending] = useState(false);
  const [hTicket, setHTicket] = useState('');

  useEffect(() => {
    if (conciergeOpen) setActiveTab(conciergeInitialTab);
  }, [conciergeOpen, conciergeInitialTab]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streaming]);

  // Mobile keyboard & visualViewport adaptation + body scroll lock on small screens
  useEffect(() => {
    if (!conciergeOpen) {
      setMobileSheetMaxH(null);
      return;
    }

    const isSmallViewport = () => window.innerWidth < 640;
    const prevOverflow = document.body.style.overflow;
    if (isSmallViewport()) {
      document.body.style.overflow = 'hidden';
    }

    const syncViewport = () => {
      if (!isSmallViewport()) {
        setMobileSheetMaxH(null);
        return;
      }
      const vv = window.visualViewport;
      const avail = vv ? Math.floor(vv.height) : window.innerHeight;
      setMobileSheetMaxH(Math.max(320, Math.min(avail - 12, Math.floor(window.innerHeight * 0.88))));
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    window.addEventListener('resize', syncViewport);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConciergeOpen(false);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      vv?.removeEventListener('resize', syncViewport);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('keydown', onKey);
    };
  }, [conciergeOpen, setConciergeOpen]);

  const stopBrowserSpeechHardware = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    if (meterCtxRef.current) {
      void meterCtxRef.current.close().catch(() => {});
      meterCtxRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }, []);

  const stopVoiceHardware = useCallback(() => {
    voiceControllerRef.current?.stop();
    stopBrowserSpeechHardware();
    setMicMuted(false);
    setToolActivity(null);
    setAudioLevel(0);
  }, [stopBrowserSpeechHardware]);

  useEffect(() => {
    if (!conciergeOpen) {
      stopVoiceHardware();
      setVoiceStatus('idle');
      setVoiceMode('none');
    }
    return () => stopVoiceHardware();
  }, [conciergeOpen, stopVoiceHardware]);

  useEffect(() => {
    voiceControllerRef.current?.setSpeakerMuted(voiceMuted);
    if (voiceMuted) {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
    }
  }, [voiceMuted]);

  const sendMessage = useCallback(
    async (
      textToSend: string,
      modality: 'text' | 'voice' = 'text'
    ): Promise<string> => {
      const clean = textToSend.trim();
      if (!clean || streaming) return '';

      setChatError('');
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: clean,
        modality,
      };
      const assistantId = `a-${Date.now() + 1}`;
      const historyPayload = messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: 'assistant', content: '', modality },
      ]);
      setInput('');
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      let fullReply = '';
      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: clean,
            locale,
            modality,
            conversationId: conversationId || undefined,
            history: historyPayload,
            stream: true,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = '';
        let currentEvent = 'message';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split('\n');
          buf = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line) continue;
            if (line.startsWith('event:')) {
              currentEvent = line.slice(6).trim();
              continue;
            }
            if (!line.startsWith('data:')) continue;
            let payload: any;
            try {
              payload = JSON.parse(line.slice(5).trim());
            } catch {
              continue;
            }

            if (currentEvent === 'meta' && payload.conversationId) {
              setConversationId(payload.conversationId);
            } else if (currentEvent === 'delta' && typeof payload.text === 'string') {
              fullReply += payload.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: fullReply } : m))
              );
              if (modality === 'voice') setLiveBotTranscript(fullReply);
            } else if (currentEvent === 'artifacts') {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, artifacts: payload } : m))
              );
              if (Array.isArray(payload.uiActions)) {
                for (const act of payload.uiActions) {
                  if (act.type === 'prepare_booking' && act.bookingDraft) {
                    patchBookingDraft(act.bookingDraft);
                  }
                }
              }
            } else if (currentEvent === 'done') {
              if (payload.text && !fullReply) {
                fullReply = payload.text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: fullReply, artifacts: payload.artifacts ?? m.artifacts }
                      : m
                  )
                );
              }
            }
          }
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setChatError(
            locale === 'ar'
              ? 'تعذر الاتصال بالكونسيرج حالياً. يرجى إعادة المحاولة.'
              : locale === 'en'
                ? 'Unable to reach the concierge right now. Please try again.'
                : 'Impossible de joindre la conciergerie pour le moment. Veuillez réessayer.'
          );
          setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.content.length > 0));
        }
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }

      return fullReply;
    },
    [streaming, messages, locale, conversationId, patchBookingDraft]
  );

  const speakText = useCallback(
    (text: string) => {
      if (voiceMuted || !('speechSynthesis' in window) || !text.trim()) {
        setVoiceStatus('idle');
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(stripMarkdownForSpeech(text));
      utter.lang = speechLangCode(locale);
      utter.rate = aiConfig?.speechRate || 1.0;

      const voices = window.speechSynthesis.getVoices();
      const prefix = locale === 'ar' ? 'ar' : locale === 'en' ? 'en' : 'fr';
      const preferred = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (preferred) utter.voice = preferred;

      utter.onstart = () => setVoiceStatus('speaking');
      utter.onend = () => setVoiceStatus('idle');
      utter.onerror = () => setVoiceStatus('idle');
      window.speechSynthesis.speak(utter);
    },
    [locale, voiceMuted, aiConfig?.speechRate]
  );

  const startBrowserSpeechSession = useCallback(
    async (prewarmedMicPromise?: Promise<MediaStream> | null, micAlreadyVerified = false) => {
      const releaseMic = () => {
        if (prewarmedMicPromise) {
          void prewarmedMicPromise.then(
            (s) => s.getTracks().forEach((tr) => tr.stop()),
            () => {}
          );
        }
      };

      const SpeechRec =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRec) {
        releaseMic();
        setVoiceStatus('error');
        setVoiceError(t.concierge.voiceUnsupported);
        return;
      }

      setVoiceStatus('requesting');
      try {
        const stream = await (prewarmedMicPromise ?? requestMicrophoneStream());
        micStreamRef.current = stream;

        const ctx = createSafeAudioContext();
        if (ctx) {
          meterCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) {
              const v = (data[i] - 128) / 128;
              sum += v * v;
            }
            setAudioLevel(Math.min(1, Math.sqrt(sum / data.length) * 4));
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        if (!micAlreadyVerified) {
          setVoiceStatus('error');
          setVoiceError(t.concierge.voicePermissionDenied);
          return;
        }
      }

      const rec = new SpeechRec();
      rec.lang = speechLangCode(locale);
      rec.interimResults = true;
      rec.continuous = false;

      let finalSpoken = '';
      rec.onstart = () => setVoiceStatus('listening');
      rec.onresult = (ev: any) => {
        let interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const transcript = ev.results[i][0]?.transcript || '';
          if (ev.results[i].isFinal) finalSpoken += transcript;
          else interim += transcript;
        }
        setLiveUserTranscript((finalSpoken + interim).trim());
      };
      rec.onerror = (ev: any) => {
        stopBrowserSpeechHardware();
        setAudioLevel(0);
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setVoiceError(t.concierge.voicePermissionDenied);
        } else {
          setVoiceError(t.concierge.voiceRetry);
        }
        setVoiceStatus('error');
      };
      rec.onend = async () => {
        if (micStreamRef.current) {
          micStreamRef.current.getTracks().forEach((tr) => tr.stop());
          micStreamRef.current = null;
        }
        if (meterCtxRef.current) {
          void meterCtxRef.current.close().catch(() => {});
          meterCtxRef.current = null;
        }
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        setAudioLevel(0);

        const spoken = finalSpoken.trim();
        if (!spoken) {
          setVoiceStatus('idle');
          return;
        }

        setVoiceStatus('processing');
        const reply = await sendMessage(spoken, 'voice');
        if (reply) {
          speakText(reply);
        } else {
          setVoiceStatus('idle');
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {
        stopBrowserSpeechHardware();
        setVoiceStatus('error');
        setVoiceError(t.concierge.voiceUnsupported);
      }
    },
    [
      locale,
      sendMessage,
      speakText,
      stopBrowserSpeechHardware,
      t.concierge.voicePermissionDenied,
      t.concierge.voiceRetry,
      t.concierge.voiceUnsupported,
    ]
  );

  const startVoiceListening = async () => {
    stopVoiceHardware();
    setVoiceError('');
    setVoiceDiagCode('');
    setLiveUserTranscript('');
    setLiveBotTranscript('');
    setToolActivity(null);
    setMicMuted(false);
    setVoiceMode('none');
    setVoiceStatus('connecting');

    // Pre-warm mic stream and AudioContexts synchronously inside the tap handler
    // so mobile Chrome and iOS Safari keep transient user activation across async setup.
    const prewarmedMicPromise = requestMicrophoneStream();
    void prewarmedMicPromise.catch(() => {});
    const prewarmedInputCtx = createSafeAudioContext();
    const prewarmedOutputCtx = createSafeAudioContext(24000);

    try {
      const { CesareeRealtimeVoiceController } = await import('../lib/cesareeVoiceEngine');
      const controller = new CesareeRealtimeVoiceController({
        onStatusChange: (status) => setVoiceStatus(status),
        onModeResolved: (mode) => setVoiceMode(mode),
        onConversationId: (id) => setConversationId(id),
        onAudioLevel: (level) => setAudioLevel(level),
        onUserTranscript: (text) => setLiveUserTranscript(text),
        onBotTranscript: (text) => setLiveBotTranscript(text),
        onToolActivity: (label) => setToolActivity(label),
        onUiActions: (actions) => {
          for (const act of actions) {
            if (act.type === 'prepare_booking' && act.bookingDraft) {
              patchBookingDraft(act.bookingDraft);
            } else if (act.type === 'navigate' && typeof act.path === 'string') {
              navigate(act.path);
            }
          }
        },
        onTurnCommitted: ({ userText, assistantText, artifacts }) => {
          const ts = Date.now();
          setMessages((prev) => [
            ...prev,
            ...(userText ? [{ id: `vu-${ts}`, role: 'user' as const, content: userText, modality: 'voice' as const }] : []),
            ...(assistantText
              ? [{ id: `va-${ts + 1}`, role: 'assistant' as const, content: assistantText, artifacts, modality: 'voice' as const }]
              : []),
          ]);
        },
        onError: (msg, diagCode) => {
          setVoiceError(msg);
          setVoiceDiagCode(diagCode || '');
        },
        onRequestBrowserFallback: ({ prewarmedMicPromise: mic, micAlreadyVerified }) => {
          void startBrowserSpeechSession(mic, Boolean(micAlreadyVerified));
        },
      });
      voiceControllerRef.current = controller;

      await controller.start({
        locale,
        conversationId,
        pathname,
        history: messages.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        speakerMuted: voiceMuted,
        prewarmedMicPromise,
        prewarmedInputCtx,
        prewarmedOutputCtx,
      });
    } catch (err) {
      console.warn('[cesaree-voice] Unable to load realtime voice module:', err);
      if (prewarmedInputCtx && prewarmedInputCtx.state !== 'closed') {
        void prewarmedInputCtx.close().catch(() => {});
      }
      if (prewarmedOutputCtx && prewarmedOutputCtx.state !== 'closed') {
        void prewarmedOutputCtx.close().catch(() => {});
      }
      void startBrowserSpeechSession(prewarmedMicPromise);
    }
  };

  const handleHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    setHSending(true);
    try {
      const res = await fetch('/api/ai/handover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversationId,
          guestName: hName,
          email: hContact.includes('@') ? hContact : '',
          phone: hContact.includes('@') ? '' : hContact,
          topic: 'Conciergerie en ligne',
          details: hMessage,
        }),
      });
      const data = await res.json();
      if (data.ok && data.ticketId) {
        setHTicket(data.ticketId);
        setHName('');
        setHContact('');
        setHMessage('');
      }
    } finally {
      setHSending(false);
    }
  };

  if (aiConfig && !aiConfig.enabled) return null;

  const suggestions = aiConfig?.suggestedQuestions?.[locale] || [
    'Quelles catégories de chambres propose l’Hôtel Césarée ?',
    'Vérifier les disponibilités pour ce week-end',
    'Parlez-moi de l’histoire de l’hôtel et de Cherchell',
  ];

  const uiStrings = {
    fr: {
      reset: 'Réinitialiser',
      close: 'Fermer',
      muted: 'Son coupé',
      voiceOn: 'Voix activée',
      micOff: 'Micro coupé',
      connecting: 'Connexion audio en direct…',
      liveBadge: 'Audio en direct',
      standardBadge: 'Mode vocal standard',
      shortName: 'Concierge',
    },
    en: {
      reset: 'Reset conversation',
      close: 'Close',
      muted: 'Muted',
      voiceOn: 'Voice active',
      micOff: 'Mic muted',
      connecting: 'Connecting live audio…',
      liveBadge: 'Live audio',
      standardBadge: 'Standard voice',
      shortName: 'Concierge',
    },
    ar: {
      reset: 'إعادة المحادثة',
      close: 'إغلاق',
      muted: 'الصوت مكتوم',
      voiceOn: 'الصوت مفعّل',
      micOff: 'الميكروفون مكتوم',
      connecting: 'جاري الاتصال الصوتي المباشر…',
      liveBadge: 'صوت مباشر',
      standardBadge: 'الوضع الصوتي القياسي',
      shortName: 'الكونسيرج',
    },
  }[locale];

  const isVoiceSessionActive =
    voiceStatus === 'connecting' ||
    voiceStatus === 'requesting' ||
    voiceStatus === 'listening' ||
    voiceStatus === 'processing' ||
    voiceStatus === 'speaking' ||
    voiceStatus === 'muted';

  // On mobile (< lg), hide floating launcher whenever the fixed bottom bar, mobile menu, or booking flow is active
  // (on /booking, a dedicated in-flow Concierge button sits cleanly in the booking header so calendar & form fields stay 100% unobstructed).
  const isBookingRoute = pathname === '/booking' || pathname === '/reserver';
  const showMobileFloatingLauncher = !conciergeOpen && !mobileBarVisible && !mobileMenuOpen && !isBookingRoute;

  return (
    <>
      {/* Floating Concierge Launcher */}
      {!conciergeOpen && !mobileMenuOpen && (
        <div
          data-testid="concierge-floating-wrapper"
          className={`fixed end-4 lg:end-5 z-[60] no-print bottom-[calc(0.85rem+env(safe-area-inset-bottom,0px))] lg:bottom-5 ${
            showMobileFloatingLauncher ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Mobile: Single sleek unified Concierge entry point (zero dual-button clutter) */}
          <button
            type="button"
            data-testid="concierge-mobile-launcher"
            onClick={() => {
              setActiveTab('chat');
              setConciergeOpen(true);
            }}
            aria-label={t.concierge.title}
            className="lg:hidden inline-flex items-center gap-2 h-10 px-3.5 bg-[#17110C]/94 backdrop-blur-md text-[#F6F0E6] border border-[#DAB45F]/48 hover:border-[#DAB45F] shadow-[0_12px_28px_-10px_rgba(9,6,4,0.7)] rounded-[2px] transition-colors cursor-pointer"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#DAB45F]" aria-hidden="true" />
            <MessageSquare className="w-3.5 h-3.5 text-[#DAB45F]" aria-hidden="true" />
            <span className="text-xs font-medium tracking-wide">{uiStrings.shortName}</span>
            <span className="w-[1px] h-3.5 bg-[#DAB45F]/28" aria-hidden="true" />
            <Mic className="w-3.5 h-3.5 text-[#DAB45F]/90" aria-hidden="true" />
          </button>

          {/* Desktop: Preserved Heritage Dual-Trigger Bar */}
          <div className="hidden lg:inline-flex items-center bg-[#1B140E]/95 backdrop-blur-md border border-[#DAB45F]/45 hover:border-[#DAB45F]/80 shadow-[0_14px_32px_-12px_rgba(20,14,10,0.65)] rounded-[2px] overflow-hidden">
            <button
              type="button"
              data-testid="concierge-voice-trigger"
              onClick={() => {
                setActiveTab('voice');
                setConciergeOpen(true);
              }}
              aria-label={t.concierge.voiceTitle}
              title={t.concierge.voiceTitle}
              className="h-10 w-10 flex items-center justify-center text-[#DAB45F] hover:bg-[#110C08] border-e border-[#DAB45F]/25 cursor-pointer transition-colors"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="concierge-launcher-btn"
              onClick={() => {
                setActiveTab('chat');
                setConciergeOpen(true);
              }}
              className="h-10 px-3.5 flex items-center gap-2 text-[#FAF7F2] hover:bg-[#110C08] cursor-pointer transition-colors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#DAB45F]" aria-hidden="true" />
              <MessageSquare className="w-3.5 h-3.5 text-[#DAB45F]" aria-hidden="true" />
              <span className="text-xs font-medium tracking-wide">{uiStrings.shortName}</span>
            </button>
          </div>
        </div>
      )}

      {/* Concierge Conversation Sheet (Mobile Bottom Sheet / Desktop Floating Drawer) */}
      <AnimatePresence>
        {conciergeOpen && (
          <>
            {/* Mobile Scrim */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setConciergeOpen(false)}
              aria-hidden="true"
              className="sm:hidden fixed inset-0 z-[78] bg-[#070503]/60 backdrop-blur-[2px] no-print"
            />

            <motion.aside
              initial={prefersReduced ? false : { opacity: 0, y: 24, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.99 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label={t.concierge.title}
              data-testid="concierge-dialog"
              style={mobileSheetMaxH ? { height: `${mobileSheetMaxH}px`, maxHeight: `${mobileSheetMaxH}px` } : undefined}
              className="fixed inset-x-0 bottom-0 sm:inset-x-auto sm:bottom-5 sm:end-5 z-[80] w-full sm:w-[420px] h-[85dvh] sm:h-[min(640px,calc(100vh-3.5rem))] bg-alabaster border-t sm:border border-hairline-strong shadow-[0_24px_64px_rgba(9,6,4,0.48)] flex flex-col overflow-hidden rounded-t-[6px] sm:rounded-[2px] no-print"
            >
              {/* Header */}
              <div className="px-4 py-3 bg-[#17110C] text-[#F6F0E6] border-b border-[#DAB45F]/25 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BrandCrest size="xs" showWordmark={false} />
                  <div className="min-w-0">
                    <p className="font-serif text-sm text-[#F6F0E6] truncate">{t.concierge.title}</p>
                    <p className="text-[11px] text-[#DAB45F] truncate">{t.concierge.subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      setConversationId('');
                      setChatError('');
                    }}
                    title={uiStrings.reset}
                    aria-label={uiStrings.reset}
                    className="w-9 h-9 inline-flex items-center justify-center text-[#C9C1B3] hover:text-[#DAB45F] rounded-[2px] cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConciergeOpen(false)}
                    data-testid="concierge-close-btn"
                    aria-label={uiStrings.close}
                    className="w-9 h-9 inline-flex items-center justify-center text-[#C9C1B3] hover:text-[#F6F0E6] rounded-[2px] cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Mode Tabs */}
              <div className="grid grid-cols-3 border-b border-hairline bg-stone-canvas text-xs font-medium shrink-0">
                {(
                  [
                    ['chat', t.concierge.tabChat, MessageSquare],
                    ['voice', t.concierge.tabVoice, Mic],
                    ['reception', t.concierge.tabReception, PhoneCall],
                  ] as const
                ).map(([tab, label, Icon]) => (
                  <button
                    key={tab}
                    type="button"
                    data-testid={`concierge-tab-${tab}`}
                    onClick={() => setActiveTab(tab)}
                    className={`min-h-[44px] py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                      activeTab === tab
                        ? 'border-brass text-iron-ink bg-alabaster font-semibold'
                        : 'border-transparent text-stone-muted hover:text-iron-ink'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>

              {/* TAB 1: TEXT CHAT */}
              {activeTab === 'chat' && (
                <>
                  <div
                    ref={scrollRef}
                    aria-live="polite"
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4"
                  >
                    {messages.length === 0 ? (
                      <div className="space-y-3.5 py-1">
                        <p className="font-serif text-base text-iron-ink">
                          {aiConfig?.greetings?.[locale]?.title || t.concierge.title}
                        </p>
                        <p className="text-xs text-stone-muted leading-relaxed">
                          {aiConfig?.greetings?.[locale]?.subtitle}
                        </p>
                        <div className="space-y-2 pt-1.5">
                          {suggestions.map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => void sendMessage(q, 'text')}
                              className="w-full text-start min-h-[42px] px-3.5 py-2.5 text-xs border border-hairline bg-surface-card hover:border-brass text-iron-ink rounded-[2px] transition-colors cursor-pointer"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            msg.role === 'user' ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`max-w-[90%] px-3.5 py-2.5 text-sm leading-relaxed space-y-1.5 rounded-[2px] ${
                              msg.role === 'user'
                                ? 'bg-cypress text-[#F6F0E6]'
                                : 'bg-surface-card border border-hairline text-iron-ink'
                            }`}
                          >
                            {msg.content ? (
                              msg.role === 'assistant' ? (
                                renderLightMarkdown(msg.content)
                              ) : (
                                msg.content
                              )
                            ) : (
                              <span className="inline-flex items-center gap-2 text-xs text-stone-muted">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                …
                              </span>
                            )}
                          </div>

                          {/* Rich Grounded Cards */}
                          {msg.role === 'assistant' && msg.artifacts && (
                            <div className="mt-2 w-full space-y-2">
                              {msg.artifacts.quote && (
                                <div className="p-3 border border-brass/50 bg-stone-canvas text-xs space-y-1.5">
                                  <div className="flex justify-between font-medium text-iron-ink">
                                    <span>{msg.artifacts.quote.roomName}</span>
                                    <span className="tabular-nums text-brass">
                                      {formatMoney(
                                        msg.artifacts.quote.totalAmount,
                                        msg.artifacts.quote.currency
                                      )}
                                    </span>
                                  </div>
                                  <p className="text-stone-muted tabular-nums">
                                    {msg.artifacts.quote.checkIn} — {msg.artifacts.quote.checkOut} ·{' '}
                                    {msg.artifacts.quote.availableCount} disp.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConciergeOpen(false);
                                      navigate(
                                        `/booking?room=${encodeURIComponent(msg.artifacts!.quote!.roomSlug)}&checkIn=${msg.artifacts!.quote!.checkIn}&checkOut=${msg.artifacts!.quote!.checkOut}`
                                      );
                                    }}
                                    className="cs-btn-primary py-1.5 px-3 text-[11px]"
                                  >
                                    {t.nav.reserve}
                                  </button>
                                </div>
                              )}

                              {msg.artifacts.accommodations && msg.artifacts.accommodations.length > 0 && (
                                <div className="grid grid-cols-2 gap-2">
                                  {msg.artifacts.accommodations.slice(0, 4).map((r) => (
                                    <button
                                      key={r.slug}
                                      type="button"
                                      onClick={() => {
                                        setConciergeOpen(false);
                                        navigate(`/rooms/${r.slug}`);
                                      }}
                                      className="text-start border border-hairline bg-surface-card hover:border-brass overflow-hidden cursor-pointer"
                                    >
                                      <HotelImage
                                        src={r.imageUrl}
                                        alt={r.name}
                                        crop="landscape"
                                        sizes="180px"
                                        pictureClassName="block w-full h-16 overflow-hidden"
                                        className="w-full h-full object-cover"
                                      />
                                      <div className="p-2">
                                        <p className="font-serif text-[11px] text-iron-ink line-clamp-1">
                                          {r.name}
                                        </p>
                                        {settings.websiteIntegration.showPublicRates && r.basePrice > 0 && (
                                          <p className="text-[10px] text-brass tabular-nums mt-0.5">
                                            {formatMoney(r.basePrice, settings.currency)}
                                          </p>
                                        )}
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              )}

                              {msg.artifacts.mapPreview && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConciergeOpen(false);
                                    navigate('/contact');
                                  }}
                                  className="w-full p-2.5 border border-hairline bg-surface-card hover:border-brass text-xs flex items-center gap-2 text-iron-ink cursor-pointer"
                                >
                                  <MapPin className="w-4 h-4 text-crimson shrink-0" />
                                  <span>{t.contact.title} — Cherchell</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                    {chatError && <p className="text-xs text-crimson">{chatError}</p>}
                  </div>

                  {/* Chat Composer with Ergonomic Mic & Mobile Safe-Area */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendMessage(input, 'text');
                    }}
                    className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-3 border-t border-hairline bg-stone-canvas flex items-center gap-2 shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTab('voice')}
                      aria-label={t.concierge.voiceTitle}
                      title={t.concierge.voiceTitle}
                      className="w-11 h-11 shrink-0 inline-flex items-center justify-center border border-hairline bg-surface-card hover:border-brass text-brass rounded-[2px] transition-colors cursor-pointer"
                    >
                      <Mic className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder={t.concierge.placeholder}
                      aria-label={t.concierge.placeholder}
                      className="flex-1 min-w-0 h-11 px-3 text-[16px] sm:text-sm border border-hairline bg-surface-card text-iron-ink rounded-[2px]"
                    />
                    {streaming ? (
                      <button
                        type="button"
                        onClick={() => abortRef.current?.abort()}
                        aria-label={t.concierge.voiceStop}
                        className="w-11 h-11 shrink-0 inline-flex items-center justify-center bg-crimson text-[#F6F0E6] rounded-[2px] cursor-pointer"
                      >
                        <Square className="w-4 h-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!input.trim()}
                        aria-label={t.concierge.send}
                        className="w-11 h-11 shrink-0 inline-flex items-center justify-center bg-cypress text-[#F6F0E6] hover:bg-cypress-deep rounded-[2px] disabled:opacity-40 cursor-pointer transition-colors"
                      >
                        <Send className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </form>
                </>
              )}

              {/* TAB 2: VOICE CONCIERGE */}
              {activeTab === 'voice' && (
                <div className="flex-1 min-h-0 p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 flex flex-col justify-between items-center text-center overflow-y-auto overscroll-contain">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-center gap-2">
                      <h3 className="font-serif text-lg text-iron-ink">{t.concierge.voiceTitle}</h3>
                      {isVoiceSessionActive && voiceMode !== 'none' && (
                        <span className="px-2 py-0.5 text-[10px] font-medium tracking-wide border border-brass/45 bg-brass/10 text-brass rounded-full">
                          {voiceMode === 'realtime_audio' ? uiStrings.liveBadge : uiStrings.standardBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-muted max-w-xs leading-relaxed">
                      {toolActivity
                        ? toolActivity
                        : voiceStatus === 'connecting' || voiceStatus === 'requesting'
                          ? uiStrings.connecting
                          : voiceStatus === 'muted'
                            ? uiStrings.micOff
                            : voiceStatus === 'listening'
                              ? t.concierge.voiceListening
                              : voiceStatus === 'processing'
                                ? t.concierge.voiceProcessing
                                : voiceStatus === 'speaking'
                                  ? t.concierge.voiceSpeaking
                                  : t.concierge.subtitle}
                    </p>
                  </div>

                  {/* Acoustic Ring Visualizer & Ergonomic Microphone Control */}
                  <div className="my-5 relative flex items-center justify-center">
                    <div
                      style={{
                        transform: prefersReduced ? undefined : `scale(${1 + audioLevel * 0.42})`,
                        transition: 'transform 90ms linear',
                      }}
                      className={`w-32 h-32 rounded-full border-2 flex items-center justify-center transition-colors ${
                        voiceStatus === 'listening'
                          ? 'border-crimson bg-crimson/10'
                          : voiceStatus === 'speaking'
                            ? 'border-brass bg-brass/15'
                            : voiceStatus === 'muted'
                              ? 'border-hairline-strong bg-stone-canvas opacity-80'
                              : 'border-hairline-strong bg-stone-canvas'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid="concierge-mic-btn"
                        aria-label={isVoiceSessionActive ? t.concierge.voiceStop : t.concierge.voiceStart}
                        onClick={() => {
                          if (voiceMode === 'realtime_audio' && (voiceStatus === 'listening' || voiceStatus === 'speaking' || voiceStatus === 'muted')) {
                            const nextMuted = voiceControllerRef.current?.toggleMicMuted() ?? false;
                            setMicMuted(nextMuted);
                          } else if (isVoiceSessionActive) {
                            stopVoiceHardware();
                            setVoiceStatus('idle');
                            setVoiceMode('none');
                          } else {
                            void startVoiceListening();
                          }
                        }}
                        className={`w-20 h-20 rounded-full flex items-center justify-center shadow-lg cursor-pointer transition-colors ${
                          voiceStatus === 'listening'
                            ? 'bg-crimson text-[#F6F0E6]'
                            : voiceStatus === 'muted'
                              ? 'bg-stone-700 text-[#F6F0E6]'
                              : 'bg-[#1B140E] text-[#DAB45F] hover:bg-[#110C08]'
                        }`}
                      >
                        {voiceStatus === 'muted' || (voiceStatus === 'listening' && voiceMode !== 'realtime_audio') ? (
                          <MicOff className="w-7 h-7" aria-hidden="true" />
                        ) : voiceStatus === 'processing' || voiceStatus === 'connecting' || voiceStatus === 'requesting' ? (
                          <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
                        ) : micMuted ? (
                          <MicOff className="w-7 h-7" aria-hidden="true" />
                        ) : (
                          <Mic className="w-7 h-7" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Live Transcripts & Errors */}
                  <div className="w-full space-y-2 text-start max-h-36 overflow-y-auto">
                    {liveUserTranscript && (
                      <div dir="auto" className="p-2.5 bg-cypress text-[#F6F0E6] text-xs rounded-[2px]">
                        {liveUserTranscript}
                      </div>
                    )}
                    {liveBotTranscript && (
                      <div dir="auto" className="p-2.5 bg-surface-card border border-hairline text-iron-ink text-xs rounded-[2px]">
                        {liveBotTranscript}
                      </div>
                    )}
                    {voiceError && (
                      <div className="p-3 border border-crimson/40 bg-crimson/5 text-xs text-crimson space-y-1.5">
                        <p>{voiceError}</p>
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void startVoiceListening()}
                            className="underline font-medium cursor-pointer"
                          >
                            {t.concierge.voiceRetry}
                          </button>
                          {voiceDiagCode && (
                            <span className="text-[10px] font-mono tabular-nums opacity-70">
                              {voiceDiagCode}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="w-full pt-4 border-t border-hairline flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setVoiceMuted((m) => !m)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-xs text-stone-muted hover:text-iron-ink cursor-pointer"
                    >
                      {voiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      <span>{voiceMuted ? uiStrings.muted : uiStrings.voiceOn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        isVoiceSessionActive
                          ? (stopVoiceHardware(), setVoiceStatus('idle'), setVoiceMode('none'))
                          : void startVoiceListening()
                      }
                      className="cs-btn-primary py-2.5 px-4 text-xs min-h-[42px]"
                    >
                      {isVoiceSessionActive ? t.concierge.voiceStop : t.concierge.voiceStart}
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 3: RECEPTION HANDOVER */}
              {activeTab === 'reception' && (
                <div className="flex-1 min-h-0 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-5 overflow-y-auto overscroll-contain">
                  <h3 className="font-serif text-base text-iron-ink mb-3">
                    {t.concierge.handoverTitle}
                  </h3>
                  {hTicket ? (
                    <div className="p-4 border border-brass bg-surface-card flex items-start gap-2.5 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-brass shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-iron-ink">{t.contact.sentTitle}</p>
                        <p className="text-stone-muted mt-1">Ticket: {hTicket}</p>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleHandover} className="space-y-3">
                      <input
                        type="text"
                        required
                        value={hName}
                        onChange={(e) => setHName(e.target.value)}
                        placeholder={t.contact.name}
                        aria-label={t.contact.name}
                        className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-sm border border-hairline bg-surface-card text-iron-ink rounded-[2px]"
                      />
                      <input
                        type="text"
                        required
                        value={hContact}
                        onChange={(e) => setHContact(e.target.value)}
                        placeholder={`${t.contact.email} / ${t.contact.phone}`}
                        aria-label={`${t.contact.email} / ${t.contact.phone}`}
                        className="w-full min-h-[44px] px-3 py-2 text-[16px] sm:text-sm border border-hairline bg-surface-card text-iron-ink rounded-[2px]"
                      />
                      <textarea
                        required
                        minLength={5}
                        rows={4}
                        value={hMessage}
                        onChange={(e) => setHMessage(e.target.value)}
                        placeholder={t.contact.message}
                        aria-label={t.contact.message}
                        className="w-full px-3 py-2 text-[16px] sm:text-sm border border-hairline bg-surface-card text-iron-ink rounded-[2px]"
                      />
                      <button type="submit" disabled={hSending} className="w-full cs-btn-primary py-3 text-xs min-h-[44px]">
                        {t.concierge.handoverSend}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
