import { BadgeCheck, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  FALLBACK_AGENCY_IMAGE,
  FALLBACK_CAR_IMAGE,
  RWS_I18N,
  type RwsCar,
  type RwsLang,
  type RwsReview,
  type RwsUser,
} from '../../data/rwsData';
import {
  buildRwsWhatsappBookingUrl,
  calculateRwsBookingTotal,
  computeCarAverageRating,
  getReviewsForCar,
} from '../../utils/rwsLogic';

interface CarDetailModalProps {
  lang: RwsLang;
  car: RwsCar | null;
  reviews: RwsReview[];
  user: RwsUser | null;
  onClose: () => void;
  onPostReview: (input: {
    carId: string;
    author: string;
    rating: number;
    text: string;
  }) => Promise<boolean>;
}

export function CarDetailModal({
  lang,
  car,
  reviews,
  user,
  onClose,
  onPostReview,
}: CarDetailModalProps) {
  const t = RWS_I18N[lang];
  const [days, setDays] = useState(3);
  const [selectedRating, setSelectedRating] = useState(5);
  const [reviewerName, setReviewerName] = useState(user?.displayName || '');
  const [reviewText, setReviewText] = useState('');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    if (!car) return;
    setDays(3);
    setSelectedRating(5);
    setReviewerName((prev) => prev || user?.displayName || '');
    setReviewText('');
  }, [car, user?.displayName]);

  useEffect(() => {
    if (!car) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [car, onClose]);

  if (!car) return null;

  const carReviews = getReviewsForCar(reviews, car.id);
  const avg = computeCarAverageRating(car, reviews);
  const { safeDays, totalMad } = calculateRwsBookingTotal(car.price, days);
  const whatsappUrl = buildRwsWhatsappBookingUrl({
    agencyName: car.agencyName || 'Agence',
    model: car.model,
    city: car.city,
    days: safeDays,
    totalMad,
    whatsappDigits: car.whatsapp,
  });

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (reviewerName.trim().length < 2 || reviewText.trim().length < 2) return;
    setPosting(true);
    try {
      const ok = await onPostReview({
        carId: car.id,
        author: reviewerName.trim(),
        rating: selectedRating,
        text: reviewText.trim(),
      });
      if (ok) {
        setReviewText('');
      }
    } finally {
      setPosting(false);
    }
  };

  return (
    <div
      id="carDetailModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modalCarModel"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
    >
      <div className="bg-white w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-sm border border-[#e5e5e5] shadow-2xl relative">
        <button
          id="btnCloseCarModal"
          type="button"
          onClick={onClose}
          aria-label={t.cancelBtn}
          className="sticky top-3 z-20 float-end m-3 w-9 h-9 rounded-sm bg-white border border-[#e5e5e5] flex items-center justify-center text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-8 border-b lg:border-b-0 lg:border-e border-[#e5e5e5]">
            <div className="aspect-[16/10] w-full bg-[#f5f5f5] rounded-sm overflow-hidden mb-5">
              <img
                id="modalCarImage"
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

            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <p id="modalCarCity" className="text-xs text-[#6b7280] mb-1">
                  {car.city}
                  {car.neighborhood ? ` · ${car.neighborhood}` : ''}
                </p>
                <h2 id="modalCarModel" className="text-2xl font-bold text-[#111111]">
                  {car.model}
                </h2>
              </div>
              <div className="text-end">
                <p
                  id="modalCarPrice"
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="text-2xl font-bold text-[#111111] tabular-nums"
                >
                  {car.price} {t.pricePerDayUnit}
                </p>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] mt-1">
                  <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.verifiedAgency}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6b7280] mb-4 pb-4 border-b border-[#e5e5e5]">
              <span>
                {t.transmissionLabels[car.transmission]} ·{' '}
                {t.fuelLabels[car.fuel || 'Diesel']}
              </span>
              <div className="flex items-center gap-2">
                <img
                  src={car.agencyPhoto || FALLBACK_AGENCY_IMAGE}
                  alt={car.agencyName || t.verifiedAgency}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover border border-[#e5e5e5] bg-[#f5f5f5]"
                />
                <span>
                  {t.agencyLabel}:{' '}
                  <strong className="text-[#111111]">
                    {car.agencyName || t.verifiedAgency}
                  </strong>
                </span>
              </div>
            </div>

            <p className="text-xs text-[#6b7280] mb-6">
              {typeof car.depositMad === 'number' && car.depositMad > 0
                ? t.depositTermLabel(car.depositMad)
                : t.noDepositTermLabel}{' '}
              ·{' '}
              {car.airportDelivery === false
                ? t.airportDeliveryNoLabel
                : t.airportDeliveryYesLabel}
            </p>

            <div className="bg-[#fafafa] border border-[#e5e5e5] rounded-sm p-4 mb-5">
              <div className="flex items-center justify-between gap-4 mb-3">
                <label
                  htmlFor="bookingDays"
                  className="text-xs font-medium text-[#111111]"
                >
                  {t.rentalDays}
                </label>
                <input
                  id="bookingDays"
                  type="number"
                  min={1}
                  max={60}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value) || 1)}
                  className="w-24 border border-[#e5e5e5] bg-white px-2.5 py-1.5 text-sm rounded-sm text-center font-semibold tabular-nums"
                />
              </div>
              <div className="flex items-center justify-between text-sm pt-2 border-t border-[#e5e5e5]">
                <span className="text-[#6b7280]">{t.totalEstimated}</span>
                <span
                  id="bookingTotalPrice"
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="text-lg font-bold text-[#111111] tabular-nums"
                >
                  {totalMad} {t.currencyUnit}
                </span>
              </div>
            </div>

            <a
              id="btnReserveWhatsapp"
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 py-3.5 px-6 bg-[#059669] hover:bg-emerald-700 text-white text-sm font-semibold rounded-sm transition-colors cursor-pointer"
            >
              <span>{t.reserveWhatsapp}</span>
            </a>
          </div>

          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between bg-[#fafafa]/50">
            <div>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#e5e5e5]">
                <h3 className="text-base font-semibold text-[#111111]">
                  {t.reviewsTitle}
                </h3>
                <span
                  id="modalAvgRating"
                  dir="ltr"
                  className="text-sm font-bold text-[#111111] tabular-nums"
                >
                  ★ {avg}
                </span>
              </div>

              <div
                id="reviewsList"
                className="space-y-3 max-h-64 overflow-y-auto mb-6 pe-1"
              >
                {carReviews.length === 0 ? (
                  <p className="text-xs text-[#6b7280] py-4 text-center">
                    {t.noReviewsYet}
                  </p>
                ) : (
                  carReviews.map((review) => (
                    <div
                      key={review.id}
                      className="border border-[#e5e5e5] bg-white p-3 rounded-sm"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-[#111111]">
                          {review.author}
                        </span>
                        <span className="text-xs text-[#111111]">
                          {'★'.repeat(Math.max(1, Math.min(5, review.rating)))}
                        </span>
                      </div>
                      <p className="text-xs text-[#6b7280] leading-relaxed">
                        {review.text}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <form
              id="reviewForm"
              onSubmit={handleReviewSubmit}
              className="border-t border-[#e5e5e5] pt-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#111111]">
                  {t.yourRating}
                </span>
                <div
                  id="starRatingPicker"
                  role="group"
                  aria-label={t.yourRating}
                  className="flex items-center gap-1 text-lg"
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      data-star={star}
                      aria-label={`${star} stars`}
                      aria-pressed={selectedRating >= star}
                      onClick={() => setSelectedRating(star)}
                      className={`cursor-pointer transition-colors ${
                        star <= selectedRating
                          ? 'text-[#111111]'
                          : 'text-[#d1d5db]'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <input
                id="reviewerName"
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                aria-label={t.reviewerNamePlaceholder}
                className="w-full border border-[#e5e5e5] bg-white focus:border-[#111111] focus:outline-none px-3 py-2 text-xs rounded-sm"
                placeholder={t.reviewerNamePlaceholder}
              />

              <textarea
                id="reviewText"
                rows={2}
                required
                minLength={2}
                maxLength={500}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                aria-label={t.reviewTextPlaceholder}
                className="w-full border border-[#e5e5e5] bg-white focus:border-[#111111] focus:outline-none px-3 py-2 text-xs rounded-sm"
                placeholder={t.reviewTextPlaceholder}
              />

              <button
                id="btnPostReview"
                type="submit"
                disabled={posting}
                className="w-full py-2.5 bg-[#111111] text-white text-xs font-medium rounded-sm hover:bg-neutral-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {t.postReviewBtn}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
