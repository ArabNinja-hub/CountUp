import React from 'react';
import { BookOpen, CreditCard, Globe, Landmark, PackageSearch, WifiOff } from 'lucide-react';
import type { Language } from '../types';
import { authCopy, menuCopy } from '../i18n/screenText';
import { emailAuthCopy } from '../i18n/emailAuthText';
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
      className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl ${
        muted ? 'bg-white shadow-[0_6px_16px_-8px_rgba(0,0,0,0.5)]' : 'ring-1 ring-slate-200/70'
      }`}
    >
      <img src={icon} alt="" className="h-full w-full select-none object-contain" />
    </span>
    <span
      className={`text-xl font-black tracking-tight ${muted ? 'text-white' : 'text-emerald-950'}`}
    >
      Count<span className={muted ? 'text-emerald-200' : 'text-emerald-600'}>Up</span>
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
      className={`flex items-center gap-0.5 rounded-full p-1 shadow-xs ring-1 backdrop-blur ${
        light ? 'bg-white/15 ring-white/25' : 'bg-white/80 ring-slate-200/80'
      }`}
    >
      <Globe
        className={`ml-1.5 h-3.5 w-3.5 shrink-0 ${light ? 'text-emerald-100' : 'text-slate-400'}`}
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
                  ? 'text-emerald-50/90 hover:bg-white/15 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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

const FEATURE_ICONS = [Landmark, PackageSearch, CreditCard, WifiOff];

/**
 * The professional front door shared by sign up, sign in and every account step.
 *
 * Wide screens get a deep-emerald story panel with the brand promise on the left
 * and the form in a raised white card on the right. On phones the story collapses
 * to a compact emerald header so the form is the first thing a thumb reaches.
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
  const e = emailAuthCopy[language] ?? emailAuthCopy.en;
  const m = menuCopy[language] ?? menuCopy.en;
  const features = [c.asideSell, c.asideStock, c.asideCredit, c.asideOffline];
  const storyBody = isRegistering ? e.asideCreate : e.asideSignIn;
  const hasLegal = Boolean(onOpenPrivacy && onOpenTerms && onOpenSecurity);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f6f7f9] text-slate-900 lg:flex">
      {/* ---------------------------------------------------------------
          STORY PANEL — desktop and up
          --------------------------------------------------------------- */}
      <aside
        aria-label="CountUp"
        className="relative hidden w-[46%] max-w-[40rem] shrink-0 overflow-x-hidden overflow-y-auto bg-emerald-950 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col"
      >
        {/* Layered emerald light so the panel reads as depth, not a flat block */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(42rem 34rem at 12% 0%, rgba(16,185,129,0.34), transparent 62%),' +
              'radial-gradient(36rem 30rem at 100% 30%, rgba(45,212,191,0.22), transparent 60%),' +
              'radial-gradient(40rem 30rem at 60% 110%, rgba(5,150,105,0.28), transparent 62%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.35) 1px, transparent 1px),' +
              'linear-gradient(90deg, rgba(255,255,255,0.35) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(60rem 40rem at 20% 10%, black, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(60rem 40rem at 20% 10%, black, transparent 75%)',
          }}
        />

        <div className="relative flex min-h-full flex-1 flex-col justify-between gap-10 p-10 xl:p-14">
          <div className="flex items-center justify-between gap-4">
            <AuthWordmark muted />
            {/* Phone header carries the only screen-reader/tab-visible switch. */}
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

          <div className="max-w-md py-12">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1 text-[12px] font-semibold text-emerald-100">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" />
              {c.tagline}
            </span>

            <h2 className="mt-6 text-[2.05rem] font-bold leading-[1.1] tracking-[-0.02em] text-white xl:text-[2.45rem]">
              {c.asideTitle}
            </h2>

            <p className="mt-4 max-w-[26rem] text-[14px] leading-[1.7] text-emerald-50/70">
              {storyBody}
            </p>

            <ul className="mt-8 space-y-3">
              {features.map((text, index) => {
                const FeatureIcon = FEATURE_ICONS[index] ?? Landmark;
                return (
                  <li key={text} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[0.6rem] border border-white/10 bg-white/[0.07] text-emerald-100">
                      <FeatureIcon className="h-[15px] w-[15px]" aria-hidden="true" />
                    </span>
                    <span className="pt-1 text-[13px] font-medium leading-snug text-emerald-50/85">
                      {text}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-5">
            <div className="flex items-center gap-3 rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3.5 backdrop-blur-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200">
                <WifiOff className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="text-[12.5px] font-medium leading-snug text-emerald-50/85">
                {c.footer}
              </p>
            </div>
            <p className="text-[11.5px] font-medium text-emerald-100/70">{c.trustNote}</p>
          </div>
        </div>
      </aside>

      {/* ---------------------------------------------------------------
          FORM COLUMN
          --------------------------------------------------------------- */}
      <div className="relative flex flex-1 flex-col">
        {/* Phone-only emerald header keeps the brand present without eating the screen */}
        <div className="relative overflow-hidden bg-emerald-950 px-4 pb-20 pt-3.5 sm:px-6 lg:hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(24rem 16rem at 0% 0%, rgba(16,185,129,0.4), transparent 65%),' +
                'radial-gradient(22rem 16rem at 100% 120%, rgba(45,212,191,0.25), transparent 60%)',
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
          <p className="relative mt-5 max-w-[19rem] text-[12.5px] font-medium leading-relaxed text-emerald-50/70">
            {c.tagline}
          </p>
        </div>

        {/* The card lifts over the emerald header on phones; the desktop column is centred. */}
        <main className="relative -mt-14 flex flex-1 flex-col px-4 pb-10 sm:px-6 lg:mt-0 lg:justify-center lg:px-14 lg:py-12">
          {/* Very light wash so the white card reads as raised, not floating on flat grey. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden lg:block"
            style={{
              background:
                'radial-gradient(48rem 32rem at 80% 4%, rgba(16,185,129,0.09), transparent 62%),' +
                'radial-gradient(40rem 30rem at 6% 96%, rgba(148,163,184,0.18), transparent 66%)',
            }}
          />
          <div className="relative mx-auto w-full max-w-[26.5rem]">
            {isOnline === false && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 shadow-xs">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{c.offlineNeedNet}</span>
              </div>
            )}

            <section
              aria-label={formLabel ?? (isRegistering ? c.titleCreate : c.titleSignIn)}
              className="rounded-[1.35rem] border border-slate-200/70 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_36px_64px_-42px_rgba(15,23,42,0.5)] ring-1 ring-white/70 sm:p-7 lg:rounded-[1.6rem] lg:p-8"
            >
              {children}
            </section>

            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px]">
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
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="min-h-[32px] rounded-md px-1.5 font-medium text-slate-500 underline-offset-2 transition-colors hover:text-emerald-800 hover:underline"
                  >
                    {c.privacy}
                  </button>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onOpenTerms}
                    className="min-h-[32px] rounded-md px-1.5 font-medium text-slate-500 underline-offset-2 transition-colors hover:text-emerald-800 hover:underline"
                  >
                    {c.terms}
                  </button>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onOpenSecurity}
                    className="min-h-[32px] rounded-md px-1.5 font-medium text-slate-500 underline-offset-2 transition-colors hover:text-emerald-800 hover:underline"
                  >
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
