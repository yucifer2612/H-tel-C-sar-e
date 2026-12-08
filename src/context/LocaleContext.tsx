import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { TRANSLATIONS } from '../data/translations';
import type { Locale, LocalizedText } from '../types/hotel';

interface LocaleContextValue {
  locale: Locale;
  isRtl: boolean;
  setLocale: (l: Locale) => void;
  t: (typeof TRANSLATIONS)[Locale];
  pick: (text?: Partial<LocalizedText> | string | null) => string;
  formatNumber: (n: number) => string;
  formatMoney: (amount: number, currency?: string) => string;
  formatDate: (iso: string) => string;
}

const STORAGE_KEY = 'cesaree_hotel_locale';

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlLang = params.get('lang');
      if (urlLang === 'fr' || urlLang === 'en' || urlLang === 'ar') return urlLang;
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'fr' || saved === 'en' || saved === 'ar') return saved;
    } catch {
      // ignore
    }
    return 'fr';
  });

  const isRtl = locale === 'ar';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // ignore
    }
  }, [locale, isRtl]);

  const value = useMemo<LocaleContextValue>(() => {
    const intlLocale = locale === 'ar' ? 'ar-DZ' : locale === 'en' ? 'en-GB' : 'fr-FR';
    return {
      locale,
      isRtl,
      setLocale: (next) => setLocaleState(next),
      t: TRANSLATIONS[locale],
      pick: (text) => {
        if (!text) return '';
        if (typeof text === 'string') return text;
        return text[locale] || text.fr || text.en || text.ar || '';
      },
      formatNumber: (n) => new Intl.NumberFormat(intlLocale).format(n),
      formatMoney: (amount, currency = 'DZD') => {
        const formatted = new Intl.NumberFormat(intlLocale, {
          maximumFractionDigits: 0,
        }).format(Math.round(amount));
        return locale === 'ar' ? `${formatted} دج` : `${formatted} ${currency}`;
      },
      formatDate: (iso) => {
        if (!iso) return '';
        const d = new Date(`${iso}T00:00:00Z`);
        if (Number.isNaN(d.getTime())) return iso;
        return new Intl.DateTimeFormat(intlLocale, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(d);
      },
    };
  }, [locale, isRtl]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used inside LocaleProvider');
  return ctx;
}
