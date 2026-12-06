import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_ACTIVATION_WHATSAPP,
  ADMIN_EMAIL,
  DAY_MS,
  PREMIUM_ACTIVATION_DAYS,
  TRIAL_DURATION_DAYS,
  buildDirectPaymentWhatsappUrl,
  computeAgencyStats,
  computePremiumEndsAtMs,
  computeTrialEndsAtMs,
  evaluateAgencySubscription,
  filterMarketplaceVisibleCars,
  filterRwsCars,
  isSubscriptionAdminEmail,
  sanitizeAgencySetupPayload,
} from './rwsLogic';
import {
  MOROCCO_CITIES,
  type RwsAgencyPublicStatus,
  type RwsCar,
  type RwsReview,
} from '../data/rwsData';

test('new agency gets exactly a 20-day trial and full Premium access', () => {
  const registeredAt = Date.UTC(2026, 5, 1, 10, 0, 0);
  const trialEndsAtMs = computeTrialEndsAtMs(registeredAt);
  assert.equal(trialEndsAtMs - registeredAt, TRIAL_DURATION_DAYS * DAY_MS);

  const evalDay5 = evaluateAgencySubscription(
    {
      subscriptionStatus: 'trial',
      trialEndsAtMs,
      premiumEndsAtMs: null,
    },
    registeredAt + 5 * DAY_MS
  );

  assert.equal(evalDay5.effectiveStatus, 'trial');
  assert.equal(evalDay5.shouldHideBillingUi, true);
  assert.equal(evalDay5.hasPremiumAccess, true);
  assert.equal(evalDay5.canPublishCars, true);
  assert.equal(evalDay5.hasVerifiedBadge, true);
  assert.equal(evalDay5.visibleInMarketplace, true);
  assert.equal(evalDay5.isExpired, false);
  assert.equal(evalDay5.daysRemaining, 15);
});

test('trial auto-expires after 20 days and locks publishing & marketplace visibility', () => {
  const registeredAt = Date.UTC(2026, 5, 1, 10, 0, 0);
  const trialEndsAtMs = computeTrialEndsAtMs(registeredAt);

  const evalExpired = evaluateAgencySubscription(
    {
      subscriptionStatus: 'trial',
      trialEndsAtMs,
      premiumEndsAtMs: null,
    },
    trialEndsAtMs + 1000
  );

  assert.equal(evalExpired.effectiveStatus, 'expired');
  assert.equal(evalExpired.shouldHideBillingUi, false);
  assert.equal(evalExpired.hasPremiumAccess, false);
  assert.equal(evalExpired.canPublishCars, false);
  assert.equal(evalExpired.hasVerifiedBadge, false);
  assert.equal(evalExpired.visibleInMarketplace, false);
  assert.equal(evalExpired.isExpired, true);
  assert.equal(evalExpired.daysRemaining, 0);
});

test('Admin 1-click activation (+30 days) immediately unlocks expired agency and auto-expires after 30 days', () => {
  const registeredAt = Date.UTC(2026, 5, 1, 10, 0, 0);
  const trialEndsAtMs = computeTrialEndsAtMs(registeredAt);
  const activationNow = trialEndsAtMs + 3 * DAY_MS;
  const premiumEndsAtMs = computePremiumEndsAtMs(activationNow);

  assert.equal(premiumEndsAtMs - activationNow, PREMIUM_ACTIVATION_DAYS * DAY_MS);

  // Immediately after Admin click
  const activeEval = evaluateAgencySubscription(
    {
      subscriptionStatus: 'active_premium',
      trialEndsAtMs,
      premiumEndsAtMs,
    },
    activationNow + 1000
  );

  assert.equal(activeEval.effectiveStatus, 'active_premium');
  assert.equal(activeEval.shouldHideBillingUi, false);
  assert.equal(activeEval.hasPremiumAccess, true);
  assert.equal(activeEval.isPremiumActive, true);
  assert.equal(activeEval.canPublishCars, true);
  assert.equal(activeEval.hasVerifiedBadge, true);
  assert.equal(activeEval.visibleInMarketplace, true);
  assert.equal(activeEval.daysRemaining, 30);

  // After 30 days pass -> auto-expires
  const expiredPremiumEval = evaluateAgencySubscription(
    {
      subscriptionStatus: 'active_premium',
      trialEndsAtMs,
      premiumEndsAtMs,
    },
    premiumEndsAtMs + 1
  );

  assert.equal(expiredPremiumEval.effectiveStatus, 'expired');
  assert.equal(expiredPremiumEval.hasPremiumAccess, false);
  assert.equal(expiredPremiumEval.canPublishCars, false);
  assert.equal(expiredPremiumEval.isExpired, true);
  assert.equal(expiredPremiumEval.daysRemaining, 0);
});

