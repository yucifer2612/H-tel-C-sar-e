import type { BookingDraft, BookingValidationErrors, Locale } from '../types/hotel';

export function formatIsoDateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayIso(): string {
  return formatIsoDateLocal(new Date());
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function calculateNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / 86400000));
}

export function getDefaultStayDates(): { checkIn: string; checkOut: string } {
  const today = getTodayIso();
  return {
    checkIn: addDaysIso(today, 1),
    checkOut: addDaysIso(today, 3),
  };
}

export function validateBookingDraft(
  draft: BookingDraft,
  locale: Locale
): BookingValidationErrors {
  const errors: BookingValidationErrors = {};
  const today = getTodayIso();

  const msg = {
    fr: {
      pastCheckIn: 'La date d’arrivée ne peut pas être antérieure à aujourd’hui.',
      invalidCheckOut: 'La date de départ doit être postérieure à la date d’arrivée.',
      adults: 'Veuillez indiquer au moins un adulte.',
      room: 'Veuillez sélectionner une catégorie de chambre.',
      name: 'Veuillez renseigner votre nom complet.',
      email: 'Veuillez saisir une adresse e-mail valide.',
      phone: 'Veuillez indiquer un numéro de téléphone joignable.',
    },
    en: {
      pastCheckIn: 'Check-in date cannot be in the past.',
      invalidCheckOut: 'Check-out date must be after check-in.',
      adults: 'At least one adult is required.',
      room: 'Please select an accommodation category.',
      name: 'Please enter your full name.',
      email: 'Please enter a valid email address.',
      phone: 'Please enter a valid phone number.',
    },
    ar: {
      pastCheckIn: 'لا يمكن أن يكون تاريخ الوصول في الماضي.',
      invalidCheckOut: 'يجب أن يكون تاريخ المغادرة بعد تاريخ الوصول.',
      adults: 'يرجى تحديد شخص بالغ واحد على الأقل.',
      room: 'يرجى اختيار فئة الغرفة.',
      name: 'يرجى إدخال الاسم الكامل.',
      email: 'يرجى إدخال بريد إلكتروني صحيح.',
      phone: 'يرجى إدخال رقم هاتف صالح.',
    },
  }[locale];

  if (!draft.checkIn || draft.checkIn < today) {
    errors.checkIn = msg.pastCheckIn;
  }
  if (!draft.checkOut || draft.checkOut <= draft.checkIn) {
    errors.checkOut = msg.invalidCheckOut;
  }
  if (!draft.adults || draft.adults < 1) {
    errors.adults = msg.adults;
  }
  if (!draft.roomSlug) {
    errors.roomSlug = msg.room;
  }
  if (!draft.guestName || draft.guestName.trim().length < 2) {
    errors.guestName = msg.name;
  }
  if (!draft.guestEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(draft.guestEmail.trim())) {
    errors.guestEmail = msg.email;
  }
  const phoneDigits = String(draft.guestPhone || '').replace(/\D+/g, '');
  if (phoneDigits.length < 7) {
    errors.guestPhone = msg.phone;
  }

  return errors;
}
