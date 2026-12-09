import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, BedDouble, ClipboardList, Search, Sparkles, Users, X } from 'lucide-react';
import { adminFetch } from '../api';

export interface PaletteNavOption {
  id: string;
  label: string;
  group: string;
}

interface PaletteEntry {
  key: string;
  section: string;
  title: string;
  subtitle?: string;
  badge?: string;
  icon: 'copilot' | 'reservation' | 'guest' | 'room' | 'module';
  onSelect: () => void;
}

const ROOM_STATUS_FR: Record<string, string> = {
  Available: 'Libre',
  Occupied: 'Occupée',
  Maintenance: 'Maintenance',
  'Out of Service': 'Hors service',
};

const RES_STATUS_FR: Record<string, string> = {
  Pending: 'En attente',
  Confirmed: 'Confirmée',
  'Checked In': 'En séjour',
  'Checked Out': 'Terminée',
  Cancelled: 'Annulée',
};

export function AdminCommandPalette({
  open,
  onClose,
  navOptions,
  onSelectModule,
  onOpenReservation,
  onOpenCopilot,
}: {
  open: boolean;
  onClose: () => void;
  navOptions: PaletteNavOption[];
  onSelectModule: (id: string) => void;
  onOpenReservation?: (id: number) => void;
  onOpenCopilot: () => void;
}) {
  const prefersReduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [results, setResults] = useState<{ reservations: any[]; guests: any[]; rooms: any[] }>({
    reservations: [],
    guests: [],
    rooms: [],
  });

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIdx(0);
      setResults({ reservations: [], guests: [], rooms: [] });
    }
  }, [open]);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setResults({ reservations: [], guests: [], rooms: [] });
      return;
    }
    const timer = setTimeout(() => {
      adminFetch(`/search?q=${encodeURIComponent(query.trim())}`)
        .then((res) => setResults(res))
        .catch(() => {});
    }, 150);
    return () => clearTimeout(timer);
  }, [open, query]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const list: PaletteEntry[] = [
      {
        key: 'copilot-brief',
        section: 'Action rapide',
        title: 'Demander un briefing au Copilote IA',
        subtitle: 'Occupation, arrivées, ménage et recettes en direct',
        icon: 'copilot',
        onSelect: () => {
          onClose();
          onOpenCopilot();
        },
      },
    ];

    for (const r of results.reservations) {
      list.push({
        key: `res-${r.id}`,
        section: 'Réservations',
        title: `${r.reference} · ${r.guest_name}`,
        subtitle: `${r.check_in} → ${r.check_out}`,
        badge: RES_STATUS_FR[r.status] || r.status,
        icon: 'reservation',
        onSelect: () => {
          onClose();
          if (onOpenReservation) onOpenReservation(Number(r.id));
          else onSelectModule('reservations');
        },
      });
    }

    for (const g of results.guests) {
      list.push({
        key: `guest-${g.id}`,
        section: 'Clients',
        title: g.full_name,
        subtitle: g.phone || g.email,
        icon: 'guest',
        onSelect: () => {
          onSelectModule('guests');
          onClose();
        },
      });
    }

    for (const rm of results.rooms) {
      list.push({
        key: `room-${rm.id}`,
        section: 'Chambres',
        title: `Ch. ${rm.room_number} · ${rm.name_fr}`,
        subtitle: `Étage ${rm.floor}`,
        badge: `${ROOM_STATUS_FR[rm.status] || rm.status}`,
        icon: 'room',
        onSelect: () => {
          onSelectModule('rooms');
          onClose();
        },
      });
    }

    const qLower = query.trim().toLowerCase();
    const matchedNav = qLower
      ? navOptions.filter(
          (n) => n.label.toLowerCase().includes(qLower) || n.group.toLowerCase().includes(qLower)
        )
      : navOptions.slice(0, 7);

    for (const n of matchedNav) {
      list.push({
        key: `mod-${n.id}`,
        section: 'Navigation',
        title: n.label,
        subtitle: n.group,
        icon: 'module',
        onSelect: () => {
          onSelectModule(n.id);
          onClose();
        },
      });
    }

    return list;
  }, [results, query, navOptions, onClose, onOpenCopilot, onOpenReservation, onSelectModule]);

  useEffect(() => {
    setActiveIdx(0);
  }, [entries.length, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (entries.length ? (i + 1) % entries.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
      } else if (e.key === 'Enter' && entries[activeIdx]) {
        e.preventDefault();
        entries[activeIdx].onSelect();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, entries, activeIdx, onClose]);

  const sections = useMemo(() => {
    const map = new Map<string, Array<{ entry: PaletteEntry; idx: number }>>();
    entries.forEach((entry, idx) => {
      const bucket = map.get(entry.section) || [];
      bucket.push({ entry, idx });
      map.set(entry.section, bucket);
    });
    return Array.from(map.entries());
  }, [entries]);

  const renderIcon = (kind: PaletteEntry['icon'], highlighted: boolean) => {
    const cls = `w-4 h-4 shrink-0 ${highlighted ? 'text-[#DAB45F]' : 'text-[#946D26]'}`;
    if (kind === 'copilot') return <Sparkles className={cls} />;
    if (kind === 'reservation') return <ClipboardList className={cls} />;
    if (kind === 'guest') return <Users className={cls} />;
    if (kind === 'room') return <BedDouble className={cls} />;
    return <ArrowRight className={cls} />;
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-[95] bg-[#0B0805]/58 backdrop-blur-md flex items-start justify-center pt-[max(0.85rem,env(safe-area-inset-top))] sm:pt-[12vh] px-3 sm:px-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Recherche rapide PMS"
            initial={prefersReduced ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[#FFFDF9]/97 backdrop-blur-2xl border border-[#1F1812]/14 shadow-[0_32px_90px_-20px_rgba(11,8,5,0.52)] overflow-hidden rounded-[22px] sm:rounded-2xl"
          >
            {/* Spotlight Input */}
            <div className="px-4 py-3 sm:py-3.5 border-b border-[#1F1812]/[0.08] flex items-center gap-3">
              <Search className="w-4 h-4 text-[#946D26] shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Module, référence CS-…, client, chambre…"
                className="cs-adm-raw flex-1 min-w-0 text-[16px] sm:text-sm text-[#1F1812] placeholder:text-[#968777] outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="w-8 h-8 sm:w-auto sm:h-auto sm:p-1 flex items-center justify-center rounded-xl sm:rounded-lg text-[#8A7B6B] hover:text-[#1F1812] hover:bg-[#F3ECE1] active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Grouped Interactive Results */}
            <div className="max-h-[68dvh] sm:max-h-[56vh] overflow-y-auto p-2 space-y-2 overscroll-contain">
              {sections.map(([sectionName, rows]) => (
                <div key={sectionName}>
                  <p className="px-3 py-1 text-[10px] font-semibold tracking-[0.1em] uppercase text-[#8E7F6F]">
                    {sectionName}
                  </p>
                  <div className="space-y-0.5">
                    {rows.map(({ entry, idx }) => {
                      const highlighted = idx === activeIdx;
                      return (
                        <button
                          key={entry.key}
                          type="button"
                          onMouseEnter={() => setActiveIdx(idx)}
                          onClick={entry.onSelect}
                          className={`w-full px-3 py-3 sm:py-2.5 rounded-xl flex items-center justify-between gap-3 text-start text-[13px] sm:text-xs transition-colors active:scale-[0.99] cursor-pointer ${
                            highlighted
                              ? 'bg-[#1B140E] text-[#FAF4E8]'
                              : 'text-[#1F1812] hover:bg-[#F4EDE2]'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            {renderIcon(entry.icon, highlighted)}
                            <span className="min-w-0">
                              <span className="block font-medium truncate tabular-nums">
                                {entry.title}
                              </span>
                              {entry.subtitle && (
                                <span
                                  className={`block text-[11px] truncate ${
                                    highlighted ? 'text-[#CFC2AE]' : 'text-[#7D6E5F]'
                                  }`}
                                >
                                  {entry.subtitle}
                                </span>
                              )}
                            </span>
                          </span>
                          {entry.badge && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium shrink-0 ${
                                highlighted
                                  ? 'bg-[#DAB45F]/22 text-[#EBD08A]'
                                  : 'bg-[#F3ECE1] text-[#6A5C4E]'
                              }`}
                            >
                              {entry.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Subtle Hint Bar */}
            <div className="px-4 py-2.5 bg-[#F6F0E6]/85 border-t border-[#1F1812]/[0.07] flex items-center justify-between text-[10.5px] text-[#7D6E5F]">
              <span className="sm:hidden">Touchez un résultat pour ouvrir</span>
              <span className="hidden sm:inline">↑↓ naviguer · ↵ ouvrir · Esc fermer</span>
              <span className="font-serif text-[#946D26]">Hôtel Césarée</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
