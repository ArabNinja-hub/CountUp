import React from 'react';
import { ArrowUpRight, Banknote, Package, Smartphone } from 'lucide-react';

/**
 * A small, purely decorative picture of what CountUp looks like inside:
 * a week of sales, one rising figure and a few transactions.
 *
 * The figures are a fixed sample, never real shop data, and the whole block is
 * hidden from assistive tech so screen readers hear only the promise beside it.
 */

const BARS = [38, 54, 46, 68, 58, 82, 96];

const ROWS = [
  { icon: Banknote, title: 'Sugar 2kg · cash', amount: '+ K45.00' },
  { icon: Smartphone, title: 'Airtel Money · top-up', amount: '+ K120.00' },
  { icon: Package, title: 'Mealie meal · stock in', amount: '− K310.00' },
];

export const AuthDashboardPreview: React.FC = () => (
  <div aria-hidden="true" className="relative w-full max-w-[23rem] select-none">
    {/* Ambient steel-blue light behind the glass card */}
    <div className="auth-glow pointer-events-none absolute -inset-6 rounded-[2rem] bg-[#6e9fe0]/14 blur-3xl" />

    <div className="relative overflow-hidden rounded-[1.35rem] border border-white/[0.12] bg-[linear-gradient(155deg,rgba(255,255,255,0.09)_0%,rgba(255,255,255,0.035)_100%)] p-4 shadow-[0_32px_64px_-28px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9bb0cc]">
          This week
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#b9cbe2]">
          <span className="h-1 w-1 rounded-full bg-[#9cc2f5]" />
          Sample
        </span>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-3">
        <div>
          <p className="auth-display text-[1.6rem] font-bold leading-none text-white">
            K 18,450
            <span className="ml-0.5 align-top text-[0.8rem] font-semibold text-[#9cb8dd]">.00</span>
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-[#8fa3bf]">
            46 sales · 7 days of trading
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#9cc2f5]/25 bg-[#9cc2f5]/15 px-2 py-1 text-[10.5px] font-bold text-[#d7e8ff]">
          <ArrowUpRight className="h-3 w-3" />
          12.4%
        </span>
      </div>

      {/* Seven quiet bars: a week of trading, today bright */}
      <div className="mt-4 flex h-16 items-end gap-1.5">
        {BARS.map((height, index) => {
          const today = index === BARS.length - 1;
          return (
            <span
              key={index}
              style={{ height: `${height}%`, animationDelay: `${index * 60}ms` }}
              className={`auth-bar flex-1 rounded-[0.28rem] ${
                today ? 'bg-gradient-to-t from-[#6c9bd8] to-[#d3e6ff]' : 'bg-[#a8c6ee]/25'
              }`}
            />
          );
        })}
      </div>

      <div className="mt-4 space-y-2 border-t border-white/[0.09] pt-3">
        {ROWS.map(({ icon: Icon, title, amount }) => {
          const outgoing = amount.startsWith('−');
          return (
            <div key={title} className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-[#c2d7f2]">
                <Icon className="h-3 w-3" />
              </span>
              <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-[#c2d2e6]">
                {title}
              </span>
              <span
                className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                  outgoing ? 'text-[#8fa3bf]' : 'text-[#e5f0ff]'
                }`}
              >
                {amount}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  </div>
);
