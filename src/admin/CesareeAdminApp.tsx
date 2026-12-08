import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BedDouble,
  Bell,
  Bot,
  ClipboardList,
  Command,
  ExternalLink,
  FileText,
  KeyRound,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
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

interface NavGroup {
  title: string;
  items: Array<{ id: AdminModuleId; label: string; icon: any; permission: string; badgeKey?: string }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Pilotage',
    items: [{ id: 'dashboard', label: 'Tableau de bord', icon: LayoutGrid, permission: 'dashboard.view' }],
  },
  {
    title: 'Séjours & Opérations',
    items: [
      { id: 'reservations', label: 'Réservations & Planning', icon: ClipboardList, permission: 'reservations.view', badgeKey: 'pending' },
      { id: 'frontdesk', label: 'Réception (Check-In/Out)', icon: KeyRound, permission: 'checkin.manage' },
      { id: 'housekeeping', label: 'Gouvernante', icon: Sparkles, permission: 'housekeeping.view', badgeKey: 'dirty' },
    ],
  },
  {
    title: 'Hébergement & Revenus',
    items: [
      { id: 'rooms', label: 'Chambres & Tarifs', icon: BedDouble, permission: 'rooms.view' },
      { id: 'promos_reviews', label: 'Offres & Avis Clients', icon: Tag, permission: 'promotions.manage' },
      { id: 'finance', label: 'Finances & Rapports', icon: Wallet, permission: 'finance.view' },
    ],
  },
  {
    title: 'Hospitalité & Clients',
    items: [
      { id: 'dining_events', label: 'Table, Café & Événements', icon: UtensilsCrossed, permission: 'services.view', badgeKey: 'events' },
      { id: 'guests', label: 'Clients (CRM)', icon: Users, permission: 'guests.view' },
      { id: 'inquiries', label: 'Messages Clients', icon: Mail, permission: 'notifications.view', badgeKey: 'inquiries' },
      { id: 'ai_concierge', label: 'Conciergerie IA', icon: Bot, permission: 'ai.view' },
    ],
  },
  {
    title: 'Contenu & Direction',
    items: [
      { id: 'cms_media', label: 'CMS & Galerie Médias', icon: FileText, permission: 'cms.manage' },
      { id: 'staff', label: 'Équipe & Rôles (RBAC)', icon: UserCog, permission: 'staff.manage' },
      { id: 'logs', label: 'Journal d’Audit', icon: Activity, permission: 'logs.view' },
      { id: 'settings', label: 'Paramètres', icon: Settings, permission: 'settings.manage' },
    ],
  },
];

