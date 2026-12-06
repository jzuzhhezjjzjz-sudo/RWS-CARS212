import {
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  RWS_I18N,
  type RwsAgency,
  type RwsLang,
  type SubscriptionStatus,
} from '../../data/rwsData';
import {
  evaluateAgencySubscription,
  formatSubscriptionDate,
  isSubscriptionAdminEmail,
  type AdminActivationDays,
} from '../../utils/rwsLogic';

type StatusFilter = 'all' | SubscriptionStatus;

const QUICK_ACTIVATION_OPTIONS: readonly {
  days: AdminActivationDays;
  label: string;
}[] = [
  { days: 30, label: '+30 jours' },
  { days: 90, label: '+90 jours' },
  { days: 365, label: '+365 jours' },
] as const;

interface AdminSubscriptionsViewProps {
  lang: RwsLang;
  currentUserEmail?: string | null;
  agencies: RwsAgency[];
  loading: boolean;
  nowMs: number;
  activatingKey: string | null;
  onActivateSubscription: (
    agency: RwsAgency,
    days: AdminActivationDays
  ) => Promise<void>;
  onPreviewExpiredPaywall?: () => void;
}

export function AdminSubscriptionsView({
  lang,
  currentUserEmail,
  agencies,
  loading,
  nowMs,
  activatingKey,
  onActivateSubscription,
  onPreviewExpiredPaywall,
}: AdminSubscriptionsViewProps) {
  const t = RWS_I18N[lang];
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const isAuthorizedAdmin = isSubscriptionAdminEmail(currentUserEmail);

  const evaluatedRows = useMemo(() => {
    return agencies.map((agency) => ({
      agency,
      evalStatus: evaluateAgencySubscription(agency, nowMs, false),
    }));
  }, [agencies, nowMs]);

  const counts = useMemo(() => {
    let activePremium = 0;
    let trial = 0;
    let expired = 0;
    for (const row of evaluatedRows) {
      if (row.evalStatus.effectiveStatus === 'active_premium') {
        activePremium++;
      } else if (row.evalStatus.effectiveStatus === 'trial') {
        trial++;
      } else {
        expired++;
      }
    }
    return {
      total: evaluatedRows.length,
      activePremium,
      trial,
      expired,
    };
  }, [evaluatedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluatedRows.filter(({ agency, evalStatus }) => {
      if (statusFilter !== 'all' && evalStatus.effectiveStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const hay =
        `${agency.agencyName} ${agency.ownerId} ${agency.ownerName} ${agency.ownerEmail || ''} ${agency.city} ${agency.whatsapp}`.toLowerCase();
      return hay.includes(q);
    });
  }, [evaluatedRows, searchQuery, statusFilter]);

  if (!isAuthorizedAdmin) {
    return (
      <section
        id="adminAccessDeniedBox"
        className="max-w-lg mx-auto my-12 border border-red-200 bg-red-50/70 rounded-sm p-8 text-center space-y-3"
      >
        <ShieldAlert
          className="w-8 h-8 text-red-600 mx-auto"
          aria-hidden="true"
        />
        <h1 className="text-lg font-bold text-[#111111]">{t.adminTitle}</h1>
        <p className="text-sm text-red-800">{t.adminAccessDenied}</p>
      </section>
    );
  }

  return (
    <section id="adminSubscriptionsView" className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-[#e5e5e5] flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] mb-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.adminKicker}</span>
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111111]">
            {t.adminTitle}
          </h1>
          <p className="text-sm text-[#6b7280] mt-1.5 max-w-2xl leading-relaxed">
            {t.adminSubtitle}
          </p>
        </div>
        {onPreviewExpiredPaywall && (
          <button
            id="btnAdminPreviewExpiredPaywall"
            type="button"
            onClick={onPreviewExpiredPaywall}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-[#111111] rounded-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ar'
                ? 'معاينة صفحة الدفع (الحساب المنتهي)'
                : lang === 'en'
                ? 'Preview Paywall (Expired Mode)'
                : 'Aperçu page paiement (Mode Expiré)'}
            </span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div
        id="adminStatsStrip"
        className="grid grid-cols-2 lg:grid-cols-4 border border-[#e5e5e5] rounded-sm bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#e5e5e5] rtl:sm:divide-x-reverse"
      >
        <div className="p-5">
          <p className="text-xs text-[#6b7280] mb-1">{t.adminStatTotal}</p>
          <p
            id="adminCountTotal"
            className="text-2xl font-bold text-[#111111] tabular-nums"
          >
            {counts.total}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#6b7280] mb-1">
            {t.adminStatActivePremium}
          </p>
          <p
            id="adminCountPremium"
            className="text-2xl font-bold text-[#059669] tabular-nums"
          >
            {counts.activePremium}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#6b7280] mb-1">{t.adminStatTrial}</p>
          <p
            id="adminCountTrial"
            className="text-2xl font-bold text-[#111111] tabular-nums"
          >
            {counts.trial}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#6b7280] mb-1">{t.adminStatExpired}</p>
          <p
            id="adminCountExpired"
            className="text-2xl font-bold text-red-600 tabular-nums"
          >
            {counts.expired}
          </p>
        </div>
      </div>

      {/* Search & Segmented Status Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <input
            id="adminAgencySearch"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.adminSearchPlaceholder}
            aria-label={t.adminSearchPlaceholder}
            className="w-full bg-white border border-[#e5e5e5] focus:border-[#111111] focus:outline-none px-4 py-2 text-sm rounded-sm ltr:pr-9 rtl:pl-9"
          />
          <Search
            className="w-4 h-4 text-[#6b7280] absolute top-1/2 -translate-y-1/2 ltr:right-3 rtl:left-3 pointer-events-none"
            aria-hidden="true"
          />
        </div>

        <div
          role="group"
          aria-label={t.adminColStatus}
          className="inline-flex items-center gap-1 p-1 bg-[#f5f5f5] border border-[#e5e5e5] rounded-sm self-start"
        >
          {(
            [
              { id: 'all', label: t.adminFilterAll },
              { id: 'trial', label: t.adminFilterTrial },
              { id: 'active_premium', label: t.adminFilterPremium },
              { id: 'expired', label: t.adminFilterExpired },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              aria-pressed={statusFilter === tab.id}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-[#111111] shadow-xs'
                  : 'text-[#6b7280] hover:text-[#111111]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Agencies Table */}
      <div className="border border-[#e5e5e5] rounded-sm bg-white overflow-x-auto">
        {loading ? (
          <div className="divide-y divide-[#e5e5e5] p-6 space-y-4">
            <p className="text-xs text-[#6b7280]">{t.adminLoading}</p>
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-12 bg-[#f5f5f5] rounded-sm animate-pulse"
              />
            ))}
          </div>
        ) : filteredRows.length === 0 ? (
          <div
            id="adminEmptyState"
            className="p-12 text-center text-sm text-[#6b7280]"
          >
            {t.adminEmptyState}
          </div>
        ) : (
          <table className="w-full text-start border-collapse min-w-[900px]">
            <thead>
              <tr className="border-b border-[#e5e5e5] bg-[#fafafa] text-xs font-semibold text-[#6b7280]">
                <th scope="col" className="py-3.5 px-4 text-start">
                  {t.adminColAgency}
                </th>
                <th scope="col" className="py-3.5 px-4 text-start">
                  {t.adminColCity}
                </th>
                <th scope="col" className="py-3.5 px-4 text-start">
                  {t.adminColStatus}
                </th>
                <th scope="col" className="py-3.5 px-4 text-end">
                  {t.adminColRemaining}
                </th>
                <th scope="col" className="py-3.5 px-4 text-end">
                  {t.adminColExpiry}
                </th>
                <th scope="col" className="py-3.5 px-4 text-end">
                  {t.adminColAction}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e5e5] text-sm">
              {filteredRows.map(({ agency, evalStatus }) => {
                const isRowActivating = Boolean(
                  activatingKey?.startsWith(`${agency.ownerId}:`)
                );
                return (
                  <tr
                    key={agency.ownerId}
                    data-agency-id={agency.ownerId}
                    data-effective-status={evalStatus.effectiveStatus}
                    className="hover:bg-[#fafafa] transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#111111]">
                        {agency.agencyName}
                      </p>
                      <p className="text-xs text-[#6b7280] mt-0.5">
                        {agency.ownerName}
                        {agency.ownerEmail ? ` · ${agency.ownerEmail}` : ''}
                        {' · '}
                        <span dir="ltr" className="font-mono">
                          +{agency.whatsapp.replace(/^\+/, '')}
                        </span>
                      </p>
                      <p
                        dir="ltr"
                        className="text-[11px] font-mono text-[#6b7280] mt-0.5"
                      >
                        ID: {agency.ownerId}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-[#4b5563] whitespace-nowrap">
                      {agency.city}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {evalStatus.effectiveStatus === 'active_premium' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                          <CheckCircle2
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{t.statusActivePremium}</span>
                        </span>
                      ) : evalStatus.effectiveStatus === 'trial' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                          <Clock
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{t.statusTrial}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600">
                          <Lock
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{t.statusExpired}</span>
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-end font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                      <span
                        className={
                          evalStatus.isExpired
                            ? 'text-red-600'
                            : evalStatus.isPremiumActive
                            ? 'text-[#059669]'
                            : 'text-[#111111]'
                        }
                      >
                        {evalStatus.isExpired
                          ? t.expiredDaysLabel
                          : t.daysRemainingLabel(evalStatus.daysRemaining)}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-end font-mono text-xs text-[#6b7280] tabular-nums whitespace-nowrap">
                      {formatSubscriptionDate(evalStatus.activeUntilMs, lang)}
                    </td>

                    <td className="py-3.5 px-4 text-end whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {QUICK_ACTIVATION_OPTIONS.map((opt) => {
                          const thisKey = `${agency.ownerId}:${opt.days}`;
                          const isThisActivating = activatingKey === thisKey;
                          const btnTone =
                            opt.days === 30
                              ? 'bg-[#059669] hover:bg-emerald-700 text-white border-[#059669]'
                              : opt.days === 90
                              ? 'bg-[#111111] hover:bg-neutral-800 text-white border-[#111111]'
                              : 'bg-white hover:bg-[#111111] hover:text-white text-[#111111] border-[#111111]';
                          return (
                            <button
                              key={opt.days}
                              type="button"
                              data-activate-days={opt.days}
                              disabled={isRowActivating}
                              onClick={() =>
                                void onActivateSubscription(agency, opt.days)
                              }
                              aria-label={`${opt.label} — ${agency.agencyName}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border rounded-sm transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap ${btnTone}`}
                            >
                              <Zap
                                className="w-3 h-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                {isThisActivating ? '...' : opt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