test('Admin email check strictly allows only rayaneerraqui3@gmail.com', () => {
  assert.equal(isSubscriptionAdminEmail(ADMIN_EMAIL), true);
  assert.equal(isSubscriptionAdminEmail('RAYANEERRAQUI3@GMAIL.COM'), true);
  assert.equal(isSubscriptionAdminEmail('  rayaneerraqui3@gmail.com '), true);
  assert.equal(isSubscriptionAdminEmail('other@gmail.com'), false);
  assert.equal(isSubscriptionAdminEmail('rayaneerraqui3@gmail.com.evil.com'), false);
  assert.equal(isSubscriptionAdminEmail(''), false);
  assert.equal(isSubscriptionAdminEmail(null), false);
});

test('filterMarketplaceVisibleCars hides expired agencies and shows renewed Premium agencies', () => {
  const nowMs = Date.UTC(2026, 6, 1, 12, 0, 0);
  const sampleCars: RwsCar[] = [
    {
      id: 'car-active',
      model: 'Dacia Duster',
      price: 350,
      city: 'Casablanca',
      transmission: 'Manuelle',
      fuel: 'Diesel',
      photo: '/a.jpg',
      agencyName: 'Active Agency',
      whatsapp: '212600000001',
      ownerId: 'agency-active',
      rating: 5,
      createdAtMs: nowMs,
    },
    {
      id: 'car-expired',
      model: 'Renault Clio',
      price: 280,
      city: 'Rabat',
      transmission: 'Automatique',
      fuel: 'Essence',
      photo: '/b.jpg',
      agencyName: 'Expired Agency',
      whatsapp: '212600000002',
      ownerId: 'agency-expired',
      rating: 4.8,
      createdAtMs: nowMs,
    },
  ];

  const statusesBefore: Record<string, RwsAgencyPublicStatus> = {
    'agency-active': {
      ownerId: 'agency-active',
      subscriptionStatus: 'trial',
      trialEndsAtMs: nowMs + 10 * DAY_MS,
      premiumEndsAtMs: null,
    },
    'agency-expired': {
      ownerId: 'agency-expired',
      subscriptionStatus: 'trial',
      trialEndsAtMs: nowMs - 2 * DAY_MS,
      premiumEndsAtMs: null,
    },
  };

  const visibleBefore = filterMarketplaceVisibleCars(sampleCars, statusesBefore, nowMs);
  assert.deepEqual(
    visibleBefore.map((c) => c.id),
    ['car-active']
  );

  // Admin activates +30 days Premium on agency-expired
  const statusesAfter: Record<string, RwsAgencyPublicStatus> = {
    ...statusesBefore,
    'agency-expired': {
      ownerId: 'agency-expired',
      subscriptionStatus: 'active_premium',
      trialEndsAtMs: nowMs - 2 * DAY_MS,
      premiumEndsAtMs: computePremiumEndsAtMs(nowMs),
    },
  };

  const visibleAfter = filterMarketplaceVisibleCars(sampleCars, statusesAfter, nowMs);
  assert.deepEqual(
    visibleAfter.map((c) => c.id),
    ['car-active', 'car-expired']
  );
});

