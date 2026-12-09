import React, { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { CherchellMap } from '../components/CherchellMap';
import { CherchellWeatherBadge } from '../components/CherchellWeatherBadge';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { submitPublicInquiry } from '../services/api';
import type { VerifiedCherchellPlaceId } from '../lib/mapNavigation';

export function ContactPage() {
  const { t, locale, pick } = useLocale();
  const { settings, faqs } = usePublicSite();
  const [selectedPlace, setSelectedPlace] = useState<VerifiedCherchellPlaceId>('hotel-cesaree');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refId, setRefId] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await submitPublicInquiry({
        name,
        email,
        phone,
        subject,
        category: 'general',
        message,
        locale,
      });
      setRefId(res.id);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l’envoi.');
    } finally {
      setSubmitting(false);
    }
  };

  const faqTitle =
    locale === 'ar'
      ? 'الأسئلة الشائعة'
      : locale === 'en'
        ? 'Frequently Asked Questions'
        : 'Questions fréquentes';

  return (
    <div className="pt-[64px] lg:pt-[76px]">
      <section className="bg-[#221912] text-[#F7F4EE] py-12 sm:py-16 lg:py-20 border-b border-[#D8B15B]/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-3 sm:space-y-4">
          <h1 className="type-display text-[#F7F4EE]">{t.contact.title}</h1>
          <p className="text-[#D4CEC2] max-w-[60ch] text-sm sm:text-base lg:text-lg leading-relaxed">{t.contact.subtitle}</p>
        </div>
      </section>

      <section className="py-12 sm:py-16 lg:py-24 bg-stone-canvas">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Verified Information & Inquiry Form */}
          <div className="lg:col-span-5 space-y-6">
            <div className="divide-y divide-hairline border border-hairline bg-alabaster">
              <div className="p-5 flex items-start gap-3">
                <MapPin className="w-4 h-4 text-crimson shrink-0 mt-1" />
                <div>
                  <p className="text-xs text-stone-muted">{t.location.addressLabel}</p>
                  <p className="text-sm font-medium text-iron-ink mt-0.5">{pick(settings.address)}</p>
                  <p dir="ltr" className="text-xs text-stone-muted tabular-nums mt-0.5">
                    {settings.coordinates}
                  </p>
                </div>
              </div>

              {settings.phone && (
                <div className="p-5 flex items-start gap-3">
                  <Phone className="w-4 h-4 text-brass shrink-0 mt-1" />
                  <div>
                    <p className="text-xs text-stone-muted">{t.contact.phoneLabel}</p>
                    <a
                      href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                      dir="ltr"
                      className="text-sm font-medium text-iron-ink hover:text-brass tabular-nums"
                    >
                      {settings.phone}
                    </a>
                  </div>
                </div>
              )}

              <div className="p-5 flex items-start gap-3">
                <Mail className="w-4 h-4 text-brass shrink-0 mt-1" />
                <div>
                  <p className="text-xs text-stone-muted">{t.contact.emailLabel}</p>
                  {settings.email ? (
                    <a href={`mailto:${settings.email}`} className="text-sm font-medium text-iron-ink hover:text-brass">
                      {settings.email}
                    </a>
                  ) : (
                    <p className="text-xs text-stone-muted mt-0.5">{t.contact.emailPending}</p>
                  )}
                </div>
              </div>

              <div className="p-5 flex items-start gap-3">
                <Clock className="w-4 h-4 text-brass shrink-0 mt-1" />
                <div>
                  <p className="text-xs text-stone-muted">{t.contact.hoursLabel}</p>
                  <p className="text-sm text-iron-ink mt-0.5">{pick(settings.receptionHours)}</p>
                </div>
              </div>
            </div>

            <CherchellWeatherBadge />

            {/* Direct Reception Form */}
            <div className="p-6 sm:p-8 border border-hairline bg-alabaster">
              <h2 className="font-serif text-xl text-iron-ink">{t.contact.formTitle}</h2>

              {refId ? (
                <div className="mt-5 p-4 border border-brass bg-surface-card flex items-start gap-3 text-sm">
                  <CheckCircle2 className="w-5 h-5 text-brass shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-iron-ink">{t.contact.sentTitle}</p>
                    <p className="text-stone-muted mt-1">
                      {t.booking.referenceLabel}: <strong>{refId}</strong>
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs text-stone-muted mb-1">{t.contact.name} *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-stone-muted mb-1">{t.contact.email} *</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-stone-muted mb-1">{t.contact.phone}</label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-stone-muted mb-1">{t.contact.subject}</label>
                    <input
                      type="text"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-muted mb-1">{t.contact.message} *</label>
                    <textarea
                      required
                      minLength={10}
                      rows={4}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                  {error && <p className="text-xs text-crimson">{error}</p>}
                  <button type="submit" disabled={submitting} className="cs-btn-primary">
                    {submitting ? t.contact.sending : t.contact.send}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Interactive Map & FAQs */}
          <div className="lg:col-span-7 space-y-10">
            <CherchellMap
              selectedPlaceId={selectedPlace}
              onSelectPlace={setSelectedPlace}
              heightClass="h-[360px] sm:h-[460px]"
            />

            {faqs.length > 0 && (
              <div className="space-y-4">
                <h2 className="type-h3 text-iron-ink">{faqTitle}</h2>
                <div className="divide-y divide-hairline border-y border-hairline">
                  {faqs.map((f) => (
                    <details key={f.id} className="py-4 group">
                      <summary className="font-serif text-base text-iron-ink cursor-pointer list-none flex items-center justify-between gap-4">
                        <span>{pick(f.question)}</span>
                        <span className="text-brass text-lg group-open:rotate-45 transition-transform">+</span>
                      </summary>
                      <p className="mt-3 text-sm text-stone-muted leading-relaxed">{pick(f.answer)}</p>
                    </details>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
