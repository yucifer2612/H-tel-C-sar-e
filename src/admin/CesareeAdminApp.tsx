import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  BedDouble,
  Bell,
  Bot,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  KeyRound,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sparkles,
  Tag,
  UserCog,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import { BrandCrest } from '../components/BrandCrest';
import { AdminLogin } from './AdminLogin';
import { adminFetch, canDo, type AdminStaffUser } from './api';
import { AdminCommandPalette } from './components/AdminCommandPalette';
import { AdminCopilotDrawer } from './components/AdminCopilotDrawer';
import { ReservationFolioDrawer } from './components/ReservationFolioDrawer';
import {
  DashboardModule,
  FrontDeskModule,
  GuestsModule,
  HousekeepingModule,
  ReservationsModule,
  RoomsRatesModule,
} from './modules/OperationsModules';
import {
  AdminSystemModule,
  AiConciergeAdminModule,
  CmsMediaModule,
  DiningEventsModule,
  FinanceModule,
  PromosReviewsModule,
} from './modules/BusinessCmsModules';

type AdminModuleId =
  | 'dashboard'
  | 'reservations'
  | 'frontdesk'
  | 'rooms'
  | 'housekeeping'
  | 'guests'
  | 'dining_events'
  | 'promos_reviews'
  | 'finance'
  | 'cms_media'
  | 'ai_concierge'
  | 'inquiries'
  | 'staff'
  | 'logs'
  | 'settings';

interface NavItemDef {
  id: AdminModuleId;
  label: string;
  shortLabel: string;
  icon: any;
  permission: string;
  badgeKey?: string;
}

interface NavGroup {
  title: string;
  items: NavItemDef[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Pilotage',
    items: [
      { id: 'dashboard', label: 'Tableau de bord', shortLabel: 'Accueil', icon: LayoutGrid, permission: 'dashboard.view' },
    ],
  },
  {
    title: 'Séjours & Accueil',
    items: [
      { id: 'reservations', label: 'Réservations & Planning', shortLabel: 'Séjours', icon: ClipboardList, permission: 'reservations.view', badgeKey: 'pending' },
      { id: 'frontdesk', label: 'Réception du jour', shortLabel: 'Réception', icon: KeyRound, permission: 'checkin.manage' },
      { id: 'housekeeping', label: 'Gouvernante', shortLabel: 'Ménage', icon: Sparkles, permission: 'housekeeping.view', badgeKey: 'dirty' },
    ],
  },
  {
    title: 'Chambres & Revenus',
    items: [
      { id: 'rooms', label: 'Chambres & Tarifs', shortLabel: 'Chambres', icon: BedDouble, permission: 'rooms.view' },
      { id: 'promos_reviews', label: 'Offres & Avis Clients', shortLabel: 'Offres & Avis', icon: Tag, permission: 'promotions.manage' },
      { id: 'finance', label: 'Finances & Rapports', shortLabel: 'Finances', icon: Wallet, permission: 'finance.view' },
    ],
  },
  {
    title: 'Hospitalité & Clients',
    items: [
      { id: 'dining_events', label: 'Table, Café & Événements', shortLabel: 'Table & Évén.', icon: UtensilsCrossed, permission: 'services.view', badgeKey: 'events' },
      { id: 'guests', label: 'Clients (CRM)', shortLabel: 'Clients', icon: Users, permission: 'guests.view' },
      { id: 'inquiries', label: 'Messages Clients', shortLabel: 'Messages', icon: Mail, permission: 'notifications.view', badgeKey: 'inquiries' },
      { id: 'ai_concierge', label: 'Conciergerie IA', shortLabel: 'Concierge IA', icon: Bot, permission: 'ai.view' },
    ],
  },
  {
    title: 'Contenu & Direction',
    items: [
      { id: 'cms_media', label: 'CMS & Galerie Médias', shortLabel: 'CMS & Médias', icon: FileText, permission: 'cms.manage' },
      { id: 'staff', label: 'Équipe & Rôles', shortLabel: 'Équipe', icon: UserCog, permission: 'staff.manage' },
      { id: 'logs', label: 'Journal d’Audit', shortLabel: 'Audit', icon: Activity, permission: 'logs.view' },
      { id: 'settings', label: 'Paramètres', shortLabel: 'Paramètres', icon: Settings, permission: 'settings.manage' },
    ],
  },
];

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Direction Générale',
  hotel_manager: 'Directeur d’hôtel',
  receptionist: 'Réception',
  reservation_manager: 'Réservations',
  housekeeping_staff: 'Gouvernante',
  accountant: 'Comptabilité',
  custom: 'Collaborateur',
};

