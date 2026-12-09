import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Eye,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { adminFetch } from '../api';
import { ReservationFolioDrawer } from '../components/ReservationFolioDrawer';
import { addDaysIso, getTodayIso } from '../../lib/booking';

const fmtMoney = (n: number, cur = 'DZD') =>
  `${Math.round(Number(n || 0)).toLocaleString('fr-FR')} ${cur}`;

const PANEL = 'cs-adm-card';
const SPRING_SOFT = { type: 'spring' as const, stiffness: 420, damping: 34 };
const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const STATUS_META: Record<string, { label: string; dot: string; pill: string }> = {
  Pending: { label: 'En attente', dot: 'bg-amber-500', pill: 'bg-[#FEF7E6] text-[#8A5A0A] border-[#F0D79E]' },
  Confirmed: { label: 'Confirmée', dot: 'bg-[#1E6F50]', pill: 'bg-[#EEF7F3] text-[#175940] border-[#C2E2D4]' },
  'Checked In': { label: 'En séjour', dot: 'bg-[#DAB45F]', pill: 'bg-[#1B140E] text-[#EED492] border-[#1B140E]' },
  'Checked Out': { label: 'Terminée', dot: 'bg-[#948676]', pill: 'bg-[#F3ECE1] text-[#5C4F42] border-[#DFD4C2]' },
  Cancelled: { label: 'Annulée', dot: 'bg-[#883024]', pill: 'bg-[#FDF2F0] text-[#883024] border-[#ECC8C2]' },
  'No Show': { label: 'Non-présentation', dot: 'bg-[#883024]', pill: 'bg-[#FDF2F0] text-[#883024] border-[#ECC8C2]' },
  Available: { label: 'Libre', dot: 'bg-[#1E6F50]', pill: 'bg-[#EEF7F3] text-[#175940] border-[#C2E2D4]' },
  Occupied: { label: 'Occupée', dot: 'bg-[#DAB45F]', pill: 'bg-[#1B140E] text-[#EED492] border-[#1B140E]' },
  Maintenance: { label: 'Maintenance', dot: 'bg-amber-500', pill: 'bg-[#FEF7E6] text-[#8A5A0A] border-[#F0D79E]' },
  'Out of Service': { label: 'Hors service', dot: 'bg-[#883024]', pill: 'bg-[#FDF2F0] text-[#883024] border-[#ECC8C2]' },
  Clean: { label: 'Propre', dot: 'bg-[#1E6F50]', pill: 'bg-[#EEF7F3] text-[#175940] border-[#C2E2D4]' },
  Dirty: { label: 'À nettoyer', dot: 'bg-[#883024]', pill: 'bg-[#FDF2F0] text-[#883024] border-[#ECC8C2]' },
  Inspecting: { label: 'Inspection', dot: 'bg-amber-500', pill: 'bg-[#FEF7E6] text-[#8A5A0A] border-[#F0D79E]' },
};

function Badge({ value }: { value: string }) {
  const meta = STATUS_META[value] || {
    label: value,
    dot: 'bg-stone-400',
    pill: 'bg-[#F3ECE1] text-[#5C4F42] border-[#DFD4C2]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium border rounded-full whitespace-nowrap ${meta.pill}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} />
      <span>{meta.label}</span>
    </span>
  );
}

function getGuestInitials(name?: string): string {
  const parts = String(name || 'HC').trim().split(/\s+/).filter(Boolean);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : (parts[0] || 'HC').slice(0, 2).toUpperCase();
}

function formatFrenchLongDate(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(`${iso}T12:00:00Z`);
    const text = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
    return text.charAt(0).toUpperCase() + text.slice(1);
  } catch {
    return iso;
  }
}

function formatShortWeekday(iso: string): { day: string; num: string; isWeekend: boolean } {
  const d = new Date(`${iso}T12:00:00Z`);
  const wd = d.getUTCDay();
  const names = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  return {
    day: names[wd] || '',
    num: iso.slice(8, 10),
    isWeekend: wd === 5 || wd === 6,
  };
}