test('filterRwsCars and sanitizeAgencySetupPayload respect bounds', () => {
  const payload = sanitizeAgencySetupPayload(
    'uid-123',
    {
      ownerName: '  Ahmed Benali  ',
      agencyName: 'A'.repeat(120),
      city: 'Casablanca',
      whatsapp: '+212600000000',
      address: 'Bd Mohammed V',
    },
    'ahmed@example.com'
  );
  assert.equal(payload.ownerName, 'Ahmed Benali');
  assert.equal(payload.agencyName.length, 80);
  assert.equal(payload.ownerEmail, 'ahmed@example.com');

  const cars: RwsCar[] = [
    {
      id: 'c1',
      model: 'Dacia Logan',
      price: 250,
      city: 'Casablanca',
      transmission: 'Manuelle',
      fuel: 'Diesel',
      photo: '/a.jpg',
      agencyName: 'Atlas',
      whatsapp: '212600000000',
      ownerId: 'u1',
      rating: 5,
      createdAtMs: 1,
    },
  ];
  assert.equal(
    filterRwsCars(cars, { search: 'logan', city: 'Casablanca', maxPrice: 300, transmission: 'Manuelle' }).length,
    1
  );
  assert.equal(
    filterRwsCars(cars, { search: 'logan', city: 'Marrakech', maxPrice: 300, transmission: 'all' }).length,
    0
  );
});

test('computeAgencyStats calculates global average rating, total reviews, and published cars count', () => {
  const agencyCars: RwsCar[] = [
    {
      id: 'car-1',
      model: 'Dacia Logan',
      price: 250,
      city: 'Casablanca',
      transmission: 'Manuelle',
      fuel: 'Diesel',
      photo: '/a.jpg',
      agencyName: 'Atlas Car',
      whatsapp: '212600000001',
      ownerId: 'agency-1',
      rating: 5,
      createdAtMs: 1,
    },
    {
      id: 'car-2',
      model: 'Dacia Duster',
      price: 380,
      city: 'Casablanca',
      transmission: 'Automatique',
      fuel: 'Diesel',
      photo: '/b.jpg',
      agencyName: 'Atlas Car',
      whatsapp: '212600000001',
      ownerId: 'agency-1',
      rating: 4,
      createdAtMs: 2,
    },
  ];
  const reviews: RwsReview[] = [
    { id: 'r1', carId: 'car-1', author: 'A', rating: 5, text: 'Top', createdAtMs: 1 },
    { id: 'r2', carId: 'car-2', author: 'B', rating: 4, text: 'Bien', createdAtMs: 2 },
    { id: 'r3', carId: 'other-car', author: 'C', rating: 1, text: 'Autre agence', createdAtMs: 3 },
  ];

  const stats = computeAgencyStats(agencyCars, reviews);
  assert.equal(stats.publishedCarsCount, 2);
  assert.equal(stats.totalReviews, 2);
  assert.equal(stats.numericAverage, 4.5);
  assert.equal(stats.averageRating, '4.5');

  const emptyStats = computeAgencyStats(agencyCars, []);
  assert.equal(emptyStats.publishedCarsCount, 2);
  assert.equal(emptyStats.totalReviews, 0);
  assert.equal(emptyStats.averageRating, '—');
});

test('MOROCCO_CITIES covers all major & coastal Moroccan cities including Souira Kedima with valid Firestore bounds', () => {
  assert.ok(MOROCCO_CITIES.length >= 180);
  const values = MOROCCO_CITIES.map((c) => c.value);
  assert.equal(new Set(values).size, values.length, 'City values must be unique');
  assert.ok(values.includes('Souira Kedima'));
  assert.ok(values.includes('Safi'));
  assert.ok(values.includes('Essaouira'));
  assert.ok(values.includes('Oualidia'));
  assert.ok(values.includes('Dakhla'));
  assert.ok(values.includes('Chefchaouen'));
  for (const city of MOROCCO_CITIES) {
    assert.ok(city.value.length >= 2 && city.value.length <= 40);
    assert.ok(city.label.ar.length >= 2);
    assert.ok(city.label.fr.length >= 2);
    assert.ok(city.label.en.length >= 2);
  }

  const souiraCars: RwsCar[] = [
    {
      id: 'souira-1',
      model: 'Dacia Sandero',
      price: 260,
      city: 'Souira Kedima',
      transmission: 'Manuelle',
      fuel: 'Diesel',
      photo: '/a.jpg',
      agencyName: 'Souira Plage Cars',
      whatsapp: '212600000009',
      ownerId: 'u-souira',
      rating: 5,
      createdAtMs: 1,
    },
  ];
  assert.equal(
    filterRwsCars(souiraCars, { search: '', city: 'Souira Kedima', maxPrice: 500, transmission: 'all' }).length,
    1
  );
  assert.equal(
    filterRwsCars(souiraCars, { search: 'الصويرة القديمة', city: 'all', maxPrice: 500, transmission: 'all' }).length,
    1
  );
});

