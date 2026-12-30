import React from 'react';
import { BookOpen, Globe, ShieldCheck, WifiOff } from 'lucide-react';
import type { Language } from '../types';
import { authCopy, menuCopy } from '../i18n/screenText';
import { AUTH_TRUST_MESSAGES } from '../i18n/authMessages';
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
    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[0.7rem] bg-white shadow-[0_4px_12px_-6px_rgba(6,78,59,0.45)] ring-1 ring-emerald-900/10">
      <img src={icon} alt="" className="h-full w-full select-none object-contain" />
    </span>
    <span
      className={`auth-display text-[1.15rem] font-bold ${
        muted ? 'text-white' : 'text-emerald-950'
      }`}
    >
      Count<span className={muted ? 'text-emerald-300' : 'text-emerald-700'}>Up</span>
    </span>
  </div>
);

interface LanguageSwitchProps {
  language: Language;
  /** Optional: without it the pills render read-only rather than crash. */
  setLanguage?: (language: Language) => void;
  ariaLabel: string;
  /** Surface the switch sits on: 'green' for the brand panel, 'white' for light areas. */
  tone?: 'green' | 'white';
  /** Removes the control from the tab order (used for the visually hidden duplicate). */
  inert?: boolean;
}

/** Three-way language control used by every auth screen header. */
export const LanguageSwitch: React.FC<LanguageSwitchProps> = ({
  language,
  setLanguage,
  ariaLabel,
  tone = 'white',
  inert = false,
}) => {
  const onGreen = tone === 'green';
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`flex items-center gap-0.5 rounded-full p-1 transition-colors ${
        onGreen
          ? 'border border-white/20 bg-white/10 backdrop-blur-md'
          : 'border border-emerald-100 bg-emerald-50/70'
      }`}
    >
      <Globe
        className={`ml-1.5 h-3.5 w-3.5 shrink-0 ${onGreen ? 'text-emerald-200' : 'text-emerald-700'}`}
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
                ? onGreen
                  ? 'bg-white text-emerald-900 shadow-sm'
                  : 'bg-emerald-800 text-white shadow-sm'
                : onGreen
                  ? 'text-emerald-100/85 hover:bg-white/15 hover:text-white'
                  : 'text-slate-600 hover:bg-white hover:text-emerald-900'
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

