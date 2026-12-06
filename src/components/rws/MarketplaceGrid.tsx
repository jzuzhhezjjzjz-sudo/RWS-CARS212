import { BadgeCheck, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import {
  FALLBACK_AGENCY_IMAGE,
  FALLBACK_CAR_IMAGE,
  MOROCCO_CITIES,
  RWS_I18N,
  type RwsCar,
  type RwsLang,
  type RwsReview,
} from '../../data/rwsData';
import {
  computeCarAverageRating,
  getReviewsForCar,
  type RwsFilterState,
} from '../../utils/rwsLogic';

interface MarketplaceGridProps {
  lang: RwsLang;
  cars: RwsCar[];
  reviews: RwsReview[];
  filters: RwsFilterState;
  onChangeLang: (lang: RwsLang) => void;
  onFilterChange: (patch: Partial<RwsFilterState>) => void;
  onSelectCar: (carId: string) => void;
  onResetFilters: () => void;
}

export function MarketplaceGrid({
  lang,
  cars,
  reviews,
  filters,
  onChangeLang,
  onFilterChange,
  onSelectCar,
  onResetFilters,
}: MarketplaceGridProps) {
  const t = RWS_I18N[lang];
  const [filtersOpen, setFiltersOpen] = useState(false);

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.city !== 'all' ||
    filters.transmission !== 'all' ||
    filters.maxPrice < 10000;

  return (
    <section id="marketplaceView">
      {/* Editorial Marketplace Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-6 border-b border-[#e5e5e5]">
        <div>
          <p className="text-xs font-medium text-[#6b7280] mb-1">
            {t.marketplaceKicker}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111] [text-wrap:balance]">
            {t.marketplaceTitle}
          </h1>
        </div>
        <div className="flex items-center justify-between md:justify-end gap-4">
          <p id="resultsCount" className="text-sm text-[#6b7280] tabular-nums">
            <span className="font-semibold text-[#111111]">{cars.length}</span>{' '}
            {t.resultsWord}
          </p>
          {/* Mobile Language Switcher */}
          <div
            dir="ltr"
            role="group"
            aria-label="Language switcher mobile"
            className="flex sm:hidden items-center border border-[#e5e5e5] rounded-sm overflow-hidden text-[11px] font-semibold"
          >
            {(['fr', 'ar', 'en'] as const).map((code, idx) => (
              <div key={code} className="flex items-center">
                {idx > 0 && <span className="text-[#e5e5e5]">|</span>}
                <button
                  type="button"
                  onClick={() => onChangeLang(code)}
                  aria-pressed={lang === code}
                  className={`px-2 py-1 uppercase cursor-pointer ${
                    lang === code ? 'bg-[#111111] text-white' : 'text-[#111111]'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Marketplace Search & Filter Toolbar */}
      <div className="mb-8 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <input
              id="globalSearchInput"
              type="text"
              value={filters.search}
              onChange={(e) => onFilterChange({ search: e.target.value })}
              className="w-full bg-white border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-4 py-2.5 text-sm rounded-sm transition-colors ltr:pr-10 rtl:pl-10"
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
            />
            <Search
              className="w-4 h-4 text-[#6b7280] absolute top-1/2 -translate-y-1/2 ltr:right-3.5 rtl:left-3.5 pointer-events-none"
              aria-hidden="true"
            />
          </div>

          <select
            id="quickFilterCity"
            aria-label={t.filterCity}
            value={filters.city}
            onChange={(e) => onFilterChange({ city: e.target.value })}
            className="bg-white border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3.5 py-2.5 text-sm rounded-sm sm:w-48"
          >
            <option value="all">{t.allCities}</option>
            {MOROCCO_CITIES.map((city) => (
              <option key={city.value} value={city.value}>
                {city.label[lang]}
              </option>
            ))}
          </select>

          <button
            id="btnToggleFilters"
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-expanded={filtersOpen}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium border rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filtersOpen
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white text-[#111111] border-[#e5e5e5] hover:border-[#111111]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>{t.filterTransmission} / {t.filterMaxPrice}</span>
          </button>

          {hasActiveFilters && (
            <button
              id="btnResetFilters"
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[#6b7280] hover:text-[#111111] border border-[#e5e5e5] hover:border-[#111111] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.resetFilters}</span>
            </button>
          )}
        </div>

        {filtersOpen && (
          <div
            id="clientFilterBar"
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border border-[#e5e5e5] bg-[#fafafa] rounded-sm"
          >
            <div>
              <label
                htmlFor="filterMaxPrice"
                className="block text-xs font-medium text-[#6b7280] mb-2"
              >
                <span>{t.filterMaxPrice}</span>:{' '}
                <span
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="inline-block font-semibold text-[#111111] tabular-nums"
                >
                  {filters.maxPrice} {t.pricePerDayUnit}
                </span>
              </label>
              <input
                id="filterMaxPrice"
                type="range"
                min={150}
                max={10000}
                step={50}
                value={filters.maxPrice}
                onChange={(e) =>
                  onFilterChange({ maxPrice: Number(e.target.value) })
                }
                className="w-full accent-[#111111] cursor-pointer"
              />
            </div>

            <div>
              <label
                htmlFor="filterTransmission"
                className="block text-xs font-medium text-[#6b7280] mb-1.5"
              >
                {t.filterTransmission}
              </label>
              <select
                id="filterTransmission"
                value={filters.transmission}
                onChange={(e) =>
                  onFilterChange({ transmission: e.target.value })
                }
                className="w-full bg-white border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-3 py-2 text-sm rounded-sm"
              >
                <option value="all">{t.allTransmissions}</option>
                <option value="Manuelle">{t.manual}</option>
                <option value="Automatique">{t.automatic}</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Vehicle Grid */}
      {cars.length === 0 ? (
        <div
          id="emptyCarsState"
          className="text-center py-20 border border-[#e5e5e5] rounded-sm"
        >
          <p className="text-base font-medium text-[#111111] mb-2">
            {t.noCarsFound}
          </p>
          <button
            id="btnClearEmptyFilters"
            type="button"
            onClick={onResetFilters}
            className="mt-2 px-4 py-2 text-xs font-medium bg-[#111111] text-white rounded-sm cursor-pointer"
          >
            {t.resetFilters}
          </button>
        </div>
      ) : (
        <div
          id="carsGrid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {cars.map((car) => {
            const avg = computeCarAverageRating(car, reviews);
            const revCount = getReviewsForCar(reviews, car.id).length;
            const depositText =
              typeof car.depositMad === 'number' && car.depositMad > 0
                ? t.depositTermLabel(car.depositMad)
                : t.noDepositTermLabel;
            const deliveryText =
              car.airportDelivery === false
                ? t.airportDeliveryNoLabel
                : t.airportDeliveryYesLabel;

            return (
              <article
                key={car.id}
                data-car-id={car.id}
                className="editorial-card rounded-sm overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectCar(car.id)}
                  aria-label={`${car.model} — ${car.city} — ${car.price} ${t.pricePerDayUnit}`}
                  className="text-start flex-1 flex flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#111111] cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full bg-[#f5f5f5] overflow-hidden">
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
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                    />
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3 w-full">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h2 className="text-base font-semibold text-[#111111]">
                          {car.model}
                        </h2>
                        <span
                          dir="ltr"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#111111] whitespace-nowrap tabular-nums"
                        >
                          <span>★ {avg}</span>
                          <span className="text-[#6b7280]">({revCount})</span>
                        </span>
                      </div>

                      <p className="text-xs text-[#6b7280] mb-3">
                        {car.city}
                        {car.neighborhood ? ` · ${car.neighborhood}` : ''} ·{' '}
                        {t.transmissionLabels[car.transmission]} ·{' '}
                        {t.fuelLabels[car.fuel || 'Diesel']}
                      </p>

                      {/* Verified Agency Row (clean unboxed typography, zero pill clutter) */}
                      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[#f0f0f0]">
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={car.agencyPhoto || FALLBACK_AGENCY_IMAGE}
                            alt={car.agencyName || t.verifiedAgency}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (!img.src.endsWith(FALLBACK_AGENCY_IMAGE)) {
                                img.src = FALLBACK_AGENCY_IMAGE;
                              }
                            }}
                            className="w-7 h-7 rounded-full object-cover border border-[#e5e5e5] shrink-0 bg-[#f5f5f5]"
                          />
                          <span className="text-xs font-medium text-[#111111] truncate">
                            {car.agencyName || t.verifiedAgency}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669] shrink-0 whitespace-nowrap">
                          <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.verifiedAgency}</span>
                        </span>
                      </div>

                      {/* Clean Unboxed Rental Terms */}
                      <p className="text-xs text-[#6b7280]">
                        <span>{depositText}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{deliveryText}</span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#f0f0f0]">
                      <span
                        dir={lang === 'ar' ? 'rtl' : 'ltr'}
                        className="inline-block text-base font-bold text-[#111111] tabular-nums"
                      >
                        {car.price} {t.pricePerDayUnit}
                      </span>
                      <span className="text-xs text-[#6b7280] font-medium">
                        {car.neighborhood || car.city}
                      </span>
                    </div>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
