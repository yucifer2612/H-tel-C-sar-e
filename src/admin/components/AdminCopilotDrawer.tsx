import React, { useState } from 'react';
import { ArrowUpRight, Loader2, Send, Sparkles, X } from 'lucide-react';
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
    if (!line.trim()) return <div key={i} className="h-1.5" />;
    const parts = line.split(/(\*\*.*?\*\*)/g).map((seg, j) =>
      seg.startsWith('**') && seg.endsWith('**') ? (
        <strong key={j} className="font-semibold text-[#161513]">
          {seg.slice(2, -2)}
        </strong>
      ) : (
        seg
      )
    );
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
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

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
    <div className="fixed inset-0 z-[90] flex justify-end bg-[#0B0805]/45 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        role="dialog"
        aria-label="Copilote Exécutif Hôtel Césarée"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#FBF7F0] border-s border-[#DCD3C2] shadow-2xl h-full flex flex-col"
      >
        <div className="px-5 py-4 bg-[#1B140E] text-[#F6F0E6] border-b border-[#DAB45F]/25 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[#DAB45F]" />
            <div>
              <p className="font-serif text-sm text-[#F6F0E6]">Copilote Exécutif PMS</p>
              <p className="text-[11px] text-[#C9C1B3]">Connecté en direct à la base Hôtel Césarée</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1 text-[#C9C1B3] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-stone-600 leading-relaxed">
                Interrogez instantanément l’état opérationnel de l’établissement : occupation, arrivées, ménage, finances ou dossiers événements.
              </p>
              <div className="space-y-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void ask(q)}
                    className="w-full text-start px-3.5 py-2.5 text-xs bg-white border border-[#E5DED0] hover:border-[#946D26] text-[#161513] rounded-[2px] cursor-pointer transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[92%] px-3.5 py-2.5 text-xs leading-relaxed space-y-1 rounded-[2px] ${
                    m.role === 'user'
                      ? 'bg-[#1B140E] text-[#F6F0E6]'
                      : 'bg-white border border-[#E5DED0] text-[#161513]'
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
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#946D26] hover:underline cursor-pointer"
                  >
                    <span>Ouvrir le module concerné</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="inline-flex items-center gap-2 text-xs text-stone-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#946D26]" />
              Analyse en cours…
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
          className="p-3 border-t border-[#E5DED0] bg-white flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Posez une question opérationnelle…"
            className="flex-1 px-3 py-2 text-xs border border-[#DCD3C2] rounded-[2px]"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Envoyer"
            className="p-2 bg-[#1B140E] text-[#DAB45F] rounded-[2px] disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