const SPRING_LINEAR = { type: 'spring' as const, stiffness: 430, damping: 36, mass: 0.78 };
const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function getInitials(name: string): string {
  const parts = String(name || 'HC')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'HC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function CesareeAdminApp({ onBackToSite }: { onBackToSite: () => void }) {
  const prefersReduced = useReducedMotion();
  const [user, setUser] = useState<AdminStaffUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [activeMod, setActiveMod] = useState<AdminModuleId>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickFolioId, setQuickFolioId] = useState<number | null>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const [badges, setBadges] = useState<Record<string, number>>({});
  const [unreadNotifs, setUnreadNotifs] = useState<any[]>([]);
  const [clockText, setClockText] = useState('');

  useEffect(() => {
    adminFetch<{ user: AdminStaffUser }>('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  const refreshPulse = useCallback(async () => {
    try {
      const dash = await adminFetch<any>('/dashboard');
      setBadges({
        pending: Number(dash?.kpis?.pendingReservationsCount || 0),
        dirty: Number(dash?.kpis?.dirtyRoomsCount || 0),
        events: Number(dash?.kpis?.openEventsCount || 0),
        inquiries: Number(dash?.kpis?.openInquiriesCount || 0),
      });
      setUnreadNotifs(dash?.unreadNotifications || []);
    } catch {
      // ignore if user lacks dashboard.view
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshPulse();
  }, [user, activeMod, refreshPulse]);

  useEffect(() => {
    const updateClock = () => {
      try {
        setClockText(
          new Intl.DateTimeFormat('fr-FR', {
            timeZone: 'Africa/Algiers',
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }).format(new Date())
        );
      } catch {
        setClockText('');
      }
    };
    updateClock();
    const timer = setInterval(updateClock, 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        if (notifOpen) setNotifOpen(false);
        if (mobileNavOpen) setMobileNavOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [notifOpen, mobileNavOpen]);

  const anyOverlayOpen = mobileNavOpen || paletteOpen || copilotOpen || quickFolioId !== null;
  useEffect(() => {
    if (!anyOverlayOpen) return;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
    };
  }, [anyOverlayOpen]);

  const pendingScrollTopRef = useRef(false);

  const selectModule = useCallback((id: AdminModuleId) => {
    pendingScrollTopRef.current = true;
    setActiveMod(id);
    setMobileNavOpen(false);
    setNotifOpen(false);
  }, []);

  useEffect(() => {
    if (!pendingScrollTopRef.current || anyOverlayOpen) return;
    pendingScrollTopRef.current = false;
    if (typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const raf = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [activeMod, anyOverlayOpen]);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#110C08] text-[#FAF4E8] flex flex-col items-center justify-center gap-4">
        <BrandCrest size="lg" showWordmark={false} tone="light" />
        <p className="text-xs text-[#CBBCA6] tracking-wide">Ouverture de votre espace…</p>
      </div>
    );
  }

  if (!user) {
    return <AdminLogin onLoggedIn={(u) => setUser(u)} onBackToSite={onBackToSite} />;
  }

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => canDo(user, it.permission)),
  })).filter((g) => g.items.length > 0);

  const allVisibleItems = visibleGroups.flatMap((g) => g.items);

  const flatOptions = visibleGroups.flatMap((g) =>
    g.items.map((it) => ({ id: it.id, label: it.label, shortLabel: it.shortLabel, group: g.title }))
  );

  // Pick up to 4 highest-frequency operational modules for the thumb-zone dock
  const dockPreferred: AdminModuleId[] = ['dashboard', 'reservations', 'frontdesk', 'housekeeping', 'rooms'];
  const mobileDockItems = dockPreferred
    .map((id) => allVisibleItems.find((it) => it.id === id))
    .filter((it): it is NavItemDef => Boolean(it))
    .slice(0, 4);
  const dockIds = new Set(mobileDockItems.map((it) => it.id));
  const moreBadgeTotal = allVisibleItems
    .filter((it) => !dockIds.has(it.id) && it.badgeKey)
    .reduce((sum, it) => sum + (badges[it.badgeKey!] || 0), 0);
  const activeInMore = !dockIds.has(activeMod);

  const activeItem = flatOptions.find((o) => o.id === activeMod);
  const roleLabel = ROLE_LABELS[user.role] || user.role;

  const handleLogout = async () => {
    await adminFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    setMobileNavOpen(false);
    setNotifOpen(false);
    setCopilotOpen(false);
    setPaletteOpen(false);
    setQuickFolioId(null);
    setActiveMod('dashboard');
    setUser(null);
  };

  const markNotifRead = async (id: number, linkMod?: string) => {
    await adminFetch(`/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
    setUnreadNotifs((prev) => prev.filter((n) => n.id !== id));
    if (linkMod) {
      const mapped =
        linkMod === 'events' ? 'dining_events' : linkMod === 'reviews' ? 'promos_reviews' : linkMod;
      selectModule(mapped as AdminModuleId);
    }
  };

  const renderSidebarBody = (isMobile = false) => {
    const isMini = collapsed && !isMobile;
    return (
      <div className="relative flex flex-col h-full">
        {/* Soft candlelit bronze glow behind the official crest */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-32"
          style={{
            background:
              'radial-gradient(ellipse 90% 80% at 30% 0%, rgba(218, 180, 95, 0.13), transparent 72%)',
          }}
        />

        {/* Crest Header */}
        <div
          className={`relative z-10 h-16 border-b border-[#FAF4E8]/[0.07] flex items-center shrink-0 ${
            isMini ? 'justify-center px-2' : 'justify-between gap-2 px-4'
          }`}
          style={isMobile ? { paddingTop: 'env(safe-area-inset-top)', height: 'calc(4rem + env(safe-area-inset-top))' } : undefined}
        >
          <BrandCrest size="sm" compact showWordmark={!isMini} tone="light" />
          {!isMini && !isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Réduire le menu"
              title="Réduire le menu"
              className="hidden lg:inline-flex p-1.5 rounded-lg text-[#B8A993] hover:text-[#EBD08A] hover:bg-[#FAF4E8]/[0.06] transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Fermer le menu"
              className="w-9 h-9 inline-flex items-center justify-center rounded-xl bg-[#FAF4E8]/[0.06] text-[#C8B9A3] hover:text-white active:scale-95 transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Live Algiers/Cherchell time strip inside mobile navigation drawer */}
        {isMobile && clockText && (
          <div className="relative z-10 px-4 py-2 border-b border-[#FAF4E8]/[0.06] flex items-center justify-between text-[11px] text-[#C5B59E] capitalize tabular-nums shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
              Cherchell · En direct
            </span>
            <span>{clockText}</span>
          </div>
        )}

        {/* Grouped Navigation with Linear sliding layoutId pill */}
        <nav className="relative z-10 flex-1 px-2.5 py-3 space-y-3.5 overflow-y-auto cs-adm-rail-scroll">
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-0.5">
              {!isMini ? (
                <p className="px-3 pb-1.5 text-[10px] font-semibold text-[#C8B79D]/55 tracking-[0.11em] uppercase">
                  {group.title}
                </p>
              ) : (
                <div className="mx-3 my-2 h-px bg-[#FAF4E8]/[0.07]" aria-hidden="true" />
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeMod === item.id;
                const count = item.badgeKey ? badges[item.badgeKey] || 0 : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={isMini ? item.label : undefined}
                    onClick={() => selectModule(item.id)}
                    className={`relative w-full ${
                      isMini
                        ? 'justify-center px-0 py-2.5'
                        : isMobile
                          ? 'justify-between px-3.5 py-2.5 text-[13.5px]'
                          : 'justify-between px-3 py-2 text-[12.5px]'
                    } flex items-center gap-2.5 rounded-xl transition-colors cursor-pointer group ${
                      active
                        ? 'text-[#130D08] font-semibold'
                        : 'text-[#DDD2C1]/84 hover:text-[#FCF8F0] font-medium'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={isMobile ? 'cs-adm-nav-mobile' : 'cs-adm-nav-active'}
                        transition={prefersReduced ? { duration: 0.01 } : SPRING_LINEAR}
                        className="absolute inset-0 rounded-xl bg-gradient-to-b from-[#E8C779] to-[#CFA449] shadow-[0_6px_18px_-6px_rgba(218,180,95,0.55)]"
                      />
                    )}
                    {!active && (
                      <span className="absolute inset-0 rounded-xl bg-[#FAF4E8]/0 group-hover:bg-[#FAF4E8]/[0.06] transition-colors" />
                    )}

                    <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-[16px] h-[16px] shrink-0 transition-colors ${
                          active ? 'text-[#130D08]' : 'text-[#BFAE96] group-hover:text-[#EBD08A]'
                        }`}
                      />
                      {!isMini && <span className="truncate">{item.label}</span>}
                    </span>

                    {!isMini && count > 0 && (
                      <span
                        className={`relative z-10 min-w-[20px] h-[18px] px-1.5 text-[10px] font-semibold rounded-full inline-flex items-center justify-center tabular-nums ${
                          active
                            ? 'bg-[#130D08]/16 text-[#130D08]'
                            : 'bg-[#883024] text-[#FCF8F0]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                    {isMini && count > 0 && (
                      <span className="absolute top-1.5 end-2.5 w-2 h-2 rounded-full bg-[#DAB45F]" />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Staff Account Footer Pill */}
        <div
          className="relative z-10 p-3 border-t border-[#FAF4E8]/[0.07] shrink-0"
          style={isMobile ? { paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))' } : undefined}
        >
          <div
            className={`rounded-xl bg-[#FAF4E8]/[0.045] border border-[#FAF4E8]/[0.07] ${
              isMini ? 'p-2 flex flex-col items-center gap-2.5' : 'p-2.5 space-y-2.5'
            }`}
          >
            <div className={`flex items-center ${isMini ? 'justify-center' : 'gap-2.5 min-w-0'}`}>
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#DAB45F]/30 to-[#946D26]/20 border border-[#DAB45F]/45 text-[#EED492] text-[11px] font-semibold flex items-center justify-center shrink-0">
                {getInitials(user.full_name)}
              </span>
              {!isMini && (
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#FAF4E8] truncate leading-tight">
                    {user.full_name}
                  </p>
                  <p className="text-[10.5px] text-[#DAB45F]/85 truncate mt-0.5">{roleLabel}</p>
                </div>
              )}
            </div>

            <div
              className={`flex items-center ${
                isMini
                  ? 'flex-col gap-1.5'
                  : 'gap-1.5 pt-2 border-t border-[#FAF4E8]/[0.07]'
              }`}
            >
              <button
                type="button"
                onClick={onBackToSite}
                title="Voir le site public"
                className={`${
                  isMini ? 'p-1.5' : 'flex-1 py-1.5 px-2'
                } rounded-lg text-[11px] font-medium text-[#CFC2AE] hover:text-[#EBD08A] hover:bg-[#FAF4E8]/[0.06] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {!isMini && <span>Site public</span>}
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title="Déconnexion"
                className={`${
                  isMini ? 'p-1.5' : 'py-1.5 px-2.5'
                } rounded-lg text-[11px] font-medium text-[#CFC2AE] hover:text-[#F4A59A] hover:bg-[#883024]/25 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer`}
              >
                <LogOut className="w-3.5 h-3.5" />
                {!isMini && <span>Quitter</span>}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div dir="ltr" className="cs-adm-root min-h-screen flex">
      {/* Desktop Obsidian Walnut-Bronze Executive Rail */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 74 : 258 }}
        transition={prefersReduced ? { duration: 0.01 } : SPRING_LINEAR}
        className="hidden lg:flex flex-col sticky top-0 h-screen z-40 bg-[#140E0A] text-[#FAF4E8] border-e border-[#DAB45F]/15 shrink-0 overflow-hidden"
      >
        {renderSidebarBody(false)}
      </motion.aside>

      {/* Mobile Swipe-to-Close Navigation Sheet */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="lg:hidden fixed inset-0 z-[85] flex bg-[#0B0805]/62 backdrop-blur-md"
            onClick={() => setMobileNavOpen(false)}
          >
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Navigation PMS"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              drag="x"
              dragDirectionLock
              dragConstraints={{ left: -320, right: 0 }}
              dragElastic={{ left: 0.08, right: 0.04 }}
              onDragEnd={(_, info) => {
                if (info.offset.x < -75 || info.velocity.x < -380) {
                  setMobileNavOpen(false);
                }
              }}
              transition={prefersReduced ? { duration: 0.01 } : SPRING_LINEAR}
              className="w-[min(85vw,308px)] bg-[#140E0A] text-[#FAF4E8] h-[100dvh] rounded-e-3xl overflow-hidden shadow-[0_30px_90px_-15px_rgba(0,0,0,0.8)] border-e border-[#DAB45F]/22 touch-pan-y"
              onClick={(e) => e.stopPropagation()}
            >
              {renderSidebarBody(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Executive Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Frosted Apple-Glass Command Bar */}
        <header
          className="sticky top-0 z-30 min-h-[56px] sm:min-h-[64px] px-3.5 sm:px-7 lg:px-9 bg-[#FBF7F0]/84 backdrop-blur-2xl border-b border-[#1F1812]/[0.075] flex items-center justify-between gap-2.5 sm:gap-4"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Mobile Official Emblem Shortcut (returns home smoothly) */}
            <button
              type="button"
              onClick={() => selectModule('dashboard')}
              aria-label="Hôtel Césarée — Tableau de bord"
              className="lg:hidden w-9 h-9 rounded-xl bg-[#16100B] border border-[#DAB45F]/45 shadow-[0_4px_12px_-4px_rgba(20,14,10,0.55)] flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer"
            >
              <img
                src="/brand/hotel-cesaree-logo-320.webp"
                alt="Hôtel Césarée"
                className="w-6 h-6 object-contain"
              />
            </button>
            {collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Déplier le menu"
                title="Déplier le menu"
                className="hidden lg:inline-flex p-2 rounded-xl bg-[#FFFDF9] border border-[#1F1812]/10 hover:border-[#946D26] text-[#1B140E] shadow-xs transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}

            {/* Mobile Stacked Header Title + Desktop Linear Breadcrumb */}
            <div className="min-w-0">
              <p className="sm:hidden text-[9.5px] font-semibold tracking-[0.14em] uppercase text-[#946D26] leading-none truncate">
                {activeItem?.group || 'Hôtel Césarée'}
              </p>
              <div className="flex items-center gap-1.5 text-[13px] min-w-0 mt-0.5 sm:mt-0">
                <span className="hidden sm:inline text-[#857666] truncate">
                  {activeItem?.group || 'PMS'}
                </span>
                <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-[#BBA992] shrink-0" />
                <span className="font-serif text-[15.5px] sm:text-[16px] text-[#1F1812] truncate leading-tight">
                  <span className="sm:hidden">{activeItem?.shortLabel || activeItem?.label || 'Accueil'}</span>
                  <span className="hidden sm:inline">{activeItem?.label || 'Tableau de bord'}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Spotlight Search Trigger (compact icon squircle on phone) */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Recherche rapide"
              className="w-9 h-9 md:w-auto md:px-3.5 text-xs text-[#736455] bg-[#FFFDF9]/92 hover:bg-white border border-[#1F1812]/10 hover:border-[#946D26]/45 rounded-xl shadow-[0_1px_2px_rgba(27,20,14,0.04)] inline-flex items-center justify-center gap-2.5 active:scale-95 transition-all cursor-pointer"
            >
              <Search className="w-4 h-4 md:w-3.5 md:h-3.5 text-[#946D26]" />
              <span className="hidden md:inline pe-4">Rechercher…</span>
              <kbd className="hidden md:inline-block text-[10px] font-medium px-1.5 py-0.5 bg-[#F3ECE1] text-[#6A5C4E] border border-[#1F1812]/10 rounded-md">
                Ctrl K
              </kbd>
            </button>

            {/* Executive AI Copilot Button */}
            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              aria-label="Ouvrir le Copilote IA"
              className="w-9 h-9 sm:w-auto sm:px-3.5 text-xs font-medium bg-[#1B140E] hover:bg-[#271D15] text-[#FAF4E8] border border-[#DAB45F]/38 rounded-xl shadow-[0_6px_16px_-8px_rgba(20,14,10,0.6)] inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#DAB45F]" />
              <span className="hidden sm:inline">Copilote IA</span>
            </button>

            {/* Notifications Popover (centered full-bleed gutter on mobile) */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative w-9 h-9 flex items-center justify-center bg-[#FFFDF9]/92 hover:bg-white border border-[#1F1812]/10 hover:border-[#946D26]/45 rounded-xl shadow-[0_1px_2px_rgba(27,20,14,0.04)] active:scale-95 transition-all cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#1F1812]" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1 -end-1 min-w-[17px] h-[17px] px-1 text-[10px] font-bold bg-[#883024] text-white rounded-full flex items-center justify-center tabular-nums ring-2 ring-[#FBF7F0]">
                    {unreadNotifs.length}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: EASE_APPLE }}
                    className="fixed inset-x-3 top-[calc(3.9rem+env(safe-area-inset-top))] sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2.5 sm:w-80 bg-[#FFFDF9] border border-[#1F1812]/14 shadow-[0_24px_60px_-16px_rgba(18,12,8,0.34)] rounded-2xl z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-[#1F1812]/[0.07] flex justify-between items-center text-xs">
                      <span className="font-semibold text-[#1F1812]">Notifications</span>
                      <span className="px-2 py-0.5 text-[10.5px] font-medium rounded-full bg-[#F3ECE1] text-[#6E5F4F] tabular-nums">
                        {unreadNotifs.length}
                      </span>
                    </div>
                    <div className="max-h-[55dvh] sm:max-h-72 overflow-y-auto divide-y divide-[#1F1812]/[0.06] text-xs">
                      {unreadNotifs.length === 0 ? (
                        <div className="py-9 px-4 flex flex-col items-center gap-2 text-center">
                          <CheckCircle2 className="w-5 h-5 text-[#1E6F50]" />
                          <p className="font-medium text-[#1F1812]">Tout est à jour</p>
                          <p className="text-[11px] text-[#857666]">
                            Aucune nouvelle alerte pour le moment.
                          </p>
                        </div>
                      ) : (
                        unreadNotifs.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => void markNotifRead(n.id, n.link_module)}
                            className="w-full px-4 py-3 text-start hover:bg-[#F6F0E6]/80 active:bg-[#F1E8D9] space-y-0.5 transition-colors cursor-pointer"
                          >
                            <p className="font-semibold text-[#1F1812]">{n.title}</p>
                            <p className="text-[#6E5F4F] line-clamp-2 leading-relaxed">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {clockText && (
              <span className="hidden xl:inline-flex items-center gap-1.5 text-[11.5px] text-[#736455] tabular-nums capitalize ps-3 ms-0.5 border-s border-[#1F1812]/10">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1E6F50]" aria-hidden="true" />
                {clockText}
              </span>
            )}
          </div>
        </header>

        {/* Active Module Workspace with Soft Linear View Transition */}
        <main className="cs-adm-workspace flex-1 px-3.5 pt-4 pb-[calc(6.15rem+env(safe-area-inset-bottom))] sm:p-7 sm:pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:p-9 max-w-[1480px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeMod}
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE_APPLE }}
            >
              {activeMod === 'dashboard' && (
                <DashboardModule
                  userName={user.full_name}
                  onNavigate={(m) => selectModule(m as AdminModuleId)}
                  onOpenCopilot={() => setCopilotOpen(true)}
                />
              )}
              {activeMod === 'reservations' && <ReservationsModule />}
              {activeMod === 'frontdesk' && <FrontDeskModule />}
              {activeMod === 'rooms' && <RoomsRatesModule />}
              {activeMod === 'housekeeping' && <HousekeepingModule />}
              {activeMod === 'guests' && <GuestsModule />}
              {activeMod === 'dining_events' && <DiningEventsModule />}
              {activeMod === 'promos_reviews' && <PromosReviewsModule />}
              {activeMod === 'finance' && <FinanceModule />}
              {activeMod === 'cms_media' && <CmsMediaModule />}
              {activeMod === 'ai_concierge' && <AiConciergeAdminModule />}
              {(activeMod === 'inquiries' ||
                activeMod === 'staff' ||
                activeMod === 'logs' ||
                activeMod === 'settings') && <AdminSystemModule subModule={activeMod} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Floating Frosted Obsidian-Gold Mobile Dock (iOS × Linear) */}
      <nav
        aria-label="Navigation rapide mobile"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 pointer-events-none px-3"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <div
          className="pointer-events-auto cs-adm-mobile-dock max-w-md mx-auto rounded-[22px] p-1.5 grid gap-0.5"
          style={{ gridTemplateColumns: `repeat(${mobileDockItems.length + 1}, minmax(0, 1fr))` }}
        >
          {mobileDockItems.map((item) => {
            const Icon = item.icon;
            const active = activeMod === item.id;
            const count = item.badgeKey ? badges[item.badgeKey] || 0 : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectModule(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-[16px] transition-colors active:scale-95 cursor-pointer ${
                  active ? 'text-[#F0D693]' : 'text-[#BFB09B] hover:text-[#FAF4E8]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="cs-adm-dock-active"
                    transition={prefersReduced ? { duration: 0.01 } : SPRING_LINEAR}
                    className="absolute inset-0 rounded-[16px] bg-gradient-to-b from-[#DAB45F]/24 to-[#946D26]/12 border border-[#DAB45F]/38"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.85} />
                  {count > 0 && (
                    <span className="absolute -top-1.5 -end-2.5 min-w-[15px] h-[15px] px-1 text-[9px] font-bold rounded-full bg-[#883024] text-[#FCF8F0] flex items-center justify-center tabular-nums ring-[1.5px] ring-[#140E0A]">
                      {count > 9 ? '9+' : count}
                    </span>
                  )}
                </span>
                <span className={`relative z-10 text-[10px] leading-tight truncate max-w-full ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Ouvrir le menu"
            aria-expanded={mobileNavOpen}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-[16px] transition-colors active:scale-95 cursor-pointer ${
              activeInMore || mobileNavOpen ? 'text-[#F0D693]' : 'text-[#BFB09B] hover:text-[#FAF4E8]'
            }`}
          >
            {activeInMore && (
              <motion.span
                layoutId="cs-adm-dock-active"
                transition={prefersReduced ? { duration: 0.01 } : SPRING_LINEAR}
                className="absolute inset-0 rounded-[16px] bg-gradient-to-b from-[#DAB45F]/24 to-[#946D26]/12 border border-[#DAB45F]/38"
              />
            )}
            <span className="relative z-10 flex items-center justify-center">
              <Menu className="w-[18px] h-[18px]" strokeWidth={activeInMore ? 2.2 : 1.85} />
              {moreBadgeTotal > 0 && (
                <span className="absolute -top-1 -end-1.5 w-2 h-2 rounded-full bg-[#DAB45F] ring-[1.5px] ring-[#140E0A]" />
              )}
            </span>
            <span className={`relative z-10 text-[10px] leading-tight ${activeInMore ? 'font-semibold' : 'font-medium'}`}>
              Menu
            </span>
          </button>
        </div>
      </nav>

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navOptions={flatOptions}
        onSelectModule={(id) => selectModule(id as AdminModuleId)}
        onOpenReservation={(resId) => setQuickFolioId(resId)}
        onOpenCopilot={() => setCopilotOpen(true)}
      />

      <AdminCopilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        onNavigate={(mod) => selectModule(mod as AdminModuleId)}
      />

      <ReservationFolioDrawer
        reservationId={quickFolioId}
        onClose={() => setQuickFolioId(null)}
        onUpdated={() => void refreshPulse()}
      />
    </div>
  );
}
