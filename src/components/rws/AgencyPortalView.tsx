import {
  AlertTriangle,
  BadgeCheck,
  Clock,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Upload,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  FALLBACK_AGENCY_IMAGE,
  FALLBACK_CAR_IMAGE,
  MOROCCO_CITIES,
  RWS_I18N,
  type RwsAgency,
  type RwsCar,
  type RwsFuel,
  type RwsLang,
  type RwsReview,
  type RwsTransmission,
  type RwsUser,
} from '../../data/rwsData';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import {
  computeAgencyStats,
  computeCarAverageRating,
  evaluateAgencySubscription,
  formatSubscriptionDate,
  getReviewsForCar,
} from '../../utils/rwsLogic';
import { PaymentPageView } from './PaymentPageView';

export interface AgencySetupInput {
  ownerName: string;
  agencyName: string;
  city: string;
  whatsapp: string;
  address: string;
  trustPhoto: string;
}

export interface PublishCarInput {
  model: string;
  price: number;
  city: string;
  neighborhood: string;
  transmission: RwsTransmission;
  fuel: RwsFuel;
  photo: string;
  depositMad: number;
  airportDelivery: boolean;
}

interface AgencyPortalViewProps {
  lang: RwsLang;
  user: RwsUser | null;
  agency: RwsAgency | null;
  agencyCars: RwsCar[];
  reviews: RwsReview[];
  nowMs: number;
  simulateExpired: boolean;
  onBackToMarket: () => void;
  onGoogleSignIn: () => void;
  onDemoSignIn: () => void;
  onSaveAgencySetup: (input: AgencySetupInput) => Promise<void>;
  onToggleSimulateExpired: (checked: boolean) => void;
  onOpenPaymentPage: () => void;
  onPublishCar: (input: PublishCarInput) => Promise<boolean>;
  onDeleteCar: (carId: string) => Promise<void>;
}

