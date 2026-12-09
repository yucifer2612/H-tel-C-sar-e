import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  CalendarDays,
  Check,
  CheckCircle2,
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
} from 'lucide-react';
import { adminFetch } from '../api';
import { ReservationFolioDrawer } from '../components/ReservationFolioDrawer';
import { addDaysIso, getTodayIso } from '../../lib/booking';

const fmtMoney = (n: number, cur = 'DZD') =>
  `${Math.round(Number(n || 0)).toLocaleString('fr-FR')} ${cur}`;

const PANEL = 'border border-[#E5DED0] bg-white shadow-[0_8px_28px_-14px_rgba(27, 20, 14,0.12)]';

const STATUS_BADGE: Record<string, string> = {
  Pending: 'bg-amber-50 text-amber-900 border-amber-300',
  Confirmed: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  'Checked In': 'bg-[#1B140E] text-[#DAB45F] border-[#1B140E]',
  'Checked Out': 'bg-stone-100 text-stone-700 border-stone-300',
  Cancelled: 'bg-red-50 text-red-800 border-red-200',
  'No Show': 'bg-red-50 text-red-800 border-red-200',
  Available: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  Occupied: 'bg-[#1B140E] text-[#DAB45F] border-[#1B140E]',
  Maintenance: 'bg-amber-50 text-amber-900 border-amber-300',
  'Out of Service': 'bg-red-50 text-red-800 border-red-200',
  Clean: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  Dirty: 'bg-red-50 text-red-800 border-red-200',
  Inspecting: 'bg-amber-50 text-amber-900 border-amber-300',
};

function Badge({ value }: { value: string }) {
  return (
    <span
      className={`inline-block px-2 py-0.5 text-[11px] font-medium border rounded-[2px] whitespace-nowrap ${
        STATUS_BADGE[value] || 'bg-stone-100 text-stone-800 border-stone-300'
      }`}
    >
      {value}
    </span>
  );
}

