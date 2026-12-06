import { ShieldCheck } from 'lucide-react';
import {
  RWS_I18N,
  type RwsLang,
  type RwsUser,
  type RwsView,
} from '../../data/rwsData';

interface RwsHeaderProps {
  lang: RwsLang;
  activeView: RwsView;
  user: RwsUser | null;
  isAdmin: boolean;
  onChangeLang: (lang: RwsLang) => void;
  onSelectView: (view: RwsView) => void;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
}

export function RwsHeader({
  lang,
  activeView,
  user,
  isAdmin,
  onChangeLang,
  onSelectView,
  onGoogleSignIn,
  onSignOut,
}: RwsHeaderProps) {
  const t = RWS_I18N[lang];

  const renderNavButtons = (includeIds: boolean) => (
    <>
      <button
        id={includeIds ? 'navMarketplace' : undefined}
        data-nav="marketplace"
        type="button"
        onClick={() => onSelectView('marketplace')}
        aria-current={activeView === 'marketplace' ? 'page' : undefined}
        className={`text-xs sm:text-sm font-medium pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          activeView === 'marketplace'
            ? 'border-[#111111] text-[#111111]'
            : 'border-transparent text-[#6b7280] hover:text-[#111111]'
        }`}
      >
        {t.btnClient}
      </button>

      <button
        id={includeIds ? 'navAgencyPortal' : undefined}
        data-nav="agency"
        type="button"
        onClick={() => onSelectView('agency')}
        aria-current={
          activeView === 'agency' || activeView === 'payment'
            ? 'page'
            : undefined
        }
        className={`text-xs sm:text-sm font-medium pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          activeView === 'agency' || activeView === 'payment'
            ? 'border-[#111111] text-[#111111]'
            : 'border-transparent text-[#6b7280] hover:text-[#111111]'
        }`}
      >
        {t.btnAgency}
      </button>

      {/* STRICTLY visible ONLY when signed in as rayaneerraqui3@gmail.com */}
      {isAdmin && (
        <button
          id={includeIds ? 'navAdminSubscriptions' : undefined}
          data-nav="admin"
          type="button"
          onClick={() => onSelectView('admin')}
          aria-current={activeView === 'admin' ? 'page' : undefined}
          className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold pb-0.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeView === 'admin'
              ? 'border-[#059669] text-[#059669]'
              : 'border-transparent text-[#059669]/85 hover:text-[#059669]'
          }`}
        >
          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.btnAdminTab}</span>
        </button>
      )}
    </>
  );

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#e5e5e5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 sm:gap-8 h-12 sm:h-16">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              onSelectView('marketplace');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-base sm:text-xl font-extrabold tracking-[0.14em] uppercase text-[#111111] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] rounded-sm cursor-pointer"
          >
            RWS CARS
          </button>

          {/* Zone 2 (Desktop/Tablet sm+): Clean single-line Navigation Links */}
          <nav
            aria-label="Navigation principale"
            className="hidden sm:flex items-center gap-6 lg:gap-7 overflow-x-auto no-scrollbar"
          >
            {renderNavButtons(true)}
          </nav>

          {/* Zone 3: Language Switcher & Primary Auth Action */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div
              dir="ltr"
              role="group"
              aria-label="Language switcher"
              className="flex items-center border border-[#e5e5e5] rounded-sm overflow-hidden text-[10px] sm:text-[11px] font-semibold"
            >
              {(['fr', 'ar', 'en'] as const).map((code, idx) => (
                <div key={code} className="flex items-center">
                  {idx > 0 && <span className="text-[#e5e5e5]">|</span>}
                  <button
                    type="button"
                    data-lang={code}
                    onClick={() => onChangeLang(code)}
                    aria-pressed={lang === code}
                    className={`px-1.5 sm:px-2 py-1 sm:py-1.5 uppercase transition-colors cursor-pointer whitespace-nowrap ${
                      lang === code
                        ? 'bg-[#111111] text-white'
                        : 'hover:bg-neutral-100 text-[#111111]'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                </div>
              ))}
            </div>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-xs font-medium text-[#111111] max-w-[130px] truncate">
                  {user.displayName}
                </span>
                <button
                  id="btnSignOut"
                  type="button"
                  onClick={onSignOut}
                  className="px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs font-medium border border-[#e5e5e5] hover:border-[#111111] text-[#111111] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.signOut}
                </button>
              </div>
            ) : (
              <button
                id="btnGoogleSignIn"
                type="button"
                onClick={onGoogleSignIn}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold bg-[#111111] hover:bg-neutral-800 text-white rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#ffffff"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#ffffff"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#ffffff"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#ffffff"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>{t.signInGoogle}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Secondary Navigation Row (< sm): full unclipped tabs, keeps total header ~88px (10.4% of 844px) */}
        <nav
          aria-label="Navigation mobile"
          className="flex sm:hidden items-center gap-5 h-10 border-t border-[#f0f0f0] overflow-x-auto no-scrollbar"
        >
          {renderNavButtons(false)}
        </nav>
      </div>
    </header>
  );
}
