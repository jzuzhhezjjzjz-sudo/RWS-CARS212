import {
  FALLBACK_CAR_IMAGE,
  getMoroccoCityLabel,
  type RwsAgency,
  type RwsAgencyPublicStatus,
  type RwsCar,
  type RwsFuel,
  type RwsLang,
  type RwsReview,
  type RwsTransmission,
  type SubscriptionStatus,
} from '../data/rwsData';

export const ADMIN_EMAIL = 'rayaneerraqui3@gmail.com';
export const ADMIN_ACTIVATION_WHATSAPP = '212603420388';
export const DAY_MS = 24 * 60 * 60 * 1000;
export const TRIAL_DURATION_DAYS = 20;
export const EXPIRY_REMINDER_DAYS = 3;
export const PREMIUM_ACTIVATION_DAYS = 30;

export const BANK_TRANSFER_DETAILS = {
  bankName: 'Attijariwafa bank',
  accountHolder: 'M. ERAQUI RAYANE',
  ribFormatted: '007 450 0004947000307958 93',
  ribDigits: '007450000494700030795893',
} as const;

export type SubscriptionPackId = '1m' | '3m' | '1y';
export type AdminActivationDays = 30 | 90 | 365;

export interface SubscriptionPack {
  id: SubscriptionPackId;
  durationDays: AdminActivationDays;
  priceMad: number;
  popular?: boolean;
  label: Record<RwsLang, string>;
  whatsappPackName: Record<RwsLang, string>;
  periodLabel: Record<RwsLang, string>;
  savingsNote?: Record<RwsLang, string>;
}

export const SUBSCRIPTION_PACKS: readonly SubscriptionPack[] = [
  {
    id: '1m',
    durationDays: 30,
    priceMad: 200,
    label: {
      fr: '1 Mois',
      ar: 'شهر واحد',
      en: '1 Month',
    },
    whatsappPackName: {
      fr: '1 Mois (200 DH)',
      ar: 'شهر واحد (200 درهم)',
      en: '1 Month (200 DH)',
    },
    periodLabel: {
      fr: '30 jours d’accès',
      ar: '30 يوماً من الوصول',
      en: '30 days access',
    },
  },
  {
    id: '3m',
    durationDays: 90,
    priceMad: 550,
    popular: true,
    label: {
      fr: '3 Mois',
      ar: '3 أشهر',
      en: '3 Months',
    },
    whatsappPackName: {
      fr: '3 Mois (550 DH)',
      ar: '3 أشهر (550 درهم)',
      en: '3 Months (550 DH)',
    },
    periodLabel: {
      fr: '90 jours d’accès',
      ar: '90 يوماً من الوصول',
      en: '90 days access',
    },
    savingsNote: {
      fr: 'Économisez 50 DH',
      ar: 'وفّر 50 درهماً',
      en: 'Save 50 DH',
    },
  },
  {
    id: '1y',
    durationDays: 365,
    priceMad: 2000,
    label: {
      fr: '1 An',
      ar: 'سنة كاملة',
      en: '1 Year',
    },
    whatsappPackName: {
      fr: '1 An (2000 DH)',
      ar: 'سنة كاملة (2000 درهم)',
      en: '1 Year (2000 DH)',
    },
    periodLabel: {
      fr: '365 jours d’accès',
      ar: '365 يوماً من الوصول',
      en: '365 days access',
    },
    savingsNote: {
      fr: 'Économisez 400 DH',
      ar: 'وفّر 400 درهم',
      en: 'Save 400 DH',
    },
  },
] as const;

export function getSubscriptionPackById(
  packId: SubscriptionPackId
): SubscriptionPack {
  return (
    SUBSCRIPTION_PACKS.find((p) => p.id === packId) ?? SUBSCRIPTION_PACKS[0]
  );
}

export interface RwsFilterState {
  search: string;
  city: string;
  maxPrice: number;
  transmission: string;
}

export interface AgencySubscriptionEvaluation {
  effectiveStatus: SubscriptionStatus;
  hasPremiumAccess: boolean;
  isTrialActive: boolean;
  isPremiumActive: boolean;
  isExpired: boolean;
  /** True during the silent 20-day trial: hides all Premium badges and billing mentions. */
  shouldHideBillingUi: boolean;
  /** True during the last 3 days before expiration (trial or paid) to show a discrete reminder banner. */
  showExpiryReminder: boolean;
  daysRemaining: number;
  activeUntilMs: number | null;
  canPublishCars: boolean;
  hasVerifiedBadge: boolean;
  visibleInMarketplace: boolean;
}

