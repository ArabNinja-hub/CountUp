import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  KeyRound,
  LifeBuoy,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';

const SUPPORT_EMAIL = 'countupworks@gmail.com';
const SUPPORT_PHONE_DISPLAY = '+260 962 838 581';
const SUPPORT_PHONE_HREF = 'tel:+260962838581';
const WHATSAPP_URL = `https://wa.me/260962838581?text=${encodeURIComponent(
  'Hello CountUp, I need help with my shop.'
)}`;

interface SupportPageProps {
  onClose: () => void;
  /** Opens the offline in-app guide. Hidden when the host cannot show it. */
  onOpenHelp?: () => void;
}

const questions = [
  {
    problem: 'I forgot my shop PIN',
    answer:
      'On the PIN screen choose “Forgot PIN or locked out? Use recovery code” and enter the one-time code (CU-XXXX-XXXX-XXXX) you wrote down when you created the shop. If you have lost both the PIN and that code, message us: support can start a 72-hour safety PIN reset, and you stay in control of your records the whole time.',
  },
  {
    problem: 'My shop is not on my new phone',
    answer:
      'Your book is kept both on the phone and in the cloud. On the new phone choose “Log in to Shop”, sign in with your email and password (or a +260 phone SMS code), then enter your 4-digit PIN to unlock and sync. If the sync notice appears, open Review and check the records before changing anything.',
  },
  {
    problem: 'I paid, but my plan is still not active',
    answer:
      'CountUp Pro costs K99.99 for 30 days and is paid by MTN or Airtel Mobile Money. A person checks every payment, so the plan shows Pending Verification until it is approved. You can see the status and the payment date on the Plan screen — no automatic renewal happens in the meantime.',
  },
  {
    problem: 'Can I still use CountUp without internet?',
    answer:
      'Yes. Open CountUp online once and let it finish loading. After that it reopens offline, keeps taking sales and saves them on the phone, then syncs when you reconnect. Keep one tab open and do not clear browser data while entries are still waiting to sync.',
  },
];

const emailHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('CountUp support')}`;

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f6f7f9]';

const contactCard = `group flex min-h-[84px] items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-[0_14px_30px_-22px_rgba(6,78,59,0.55)] ${focusRing}`;

/**
 * The support screen reached from the settings menu.
 *
 * It is built as a small, self-contained help hub: the channel most shopkeepers
 * already use (WhatsApp) first, then the other contact options, then the fixes a
 * shopkeeper can do alone, then the four questions support answers most often.
 * Everything it claims mirrors the in-app guide (`HelpGuide`) and the plan
 * screen.
 */
export const SupportPage: React.FC<SupportPageProps> = ({ onClose, onOpenHelp }) => (
  <main className="min-h-screen bg-[#f6f7f9] text-slate-900">
    <div className="mx-auto w-full max-w-3xl px-4 pb-[max(3rem,env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-6">
      {/* TOP BAR */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-transparent px-3 text-sm font-semibold text-slate-600 transition-colors hover:border-slate-200 hover:bg-white hover:text-slate-900 ${focusRing}`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </button>
        <p className="auth-display text-sm font-bold tracking-tight text-slate-600">
          Count<span className="text-emerald-700">Up</span>
          <span className="mx-1.5 text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="font-semibold text-slate-600">Support</span>
        </p>
      </div>

      {/* HERO + PRIMARY CONTACT */}
      <section
        aria-labelledby="support-title"
        className="mt-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05),0_24px_48px_-32px_rgba(15,23,42,0.35)]"
      >
        <div className="relative isolate overflow-hidden bg-emerald-950 px-6 py-8 text-white sm:px-8 sm:py-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10"
            style={{
              background:
                'radial-gradient(30rem 20rem at 8% -20%, rgba(52,211,153,0.22), transparent 62%),' +
                'radial-gradient(26rem 20rem at 104% 118%, rgba(16,185,129,0.16), transparent 62%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 opacity-[0.06]"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.55) 1px, transparent 1px),' +
                'linear-gradient(90deg, rgba(255,255,255,0.55) 1px, transparent 1px)',
              backgroundSize: '42px 42px',
              maskImage: 'radial-gradient(34rem 22rem at 12% 0%, black, transparent 70%)',
              WebkitMaskImage: 'radial-gradient(34rem 22rem at 12% 0%, black, transparent 70%)',
            }}
          />
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-100">
            <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
            CountUp support
          </p>
          <h1
            id="support-title"
            className="auth-display mt-4 text-[1.7rem] font-bold leading-[1.1] tracking-tight sm:text-[2.15rem]"
          >
            How can we help?
          </h1>
          <p className="mt-2.5 max-w-xl text-[13.5px] leading-relaxed text-emerald-100/90 sm:text-sm">
            A payment question, a forgotten PIN, or something that does not look right in your book
            — message the CountUp team and we will help you sort it out.
          </p>
        </div>

        <div className="p-4 sm:p-6">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className={`group flex min-h-[72px] w-full items-center gap-4 rounded-2xl bg-emerald-700 p-4 text-white shadow-[0_16px_32px_-22px_rgba(4,120,87,0.9)] transition-[background-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-emerald-800 hover:shadow-[0_20px_36px_-22px_rgba(4,120,87,0.95)] ${focusRing}`}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/20">
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold leading-tight">
                Chat on WhatsApp
                <span className="sr-only"> (opens in a new tab)</span>
              </span>
              <span className="mt-0.5 block text-[13px] font-medium text-emerald-50/90">
                {SUPPORT_PHONE_DISPLAY}
              </span>
            </span>
            <ArrowUpRight
              className="h-5 w-5 shrink-0 text-emerald-100/80 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </a>
          <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-relaxed text-slate-500">
            <ShieldCheck
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            Sent straight to the CountUp team. Never share your password, PIN or recovery code in a
            message.
          </p>
        </div>
      </section>

      {/* OTHER CHANNELS */}
      <section aria-labelledby="channels-title" className="mt-8">
        <h2 id="channels-title" className="text-[15px] font-semibold tracking-tight text-slate-900">
          Other ways to reach us
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <a href={emailHref} className={contactCard}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-100">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Email
              </span>
              <span className="mt-1 block truncate text-[14.5px] font-semibold text-slate-900">
                {SUPPORT_EMAIL}
              </span>
            </span>
            <ArrowUpRight
              className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-emerald-700"
              aria-hidden="true"
            />
          </a>
          <a href={SUPPORT_PHONE_HREF} className={contactCard}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-100">
              <Phone className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Call
              </span>
              <span className="mt-1 block truncate text-[14.5px] font-semibold text-slate-900">
                {SUPPORT_PHONE_DISPLAY}
              </span>
            </span>
            <ArrowUpRight
              className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-emerald-700"
              aria-hidden="true"
            />
          </a>
        </div>
      </section>

      {/* SELF-SERVE */}
      <section aria-labelledby="fix-title" className="mt-8">
        <h2 id="fix-title" className="text-[15px] font-semibold tracking-tight text-slate-900">
          Fix it before you write
        </h2>
        <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">
          These cover most questions and work with your own records.
        </p>
        <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {onOpenHelp && (
            <li className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-100">
                <BookOpen className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-slate-900">Open the CountUp guide</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">
                  Step-by-step help for stock, sales, credit and sync. Works offline.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenHelp}
                className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-emerald-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50 ${focusRing}`}
              >
                Open guide
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          )}
          <li className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-700 ring-1 ring-inset ring-slate-200">
              <KeyRound className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-slate-900">
                Unlock with your recovery code
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">
                On the PIN screen choose “Use recovery code” and enter the CU-XXXX-XXXX-XXXX code
                you wrote down at sign-up.
              </p>
            </div>
          </li>
          <li className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-700 ring-1 ring-inset ring-slate-200">
              <RefreshCw className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-slate-900">
                Waiting entries not syncing
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">
                Reconnect, then check the sync notice. Temporary failures retry on their own; open
                Review if a sale or payment conflicts.
              </p>
            </div>
          </li>
          <li className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-700 ring-1 ring-inset ring-slate-200">
              <Wallet className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-slate-900">
                Check your plan and payment
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-500">
                Plan shows your trial, the K99.99 / 30-day plan, and whether a Mobile Money payment
                is still under review.
              </p>
            </div>
          </li>
        </ul>
      </section>

      {/* COMMON QUESTIONS */}
      <section aria-labelledby="questions-title" className="mt-8">
        <h2
          id="questions-title"
          className="text-[15px] font-semibold tracking-tight text-slate-900"
        >
          Common questions
        </h2>
        <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {questions.map((item) => (
            <details key={item.problem} className="group px-4">
              <summary
                className={`flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 py-3 text-[13.5px] font-semibold text-slate-800 transition-colors hover:text-emerald-800 [&::-webkit-details-marker]:hidden ${focusRing}`}
              >
                {item.problem}
                <ArrowUpRight
                  className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-90"
                  aria-hidden="true"
                />
              </summary>
              <p className="pb-4 pr-6 text-[12.5px] leading-relaxed text-slate-600">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* CLOSING NOTE */}
      <footer className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <p className="text-[13px] font-semibold text-slate-900">What to include in your message</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600">
          Your shop name, the email address or phone number you sign in with, and what you were
          doing when the problem appeared. That is usually enough for us to look it up on the first
          reply.
        </p>
        <p className="mt-4 border-t border-slate-100 pt-3 text-[11.5px] font-medium text-slate-500">
          CountUp — sales, stock and credit for Zambian shops.
        </p>
      </footer>
    </div>
  </main>
);
