import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useLocale } from '../context/LocaleContext';
import type { HotelPhoto } from '../types/hotel';

interface LightboxProps {
  photos: HotelPhoto[];
  activeIndex: number | null;
  onClose: () => void;
  onSelect: (index: number) => void;
}

export function Lightbox({ photos, activeIndex, onClose, onSelect }: LightboxProps) {
  const { pick, isRtl, t } = useLocale();
  const prefersReduced = useReducedMotion();

  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;

  useEffect(() => {
    if (!isOpen || activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        const delta = isRtl ? -1 : 1;
        onSelect((activeIndex + delta + photos.length) % photos.length);
      }
      if (e.key === 'ArrowLeft') {
        const delta = isRtl ? 1 : -1;
        onSelect((activeIndex + delta + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, activeIndex, photos.length, onClose, onSelect, isRtl]);

  const current = isOpen && activeIndex !== null ? photos[activeIndex] : null;

  return (
    <AnimatePresence>
      {current && activeIndex !== null && (
        <motion.div
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label={pick(current.caption)}
          className="fixed inset-0 z-[90] bg-[#0D1410]/96 backdrop-blur-md flex flex-col text-[#F7F4EE] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] overscroll-contain"
          onClick={onClose}
        >
          <div
            className="flex items-center justify-between px-6 py-4 border-b border-[#F7F4EE]/12"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs text-[#C8C1B4] tabular-nums truncate pe-3">
              {String(activeIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')} ·{' '}
              {pick(current.locationNote)}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.gallery.closeLightbox}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-[#F7F4EE]/20 hover:border-[#D8B15B] hover:text-[#D8B15B] rounded-[2px] cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{t.gallery.closeLightbox}</span>
            </button>
          </div>

          <div
            className="flex-1 relative flex items-center justify-center p-4 sm:p-10 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {photos.length > 1 && (
              <button
                type="button"
                aria-label={t.gallery.previous}
                onClick={() => onSelect((activeIndex - 1 + photos.length) % photos.length)}
                className="absolute start-4 sm:start-8 z-10 p-3 bg-[#221912]/85 border border-[#D8B15B]/30 text-[#F7F4EE] hover:border-[#D8B15B] hover:text-[#D8B15B] rounded-[2px] cursor-pointer"
              >
                {isRtl ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
              </button>
            )}

            <img
              src={current.src}
              alt={pick(current.alt)}
              className="max-h-[76vh] max-w-[88vw] object-contain border border-[#F7F4EE]/12 shadow-2xl"
            />

            {photos.length > 1 && (
              <button
                type="button"
                aria-label={t.gallery.next}
                onClick={() => onSelect((activeIndex + 1) % photos.length)}
                className="absolute end-4 sm:end-8 z-10 p-3 bg-[#221912]/85 border border-[#D8B15B]/30 text-[#F7F4EE] hover:border-[#D8B15B] hover:text-[#D8B15B] rounded-[2px] cursor-pointer"
              >
                {isRtl ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
              </button>
            )}
          </div>

          <div
            className="px-6 py-4 border-t border-[#F7F4EE]/12 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-serif text-base sm:text-lg text-[#F7F4EE]">{pick(current.caption)}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