// =========================================================================
// 1. EXECUTIVE COCKPIT DASHBOARD — APPLE × LINEAR × HÔTEL CÉSARÉE
// =========================================================================
export function DashboardModule({
  userName = 'Direction',
  onNavigate,
  onOpenCopilot,
}: {
  userName?: string;
  onNavigate: (mod: string) => void;
  onOpenCopilot?: () => void;
}) {
  const prefersReduced = useReducedMotion();
  const [data, setData] = useState<any>(null);
  const [roomsList, setRoomsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [folioId, setFolioId] = useState<number | null>(null);
  const [floorFilter, setFloorFilter] = useState<0 | 1 | 2 | 3>(0);
  const [selectedRoom, setSelectedRoom] = useState<any | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const [pulseTab, setPulseTab] = useState<'arrivals' | 'departures'>('arrivals');
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const load = useCallback(async (soft = false) => {
    if (soft) setRefreshing(true);
    else setLoading(true);
    try {
      const [dash, rm] = await Promise.all([
        adminFetch('/dashboard'),
        adminFetch('/rooms/overview').catch(() => ({ rooms: [] })),
      ]);
      setData(dash);
      const nextRooms = rm.rooms || [];
      setRoomsList(nextRooms);
      setSelectedRoom((prev: any) =>
        prev ? nextRooms.find((x: any) => x.id === prev.id) || null : null
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const quickUpdateRoom = async (room: any, patch: Record<string, any>) => {
    setRoomBusy(true);
    try {
      await adminFetch(`/rooms/${room.id}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      await load(true);
    } finally {
      setRoomBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="space-y-4 sm:space-y-6 animate-pulse">
        <div className="h-40 sm:h-36 rounded-2xl bg-[#E7DEC9]/75" />
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 sm:h-32 rounded-2xl bg-[#FFFDF9] border border-[#1F1812]/[0.06]" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
          <div className="xl:col-span-5 h-60 sm:h-64 rounded-2xl bg-[#FFFDF9] border border-[#1F1812]/[0.06]" />
          <div className="xl:col-span-7 h-60 sm:h-64 rounded-2xl bg-[#FFFDF9] border border-[#1F1812]/[0.06]" />
        </div>
      </div>
    );
  }

  const { kpis, ownerApprovalStatus, arrivalsToday, departuresToday, recentReservations, forecast } = data;
  const approvalChecks = [
    { done: ownerApprovalStatus.unconfirmedRoomRates === 0, label: 'Tarifs', mod: 'rooms' },
    { done: ownerApprovalStatus.unconfirmedDiningHours === 0, label: 'Horaires table', mod: 'dining_events' },
    { done: ownerApprovalStatus.unconfirmedEventCapacities === 0, label: 'Événements', mod: 'dining_events' },
    { done: !ownerApprovalStatus.missingOfficialEmail, label: 'E-mail officiel', mod: 'settings' },
  ];
  const approvedCount = approvalChecks.filter((c) => c.done).length;
  const readinessPct = Math.round((approvedCount / approvalChecks.length) * 100);

  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (kpis.occupancyPercent / 100) * circumference;

  const visibleFloors = (floorFilter === 0 ? [1, 2, 3] : [floorFilter]).map((f) => ({
    floor: f,
    rooms: roomsList.filter((r) => r.floor === f),
  }));

  const attentionCount = kpis.dirtyRoomsCount + kpis.openEventsCount + kpis.openInquiriesCount;
  const pulseItems = pulseTab === 'arrivals' ? arrivalsToday : departuresToday;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Ambient Heritage Greeting Hero Banner */}
      <div className="relative overflow-hidden rounded-[22px] sm:rounded-2xl bg-[#16100B] text-[#FAF4E8] border border-[#DAB45F]/24 shadow-[0_24px_60px_-24px_rgba(14,9,5,0.6)] px-4 py-5 sm:px-8 sm:py-7">
        {/* Whisper glimpse of the illuminated Cherchell facade on both mobile and desktop */}
        <picture
          aria-hidden="true"
          className="absolute inset-0 md:inset-y-0 md:start-auto md:end-0 md:w-[48%] pointer-events-none select-none"
        >
          <source type="image/webp" media="(max-width: 767px)" srcSet="/images/facade-night-720.webp" />
          <source type="image/webp" srcSet="/images/facade-night.webp" />
          <img
            src="/images/facade-night.jpg"
            alt=""
            className="w-full h-full object-cover object-[58%_28%] md:object-[58%_34%] opacity-38 md:opacity-28"
          />
        </picture>
        <div
          aria-hidden="true"
          className="absolute inset-0 md:hidden bg-gradient-to-b from-[#16100B]/52 via-[#16100B]/70 to-[#16100B]/94 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="hidden md:block absolute inset-y-0 end-0 w-[52%] bg-gradient-to-r from-[#16100B] via-[#16100B]/70 to-[#16100B]/25 pointer-events-none"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5">
          <div className="space-y-1.5">
            <p className="text-[10.5px] sm:text-[11px] font-medium tracking-[0.13em] uppercase text-[#E6C577]">
              {formatFrenchLongDate(data.today)} · Cherchell
            </p>
            <h1 className="font-display text-[1.6rem] sm:text-[2rem] leading-[1.12] text-[#FCF8F0]">
              Bonjour, <span className="italic text-[#EED492]">{userName}</span>
            </h1>
            <p className="text-xs sm:text-[13px] text-[#CFC2AE] max-w-lg leading-relaxed">
              {kpis.availableRooms} chambre(s) prête(s) à l’accueil sur {kpis.operationalRooms}{' '}
              opérationnelles aujourd’hui.
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('reservations')}
              className="flex-1 sm:flex-none h-10 px-3.5 sm:px-4 rounded-xl text-xs font-semibold bg-gradient-to-b from-[#E8C779] to-[#CEA347] text-[#130D08] shadow-[0_10px_24px_-10px_rgba(218,180,95,0.55)] hover:brightness-105 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Planning</span>
              <span className="hidden sm:inline">Réservations &amp; Planning</span>
            </button>
            {onOpenCopilot && (
              <button
                type="button"
                onClick={onOpenCopilot}
                className="flex-1 sm:flex-none h-10 px-3.5 sm:px-4 rounded-xl text-xs font-medium bg-[#FAF4E8]/[0.09] hover:bg-[#FAF4E8]/[0.14] border border-[#DAB45F]/32 text-[#FAF4E8] backdrop-blur-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#DAB45F] shrink-0" />
                <span>Briefing IA</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void load(true)}
              aria-label="Actualiser les données"
              title="Actualiser"
              className="w-10 h-10 shrink-0 rounded-xl bg-[#FAF4E8]/[0.07] hover:bg-[#FAF4E8]/[0.12] border border-[#FAF4E8]/14 text-[#DDD2C1] hover:text-[#EBD08A] flex items-center justify-center transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#DAB45F]' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Serene Owner Approval Ribbon (horizontal swipe chips on mobile) */}
      {readinessPct < 100 && (
        <div className="cs-adm-card px-4 py-3 sm:px-5 flex flex-col sm:flex-row sm:flex-wrap xl:flex-nowrap sm:items-center justify-between gap-2.5 sm:gap-3 overflow-hidden">
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F6EFE2] text-[#946D26] border border-[#DAB45F]/38 tabular-nums shrink-0">
              {approvedCount}/{approvalChecks.length}
            </span>
            <div className="flex-1 sm:flex-none min-w-0">
              <p className="text-xs font-semibold text-[#1F1812] whitespace-nowrap">
                Validation Direction ({readinessPct}%)
              </p>
              <div className="mt-1 w-full sm:w-36 h-1 rounded-full bg-[#ECE3D4] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(4, readinessPct)}%` }}
                  transition={{ duration: 0.7, ease: EASE_APPLE }}
                  className="h-full rounded-full bg-gradient-to-r from-[#946D26] to-[#DAB45F]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto cs-scrollbar-none -mx-4 px-4 pe-8 sm:mx-0 sm:px-0 pb-0.5 sm:pb-0 [mask-image:linear-gradient(to_right,black_0%,black_88%,transparent_100%)] sm:[mask-image:none]">
            {approvalChecks.map((chk) => (
              <button
                key={chk.label}
                type="button"
                onClick={() => onNavigate(chk.mod)}
                className={`px-3 py-1.5 sm:py-1 rounded-full text-[11px] font-medium border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  chk.done
                    ? 'bg-[#EEF7F3] border-[#C2E2D4] text-[#175940]'
                    : 'bg-[#FFFDF9] border-[#1F1812]/12 text-[#3A2F25] hover:border-[#946D26] hover:bg-[#1B140E] hover:text-[#FAF4E8]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    chk.done ? 'bg-[#1E6F50]' : 'bg-[#DAB45F]'
                  }`}
                />
                <span>{chk.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4 Clickable Linear × Apple KPI Tiles (2×2 glanceable cockpit on mobile) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {/* 1. Animated Radial Occupancy Dial */}
        <motion.button
          type="button"
          onClick={() => onNavigate('rooms')}
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.02, ease: EASE_APPLE }}
          className="cs-adm-card-interactive p-3.5 sm:p-5 text-start flex items-center justify-between gap-2 sm:gap-4 cursor-pointer min-w-0"
        >
          <div className="min-w-0">
            <p className="text-[11px] sm:text-[11.5px] font-medium text-[#7A6B5C] truncate">Occupation</p>
            <p className="font-display text-[1.65rem] sm:text-[2.15rem] leading-none text-[#1F1812] mt-1.5 sm:mt-2 tabular-nums">
              {kpis.occupancyPercent}%
            </p>
            <p className="text-[10.5px] sm:text-[11px] text-[#857666] mt-1.5 sm:mt-2 tabular-nums truncate">
              {kpis.occupiedRooms}/{kpis.operationalRooms} ch.
            </p>
          </div>
          <svg viewBox="0 0 74 74" className="w-12 h-12 sm:w-[74px] sm:h-[74px] shrink-0 -rotate-90">
            <defs>
              <linearGradient id="cs-occ-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E8C779" />
                <stop offset="100%" stopColor="#946D26" />
              </linearGradient>
            </defs>
            <circle cx="37" cy="37" r={radius} fill="none" stroke="#EFE7D9" strokeWidth="6" />
            <motion.circle
              cx="37"
              cy="37"
              r={radius}
              fill="none"
              stroke="url(#cs-occ-ring)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: 0.9, ease: EASE_APPLE }}
            />
          </svg>
        </motion.button>

        {/* 2. Arrivals & Departures */}
        <motion.button
          type="button"
          onClick={() => onNavigate('frontdesk')}
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06, ease: EASE_APPLE }}
          className="cs-adm-card-interactive p-3.5 sm:p-5 text-start flex flex-col justify-between cursor-pointer min-w-0"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] sm:text-[11.5px] font-medium text-[#7A6B5C] truncate">Mouvements</p>
            <KeyRound className="w-3.5 h-3.5 text-[#946D26] shrink-0" />
          </div>
          <div className="flex items-center gap-2.5 sm:gap-4 mt-1.5 sm:mt-2.5">
            <span className="inline-flex items-baseline gap-1">
              <span className="font-display text-[1.6rem] sm:text-[2.1rem] leading-none text-[#1F1812] tabular-nums">
                {kpis.arrivalsTodayCount}
              </span>
              <span className="inline-flex items-center text-[10px] sm:text-[11px] text-[#1E6F50] font-medium">
                <ArrowDownLeft className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <span className="hidden sm:inline ms-0.5">arr.</span>
              </span>
            </span>
            <span className="h-4 sm:h-5 w-px bg-[#1F1812]/10" />
            <span className="inline-flex items-baseline gap-1">
              <span className="font-display text-[1.6rem] sm:text-[2.1rem] leading-none text-[#1F1812] tabular-nums">
                {kpis.departuresTodayCount}
              </span>
              <span className="inline-flex items-center text-[10px] sm:text-[11px] text-[#857666] font-medium">
                <ArrowUpRight className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                <span className="hidden sm:inline ms-0.5">dép.</span>
              </span>
            </span>
          </div>
          <p className="text-[10.5px] sm:text-[11px] text-[#857666] mt-1.5 sm:mt-2 tabular-nums truncate">
            {kpis.inHouseCount} séjour · {kpis.pendingReservationsCount} att.
          </p>
        </motion.button>

        {/* 3. Monthly Net Revenue */}
        <motion.button
          type="button"
          onClick={() => onNavigate('finance')}
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.1, ease: EASE_APPLE }}
          className="cs-adm-card-interactive p-3.5 sm:p-5 text-start flex flex-col justify-between cursor-pointer min-w-0"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] sm:text-[11.5px] font-medium text-[#7A6B5C] truncate">Recettes (mois)</p>
            <span className="w-2 h-2 rounded-full bg-[#DAB45F] shrink-0" />
          </div>
          <p className="font-display text-[1.25rem] sm:text-[2rem] leading-tight text-[#1F1812] mt-1.5 sm:mt-2.5 tabular-nums truncate">
            {fmtMoney(kpis.monthlyNetRevenue, data.currency)}
          </p>
          <p className="text-[10.5px] sm:text-[11px] text-[#946D26] mt-1.5 sm:mt-2 font-medium truncate">
            Nets confirmés
          </p>
        </motion.button>

        {/* 4. Attention Items */}
        <motion.button
          type="button"
          onClick={() =>
            onNavigate(
              kpis.dirtyRoomsCount > 0
                ? 'housekeeping'
                : kpis.openEventsCount > 0
                  ? 'dining_events'
                  : 'inquiries'
            )
          }
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.14, ease: EASE_APPLE }}
          className="cs-adm-card-interactive p-3.5 sm:p-5 text-start flex flex-col justify-between cursor-pointer min-w-0"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] sm:text-[11.5px] font-medium text-[#7A6B5C] truncate">À traiter</p>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                attentionCount > 0 ? 'bg-[#883024]' : 'bg-[#1E6F50]'
              }`}
            />
          </div>
          <p
            className={`font-display text-[1.6rem] sm:text-[2.1rem] leading-none mt-1.5 sm:mt-2.5 tabular-nums ${
              attentionCount > 0 ? 'text-[#883024]' : 'text-[#1F1812]'
            }`}
          >
            {attentionCount}
          </p>
          <p className="text-[10.5px] sm:text-[11px] text-[#857666] mt-1.5 sm:mt-2 tabular-nums truncate">
            {attentionCount === 0
              ? 'Tout est dégagé'
              : `${kpis.dirtyRoomsCount} mén. · ${kpis.openEventsCount} év. · ${kpis.openInquiriesCount} msg.`}
          </p>
        </motion.button>
      </div>

      {/* 7-Day Interactive Forecast + Actionable 3-Floor Room Plan */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5">
        {/* 7-Day Forecast (hover desktop + tap mobile with edge-safe tooltip) */}
        <div className={`${PANEL} xl:col-span-5 p-4 sm:p-6 flex flex-col justify-between`}>
          <div className="flex items-center justify-between gap-2 mb-8 sm:mb-7">
            <div className="min-w-0">
              <h2 className="font-serif text-[15.5px] sm:text-[16px] text-[#1F1812]">Prévision sur 7 jours</h2>
              <p className="text-[11px] text-[#857666] mt-0.5 truncate">
                Occupation prévue · Ven / Sam en or
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10.5px] font-medium bg-[#F4EDE2] text-[#6E5F4F] shrink-0">
              En direct
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5 items-end h-40 sm:h-44">
            {forecast.map((f: any, idx: number) => {
              const meta = formatShortWeekday(f.date);
              const isHovered = hoveredDay === f.date;
              const barPct = f.occupancyPct > 0 ? Math.max(12, f.occupancyPct) : 5;
              const tipAlign =
                idx === 0 ? 'start-0' : idx === 6 ? 'end-0' : 'left-1/2 -translate-x-1/2';
              return (
                <button
                  key={f.date}
                  type="button"
                  onMouseEnter={() => setHoveredDay(f.date)}
                  onMouseLeave={() => setHoveredDay(null)}
                  onClick={() => setHoveredDay(isHovered ? null : f.date)}
                  className="relative flex flex-col items-center gap-1.5 sm:gap-2 h-full justify-end cursor-pointer focus:outline-none"
                >
                  <AnimatePresence>
                    {isHovered && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        className={`absolute -top-6 ${tipAlign} z-20 px-2 py-0.5 rounded-lg bg-[#1B140E] text-[#FAF4E8] text-[10px] font-medium whitespace-nowrap shadow-lg tabular-nums pointer-events-none`}
                      >
                        {f.booked || 0} ch. · {f.occupancyPct}%
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <span
                    className={`text-[9.5px] sm:text-[10.5px] font-semibold tabular-nums transition-colors ${
                      isHovered ? 'text-[#946D26]' : 'text-[#5D5043]'
                    }`}
                  >
                    {f.occupancyPct}%
                  </span>
                  <div className="w-full bg-[#F3ECE1] h-24 sm:h-28 rounded-lg sm:rounded-xl flex items-end overflow-hidden p-0.5">
                    <motion.div
                      initial={prefersReduced ? false : { height: '4%' }}
                      animate={{ height: `${barPct}%` }}
                      transition={{ duration: 0.6, delay: idx * 0.04, ease: EASE_APPLE }}
                      className={`w-full rounded-[6px] sm:rounded-[9px] ${
                        meta.isWeekend
                          ? 'bg-gradient-to-t from-[#946D26] to-[#E5C272]'
                          : 'bg-gradient-to-t from-[#1B140E] to-[#4A3623]'
                      }`}
                    />
                  </div>
                  <div className="text-center leading-tight">
                    <span
                      className={`block text-[9.5px] sm:text-[10px] font-semibold ${
                        meta.isWeekend ? 'text-[#946D26]' : 'text-[#7A6B5C]'
                      }`}
                    >
                      {meta.day}
                    </span>
                    <span className="block text-[9.5px] sm:text-[10px] text-[#9A8B7A] tabular-nums">{meta.num}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive 3-Floor Room Plan */}
        <div className={`${PANEL} xl:col-span-7 p-4 sm:p-6 flex flex-col justify-between gap-4`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-[15.5px] sm:text-[16px] text-[#1F1812]">
                Plan des étages ({roomsList.length} chambres)
              </h2>
              <p className="text-[11px] text-[#857666] mt-0.5">
                <span className="sm:hidden">Touchez une chambre pour modifier son état.</span>
                <span className="hidden sm:inline">Cliquez sur une chambre pour modifier rapidement son état.</span>
              </p>
            </div>

            {/* Apple Segmented Floor Control */}
            <div className="grid grid-cols-4 sm:inline-flex items-center p-1 rounded-xl bg-[#F3ECE1] border border-[#1F1812]/[0.06] w-full sm:w-auto">
              {(
                [
                  [0, 'Tous'],
                  [1, 'É1'],
                  [2, 'É2'],
                  [3, 'É3'],
                ] as const
              ).map(([fl, label]) => {
                const active = floorFilter === fl;
                return (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => setFloorFilter(fl)}
                    className={`relative px-2.5 py-1.5 sm:py-1 text-[11px] font-medium rounded-lg transition-colors cursor-pointer ${
                      active ? 'text-[#1F1812] font-semibold' : 'text-[#7A6B5C] hover:text-[#1F1812]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="cs-floor-seg"
                        transition={prefersReduced ? { duration: 0.01 } : SPRING_SOFT}
                        className="absolute inset-0 rounded-lg bg-[#FFFDF9] shadow-[0_1px_3px_rgba(27,20,14,0.12)]"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3.5 sm:space-y-3">
            {visibleFloors.map(({ floor, rooms }) => (
              <div key={floor} className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-3">
                <span className="sm:w-14 shrink-0 sm:pt-2 text-[10.5px] sm:text-[11px] font-semibold uppercase sm:normal-case tracking-[0.08em] sm:tracking-normal text-[#857666]">
                  Étage {floor}
                </span>
                <div className="grid grid-cols-5 sm:flex sm:flex-wrap gap-1.5 sm:gap-2 flex-1">
                  {rooms.map((rm: any) => {
                    const isSelected = selectedRoom?.id === rm.id;
                    const isMaint = rm.is_blocked || rm.status === 'Maintenance';
                    const isOcc = rm.status === 'Occupied';
                    const isDirty = rm.housekeeping_status === 'Dirty';
                    const dotColor = isMaint
                      ? 'bg-amber-500'
                      : isOcc
                        ? 'bg-[#DAB45F]'
                        : isDirty
                          ? 'bg-[#883024]'
                          : 'bg-[#1E6F50]';
                    const tileCls = isOcc
                      ? 'bg-[#1B140E] border-[#1B140E] text-[#FAF4E8]'
                      : isMaint
                        ? 'bg-[#FEF7E6] border-[#EED397] text-[#7D5108]'
                        : isDirty
                          ? 'bg-[#FDF2F0] border-[#EBC4BD] text-[#883024]'
                          : 'bg-[#F8F3EB] border-[#1F1812]/[0.09] text-[#1F1812] hover:bg-[#FFFDF9] hover:border-[#946D26]/50';
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => setSelectedRoom(isSelected ? null : rm)}
                        title={`Ch. ${rm.room_number} · ${rm.room_type_name}`}
                        className={`h-10 sm:h-9 px-1.5 sm:px-2.5 sm:min-w-[52px] text-[11.5px] font-semibold tabular-nums border rounded-xl inline-flex items-center justify-center gap-1 sm:gap-1.5 active:scale-95 transition-all cursor-pointer ${tileCls} ${
                          isSelected ? 'ring-2 ring-[#946D26] ring-offset-1 ring-offset-[#FFFDF9]' : ''
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                        <span>{rm.room_number}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Inline Action Pop-Strip when a Room is Clicked/Tapped */}
          <AnimatePresence mode="wait">
            {selectedRoom ? (
              <motion.div
                key={selectedRoom.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.16 }}
                className="p-3.5 sm:px-4 sm:py-3 rounded-xl bg-[#F5EFE6] border border-[#DAB45F]/38 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2 min-w-0">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="font-semibold text-[#1F1812] tabular-nums">
                        Chambre {selectedRoom.room_number}
                      </span>
                      <Badge value={selectedRoom.is_blocked ? 'Maintenance' : selectedRoom.status} />
                      <Badge value={selectedRoom.housekeeping_status} />
                    </div>
                    <p className="text-[11px] text-[#6E5F4F] mt-1 truncate">
                      {selectedRoom.room_type_name} · Étage {selectedRoom.floor}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRoom(null)}
                    aria-label="Fermer"
                    className="sm:hidden p-1.5 rounded-lg text-[#7A6B5C] hover:text-[#1F1812] shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-1.5">
                  {selectedRoom.housekeeping_status !== 'Clean' ? (
                    <button
                      type="button"
                      disabled={roomBusy}
                      onClick={() => void quickUpdateRoom(selectedRoom, { housekeeping_status: 'Clean' })}
                      className="min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-lg bg-[#1E6F50] text-white text-[11.5px] sm:text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3" /> Propre
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={roomBusy}
                      onClick={() => void quickUpdateRoom(selectedRoom, { housekeeping_status: 'Dirty' })}
                      className="min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-lg bg-[#FFFDF9] border border-[#1F1812]/12 text-[#883024] text-[11.5px] sm:text-[11px] font-medium inline-flex items-center justify-center cursor-pointer"
                    >
                      À nettoyer
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={roomBusy}
                    onClick={() =>
                      void quickUpdateRoom(selectedRoom, {
                        is_blocked: selectedRoom.is_blocked ? 0 : 1,
                        status: selectedRoom.is_blocked ? 'Available' : 'Maintenance',
                      })
                    }
                    className="min-h-[38px] sm:min-h-0 px-3 py-2 sm:py-1.5 rounded-xl sm:rounded-lg bg-[#FFFDF9] border border-[#1F1812]/12 text-[#1F1812] text-[11.5px] sm:text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Wrench className="w-3 h-3 text-[#946D26]" />
                    {selectedRoom.is_blocked ? 'Remettre libre' : 'Maintenance'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRoom(null)}
                    aria-label="Fermer"
                    className="hidden sm:inline-flex p-1.5 rounded-lg text-[#7A6B5C] hover:text-[#1F1812] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            ) : (
              <div className="pt-2.5 border-t border-[#1F1812]/[0.06] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#7A6B5C]">
                {[
                  ['bg-[#1E6F50]', 'Libre'],
                  ['bg-[#DAB45F]', 'Occupée'],
                  ['bg-[#883024]', 'À nettoyer'],
                  ['bg-amber-500', 'Maintenance'],
                ].map(([dot, label]) => (
                  <span key={label} className="inline-flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${dot}`} />
                    {label}
                  </span>
                ))}
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Operational Pulse — Recent Reservations + Today's Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <div className={`${PANEL} lg:col-span-8 overflow-hidden`}>
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#1F1812]/[0.07] flex items-center justify-between">
            <h2 className="font-serif text-[15.5px] sm:text-[16px] text-[#1F1812]">Dernières réservations</h2>
            <button
              type="button"
              onClick={() => onNavigate('reservations')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#946D26] hover:text-[#70511B] transition-colors cursor-pointer"
            >
              <span>Tout voir</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentReservations.length === 0 ? (
            <div className="py-10 sm:py-12 px-5 sm:px-6 flex flex-col items-center text-center gap-2.5">
              <span className="w-11 h-11 rounded-2xl bg-[#F4EDE2] text-[#946D26] flex items-center justify-center">
                <CalendarDays className="w-5 h-5" />
              </span>
              <p className="text-sm font-medium text-[#1F1812]">Aucune réservation pour l’instant</p>
              <p className="text-xs text-[#857666] max-w-xs leading-relaxed">
                Les demandes envoyées depuis le site public ou créées à la réception apparaîtront ici en direct.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('reservations')}
                className="mt-1 px-4 py-2.5 sm:py-2 rounded-xl text-xs font-medium bg-[#1B140E] text-[#EED492] hover:bg-[#2A2017] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Créer une réservation
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#1F1812]/[0.055]">
              {recentReservations.map((r: any) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setFolioId(r.id)}
                  className="group w-full px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 sm:gap-4 text-start hover:bg-[#F6F0E6]/65 active:bg-[#F2EADA] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#F3ECE1] text-[#1F1812] text-[11px] font-semibold flex items-center justify-center shrink-0">
                      {getGuestInitials(r.guest_name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-[#1F1812] truncate">
                          {r.guest_name}
                        </span>
                        <span className="text-[11px] text-[#857666] tabular-nums hidden sm:inline">
                          {r.reference}
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-[11.5px] text-[#7A6B5C] tabular-nums truncate">
                        {r.check_in} → {r.check_out} · {r.nights}n
                        {r.room_number ? ` · Ch. ${r.room_number}` : ''}
                      </p>
                      <p className="md:hidden text-[11px] font-semibold text-[#1F1812] tabular-nums mt-0.5">
                        {fmtMoney(r.total_amount)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                    <span className="hidden md:inline text-xs font-semibold text-[#1F1812] tabular-nums">
                      {fmtMoney(r.total_amount)}
                    </span>
                    <Badge value={r.status} />
                    <ChevronRight className="hidden sm:block w-4 h-4 text-[#B5A592] group-hover:text-[#946D26] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Today's Desk with Apple Segmented Toggle */}
        <div className={`${PANEL} lg:col-span-4 p-4 sm:p-5 flex flex-col gap-3.5 sm:gap-4`}>
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-[16px] text-[#1F1812]">Réception du jour</h2>
            <button
              type="button"
              onClick={() => onNavigate('frontdesk')}
              className="text-xs font-medium text-[#946D26] hover:text-[#70511B] cursor-pointer"
            >
              Ouvrir
            </button>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F3ECE1] border border-[#1F1812]/[0.06] text-xs">
            {(
              [
                ['arrivals', `Arrivées (${arrivalsToday.length})`],
                ['departures', `Départs (${departuresToday.length})`],
              ] as const
            ).map(([k, label]) => {
              const active = pulseTab === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPulseTab(k)}
                  className={`relative py-1.5 rounded-lg text-[11.5px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-[#1F1812] font-semibold' : 'text-[#7A6B5C]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="cs-pulse-seg"
                      transition={prefersReduced ? { duration: 0.01 } : SPRING_SOFT}
                      className="absolute inset-0 rounded-lg bg-[#FFFDF9] shadow-[0_1px_3px_rgba(27,20,14,0.12)]"
                    />
                  )}
                  <span className="relative z-10 tabular-nums">{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 flex flex-col">
            {pulseItems.length === 0 ? (
              <div className="flex-1 py-10 flex flex-col items-center justify-center text-center gap-2 text-xs">
                <Clock3 className="w-5 h-5 text-[#B4A38D]" />
                <p className="text-[#7A6B5C]">
                  {pulseTab === 'arrivals'
                    ? 'Aucune arrivée attendue aujourd’hui.'
                    : 'Aucun départ prévu aujourd’hui.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#1F1812]/[0.06] text-xs">
                {pulseItems.map((item: any) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFolioId(item.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-2 hover:text-[#946D26] transition-colors cursor-pointer"
                  >
                    <span className="font-medium text-[#1F1812] truncate">{item.guest_name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F3ECE1] text-[#5F5244] text-[11px] font-medium tabular-nums shrink-0">
                      Ch. {item.room_number || '—'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ReservationFolioDrawer
        reservationId={folioId}
        onClose={() => setFolioId(null)}
        onUpdated={() => void load(true)}
      />
    </div>
  );
}

// =========================================================================
// 2. RESERVATIONS + INTERACTIVE FLOOR-GROUPED TAPE CHART + FOLIO DRAWER
// =========================================================================
export function ReservationsModule() {
  const [tab, setTab] = useState<'list' | 'calendar'>('list');
  const [reservations, setReservations] = useState<any[]>([]);
  const [roomTypes, setRoomTypes] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [folioId, setFolioId] = useState<number | null>(null);

  const [calStart, setCalStart] = useState(getTodayIso());
  const [calData, setCalData] = useState<any>(null);

  const today = getTodayIso();
  const [form, setForm] = useState({
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    roomSlug: 'chambre-balcon-vue-mer',
    checkIn: today,
    checkOut: addDaysIso(today, 2),
    adults: 2,
    source: 'Réception',
  });
  const [msg, setMsg] = useState('');

  const loadList = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    const [res, roomsOv] = await Promise.all([
      adminFetch(`/reservations?${params.toString()}`),
      adminFetch('/rooms/overview'),
    ]);
    setReservations(res.reservations || []);
    setRoomTypes(roomsOv.roomTypes || []);
  }, [statusFilter, search]);

  const loadCal = useCallback(async () => {
    const res = await adminFetch(`/reservations/calendar?start=${calStart}&days=14`);
    setCalData(res);
  }, [calStart]);

  useEffect(() => {
    if (tab === 'list') void loadList();
    else void loadCal();
  }, [tab, loadList, loadCal]);

  const handleStatus = async (id: number, status: string) => {
    await adminFetch(`/reservations/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    void loadList();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      const res = await adminFetch('/reservations', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setMsg(`Réservation ${res.reference} créée.`);
      setShowCreate(false);
      setForm((f) => ({ ...f, guestName: '', guestEmail: '', guestPhone: '' }));
      void loadList();
    } catch (err: any) {
      setMsg(err?.message || 'Erreur lors de la création.');
    }
  };

  const calDays = Array.from({ length: 14 }, (_, i) => addDaysIso(calStart, i));

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-3.5 sm:gap-4">
        <div>
          <h1 className="font-display text-[1.45rem] sm:text-[1.85rem] text-[#1F1812] leading-tight">
            Réservations &amp; Planning
          </h1>
          <p className="text-xs text-[#7A6B5C] mt-1">
            Touchez un séjour pour ouvrir son folio : chambre, extras et paiements.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
          <div className="grid grid-cols-2 sm:inline-flex items-center p-1 rounded-xl bg-[#EAE1D2] border border-[#1F1812]/[0.06]">
            {(
              [
                ['list', 'Registre', null],
                ['calendar', 'Tape Chart 14j', CalendarDays],
              ] as const
            ).map(([k, label, Icon]) => {
              const active = tab === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`relative px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active ? 'text-[#1F1812] font-semibold' : 'text-[#6E5F4F] hover:text-[#1F1812]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="cs-res-view-seg"
                      transition={SPRING_SOFT}
                      className="absolute inset-0 rounded-lg bg-[#FFFDF9] shadow-[0_1px_3px_rgba(27,20,14,0.12)]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
                    {Icon && <Icon className="w-3.5 h-3.5 text-[#946D26]" />}
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="h-11 sm:h-9 px-4 rounded-xl text-xs font-semibold bg-[#1B140E] hover:bg-[#2A2017] text-[#EED492] shadow-[0_8px_20px_-10px_rgba(18,12,8,0.55)] inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nouvelle réservation
          </button>
        </div>
      </div>

      <AnimatePresence>
        {msg && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="px-4 py-3 text-xs rounded-xl border border-[#DAB45F]/50 bg-[#FBF5E8] text-[#1F1812] flex items-center justify-between"
          >
            <span className="font-medium">{msg}</span>
            <button type="button" onClick={() => setMsg('')} className="text-[#857666] hover:text-[#1F1812] cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCreate && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_APPLE }}
            onSubmit={handleCreate}
            className={`${PANEL} p-5 space-y-4 text-xs`}
          >
            <div className="flex items-center justify-between">
              <p className="font-serif text-[15px] text-[#1F1812]">Créer une réservation directe</p>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 rounded-lg text-[#857666] hover:text-[#1F1812] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#6E5F4F]">Nom complet *</span>
                <input
                  type="text"
                  required
                  placeholder="Ex. Karim Benali"
                  value={form.guestName}
                  onChange={(e) => setForm({ ...form, guestName: e.target.value })}
                  className="w-full px-3 py-2 border"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#6E5F4F]">E-mail</span>
                <input
                  type="email"
                  placeholder="client@exemple.dz"
                  value={form.guestEmail}
                  onChange={(e) => setForm({ ...form, guestEmail: e.target.value })}
                  className="w-full px-3 py-2 border"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#6E5F4F]">Téléphone</span>
                <input
                  type="tel"
                  placeholder="+213 …"
                  value={form.guestPhone}
                  onChange={(e) => setForm({ ...form, guestPhone: e.target.value })}
                  className="w-full px-3 py-2 border"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#6E5F4F]">Catégorie</span>
                <select
                  value={form.roomSlug}
                  onChange={(e) => setForm({ ...form, roomSlug: e.target.value })}
                  className="w-full px-3 py-2 border"
                >
                  {roomTypes.map((rt) => (
                    <option key={rt.slug} value={rt.slug}>
                      {rt.name_fr}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#6E5F4F]">Arrivée</span>
                <input
                  type="date"
                  value={form.checkIn}
                  onChange={(e) => setForm({ ...form, checkIn: e.target.value })}
                  className="w-full px-3 py-2 border tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#6E5F4F]">Départ</span>
                <input
                  type="date"
                  value={form.checkOut}
                  onChange={(e) => setForm({ ...form, checkOut: e.target.value })}
                  className="w-full px-3 py-2 border tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-medium text-[#6E5F4F]">Adultes</span>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={form.adults}
                  onChange={(e) => setForm({ ...form, adults: Number(e.target.value) })}
                  className="w-full px-3 py-2 border tabular-nums"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="w-full h-[38px] px-4 rounded-xl bg-gradient-to-b from-[#E8C779] to-[#CEA347] text-[#130D08] font-semibold hover:brightness-105 cursor-pointer"
                >
                  Enregistrer le dossier
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {tab === 'list' ? (
        <div className={`${PANEL} overflow-hidden`}>
          <div className="p-4 border-b border-[#1F1812]/[0.07] flex flex-wrap items-center gap-2.5 bg-[#FAF6F0]/75">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#948676] absolute start-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher référence CS-…, nom, e-mail, téléphone…"
                className="w-full ps-9 pe-3 py-2 text-xs border"
              />
            </div>
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-1 overflow-x-auto cs-scrollbar-none w-full sm:w-auto -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5 sm:pb-0">
              {(
                [
                  ['All', 'Toutes'],
                  ['Pending', 'En attente'],
                  ['Confirmed', 'Confirmées'],
                  ['Checked In', 'En séjour'],
                  ['Checked Out', 'Terminées'],
                  ['Cancelled', 'Annulées'],
                ] as const
              ).map(([s, label]) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 text-[11.5px] font-medium rounded-full border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    statusFilter === s
                      ? 'bg-[#1B140E] text-[#FAF4E8] border-[#1B140E]'
                      : 'bg-[#FFFDF9] text-[#6A5C4E] border-[#1F1812]/10 hover:border-[#946D26]/45 hover:text-[#1F1812]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Native Mobile Reservation Card List */}
          <div className="md:hidden divide-y divide-[#1F1812]/[0.06]">
            {reservations.map((r) => (
              <div key={r.id} className="p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#F3ECE1] text-[#1F1812] text-[11px] font-semibold flex items-center justify-center shrink-0">
                      {getGuestInitials(r.guest_name)}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-[13.5px] text-[#1F1812] truncate">{r.guest_name}</p>
                      <p className="text-[11px] text-[#857666] tabular-nums truncate">
                        {r.reference}
                        {r.guest_phone ? ` · ${r.guest_phone}` : ''}
                      </p>
                    </div>
                  </div>
                  <Badge value={r.status} />
                </div>

                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-[#F8F3EB] text-[11px]">
                  <div className="min-w-0">
                    <p className="text-[#857666]">Chambre</p>
                    <p className="font-medium text-[#1F1812] truncate">{r.room_type_name}</p>
                    <p className="text-[#946D26] font-medium">Ch. {r.room_number || 'Non assignée'}</p>
                  </div>
                  <div className="min-w-0 text-end">
                    <p className="text-[#857666]">Séjour · Total</p>
                    <p className="font-medium tabular-nums text-[#1F1812]">
                      {r.check_in.slice(5)} → {r.check_out.slice(5)} ({r.nights}n)
                    </p>
                    <p className="font-semibold tabular-nums text-[#1F1812]">{fmtMoney(r.total_amount)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setFolioId(r.id)}
                    className="flex-1 min-h-[38px] px-3 py-2 border border-[#1F1812]/14 bg-[#FFFDF9] text-[#1F1812] font-medium rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#946D26]" />
                    Ouvrir folio
                  </button>
                  {r.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => void handleStatus(r.id, 'Confirmed')}
                      className="flex-1 min-h-[38px] px-3 py-2 bg-[#1E6F50] text-white font-semibold rounded-xl cursor-pointer"
                    >
                      Confirmer
                    </button>
                  )}
                  {r.status === 'Confirmed' && (
                    <button
                      type="button"
                      onClick={() => void handleStatus(r.id, 'Checked In')}
                      className="flex-1 min-h-[38px] px-3 py-2 bg-[#1B140E] text-[#EED492] font-semibold rounded-xl cursor-pointer"
                    >
                      Check-In
                    </button>
                  )}
                </div>
              </div>
            ))}
            {reservations.length === 0 && (
              <div className="py-12 px-4 text-center text-xs text-[#857666]">
                Aucune réservation correspondant aux filtres.
              </div>
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F6F0E6] text-stone-600 border-b border-[#1F1812]/[0.08]">
                <tr>
                  <th className="py-2.5 px-4 text-start font-medium">Réf.</th>
                  <th className="py-2.5 px-4 text-start font-medium">Client</th>
                  <th className="py-2.5 px-4 text-start font-medium">Chambre</th>
                  <th className="py-2.5 px-4 text-start font-medium">Dates</th>
                  <th className="py-2.5 px-4 text-start font-medium">Folio</th>
                  <th className="py-2.5 px-4 text-start font-medium">Statut</th>
                  <th className="py-2.5 px-4 text-end font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1812]/[0.055]">
                {reservations.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FBF7F0]">
                    <td className="py-3 px-4 font-semibold text-[#1B140E] tabular-nums">{r.reference}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#1F1812]">{r.guest_name}</p>
                      <p className="text-[11px] text-stone-500">{r.guest_phone || r.guest_email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p>{r.room_type_name}</p>
                      <p className="text-[11px] text-[#946D26]">Ch. {r.room_number || 'Non assignée'}</p>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      {r.check_in} → {r.check_out} ({r.nights}n)
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <p className="font-semibold">{fmtMoney(r.total_amount)}</p>
                      <p className="text-[10px] text-stone-500">{r.payment_status}</p>
                    </td>
                    <td className="py-3 px-4">
                      <Badge value={r.status} />
                    </td>
                    <td className="py-3 px-4 text-end space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setFolioId(r.id)}
                        className="px-2.5 py-1 border border-[#DCD3C2] hover:border-[#946D26] rounded-[2px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        Folio
                      </button>
                      {r.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => void handleStatus(r.id, 'Confirmed')}
                          className="px-2.5 py-1 bg-[#1E6F50] hover:bg-[#175940] text-white rounded-[2px] cursor-pointer"
                        >
                          Confirmer
                        </button>
                      )}
                      {r.status === 'Confirmed' && (
                        <button
                          type="button"
                          onClick={() => void handleStatus(r.id, 'Checked In')}
                          className="px-2.5 py-1 bg-[#1B140E] text-[#DAB45F] rounded-[2px] cursor-pointer"
                        >
                          Check-In
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {reservations.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-stone-400">
                      Aucune réservation correspondant aux filtres.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Floor-Grouped Interactive Tape Chart with Fri/Sat Weekend Highlighting */
        <div className={`${PANEL} overflow-hidden`}>
          <div className="p-3.5 sm:p-4 border-b border-[#1F1812]/[0.08] bg-[#FBF7F0] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 text-xs w-full sm:w-auto justify-between sm:justify-start">
              <div className="flex items-center gap-2">
                <span className="font-medium text-[#5C4F42]">Début :</span>
                <input
                  type="date"
                  value={calStart}
                  onChange={(e) => setCalStart(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-[#DCD3C2] rounded-xl tabular-nums"
                />
              </div>
              <span className="sm:hidden text-[10.5px] font-medium text-[#946D26]">Glissez →</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6E5F4F]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#1B140E]" /> En séjour
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#946D26]" /> Confirmée
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> En attente
              </span>
              <span className="text-[#8E7F6F]">Ven/Sam ombrés</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-[#F6F0E6] border-b border-[#1F1812]/[0.08]">
                  <th className="p-2 sm:p-2.5 text-start border-e border-[#1F1812]/[0.08] sticky start-0 z-10 bg-[#F6F0E6] min-w-[82px] sm:min-w-[155px]">
                    <span className="sm:hidden">Ch.</span>
                    <span className="hidden sm:inline">Chambre / Catégorie</span>
                  </th>
                  {calDays.map((d) => {
                    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
                    const isWe = dow === 5 || dow === 6;
                    return (
                      <th
                        key={d}
                        className={`p-1.5 sm:p-2 text-center border-e border-[#EFE9DC] min-w-[46px] sm:min-w-[58px] tabular-nums ${
                          isWe ? 'bg-[#EFE6D4] text-[#883024]' : ''
                        }`}
                      >
                        {d.slice(5)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F1812]/[0.055]">
                {(calData?.rooms || []).map((rm: any) => (
                  <tr key={rm.id}>
                    <td className="p-2 border-e border-[#1F1812]/[0.08] sticky start-0 bg-white">
                      <span className="font-semibold text-[#1F1812] tabular-nums">Ch. {rm.room_number}</span>
                      <span className="text-[10px] text-stone-400 ms-1.5">É{rm.floor}</span>
                    </td>
                    {calDays.map((d) => {
                      const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
                      const isWe = dow === 5 || dow === 6;
                      const booking = (calData?.reservations || []).find(
                        (res: any) => res.room_id === rm.id && res.check_in <= d && res.check_out > d
                      );
                      const cellClass =
                        rm.is_blocked || rm.status === 'Maintenance'
                          ? 'bg-amber-100 text-amber-900'
                          : booking
                            ? booking.status === 'Checked In'
                              ? 'bg-[#1B140E] text-[#DAB45F] cursor-pointer'
                              : booking.status === 'Confirmed'
                                ? 'bg-[#946D26] text-white cursor-pointer'
                                : 'bg-amber-200 text-amber-950 cursor-pointer'
                            : isWe
                              ? 'bg-[#FAF6EE]'
                              : 'bg-white';
                      return (
                        <td
                          key={d}
                          onClick={() => booking && setFolioId(booking.id)}
                          title={booking ? `${booking.reference} — ${booking.guest_name} (${booking.status})` : 'Libre'}
                          className={`p-1 text-center border-e border-[#1F1812]/[0.055] font-medium ${cellClass}`}
                        >
                          {booking ? booking.guest_name.split(' ')[0].slice(0, 6) : rm.is_blocked ? 'MAINT' : ''}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ReservationFolioDrawer
        reservationId={folioId}
        onClose={() => setFolioId(null)}
        onUpdated={() => {
          if (tab === 'list') void loadList();
          else void loadCal();
        }}
      />
    </div>
  );
}

// =========================================================================
// 3. FRONT DESK (CHECK-IN / CHECK-OUT)
// =========================================================================
export function FrontDeskModule() {
  const [data, setData] = useState<any>(null);
  const [folioId, setFolioId] = useState<number | null>(null);
  const [mobileLane, setMobileLane] = useState<'arrivals' | 'inHouse' | 'departures'>('arrivals');

  const load = useCallback(async () => {
    const res = await adminFetch('/frontdesk/today');
    setData(res);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const checkIn = async (id: number) => {
    await adminFetch(`/frontdesk/checkin/${id}`, { method: 'POST' });
    void load();
  };

  const checkOut = async (id: number) => {
    await adminFetch(`/frontdesk/checkout/${id}`, { method: 'POST' });
    void load();
  };

  if (!data) return <div className="p-8 text-sm text-stone-500">Chargement de la réception…</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="font-display text-[1.45rem] sm:text-2xl text-[#1F1812] flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-[#946D26] shrink-0" />
          <span>Réception du jour</span>
        </h1>
        <p className="text-xs text-[#7A6B5C] mt-1">{formatFrenchLongDate(data.today)}</p>
      </div>

      {/* Apple 3-Segment Mobile Switcher */}
      <div className="lg:hidden grid grid-cols-3 p-1 rounded-xl bg-[#EAE1D2] border border-[#1F1812]/[0.06] text-[11.5px]">
        {(
          [
            ['arrivals', `Arrivées (${data.arrivals.length})`],
            ['inHouse', `Présents (${data.inHouse.length})`],
            ['departures', `Départs (${data.departures.length})`],
          ] as const
        ).map(([key, label]) => {
          const active = mobileLane === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setMobileLane(key)}
              className={`relative py-2 rounded-lg font-medium transition-colors cursor-pointer ${
                active ? 'text-[#1F1812] font-semibold' : 'text-[#6E5F4F]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="cs-fd-seg"
                  transition={SPRING_SOFT}
                  className="absolute inset-0 rounded-lg bg-[#FFFDF9] shadow-[0_1px_3px_rgba(27,20,14,0.12)]"
                />
              )}
              <span className="relative z-10 tabular-nums">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <div className={`${PANEL} p-4 sm:p-5 space-y-3 ${mobileLane !== 'arrivals' ? 'hidden lg:block' : ''}`}>
          <h2 className="font-serif text-base text-[#1F1812]">Arrivées ({data.arrivals.length})</h2>
          {data.arrivals.map((r: any) => (
            <div key={r.id} className="p-3.5 rounded-xl border border-[#EFE9DC] bg-[#FBF7F0] text-xs space-y-2.5">
              <div className="flex justify-between gap-2">
                <button type="button" onClick={() => setFolioId(r.id)} className="font-semibold hover:text-[#946D26] text-start truncate cursor-pointer">
                  {r.guest_name}
                </button>
                <span className="tabular-nums text-stone-500 shrink-0">{r.reference}</span>
              </div>
              <p className="text-stone-600">{r.room_type_name} · Ch. {r.room_number || 'Auto'}</p>
              <button
                type="button"
                onClick={() => void checkIn(r.id)}
                className="w-full min-h-[40px] py-2 bg-[#1B140E] text-[#EED492] font-semibold inline-flex items-center justify-center gap-1.5 rounded-xl cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Check-In
              </button>
            </div>
          ))}
          {data.arrivals.length === 0 && (
            <div className="py-10 text-center text-xs text-[#857666]">Aucune arrivée en attente.</div>
          )}
        </div>

        <div className={`${PANEL} p-4 sm:p-5 space-y-3 ${mobileLane !== 'inHouse' ? 'hidden lg:block' : ''}`}>
          <h2 className="font-serif text-base text-[#1F1812]">Clients présents ({data.inHouse.length})</h2>
          {data.inHouse.map((r: any) => (
            <div key={r.id} className="p-3.5 rounded-xl border border-[#EFE9DC] bg-[#FBF7F0] text-xs space-y-2.5">
              <div className="flex justify-between items-center gap-2">
                <button type="button" onClick={() => setFolioId(r.id)} className="font-semibold hover:text-[#946D26] text-start truncate cursor-pointer">
                  {r.guest_name}
                </button>
                <Badge value={`Ch. ${r.room_number || '?'}`} />
              </div>
              <p className="text-stone-500">Départ : {r.check_out}</p>
              <button
                type="button"
                onClick={() => void checkOut(r.id)}
                className="w-full min-h-[40px] py-2 border border-[#1B140E]/25 bg-[#FFFDF9] text-[#1B140E] font-medium inline-flex items-center justify-center gap-1.5 rounded-xl cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Check-Out &amp; Ménage
              </button>
            </div>
          ))}
          {data.inHouse.length === 0 && (
            <div className="py-10 text-center text-xs text-[#857666]">Aucun client enregistré en chambre.</div>
          )}
        </div>

        <div className={`${PANEL} p-4 sm:p-5 space-y-3 ${mobileLane !== 'departures' ? 'hidden lg:block' : ''}`}>
          <h2 className="font-serif text-base text-[#1F1812]">Départs du jour ({data.departures.length})</h2>
          {data.departures.map((r: any) => (
            <div key={r.id} className="p-3.5 rounded-xl border border-[#EFE9DC] bg-[#FBF7F0] text-xs space-y-2.5">
              <div className="flex justify-between gap-2">
                <button type="button" onClick={() => setFolioId(r.id)} className="font-semibold hover:text-[#946D26] text-start truncate cursor-pointer">
                  {r.guest_name}
                </button>
                <span className="shrink-0 tabular-nums">Ch. {r.room_number}</span>
              </div>
              <p className="text-stone-500 tabular-nums">Solde : {fmtMoney(r.total_amount - r.paid_amount)}</p>
              <button
                type="button"
                onClick={() => void checkOut(r.id)}
                className="w-full min-h-[40px] py-2 bg-[#883024] text-white font-semibold rounded-xl cursor-pointer"
              >
                Finaliser le Check-Out
              </button>
            </div>
          ))}
          {data.departures.length === 0 && (
            <div className="py-10 text-center text-xs text-[#857666]">Aucun départ attendu aujourd’hui.</div>
          )}
        </div>
      </div>

      <ReservationFolioDrawer
        reservationId={folioId}
        onClose={() => setFolioId(null)}
        onUpdated={() => void load()}
      />
    </div>
  );
}

// =========================================================================
// 4. ROOMS, INVENTORY & SEASONAL PRICING
// =========================================================================
export function RoomsRatesModule() {
  const [data, setData] = useState<any>(null);
  const [ruleForm, setRuleForm] = useState({
    name: '',
    room_type_slug: '',
    rule_type: 'seasonal',
    start_date: getTodayIso(),
    end_date: addDaysIso(getTodayIso(), 14),
    price_override: '',
  });
  const [savedNotice, setSavedNotice] = useState('');

  const load = useCallback(async () => {
    const res = await adminFetch('/rooms/overview');
    setData(res);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateRoomType = async (rt: any, patch: Record<string, any>) => {
    await adminFetch(`/room-types/${rt.slug}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    setSavedNotice(`Catégorie ${rt.name_fr} mise à jour.`);
    void load();
  };

  const toggleBlockRoom = async (rm: any) => {
    await adminFetch(`/rooms/${rm.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        is_blocked: rm.is_blocked ? 0 : 1,
        status: rm.is_blocked ? 'Available' : 'Maintenance',
        blocked_reason: rm.is_blocked ? '' : 'Maintenance préventive',
      }),
    });
    void load();
  };

  const addPricingRule = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminFetch('/pricing-rules', {
      method: 'POST',
      body: JSON.stringify({
        ...ruleForm,
        room_type_slug: ruleForm.room_type_slug || null,
        price_override: ruleForm.price_override ? Number(ruleForm.price_override) : null,
      }),
    });
    setRuleForm((f) => ({ ...f, name: '', price_override: '' }));
    void load();
  };

  if (!data) return <div className="p-8 text-sm text-stone-500">Chargement des chambres…</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-[1.45rem] sm:text-2xl text-[#1F1812] flex items-center gap-2.5">
          <BedDouble className="w-5 h-5 text-[#946D26] shrink-0" />
          <span>Chambres &amp; Tarification</span>
        </h1>
        {savedNotice && <span className="text-xs text-[#946D26] font-semibold">{savedNotice}</span>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
        {data.roomTypes.map((rt: any) => (
          <div key={rt.slug} className={`${PANEL} p-4 sm:p-5 space-y-4 text-xs`}>
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <img src={rt.image_url} alt={rt.name_fr} className="w-16 h-12 rounded-xl object-cover border border-[#1F1812]/[0.08] shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-serif text-[15px] sm:text-base text-[#1F1812] leading-snug">{rt.name_fr}</h2>
                  <p className="text-stone-500">Max {rt.max_guests} voyageurs</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void updateRoomType(rt, { rate_confirmed: rt.rate_confirmed ? 0 : 1 })}
                className={`px-2.5 py-1 border rounded-full whitespace-nowrap shrink-0 font-medium cursor-pointer ${
                  rt.rate_confirmed
                    ? 'bg-[#EEF7F3] border-[#C2E2D4] text-[#175940]'
                    : 'bg-[#FEF7E6] border-[#EED397] text-[#8A5A0A]'
                }`}
              >
                {rt.rate_confirmed ? 'Tarif validé ✓' : 'Valider le tarif'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-stone-500 mb-1">Tarif semaine (DZD)</label>
                <input
                  type="number"
                  defaultValue={rt.base_price}
                  onBlur={(e) => void updateRoomType(rt, { base_price: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#DCD3C2] rounded-[2px] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-stone-500 mb-1">Week-end Ven/Sam (DZD)</label>
                <input
                  type="number"
                  defaultValue={rt.weekend_price || ''}
                  onBlur={(e) => void updateRoomType(rt, { weekend_price: Number(e.target.value) || null })}
                  className="w-full px-3 py-2 border border-[#DCD3C2] rounded-[2px] tabular-nums"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className={`${PANEL} p-5 space-y-4`}>
        <h2 className="font-serif text-base text-[#1F1812]">Règles tarifaires saisonnières &amp; blocages</h2>
        <form onSubmit={addPricingRule} className="grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
          <input
            type="text"
            required
            placeholder="Nom ex. Haute Saison Été"
            value={ruleForm.name}
            onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <select
            value={ruleForm.rule_type}
            onChange={(e) => setRuleForm({ ...ruleForm, rule_type: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD3C2] rounded-[2px]"
          >
            <option value="seasonal">Tarif saisonnier</option>
            <option value="block">Bloquer dates</option>
          </select>
          <input
            type="date"
            value={ruleForm.start_date}
            onChange={(e) => setRuleForm({ ...ruleForm, start_date: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <input
            type="date"
            value={ruleForm.end_date}
            onChange={(e) => setRuleForm({ ...ruleForm, end_date: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <input
            type="number"
            placeholder="Prix nuitée (DZD)"
            value={ruleForm.price_override}
            onChange={(e) => setRuleForm({ ...ruleForm, price_override: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <button type="submit" className="px-3 py-2 bg-[#1B140E] text-[#DAB45F] font-medium rounded-[2px] cursor-pointer">
            Ajouter règle
          </button>
        </form>

        <div className="divide-y divide-[#1F1812]/[0.055] text-xs">
          {data.pricingRules.map((rule: any) => (
            <div key={rule.id} className="py-2.5 flex items-center justify-between gap-4">
              <span>
                <strong>{rule.name}</strong> ({rule.rule_type}) · {rule.start_date} → {rule.end_date}{' '}
                {rule.price_override ? `· ${fmtMoney(rule.price_override)}` : ''}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(`/pricing-rules/${rule.id}`, { method: 'DELETE' });
                  void load();
                }}
                className="text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className={`${PANEL} p-4 sm:p-5 space-y-4`}>
        <h2 className="font-serif text-base text-[#1F1812]">
          Inventaire physique ({data.rooms.length} chambres)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {data.rooms.map((rm: any) => (
            <div key={rm.id} className="p-3 rounded-xl border border-[#1F1812]/[0.08] bg-[#FBF7F0] text-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-1">
                <strong className="tabular-nums">Ch. {rm.room_number}</strong>
                <Badge value={rm.is_blocked ? 'Maintenance' : rm.status} />
              </div>
              <p className="text-[11px] text-stone-500 truncate">{rm.room_type_name}</p>
              <button
                type="button"
                onClick={() => void toggleBlockRoom(rm)}
                className="w-full py-1.5 rounded-lg border border-[#1F1812]/10 bg-[#FFFDF9] text-[11px] font-medium text-[#946D26] hover:border-[#946D26] cursor-pointer transition-colors"
              >
                {rm.is_blocked ? 'Débloquer' : 'Maintenance'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 5. HOUSEKEEPING
// =========================================================================
export function HousekeepingModule() {
  const [data, setData] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'Dirty' | 'Clean'>('all');

  const load = useCallback(async () => {
    const res = await adminFetch('/housekeeping');
    setData(res);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setCleanState = async (roomId: number, status: string) => {
    await adminFetch(`/rooms/${roomId}`, {
      method: 'PUT',
      body: JSON.stringify({ housekeeping_status: status }),
    });
    void load();
  };

  const completeTask = async (taskId: number) => {
    await adminFetch(`/housekeeping/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Completed' }),
    });
    void load();
  };

  if (!data) return <div className="p-8 text-sm text-stone-500">Chargement de la gouvernante…</div>;

  const dirtyCount = data.rooms.filter((r: any) => r.housekeeping_status === 'Dirty').length;
  const cleanCount = data.rooms.filter((r: any) => r.housekeeping_status === 'Clean').length;
  const filteredRooms =
    filter === 'all'
      ? data.rooms
      : data.rooms.filter((r: any) => r.housekeeping_status === filter);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-[1.45rem] sm:text-2xl text-[#1F1812] flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-[#946D26] shrink-0" />
          <span>Gouvernante &amp; Ménage</span>
        </h1>

        <div className="grid grid-cols-3 sm:inline-flex p-1 rounded-xl bg-[#EAE1D2] border border-[#1F1812]/[0.06] text-[11.5px] w-full sm:w-auto">
          {(
            [
              ['all', `Toutes (${data.rooms.length})`],
              ['Dirty', `À faire (${dirtyCount})`],
              ['Clean', `Propres (${cleanCount})`],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`relative px-3 py-2 sm:py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#1F1812] font-semibold' : 'text-[#6E5F4F]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="cs-hk-seg"
                    transition={SPRING_SOFT}
                    className="absolute inset-0 rounded-lg bg-[#FFFDF9] shadow-[0_1px_3px_rgba(27,20,14,0.12)]"
                  />
                )}
                <span className="relative z-10 tabular-nums whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <div className={`${PANEL} lg:col-span-7 p-4 sm:p-5 space-y-4`}>
          <h2 className="font-serif text-base text-[#1F1812]">État de propreté en direct</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {filteredRooms.map((rm: any) => {
              const isClean = rm.housekeeping_status === 'Clean';
              const isDirty = rm.housekeeping_status === 'Dirty';
              return (
                <div key={rm.id} className="p-3 rounded-xl border border-[#1F1812]/[0.08] bg-[#FBF7F0] space-y-2.5">
                  <div className="flex justify-between items-center gap-1">
                    <strong className="tabular-nums text-[13px]">Ch. {rm.room_number}</strong>
                    <Badge value={rm.housekeeping_status} />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => void setCleanState(rm.id, 'Clean')}
                      className={`min-h-[34px] py-1 text-[10.5px] font-medium rounded-lg border transition-colors cursor-pointer ${
                        isClean
                          ? 'bg-[#1E6F50] border-[#1E6F50] text-white'
                          : 'bg-[#FFFDF9] border-[#C2E2D4] text-[#175940]'
                      }`}
                    >
                      Propre
                    </button>
                    <button
                      type="button"
                      onClick={() => void setCleanState(rm.id, 'Dirty')}
                      className={`min-h-[34px] py-1 text-[10.5px] font-medium rounded-lg border transition-colors cursor-pointer ${
                        isDirty
                          ? 'bg-[#883024] border-[#883024] text-white'
                          : 'bg-[#FFFDF9] border-[#ECC8C2] text-[#883024]'
                      }`}
                    >
                      À faire
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredRooms.length === 0 && (
              <div className="col-span-full py-10 text-center text-xs text-[#857666]">
                Aucune chambre dans cette catégorie.
              </div>
            )}
          </div>
        </div>

        <div className={`${PANEL} lg:col-span-5 p-4 sm:p-5 space-y-4`}>
          <h2 className="font-serif text-base text-[#1F1812]">Tâches de ménage ({data.tasks.length})</h2>
          <div className="space-y-2.5 text-xs">
            {data.tasks.map((task: any) => (
              <div key={task.id} className="p-3.5 rounded-xl border border-[#EFE9DC] bg-[#FBF7F0] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold truncate">
                    Ch. {task.room_number} · {task.task_type}
                  </p>
                  <p className="text-stone-500">{task.notes || task.priority}</p>
                </div>
                {task.status !== 'Completed' ? (
                  <button
                    type="button"
                    onClick={() => void completeTask(task.id)}
                    className="min-h-[36px] px-3 py-1.5 bg-[#1B140E] text-[#EED492] font-medium rounded-xl inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Check className="w-3 h-3" />
                    Terminer
                  </button>
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                )}
              </div>
            ))}
            {data.tasks.length === 0 && <p className="text-stone-400">Aucune tâche en attente.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 6. GUESTS CRM
// =========================================================================
export function GuestsModule() {
  const [guests, setGuests] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const res = await adminFetch(`/guests?search=${encodeURIComponent(search)}`);
    setGuests(res.guests || []);
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateTier = async (g: any, vip_tier: string) => {
    await adminFetch(`/guests/${g.id}`, {
      method: 'PUT',
      body: JSON.stringify({ vip_tier }),
    });
    void load();
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-display text-[1.45rem] sm:text-2xl text-[#1F1812] flex items-center gap-2.5">
          <Users className="w-5 h-5 text-[#946D26] shrink-0" />
          <span>Fichier Clients (CRM)</span>
        </h1>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un client…"
          className="w-full sm:w-64 px-3.5 py-2 text-xs border border-[#DCD3C2] bg-white rounded-xl"
        />
      </div>

      {/* Mobile Guest Cards */}
      <div className={`md:hidden ${PANEL} divide-y divide-[#1F1812]/[0.06] overflow-hidden`}>
        {guests.map((g) => (
          <div key={g.id} className="p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#1B140E] text-[#EED492] text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {getGuestInitials(g.full_name)}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-[13.5px] text-[#1F1812] truncate">{g.full_name}</p>
                  <p className="text-[11px] text-[#7A6B5C] truncate">
                    {g.phone || g.email || '—'}
                  </p>
                </div>
              </div>
              <select
                value={g.vip_tier}
                onChange={(e) => void updateTier(g, e.target.value)}
                className="px-2.5 py-1.5 border border-[#DCD3C2] rounded-xl text-xs shrink-0"
              >
                <option value="Standard">Standard</option>
                <option value="Fidèle">Fidèle</option>
                <option value="VIP">VIP</option>
              </select>
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#6E5F4F] bg-[#F8F3EB] px-3 py-2 rounded-xl tabular-nums">
              <span>{g.stays_count} séjour(s)</span>
              <strong className="text-[#1F1812]">{fmtMoney(g.total_spent)}</strong>
            </div>
          </div>
        ))}
        {guests.length === 0 && (
          <p className="py-10 px-4 text-center text-xs text-[#857666]">Aucun profil client enregistré.</p>
        )}
      </div>

      <div className={`hidden md:block ${PANEL} overflow-x-auto`}>
        <table className="w-full text-xs">
          <thead className="bg-[#F6F0E6] text-stone-600 border-b border-[#1F1812]/[0.08]">
            <tr>
              <th className="py-2.5 px-4 text-start">Client</th>
              <th className="py-2.5 px-4 text-start">Coordonnées</th>
              <th className="py-2.5 px-4 text-start">Séjours</th>
              <th className="py-2.5 px-4 text-start">Total dépensé</th>
              <th className="py-2.5 px-4 text-start">Statut VIP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1F1812]/[0.055]">
            {guests.map((g) => (
              <tr key={g.id} className="hover:bg-[#FBF7F0]">
                <td className="py-3 px-4 font-semibold">{g.full_name}</td>
                <td className="py-3 px-4 text-stone-600">
                  {g.email} {g.phone ? `· ${g.phone}` : ''}
                </td>
                <td className="py-3 px-4 tabular-nums">{g.stays_count}</td>
                <td className="py-3 px-4 tabular-nums font-medium">{fmtMoney(g.total_spent)}</td>
                <td className="py-3 px-4">
                  <select
                    value={g.vip_tier}
                    onChange={(e) => void updateTier(g, e.target.value)}
                    className="px-2.5 py-1 border border-[#DCD3C2] rounded-[2px]"
                  >
                    <option value="Standard">Standard</option>
                    <option value="Fidèle">Fidèle</option>
                    <option value="VIP">VIP</option>
                  </select>
                </td>
              </tr>
            ))}
            {guests.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-stone-400">
                  Aucun profil client enregistré.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