export function AgencyPortalView({
  lang,
  user,
  agency,
  agencyCars,
  reviews,
  nowMs,
  simulateExpired,
  onBackToMarket,
  onGoogleSignIn,
  onDemoSignIn,
  onSaveAgencySetup,
  onToggleSimulateExpired,
  onOpenPaymentPage,
  onPublishCar,
  onDeleteCar,
}: AgencyPortalViewProps) {
  const t = RWS_I18N[lang];

  // Step 1 Setup Form State
  const [ownerName, setOwnerName] = useState(user?.displayName || '');
  const [agencyName, setAgencyName] = useState('');
  const [setupCity, setSetupCity] = useState('Casablanca');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [trustPhoto, setTrustPhoto] = useState('');
  const [processingTrustPhoto, setProcessingTrustPhoto] = useState(false);
  const [trustPhotoError, setTrustPhotoError] = useState<string | null>(null);
  const [savingAgency, setSavingAgency] = useState(false);
  const trustPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // Step 2 Publish Car Form State
  const [carModel, setCarModel] = useState('');
  const [carPrice, setCarPrice] = useState('');
  const [carCity, setCarCity] = useState(agency?.city || 'Casablanca');
  const [carNeighborhood, setCarNeighborhood] = useState('');
  const [carTransmission, setCarTransmission] =
    useState<RwsTransmission>('Manuelle');
  const [carFuel, setCarFuel] = useState<RwsFuel>('Diesel');
  const [carPhoto, setCarPhoto] = useState('');
  const [processingCarPhoto, setProcessingCarPhoto] = useState(false);
  const [carPhotoError, setCarPhotoError] = useState<string | null>(null);
  const [carDeposit, setCarDeposit] = useState('2500');
  const [carAirportDelivery, setCarAirportDelivery] = useState(true);
  const [publishingCar, setPublishingCar] = useState(false);
  const carPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const handleTrustPhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTrustPhotoError(null);
    setProcessingTrustPhoto(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 320,
        maxHeight: 320,
        maxDataUrlLength: 45000,
      });
      setTrustPhoto(dataUrl);
    } catch {
      setTrustPhotoError(t.imageUploadErrorToast);
      if (trustPhotoInputRef.current) {
        trustPhotoInputRef.current.value = '';
      }
    } finally {
      setProcessingTrustPhoto(false);
    }
  };

  const handleCarPhotoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCarPhotoError(null);
    setProcessingCarPhoto(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxWidth: 720,
        maxHeight: 540,
        maxDataUrlLength: 95000,
      });
      setCarPhoto(dataUrl);
    } catch {
      setCarPhotoError(t.imageUploadErrorToast);
      if (carPhotoInputRef.current) {
        carPhotoInputRef.current.value = '';
      }
    } finally {
      setProcessingCarPhoto(false);
    }
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      processingTrustPhoto ||
      ownerName.trim().length < 2 ||
      agencyName.trim().length < 2 ||
      whatsapp.trim().length < 6 ||
      address.trim().length < 2
    ) {
      return;
    }
    setSavingAgency(true);
    try {
      await onSaveAgencySetup({
        ownerName: ownerName.trim(),
        agencyName: agencyName.trim(),
        city: setupCity,
        whatsapp: whatsapp.trim(),
        address: address.trim(),
        trustPhoto: trustPhoto.trim(),
      });
      setCarCity(setupCity);
    } finally {
      setSavingAgency(false);
    }
  };

  const handlePublishSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(carPrice);
    if (
      processingCarPhoto ||
      carModel.trim().length < 2 ||
      !numericPrice ||
      numericPrice < 50 ||
      numericPrice > 10000
    ) {
      return;
    }
    setPublishingCar(true);
    try {
      const ok = await onPublishCar({
        model: carModel.trim(),
        price: numericPrice,
        city: carCity,
        neighborhood: carNeighborhood.trim(),
        transmission: carTransmission,
        fuel: carFuel,
        photo: carPhoto.trim(),
        depositMad: Math.min(50000, Math.max(0, Number(carDeposit) || 0)),
        airportDelivery: carAirportDelivery,
      });
      if (ok) {
        setCarModel('');
        setCarPrice('');
        setCarNeighborhood('');
        setCarPhoto('');
        setCarPhotoError(null);
        if (carPhotoInputRef.current) {
          carPhotoInputRef.current.value = '';
        }
      }
    } finally {
      setPublishingCar(false);
    }
  };

  const subscription = agency
    ? evaluateAgencySubscription(agency, nowMs, Boolean(user?.isDemo && simulateExpired))
    : null;

  const agencyStats = computeAgencyStats(agencyCars, reviews);

  return (
    <section id="agencyView">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 mb-8 border-b border-[#e5e5e5]">
        <div>
          <p className="text-xs font-medium text-[#6b7280] mb-1">
            {t.agencyPortalKicker}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
            {t.agencyPortalTitle}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {subscription && subscription.isPremiumActive && (
            <button
              id="btnGoToPayment"
              type="button"
              onClick={onOpenPaymentPage}
              className="px-4 py-2 text-xs sm:text-sm font-semibold bg-[#059669] hover:bg-emerald-700 text-white rounded-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.upgradePremiumCta}
            </button>
          )}
          <button
            id="btnBackToMarketFromAgency"
            type="button"
            onClick={onBackToMarket}
            className="px-4 py-2 text-xs sm:text-sm font-medium border border-[#e5e5e5] hover:border-[#111111] rounded-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.backToMarket}
          </button>
        </div>
      </div>

      {/* Step 0: Auth Gate */}
      {!user && (
        <div
          id="agencyAuthGate"
          className="max-w-lg mx-auto text-center py-12 px-6 border border-[#e5e5e5] rounded-sm bg-[#fafafa]"
        >
          <h2 className="text-xl font-bold mb-2 text-[#111111]">
            {t.agencySignInTitle}
          </h2>
          <p className="text-sm text-[#6b7280] mb-6 leading-relaxed">
            {t.agencySignInDesc}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              id="btnAgencyGoogleSignIn"
              type="button"
              onClick={onGoogleSignIn}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#111111] text-white rounded-sm hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <span>{t.signInGoogle}</span>
            </button>
            <button
              id="btnDemoSignIn"
              type="button"
              onClick={onDemoSignIn}
              className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium border border-[#111111] bg-white text-[#111111] rounded-sm hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              {t.demoSignIn}
            </button>
          </div>
        </div>
      )}

      {/* Step 1: Agency Setup Form (Creates trialEndsAt = now + 20 days, subscriptionStatus = 'trial') */}
      {user && !agency && (
        <div
          id="agencySetupCard"
          className="max-w-2xl mx-auto border border-[#e5e5e5] rounded-sm p-6 sm:p-8 bg-white"
        >
          <div className="mb-6 pb-4 border-b border-[#e5e5e5]">
            <h2 className="text-xl font-bold text-[#111111]">{t.setupTitle}</h2>
            <p className="text-sm text-[#6b7280] mt-1">{t.setupDesc}</p>
          </div>

          <form
            id="agencySetupForm"
            onSubmit={handleSetupSubmit}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="setupOwnerName"
                  className="block text-xs font-medium text-[#111111] mb-1.5"
                >
                  {t.personalName}
                </label>
                <input
                  id="setupOwnerName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm"
                  placeholder="Ex: Ahmed Benali"
                />
              </div>
              <div>
                <label
                  htmlFor="setupAgencyName"
                  className="block text-xs font-medium text-[#111111] mb-1.5"
                >
                  {t.agencyName}
                </label>
                <input
                  id="setupAgencyName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={agencyName}
                  onChange={(e) => setAgencyName(e.target.value)}
                  className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm"
                  placeholder="Ex: Atlas Prestige Car"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="setupCity"
                  className="block text-xs font-medium text-[#111111] mb-1.5"
                >
                  {t.filterCity}
                </label>
                <select
                  id="setupCity"
                  required
                  value={setupCity}
                  onChange={(e) => setSetupCity(e.target.value)}
                  className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm bg-white"
                >
                  {MOROCCO_CITIES.map((city) => (
                    <option key={city.value} value={city.value}>
                      {city.label[lang]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="setupWhatsapp"
                  className="block text-xs font-medium text-[#111111] mb-1.5"
                >
                  {t.whatsappNumber}
                </label>
                <input
                  id="setupWhatsapp"
                  type="tel"
                  required
                  minLength={6}
                  maxLength={25}
                  dir="ltr"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm font-mono"
                  placeholder="212600000000"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="setupAddress"
                className="block text-xs font-medium text-[#111111] mb-1.5"
              >
                {t.agencyAddress}
              </label>
              <input
                id="setupAddress"
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm"
                placeholder="Ex: Bd Mohammed V, N° 42"
              />
            </div>

            <div>
              <label
                htmlFor="setupTrustPhoto"
                className="block text-xs font-medium text-[#111111] mb-1.5"
              >
                {t.trustPhotoUrl}
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={trustPhotoInputRef}
                  id="setupTrustPhoto"
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleTrustPhotoFileChange(e)}
                  className="sr-only"
                />
                <label
                  htmlFor="setupTrustPhoto"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-[#111111] rounded-sm transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{trustPhoto ? t.changePhotoBtn : t.importPhotoBtn}</span>
                </label>
                {processingTrustPhoto && (
                  <span className="text-xs text-[#6b7280]">
                    {t.imageProcessingLabel}
                  </span>
                )}
                {trustPhoto && (
                  <div className="flex items-center gap-2">
                    <img
                      id="setupTrustPhotoPreview"
                      src={trustPhoto}
                      alt={t.trustPhotoUrl}
                      className="w-10 h-10 rounded-full object-cover border border-[#e5e5e5]"
                    />
                    <button
                      id="btnRemoveTrustPhoto"
                      type="button"
                      onClick={() => {
                        setTrustPhoto('');
                        setTrustPhotoError(null);
                        if (trustPhotoInputRef.current) {
                          trustPhotoInputRef.current.value = '';
                        }
                      }}
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      {t.removeImageLabel}
                    </button>
                  </div>
                )}
              </div>
              {trustPhotoError && (
                <p className="text-xs text-red-600 mt-1">{trustPhotoError}</p>
              )}
            </div>

            <button
              id="btnSaveAgencySetup"
              type="submit"
              disabled={savingAgency || processingTrustPhoto}
              className="w-full py-3 bg-[#111111] text-white text-sm font-semibold rounded-sm hover:bg-neutral-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {t.saveAgencyBtn}
            </button>
          </form>
        </div>
      )}

      {/* Step 2: Agency Dashboard — Exact Top-to-Bottom Order: (1) Profile + Stats, (2) My Published Cars, (3) Publish New Car */}
      {user && agency && subscription && (
        <div id="agencyDashboard" className="space-y-8">
          {/* 1. EN HAUT — Profil personnel de l'agence + Résumé des statistiques globales juste à côté */}
          <section
            id="agencyProfileSummary"
            aria-label="Profil de l'agence et statistiques globales"
            className="border border-[#e5e5e5] rounded-sm bg-white overflow-hidden"
          >
            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              {/* Left: Agency Profile (photo, name, city, quartier/address, WhatsApp, verified badge) */}
              <div
                id="agencyProfileCard"
                className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center gap-4 min-w-0"
              >
                <img
                  id="agencyProfilePhoto"
                  src={agency.trustPhoto || FALLBACK_AGENCY_IMAGE}
                  alt={agency.agencyName}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.src.endsWith(FALLBACK_AGENCY_IMAGE)) {
                      img.src = FALLBACK_AGENCY_IMAGE;
                    }
                  }}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border border-[#e5e5e5] bg-[#fafafa] shrink-0"
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2
                      id="agencyProfileName"
                      className="text-lg sm:text-xl font-bold text-[#111111] truncate"
                    >
                      {agency.agencyName}
                    </h2>
                    {subscription.hasVerifiedBadge && (
                      <span
                        id="agencyVerifiedBadge"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] shrink-0"
                      >
                        <BadgeCheck className="w-4 h-4" aria-hidden="true" />
                        <span>{t.verifiedAgency}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-[#4b5563]">
                    <span className="text-[#6b7280]">{t.agencyOwnerLabel}:</span>{' '}
                    <span className="font-medium text-[#111111]">
                      {agency.ownerName}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#4b5563]">
                    <span
                      id="agencyProfileLocation"
                      className="inline-flex items-center gap-1.5"
                    >
                      <MapPin
                        className="w-3.5 h-3.5 text-[#6b7280] shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        <strong className="font-semibold text-[#111111]">
                          {agency.city}
                        </strong>
                        {agency.address ? ` · ${agency.address}` : ''}
                      </span>
                    </span>
                    <span
                      id="agencyProfileWhatsapp"
                      dir="ltr"
                      className="inline-flex items-center gap-1.5 font-mono text-[#111111]"
                    >
                      <Phone
                        className="w-3.5 h-3.5 text-[#059669] shrink-0"
                        aria-hidden="true"
                      />
                      <span>+{agency.whatsapp.replace(/^\+/, '')}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Global Stats Summary right beside the profile */}
              <div
                id="agencyGlobalStats"
                className="lg:col-span-5 grid grid-cols-3 divide-x divide-[#e5e5e5] rtl:divide-x-reverse border-t lg:border-t-0 lg:border-s border-[#e5e5e5] pt-4 lg:pt-0 lg:ps-6"
              >
                <div className="px-2 sm:px-3 text-center">
                  <p className="text-[11px] sm:text-xs text-[#6b7280] mb-1">
                    {t.statsAvgRating}
                  </p>
                  <p
                    id="statAvgRating"
                    dir="ltr"
                    className="text-lg sm:text-xl font-bold text-[#111111] tabular-nums"
                  >
                    {agencyStats.averageRating}
                  </p>
                  <div
                    aria-label={`${t.statsAvgRating}: ${agencyStats.averageRating}`}
                    className="mt-1 flex items-center justify-center gap-0.5"
                  >
                    {[1, 2, 3, 4, 5].map((starIndex) => {
                      const filled =
                        agencyStats.totalReviews > 0 &&
                        starIndex <= Math.round(agencyStats.numericAverage);
                      return (
                        <Star
                          key={starIndex}
                          className={`w-3 h-3 ${
                            filled
                              ? 'fill-[#111111] text-[#111111]'
                              : 'text-[#d1d5db]'
                          }`}
                          aria-hidden="true"
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="px-2 sm:px-3 text-center">
                  <p className="text-[11px] sm:text-xs text-[#6b7280] mb-1">
                    {t.statsTotalReviews}
                  </p>
                  <p
                    id="statTotalReviews"
                    className="text-lg sm:text-xl font-bold text-[#111111] tabular-nums"
                  >
                    {agencyStats.totalReviews}
                  </p>
                </div>

                <div className="px-2 sm:px-3 text-center">
                  <p className="text-[11px] sm:text-xs text-[#6b7280] mb-1">
                    {t.statsPublishedCars}
                  </p>
                  <p
                    id="statPublishedCars"
                    className="text-lg sm:text-xl font-bold text-[#111111] tabular-nums"
                  >
                    {agencyStats.publishedCarsCount}
                  </p>
                </div>
              </div>
            </div>

            {/* Silent 20-day trial: ZERO subscription/Premium/lock bar shown during trial. Shown ONLY when Premium is active or Expired. */}
            {(!subscription.shouldHideBillingUi || user.isDemo) && (
              <div
                id="agencySubscriptionStatusBar"
                data-subscription-status={subscription.effectiveStatus}
                className={`border-t px-6 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                  subscription.isExpired
                    ? 'border-red-200 bg-red-50/70'
                    : subscription.isPremiumActive
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-[#e5e5e5] bg-[#fafafa]'
                }`}
              >
                {!subscription.shouldHideBillingUi ? (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    {subscription.isExpired ? (
                      <span className="inline-flex items-center gap-1.5 font-bold text-red-700">
                        <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.statusExpired}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#059669]">
                        <ShieldCheck
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{t.statusActivePremium}</span>
                      </span>
                    )}
                    <span aria-hidden="true" className="text-[#9ca3af]">
                      ·
                    </span>
                    <span
                      id="agencyDaysRemaining"
                      className={`font-mono font-semibold tabular-nums ${
                        subscription.isExpired ? 'text-red-700' : 'text-[#111111]'
                      }`}
                    >
                      {t.daysRemainingLabel(
                        subscription.isExpired ? 0 : subscription.daysRemaining
                      )}
                    </span>
                    {!subscription.isExpired && subscription.activeUntilMs && (
                      <>
                        <span aria-hidden="true" className="text-[#9ca3af]">
                          ·
                        </span>
                        <span className="text-[#6b7280] tabular-nums">
                          {t.validUntilLabel}{' '}
                          <strong className="text-[#111111]">
                            {formatSubscriptionDate(subscription.activeUntilMs, lang)}
                          </strong>
                        </span>
                      </>
                    )}
                    <span
                      aria-hidden="true"
                      className="hidden sm:inline text-[#9ca3af]"
                    >
                      ·
                    </span>
                    <span className="text-[#4b5563]">
                      {subscription.hasPremiumAccess
                        ? t.premiumBenefitsSummary
                        : t.lockedBenefitsSummary}
                    </span>
                  </div>
                ) : (
                  <div />
                )}

                {user.isDemo && (
                  <label
                    htmlFor="demoSimulateExpiry"
                    className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer shrink-0 select-none"
                  >
                    <input
                      id="demoSimulateExpiry"
                      type="checkbox"
                      checked={simulateExpired}
                      onChange={(e) => onToggleSimulateExpired(e.target.checked)}
                      className="accent-[#111111] w-4 h-4 cursor-pointer"
                    />
                    <span>{t.demoSimulateExpiryLabel}</span>
                  </label>
                )}
              </div>
            )}
          </section>

          {/* Discrete 3-day expiry reminder banner (shown ONLY during the last 3 days before expiration) */}
          {!subscription.isExpired && subscription.showExpiryReminder && (
            <div
              id="agencyExpiryReminderBanner"
              role="status"
              className="border border-amber-300 bg-amber-50/80 px-5 py-3.5 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-amber-950">
                <Clock
                  className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0"
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-semibold">
                    {t.expiryReminderTitle(subscription.daysRemaining)}
                  </strong>
                  {subscription.activeUntilMs && (
                    <span className="text-amber-800 ms-1.5">
                      ({t.validUntilLabel}{' '}
                      {formatSubscriptionDate(subscription.activeUntilMs, lang)})
                    </span>
                  )}
                </span>
              </div>
              <button
                id="btnReminderRenew"
                type="button"
                onClick={onOpenPaymentPage}
                className="px-3.5 py-2 text-xs font-semibold bg-[#111111] hover:bg-neutral-800 text-white rounded-sm transition-colors cursor-pointer shrink-0 self-start sm:self-auto whitespace-nowrap"
              >
                {t.expiryReminderAction}
              </button>
            </div>
          )}

          {/* AUTOMATIC EXPIRY PAYWALL (Day 21+): Blocks publishing & management and shows Payment Page */}
          {subscription.isExpired ? (
            <div id="premiumLockBox" className="space-y-8">
              <div className="border border-red-200 bg-red-50/60 p-6 rounded-sm flex flex-col sm:flex-row sm:items-start gap-4">
                <AlertTriangle
                  className="w-6 h-6 text-red-600 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#111111]">
                    {t.trialExpiredTitle}
                  </h3>
                  <p className="text-sm text-[#4b5563] leading-relaxed">
                    {t.trialExpiredDesc}
                  </p>
                </div>
              </div>

              <PaymentPageView
                lang={lang}
                embedded
                agencyId={agency.ownerId}
                initialAgencyName={agency.agencyName}
                initialFullName={agency.ownerName}
                initialPhone={agency.whatsapp}
              />
            </div>
          ) : (
            <>
              {/* Published Cars */}
              <section id="myPublishedCarsSection">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="text-lg font-bold text-[#111111]">
                    {t.myPublishedCars}
                  </h3>
                  <span className="text-xs text-[#6b7280] tabular-nums">
                    {agencyCars.length} {t.resultsWord}
                  </span>
                </div>

                {agencyCars.length === 0 ? (
                  <div className="border border-[#e5e5e5] rounded-sm p-8 text-center text-sm text-[#6b7280]">
                    {t.noAgencyCars}
                  </div>
                ) : (
                  <div
                    id="agencyCarsList"
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                  >
                    {agencyCars.map((car) => {
                      const carReviews = getReviewsForCar(reviews, car.id);
                      const carAvg = computeCarAverageRating(car, reviews);
                      return (
                        <div
                          key={car.id}
                          className="border border-[#e5e5e5] rounded-sm overflow-hidden bg-white flex flex-col"
                        >
                          <div className="aspect-[16/10] bg-[#f5f5f5] overflow-hidden">
                            <img
                              src={car.photo || FALLBACK_CAR_IMAGE}
                              alt={car.model}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (!img.src.endsWith(FALLBACK_CAR_IMAGE)) {
                                  img.src = FALLBACK_CAR_IMAGE;
                                }
                              }}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-4 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-[#111111] truncate">
                                {car.model}
                              </p>
                              <p className="text-xs text-[#6b7280]">
                                {car.city}
                                {car.neighborhood ? ` · ${car.neighborhood}` : ''} ·{' '}
                                <span
                                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                                  className="inline-block tabular-nums"
                                >
                                  {car.price} {t.pricePerDayUnit}
                                </span>
                                {carReviews.length > 0 && (
                                  <span
                                    dir="ltr"
                                    className="ms-1.5 inline-block text-[#111111] tabular-nums"
                                  >
                                    · ★ {carAvg} ({carReviews.length})
                                  </span>
                                )}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void onDeleteCar(car.id)}
                              aria-label={`${t.deleteBtn} ${car.model}`}
                              className="text-xs text-red-600 hover:underline font-medium cursor-pointer shrink-0"
                            >
                              {t.deleteBtn}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Publish New Car Form */}
              <div
                id="publishCarBox"
                className="border border-[#e5e5e5] rounded-sm p-6 bg-white"
              >
                <h3 className="text-lg font-bold mb-4 pb-3 border-b border-[#e5e5e5] text-[#111111]">
                  {t.publishCarTitle}
                </h3>
                <form
                  id="publishCarForm"
                  onSubmit={handlePublishSubmit}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  <div>
                    <label
                      htmlFor="carModel"
                      className="block text-xs font-medium text-[#111111] mb-1.5"
                    >
                      {t.carModel}
                    </label>
                    <input
                      id="carModel"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={carModel}
                      onChange={(e) => setCarModel(e.target.value)}
                      className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm"
                      placeholder="Ex: Dacia Duster 2025"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="carPrice"
                      className="block text-xs font-medium text-[#111111] mb-1.5"
                    >
                      {t.carPrice}
                    </label>
                    <input
                      id="carPrice"
                      type="number"
                      required
                      min={50}
                      max={10000}
                      value={carPrice}
                      onChange={(e) => setCarPrice(e.target.value)}
                      className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm tabular-nums"
                      placeholder="350"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="carCity"
                      className="block text-xs font-medium text-[#111111] mb-1.5"
                    >
                      {t.filterCity}
                    </label>
                    <select
                      id="carCity"
                      required
                      value={carCity}
                      onChange={(e) => setCarCity(e.target.value)}
                      className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm bg-white"
                    >
                      {MOROCCO_CITIES.map((city) => (
                        <option key={city.value} value={city.value}>
                          {city.label[lang]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="carTransmission"
                      className="block text-xs font-medium text-[#111111] mb-1.5"
                    >
                      {t.filterTransmission}
                    </label>
                    <select
                      id="carTransmission"
                      value={carTransmission}
                      onChange={(e) =>
                        setCarTransmission(e.target.value as RwsTransmission)
                      }
                      className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm bg-white"
                    >
                      <option value="Manuelle">{t.manual}</option>
                      <option value="Automatique">{t.automatic}</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="carFuel"
                      className="block text-xs font-medium text-[#111111] mb-1.5"
                    >
                      {t.carFuel}
                    </label>
                    <select
                      id="carFuel"
                      value={carFuel}
                      onChange={(e) => setCarFuel(e.target.value as RwsFuel)}
                      className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm bg-white"
                    >
                      <option value="Diesel">{t.fuelLabels.Diesel}</option>
                      <option value="Essence">{t.fuelLabels.Essence}</option>
                      <option value="Hybride">{t.fuelLabels.Hybride}</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="carNeighborhood"
                      className="block text-xs font-medium text-[#111111] mb-1.5"
                    >
                      {t.neighborhoodLabel}
                    </label>
                    <input
                      id="carNeighborhood"
                      type="text"
                      maxLength={60}
                      value={carNeighborhood}
                      onChange={(e) => setCarNeighborhood(e.target.value)}
                      className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm"
                      placeholder="Ex: Maârif / Guéliz"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="carDeposit"
                      className="block text-xs font-medium text-[#111111] mb-1.5"
                    >
                      {t.depositInputLabel}
                    </label>
                    <input
                      id="carDeposit"
                      type="number"
                      min={0}
                      max={50000}
                      value={carDeposit}
                      onChange={(e) => setCarDeposit(e.target.value)}
                      className="w-full border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm tabular-nums"
                      placeholder="2500"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label
                      htmlFor="carPhoto"
                      className="block text-xs font-medium text-[#111111] mb-1.5"
                    >
                      {t.carPhotoUrl}
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={carPhotoInputRef}
                        id="carPhoto"
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleCarPhotoFileChange(e)}
                        className="sr-only"
                      />
                      <label
                        id="btnUploadCarPhoto"
                        htmlFor="carPhoto"
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-[#111111] rounded-sm transition-colors cursor-pointer"
                      >
                        <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {carPhoto ? t.changePhotoBtn : t.importPhotoBtn}
                        </span>
                      </label>
                      {processingCarPhoto && (
                        <span className="text-xs text-[#6b7280]">
                          {t.imageProcessingLabel}
                        </span>
                      )}
                      {carPhoto && (
                        <div className="flex items-center gap-2.5">
                          <img
                            id="carPhotoPreview"
                            src={carPhoto}
                            alt={t.carPhotoUrl}
                            className="w-16 h-11 rounded-sm object-cover border border-[#e5e5e5]"
                          />
                          <button
                            id="btnRemoveCarPhoto"
                            type="button"
                            onClick={() => {
                              setCarPhoto('');
                              setCarPhotoError(null);
                              if (carPhotoInputRef.current) {
                                carPhotoInputRef.current.value = '';
                              }
                            }}
                            className="text-xs text-red-600 hover:underline cursor-pointer"
                          >
                            {t.removeImageLabel}
                          </button>
                        </div>
                      )}
                    </div>
                    {carPhotoError && (
                      <p className="text-xs text-red-600 mt-1">
                        {carPhotoError}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 pt-1">
                    <input
                      id="carAirportDelivery"
                      type="checkbox"
                      checked={carAirportDelivery}
                      onChange={(e) => setCarAirportDelivery(e.target.checked)}
                      className="accent-[#111111]"
                    />
                    <label
                      htmlFor="carAirportDelivery"
                      className="text-xs font-medium text-[#111111] cursor-pointer"
                    >
                      {t.airportDeliveryInputLabel}
                    </label>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 pt-2">
                    <button
                      id="btnPublishCar"
                      type="submit"
                      disabled={publishingCar || processingCarPhoto}
                      className="px-6 py-2.5 bg-[#111111] text-white text-sm font-semibold rounded-sm hover:bg-neutral-800 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {t.publishBtn}
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
