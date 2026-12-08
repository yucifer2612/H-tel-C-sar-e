import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import { calculateNights, getTodayIso } from '../lib/booking';

interface DateRangeCalendarProps {
  checkIn: string;
  checkOut: string;
  onChange: (nextCheckIn: string, nextCheckOut: string) => void;
  monthsToShow?: 1 | 2;
  className?: string;
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseMonthStart(iso: string): { year: number; month: number } {
  const base = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00Z`) : new Date();
  return { year: base.getUTCFullYear(), month: base.getUTCMonth() };
}

export function DateRangeCalendar({
  checkIn,
  checkOut,
  onChange,
  monthsToShow = 2,
  className = '',
}: DateRangeCalendarProps) {
  const { locale, isRtl, formatDate, formatNumber } = useLocale();
  const today = useMemo(() => getTodayIso(), []);
  const initial = useMemo(() => parseMonthStart(checkIn || today), [checkIn, today]);

  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [selectingEnd, setSelectingEnd] = useState(false);
  const [hoverIso, setHoverIso] = useState<string | null>(null);

  const intlLocale = locale === 'ar' ? 'ar-DZ' : locale === 'en' ? 'en-GB' : 'fr-FR';

  const weekdays = useMemo(() => {
    return locale === 'ar'
      ? ['إث', 'ثل', 'أر', 'خم', 'جم', 'سب', 'أح']
      : locale === 'en'
        ? ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
        : ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'];
  }, [locale]);

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(d.getUTCFullYear());
    setViewMonth(d.getUTCMonth());
  };

  const handleDayClick = (iso: string) => {
    if (iso < today) return;
    if (!selectingEnd || !checkIn || iso <= checkIn) {
      onChange(iso, '');
      setSelectingEnd(true);
      setHoverIso(null);
    } else {
      onChange(checkIn, iso);
      setSelectingEnd(false);
      setHoverIso(null);
    }
  };

  const months = useMemo(() => {
    const list: Array<{ year: number; month: number; title: string; cells: Array<string | null> }> = [];
    for (let offset = 0; offset < monthsToShow; offset++) {
      const d = new Date(Date.UTC(viewYear, viewMonth + offset, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const title = new Intl.DateTimeFormat(intlLocale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(d);

      // Monday-first grid (0 = Monday ... 6 = Sunday)
      const firstDow = (d.getUTCDay() + 6) % 7;
      const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const cells: Array<string | null> = [];
      for (let i = 0; i < firstDow; i++) cells.push(null);
      for (let day = 1; day <= daysInMonth; day++) {
        cells.push(toIso(y, m, day));
      }
      list.push({ year: y, month: m, title, cells });
    }
    return list;
  }, [viewYear, viewMonth, monthsToShow, intlLocale]);

  const effectiveEnd = checkOut || (selectingEnd && hoverIso && hoverIso > checkIn ? hoverIso : '');
  const nights = checkIn && checkOut ? calculateNights(checkIn, checkOut) : 0;

  const legend = {
    fr: {
      prev: 'Mois précédent',
      next: 'Mois suivant',
      promptStart: 'Sélectionnez votre date d’arrivée',
      promptEnd: 'Sélectionnez votre date de départ',
      weekend: 'Ven / Sam : tarif week-end',
      nightsLabel: (n: number) => `${n} nuit${n > 1 ? 's' : ''}`,
    },
    en: {
      prev: 'Previous month',
      next: 'Next month',
      promptStart: 'Select your check-in date',
      promptEnd: 'Select your check-out date',
      weekend: 'Fri / Sat: weekend rate',
      nightsLabel: (n: number) => `${n} night${n > 1 ? 's' : ''}`,
    },
    ar: {
      prev: 'الشهر السابق',
      next: 'الشهر التالي',
      promptStart: 'اختر تاريخ الوصول',
      promptEnd: 'اختر تاريخ المغادرة',
      weekend: 'الجمعة / السبت: تعريفة عطلة نهاية الأسبوع',
      nightsLabel: (n: number) => (n === 1 ? 'ليلة واحدة' : `${formatNumber(n)} ليالٍ`),
    },
  }[locale];

  return (
    <div className={`border border-hairline bg-surface-card p-4 sm:p-6 cs-shadow-soft ${className}`}>
      {/* Header Navigation */}
      <div className="flex items-center justify-between gap-2 pb-3.5 mb-3.5 border-b border-hairline">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label={legend.prev}
          className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center border border-hairline hover:border-brass text-iron-ink rounded-[2px] cursor-pointer transition-colors shrink-0"
        >
          {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <div className="text-center min-w-0">
          <p className="text-xs font-medium text-brass truncate">
            {selectingEnd
              ? legend.promptEnd
              : checkIn && checkOut
                ? `${formatDate(checkIn)} — ${formatDate(checkOut)}`
                : legend.promptStart}
          </p>
          {nights > 0 && (
            <p className="text-[11px] text-stone-muted mt-0.5 tabular-nums">
              {legend.nightsLabel(nights)}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label={legend.next}
          className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center border border-hairline hover:border-brass text-iron-ink rounded-[2px] cursor-pointer transition-colors shrink-0"
        >
          {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Month Grids (1 compact month on mobile < md, 2 side-by-side months on tablet/desktop) */}
      <div className={`grid grid-cols-1 ${monthsToShow === 2 ? 'md:grid-cols-2' : ''} gap-6 sm:gap-8`}>
        {months.map((m, mIdx) => (
          <div
            key={`${m.year}-${m.month}`}
            className={monthsToShow === 2 && mIdx === 1 ? 'hidden md:block' : ''}
          >
            <p className="font-serif text-base text-iron-ink text-center capitalize mb-3">
              {m.title}
            </p>
            <div className="grid grid-cols-7 gap-1 mb-1.5">
              {weekdays.map((wd, idx) => (
                <div
                  key={wd}
                  className={`text-center text-[11px] font-medium py-1 ${
                    idx === 4 || idx === 5 ? 'text-brass' : 'text-stone-muted'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {m.cells.map((iso, idx) => {
                if (!iso) return <div key={`e-${idx}`} className="h-10 sm:h-9" />;
                const disabled = iso < today;
                const isStart = iso === checkIn;
                const isEnd = iso === checkOut;
                const inRange =
                  Boolean(checkIn && effectiveEnd) && iso > checkIn && iso < effectiveEnd;
                const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
                const isWeekend = dow === 5 || dow === 6;
                const dayNum = Number(iso.slice(8, 10));

                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleDayClick(iso)}
                    onMouseEnter={() => selectingEnd && setHoverIso(iso)}
                    className={`relative h-10 sm:h-9 text-xs font-medium tabular-nums rounded-[2px] transition-colors flex items-center justify-center ${
                      disabled
                        ? 'text-stone-muted/35 cursor-not-allowed'
                        : isStart || isEnd
                          ? 'bg-[#18271F] text-[#F6F2EA] border border-[#D9B66B] font-semibold cursor-pointer'
                          : inRange
                            ? 'bg-[#D9B66B]/22 text-iron-ink cursor-pointer'
                            : 'text-iron-ink hover:bg-brass/15 hover:border-brass cursor-pointer'
                    }`}
                  >
                    <span>{formatNumber(dayNum)}</span>
                    {!disabled && isWeekend && !isStart && !isEnd && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-1 w-1 h-1 rounded-full bg-brass/70"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer Legend */}
      <div className="mt-4 pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-brass" />
          {legend.weekend}
        </span>
        {checkIn && checkOut && (
          <span className="text-iron-ink font-medium tabular-nums">
            {formatDate(checkIn)} → {formatDate(checkOut)}
          </span>
        )}
      </div>
    </div>
  );
}