// =========================================================================
// 1. EXECUTIVE COCKPIT DASHBOARD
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
  const [data, setData] = useState<any>(null);
  const [roomsList, setRoomsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [folioId, setFolioId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, rm] = await Promise.all([
        adminFetch('/dashboard'),
        adminFetch('/rooms/overview').catch(() => ({ rooms: [] })),
      ]);
      setData(dash);
      setRoomsList(rm.rooms || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading || !data) {
    return <div className="p-8 text-sm text-stone-500">Chargement du cockpit exécutif…</div>;
  }

  const { kpis, ownerApprovalStatus, arrivalsToday, departuresToday, recentReservations, forecast } = data;
  const approvalChecks = [
    { done: ownerApprovalStatus.unconfirmedRoomRates === 0, label: 'Tarifs chambres', mod: 'rooms' },
    { done: ownerApprovalStatus.unconfirmedDiningHours === 0, label: 'Horaires table & café', mod: 'dining_events' },
    { done: ownerApprovalStatus.unconfirmedEventCapacities === 0, label: 'Capacités événements', mod: 'dining_events' },
    { done: !ownerApprovalStatus.missingOfficialEmail, label: 'E-mail officiel', mod: 'settings' },
  ];
  const approvedCount = approvalChecks.filter((c) => c.done).length;
  const readinessPct = Math.round((approvedCount / approvalChecks.length) * 100);

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (kpis.occupancyPercent / 100) * circumference;

  const floors = [1, 2, 3].map((f) => ({
    floor: f,
    rooms: roomsList.filter((r) => r.floor === f),
  }));

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div className="p-6 sm:p-7 bg-[#1B140E] text-[#F6F0E6] border border-[#DAB45F]/28 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs text-[#DAB45F] font-medium">
            Hôtel Césarée · Cherchell · {data.today}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl text-[#F6F0E6]">
            Bonjour, {userName}
          </h1>
          <p className="text-xs text-[#C9C1B3]">
            Vue exécutive en direct sur l’inventaire, les mouvements du jour et la performance de l’établissement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenCopilot && (
            <button
              type="button"
              onClick={onOpenCopilot}
              className="px-4 py-2.5 text-xs font-semibold bg-[#DAB45F] text-[#110C08] rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Briefing Copilote IA
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('reservations')}
            className="px-4 py-2.5 text-xs font-medium border border-[#F6F0E6]/28 text-[#F6F0E6] hover:border-[#DAB45F] rounded-[2px] cursor-pointer"
          >
            Ouvrir le Planning
          </button>
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Actualiser"
            className="p-2.5 border border-[#F6F0E6]/22 text-[#C9C1B3] hover:text-[#DAB45F] rounded-[2px] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Owner Approval Readiness Strip */}
      {readinessPct < 100 && (
        <div className="p-5 border border-[#DAB45F]/60 bg-[#FDF9F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#161513]">
              <AlertCircle className="w-4 h-4 text-[#946D26]" />
              <span>Validation Direction — Publication opérationnelle ({readinessPct}%)</span>
            </div>
            <div className="w-full max-w-md h-1.5 bg-[#E8DFCE] overflow-hidden">
              <div style={{ width: `${readinessPct}%` }} className="h-full bg-[#946D26]" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {approvalChecks.map((chk) => (
              <button
                key={chk.label}
                type="button"
                onClick={() => onNavigate(chk.mod)}
                className={`px-3 py-1.5 text-[11px] font-medium border rounded-[2px] cursor-pointer ${
                  chk.done
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-white border-[#DAB45F] text-[#161513] hover:bg-[#1B140E] hover:text-[#F6F0E6]'
                }`}
              >
                {chk.done ? '✓ ' : '• '}
                {chk.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4 Signature Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Radial SVG Occupancy Gauge */}
        <div className={`${PANEL} p-5 flex items-center justify-between gap-4`}>
          <div>
            <p className="text-xs text-stone-500 font-medium">Occupation actuelle</p>
            <p className="font-display text-3xl text-[#161513] mt-1 tabular-nums">
              {kpis.occupancyPercent}%
            </p>
            <p className="text-[11px] text-stone-500 mt-1 tabular-nums">
              {kpis.occupiedRooms} occupées / {kpis.operationalRooms} opér.
            </p>
          </div>
          <svg width="80" height="80" viewBox="0 0 80 80" className="shrink-0 -rotate-90">
            <circle cx="40" cy="40" r={radius} fill="none" stroke="#EFE9DC" strokeWidth="7" />
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="#946D26"
              strokeWidth="7"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              strokeLinecap="butt"
            />
          </svg>
        </div>

        <div className={`${PANEL} p-5 flex flex-col justify-between`}>
          <p className="text-xs text-stone-500 font-medium">Mouvements du jour</p>
          <div className="flex items-baseline gap-3 mt-1">
            <span className="font-display text-3xl text-[#161513] tabular-nums">
              {kpis.arrivalsTodayCount}
            </span>
            <span className="text-xs text-stone-400">arrivées ·</span>
            <span className="font-display text-3xl text-[#161513] tabular-nums">
              {kpis.departuresTodayCount}
            </span>
            <span className="text-xs text-stone-400">départs</span>
          </div>
          <p className="text-[11px] text-stone-500 mt-2 tabular-nums">
            {kpis.inHouseCount} séjour(s) en cours · {kpis.pendingReservationsCount} en attente
          </p>
        </div>

        <div className={`${PANEL} p-5 flex flex-col justify-between`}>
          <p className="text-xs text-stone-500 font-medium">Recettes nettes (mois)</p>
          <p className="font-display text-2xl sm:text-3xl text-[#1B140E] mt-1 tabular-nums">
            {fmtMoney(kpis.monthlyNetRevenue, data.currency)}
          </p>
          <p className="text-[11px] text-[#946D26] mt-2 font-medium">
            Encaissements confirmés (hors remboursements)
          </p>
        </div>

        <div className={`${PANEL} p-5 flex flex-col justify-between`}>
          <p className="text-xs text-stone-500 font-medium">Points d’attention</p>
          <p className="font-display text-3xl text-[#883024] mt-1 tabular-nums">
            {kpis.dirtyRoomsCount + kpis.openEventsCount + kpis.openInquiriesCount}
          </p>
          <div className="flex flex-wrap gap-2 mt-2 text-[11px] text-stone-500">
            <span>{kpis.dirtyRoomsCount} ménage</span>
            <span>· {kpis.openEventsCount} événements</span>
            <span>· {kpis.openInquiriesCount} messages</span>
          </div>
        </div>
      </div>

      {/* 7-Day Forecast + Live 3-Floor Room Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`${PANEL} xl:col-span-5 p-6`}>
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-serif text-base text-[#161513]">Prévision d’occupation (7 jours)</h2>
            <span className="text-[11px] text-stone-400">Inventaire live</span>
          </div>
          <div className="grid grid-cols-7 gap-2.5 items-end h-40">
            {forecast.map((f: any) => (
              <div key={f.date} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="text-[11px] font-semibold text-[#161513] tabular-nums">
                  {f.occupancyPct}%
                </span>
                <div className="w-full bg-[#F2ECE0] h-24 flex items-end overflow-hidden border border-[#E8E0D2]">
                  <div
                    style={{ height: `${Math.max(8, f.occupancyPct)}%` }}
                    className="w-full bg-gradient-to-t from-[#1B140E] to-[#2B4437] transition-all"
                  />
                </div>
                <span className="text-[10px] text-stone-500 tabular-nums">{f.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Live 3-Floor Room Status Matrix */}
        <div className={`${PANEL} xl:col-span-7 p-6 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-base text-[#161513]">
              Plan d’état des étages ({roomsList.length} chambres)
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-emerald-100 border border-emerald-400" /> Libre
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#1B140E]" /> Occupée
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-red-100 border border-red-400" /> À nettoyer
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-amber-100 border border-amber-400" /> Maintenance
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {floors.map(({ floor, rooms }) => (
              <div key={floor} className="flex items-start gap-3">
                <span className="w-16 shrink-0 pt-1 text-[11px] font-semibold text-stone-500">
                  Étage {floor}
                </span>
                <div className="flex flex-wrap gap-1.5 flex-1">
                  {rooms.map((rm: any) => {
                    const style =
                      rm.is_blocked || rm.status === 'Maintenance'
                        ? 'bg-amber-50 border-amber-400 text-amber-900'
                        : rm.status === 'Occupied'
                          ? 'bg-[#1B140E] border-[#1B140E] text-[#DAB45F]'
                          : rm.housekeeping_status === 'Dirty'
                            ? 'bg-red-50 border-red-400 text-red-800'
                            : 'bg-emerald-50/80 border-emerald-300 text-emerald-900';
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => onNavigate('rooms')}
                        title={`Ch. ${rm.room_number} · ${rm.room_type_name} · ${rm.status} / ${rm.housekeeping_status}`}
                        className={`w-11 h-8 text-[11px] font-semibold tabular-nums border rounded-[2px] cursor-pointer hover:ring-1 hover:ring-[#946D26] ${style}`}
                      >
                        {rm.room_number}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Reservations & Movements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`${PANEL} lg:col-span-8 overflow-hidden`}>
          <div className="px-5 py-4 border-b border-[#E5DED0] flex items-center justify-between">
            <h2 className="font-serif text-base text-[#161513]">Dernières réservations</h2>
            <button
              type="button"
              onClick={() => onNavigate('reservations')}
              className="text-xs font-medium text-[#946D26] hover:underline cursor-pointer"
            >
              Voir tout
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-[#F6F0E6] text-stone-600 border-b border-[#E5DED0]">
                <tr>
                  <th className="py-2.5 px-4 text-start font-medium">Référence</th>
                  <th className="py-2.5 px-4 text-start font-medium">Client</th>
                  <th className="py-2.5 px-4 text-start font-medium">Séjour</th>
                  <th className="py-2.5 px-4 text-start font-medium">Montant</th>
                  <th className="py-2.5 px-4 text-start font-medium">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9DC]">
                {recentReservations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-stone-400">
                      Aucune réservation enregistrée pour l’instant.
                    </td>
                  </tr>
                ) : (
                  recentReservations.map((r: any) => (
                    <tr
                      key={r.id}
                      onClick={() => setFolioId(r.id)}
                      className="hover:bg-[#FBF7F0] cursor-pointer"
                    >
                      <td className="py-3 px-4 font-semibold text-[#1B140E] tabular-nums">
                        {r.reference}
                      </td>
                      <td className="py-3 px-4">{r.guest_name}</td>
                      <td className="py-3 px-4 tabular-nums">
                        {r.check_in} → {r.check_out} ({r.nights}n)
                      </td>
                      <td className="py-3 px-4 tabular-nums font-medium">{fmtMoney(r.total_amount)}</td>
                      <td className="py-3 px-4">
                        <Badge value={r.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className={`${PANEL} lg:col-span-4 p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-base text-[#161513]">Réception du jour</h2>
            <button
              type="button"
              onClick={() => onNavigate('frontdesk')}
              className="text-xs text-[#946D26] hover:underline cursor-pointer"
            >
              Ouvrir
            </button>
          </div>
          <div className="space-y-4 text-xs">
            <div>
              <p className="font-semibold text-stone-600 mb-2">Arrivées attendues ({arrivalsToday.length})</p>
              {arrivalsToday.length === 0 ? (
                <p className="text-stone-400">Aucune arrivée prévue aujourd’hui.</p>
              ) : (
                arrivalsToday.map((a: any) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setFolioId(a.id)}
                    className="w-full py-2 border-b border-[#F0E9DC] flex justify-between hover:text-[#946D26] cursor-pointer"
                  >
                    <span className="font-medium">{a.guest_name}</span>
                    <span className="text-stone-500">Ch. {a.room_number || '—'}</span>
                  </button>
                ))
              )}
            </div>
            <div>
              <p className="font-semibold text-stone-600 mb-2">Départs prévus ({departuresToday.length})</p>
              {departuresToday.length === 0 ? (
                <p className="text-stone-400">Aucun départ prévu aujourd’hui.</p>
              ) : (
                departuresToday.map((d: any) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setFolioId(d.id)}
                    className="w-full py-2 border-b border-[#F0E9DC] flex justify-between hover:text-[#946D26] cursor-pointer"
                  >
                    <span className="font-medium">{d.guest_name}</span>
                    <span className="text-stone-500">Ch. {d.room_number || '—'}</span>
                  </button>
                ))
              )}
            </div>
          </div>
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-[#161513]">Réservations &amp; Planning</h1>
          <p className="text-xs text-stone-500 mt-0.5">
            Cliquez sur une réservation pour ouvrir son folio complet (chambre, extras, encaissements).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`px-3.5 py-2 text-xs font-medium border rounded-[2px] cursor-pointer ${
              tab === 'list' ? 'bg-[#1B140E] text-[#F6F0E6] border-[#1B140E]' : 'bg-white border-[#DCD3C2]'
            }`}
          >
            Registre
          </button>
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={`px-3.5 py-2 text-xs font-medium border rounded-[2px] cursor-pointer inline-flex items-center gap-1.5 ${
              tab === 'calendar' ? 'bg-[#1B140E] text-[#F6F0E6] border-[#1B140E]' : 'bg-white border-[#DCD3C2]'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Tape Chart 14j
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="px-4 py-2 text-xs font-semibold bg-[#946D26] text-white rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nouvelle réservation
          </button>
        </div>
      </div>

      {msg && <div className="p-3.5 text-xs border border-[#946D26] bg-[#FDF9F0] text-[#161513]">{msg}</div>}

      {showCreate && (
        <form onSubmit={handleCreate} className={`${PANEL} p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs`}>
          <input
            type="text"
            required
            placeholder="Nom complet client *"
            value={form.guestName}
            onChange={(e) => setForm({ ...form, guestName: e.target.value })}
            className="px-3 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <input
            type="email"
            placeholder="E-mail"
            value={form.guestEmail}
            onChange={(e) => setForm({ ...form, guestEmail: e.target.value })}
            className="px-3 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <input
            type="tel"
            placeholder="Téléphone"
            value={form.guestPhone}
            onChange={(e) => setForm({ ...form, guestPhone: e.target.value })}
            className="px-3 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <select
            value={form.roomSlug}
            onChange={(e) => setForm({ ...form, roomSlug: e.target.value })}
            className="px-3 py-2 border border-[#DCD3C2] rounded-[2px]"
          >
            {roomTypes.map((rt) => (
              <option key={rt.slug} value={rt.slug}>
                {rt.name_fr}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={form.checkIn}
            onChange={(e) => setForm({ ...form, checkIn: e.target.value })}
            className="px-3 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <input
            type="date"
            value={form.checkOut}
            onChange={(e) => setForm({ ...form, checkOut: e.target.value })}
            className="px-3 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <input
            type="number"
            min={1}
            max={4}
            value={form.adults}
            onChange={(e) => setForm({ ...form, adults: Number(e.target.value) })}
            className="px-3 py-2 border border-[#DCD3C2] rounded-[2px]"
          />
          <button type="submit" className="px-4 py-2 bg-[#1B140E] text-[#DAB45F] font-semibold rounded-[2px] cursor-pointer">
            Enregistrer le dossier
          </button>
        </form>
      )}

      {tab === 'list' ? (
        <div className={`${PANEL} overflow-hidden`}>
          <div className="p-4 border-b border-[#E5DED0] flex flex-wrap items-center gap-2.5 bg-[#FBF7F0]">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-stone-400 absolute start-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher référence CS-…, nom, e-mail, téléphone…"
                className="w-full ps-9 pe-3 py-2 text-xs bg-white border border-[#DCD3C2] rounded-[2px]"
              />
            </div>
            {['All', 'Pending', 'Confirmed', 'Checked In', 'Checked Out', 'Cancelled'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 text-xs border rounded-[2px] cursor-pointer ${
                  statusFilter === s
                    ? 'bg-[#1B140E] text-[#F6F0E6] border-[#1B140E]'
                    : 'bg-white border-[#DCD3C2]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F6F0E6] text-stone-600 border-b border-[#E5DED0]">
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
              <tbody className="divide-y divide-[#F0E9DC]">
                {reservations.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FBF7F0]">
                    <td className="py-3 px-4 font-semibold text-[#1B140E] tabular-nums">{r.reference}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#161513]">{r.guest_name}</p>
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
                          className="px-2.5 py-1 bg-emerald-800 text-white rounded-[2px] cursor-pointer"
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
          <div className="p-4 border-b border-[#E5DED0] bg-[#FBF7F0] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-medium">Début :</span>
              <input
                type="date"
                value={calStart}
                onChange={(e) => setCalStart(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-[#DCD3C2] rounded-[2px]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#1B140E]" /> En séjour
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#946D26]" /> Confirmée
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-amber-300" /> En attente
              </span>
              <span>Ven/Sam ombrés</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-[#F6F0E6] border-b border-[#E5DED0]">
                  <th className="p-2.5 text-start border-e border-[#E5DED0] sticky start-0 bg-[#F6F0E6] min-w-[155px]">
                    Chambre / Catégorie
                  </th>
                  {calDays.map((d) => {
                    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
                    const isWe = dow === 5 || dow === 6;
                    return (
                      <th
                        key={d}
                        className={`p-2 text-center border-e border-[#EFE9DC] min-w-[58px] tabular-nums ${
                          isWe ? 'bg-[#EFE6D4] text-[#883024]' : ''
                        }`}
                      >
                        {d.slice(5)}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E9DC]">
                {(calData?.rooms || []).map((rm: any) => (
                  <tr key={rm.id}>
                    <td className="p-2 border-e border-[#E5DED0] sticky start-0 bg-white">
                      <span className="font-semibold text-[#161513] tabular-nums">Ch. {rm.room_number}</span>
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
                          className={`p-1 text-center border-e border-[#F0E9DC] font-medium ${cellClass}`}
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
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-[#161513] flex items-center gap-2.5">
        <KeyRound className="w-5 h-5 text-[#946D26]" />
        Réception — Arrivées &amp; Départs ({data.today})
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={`${PANEL} p-5 space-y-3`}>
          <h2 className="font-serif text-base text-[#161513]">Arrivées ({data.arrivals.length})</h2>
          {data.arrivals.map((r: any) => (
            <div key={r.id} className="p-3.5 border border-[#EFE9DC] bg-[#FBF7F0] text-xs space-y-2">
              <div className="flex justify-between">
                <button type="button" onClick={() => setFolioId(r.id)} className="font-semibold hover:text-[#946D26] cursor-pointer">
                  {r.guest_name}
                </button>
                <span className="tabular-nums text-stone-500">{r.reference}</span>
              </div>
              <p className="text-stone-600">{r.room_type_name} · Ch. {r.room_number || 'Auto'}</p>
              <button
                type="button"
                onClick={() => void checkIn(r.id)}
                className="w-full py-2 bg-[#1B140E] text-[#DAB45F] font-medium inline-flex items-center justify-center gap-1.5 rounded-[2px] cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Check-In
              </button>
            </div>
          ))}
          {data.arrivals.length === 0 && <p className="text-xs text-stone-400">Aucune arrivée en attente.</p>}
        </div>

        <div className={`${PANEL} p-5 space-y-3`}>
          <h2 className="font-serif text-base text-[#161513]">Clients présents ({data.inHouse.length})</h2>
          {data.inHouse.map((r: any) => (
            <div key={r.id} className="p-3.5 border border-[#EFE9DC] bg-[#FBF7F0] text-xs space-y-2">
              <div className="flex justify-between items-center">
                <button type="button" onClick={() => setFolioId(r.id)} className="font-semibold hover:text-[#946D26] cursor-pointer">
                  {r.guest_name}
                </button>
                <Badge value={`Ch. ${r.room_number || '?'}`} />
              </div>
              <p className="text-stone-500">Départ : {r.check_out}</p>
              <button
                type="button"
                onClick={() => void checkOut(r.id)}
                className="w-full py-2 border border-[#1B140E] text-[#1B140E] font-medium inline-flex items-center justify-center gap-1.5 rounded-[2px] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Check-Out &amp; Ménage
              </button>
            </div>
          ))}
          {data.inHouse.length === 0 && <p className="text-xs text-stone-400">Aucun client enregistré en chambre.</p>}
        </div>

        <div className={`${PANEL} p-5 space-y-3`}>
          <h2 className="font-serif text-base text-[#161513]">Départs du jour ({data.departures.length})</h2>
          {data.departures.map((r: any) => (
            <div key={r.id} className="p-3.5 border border-[#EFE9DC] bg-[#FBF7F0] text-xs space-y-2">
              <div className="flex justify-between">
                <button type="button" onClick={() => setFolioId(r.id)} className="font-semibold hover:text-[#946D26] cursor-pointer">
                  {r.guest_name}
                </button>
                <span>Ch. {r.room_number}</span>
              </div>
              <p className="text-stone-500">Solde : {fmtMoney(r.total_amount - r.paid_amount)}</p>
              <button
                type="button"
                onClick={() => void checkOut(r.id)}
                className="w-full py-2 bg-[#883024] text-white font-medium rounded-[2px] cursor-pointer"
              >
                Finaliser le Check-Out
              </button>
            </div>
          ))}
          {data.departures.length === 0 && <p className="text-xs text-stone-400">Aucun départ attendu aujourd’hui.</p>}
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl text-[#161513] flex items-center gap-2.5">
          <BedDouble className="w-5 h-5 text-[#946D26]" />
          Chambres, Inventaire &amp; Tarification
        </h1>
        {savedNotice && <span className="text-xs text-[#946D26] font-semibold">{savedNotice}</span>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.roomTypes.map((rt: any) => (
          <div key={rt.slug} className={`${PANEL} p-5 space-y-4 text-xs`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <img src={rt.image_url} alt={rt.name_fr} className="w-16 h-12 object-cover border border-[#E5DED0]" />
                <div>
                  <h2 className="font-serif text-base text-[#161513]">{rt.name_fr}</h2>
                  <p className="text-stone-500">Max {rt.max_guests} voyageurs</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void updateRoomType(rt, { rate_confirmed: rt.rate_confirmed ? 0 : 1 })}
                className={`px-2.5 py-1 border rounded-[2px] cursor-pointer ${
                  rt.rate_confirmed
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                    : 'bg-amber-50 border-amber-400 text-amber-800'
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
        <h2 className="font-serif text-base text-[#161513]">Règles tarifaires saisonnières &amp; blocages</h2>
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

        <div className="divide-y divide-[#F0E9DC] text-xs">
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

      <div className={`${PANEL} p-5 space-y-4`}>
        <h2 className="font-serif text-base text-[#161513]">
          Inventaire physique ({data.rooms.length} chambres — éditable)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {data.rooms.map((rm: any) => (
            <div key={rm.id} className="p-3 border border-[#E5DED0] bg-[#FBF7F0] text-xs flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <strong className="tabular-nums">Ch. {rm.room_number}</strong>
                <Badge value={rm.is_blocked ? 'Maintenance' : rm.status} />
              </div>
              <p className="text-[11px] text-stone-500 truncate">{rm.room_type_name}</p>
              <button
                type="button"
                onClick={() => void toggleBlockRoom(rm)}
                className="text-[11px] underline text-[#946D26] text-start cursor-pointer"
              >
                {rm.is_blocked ? 'Débloquer' : 'Bloquer maintenance'}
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

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-[#161513] flex items-center gap-2.5">
        <Sparkles className="w-5 h-5 text-[#946D26]" />
        Gouvernante &amp; État des Chambres
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className={`${PANEL} lg:col-span-7 p-5 space-y-4`}>
          <h2 className="font-serif text-base text-[#161513]">État de propreté en direct</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {data.rooms.map((rm: any) => (
              <div key={rm.id} className="p-3 border border-[#E5DED0] bg-[#FBF7F0] space-y-2">
                <div className="flex justify-between items-center">
                  <strong>Ch. {rm.room_number}</strong>
                  <Badge value={rm.housekeeping_status} />
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void setCleanState(rm.id, 'Clean')}
                    className="flex-1 py-1 text-[10px] border border-emerald-400 text-emerald-800 rounded-[2px] cursor-pointer"
                  >
                    Propre
                  </button>
                  <button
                    type="button"
                    onClick={() => void setCleanState(rm.id, 'Dirty')}
                    className="flex-1 py-1 text-[10px] border border-red-300 text-red-700 rounded-[2px] cursor-pointer"
                  >
                    À faire
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={`${PANEL} lg:col-span-5 p-5 space-y-4`}>
          <h2 className="font-serif text-base text-[#161513]">Tâches de ménage ({data.tasks.length})</h2>
          <div className="space-y-2.5 text-xs">
            {data.tasks.map((task: any) => (
              <div key={task.id} className="p-3.5 border border-[#EFE9DC] bg-[#FBF7F0] flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    Ch. {task.room_number} · {task.task_type}
                  </p>
                  <p className="text-stone-500">{task.notes || task.priority}</p>
                </div>
                {task.status !== 'Completed' ? (
                  <button
                    type="button"
                    onClick={() => void completeTask(task.id)}
                    className="px-3 py-1.5 bg-[#1B140E] text-[#DAB45F] rounded-[2px] inline-flex items-center gap-1 cursor-pointer shrink-0"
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-[#161513] flex items-center gap-2.5">
          <Users className="w-5 h-5 text-[#946D26]" />
          Fichier Clients &amp; Fidélité (CRM)
        </h1>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher un client…"
          className="px-3.5 py-2 text-xs border border-[#DCD3C2] bg-white rounded-[2px]"
        />
      </div>

      <div className={`${PANEL} overflow-x-auto`}>
        <table className="w-full text-xs">
          <thead className="bg-[#F6F0E6] text-stone-600 border-b border-[#E5DED0]">
            <tr>
              <th className="py-2.5 px-4 text-start">Client</th>
              <th className="py-2.5 px-4 text-start">Coordonnées</th>
              <th className="py-2.5 px-4 text-start">Séjours</th>
              <th className="py-2.5 px-4 text-start">Total dépensé</th>
              <th className="py-2.5 px-4 text-start">Statut VIP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0E9DC]">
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