/** Honest trial and pricing facts, shared by the desktop story and mobile footer. */
const TrustDetails: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div
    className={
      compact
        ? 'rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4'
        : 'rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-[0_20px_50px_-30px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md'
    }
  >
    <p
      className={`text-[10px] font-bold uppercase tracking-[0.18em] ${
        compact ? 'text-emerald-700' : 'text-emerald-300'
      }`}
    >
      {AUTH_TRUST_MESSAGES.pricingEyebrow}
    </p>
    <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span
        className={`auth-display text-[1.25rem] font-bold ${
          compact ? 'text-emerald-950' : 'text-white'
        }`}
      >
        {AUTH_TRUST_MESSAGES.trial}
      </span>
      <span
        className={`text-[12px] font-medium ${compact ? 'text-emerald-800' : 'text-emerald-100'}`}
      >
        · {AUTH_TRUST_MESSAGES.price}
      </span>
    </div>
    <div
      className={`mt-3 space-y-2 border-t pt-3 text-[11.5px] leading-relaxed ${
        compact
          ? 'border-emerald-100 text-emerald-900'
          : 'border-white/15 text-emerald-100/90 sm:text-[12px]'
      }`}
    >
      <p className="flex items-start gap-2">
        <ShieldCheck
          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
            compact ? 'text-emerald-700' : 'text-emerald-300'
          }`}
          aria-hidden="true"
        />
        <span>{AUTH_TRUST_MESSAGES.manualPayments}</span>
      </p>
      <p className="flex items-start gap-2">
        <ShieldCheck
          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
            compact ? 'text-emerald-700' : 'text-emerald-300'
          }`}
          aria-hidden="true"
        />
        <span>{AUTH_TRUST_MESSAGES.recordsRetained}</span>
      </p>
    </div>
  </div>
);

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
 * The CountUp front door, in the app's original green and white.
 *
 * Wide screens get a signature split screen: a deep green brand story, product
 * preview and transparent pricing on the left; a white form card on a soft
 * green-tinted surface on the right. On phones the story collapses to a compact
 * green header so the form is the first thing a thumb reaches.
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
        className="relative hidden min-h-screen overflow-hidden border-r border-emerald-950/20 bg-[linear-gradient(158deg,#103d32_0%,#124b3b_52%,#0c3b30_100%)] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col"
      >
        {/* Layered green light: depth, not a flat block */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(44rem 34rem at 4% -8%, rgba(52,211,153,0.22), transparent 62%),' +
              'radial-gradient(36rem 28rem at 104% 26%, rgba(16,185,129,0.16), transparent 62%),' +
              'radial-gradient(44rem 32rem at 42% 112%, rgba(6,95,70,0.45), transparent 64%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.65) 1px, transparent 1px),' +
              'linear-gradient(90deg, rgba(255,255,255,0.65) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(56rem 40rem at 18% 6%, black, transparent 74%)',
            WebkitMaskImage: 'radial-gradient(56rem 40rem at 18% 6%, black, transparent 74%)',
          }}
        />

        <div className="relative flex min-h-full flex-1 flex-col justify-between gap-7 p-10 xl:p-14">
          <div className="flex items-center justify-between gap-4">
            <AuthWordmark muted />
            {/* Desktop copy is paint-only: the phone header holds the real switch. */}
            <div aria-hidden="true">
              <LanguageSwitch
                language={language}
                setLanguage={setLanguage}
                ariaLabel={m.changeLanguage}
                tone="green"
                inert
              />
            </div>
          </div>

          <div className="max-w-[27rem]">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-white/10 px-3 py-1 text-[11.5px] font-semibold tracking-[0.01em] text-emerald-100 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_0_3px_rgba(110,231,183,0.2)]" />
              {c.tagline}
            </span>

            <h2 className="auth-display mt-6 text-[2.25rem] font-bold leading-[1.06] text-white xl:text-[2.8rem]">
              {c.asideTitle}
            </h2>

            <p className="mt-4 max-w-[24rem] text-[13.5px] leading-[1.75] text-emerald-100/90">
              {c.asideFinance}
            </p>

            <div className="mt-8">
              <AuthDashboardPreview />
            </div>
          </div>

          <div className="space-y-4">
            <TrustDetails />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-emerald-100/80">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                {c.trustNote}
              </span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span>{c.footer}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* ---------------------------------------------------------------
          FORM COLUMN
          --------------------------------------------------------------- */}
      <div className="relative flex min-h-screen flex-1 flex-col bg-[linear-gradient(180deg,#ecfdf5_0%,#f7fdfa_28%,#ffffff_70%)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden lg:block"
          style={{
            background:
              'radial-gradient(40rem 30rem at 90% -6%, rgba(16,185,129,0.08), transparent 62%),' +
              'radial-gradient(34rem 26rem at -4% 104%, rgba(4,120,87,0.06), transparent 64%)',
          }}
        />

        {/* Phone-only green header keeps the brand present without eating the screen */}
        <div className="relative overflow-hidden bg-[linear-gradient(160deg,#103d32_0%,#175341_100%)] px-5 pb-14 pt-4 sm:px-6 lg:hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(26rem 18rem at 0% -10%, rgba(52,211,153,0.26), transparent 64%),' +
                'radial-gradient(24rem 18rem at 100% 130%, rgba(16,185,129,0.18), transparent 62%)',
            }}
          />
          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <AuthWordmark muted />
            <LanguageSwitch
              language={language}
              setLanguage={setLanguage}
              ariaLabel={m.changeLanguage}
              tone="green"
            />
          </div>
          <p className="relative mt-3.5 max-w-[17rem] text-[12px] font-medium leading-relaxed text-emerald-100/90">
            {c.tagline}
          </p>
        </div>

        {/* The white card lifts over the green header on phones; desktop is centred. */}
        <main className="relative -mt-8 flex flex-1 flex-col px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:mt-0 lg:justify-center lg:px-10 lg:py-12 xl:px-14">
          <div className="relative mx-auto w-full max-w-[27.5rem]">
            {isOnline === false && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>{c.offlineNeedNet}</span>
              </div>
            )}

            <section
              aria-label={formLabel ?? (isRegistering ? c.titleCreate : c.titleSignIn)}
              className="auth-rise relative overflow-hidden rounded-[1.5rem] border border-emerald-100 bg-white p-5 shadow-[0_24px_60px_-32px_rgba(16,61,50,0.28)] sm:p-7 lg:rounded-[1.6rem] lg:p-8"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(16,185,129,0.55),transparent)]"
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
                  <span aria-hidden="true" className="text-emerald-200">
                    ·
                  </span>
                  <button type="button" onClick={onOpenPrivacy} className={quietLink}>
                    {c.privacy}
                  </button>
                  <span aria-hidden="true" className="text-emerald-200">
                    ·
                  </span>
                  <button type="button" onClick={onOpenTerms} className={quietLink}>
                    {c.terms}
                  </button>
                  <span aria-hidden="true" className="text-emerald-200">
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
                  className="min-h-[32px] rounded-md px-1.5 font-medium text-slate-500 transition-colors hover:text-emerald-800"
                >
                  {c.adminSignIn}
                </button>
              </p>
            )}

            {/* The story panel carries these notes on wide screens; phones read them here. */}
            <div className="mt-5 lg:hidden">
              <TrustDetails compact />
            </div>
            <p className="mt-4 hidden text-center text-[11px] font-medium leading-relaxed text-slate-500 lg:hidden">
              {c.footer}
            </p>
            <p className="mt-1 text-center text-[11px] font-medium leading-relaxed text-slate-500 lg:hidden">
              {c.trustNote}
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};
