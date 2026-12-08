import assert from 'node:assert/strict';
import test from 'node:test';
import { getBestPromoForRoomHelper, isPlaceholderOrTestPromoCode } from './promotions.ts';

test('isPlaceholderOrTestPromoCode rejects test codes and accepts real codes', () => {
  assert.equal(isPlaceholderOrTestPromoCode('TEST'), true);
  assert.equal(isPlaceholderOrTestPromoCode('DEMO'), true);
  assert.equal(isPlaceholderOrTestPromoCode('CESAREE10'), false);
});

test('getBestPromoForRoomHelper selects highest savings eligible promo', () => {
  const best = getBestPromoForRoomHelper(
    [
      {
        id: 1,
        title: { fr: 'Offre 10%', en: '10% Off', ar: 'خصم 10%' },
        code: 'CESAREE10',
        description: { fr: '', en: '', ar: '' },
        imageUrl: '',
        discountType: 'percentage',
        discountValue: 10,
        startDate: '2026-01-01',
        endDate: '2027-01-01',
        applicableRooms: [],
        bookingConditions: '',
        minNights: 2,
      },
    ],
    'chambre-balcon-vue-mer',
    13500
  );
  assert.ok(best);
  assert.equal(best.savingsPerNight, 1350);
  assert.equal(best.discountedNightly, 12150);
  assert.equal(best.badgeText, '−10%');
});
