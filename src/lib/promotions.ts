import type { PublicPromotionRecord } from '../types/hotel';

const PLACEHOLDER_CODES = new Set(['TEST', 'DEMO', 'SAMPLE', 'DEBUG', 'FAKE', 'DUMMY', 'LOREM']);

export function isPlaceholderOrTestPromoCode(code: string): boolean {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean || clean.length < 3) return true;
  return PLACEHOLDER_CODES.has(clean);
}

export interface BestRoomPromotion {
  promo: PublicPromotionRecord;
  discountedNightly: number;
  savingsPerNight: number;
  badgeText: string;
}

export function getBestPromoForRoomHelper(
  promotions: PublicPromotionRecord[],
  roomSlug: string,
  basePrice: number
): BestRoomPromotion | null {
  if (!basePrice || basePrice <= 0 || !promotions.length) return null;
  let best: BestRoomPromotion | null = null;

  for (const p of promotions) {
    if (isPlaceholderOrTestPromoCode(p.code) || p.discountValue <= 0) continue;
    if (p.applicableRooms.length > 0 && !p.applicableRooms.includes(roomSlug)) continue;

    const savings =
      p.discountType === 'percentage'
        ? Math.round((basePrice * p.discountValue) / 100)
        : Math.min(basePrice, Math.round(p.discountValue));

    if (savings <= 0) continue;
    if (!best || savings > best.savingsPerNight) {
      best = {
        promo: p,
        discountedNightly: Math.max(0, basePrice - savings),
        savingsPerNight: savings,
        badgeText:
          p.discountType === 'percentage'
            ? `−${p.discountValue}%`
            : `−${savings.toLocaleString('fr-FR')} DZD`,
      };
    }
  }
  return best;
}
