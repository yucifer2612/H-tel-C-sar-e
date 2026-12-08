import React, { useState } from 'react';
import { Check, CheckCircle2 } from 'lucide-react';
import { HotelImage } from '../components/HotelImage';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { submitEventInquiry } from '../services/api';

export function EventsPage() {
  const { t, locale, pick } = useLocale();
  const { eventSpaces } = usePublicSite();

  const [contactName, setContactName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [spaceId, setSpaceId] = useState(eventSpaces[0]?.id || '');
  const [eventType, setEventType] = useState<string>(t.events.eventTypes[0]);
  const [eventDate, setEventDate] = useState('');
  const [estimatedGuests, setEstimatedGuests] = useState(25);
  const [setupStyle, setSetupStyle] = useState<string>(t.events.setups[0]);
  const [cateringNeeded, setCateringNeeded] = useState(true);
  const [details, setDetails] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await submitEventInquiry({
        contactName,
        organization,
        email,
        phone,
        spaceId,
        eventType,
        eventDate,
        estimatedGuests,
        setupStyle,
        cateringNeeded,
        details,
        locale,
      });
      setReference(res.reference);
      setContactName('');
      setOrganization('');
      setEmail('');
      setPhone('');
      setDetails('');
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
          <h1 className="type-display text-[#F7F4EE]">{t.events.title}</h1>
          <p className="text-[#D4CEC2] max-w-[60ch] text-sm sm:text-base lg:text-lg leading-relaxed">{t.events.subtitle}</p>
        </div>
      </section>

      <section className="py-12 sm:py-16 lg:py-24 bg-stone-canvas">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12 sm:space-y-16">
          {/* Configurable Event Spaces */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
            {eventSpaces.map((space) => (
              <article key={space.id} className="border border-hairline bg-alabaster flex flex-col">
                <div className="overflow-hidden aspect-[16/9] border-b border-hairline">
                  <HotelImage
                    src={space.imageUrl}
                    alt={pick(space.name)}
                    crop="landscape"
                    sizes="(max-width: 1024px) 100vw, 680px"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <h2 className="type-h3 text-iron-ink">{pick(space.name)}</h2>
                    <p className="text-sm text-stone-muted leading-relaxed">
                      {pick(space.description)}
                    </p>
                    <div>
                      <p className="text-xs font-medium text-brass mb-2">{t.events.formatsTitle}</p>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {space.setupOptions.map((opt, idx) => (
                          <li key={idx} className="text-xs text-iron-ink flex items-center gap-2">
                            <Check className="w-3.5 h-3.5 text-brass shrink-0" />
                            <span>{pick(opt)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="text-xs text-stone-muted pt-4 border-t border-hairline">
                    {pick(space.capacityNote)}
                  </p>
                </div>
              </article>
            ))}
          </div>

          {/* Dedicated Event Proposal Form */}
          <div className="p-5 sm:p-8 lg:p-10 border border-hairline bg-alabaster max-w-4xl">
            <h2 className="type-h2 text-iron-ink">{t.events.formTitle}</h2>
            <p className="mt-2 text-sm text-stone-muted">{t.events.formSubtitle}</p>

            {reference ? (
              <div className="mt-8 p-6 border border-brass bg-surface-card flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-brass shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="font-serif text-lg text-iron-ink">{t.events.fields.successTitle}</p>
                  <p className="text-stone-muted">
                    {t.events.fields.successBody} <strong className="text-iron-ink">{reference}</strong>.
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-stone-muted mb-1.5">
                      {t.events.fields.contactName} *
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-muted mb-1.5">
                      {t.events.fields.organization}
                    </label>
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-stone-muted mb-1.5">
                      {t.events.fields.email} *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-muted mb-1.5">
                      {t.events.fields.phone}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-stone-muted mb-1.5">
                      {t.events.fields.eventType}
                    </label>
                    <select
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    >
                      {t.events.eventTypes.map((et) => (
                        <option key={et} value={et}>
                          {et}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-stone-muted mb-1.5">
                      {t.events.fields.eventDate}
                    </label>
                    <input
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-stone-muted mb-1.5">
                      {t.events.fields.estimatedGuests}
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={500}
                      value={estimatedGuests}
                      onChange={(e) => setEstimatedGuests(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs text-stone-muted mb-1.5">
                      {t.events.fields.setupStyle}
                    </label>
                    <select
                      value={setupStyle}
                      onChange={(e) => setSetupStyle(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    >
                      {t.events.setups.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 pt-5 text-sm text-iron-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cateringNeeded}
                      onChange={(e) => setCateringNeeded(e.target.checked)}
                      className="w-4 h-4 accent-[#1C2B23]"
                    />
                    <span>{t.events.fields.catering}</span>
                  </label>
                </div>

                <div>
                  <label className="block text-xs text-stone-muted mb-1.5">
                    {t.events.fields.details} *
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={4}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                  />
                </div>

                {error && <p className="text-xs text-crimson">{error}</p>}

                <button type="submit" disabled={submitting} className="cs-btn-primary">
                  {submitting ? t.events.fields.submitting : t.events.fields.submit}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
