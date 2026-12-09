import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, ChevronRight, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { adminFetch } from '../api';

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedModule?: string | null;
}

const QUICK_PROMPTS = [
  'Briefing opérationnel complet du jour',
  'Quelles réservations sont en attente de confirmation ?',
  'État gouvernante et chambres à nettoyer',
  'Point finances et soldes impayés du mois',
  'Résume les demandes d’événements en cours',
];

function renderBold(text: string) {
  return text.split('\n').map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-1.5" />;
    const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('• ');
    const clean = isBullet ? trimmed.slice(2) : trimmed;
    const parts = clean.split(/(\*\*.*?\*\*)/g).map((seg, j) =>
      seg.startsWith('**') && seg.endsWith('**') ? (
        <strong key={j} className="font-semibold text-[#1F1812]">
          {seg.slice(2, -2)}
        </strong>
      ) : (
        seg
      )
    );
    if (isBullet) {
      return (
        <div key={i} className="flex items-start gap-2">
          <span className="mt-1.5 w-1 h-1 rounded-full bg-[#946D26] shrink-0" />
          <span>{parts}</span>
        </div>
      );
    }
    return <p key={i}>{parts}</p>;
  });
}

export function AdminCopilotDrawer({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (mod: string) => void;
}) {
  const prefersReduced = useReducedMotion();
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const ask = async (question: string) => {
    const clean = question.trim();
    if (!clean || loading) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    setInput('');
    setLoading(true);
    try {
      const res = await adminFetch<{ reply: string; suggestedModule?: string }>('/ai/copilot', {
        method: 'POST',
        body: JSON.stringify({ message: clean }),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          suggestedModule: res.suggestedModule,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'assistant', text: err?.message || 'Erreur du copilote.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[90] flex items-end sm:items-stretch justify-end bg-[#0B0805]/52 backdrop-blur-sm sm:p-3"
          onClick={onClose}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Copilote Exécutif Hôtel Césarée"
            initial={prefersReduced ? { opacity: 1 } : isMobile ? { y: '100%' } : { x: '100%' }}
            animate={isMobile ? { y: 0 } : { x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : isMobile ? { y: '100%' } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 390, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[#FBF7F0] border-t sm:border border-[#1F1812]/14 shadow-[0_30px_90px_-20px_rgba(11,8,5,0.52)] h-[90dvh] sm:h-full rounded-t-[28px] sm:rounded-2xl overflow-hidden flex flex-col"
          >
            {/* Header with subtle iOS grabber pill on mobile */}
            <div className="px-4 sm:px-5 pt-2.5 pb-3.5 sm:py-4 bg-[#16100B] text-[#FAF4E8] border-b border-[#DAB45F]/20 space-y-2 sm:space-y-0 shrink-0">
              <div className="sm:hidden flex justify-center">
                <span className="w-10 h-1 rounded-full bg-[#FAF4E8]/28" aria-hidden="true" />
              </div>
              <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#DAB45F]/15 border border-[#DAB45F]/38 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-[#DAB45F]" />
                </span>
                <div className="min-w-0">
                  <p className="font-serif text-[15px] text-[#FCF8F0] leading-tight">
                    Copilote Exécutif
                  </p>
                  <p className="text-[11px] text-[#C8B9A3] inline-flex items-center gap-1.5 mt-0.5 truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    <span className="truncate">Données en direct · Hôtel Césarée</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title="Nouvelle discussion"
                    aria-label="Nouvelle discussion"
                    className="w-9 h-9 sm:w-auto sm:h-auto sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg text-[#C2B39E] hover:text-[#DAB45F] hover:bg-[#FAF4E8]/[0.07] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer"
                  className="w-9 h-9 sm:w-auto sm:h-auto sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-[#FAF4E8]/[0.06] sm:bg-transparent text-[#C2B39E] hover:text-white hover:bg-[#FAF4E8]/[0.07] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              </div>
            </div>

            {/* Thread */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-4 pt-1">
                  <div className="space-y-1.5">
                    <p className="font-serif text-lg text-[#1F1812]">Comment puis-je vous aider ?</p>
                    <p className="text-xs text-[#6E5F4F] leading-relaxed">
                      Obtenez un point immédiat sur l’occupation, les réservations en attente, la
                      gouvernante, les finances ou les demandes d’événements.
                    </p>
                  </div>
                  <div className="space-y-2">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => void ask(q)}
                        className="group w-full text-start px-3.5 py-3 text-xs bg-[#FFFDF9] border border-[#1F1812]/[0.09] hover:border-[#946D26]/55 text-[#1F1812] rounded-xl shadow-[0_1px_2px_rgba(27,20,14,0.04)] flex items-center justify-between gap-2 transition-all cursor-pointer"
                      >
                        <span>{q}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#A59582] group-hover:text-[#946D26] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <motion.div
                    key={m.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] px-4 py-3 text-[12.5px] leading-relaxed space-y-1.5 rounded-2xl ${
                        m.role === 'user'
                          ? 'bg-[#1B140E] text-[#FAF4E8] rounded-br-sm'
                          : 'bg-[#FFFDF9] border border-[#1F1812]/[0.09] text-[#2B221A] shadow-[0_2px_10px_-6px_rgba(27,20,14,0.12)] rounded-bl-sm'
                      }`}
                    >
                      {m.role === 'assistant' ? renderBold(m.text) : m.text}
                    </div>
                    {m.suggestedModule && m.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate(m.suggestedModule!);
                          onClose();
                        }}
                        className="mt-2 px-3 py-1 rounded-full bg-[#F3ECE1] hover:bg-[#1B140E] text-[#946D26] hover:text-[#EBD08A] inline-flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        <span>Ouvrir le module concerné</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </button>
                    )}
                  </motion.div>
                ))
              )}

              {loading && (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#1F1812]/[0.08] text-xs text-[#7D6E5F]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#946D26] animate-bounce [animation-delay:0ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#946D26] animate-bounce [animation-delay:140ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#946D26] animate-bounce [animation-delay:280ms]" />
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void ask(input);
              }}
              className="p-3 sm:p-3.5 border-t border-[#1F1812]/[0.08] bg-[#FFFDF9] shrink-0"
              style={{ paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))' }}
            >
              <div className="flex items-center gap-2 p-1.5 rounded-2xl sm:rounded-xl bg-[#F5EFE5] border border-[#1F1812]/10 focus-within:border-[#946D26] focus-within:bg-white transition-all">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Posez une question sur l’hôtel…"
                  className="cs-adm-raw flex-1 min-w-0 px-2.5 py-1.5 text-[16px] sm:text-xs text-[#1F1812] placeholder:text-[#8E7F6F] bg-transparent outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  aria-label="Envoyer"
                  className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg bg-[#1B140E] hover:bg-[#2A2017] text-[#DAB45F] flex items-center justify-center disabled:opacity-35 active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            </form>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
