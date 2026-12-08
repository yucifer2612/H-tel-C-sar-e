import React, { useState } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import { usePublicSite } from '../context/PublicSiteContext';
import { submitPublicReview } from '../services/api';

export function GuestReviewsSection() {
  const { t, formatDate } = useLocale();
  const { testimonials, settings } = usePublicSite();
  const [formOpen, setFormOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  if (settings.websiteIntegration.showTestimonialsOnWebsite === false) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await submitPublicReview({ guestName, rating, title, comment });
      setSubmitted(true);
      setGuestName('');
      setTitle('');
      setComment('');
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de l’envoi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-16 sm:py-20 lg:py-24 bg-alabaster border-t border-hairline">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-10 border-b border-hairline">
          <div className="max-w-2xl space-y-2.5">
            <h2 className="type-h2 text-iron-ink">{t.reviews.title}</h2>
            <p className="text-stone-muted">{t.reviews.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFormOpen((v) => !v);
              setSubmitted(false);
            }}
            className="cs-btn-outline self-start md:self-auto"
          >
            {t.reviews.writeBtn}
          </button>
        </div>

        {formOpen && (
          <div className="mt-8 p-6 sm:p-8 border border-hairline bg-surface-card max-w-2xl">
            {submitted ? (
              <div className="flex items-start gap-3 text-iron-ink">
                <CheckCircle2 className="w-5 h-5 text-brass shrink-0 mt-0.5" />
                <p className="text-sm">{t.reviews.thanks}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-muted mb-1.5">
                      {t.reviews.name} *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full px-3.5 py-2.5 min-h-[44px] text-[16px] sm:text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-muted mb-1.5">
                      {t.reviews.rating}
                    </label>
                    <div className="flex items-center gap-1.5 pt-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`${star} / 5`}
                          className="p-1 cursor-pointer"
                        >
                          <Star
                            className={`w-5 h-5 ${
                              star <= rating ? 'fill-[#A68341] text-[#A68341]' : 'text-hairline'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-muted mb-1.5">
                    {t.reviews.reviewTitle}
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-muted mb-1.5">
                    {t.reviews.comment} *
                  </label>
                  <textarea
                    required
                    minLength={10}
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-hairline bg-stone-canvas text-iron-ink rounded-[2px]"
                  />
                </div>
                {error && <p className="text-xs text-crimson">{error}</p>}
                <button type="submit" disabled={submitting} className="cs-btn-primary">
                  {t.reviews.submit}
                </button>
              </form>
            )}
          </div>
        )}

        {testimonials.length === 0 ? (
          <p className="mt-10 text-sm text-stone-muted italic font-serif">{t.reviews.empty}</p>
        ) : (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.map((rev) => (
              <article key={rev.id} className="border-t border-brass/40 pt-5 space-y-3">
                <div className="flex items-center gap-1">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-[#A68341] text-[#A68341]" />
                  ))}
                </div>
                {rev.title && <h3 className="font-serif text-lg text-iron-ink">{rev.title}</h3>}
                <p className="text-sm text-stone-muted leading-relaxed">« {rev.comment} »</p>
                {rev.reply && (
                  <p className="text-xs text-iron-ink/80 ps-3 border-s-2 border-brass">
                    {rev.reply}
                  </p>
                )}
                <div className="pt-2 text-xs text-stone-muted flex items-center justify-between">
                  <span className="font-medium text-iron-ink">{rev.guestName}</span>
                  <span>{formatDate(rev.createdAt.slice(0, 10))}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
