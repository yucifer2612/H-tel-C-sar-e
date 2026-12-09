import React from 'react';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';

export function PoliciesPage() {
  const { t, pick } = useLocale();
  const { settings } = usePublicSite();

  return (
    <div className="pt-[64px] lg:pt-[76px]">
      <section className="bg-[#221912] text-[#F7F4EE] py-12 sm:py-16 border-b border-[#D8B15B]/20">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-8 space-y-3">
          <h1 className="type-display text-[#F7F4EE]">{t.nav.policies}</h1>
          <p className="text-[#D4CEC2] text-sm">{settings.legalName}</p>
        </div>
      </section>

      <section className="py-12 sm:py-16 bg-stone-canvas">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-8 space-y-6 sm:space-y-8">
          <article className="p-8 border border-hairline bg-alabaster space-y-3">
            <h2 className="font-serif text-xl text-iron-ink">Politique de réservation</h2>
            <p className="text-sm text-stone-muted leading-relaxed">
              {pick(settings.reservationPolicy)}
            </p>
          </article>

          <article className="p-8 border border-hairline bg-alabaster space-y-3">
            <h2 className="font-serif text-xl text-iron-ink">Annulation &amp; modification</h2>
            <p className="text-sm text-stone-muted leading-relaxed">
              {pick(settings.cancellationPolicy)}
            </p>
          </article>

          <article className="p-8 border border-hairline bg-alabaster space-y-3">
            <h2 className="font-serif text-xl text-iron-ink">Confidentialité &amp; données personnelles</h2>
            <p className="text-sm text-stone-muted leading-relaxed">
              {pick(settings.privacyPolicy)}
            </p>
          </article>

          <article className="p-8 border border-hairline bg-alabaster space-y-2 text-sm text-stone-muted">
            <h2 className="font-serif text-xl text-iron-ink">Identification de l’établissement</h2>
            <p>{settings.legalName}</p>
            <p>{pick(settings.address)}</p>
            <p>{pick(settings.receptionHours)}</p>
          </article>
        </div>
      </section>
    </div>
  );
}
