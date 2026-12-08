import React, { useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { HotelImage } from '../components/HotelImage';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { submitPublicInquiry } from '../services/api';

export function DiningPage() {
  const { t, locale, pick, formatMoney } = useLocale();
  const { diningVenues, settings } = usePublicSite();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refId, setRefId] = useState('');
  const [error, setError] = useState('');

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await submitPublicInquiry({
        name,
        email,
        phone,
        subject: 'Demande Restaurant / Salon de Thé',
        category: 'dining',
        message,
        locale,
      });
      setRefId(res.id);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l’envoi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-[64px] lg:pt-[76px]">
      <section className="bg-[#1C2B23] text-[#F7F4EE] py-12 sm:py-16 lg:py-20 border-b border-[#D4AF63]/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-3 sm:space-y-4">
          <h1 className="type-display text-[#F7F4EE]">{t.dining.title}</h1>
          <p className="text-[#D4CEC2] max-w-[60ch] text-sm sm:text-base lg:text-lg leading-relaxed">{t.dining.subtitle}</p>
        </div>
      </section>

      <section className="py-12 sm:py-16 lg:py-24 bg-stone-canvas">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-14 sm:space-y-20">
          {diningVenues.map((venue, idx) => (
            <article
              key={venue.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-16 items-center pb-12 sm:pb-16 border-b border-hairline last:border-b-0"
            >
              <div className={`lg:col-span-6 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                <div className="overflow-hidden border border-hairline">
                  <HotelImage
                    src={venue.imageUrl}
                    alt={pick(venue.name)}
                    crop="landscape"
                    priority={idx === 0}
                    sizes="(max-width: 1024px) 100vw, 680px"
                    className="w-full aspect-[4/3] object-cover"
                  />
                </div>
              </div>

              <div className={`lg:col-span-6 space-y-5 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                <p className="text-xs text-brass font-medium">{pick(venue.setting)}</p>
                <h2 className="type-h2 text-iron-ink">{pick(venue.name)}</h2>
                <p className="text-stone-muted leading-relaxed">{pick(venue.description)}</p>

                <div className="p-4 border border-hairline bg-alabaster flex items-start gap-3 text-sm">
                  <Clock className="w-4 h-4 text-brass shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-stone-muted">{t.dining.hoursLabel}</p>
                    <p className="text-iron-ink">{pick(venue.hours)}</p>
                  </div>
                </div>

                {/* CMS-Managed Menu Categories (Never invents dishes or prices!) */}
                <div className="pt-4 space-y-3">
                  <h3 className="font-serif text-lg text-iron-ink">{t.dining.menuHeading}</h3>
                  {venue.menuCategories && venue.menuCategories.length > 0 ? (
                    <div className="space-y-4">
                      {venue.menuCategories.map((cat) => (
                        <div key={cat.id} className="p-4 border border-hairline bg-alabaster space-y-2">
                          <h4 className="font-serif text-base text-iron-ink">{pick(cat.title)}</h4>
                          <ul className="divide-y divide-hairline">
                            {cat.items.map((item, i) => (
                              <li key={i} className="py-2 flex items-baseline justify-between gap-4 text-sm">
                                <span className="text-iron-ink">{pick(item.name)}</span>
                                {item.priceDzd ? (
                                  <span className="text-brass tabular-nums shrink-0">
                                    {formatMoney(item.priceDzd, settings.currency)}
                                  </span>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-stone-muted p-4 border border-dashed border-hairline bg-alabaster">
                      {t.dining.menuPending}
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}

          {/* Table & Group Dining Inquiry Desk */}
          <div className="p-5 sm:p-8 lg:p-10 border border-hairline bg-alabaster max-w-3xl">
            <h2 className="type-h3 text-iron-ink">{t.dining.inquiryTitle}</h2>
            <p className="mt-2 text-sm text-stone-muted">{t.dining.inquirySubtitle}</p>

            {refId ? (
              <div className="mt-6 p-5 border border-brass bg-surface-card flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-brass shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-medium text-iron-ink">{t.contact.sentTitle}</p>
                  <p className="text-stone-muted mt-1">
                    {t.booking.referenceLabel}: <strong>{refId}</strong>
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleInquiry} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <div>
                  <label className="block text-xs text-stone-muted mb-1">{t.contact.message} *</label>
                  <textarea
                    required
                    minLength={10}
                    rows={3}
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
      </section>
    </div>
  );
}