export interface AgencySetupRawInput {
  ownerName: string;
  agencyName: string;
  city: string;
  whatsapp: string;
  address: string;
  trustPhoto?: string;
}

export interface PublishCarRawInput {
  model: string;
  price: number;
  city: string;
  neighborhood?: string;
  transmission: RwsTransmission;
  fuel: RwsFuel;
  photo?: string;
  depositMad?: number;
  airportDelivery?: boolean;
}

/**
 * Strict email check for the private "Admin — Gestion Abonnements" tab.
 * Visible ONLY when signed in as Rayaneerraqui3@gmail.com (case-insensitive).
 */
export function isSubscriptionAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export function computeTrialEndsAtMs(registrationMs: number): number {
  return registrationMs + TRIAL_DURATION_DAYS * DAY_MS;
}

export function computePremiumEndsAtMs(
  nowMs: number,
  durationDays: number = PREMIUM_ACTIVATION_DAYS,
  currentActivePremiumEndsAtMs?: number | null
): number {
  const safeDays = Math.max(1, Math.round(durationDays));
  const baseMs =
    typeof currentActivePremiumEndsAtMs === 'number' &&
    currentActivePremiumEndsAtMs > nowMs
      ? currentActivePremiumEndsAtMs
      : nowMs;
  return baseMs + safeDays * DAY_MS;
}

/**
 * Evaluates automatic Premium access, 3-day expiry reminder & auto-expiry rules:
 * - Active Premium: subscriptionStatus === 'active_premium' && premiumEndsAtMs > nowMs
 * - Active 20-day Trial: subscriptionStatus === 'trial' && trialEndsAtMs > nowMs
 *   (Silent during trial: hides Premium badges; shows discrete reminder banner when <= 3 days remain)
 * - Otherwise: automatically expired (locks publishing, removes Verified badge, hides from marketplace)
 */
export function evaluateAgencySubscription(
  agency: {
    subscriptionStatus: SubscriptionStatus;
    trialEndsAtMs: number;
    premiumEndsAtMs: number | null;
  },
  nowMs: number = Date.now(),
  simulateExpired: boolean = false
): AgencySubscriptionEvaluation {
  if (simulateExpired || agency.subscriptionStatus === 'expired') {
    return {
      effectiveStatus: 'expired',
      hasPremiumAccess: false,
      isTrialActive: false,
      isPremiumActive: false,
      isExpired: true,
      shouldHideBillingUi: false,
      showExpiryReminder: false,
      daysRemaining: 0,
      activeUntilMs: agency.premiumEndsAtMs ?? agency.trialEndsAtMs ?? null,
      canPublishCars: false,
      hasVerifiedBadge: false,
      visibleInMarketplace: false,
    };
  }

  if (
    agency.subscriptionStatus === 'active_premium' &&
    typeof agency.premiumEndsAtMs === 'number' &&
    agency.premiumEndsAtMs > nowMs
  ) {
    const remainingMs = agency.premiumEndsAtMs - nowMs;
    const daysRemaining = Math.max(1, Math.ceil(remainingMs / DAY_MS));
    return {
      effectiveStatus: 'active_premium',
      hasPremiumAccess: true,
      isTrialActive: false,
      isPremiumActive: true,
      isExpired: false,
      shouldHideBillingUi: false,
      showExpiryReminder: daysRemaining <= EXPIRY_REMINDER_DAYS,
      daysRemaining,
      activeUntilMs: agency.premiumEndsAtMs,
      canPublishCars: true,
      hasVerifiedBadge: true,
      visibleInMarketplace: true,
    };
  }

  if (
    agency.subscriptionStatus === 'trial' &&
    typeof agency.trialEndsAtMs === 'number' &&
    agency.trialEndsAtMs > nowMs
  ) {
    const remainingMs = agency.trialEndsAtMs - nowMs;
    const daysRemaining = Math.max(1, Math.ceil(remainingMs / DAY_MS));
    return {
      effectiveStatus: 'trial',
      hasPremiumAccess: true,
      isTrialActive: true,
      isPremiumActive: false,
      isExpired: false,
      shouldHideBillingUi: true,
      showExpiryReminder: daysRemaining <= EXPIRY_REMINDER_DAYS,
      daysRemaining,
      activeUntilMs: agency.trialEndsAtMs,
      canPublishCars: true,
      hasVerifiedBadge: true,
      visibleInMarketplace: true,
    };
  }

  return {
    effectiveStatus: 'expired',
    hasPremiumAccess: false,
    isTrialActive: false,
    isPremiumActive: false,
    isExpired: true,
    shouldHideBillingUi: false,
    showExpiryReminder: false,
    daysRemaining: 0,
    activeUntilMs:
      agency.subscriptionStatus === 'active_premium'
        ? agency.premiumEndsAtMs
        : agency.trialEndsAtMs,
    canPublishCars: false,
    hasVerifiedBadge: false,
    visibleInMarketplace: false,
  };
}

