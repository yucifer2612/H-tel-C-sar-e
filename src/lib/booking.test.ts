import assert from 'node:assert/strict';
import test from 'node:test';
import { addDaysIso, calculateNights, getDefaultStayDates, validateBookingDraft } from './booking.ts';

test('calculateNights computes exact UTC night counts', () => {
  assert.equal(calculateNights('2026-12-10', '2026-12-13'), 3);
  assert.equal(calculateNights('2026-12-10', '2026-12-10'), 0);
  assert.equal(calculateNights('2026-12-12', '2026-12-10'), 0);
});

test('validateBookingDraft flags invalid fields and passes valid draft', () => {
  const { checkIn, checkOut } = getDefaultStayDates();
  const invalid = validateBookingDraft(
    {
      checkIn: '2020-01-01',
      checkOut: '2020-01-01',
      adults: 0,
      children: 0,
      roomSlug: '',
      guestName: 'A',
      guestEmail: 'not-an-email',
      guestPhone: '123',
      paymentPreference: 'on_site',
      specialRequests: '',
    },
    'fr'
  );
  assert.ok(invalid.checkIn);
  assert.ok(invalid.checkOut);
  assert.ok(invalid.adults);
  assert.ok(invalid.roomSlug);
  assert.ok(invalid.guestName);
  assert.ok(invalid.guestEmail);
  assert.ok(invalid.guestPhone);

  const valid = validateBookingDraft(
    {
      checkIn,
      checkOut: addDaysIso(checkIn, 2),
      adults: 2,
      children: 0,
      roomSlug: 'chambre-balcon-vue-mer',
      guestName: 'Samira Benali',
      guestEmail: 'samira@example.com',
      guestPhone: '+213 550 12 34 56',
      paymentPreference: 'on_site',
      specialRequests: '',
    },
    'fr'
  );
  assert.deepEqual(valid, {});
  assert.ok(checkOut > checkIn);
});
