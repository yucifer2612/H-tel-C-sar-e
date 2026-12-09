import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Minus,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  XCircle,
} from 'lucide-react';
import { BrandCrest } from '../components/BrandCrest';
import { DateRangeCalendar } from '../components/DateRangeCalendar';
import { HotelImage } from '../components/HotelImage';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { useRouter } from '../context/RouterContext';
import { useSiteControl } from '../context/SiteControlContext';
import { calculateNights, getDefaultStayDates, getTodayIso, validateBookingDraft } from '../lib/booking';
import {
  cancelPublicBooking,
  createPublicBooking,
  fetchStayQuote,
  lookupPublicBooking,
  modifyPublicBooking,
  type BookingRecordResponse,
  type LiveStayQuote,
} from '../services/api';
import type { BookingDraft, BookingValidationErrors, PaymentPreference } from '../types/hotel';

export function BookingPage() {
  const { t, locale, pick, formatMoney, formatDate, formatNumber } = useLocale();
  const { rooms, addons, promotions, settings } = usePublicSite();
  const { searchParams } = useRouter();
  const { bookingDraft: shared, openConcierge } = useSiteControl();
  const defaults = useMemo(() => getDefaultStayDates(), []);

  const initialRoom = searchParams.get('room') || shared.roomSlug || rooms[0]?.slug || 'chambre-balcon-vue-mer';

  const [draft, setDraft] = useState<BookingDraft>({
    checkIn: searchParams.get('checkIn') || shared.checkIn || defaults.checkIn,
    checkOut: searchParams.get('checkOut') || shared.checkOut || defaults.checkOut,
    adults: Number(searchParams.get('adults')) || shared.adults || 2,
    children: Number(searchParams.get('children')) || shared.children || 0,
    roomSlug: rooms.some((r) => r.slug === initialRoom) ? initialRoom : rooms[0]?.slug || initialRoom,
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    paymentPreference: 'on_site',
    specialRequests: '',
  });

  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [promoInput, setPromoInput] = useState((searchParams.get('promo') || shared.promoCode || '').toUpperCase());
  const [appliedPromo, setAppliedPromo] = useState((searchParams.get('promo') || shared.promoCode || '').toUpperCase());

  const [quote, setQuote] = useState<LiveStayQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [errors, setErrors] = useState<BookingValidationErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<BookingRecordResponse | null>(null);
  const idempotencyKeyRef = useRef(`cs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  // Manage Existing Reservation
  const [lookupRef, setLookupRef] = useState('');
  const [lookupContact, setLookupContact] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [foundBooking, setFoundBooking] = useState<BookingRecordResponse | null>(null);
  const [modifyMode, setModifyMode] = useState(false);
  const [modCheckIn, setModCheckIn] = useState('');
  const [modCheckOut, setModCheckOut] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  const selectedRoom = rooms.find((r) => r.slug === draft.roomSlug) || rooms[0];
  const nights = calculateNights(draft.checkIn, draft.checkOut);
  const today = getTodayIso();

  useEffect(() => {
    if (!draft.roomSlug || !draft.checkIn || !draft.checkOut || draft.checkOut <= draft.checkIn) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    setQuoteLoading(true);
    fetchStayQuote({
      roomSlug: draft.roomSlug,
      checkIn: draft.checkIn,
      checkOut: draft.checkOut,
      addons: selectedAddons,
      promoCode: appliedPromo,
    })
      .then((q) => {
        if (!cancelled) setQuote(q);
      })
      .catch(() => {
        if (!cancelled) setQuote(null);
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [draft.roomSlug, draft.checkIn, draft.checkOut, selectedAddons, appliedPromo]);

  const toggleAddon = (code: string) => {
    setSelectedAddons((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    const validation = validateBookingDraft(draft, locale);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    if (selectedRoom && draft.adults + draft.children > selectedRoom.maxGuests) {
      setSubmitError(
        `${pick(selectedRoom.name)} : ${t.rooms.upToGuests} ${selectedRoom.maxGuests} ${t.rooms.guestsWord}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const saved = await createPublicBooking({
        ...draft,
        addons: selectedAddons,
        promoCode: appliedPromo,
        locale,
        idempotencyKey: idempotencyKeyRef.current,
      });
      setConfirmed(saved);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      setSubmitError(err?.message || 'Impossible de finaliser la demande.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError('');
    setActionNotice('');
    setModifyMode(false);
    setLookupLoading(true);
    try {
      const rec = await lookupPublicBooking(lookupRef, lookupContact);
      setFoundBooking(rec);
      setModCheckIn(rec.checkIn);
      setModCheckOut(rec.checkOut);
    } catch (err: any) {
      setFoundBooking(null);
      setLookupError(err?.message || 'Réservation introuvable.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleModify = async () => {
    if (!foundBooking) return;
    setActionBusy(true);
    setLookupError('');
    try {
      const updated = await modifyPublicBooking(foundBooking.reference, {
        verificationContact: lookupContact,
        checkIn: modCheckIn,
        checkOut: modCheckOut,
      });
      setFoundBooking(updated);
      setModifyMode(false);
      setActionNotice('Dates mises à jour avec succès.');
    } catch (err: any) {
      setLookupError(err?.message || 'Modification impossible.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!foundBooking) return;
    setActionBusy(true);
    setLookupError('');
    try {
      await cancelPublicBooking(foundBooking.reference, lookupContact);
      setFoundBooking({ ...foundBooking, status: 'Cancelled', roomNumber: null });
      setActionNotice(t.booking.cancelledMsg);
    } catch (err: any) {
      setLookupError(err?.message || 'Annulation impossible.');
    } finally {
      setActionBusy(false);
    }
  };

  const showRates = settings.websiteIntegration.showPublicRates;
  const guarantees = {
    fr: [
      'Disponibilité vérifiée en temps réel',
      'Règlement à la réception · zéro prépaiement carte',
      'Modification ou annulation gratuite jusqu’à 48h',
    ],
    en: [
      'Live room inventory verified in real time',
      'Pay on arrival at reception · no card prepayment',
      'Free cancellation or change up to 48 hours prior',
    ],
    ar: [
      'التحقق المباشر من التوفر الفعلي للغرف',
      'الدفع في الاستقبال عند الوصول دون خصم مسبق',
      'إلغاء أو تعديل مجاني حتى 48 ساعة قبل الوصول',
    ],
  }[locale];

  const stepsMeta = [
    { num: '01', label: t.booking.stepDates, done: Boolean(draft.checkIn && draft.checkOut && nights > 0) },
    { num: '02', label: t.booking.stepRoom, done: Boolean(draft.roomSlug) },
    { num: '03', label: t.booking.stepExtras, done: selectedAddons.length > 0 || Boolean(appliedPromo) },
    { num: '04', label: t.booking.stepGuest, done: Boolean(draft.guestName && draft.guestEmail && draft.guestPhone) },
  ];

  const selectedBadge = locale === 'ar' ? 'مختارة' : locale === 'en' ? 'Selected' : 'Sélectionnée';
  const roomsShortUnit = locale === 'ar' ? 'غرف' : locale === 'en' ? 'rm.' : 'ch.';
  const conciergeAssistLabel =
    locale === 'ar' ? 'مساعدة الكونسيرج' : locale === 'en' ? 'Concierge help' : 'Aide Concierge';

  return (
    <div className="pt-[64px] lg:pt-[76px]">
      {/* Architectural Header with Subtle Facade Watermark */}
      <section className="relative bg-[#1B140E] text-[#F6F0E6] py-10 sm:py-14 lg:py-20 border-b border-[#DAB45F]/22 overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <HotelImage
            src="/images/facade-night.jpg"
            alt=""
            crop="landscape"
            priority
            sizes="100vw"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#110C08]/95 via-[#1B140E]/88 to-[#1B140E]/75" />

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-5 sm:space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5 sm:space-y-3">
              <p className="text-xs font-medium text-[#DAB45F]">{t.brand.city} · {t.brand.motto}</p>
              <h1 className="type-display text-[#F6F0E6]">{t.booking.title}</h1>
              <p className="text-[#D4CEC2] text-sm sm:text-base leading-relaxed">{t.booking.subtitle}</p>
            </div>
            <button
              type="button"
              data-testid="booking-mobile-concierge"
              onClick={() => openConcierge('chat')}
              className="lg:hidden self-start inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-medium bg-[#110C08]/75 border border-[#DAB45F]/45 text-[#F6F0E6] hover:border-[#DAB45F] rounded-[2px] transition-colors cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#DAB45F]" aria-hidden="true" />
              <MessageSquare className="w-3.5 h-3.5 text-[#DAB45F]" aria-hidden="true" />
              <span>{conciergeAssistLabel}</span>
            </button>
          </div>

          {!confirmed && (
            <ol className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 pt-1">
              {stepsMeta.map((st) => (
                <li
                  key={st.num}
                  className={`px-2.5 sm:px-4 py-2.5 sm:py-3 border backdrop-blur-sm flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs ${
                    st.done
                      ? 'bg-[#DAB45F]/14 border-[#DAB45F]/55 text-[#F6F0E6]'
                      : 'bg-[#110C08]/50 border-[#F6F0E6]/16 text-[#C9C1B3]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded-full text-[10px] sm:text-[11px] font-semibold shrink-0 ${
                      st.done ? 'bg-[#DAB45F] text-[#110C08]' : 'border border-[#F6F0E6]/30 text-[#DAB45F]'
                    }`}
                  >
                    {st.done ? <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : st.num}
                  </span>
                  <span className="truncate font-medium">{st.label}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <section className="py-10 sm:py-14 lg:py-20 bg-stone-canvas cs-mineral-surface">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
          {confirmed ? (
            /* Embossed Hotel Confirmation Certificate */
            <div className="max-w-3xl mx-auto cs-editorial-frame p-8 sm:p-12 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-hairline">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-[#1B140E] rounded-[2px]">
                    <BrandCrest size="md" showWordmark={false} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-brass">{t.brand.name} · Cherchell</p>
                    <h2 className="type-h2 text-iron-ink">{t.booking.confirmedTitle}</h2>
                  </div>
                </div>
                <CheckCircle2 className="w-9 h-9 text-brass shrink-0" />
              </div>

              <p className="text-sm text-stone-muted">{t.booking.confirmedSubtitle}</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 bg-stone-canvas border border-brass/40">
                <div>
                  <p className="text-xs text-stone-muted">{t.booking.referenceLabel}</p>
                  <p data-testid="booking-reference" className="font-serif text-2xl text-iron-ink mt-1 tabular-nums">
                    {confirmed.reference}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-muted">{t.booking.statusLabel}</p>
                  <span className="inline-block mt-1.5 px-3 py-1 text-xs font-medium bg-[#1B140E] text-[#DAB45F]">
                    {confirmed.status}
                  </span>
                </div>
                {confirmed.roomNumber && (
                  <div>
                    <p className="text-xs text-stone-muted">{t.booking.assignedRoom}</p>
                    <p className="font-serif text-xl text-iron-ink mt-1 tabular-nums">
                      N° {confirmed.roomNumber}
                    </p>
                  </div>
                )}
              </div>

              <dl className="divide-y divide-hairline border-y border-hairline text-sm">
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-stone-muted">{t.booking.stepRoom}</dt>
                  <dd className="font-medium text-iron-ink">{pick(confirmed.roomName)}</dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-stone-muted">{t.booking.stepDates}</dt>
                  <dd className="text-iron-ink tabular-nums">
                    {formatDate(confirmed.checkIn)} — {formatDate(confirmed.checkOut)} ({t.booking.nights(confirmed.nights)})
                  </dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-stone-muted">{t.booking.guestName}</dt>
                  <dd className="text-iron-ink">{confirmed.guestName}</dd>
                </div>
                <div className="py-3.5 flex justify-between gap-4">
                  <dt className="text-stone-muted">{t.booking.paymentTitle}</dt>
                  <dd className="text-iron-ink">{t.booking.paymentOnSite}</dd>
                </div>
                {showRates && confirmed.totalAmount > 0 && (
                  <div className="py-4 flex justify-between items-baseline">
                    <dt className="font-semibold text-iron-ink">{t.booking.total}</dt>
                    <dd className="font-serif text-2xl text-iron-ink tabular-nums">
                      {formatMoney(confirmed.totalAmount, confirmed.currency)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="flex flex-wrap gap-3 no-print pt-2">
                <button type="button" onClick={() => window.print()} className="cs-btn-outline">
                  <Printer className="w-4 h-4" />
                  <span>{t.booking.printReceipt}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmed(null);
                    idempotencyKeyRef.current = `cs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
                  }}
                  className="cs-btn-primary"
                >
                  {t.booking.newBooking}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              {/* Left 8 Columns — Atelier Steps */}
              <div className="lg:col-span-8 space-y-8">
                {/* STEP 01: BESPOKE DUAL-MONTH CALENDAR & GUEST STEPPERS */}
                <div className="p-6 sm:p-8 border border-hairline bg-surface-card cs-shadow-soft space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-hairline">
                    <h2 className="type-h3 text-iron-ink flex items-center gap-3">
                      <span className="text-xs font-sans font-semibold px-2 py-0.5 bg-stone-canvas border border-hairline text-brass">
                        01
                      </span>
                      <span>{t.booking.stepDates}</span>
                    </h2>
                    {nights > 0 && (
                      <span className="text-xs font-medium text-brass tabular-nums">
                        {formatDate(draft.checkIn)} — {formatDate(draft.checkOut)} ({t.booking.nights(nights)})
                      </span>
                    )}
                  </div>

                  {/* Interactive Heritage Calendar */}
                  <DateRangeCalendar
                    checkIn={draft.checkIn}
                    checkOut={draft.checkOut}
                    onChange={(ci, co) =>
                      setDraft((d) => ({ ...d, checkIn: ci, checkOut: co || d.checkOut }))
                    }
                  />
                  {(errors.checkIn || errors.checkOut) && (
                    <p className="text-xs text-crimson">{errors.checkIn || errors.checkOut}</p>
                  )}

                  {/* Refined Guest Steppers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 border border-hairline bg-alabaster flex items-center justify-between">
                      <div>
                        <p className="text-xs text-stone-muted">{t.booking.adults}</p>
                        <p className="font-serif text-lg text-iron-ink tabular-nums">
                          {formatNumber(draft.adults)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Retirer un adulte"
                          onClick={() => setDraft((d) => ({ ...d, adults: Math.max(1, d.adults - 1) }))}
                          className="w-9 h-9 flex items-center justify-center border border-hairline bg-surface-card hover:border-brass cursor-pointer rounded-[2px]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Ajouter un adulte"
                          onClick={() => setDraft((d) => ({ ...d, adults: Math.min(3, d.adults + 1) }))}
                          className="w-9 h-9 flex items-center justify-center border border-hairline bg-surface-card hover:border-brass cursor-pointer rounded-[2px]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 border border-hairline bg-alabaster flex items-center justify-between">
                      <div>
                        <p className="text-xs text-stone-muted">{t.booking.children}</p>
                        <p className="font-serif text-lg text-iron-ink tabular-nums">
                          {formatNumber(draft.children)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Retirer un enfant"
                          onClick={() => setDraft((d) => ({ ...d, children: Math.max(0, d.children - 1) }))}
                          className="w-9 h-9 flex items-center justify-center border border-hairline bg-surface-card hover:border-brass cursor-pointer rounded-[2px]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Ajouter un enfant"
                          onClick={() => setDraft((d) => ({ ...d, children: Math.min(2, d.children + 1) }))}
                          className="w-9 h-9 flex items-center justify-center border border-hairline bg-surface-card hover:border-brass cursor-pointer rounded-[2px]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* STEP 02: ARCHITECTURAL ROOM SELECTION */}
                <div className="p-6 sm:p-8 border border-hairline bg-surface-card cs-shadow-soft space-y-6">
                  <div className="pb-4 border-b border-hairline">
                    <h2 className="type-h3 text-iron-ink flex items-center gap-3">
                      <span className="text-xs font-sans font-semibold px-2 py-0.5 bg-stone-canvas border border-hairline text-brass">
                        02
                      </span>
                      <span>{t.booking.stepRoom}</span>
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {rooms.map((room) => {
                      const active = room.slug === draft.roomSlug;
                      const exceedsCap = draft.adults + draft.children > room.maxGuests;
                      return (
                        <button
                          key={room.slug}
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, roomSlug: room.slug }))}
                          className={`group text-start border transition-all overflow-hidden flex flex-col cursor-pointer rounded-[2px] ${
                            active
                              ? 'border-[#1B140E] bg-alabaster ring-2 ring-[#DAB45F] cs-shadow-soft'
                              : 'border-hairline bg-surface-card hover:border-brass'
                          } ${exceedsCap ? 'opacity-60' : ''}`}
                        >
                          <div className="relative aspect-[3/2] sm:aspect-[16/10] w-full overflow-hidden">
                            <HotelImage
                              src={room.imageUrl}
                              alt={pick(room.name)}
                              crop="landscape"
                              sizes="(max-width: 768px) 100vw, 440px"
                              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                            />
                            {active && (
                              <span className="absolute top-3 end-3 px-2.5 py-1 text-[11px] font-semibold bg-[#1B140E] text-[#DAB45F] inline-flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                {selectedBadge}
                              </span>
                            )}
                            <span className="absolute bottom-2.5 start-2.5 px-2.5 py-0.5 text-[11px] bg-[#110C08]/82 text-[#F6F0E6] backdrop-blur-sm">
                              {pick(room.viewType)}
                            </span>
                          </div>

                          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                            <div className="space-y-1">
                              <p className="font-serif text-base text-iron-ink leading-snug">
                                {pick(room.name)}
                              </p>
                              <p className="text-xs text-stone-muted flex items-center gap-2">
                                <Users className="w-3.5 h-3.5 text-brass shrink-0" />
                                <span>
                                  {pick(room.beds)} · max {room.maxGuests}
                                </span>
                              </p>
                            </div>

                            <div className="pt-2.5 border-t border-hairline flex items-baseline justify-between gap-2">
                              {showRates && room.basePrice > 0 ? (
                                <div>
                                  <span className="font-serif text-lg text-iron-ink tabular-nums">
                                    {formatMoney(room.basePrice, settings.currency)}
                                  </span>
                                  <span className="text-[11px] text-stone-muted ms-1">
                                    / {t.rooms.perNight}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-xs text-stone-muted">{t.rooms.rateOnRequest}</span>
                              )}
                              <span className="text-[11px] text-brass font-medium">
                                {room.operationalRooms} {roomsShortUnit}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* STEP 03: SERVICES & PRIVILEGE CODE */}
                <div className="p-6 sm:p-8 border border-hairline bg-surface-card cs-shadow-soft space-y-6">
                  <div className="pb-4 border-b border-hairline">
                    <h2 className="type-h3 text-iron-ink flex items-center gap-3">
                      <span className="text-xs font-sans font-semibold px-2 py-0.5 bg-stone-canvas border border-hairline text-brass">
                        03
                      </span>
                      <span>{t.booking.stepExtras}</span>
                    </h2>
                  </div>

                  {addons.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {addons.map((addon) => {
                        const checked = selectedAddons.includes(addon.code);
                        return (
                          <label
                            key={addon.code}
                            className={`p-4 border flex items-start justify-between gap-3 cursor-pointer rounded-[2px] transition-colors ${
                              checked
                                ? 'border-[#1B140E] bg-alabaster ring-1 ring-[#DAB45F]'
                                : 'border-hairline bg-stone-canvas/40 hover:border-brass'
                            }`}
                          >
                            <span className="flex items-start gap-2.5 text-sm">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAddon(addon.code)}
                                className="mt-1 accent-[#1B140E]"
                              />
                              <span>
                                <span className="block font-medium text-iron-ink">{pick(addon.name)}</span>
                                <span className="block text-xs text-stone-muted mt-0.5">
                                  {pick(addon.description)}
                                </span>
                              </span>
                            </span>
                            <span className="text-xs font-semibold text-brass tabular-nums shrink-0">
                              +{formatMoney(addon.price, settings.currency)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-2">
                    <label className="block text-xs font-medium text-stone-muted mb-2">
                      {t.booking.promoLabel}
                    </label>
                    <div className="flex gap-2 sm:gap-2.5 max-w-md">
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder={t.booking.promoPlaceholder}
                        className="flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-alabaster text-iron-ink rounded-[2px] uppercase tracking-wider"
                      />
                      <button
                        type="button"
                        onClick={() => setAppliedPromo(promoInput.trim().toUpperCase())}
                        className="cs-btn-outline py-2.5 px-4 sm:px-5 text-xs shrink-0 min-h-[44px]"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        <span>{t.booking.apply}</span>
                      </button>
                    </div>
                    {quote?.promoMessage && (
                      <p
                        className={`text-xs mt-2 ${
                          quote.promoStatus === 'applied' ? 'text-brass font-medium' : 'text-crimson'
                        }`}
                      >
                        {quote.promoMessage}
                      </p>
                    )}
                    {promotions.length > 0 && !appliedPromo && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {promotions.map((p) => (
                          <button
                            key={p.code}
                            type="button"
                            onClick={() => {
                              setPromoInput(p.code);
                              setAppliedPromo(p.code);
                            }}
                            className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 bg-[#1B140E]/6 border border-brass/45 text-brass hover:bg-brass/15 rounded-[2px] cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>
                              {p.code} (−{p.discountValue}
                              {p.discountType === 'percentage' ? '%' : ` ${settings.currency}`})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* STEP 04: GUEST DETAILS & HONEST SETTLEMENT */}
                <div className="p-6 sm:p-8 border border-hairline bg-surface-card cs-shadow-soft space-y-6">
                  <div className="pb-4 border-b border-hairline">
                    <h2 className="type-h3 text-iron-ink flex items-center gap-3">
                      <span className="text-xs font-sans font-semibold px-2 py-0.5 bg-stone-canvas border border-hairline text-brass">
                        04
                      </span>
                      <span>{t.booking.stepGuest}</span>
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-stone-muted mb-1.5">
                        {t.booking.guestName} *
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        value={draft.guestName}
                        onChange={(e) => setDraft((d) => ({ ...d, guestName: e.target.value }))}
                        className="w-full px-3.5 sm:px-4 py-3 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-alabaster text-iron-ink rounded-[2px] focus:border-brass"
                      />
                      {errors.guestName && <p className="text-xs text-crimson mt-1">{errors.guestName}</p>}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-muted mb-1.5">
                        {t.booking.guestEmail} *
                      </label>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        spellCheck={false}
                        value={draft.guestEmail}
                        onChange={(e) => setDraft((d) => ({ ...d, guestEmail: e.target.value }))}
                        className="w-full px-3.5 sm:px-4 py-3 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-alabaster text-iron-ink rounded-[2px] focus:border-brass"
                      />
                      {errors.guestEmail && <p className="text-xs text-crimson mt-1">{errors.guestEmail}</p>}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-muted mb-1.5">
                        {t.booking.guestPhone} *
                      </label>
                      <input
                        type="tel"
                        required
                        autoComplete="tel"
                        value={draft.guestPhone}
                        onChange={(e) => setDraft((d) => ({ ...d, guestPhone: e.target.value }))}
                        className="w-full px-3.5 sm:px-4 py-3 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-alabaster text-iron-ink rounded-[2px] focus:border-brass"
                      />
                      {errors.guestPhone && <p className="text-xs text-crimson mt-1">{errors.guestPhone}</p>}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-muted mb-1.5">
                      {t.booking.specialRequests}
                    </label>
                    <textarea
                      rows={3}
                      value={draft.specialRequests}
                      onChange={(e) => setDraft((d) => ({ ...d, specialRequests: e.target.value }))}
                      className="w-full px-3.5 sm:px-4 py-3 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-alabaster text-iron-ink rounded-[2px] focus:border-brass"
                    />
                  </div>

                  <div className="pt-4 border-t border-hairline space-y-3">
                    <p className="text-xs font-semibold text-iron-ink">{t.booking.paymentTitle}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {(
                        [
                          ['on_site', t.booking.paymentOnSite, t.booking.paymentOnSiteDesc],
                          ['online_upcoming', t.booking.paymentOnlineFuture, t.booking.paymentOnlineFutureDesc],
                        ] as Array<[PaymentPreference, string, string]>
                      ).map(([val, title, desc]) => (
                        <label
                          key={val}
                          className={`p-4 border cursor-pointer rounded-[2px] flex items-start gap-3 transition-colors ${
                            draft.paymentPreference === val
                              ? 'border-[#1B140E] bg-alabaster ring-1 ring-[#DAB45F]'
                              : 'border-hairline bg-stone-canvas/40'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentPref"
                            checked={draft.paymentPreference === val}
                            onChange={() => setDraft((d) => ({ ...d, paymentPreference: val }))}
                            className="mt-1 accent-[#1B140E]"
                          />
                          <span>
                            <span className="block text-xs font-semibold text-iron-ink">{title}</span>
                            <span className="block text-[11px] text-stone-muted mt-1 leading-relaxed">
                              {desc}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 4 Columns — Embossed Hotel Folio Ledger */}
              <aside className="lg:col-span-4 lg:sticky lg:top-[84px] border border-hairline-strong bg-surface-card cs-shadow-elevated overflow-hidden">
                <div className="px-5 py-3.5 bg-[#1B140E] text-[#F6F0E6] border-b border-[#DAB45F]/30 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-[#DAB45F]">{t.brand.name}</p>
                    <h2 className="font-serif text-lg text-[#F6F0E6]">{t.booking.summaryTitle}</h2>
                  </div>
                  <BrandCrest size="sm" showWordmark={false} />
                </div>

                <div className="p-5 space-y-4 lg:max-h-[calc(100vh-236px)] lg:overflow-y-auto">
                  {selectedRoom && (
                    <div className="flex gap-3.5 pb-4 border-b border-hairline">
                      <HotelImage
                        src={selectedRoom.imageUrl}
                        alt={pick(selectedRoom.name)}
                        crop="landscape"
                        sizes="96px"
                        pictureClassName="w-22 h-16 shrink-0 block border border-hairline overflow-hidden"
                        className="w-full h-full object-cover"
                      />
                      <div className="text-sm min-w-0">
                        <p className="font-serif text-iron-ink leading-snug">{pick(selectedRoom.name)}</p>
                        <p className="text-xs text-stone-muted mt-1 tabular-nums">
                          {formatDate(draft.checkIn)} — {draft.checkOut ? formatDate(draft.checkOut) : '…'}
                        </p>
                        <p className="text-[11px] text-brass mt-0.5 tabular-nums">
                          {t.booking.nights(nights)} · {formatNumber(draft.adults + draft.children)}{' '}
                          {t.rooms.guestsWord}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Live Availability Indicator */}
                  <div className="text-xs p-3 bg-alabaster border border-hairline">
                    {quoteLoading ? (
                      <span className="inline-flex items-center gap-2 text-stone-muted">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-brass" />
                        {t.booking.checking}
                      </span>
                    ) : quote?.validationError ? (
                      <span className="inline-flex items-start gap-2 text-crimson">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        {quote.validationError}
                      </span>
                    ) : quote && quote.availableCount > 0 ? (
                      <span className="inline-flex items-center gap-2 text-cypress dark:text-[#DAB45F] font-medium">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-brass" />
                        {t.booking.availableCount(quote.availableCount)}
                      </span>
                    ) : quote && quote.availableCount === 0 ? (
                      <span className="inline-flex items-start gap-2 text-crimson font-medium">
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        {t.booking.soldOut}
                      </span>
                    ) : null}
                  </div>

                  {/* Financial Breakdown */}
                  {showRates && quote && !quote.validationError && quote.totalAmount > 0 && (
                    <dl className="divide-y divide-hairline border-y border-hairline text-sm tabular-nums">
                      <div className="py-2.5 flex justify-between">
                        <dt className="text-stone-muted">
                          {t.booking.roomSubtotal} ({t.booking.nights(quote.nights)})
                        </dt>
                        <dd className="text-iron-ink">{formatMoney(quote.roomSubtotal, quote.currency)}</dd>
                      </div>
                      {quote.addonsSubtotal > 0 && (
                        <div className="py-2.5 flex justify-between">
                          <dt className="text-stone-muted">{t.booking.addonsSubtotal}</dt>
                          <dd className="text-iron-ink">{formatMoney(quote.addonsSubtotal, quote.currency)}</dd>
                        </div>
                      )}
                      {quote.discountAmount > 0 && (
                        <div className="py-2.5 flex justify-between text-brass font-medium">
                          <dt>
                            {t.booking.discount} ({quote.appliedPromo?.code})
                          </dt>
                          <dd>−{formatMoney(quote.discountAmount, quote.currency)}</dd>
                        </div>
                      )}
                      <div className="py-2.5 flex justify-between">
                        <dt className="text-stone-muted">
                          {t.booking.taxes} ({quote.taxRatePercent}%)
                        </dt>
                        <dd className="text-iron-ink">{formatMoney(quote.taxAmount, quote.currency)}</dd>
                      </div>
                      <div className="py-3.5 flex justify-between items-baseline">
                        <dt className="font-semibold text-iron-ink">{t.booking.total}</dt>
                        <dd className="font-serif text-2xl text-iron-ink">
                          {formatMoney(quote.totalAmount, quote.currency)}
                        </dd>
                      </div>
                    </dl>
                  )}

                  {quote && !quote.rateConfirmed && (
                    <p className="text-[11px] text-stone-muted leading-relaxed">
                      {t.booking.indicativeBanner}
                    </p>
                  )}

                  {submitError && (
                    <div className="p-3 border border-crimson/40 bg-crimson/8 text-xs text-crimson">
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      (quote !== null && (quote.availableCount <= 0 || Boolean(quote.validationError)))
                    }
                    data-testid="submit-booking-btn"
                    className="w-full cs-btn-brass py-3.5 disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{t.booking.submitting}</span>
                      </>
                    ) : (
                      <>
                        <Calendar className="w-4 h-4" />
                        <span>{t.booking.submit}</span>
                      </>
                    )}
                  </button>

                  {/* Direct Booking Guarantees */}
                  <ul className="pt-4 border-t border-hairline space-y-2 text-[11px] text-stone-muted">
                    {guarantees.map((g, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <ShieldCheck className="w-3.5 h-3.5 text-brass shrink-0 mt-0.5" />
                        <span>{g}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </aside>
            </form>
          )}

          {/* MANAGE EXISTING RESERVATION DESK */}
          <div className="mt-16 p-7 sm:p-9 border border-hairline bg-surface-card cs-shadow-soft max-w-4xl">
            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-brass shrink-0 mt-1" />
              <div>
                <h2 className="type-h3 text-iron-ink">{t.booking.lookupTitle}</h2>
                <p className="mt-1 text-sm text-stone-muted">{t.booking.lookupSubtitle}</p>
              </div>
            </div>

            <form onSubmit={handleLookup} className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                required
                value={lookupRef}
                onChange={(e) => setLookupRef(e.target.value.toUpperCase())}
                placeholder={t.booking.lookupRefPlaceholder}
                className="sm:col-span-5 px-4 py-3 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-alabaster text-iron-ink rounded-[2px] uppercase"
              />
              <input
                type="text"
                value={lookupContact}
                onChange={(e) => setLookupContact(e.target.value)}
                placeholder={t.booking.lookupContactPlaceholder}
                className="sm:col-span-5 px-4 py-3 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-alabaster text-iron-ink rounded-[2px]"
              />
              <button type="submit" disabled={lookupLoading} className="sm:col-span-2 cs-btn-primary py-3">
                <Search className="w-4 h-4" />
                <span>{t.booking.lookupBtn}</span>
              </button>
            </form>

            {lookupError && <p className="mt-3 text-xs text-crimson">{lookupError}</p>}
            {actionNotice && <p className="mt-3 text-xs text-brass font-medium">{actionNotice}</p>}

            {foundBooking && (
              <div className="mt-6 p-6 border border-brass/40 bg-alabaster space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-hairline">
                  <div>
                    <p className="font-serif text-xl text-iron-ink tabular-nums">{foundBooking.reference}</p>
                    <p className="text-xs text-stone-muted">{pick(foundBooking.roomName)}</p>
                  </div>
                  <span className="px-3 py-1 text-xs font-medium bg-[#1B140E] text-[#DAB45F]">
                    {foundBooking.status}
                  </span>
                </div>

                <div className="text-sm text-iron-ink flex flex-wrap gap-6 tabular-nums">
                  <span>
                    {formatDate(foundBooking.checkIn)} — {formatDate(foundBooking.checkOut)} (
                    {t.booking.nights(foundBooking.nights)})
                  </span>
                  <span>{foundBooking.guestName}</span>
                  {foundBooking.totalAmount > 0 && (
                    <span className="font-semibold">
                      {formatMoney(foundBooking.totalAmount, foundBooking.currency)}
                    </span>
                  )}
                </div>

                {modifyMode && (
                  <div className="pt-4 border-t border-hairline space-y-4">
                    <DateRangeCalendar
                      checkIn={modCheckIn}
                      checkOut={modCheckOut}
                      monthsToShow={1}
                      onChange={(ci, co) => {
                        setModCheckIn(ci);
                        if (co) setModCheckOut(co);
                      }}
                    />
                    <button
                      type="button"
                      disabled={actionBusy || !modCheckIn || !modCheckOut || modCheckOut <= modCheckIn}
                      onClick={handleModify}
                      className="cs-btn-primary py-2.5 px-5 text-xs"
                    >
                      {t.booking.saveModifyBtn}
                    </button>
                  </div>
                )}

                {foundBooking.status !== 'Cancelled' &&
                  foundBooking.status !== 'Checked In' &&
                  foundBooking.status !== 'Checked Out' && (
                    <div className="pt-2 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setModifyMode((m) => !m)}
                        className="cs-btn-outline py-2 px-4 text-xs"
                      >
                        {t.booking.modifyBtn}
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={handleCancel}
                        className="px-4 py-2 text-xs font-medium text-crimson border border-crimson/40 hover:bg-crimson/10 rounded-[2px] cursor-pointer"
                      >
                        {t.booking.cancelBtn}
                      </button>
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
