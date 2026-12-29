import React from 'react';
import { BookOpen, Globe, ShieldCheck, WifiOff } from 'lucide-react';
import type { Language } from '../types';
import { authCopy, menuCopy } from '../i18n/screenText';
import { AuthDashboardPreview } from './AuthPreview';
import icon from '/brand/icon.png';

const langOptions: { code: Language; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'bem', label: 'Ichibemba', short: 'BEM' },
  { code: 'nya', label: 'Chinyanja', short: 'NYA' },
];

/** The CountUp brand mark. Its text is what screen readers hear as the app name. */
export const AuthWordmark: React.FC<{ muted?: boolean }> = ({ muted = false }) => (
  <div className="flex items-center gap-2.5">
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[0.7rem] ${
        muted ? 'bg-white shadow-[0_8px_18px_-8px_rgba(0,0,0,0.6)]' : 'ring-1 ring-slate-200/70'
      }`}
    >
      <img src={icon} alt="" className="h-full w-full select-none object-contain" />
    </span>
    <span
      className={`auth-display text-[1.15rem] font-bold ${muted ? 'text-white' : 'text-emerald-950'}`}
    >
      Count<span className={muted ? 'text-emerald-300' : 'text-emerald-600'}>Up</span>
    </span>
  </div>
);

interface LanguageSwitchProps {
  language: Language;
  /** Optional: without it the pills render read-only rather than crash. */
  setLanguage?: (language: Language) => void;
  ariaLabel: string;
  /** Light pill for the emerald story panel; dark ink for white backgrounds. */
  tone?: 'light' | 'dark';
  /** Removes the control from the tab order (used for the visually hidden duplicate). */
  inert?: boolean;
}

/** Three-way language control used by every auth screen header. */
export const LanguageSwitch: React.FC<LanguageSwitchProps> = ({
  language,
  setLanguage,
  ariaLabel,
  tone = 'dark',
  inert = false,
}) => {
  const light = tone === 'light';
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`flex items-center gap-0.5 rounded-full p-1 transition-colors ${
        light
          ? 'border border-white/15 bg-white/10 backdrop-blur-md'
          : 'border border-emerald-900/8 bg-white/80 shadow-xs backdrop-blur'
      }`}
    >
      <Globe
        className={`ml-1.5 h-3.5 w-3.5 shrink-0 ${light ? 'text-emerald-100/80' : 'text-slate-400'}`}
        aria-hidden="true"
      />
      {langOptions.map((opt) => {
        const active = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLanguage?.(opt.code)}
            aria-pressed={active}
            aria-label={opt.label}
            tabIndex={inert ? -1 : undefined}
            disabled={!setLanguage}
            className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
              active
                ? light
                  ? 'bg-white text-emerald-950 shadow-xs'
                  : 'bg-emerald-900 text-white shadow-xs'
                : light
                  ? 'text-emerald-50/85 hover:bg-white/10 hover:text-white'
                  : 'text-slate-600 hover:bg-emerald-50/70 hover:text-emerald-900'
            }`}
          >
            <span className="sm:hidden">{opt.short}</span>
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};

interface AuthShellProps {
  language: Language;
  /** Optional: without it the language pills render read-only rather than crash. */
  setLanguage?: (language: Language) => void;
  isRegistering: boolean;
  /**
   * When false, a calm amber strip sits above the form reminding the shopkeeper
   * that SMS verification and cloud sign-in need a connection. Omit on panels
   * where connectivity is not a sign-in prerequisite (e.g. admin).
   */
  isOnline?: boolean;
  onOpenHelp: () => void;
  /** Hidden when omitted (e.g. the admin sign-in panel has no admin link). */
  onOpenAdmin?: () => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
  onOpenSecurity?: () => void;
  /** Names the form region for assistive tech. Defaults to the sign-up/sign-in title. */
  formLabel?: string;
  children: React.ReactNode;
}

/**
 * The professional front door shared by sign up, sign in and every account step.
 *
 * Wide screens get the signature split screen: the brand promise, a miniature
 * view of the app and green ambient light on the left, an elegant white card on
 * the right. On phones the story collapses to a short emerald header so the form
 * is the first thing a thumb reaches.
 *
 * The wordmark is the page's only "CountUp" accessible name, so translated
 * screens never leak an English label through aria attributes.
 */