/**
 * Filters public marketplace cars ("Voitures à louer") so that vehicles owned by
 * expired agencies are automatically hidden until their subscription is renewed.
 */
export function filterMarketplaceVisibleCars(
  cars: RwsCar[],
  agencyStatusMap: Record<string, RwsAgencyPublicStatus>,
  nowMs: number = Date.now(),
  simulatedExpiredOwnerId?: string | null
): RwsCar[] {
  return cars.filter((car) => {
    if (simulatedExpiredOwnerId && car.ownerId === simulatedExpiredOwnerId) {
      return false;
    }
    const status = agencyStatusMap[car.ownerId];
    if (!status) {
      // Seed showcase vehicles remain visible; any real agency with a recorded status is strictly gated
      return car.ownerId.startsWith('seed-agency-') || car.id.startsWith('seed-');
    }
    return evaluateAgencySubscription(status, nowMs).visibleInMarketplace;
  });
}

export function getRwsDirection(lang: RwsLang): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function formatSubscriptionDate(ms: number | null, lang: RwsLang): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  const locale = lang === 'ar' ? 'ar-MA' : lang === 'fr' ? 'fr-FR' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

export function mergeMarketplaceCars(
  sources: RwsCar[][],
  seedCars: RwsCar[]
): RwsCar[] {
  const seen = new Set<string>();
  const combined: RwsCar[] = [];
  for (const list of [...sources, seedCars]) {
    for (const car of list) {
      if (!seen.has(car.id)) {
        seen.add(car.id);
        combined.push(car);
      }
    }
  }
  return combined;
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function filterRwsCars(cars: RwsCar[], filters: RwsFilterState): RwsCar[] {
  const q = normalizeSearchText(filters.search);
  const selectedCityNorm =
    filters.city !== 'all' ? normalizeSearchText(filters.city) : '';

  return cars.filter((car) => {
    if (selectedCityNorm && normalizeSearchText(car.city) !== selectedCityNorm) {
      return false;
    }
    if (car.price > filters.maxPrice) return false;
    if (
      filters.transmission !== 'all' &&
      car.transmission !== filters.transmission
    ) {
      return false;
    }
    if (q) {
      const cityAr = getMoroccoCityLabel(car.city, 'ar');
      const cityEn = getMoroccoCityLabel(car.city, 'en');
      const hay = normalizeSearchText(
        `${car.model} ${car.city} ${cityAr} ${cityEn} ${car.neighborhood || ''} ${car.agencyName}`
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getReviewsForCar(reviews: RwsReview[], carId: string): RwsReview[] {
  return reviews.filter((r) => r.carId === carId);
}

export function computeCarAverageRating(car: RwsCar, reviews: RwsReview[]): string {
  const carReviews = getReviewsForCar(reviews, car.id);
  if (carReviews.length === 0) {
    return Number(car.rating || 5).toFixed(1);
  }
  const sum = carReviews.reduce((acc, r) => acc + r.rating, 0);
  return (sum / carReviews.length).toFixed(1);
}

export function computeAgencyStats(agencyCars: RwsCar[], reviews: RwsReview[]) {
  const carIds = new Set(agencyCars.map((c) => c.id));
  const agencyReviews = reviews.filter((r) => carIds.has(r.carId));
  const totalReviews = agencyReviews.length;
  const numericAverage =
    totalReviews > 0
      ? agencyReviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews
      : 0;
  return {
    publishedCarsCount: agencyCars.length,
    totalReviews,
    numericAverage,
    averageRating: totalReviews > 0 ? numericAverage.toFixed(1) : '—',
  };
}

export function calculateRwsBookingTotal(pricePerDay: number, days: number) {
  const safeDays = Math.min(60, Math.max(1, Math.floor(Number(days) || 1)));
  return {
    safeDays,
    totalMad: safeDays * Math.max(0, Number(pricePerDay) || 0),
  };
}

export function sanitizeWhatsappDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

export function buildRwsWhatsappBookingUrl(params: {
  agencyName: string;
  model: string;
  city: string;
  days: number;
  totalMad: number;
  whatsappDigits: string;
}): string {
  const digits = sanitizeWhatsappDigits(params.whatsappDigits) || ADMIN_ACTIVATION_WHATSAPP;
  const message = `Bonjour ${params.agencyName}, je souhaite réserver la ${params.model} à ${params.city} pour ${params.days} jour(s) (Total estimé: ${params.totalMad} DH) via RWS CARS.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function generateActivationReference(): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `RWS-${stamp}-${rand}`;
}

export function buildDirectPaymentWhatsappUrl(params: {
  lang: RwsLang;
  packId?: SubscriptionPackId;
  agencyId?: string;
  agencyName: string;
  fullName?: string;
  phone?: string;
  adminWhatsappDigits?: string;
}): string {
  const digits = sanitizeWhatsappDigits(
    params.adminWhatsappDigits || ADMIN_ACTIVATION_WHATSAPP
  );
  const pack = getSubscriptionPackById(params.packId ?? '1m');
  const packName = pack.whatsappPackName[params.lang];
  const safeAgencyName = params.agencyName.trim() || 'Mon Agence';
  const safeAgencyId = params.agencyId?.trim();
  const lines =
    params.lang === 'ar'
      ? [
          `مرحباً، لقد قمت للتو بإجراء التحويل البنكي لتفعيل باقة ${packName} لوكالتي ${safeAgencyName}.`,
          safeAgencyId ? `معرّف الوكالة (ID): ${safeAgencyId}` : '',
          `الباقة المختارة: ${packName}`,
          params.fullName?.trim() ? `المسير: ${params.fullName.trim()}` : '',
          params.phone?.trim() ? `الهاتف: ${params.phone.trim()}` : '',
          `يرجى العثور على وصل التحويل مرفقاً.`,
        ]
      : params.lang === 'en'
      ? [
          `Hello, I have just made the bank transfer to activate the ${packName} pack for my agency ${safeAgencyName}.`,
          safeAgencyId ? `Agency ID: ${safeAgencyId}` : '',
          `Selected Pack: ${packName}`,
          params.fullName?.trim() ? `Owner: ${params.fullName.trim()}` : '',
          params.phone?.trim() ? `Phone: ${params.phone.trim()}` : '',
          `Please find my payment receipt attached.`,
        ]
      : [
          `Bonjour, je viens d'effectuer le virement pour activer le pack ${packName} pour mon agence ${safeAgencyName}.`,
          safeAgencyId ? `ID Agence : ${safeAgencyId}` : '',
          `Pack choisi : ${packName}`,
          params.fullName?.trim() ? `Gérant : ${params.fullName.trim()}` : '',
          params.phone?.trim() ? `Téléphone : ${params.phone.trim()}` : '',
          `Veuillez trouver ci-joint mon reçu de virement.`,
        ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
}

export function buildPremiumActivationRequestWhatsappUrl(params: {
  lang: RwsLang;
  packId?: SubscriptionPackId;
  reference: string;
  agencyId?: string;
  agencyName: string;
  fullName: string;
  phone: string;
  bankOrRib?: string;
  adminWhatsappDigits?: string;
}): string {
  const digits = sanitizeWhatsappDigits(
    params.adminWhatsappDigits || ADMIN_ACTIVATION_WHATSAPP
  );
  const pack = getSubscriptionPackById(params.packId ?? '1m');
  const packName = pack.whatsappPackName[params.lang];
  const safeAgencyId = params.agencyId?.trim();
  const lines =
    params.lang === 'ar'
      ? [
          `مرحباً، لقد قمت للتو بإجراء التحويل البنكي لتفعيل باقة ${packName} لوكالتي ${params.agencyName}.`,
          `المرجع: ${params.reference}`,
          safeAgencyId ? `معرّف الوكالة (ID): ${safeAgencyId}` : '',
          `الاسم الكامل: ${params.fullName}`,
          `الهاتف: ${params.phone}`,
          params.bankOrRib ? `البنك/المرجع: ${params.bankOrRib}` : '',
        ]
      : params.lang === 'en'
      ? [
          `Hello, I have just made the bank transfer to activate the ${packName} pack for my agency ${params.agencyName}.`,
          `Reference: ${params.reference}`,
          safeAgencyId ? `Agency ID: ${safeAgencyId}` : '',
          `Full Name: ${params.fullName}`,
          `Phone: ${params.phone}`,
          params.bankOrRib ? `Bank/Ref: ${params.bankOrRib}` : '',
        ]
      : [
          `Bonjour, je viens d'effectuer le virement pour activer le pack ${packName} pour mon agence ${params.agencyName}.`,
          `Référence : ${params.reference}`,
          safeAgencyId ? `ID Agence : ${safeAgencyId}` : '',
          `Nom complet : ${params.fullName}`,
          `Téléphone : ${params.phone}`,
          params.bankOrRib ? `Banque / Référence : ${params.bankOrRib}` : '',
        ];
  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
}

export function sanitizeAgencySetupPayload(
  ownerId: string,
  input: AgencySetupRawInput,
  ownerEmail?: string
) {
  const payload: {
    ownerId: string;
    ownerEmail?: string;
    ownerName: string;
    agencyName: string;
    city: string;
    whatsapp: string;
    address: string;
    trustPhoto?: string;
  } = {
    ownerId: ownerId.slice(0, 128),
    ownerName: input.ownerName.trim().slice(0, 80),
    agencyName: input.agencyName.trim().slice(0, 80),
    city: input.city.trim().slice(0, 40) || 'Casablanca',
    whatsapp: input.whatsapp.trim().slice(0, 25),
    address: input.address.trim().slice(0, 160),
  };

  if (ownerEmail && ownerEmail.trim().length > 0) {
    payload.ownerEmail = ownerEmail.trim().slice(0, 120);
  }

  const trimmedPhoto = input.trustPhoto?.trim() || '';
  if (trimmedPhoto.length > 0 && trimmedPhoto.length <= 150000) {
    payload.trustPhoto = trimmedPhoto;
  }

  return payload;
}

export function sanitizeCarPublishPayload(
  ownerId: string,
  agency: RwsAgency,
  input: PublishCarRawInput
) {
  const safePrice = Math.min(10000, Math.max(50, Math.round(Number(input.price) || 250)));
  const rawPhoto = input.photo?.trim() || '';
  const photo =
    rawPhoto.length > 0 && rawPhoto.length <= 150000
      ? rawPhoto
      : FALLBACK_CAR_IMAGE;

  const payload: {
    model: string;
    price: number;
    city: string;
    transmission: RwsTransmission;
    fuel: RwsFuel;
    photo: string;
    agencyName: string;
    whatsapp: string;
    ownerId: string;
    rating: number;
    agencyPhoto?: string;
    neighborhood?: string;
    depositMad?: number;
    airportDelivery?: boolean;
  } = {
    model: input.model.trim().slice(0, 80),
    price: safePrice,
    city: input.city.trim().slice(0, 40) || agency.city,
    transmission: input.transmission === 'Automatique' ? 'Automatique' : 'Manuelle',
    fuel:
      input.fuel === 'Essence' || input.fuel === 'Hybride' ? input.fuel : 'Diesel',
    photo,
    agencyName: agency.agencyName.trim().slice(0, 80),
    whatsapp: agency.whatsapp.trim().slice(0, 25),
    ownerId: ownerId.slice(0, 128),
    rating: 5.0,
    airportDelivery: Boolean(input.airportDelivery),
  };

  if (agency.trustPhoto && agency.trustPhoto.length <= 150000) {
    payload.agencyPhoto = agency.trustPhoto;
  }

  const cleanNeighborhood = input.neighborhood?.trim() || '';
  if (cleanNeighborhood.length >= 2) {
    payload.neighborhood = cleanNeighborhood.slice(0, 60);
  }

  if (typeof input.depositMad === 'number' && Number.isFinite(input.depositMad)) {
    payload.depositMad = Math.min(50000, Math.max(0, Math.round(input.depositMad)));
  }

  return payload;
}