export function CesareeAdminApp({ onBackToSite }: { onBackToSite: () => void }) {
  const [user, setUser] = useState<AdminStaffUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [activeMod, setActiveMod] = useState<AdminModuleId>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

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
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0F1914] text-[#F6F2EA] flex items-center justify-center text-sm font-serif">
        Vérification de session Hôtel Césarée PMS…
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

  const flatOptions = visibleGroups.flatMap((g) =>
    g.items.map((it) => ({ id: it.id, label: it.label, group: g.title }))
  );

  const activeItem = flatOptions.find((o) => o.id === activeMod);

  const handleLogout = async () => {
    await adminFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  };

  const markNotifRead = async (id: number, linkMod?: string) => {
    await adminFetch(`/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
    setUnreadNotifs((prev) => prev.filter((n) => n.id !== id));
    if (linkMod) {
      const mapped =
        linkMod === 'events' ? 'dining_events' : linkMod === 'reviews' ? 'promos_reviews' : linkMod;
      setActiveMod(mapped as AdminModuleId);
      setNotifOpen(false);
    }
  };

  const SidebarContent = (
    <>
      <div
        className={`h-16 border-b border-[#F6F2EA]/10 flex items-center shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-4'
        }`}
      >
        <BrandCrest size="sm" showWordmark={!collapsed} tone="light" />
        {!collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Réduire le menu"
            title="Réduire le menu"
            className="hidden lg:inline-flex p-1.5 text-[#C9C1B3] hover:text-[#D9B66B] cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-2.5 py-4 space-y-5 overflow-y-auto">
        {visibleGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-semibold text-[#D9B66B]/70 tracking-wider uppercase">
                {group.title}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeMod === item.id;
              const count = item.badgeKey ? badges[item.badgeKey] || 0 : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  onClick={() => {
                    setActiveMod(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full px-2.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 rounded-[2px] transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D9B66B] text-[#0F1914] font-semibold shadow-sm'
                      : 'text-[#E6E0D5] hover:bg-[#F6F2EA]/8 hover:text-[#D9B66B]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-semibold rounded-[2px] tabular-nums ${
                        active ? 'bg-[#0F1914]/15 text-[#0F1914]' : 'bg-[#7A2B29] text-[#F6F2EA]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3.5 border-t border-[#F6F2EA]/10 space-y-3 text-xs shrink-0">
        {!collapsed && (
          <div className="px-1">
            <p className="font-medium text-[#F6F2EA] truncate">{user.full_name}</p>
            <p className="text-[11px] text-[#D9B66B] truncate">{user.role}</p>
          </div>
        )}
        <div className={`flex items-center ${collapsed ? 'flex-col gap-2' : 'justify-between gap-2'}`}>
          <button
            type="button"
            onClick={onBackToSite}
            title="Voir le site public"
            className="inline-flex items-center gap-1.5 text-[#C9C1B3] hover:text-[#D9B66B] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {!collapsed && <span>Site public</span>}
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            title="Déconnexion"
            className="inline-flex items-center gap-1.5 text-[#C9C1B3] hover:text-red-300 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {!collapsed && <span>Quitter</span>}
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div dir="ltr" className="min-h-screen bg-[#F4F0E8] text-[#161513] flex">
      {/* Desktop Executive Sidebar */}
      <aside
        className={`hidden lg:flex flex-col relative z-40 bg-[#14211A] text-[#F6F2EA] border-e border-[#D9B66B]/18 shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[264px]'
        }`}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-[85] flex bg-[#0C1410]/60" onClick={() => setMobileNavOpen(false)}>
          <aside
            className="w-72 bg-[#14211A] text-[#F6F2EA] flex flex-col h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end p-2 border-b border-[#F6F2EA]/10">
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Fermer"
                className="p-1.5 text-[#C9C1B3]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Executive Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Frosted 64px Executive Command Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-[#FCFBF7]/92 backdrop-blur-md border-b border-[#E5DED0] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden p-2 border border-[#DCD3C2] rounded-[2px]"
            >
              <Menu className="w-4 h-4" />
            </button>
            {collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Déplier le menu"
                title="Déplier le menu"
                className="hidden lg:inline-flex p-2 bg-white border border-[#DCD3C2] hover:border-[#9F7C38] text-[#18271F] rounded-[2px] cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <p className="text-[11px] text-stone-500 hidden sm:block">
                {activeItem?.group || 'PMS'} · Cherchell
              </p>
              <p className="font-serif text-base text-[#161513] truncate">
                {activeItem?.label || 'Tableau de bord'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Global ⌘K Command Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="px-3 py-1.5 text-xs text-stone-500 bg-white border border-[#DCD3C2] hover:border-[#9F7C38] rounded-[2px] inline-flex items-center gap-2 cursor-pointer"
            >
              <Command className="w-3.5 h-3.5 text-[#9F7C38]" />
              <span className="hidden md:inline">Rechercher…</span>
              <kbd className="text-[10px] px-1.5 py-0.5 bg-[#F4F0E8] border border-[#E5DED0] rounded-[2px]">
                Ctrl K
              </kbd>
            </button>

            {/* Executive AI Copilot Trigger */}
            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              className="px-3 py-1.5 text-xs font-medium bg-[#18271F] text-[#D9B66B] hover:bg-[#0F1914] border border-[#D9B66B]/35 rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Copilote IA</span>
            </button>

            {/* Notifications Bell Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative p-2 bg-white border border-[#DCD3C2] hover:border-[#9F7C38] rounded-[2px] cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#161513]" />
                {unreadNotifs.length > 0 && (
                  <span className="absolute -top-1 -end-1 w-4 h-4 text-[10px] font-bold bg-[#7A2B29] text-white rounded-full flex items-center justify-center tabular-nums">
                    {unreadNotifs.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 bg-white border border-[#DCD3C2] shadow-xl rounded-[2px] z-50 overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#F6F2EA] border-b border-[#E5DED0] flex justify-between items-center text-xs font-semibold">
                    <span>Alertes &amp; Notifications</span>
                    <span className="text-stone-500">{unreadNotifs.length}</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F0E9DC] text-xs">
                    {unreadNotifs.length === 0 ? (
                      <p className="p-4 text-stone-400 text-center">Aucune alerte non lue.</p>
                    ) : (
                      unreadNotifs.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => void markNotifRead(n.id, n.link_module)}
                          className="w-full p-3 text-start hover:bg-[#FCFBF7] space-y-0.5 cursor-pointer"
                        >
                          <p className="font-semibold text-[#161513]">{n.title}</p>
                          <p className="text-stone-500 line-clamp-2">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {clockText && (
              <span className="hidden xl:inline text-xs text-stone-500 tabular-nums capitalize ps-2 border-s border-[#E5DED0]">
                {clockText}
              </span>
            )}
          </div>
        </header>

        {/* Active Module Workspace */}
        <main className="flex-1 p-5 sm:p-7 lg:p-9 max-w-[1600px] w-full mx-auto">
          {activeMod === 'dashboard' && (
            <DashboardModule
              userName={user.full_name}
              onNavigate={(m) => setActiveMod(m as AdminModuleId)}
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
        </main>
      </div>

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navOptions={flatOptions}
        onSelectModule={(id) => setActiveMod(id as AdminModuleId)}
        onOpenCopilot={() => setCopilotOpen(true)}
      />

      <AdminCopilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        onNavigate={(mod) => setActiveMod(mod as AdminModuleId)}
      />
    </div>
  );
}
