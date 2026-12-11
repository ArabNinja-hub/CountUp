import React from 'react';
import { useShop } from '../context/ShopContext';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BarChart3,
  BookOpen,
  BookUser,
  ChevronDown,
  Clock3,
  Plus,
  ShoppingBag,
  Smartphone,
} from 'lucide-react';
import { CreditPayment, Sale } from '../types';
import { summarizeLedger } from '../utils/ledger';
import { addKwacha, localDateKey } from '../utils/money';
import { formatKwacha, formatWhen } from '../utils/format';

/**
 * Plain, action-first shop overview.
 * A new shop sees three short steps; a busy shop sees today's money and the
 * one button that records a sale. Detailed numbers stay one tap away.
 */
export const HomeScreen: React.FC<{ onAddProduct: () => void; onOpenHelp: () => void }> = ({
  onAddProduct,
  onOpenHelp,
}) => {
  const {
    shop,
    sales,
    creditPayments,
    customers,
    items,
    setActiveTab,
    isOnline,
    pendingSyncCount,
    stockConflicts,
  } = useShop();
  const today = localDateKey();
  const todaySales = sales.filter(
    (sale) => (sale.localDate || localDateKey(new Date(sale.createdAt))) === today
  );
  const todayPayments = creditPayments.filter(
    (payment) => (payment.localDate || localDateKey(new Date(payment.createdAt))) === today
  );
  const totals = summarizeLedger(todaySales, todayPayments, customers);
  const low = items
    .filter((item) => item.quantity <= item.lowStockThreshold)
    .sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name));
  const conflicts = stockConflicts.filter((conflict) => !conflict.resolved);
  const owingCustomers = customers.filter((customer) => customer.totalOwed > 0).length;
  const latestActivity = [
    ...sales.map((record) => ({ kind: 'sale' as const, record })),
    ...creditPayments.map((record) => ({ kind: 'payment' as const, record })),
  ]
    .sort((a, b) => new Date(b.record.createdAt).getTime() - new Date(a.record.createdAt).getTime())
    .slice(0, 5);
  const hasKnownProfit = totals.sales > 0 && totals.missingCostRevenue < totals.sales;
  const isNewShop = items.length === 0 && sales.length === 0 && creditPayments.length === 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
            Welcome, {shop?.name || 'back'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>
        <div
          className={`flex min-h-9 items-center gap-2 border-l-2 pl-3 text-sm ${
            !isOnline
              ? 'border-amber-500 text-amber-900'
              : pendingSyncCount
                ? 'border-sky-600 text-sky-900'
                : 'border-emerald-700 text-slate-600'
          }`}
          aria-live="polite"
        >
          <span className="font-medium">
            {!isOnline
              ? 'Offline'
              : pendingSyncCount
                ? `${pendingSyncCount} waiting to sync`
                : 'All changes synced'}
          </span>
        </div>
      </header>

      {conflicts.length > 0 && (
        <button
          onClick={() => setActiveTab('stock')}
          className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 text-left text-sm text-amber-950"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-800" />
          <span className="flex-1">
            {conflicts.length} stock {conflicts.length === 1 ? 'item needs' : 'items need'} a
            recount after syncing.
          </span>
          <span className="font-semibold">Review stock</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>
      )}

      {isNewShop && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <h2 className="text-base font-semibold text-slate-950">Add your first product</h2>
          <p className="mt-0.5 text-sm text-slate-600">Your stock list is ready when you are.</p>
          <ol className="mt-3 space-y-2">
            {[
              { step: '1', text: 'Add the goods you sell.' },
              { step: '2', text: 'Tap a product in Sell to record a sale.' },
              { step: '3', text: "Come back here to see today's money." },
            ].map(({ step, text }) => (
              <li key={step} className="flex items-start gap-2 text-sm text-slate-700">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-800 text-[11px] font-bold text-white">
                  {step}
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
          <button
            onClick={onAddProduct}
            className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white hover:bg-emerald-900"
          >
            <Plus className="h-4 w-4" /> Add product
          </button>
        </section>
      )}

      <section aria-labelledby="home-actions-title">
        <h2 id="home-actions-title" className="sr-only">
          Quick actions
        </h2>
        <div className="space-y-2">
          <button
            onClick={() => setActiveTab('sell')}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-800 px-4 text-base font-bold text-white shadow-sm hover:bg-emerald-900"
          >
            <ShoppingBag className="h-5 w-5 shrink-0" />
            Record a sale
          </button>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Add a product', icon: Plus, run: onAddProduct },
              { label: 'View credit', icon: BookUser, run: () => setActiveTab('credit') },
              { label: 'View reports', icon: BarChart3, run: () => setActiveTab('reports') },
            ].map(({ label, icon: Icon, run }) => (
              <button
                key={label}
                onClick={run}
                className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-2 text-center text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="home-summary-title">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="home-summary-title" className="text-base font-semibold text-slate-950">
              Today
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {todaySales.length} {todaySales.length === 1 ? 'sale' : 'sales'} recorded
            </p>
          </div>
          <button
            onClick={() => setActiveTab('reports')}
            className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-emerald-800 hover:text-emerald-950"
          >
            Open report <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="pb-3">
            <p className="text-sm font-medium text-slate-600">Sales</p>
            <p className="mt-1 break-words text-3xl font-semibold tracking-tight tabular-nums text-slate-950">
              {formatKwacha(totals.sales)}
            </p>
            <p className="mt-1 text-sm text-slate-500">What you sold today</p>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="text-sm font-medium text-slate-600">Money received</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
              {formatKwacha(totals.moneyReceived)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Cash and Mobile Money in today</p>
          </div>
        </div>

        <details className="group mt-2 rounded-2xl border border-slate-200 bg-white">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
            More numbers
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
          </summary>
          <dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-t border-slate-100 px-4 py-4">
            <div className="col-span-2">
              <dt className="text-xs font-medium text-slate-500">Cash and Mobile Money</dt>
              <dd className="mt-1 space-y-0.5 text-xs leading-4 text-slate-500">
                <p>
                  Cash {formatKwacha(totals.cashReceived)} · MoMo{' '}
                  {formatKwacha(totals.momoReceived)}
                </p>
                <p>
                  Credit sales {formatKwacha(totals.creditSales)} · Repayments{' '}
                  {formatKwacha(addKwacha(totals.cashRepayments, totals.momoRepayments))}
                </p>
              </dd>
            </div>
            <div>
              <dt>
                <button
                  className="text-left text-xs font-medium text-slate-500 hover:text-emerald-800"
                  onClick={() => setActiveTab('credit')}
                >
                  Credit outstanding
                </button>
              </dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-amber-900">
                {formatKwacha(totals.outstanding)}
              </dd>
              <p className="mt-0.5 text-xs text-slate-500">
                {owingCustomers} {owingCustomers === 1 ? 'customer owes' : 'customers owe'} you
              </p>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Gross profit</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
                {totals.sales === 0 || hasKnownProfit ? formatKwacha(totals.profit) : '—'}
              </dd>
              <p className="mt-0.5 text-xs text-slate-500">
                {hasKnownProfit
                  ? totals.missingCostRevenue > 0
                    ? 'Partial · some costs unknown'
                    : 'Before expenses'
                  : totals.sales > 0
                    ? 'Add buying prices to calculate'
                    : 'No sales yet'}
              </p>
            </div>
          </dl>
        </details>
      </section>

      {low.length > 0 && (
        <section aria-labelledby="low-stock-title">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2
              id="low-stock-title"
              className="flex items-center gap-2 text-base font-semibold text-slate-950"
            >
              Low stock <span className="text-sm font-medium text-slate-500">{low.length}</span>
            </h2>
            <button
              onClick={() => setActiveTab('stock')}
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-emerald-800"
            >
              View stock <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-4">
            {low.slice(0, 5).map((item) => (
              <li
                key={item.id}
                className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate font-medium text-slate-800">
                  {item.name}
                  {item.unitLabel ? ` · ${item.unitLabel}` : ''}
                </span>
                <span className="shrink-0 font-semibold text-amber-800">{item.quantity} left</span>
              </li>
            ))}
          </ul>
          {low.length > 5 && (
            <p className="mt-2 text-xs text-slate-500">And {low.length - 5} more in Stock.</p>
          )}
        </section>
      )}

      {latestActivity.length > 0 && (
        <section aria-labelledby="recent-sales-title">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2
              id="recent-sales-title"
              className="flex items-center gap-2 text-base font-semibold text-slate-950"
            >
              <Clock3 className="h-4 w-4 text-slate-500" /> Recent transactions
            </h2>
            <button
              onClick={() => setActiveTab('reports')}
              className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-emerald-800"
            >
              All reports <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-4">
            {latestActivity.map((activity) => (
              <RecentActivity key={`${activity.kind}-${activity.record.id}`} activity={activity} />
            ))}
          </ul>
        </section>
      )}

      <button
        onClick={onOpenHelp}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-emerald-800 hover:text-emerald-950"
      >
        <BookOpen className="h-4 w-4" /> Need a hand? Open the guide{' '}
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

type RecentActivityEntry =
  { kind: 'sale'; record: Sale } | { kind: 'payment'; record: CreditPayment };

const RecentActivity: React.FC<{ activity: RecentActivityEntry }> = ({ activity }) => {
  const isPayment = activity.kind === 'payment';
  const mode = isPayment
    ? `Repayment · ${activity.record.paymentMethod === 'momo' ? 'Mobile Money' : 'Cash'}`
    : activity.record.paymentType === 'momo'
      ? 'Mobile Money sale'
      : activity.record.paymentType === 'credit'
        ? 'Credit sale'
        : 'Cash sale';
  const Icon = isPayment
    ? activity.record.paymentMethod === 'momo'
      ? Smartphone
      : Banknote
    : activity.record.paymentType === 'momo'
      ? Smartphone
      : activity.record.paymentType === 'credit'
        ? BookUser
        : Banknote;
  const name = isPayment
    ? activity.record.customerName
    : activity.record.customerName ||
      `${activity.record.itemsCount} ${activity.record.itemsCount === 1 ? 'item' : 'items'}`;
  const amount = isPayment ? activity.record.amount : activity.record.totalAmount;
  return (
    <li className="flex min-w-0 items-center gap-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center text-slate-500">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900">{name}</p>
        <p className="truncate text-xs text-slate-500">
          {mode} · {formatWhen(activity.record.createdAt)}
        </p>
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
        {formatKwacha(amount)}
      </span>
    </li>
  );
};
