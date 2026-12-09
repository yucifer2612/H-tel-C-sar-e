import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { getDefaultStayDates } from '../lib/booking';

export interface SharedBookingDraft {
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  roomSlug: string;
  promoCode: string;
  revision: number;
}

interface SiteControlContextValue {
  bookingDraft: SharedBookingDraft;
  patchBookingDraft: (patch: Partial<Omit<SharedBookingDraft, 'revision'>>) => void;
  conciergeOpen: boolean;
  setConciergeOpen: (open: boolean) => void;
  conciergeInitialTab: 'chat' | 'voice' | 'reception';
  openConcierge: (tab?: 'chat' | 'voice' | 'reception') => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  mobileBarVisible: boolean;
  setMobileBarVisible: (visible: boolean) => void;
  introReplayKey: number;
  replayIntro: () => void;
}

const SiteControlContext = createContext<SiteControlContextValue | null>(null);

export function SiteControlProvider({ children }: { children: React.ReactNode }) {
  const defaults = useMemo(() => getDefaultStayDates(), []);
  const [bookingDraft, setBookingDraft] = useState<SharedBookingDraft>({
    checkIn: defaults.checkIn,
    checkOut: defaults.checkOut,
    adults: 2,
    children: 0,
    roomSlug: '',
    promoCode: '',
    revision: 0,
  });

  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [conciergeInitialTab, setConciergeInitialTab] = useState<'chat' | 'voice' | 'reception'>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileBarVisible, setMobileBarVisible] = useState(false);
  const [introReplayKey, setIntroReplayKey] = useState(0);

  const replayIntro = useCallback(() => {
    setMobileMenuOpen(false);
    setConciergeOpen(false);
    setIntroReplayKey((k) => k + 1);
  }, []);

  const patchBookingDraft = useCallback(
    (patch: Partial<Omit<SharedBookingDraft, 'revision'>>) => {
      setBookingDraft((prev) => ({
        ...prev,
        ...patch,
        revision: prev.revision + 1,
      }));
    },
    []
  );

  const openConcierge = useCallback((tab: 'chat' | 'voice' | 'reception' = 'chat') => {
    setMobileMenuOpen(false);
    setConciergeInitialTab(tab);
    setConciergeOpen(true);
  }, []);

  const value = useMemo(
    () => ({
      bookingDraft,
      patchBookingDraft,
      conciergeOpen,
      setConciergeOpen,
      conciergeInitialTab,
      openConcierge,
      mobileMenuOpen,
      setMobileMenuOpen,
      mobileBarVisible,
      setMobileBarVisible,
      introReplayKey,
      replayIntro,
    }),
    [
      bookingDraft,
      patchBookingDraft,
      conciergeOpen,
      conciergeInitialTab,
      openConcierge,
      mobileMenuOpen,
      mobileBarVisible,
      introReplayKey,
      replayIntro,
    ]
  );

  return <SiteControlContext.Provider value={value}>{children}</SiteControlContext.Provider>;
}

export function useSiteControl(): SiteControlContextValue {
  const ctx = useContext(SiteControlContext);
  if (!ctx) throw new Error('useSiteControl must be used inside SiteControlProvider');
  return ctx;
}