export const AuthShell: React.FC<AuthShellProps> = ({
  language,
  setLanguage,
  isRegistering,
  isOnline,
  onOpenHelp,
  onOpenAdmin,
  onOpenPrivacy,
  onOpenTerms,
  onOpenSecurity,
  formLabel,
  children,
}) => {
  const c = authCopy[language] ?? authCopy.en;
  const m = menuCopy[language] ?? menuCopy.en;
  const hasLegal = Boolean(onOpenPrivacy && onOpenTerms && onOpenSecurity);

  const quietLink =
    'min-h-[32px] rounded-md px-1.5 font-medium text-slate-500 underline-offset-2 transition-colors hover:text-emerald-800 hover:underline';

  return (
    <div className="auth-surface min-h-screen bg-white text-slate-900 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,35rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,40rem)]">
      {/* ---------------------------------------------------------------
          STORY PANEL — desktop and up
          --------------------------------------------------------------- */}
      <aside
        aria-label="CountUp"
        className="relative hidden min-h-screen overflow-hidden bg-[#032b22] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col"
      >
        {/* Layered emerald light: depth, not a flat block */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(46rem 36rem at 6% -6%, rgba(16,185,129,0.42), transparent 62%),' +
              'radial-gradient(38rem 30rem at 104% 24%, rgba(45,212,191,0.24), transparent 62%),' +
              'radial-gradient(46rem 34rem at 44% 112%, rgba(5,150,105,0.34), transparent 64%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px),' +
              'linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(56rem 40rem at 18% 6%, black, transparent 74%)',
            WebkitMaskImage: 'radial-gradient(56rem 40rem at 18% 6%, black, transparent 74%)',
          }}
        />

        <div className="relative flex min-h-full flex-1 flex-col justify-between gap-8 p-10 xl:p-14">
          <div className="flex items-center justify-between gap-4">
            <AuthWordmark muted />
            {/* Desktop copy is paint-only: the phone header holds the real switch. */}
            <div aria-hidden="true">
              <LanguageSwitch
                language={language}
                setLanguage={setLanguage}
                ariaLabel={m.changeLanguage}
                tone="light"
                inert
              />
            </div>
          </div>

          <div className="max-w-[26rem]">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1 text-[11.5px] font-semibold tracking-[0.01em] text-emerald-100 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_0_3px_rgba(110,231,183,0.18)]" />
              {c.tagline}
            </span>

            <h2 className="auth-display mt-6 text-[2.35rem] font-bold leading-[1.04] text-white xl:text-[2.9rem]">
              {c.asideTitle}
            </h2>

            <p className="mt-4 max-w-[24rem] text-[13.5px] leading-[1.75] text-emerald-50/70">
              {c.asideFinance}
            </p>

            <div className="mt-9">
              <AuthDashboardPreview />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-[12px] font-medium text-emerald-50/80">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.07] text-emerald-200">
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              {c.footer}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-emerald-100/55">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {c.trustNote}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* ---------------------------------------------------------------
          FORM COLUMN
          --------------------------------------------------------------- */}
      <div className="relative flex min-h-screen flex-1 flex-col bg-[linear-gradient(180deg,#f3faf6_0%,#ffffff_30%)] lg:bg-white">
        {/* Phone-only emerald header keeps the brand present without eating the screen */}
        <div className="relative overflow-hidden bg-[#032b22] px-5 pb-16 pt-4 sm:px-6 lg:hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(26rem 18rem at 0% -10%, rgba(16,185,129,0.5), transparent 64%),' +
                'radial-gradient(24rem 18rem at 100% 130%, rgba(45,212,191,0.28), transparent 62%)',
            }}
          />
          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <AuthWordmark muted />
            <LanguageSwitch
              language={language}
              setLanguage={setLanguage}
              ariaLabel={m.changeLanguage}
              tone="light"
            />
          </div>
          <p className="relative mt-3.5 max-w-[17rem] text-[12px] font-medium leading-relaxed text-emerald-50/70">
            {c.tagline}
          </p>
        </div>

        {/* The card lifts over the emerald header on phones; the desktop column is centred. */}
        <main className="relative -mt-10 flex flex-1 flex-col px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:mt-0 lg:justify-center lg:px-10 lg:py-12 xl:px-14">
          {/* Clean white with a subtle green-tinted surface */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden lg:block"
            style={{
              background:
                'radial-gradient(44rem 30rem at 88% -8%, rgba(16,185,129,0.10), transparent 62%),' +
                'radial-gradient(36rem 26rem at -4% 104%, rgba(5,150,105,0.08), transparent 64%)',
            }}
          />
          <div className="relative mx-auto w-full max-w-[27rem]">
            {isOnline === false && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 shadow-xs">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{c.offlineNeedNet}</span>
              </div>
            )}

            <section
              aria-label={formLabel ?? (isRegistering ? c.titleCreate : c.titleSignIn)}
              className="auth-rise relative overflow-hidden rounded-[1.5rem] border border-emerald-900/[0.08] bg-[linear-gradient(180deg,#f0faf4_0%,#ffffff_36%)] p-5 shadow-[0_1px_2px_rgba(6,78,59,0.05),0_24px_48px_-32px_rgba(6,78,59,0.45)] ring-1 ring-white/60 sm:p-7 lg:rounded-[1.6rem] lg:bg-white lg:p-8 lg:shadow-[0_1px_2px_rgba(6,78,59,0.04),0_44px_90px_-56px_rgba(6,78,59,0.55)]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#059669,#2dd4bf,#059669)] opacity-80 lg:hidden"
              />
              {children}
            </section>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px]">
              <button
                type="button"
                onClick={onOpenHelp}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-1.5 font-semibold text-slate-500 transition-colors hover:text-emerald-800"
              >
                <BookOpen className="h-3 w-3" aria-hidden="true" />
                {c.help}
              </button>
              {hasLegal && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button type="button" onClick={onOpenPrivacy} className={quietLink}>
                    {c.privacy}
                  </button>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button type="button" onClick={onOpenTerms} className={quietLink}>
                    {c.terms}
                  </button>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button type="button" onClick={onOpenSecurity} className={quietLink}>
                    {c.security}
                  </button>
                </>
              )}
            </div>

            {onOpenAdmin && (
              <p className="mt-1 text-center text-[11px]">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="min-h-[32px] rounded-md px-1.5 font-medium text-slate-400 transition-colors hover:text-slate-700"
                >
                  {c.adminSignIn}
                </button>
              </p>
            )}

            {/* The story panel carries these notes on wide screens; phones read them here. */}
            <p className="mt-4 hidden text-center text-[11px] font-medium leading-relaxed text-slate-400 lg:hidden">
              {c.footer}
            </p>
            <p className="mt-1 text-center text-[11px] font-medium leading-relaxed text-slate-400 lg:hidden">
              {c.trustNote}
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};