test('buildDirectPaymentWhatsappUrl pre-fills admin WhatsApp message with agency name, agency ID, and selected pack', () => {
  const url1m = buildDirectPaymentWhatsappUrl({
    lang: 'fr',
    packId: '1m',
    agencyId: 'uid_souira_007',
    agencyName: 'Souira Kedima Auto',
    fullName: 'Youssef',
    phone: '212611223344',
  });
  assert.ok(url1m.startsWith(`https://wa.me/${ADMIN_ACTIVATION_WHATSAPP}?text=`));
  const decoded1m = decodeURIComponent(url1m.split('?text=')[1]);
  assert.ok(decoded1m.includes('Souira Kedima Auto'));
  assert.ok(decoded1m.includes('uid_souira_007'));
  assert.ok(decoded1m.includes('1 Mois (200 DH)'));

  const url3m = buildDirectPaymentWhatsappUrl({
    lang: 'fr',
    packId: '3m',
    agencyId: 'uid_souira_007',
    agencyName: 'Souira Kedima Auto',
  });
  const decoded3m = decodeURIComponent(url3m.split('?text=')[1]);
  assert.ok(decoded3m.includes('3 Mois (550 DH)'));
  assert.ok(decoded3m.includes('virement'));

  const url1y = buildDirectPaymentWhatsappUrl({
    lang: 'fr',
    packId: '1y',
    agencyId: 'uid_souira_007',
    agencyName: 'Souira Kedima Auto',
  });
  const decoded1y = decodeURIComponent(url1y.split('?text=')[1]);
  assert.ok(decoded1y.includes('1 An (2000 DH)'));
});

test('3-day expiry reminder banner triggers only within 3 days of expiration and multi-duration activation (+30/+90/+365) works', () => {
  const start = Date.UTC(2026, 6, 1, 10, 0, 0);
  const trialEnds = computeTrialEndsAtMs(start);

  // Day 5 of 20-day trial: 15 days left -> silent, NO reminder banner
  const day5 = evaluateAgencySubscription(
    { subscriptionStatus: 'trial', trialEndsAtMs: trialEnds, premiumEndsAtMs: null },
    start + 5 * DAY_MS
  );
  assert.equal(day5.shouldHideBillingUi, true);
  assert.equal(day5.showExpiryReminder, false);

  // Day 18 of 20-day trial: 2 days left -> still silent trial (no Premium badge), discrete reminder banner ON
  const day18 = evaluateAgencySubscription(
    { subscriptionStatus: 'trial', trialEndsAtMs: trialEnds, premiumEndsAtMs: null },
    trialEnds - 2 * DAY_MS
  );
  assert.equal(day18.shouldHideBillingUi, true);
  assert.equal(day18.showExpiryReminder, true);
  assert.equal(day18.daysRemaining, 2);
  assert.equal(day18.canPublishCars, true);

  // Admin +90 and +365 days activation
  const now = trialEnds + DAY_MS;
  const ends90 = computePremiumEndsAtMs(now, 90);
  assert.equal(ends90 - now, 90 * DAY_MS);

  const ends365 = computePremiumEndsAtMs(now, 365);
  assert.equal(ends365 - now, 365 * DAY_MS);

  // Extending an already active Premium preserves remaining days
  const extended = computePremiumEndsAtMs(now, 30, ends90);
  assert.equal(extended - now, 120 * DAY_MS);
});
