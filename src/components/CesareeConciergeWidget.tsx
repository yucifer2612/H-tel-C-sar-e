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
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { useRouter } from '../context/RouterContext';
import { useSiteControl } from '../context/SiteControlContext';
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
  const { navigate } = useRouter();
  const { conciergeOpen, setConciergeOpen, conciergeInitialTab, patchBookingDraft } = useSiteControl();
  const prefersReduced = useReducedMotion();

  const [activeTab, setActiveTab] = useState<'chat' | 'voice' | 'reception'>('chat');
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [chatError, setChatError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Voice Concierge State
  const [voiceStatus, setVoiceStatus] = useState<
    'idle' | 'requesting' | 'listening' | 'processing' | 'speaking' | 'error'
  >('idle');
  const [voiceError, setVoiceError] = useState('');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [liveUserTranscript, setLiveUserTranscript] = useState('');
  const [liveBotTranscript, setLiveBotTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const recognitionRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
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

  const stopVoiceHardware = useCallback(() => {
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
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAudioLevel(0);
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!conciergeOpen) {
      stopVoiceHardware();
      setVoiceStatus('idle');
    }
    return () => stopVoiceHardware();
  }, [conciergeOpen, stopVoiceHardware]);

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

  const startVoiceListening = async () => {
    setVoiceError('');
    setLiveUserTranscript('');
    setLiveBotTranscript('');

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceStatus('error');
      setVoiceError(t.concierge.voiceUnsupported);
      return;
    }

    setVoiceStatus('requesting');

    // Verify backend live-token readiness + request real microphone permission & visualizer
    try {
      await fetch('/api/live-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale, conversationId }),
      }).catch(() => null);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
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
      setVoiceStatus('error');
      setVoiceError(t.concierge.voicePermissionDenied);
      return;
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
      stopVoiceHardware();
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
      stopVoiceHardware();
      setVoiceStatus('error');
      setVoiceError(t.concierge.voiceUnsupported);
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

  return (
    <div className="fixed bottom-20 lg:bottom-4 end-4 lg:end-4 z-[65] no-print">
      {/* Floating Concierge Launcher (Unified Compact Heritage Bar) */}
      {!conciergeOpen && (
        <div className="inline-flex items-center bg-[#18271F]/95 backdrop-blur-md border border-[#D9B66B]/45 hover:border-[#D9B66B]/80 shadow-[0_14px_32px_-12px_rgba(16,28,22,0.65)] rounded-[2px] overflow-hidden">
          <button
            type="button"
            data-testid="concierge-voice-trigger"
            onClick={() => {
              setActiveTab('voice');
              setConciergeOpen(true);
            }}
            aria-label={t.concierge.voiceTitle}
            title={t.concierge.voiceTitle}
            className="h-10 w-9 flex items-center justify-center text-[#D9B66B] hover:bg-[#101C16] border-e border-[#D9B66B]/25 cursor-pointer transition-colors"
          >
            <Mic className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            data-testid="concierge-launcher-btn"
            onClick={() => {
              setActiveTab('chat');
              setConciergeOpen(true);
            }}
            className="h-10 px-3 flex items-center gap-1.5 text-[#FAF7F2] hover:bg-[#101C16] cursor-pointer transition-colors"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#D9B66B] animate-pulse" aria-hidden="true" />
            <MessageSquare className="w-3.5 h-3.5 text-[#D9B66B]" />
            <span className="text-xs font-medium tracking-wide">
              {locale === 'ar' ? 'الكونسيرج' : 'Concierge'}
            </span>
          </button>
        </div>
      )}

      {/* Concierge Drawer */}
      <AnimatePresence>
        {conciergeOpen && (
          <motion.aside
            initial={prefersReduced ? false : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-label={t.concierge.title}
            className="w-[calc(100vw-2rem)] sm:w-[420px] h-[min(640px,calc(100vh-5rem))] bg-alabaster border border-hairline shadow-2xl flex flex-col overflow-hidden rounded-[2px]"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-[#1C2B23] text-[#F7F4EE] border-b border-[#D4AF63]/25 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandCrest size="sm" showWordmark={false} />
                <div className="min-w-0">
                  <p className="font-serif text-sm text-[#F7F4EE] truncate">{t.concierge.title}</p>
                  <p className="text-[11px] text-[#D4AF63] truncate">{t.concierge.subtitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setConversationId('');
                    setChatError('');
                  }}
                  title="Réinitialiser"
                  className="p-1.5 text-[#C8C1B4] hover:text-[#D4AF63] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setConciergeOpen(false)}
                  aria-label="Fermer"
                  className="p-1.5 text-[#C8C1B4] hover:text-[#F7F4EE] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mode Tabs */}
            <div className="grid grid-cols-3 border-b border-hairline bg-stone-canvas text-xs font-medium">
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
                  onClick={() => setActiveTab(tab)}
                  className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    activeTab === tab
                      ? 'border-brass text-iron-ink bg-alabaster'
                      : 'border-transparent text-stone-muted hover:text-iron-ink'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* TAB 1: TEXT CHAT */}
            {activeTab === 'chat' && (
              <>
                <div ref={scrollRef} aria-live="polite" className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-4">
                  {messages.length === 0 ? (
                    <div className="space-y-4 py-2">
                      <p className="font-serif text-base text-iron-ink">
                        {aiConfig?.greetings?.[locale]?.title || t.concierge.title}
                      </p>
                      <p className="text-xs text-stone-muted leading-relaxed">
                        {aiConfig?.greetings?.[locale]?.subtitle}
                      </p>
                      <div className="space-y-2 pt-2">
                        {suggestions.map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => void sendMessage(q, 'text')}
                            className="w-full text-start px-3.5 py-2.5 text-xs border border-hairline bg-surface-card hover:border-brass text-iron-ink rounded-[2px] transition-colors cursor-pointer"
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
                              ? 'bg-cypress text-[#F7F4EE]'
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
                                    <img src={r.imageUrl} alt={r.name} className="w-full h-16 object-cover" />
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

                {/* Chat Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendMessage(input, 'text');
                  }}
                  className="p-3 border-t border-hairline bg-stone-canvas flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={t.concierge.placeholder}
                    className="flex-1 px-3 py-2 text-sm border border-hairline bg-surface-card text-iron-ink rounded-[2px]"
                  />
                  {streaming ? (
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      className="p-2.5 bg-crimson text-[#F7F4EE] rounded-[2px] cursor-pointer"
                    >
                      <Square className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim()}
                      aria-label={t.concierge.send}
                      className="p-2.5 bg-cypress text-[#F7F4EE] hover:bg-cypress-deep rounded-[2px] disabled:opacity-40 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  )}
                </form>
              </>
            )}

            {/* TAB 2: VOICE CONCIERGE */}
            {activeTab === 'voice' && (
              <div className="flex-1 p-6 flex flex-col justify-between items-center text-center">
                <div className="space-y-2">
                  <h3 className="font-serif text-lg text-iron-ink">{t.concierge.voiceTitle}</h3>
                  <p className="text-xs text-stone-muted max-w-xs">
                    {voiceStatus === 'listening'
                      ? t.concierge.voiceListening
                      : voiceStatus === 'processing'
                        ? t.concierge.voiceProcessing
                        : voiceStatus === 'speaking'
                          ? t.concierge.voiceSpeaking
                          : t.concierge.subtitle}
                  </p>
                </div>

                {/* Acoustic Ring Visualizer */}
                <div className="my-6 relative flex items-center justify-center">
                  <div
                    style={{
                      transform: `scale(${1 + audioLevel * 0.45})`,
                      transition: 'transform 80ms linear',
                    }}
                    className={`w-28 h-28 rounded-full border-2 flex items-center justify-center ${
                      voiceStatus === 'listening'
                        ? 'border-crimson bg-crimson/10'
                        : voiceStatus === 'speaking'
                          ? 'border-brass bg-brass/15'
                          : 'border-hairline bg-stone-canvas'
                    }`}
                  >
                    <button
                      type="button"
                      aria-label={voiceStatus === 'listening' ? t.concierge.voiceStop : t.concierge.voiceStart}
                      onClick={() => {
                        if (voiceStatus === 'listening' || voiceStatus === 'speaking') {
                          stopVoiceHardware();
                          setVoiceStatus('idle');
                        } else {
                          void startVoiceListening();
                        }
                      }}
                      className="w-20 h-20 rounded-full bg-[#1C2B23] text-[#D4AF63] hover:bg-[#121C17] flex items-center justify-center shadow-lg cursor-pointer"
                    >
                      {voiceStatus === 'listening' ? (
                        <MicOff className="w-7 h-7 text-[#F7F4EE]" />
                      ) : voiceStatus === 'processing' ? (
                        <Loader2 className="w-7 h-7 animate-spin" />
                      ) : (
                        <Mic className="w-7 h-7" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Live Transcripts & Errors */}
                <div className="w-full space-y-2 text-start max-h-40 overflow-y-auto">
                  {liveUserTranscript && (
                    <div className="p-2.5 bg-cypress text-[#F7F4EE] text-xs rounded-[2px]">
                      {liveUserTranscript}
                    </div>
                  )}
                  {liveBotTranscript && (
                    <div className="p-2.5 bg-surface-card border border-hairline text-iron-ink text-xs rounded-[2px]">
                      {liveBotTranscript}
                    </div>
                  )}
                  {voiceError && (
                    <div className="p-3 border border-crimson/40 bg-crimson/5 text-xs text-crimson space-y-2">
                      <p>{voiceError}</p>
                      <button
                        type="button"
                        onClick={() => void startVoiceListening()}
                        className="underline font-medium cursor-pointer"
                      >
                        {t.concierge.voiceRetry}
                      </button>
                    </div>
                  )}
                </div>

                <div className="w-full pt-4 border-t border-hairline flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setVoiceMuted((m) => !m)}
                    className="inline-flex items-center gap-1.5 text-xs text-stone-muted hover:text-iron-ink cursor-pointer"
                  >
                    {voiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    <span>{voiceMuted ? 'Son coupé' : 'Voix activée'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      voiceStatus === 'listening'
                        ? (stopVoiceHardware(), setVoiceStatus('idle'))
                        : void startVoiceListening()
                    }
                    className="cs-btn-primary py-2 px-4 text-xs"
                  >
                    {voiceStatus === 'listening' ? t.concierge.voiceStop : t.concierge.voiceStart}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: RECEPTION HANDOVER */}
            {activeTab === 'reception' && (
              <div className="flex-1 p-5 overflow-y-auto">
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
                      className="w-full px-3 py-2 text-sm border border-hairline bg-surface-card text-iron-ink rounded-[2px]"
                    />
                    <input
                      type="text"
                      required
                      value={hContact}
                      onChange={(e) => setHContact(e.target.value)}
                      placeholder={`${t.contact.email} / ${t.contact.phone}`}
                      className="w-full px-3 py-2 text-sm border border-hairline bg-surface-card text-iron-ink rounded-[2px]"
                    />
                    <textarea
                      required
                      minLength={5}
                      rows={4}
                      value={hMessage}
                      onChange={(e) => setHMessage(e.target.value)}
                      placeholder={t.contact.message}
                      className="w-full px-3 py-2 text-sm border border-hairline bg-surface-card text-iron-ink rounded-[2px]"
                    />
                    <button type="submit" disabled={hSending} className="w-full cs-btn-primary py-2.5 text-xs">
                      {t.concierge.handoverSend}
                    </button>
                  </form>
                )}
              </div>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
