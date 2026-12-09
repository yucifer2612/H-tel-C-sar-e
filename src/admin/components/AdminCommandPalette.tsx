import React, { useEffect, useState } from 'react';
import { BedDouble, ClipboardList, Search, Sparkles, Users, X } from 'lucide-react';
import { adminFetch } from '../api';

export interface PaletteNavOption {
  id: string;
  label: string;
  group: string;
}

export function AdminCommandPalette({
  open,
  onClose,
  navOptions,
  onSelectModule,
  onOpenCopilot,
}: {
  open: boolean;
  onClose: () => void;
  navOptions: PaletteNavOption[];
  onSelectModule: (id: string) => void;
  onOpenCopilot: () => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ reservations: any[]; guests: any[]; rooms: any[] }>({
    reservations: [],
    guests: [],
    rooms: [],
  });

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults({ reservations: [], guests: [], rooms: [] });
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults({ reservations: [], guests: [], rooms: [] });
      return;
    }
    const timer = setTimeout(() => {
      adminFetch(`/search?q=${encodeURIComponent(query.trim())}`)
        .then((res) => setResults(res))
        .catch(() => {});
    }, 180);
    return () => clearTimeout(timer);
  }, [open, query]);

  if (!open) return null;

  const qLower = query.trim().toLowerCase();
  const matchedNav = qLower
    ? navOptions.filter(
        (n) => n.label.toLowerCase().includes(qLower) || n.group.toLowerCase().includes(qLower)
      )
    : navOptions.slice(0, 7);

  return (
    <div
      className="fixed inset-0 z-[95] bg-[#0B0805]/65 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Recherche rapide PMS"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-white border border-[#D8CEBC] shadow-2xl overflow-hidden rounded-[2px]"
      >
        <div className="px-4 py-3.5 border-b border-[#E8E0D2] flex items-center gap-3">
          <Search className="w-4 h-4 text-[#946D26] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un module, une référence CS-…, un client ou une chambre…"
            className="flex-1 text-sm text-[#161513] outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#F0E9DC] text-xs">
          {/* Quick Copilot Trigger */}
          <div className="p-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCopilot();
              }}
              className="w-full px-3 py-2.5 flex items-center gap-2.5 text-start hover:bg-[#F6F0E6] text-[#1B140E] font-medium rounded-[2px] cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#946D26]" />
              <span>Demander un briefing exécutif au Copilote IA</span>
            </button>
          </div>

          {/* Live Reservation Results */}
          {results.reservations.length > 0 && (
            <div className="p-2">
              <p className="px-3 py-1 text-[10px] font-semibold text-stone-400">Réservations</p>
              {results.reservations.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    onSelectModule('reservations');
                    onClose();
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between hover:bg-[#F6F0E6] rounded-[2px] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <ClipboardList className="w-3.5 h-3.5 text-[#946D26]" />
                    <strong className="tabular-nums">{r.reference}</strong>
                    <span className="text-stone-600">{r.guest_name}</span>
                  </span>
                  <span className="text-[11px] text-stone-500">{r.status}</span>
                </button>
              ))}
            </div>
          )}

          {/* Live Guest Results */}
          {results.guests.length > 0 && (
            <div className="p-2">
              <p className="px-3 py-1 text-[10px] font-semibold text-stone-400">Clients</p>
              {results.guests.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    onSelectModule('guests');
                    onClose();
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between hover:bg-[#F6F0E6] rounded-[2px] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-[#946D26]" />
                    <span>{g.full_name}</span>
                  </span>
                  <span className="text-stone-500">{g.phone || g.email}</span>
                </button>
              ))}
            </div>
          )}

          {/* Live Room Results */}
          {results.rooms.length > 0 && (
            <div className="p-2">
              <p className="px-3 py-1 text-[10px] font-semibold text-stone-400">Chambres</p>
              {results.rooms.map((rm) => (
                <button
                  key={rm.id}
                  type="button"
                  onClick={() => {
                    onSelectModule('rooms');
                    onClose();
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between hover:bg-[#F6F0E6] rounded-[2px] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <BedDouble className="w-3.5 h-3.5 text-[#946D26]" />
                    <strong>Ch. {rm.room_number}</strong>
                    <span className="text-stone-500">{rm.name_fr}</span>
                  </span>
                  <span className="text-stone-500">{rm.status}</span>
                </button>
              ))}
            </div>
          )}

          {/* Modules */}
          <div className="p-2">
            <p className="px-3 py-1 text-[10px] font-semibold text-stone-400">Modules PMS</p>
            {matchedNav.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  onSelectModule(n.id);
                  onClose();
                }}
                className="w-full px-3 py-2 flex items-center justify-between hover:bg-[#F6F0E6] rounded-[2px] cursor-pointer"
              >
                <span className="font-medium text-[#161513]">{n.label}</span>
                <span className="text-[11px] text-stone-400">{n.group}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
